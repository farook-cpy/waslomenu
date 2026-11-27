import React, { useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  FileText,
  Paperclip,
  Send,
  Shield,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '../../lib/apiClient';
import { useWasloStore } from '../../store/useWasloStore';
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from '../ui/attachment';
import { Bubble, BubbleContent } from '../ui/bubble';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Marker, MarkerContent, MarkerIcon } from '../ui/marker';
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageHeader,
} from '../ui/message';
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '../ui/message-scroller';

interface AiAgentDrawerProps {
  mode: 'owner' | 'admin';
}

interface AttachedMenuFile {
  name: string;
  sizeBytes: number;
  text: string;
}

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachmentName?: string;
  attachmentSize?: number;
  actions?: { tool: string; summary: string }[];
}

const OWNER_PROMPTS = [
  {
    title: 'Bulk Add Menu',
    subtitle: '4 dishes with portions',
    prompt:
      'Add these dishes: Masala Dosa 90, Ghee Roast 130, Chicken Mandi Half 240 Full 460, Mint Lime 50',
  },
  {
    title: 'Stock Control',
    subtitle: 'Mark Starters sold out',
    prompt: 'Mark all Starters sold out right now',
  },
  {
    title: 'Hub Settings',
    subtitle: 'Wi-Fi & Dark Theme',
    prompt: 'Set Wi-Fi password to kaapi2026 and enable dark theme',
  },
  {
    title: 'Feedback Inbox',
    subtitle: 'Summarize & resolve',
    prompt: 'Summarize open feedback and resolve all',
  },
];

const ADMIN_PROMPTS = [
  {
    title: 'List Outlets',
    subtitle: 'Status & dish counts',
    prompt: 'List all restaurant outlets and their dish counts',
  },
  {
    title: 'Populate Outlet',
    subtitle: 'Add 3 drinks to Kochi',
    prompt:
      'Add 3 drinks (Mango Lassi 85, Sulaimani Tea 30, Cold Coffee 110) to fort-kochi-kaapi',
  },
  {
    title: 'Provision Outlet',
    subtitle: 'New restaurant + owner',
    prompt:
      'Create outlet Malabar Express (slug: malabar-express, city: Kochi, owner: Farook, user: malabar.exp, pass: pass1234)',
  },
  {
    title: 'Inspect Snapshot',
    subtitle: 'Malabar Spice & Kaapi',
    prompt: 'Show snapshot of Malabar Spice & Kaapi',
  },
];

