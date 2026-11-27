import React, { useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  FileText,
  Paperclip,
  Terminal,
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
import { Card } from '../ui/card';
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

interface CommandDeskSectionProps {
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

const OWNER_SHORTCUTS = [
  {
    title: 'Bulk Add Menu',
    subtitle: 'Paste dishes & prices',
    prompt:
      'Masala Dosa - 90\nGhee Roast - 130\nChicken Mandi - 240\nMint Lime - 50',
  },
  {
    title: 'Mark Starters Out',
    subtitle: 'Instant stock update',
    prompt: 'mark Starters sold out',
  },
  {
    title: 'Dark Theme',
    subtitle: 'Switch hub display',
    prompt: 'dark theme',
  },
  {
    title: 'Resolve Feedback',
    subtitle: 'Clear open inbox',
    prompt: 'resolve all feedback',
  },
];

const ADMIN_SHORTCUTS = [
  {
    title: 'List Outlets',
    subtitle: 'View status & counts',
    prompt: 'list outlets',
  },
  {
    title: 'Add Drinks to Kochi',
    subtitle: 'Batch insert items',
    prompt:
      'Add Mango Lassi 85, Sulaimani Tea 30, Cold Coffee 110 to fort-kochi-kaapi',
  },
  {
    title: 'New Outlet',
    subtitle: 'Create & provision',
    prompt:
      'Create outlet Malabar Express (slug: malabar-express, city: Kochi, owner: Farook, user: malabar.exp, pass: pass1234)',
  },
  {
    title: 'Outlet Snapshot',
    subtitle: 'Inspect active outlet',
    prompt: 'Show snapshot of Malabar Spice & Kaapi',
  },
];

export const CommandDeskSection: React.FC<CommandDeskSectionProps> = ({ mode }) => {
  const activeRestaurantId = useWasloStore((s) => s.activeRestaurantId);
  const hydrateFromCloud = useWasloStore((s) => s.hydrateFromCloud);
  const hydrateAdminFromCloud = useWasloStore((s) => s.hydrateAdminFromCloud);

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
          ? 'Ready. Manage outlets, bulk-import menus, or toggle outlet status from here.'
          : 'Ready. Paste a menu list to add dishes in bulk, update prices, flip stock, or adjust hub settings.',
    },
  ]);

  const shortcuts = mode === 'admin' ? ADMIN_SHORTCUTS : OWNER_SHORTCUTS;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 100 * 1024) {
      toast.error('Menu text or CSV file must be under 100 KB.');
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
      .map((t, idx, arr) => ({
        role: t.role,
        content: idx === arr.length - 1 ? fullContent : t.content,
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
      const errMsg = res.data.error || 'Could not execute command.';
      toast.error(errMsg);
      setTurns((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: 'assistant', content: errMsg },
      ]);
      return;
    }

    if (res.data.mutated) {
      if (mode === 'admin') {
        await hydrateAdminFromCloud();
      } else {
        await hydrateFromCloud();
      }
      toast.success('Changes saved');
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
    <div className="space-y-5">
      {/* Native Section Header matching Menu & Prices / Stock On / Off */}
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">
          Command Desk
        </h1>
        <p className="text-[16px] text-[#475569] dark:text-[#94A3B8]">
          {mode === 'admin'
            ? 'Run bulk outlet updates, import menus, or manage accounts from one place.'
            : 'Paste a menu list to add dishes in bulk, update prices, or flip stock.'}
        </p>
      </div>

      <Card className="flex h-[68vh] min-h-[500px] flex-col overflow-hidden rounded-3xl border-0 shadow-sm dark:border">
        {/* Quick Shortcuts Strip */}
        <div className="shrink-0 border-b border-[#E5E5DF] bg-[#FAF9F5] px-4 py-2.5 dark:border-[#242832] dark:bg-[#0B0C0E]">
          <AttachmentGroup>
            {shortcuts.map((item) => (
              <Attachment key={item.title} size="sm">
                <AttachmentTrigger
                  disabled={loading}
                  onClick={() => void sendMessage(item.prompt)}
                />
                <AttachmentMedia>
                  <Terminal className="h-3.5 w-3.5" />
                </AttachmentMedia>
                <AttachmentContent>
                  <AttachmentTitle>{item.title}</AttachmentTitle>
                  <AttachmentDescription>{item.subtitle}</AttachmentDescription>
                </AttachmentContent>
              </Attachment>
            ))}
          </AttachmentGroup>
        </div>

        {/* Official shadcn MessageScroller Thread */}
        <div className="relative min-h-0 flex-1 bg-[#EFEFE9]/45 dark:bg-[#0B0C0E]">
          <MessageScrollerProvider>
            <MessageScroller>
              <MessageScrollerViewport className="p-4 sm:p-5">
                <MessageScrollerContent>
                  <Marker variant="separator">
                    <MarkerContent>
                      {mode === 'admin' ? 'Super Admin Session' : 'Owner Session'}
                    </MarkerContent>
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
                              : 'bg-[#B8FF00] font-display text-xs font-extrabold text-[#09090B]'
                          }
                        >
                          {turn.role === 'user' ? 'You' : 'W'}
                        </MessageAvatar>

                        <MessageContent>
                          <MessageHeader>
                            {turn.role === 'user'
                              ? mode === 'admin'
                                ? 'Admin'
                                : 'Owner'
                              : 'Waslo'}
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
                                    <Check className="h-3.5 w-3.5" />
                                  </MarkerIcon>
                                  <MarkerContent className="font-mono text-[11px]">
                                    {act.tool}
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
                          <Terminal className="h-3.5 w-3.5" />
                        </MarkerIcon>
                        <MarkerContent className="font-medium">
                          Updating dashboard…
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
          <div className="shrink-0 border-t border-[#E5E5DF] bg-[#FAF9F5] px-4 py-2 dark:border-[#242832] dark:bg-[#0B0C0E]">
            <Attachment size="sm">
              <AttachmentMedia>
                <FileText className="h-4 w-4" />
              </AttachmentMedia>
              <AttachmentContent>
                <AttachmentTitle>{attachedFile.name}</AttachmentTitle>
                <AttachmentDescription>
                  {(attachedFile.sizeBytes / 1024).toFixed(1)} KB attached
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
          className="flex shrink-0 items-end gap-2.5 border-t border-[#E5E5DF] bg-[#FFFFFF] p-3.5 dark:border-[#242832] dark:bg-[#131519]"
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
                ? 'Type a command or paste menu items for any outlet…'
                : 'Paste a menu list (e.g. Masala Dosa - 90), update prices, or mark sold out…'
            }
            className="flex-1 resize-none rounded-xl border border-[#E5E5DF] bg-[#FAF9F5] px-3.5 py-2.5 text-[14px] outline-none focus:border-[#09090B] dark:border-[#242832] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]"
          />

          <Button
            type="submit"
            variant="lime"
            size="icon"
            disabled={loading || (!input.trim() && !attachedFile)}
            aria-label="Run command"
            className="h-11 w-11 shrink-0 rounded-xl"
          >
            <ArrowUp className="h-4 w-4" />
          </Button>
        </form>
      </Card>
    </div>
  );
};
