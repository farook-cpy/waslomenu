import React, { useRef, useState } from 'react';
import { Bot, CheckCircle2, Loader2, Send, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '../../lib/apiClient';
import { useWasloStore } from '../../store/useWasloStore';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';

interface AiAgentDrawerProps {
  mode: 'owner' | 'admin';
}

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  actions?: { tool: string; summary: string }[];
}

const OWNER_PROMPTS = [
  'Add these dishes: Masala Dosa 90, Ghee Roast 130, Chicken Mandi Half 240 Full 460, Mint Lime 50',
  'Mark all Starters sold out right now',
  'Set Wi-Fi password to kaapi2026 and enable dark theme',
  'Summarize open feedback and resolve all',
];

const ADMIN_PROMPTS = [
  'List all restaurant outlets and their dish counts',
  'Add 3 drinks (Mango Lassi 85, Sulaimani Tea 30, Cold Coffee 110) to fort-kochi-kaapi',
  'Create outlet Malabar Express (slug: malabar-express, city: Kochi, owner: Farook, user: malabar.exp, pass: pass1234)',
  'Show snapshot of Malabar Spice & Kaapi',
];

export const AiAgentDrawer: React.FC<AiAgentDrawerProps> = ({ mode }) => {
  const activeRestaurantId = useWasloStore((s) => s.activeRestaurantId);
  const hydrateFromCloud = useWasloStore((s) => s.hydrateFromCloud);
  const hydrateAdminFromCloud = useWasloStore((s) => s.hydrateAdminFromCloud);

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        mode === 'admin'
          ? 'Super Admin AI ready. I can create or manage outlets, bulk-import menus, toggle stock, and update any restaurant settings in seconds.'
          : 'Waslo AI ready. Paste a full menu list to auto-add dishes in seconds, flip stock, update prices, manage Wi-Fi, stamp loyalty cards, or resolve feedback.',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const prompts = mode === 'admin' ? ADMIN_PROMPTS : OWNER_PROMPTS;

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || loading) return;

    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      content,
    };
    const nextTurns = [...turns, userTurn];
    setTurns(nextTurns);
    if (!textOverride) setInput('');
    setLoading(true);

    setTimeout(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }, 30);

    const apiMessages = nextTurns
      .filter((t) => t.id !== 'welcome')
      .map((t) => ({ role: t.role, content: t.content }));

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

    setTimeout(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }, 30);
  };

  return (
    <>
      {/* Floating AI Copilot Trigger */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="tactile-btn fixed bottom-24 right-4 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-[#09090B] px-4 font-display text-[14px] font-extrabold text-[#B8FF00] shadow-lg ring-2 ring-[#B8FF00]/40 hover:scale-[1.02] md:bottom-6 md:right-6"
      >
        <Sparkles className="h-4 w-4" />
        <span>{mode === 'admin' ? 'Admin AI' : 'Waslo AI'}</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[88vh] max-w-xl flex-col gap-0 overflow-hidden p-0">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#E5E5DF] bg-[#09090B] px-5 py-4 text-[#FFFFFF] dark:border-[#242832]">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#B8FF00] text-[#09090B]">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-[17px] font-extrabold text-[#FFFFFF]">
                  {mode === 'admin' ? 'Super Admin AI Copilot' : 'Waslo Owner AI Copilot'}
                </DialogTitle>
                <p className="font-mono text-[11px] text-[#B8FF00]">
                  nvidia/nemotron-3.5-lightning-30b-a3b • {mode.toUpperCase()} ACCESS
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

          {/* Quick Prompt Chips */}
          <div className="flex gap-2 overflow-x-auto border-b border-[#E5E5DF] bg-[#FAF9F5] px-4 py-2.5 dark:border-[#242832] dark:bg-[#0B0C0E]">
            {prompts.map((p) => (
              <button
                key={p}
                type="button"
                disabled={loading}
                onClick={() => void sendMessage(p)}
                className="shrink-0 rounded-full border border-[#E5E5DF] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] hover:border-[#09090B] dark:border-[#242832] dark:bg-[#131519] dark:text-[#F8FAFC]"
              >
                {p.length > 42 ? `${p.slice(0, 42)}…` : p}
              </button>
            ))}
          </div>

          {/* Chat Thread */}
          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto bg-[#EFEFE9]/60 p-4 dark:bg-[#0B0C0E]"
          >
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={`flex flex-col ${
                  turn.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed shadow-sm ${
                    turn.role === 'user'
                      ? 'bg-[#09090B] text-[#FFFFFF]'
                      : 'bg-[#FFFFFF] text-[#0F172A] dark:border dark:border-[#242832] dark:bg-[#131519] dark:text-[#F8FAFC]'
                  }`}
                >
                  {turn.content}
                </div>
                {turn.actions && turn.actions.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {turn.actions.map((act, idx) => (
                      <span
                        key={`${turn.id}-act-${idx}`}
                        className="inline-flex items-center gap-1 rounded-full bg-[#B8FF00]/30 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#09090B] dark:bg-[#B8FF00]/20 dark:text-[#B8FF00]"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {act.tool}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[#64748B]">
                <Loader2 className="h-4 w-4 animate-spin" />
                Executing on your dashboard...
              </div>
            )}
          </div>

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-end gap-2 border-t border-[#E5E5DF] bg-[#FFFFFF] p-3 dark:border-[#242832] dark:bg-[#131519]"
          >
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
                  ? 'Paste a menu for any outlet, create outlets, toggle status...'
                  : 'Paste a full menu list, update prices, mark sold out, change Wi-Fi...'
              }
              className="flex-1 resize-none rounded-xl border border-[#E5E5DF] bg-[#FAF9F5] px-3.5 py-2 text-[14px] outline-none focus:border-[#09090B] dark:border-[#242832] dark:bg-[#0B0C0E] dark:text-[#F8FAFC]"
            />
            <Button
              type="submit"
              variant="lime"
              size="icon"
              disabled={loading || !input.trim()}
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