export const AiAgentDrawer: React.FC<AiAgentDrawerProps> = ({ mode }) => {
  const activeRestaurantId = useWasloStore((s) => s.activeRestaurantId);
  const hydrateFromCloud = useWasloStore((s) => s.hydrateFromCloud);
  const hydrateAdminFromCloud = useWasloStore((s) => s.hydrateAdminFromCloud);

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [attachedFile, setAttachedFile] = useState<AttachedMenuFile | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        mode === 'admin'
          ? 'Super Admin AI ready. I can create or manage outlets, bulk-import menus, toggle stock, and update any restaurant settings in seconds.'
          : 'Waslo AI ready. Paste or attach a menu list to auto-add dishes in seconds, flip stock, update prices, manage Wi-Fi, stamp loyalty cards, or resolve feedback.',
    },
  ]);

  const prompts = mode === 'admin' ? ADMIN_PROMPTS : OWNER_PROMPTS;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 100 * 1024) {
      toast.error('Menu text/CSV file must be under 100 KB.');
      return;
    }
    const text = await file.text();
    setAttachedFile({
      name: file.name,
      sizeBytes: file.size,
      text: text.slice(0, 12_000),
    });
  };

  const sendMessage = async (textOverride?: string) => {
    const baseText = (textOverride ?? input).trim();
    const currentAttachment = textOverride ? null : attachedFile;
    if ((!baseText && !currentAttachment) || loading) return;

    const fullContent = currentAttachment
      ? `${baseText || 'Import all menu items from this attached menu file:'}\n\n[Attached File: ${currentAttachment.name}]\n${currentAttachment.text}`
      : baseText;

    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: baseText || `Import menu from ${currentAttachment?.name}`,
      attachmentName: currentAttachment?.name,
      attachmentSize: currentAttachment?.sizeBytes,
    };

    const nextTurns = [...turns, userTurn];
    setTurns(nextTurns);
    if (!textOverride) {
      setInput('');
      setAttachedFile(null);
    }
    setLoading(true);

    const apiMessages = nextTurns
      .filter((t) => t.id !== 'welcome')
      .map((t, idx) => ({
        role: t.role,
        content: idx === nextTurns.filter((x) => x.id !== 'welcome').length - 1 ? fullContent : t.content,
      }));

    const res = await apiRequest<{
      reply?: string;
      actionsExecuted?: { tool: string; summary: string }[];
      mutated?: boolean;
    }>('/api/ai', {
      method: 'POST',
      body: {
        messages: apiMessages,
        activeRestaurantId: mode === 'owner' ? activeRestaurantId : undefined,
      },
    });

    setLoading(false);

    if (!res.ok) {
      const errMsg = res.data.error || 'Could not reach AI agent.';
      toast.error(errMsg);
      setTurns((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: 'assistant', content: `Error: ${errMsg}` },
      ]);
      return;
    }

    if (res.data.mutated) {
      if (mode === 'admin') {
        await hydrateAdminFromCloud();
      } else {
        await hydrateFromCloud();
      }
      toast.success('Dashboard updated by Waslo AI');
    }

    setTurns((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: res.data.reply || 'Done.',
        actions: res.data.actionsExecuted || [],
      },
    ]);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="tactile-btn fixed bottom-24 right-4 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-[#09090B] px-4 font-display text-[14px] font-extrabold text-[#B8FF00] shadow-lg ring-2 ring-[#B8FF00]/40 hover:scale-[1.02] md:bottom-6 md:right-6"
      >
        <Sparkles className="h-4 w-4" />
        <span>{mode === 'admin' ? 'Admin AI' : 'Waslo AI'}</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex h-[84vh] max-h-[760px] max-w-2xl flex-col gap-0 overflow-hidden p-0">
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between border-b border-[#E5E5DF] bg-[#09090B] px-5 py-4 text-[#FFFFFF] dark:border-[#242832]">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#B8FF00] text-[#09090B]">
                {mode === 'admin' ? <Shield className="h-5 w-5" /> : <Bot className="h-5 w-5" />}
              </div>
              <div>
                <DialogTitle className="text-[17px] font-extrabold text-[#FFFFFF]">
                  {mode === 'admin' ? 'Super Admin AI Copilot' : 'Waslo Owner AI Copilot'}
                </DialogTitle>
                <p className="font-mono text-[11px] text-[#B8FF00]">
                  nvidia/nemotron-3.5-lightning-30b-a3b • {mode.toUpperCase()} ROLE
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close AI Copilot"
              onClick={() => setOpen(false)}
              className="rounded-full p-1.5 text-[#94A3B8] hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Quick Prompt Attachments (shadcn AttachmentGroup) */}
          <div className="shrink-0 border-b border-[#E5E5DF] bg-[#FAF9F5] px-4 py-2 dark:border-[#242832] dark:bg-[#0B0C0E]">
            <AttachmentGroup>
              {prompts.map((p) => (
                <Attachment key={p.title} size="sm">
                  <AttachmentTrigger
                    disabled={loading}
                    onClick={() => void sendMessage(p.prompt)}
                  />
                  <AttachmentMedia>
                    <Sparkles className="h-3.5 w-3.5" />
                  </AttachmentMedia>
                  <AttachmentContent>
                    <AttachmentTitle>{p.title}</AttachmentTitle>
                    <AttachmentDescription>{p.subtitle}</AttachmentDescription>
                  </AttachmentContent>
                </Attachment>
              ))}
            </AttachmentGroup>
          </div>

          {/* Official shadcn MessageScroller + Message + Bubble + Marker */}
          <div className="relative min-h-0 flex-1 bg-[#EFEFE9]/65 dark:bg-[#0B0C0E]">
            <MessageScrollerProvider>
              <MessageScroller>
                <MessageScrollerViewport className="p-4">
                  <MessageScrollerContent>
                    <Marker variant="separator">
                      <MarkerContent>Today • Live Dashboard Session</MarkerContent>
                    </Marker>

                    {turns.map((turn, idx) => (
                      <MessageScrollerItem
                        key={turn.id}
                        scrollAnchor={idx === turns.length - 1}
                      >
                        <Message align={turn.role === 'user' ? 'end' : 'start'}>
                          <MessageAvatar
                            className={
                              turn.role === 'user'
                                ? 'bg-[#09090B] text-[#FFFFFF]'
                                : 'bg-[#B8FF00] text-[#09090B]'
                            }
                          >
                            {turn.role === 'user' ? (
                              <User className="h-4 w-4" />
                            ) : (
                              <Bot className="h-4 w-4" />
                            )}
                          </MessageAvatar>

                          <MessageContent>
                            <MessageHeader>
                              {turn.role === 'user'
                                ? mode === 'admin'
                                  ? 'Super Admin'
                                  : 'Owner'
                                : 'Waslo AI'}
                            </MessageHeader>

                            {turn.attachmentName && (
                              <Attachment size="sm" className="self-end">
                                <AttachmentMedia>
                                  <FileText className="h-4 w-4" />
                                </AttachmentMedia>
                                <AttachmentContent>
                                  <AttachmentTitle>{turn.attachmentName}</AttachmentTitle>
                                  <AttachmentDescription>
                                    {((turn.attachmentSize ?? 0) / 1024).toFixed(1)} KB
                                  </AttachmentDescription>
                                </AttachmentContent>
                              </Attachment>
                            )}

                            <Bubble
                              variant={turn.role === 'user' ? 'default' : 'secondary'}
                              align={turn.role === 'user' ? 'end' : 'start'}
                            >
                              <BubbleContent className="whitespace-pre-wrap">
                                {turn.content}
                              </BubbleContent>
                            </Bubble>

                            {turn.actions && turn.actions.length > 0 && (
                              <div className="flex flex-col gap-1 pt-0.5">
                                {turn.actions.map((act, aIdx) => (
                                  <Marker key={`${turn.id}-act-${aIdx}`}>
                                    <MarkerIcon className="text-emerald-600 dark:text-[#B8FF00]">
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                    </MarkerIcon>
                                    <MarkerContent className="font-mono text-[11px]">
                                      Executed {act.tool}
                                    </MarkerContent>
                                  </Marker>
                                ))}
                              </div>
                            )}
                          </MessageContent>
                        </Message>
                      </MessageScrollerItem>
                    ))}

                    {loading && (
                      <MessageScrollerItem scrollAnchor>
                        <Marker>
                          <MarkerIcon>
                            <Sparkles className="h-3.5 w-3.5 text-[#09090B] dark:text-[#B8FF00]" />
                          </MarkerIcon>
                          <MarkerContent className="shimmer font-semibold">
                            Executing actions on your dashboard…
                          </MarkerContent>
                        </Marker>
                      </MessageScrollerItem>
                    )}
                  </MessageScrollerContent>
                </MessageScrollerViewport>

                <MessageScrollerButton direction="end" />
              </MessageScroller>
            </MessageScrollerProvider>
          </div>

          {/* Pending File Attachment Preview */}
          {attachedFile && (
            <div className="shrink-0 border-t border-[#E5E5DF] bg-[#FAF9F5] px-3 py-2 dark:border-[#242832] dark:bg-[#0B0C0E]">
              <Attachment size="sm">
                <AttachmentMedia>
                  <FileText className="h-4 w-4" />
                </AttachmentMedia>
                <AttachmentContent>
                  <AttachmentTitle>{attachedFile.name}</AttachmentTitle>
                  <AttachmentDescription>
                    {(attachedFile.sizeBytes / 1024).toFixed(1)} KB ready to parse
                  </AttachmentDescription>
                </AttachmentContent>
                <AttachmentActions>
                  <AttachmentAction
                    aria-label="Remove attachment"
                    onClick={() => setAttachedFile(null)}
                  >
                    <X className="h-3.5 w-3.5" />
                  </AttachmentAction>
                </AttachmentActions>
              </Attachment>
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex shrink-0 items-end gap-2 border-t border-[#E5E5DF] bg-[#FFFFFF] p-3 dark:border-[#242832] dark:bg-[#131519]"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.csv,.json,.md"
              onChange={handleFileChange}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach menu text or CSV file"
              title="Attach menu text / CSV"
              className="h-11 w-11 shrink-0 rounded-xl"
            >
              <Paperclip className="h-4 w-4" />
            </Button>

            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder={
                mode === 'admin'
                  ? 'Paste a menu for any outlet, create outlets, toggle status…'
                  : 'Paste a full menu list, update prices, mark sold out, change Wi-Fi…'
              }
              className="flex-1 resize-none rounded-xl border border-[#E5E5DF] bg-[#FAF9F5] px-3.5 py-2 text-[14px] outline-none focus:border-[#09090B] dark:border-[#242832] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]"
            />

            <Button
              type="submit"
              variant="lime"
              size="icon"
              disabled={loading || (!input.trim() && !attachedFile)}
              aria-label="Send command to AI"
              className="h-11 w-11 shrink-0 rounded-xl"
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};
