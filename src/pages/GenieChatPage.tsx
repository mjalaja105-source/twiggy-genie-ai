import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  MessageSquarePlus,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User,
  Wrench,
} from 'lucide-react';
import type {
  CartView,
  ConversationMessage,
  ConversationSummary,
  ToolExecutionLog,
} from '../../shared/types.ts';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { MarkdownLite } from '../components/MarkdownLite.tsx';
import { formatINR } from '../lib/images.ts';

const STARTER_PROMPTS = [
  'Find top-rated South Indian restaurants open now in Bengaluru',
  'I want prawn curry',
  'Check Dosa Junction 7 (R007) — are other restaurants closed?',
  'Order something spicy under 300 with no peanuts',
  'Something nice',
];

export function GenieChatPage() {
  const {
    profile,
    cart,
    initialGeniePrompt,
    clearInitialGeniePrompt,
    refreshCart,
    navigate,
    pushToast,
  } = useApp();

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [expandedTrace, setExpandedTrace] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await apiFetch<{ conversations: ConversationSummary[] }>('/api/conversations');
      setConversations(res.conversations);
    } catch {
      // ignore
    }
  }, []);

  const openConversation = useCallback(async (convId: string) => {
    setActiveConvId(convId);
    const res = await apiFetch<{ messages: ConversationMessage[] }>(`/api/conversations/${convId}/messages`);
    setMessages(res.messages);
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean || sending) return;
      setSending(true);
      setInput('');

      const optimisticUser: ConversationMessage = {
        id: `tmp-${Date.now()}`,
        conversation_id: activeConvId ?? 'pending',
        role: 'user',
        content: clean,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticUser]);

      try {
        const res = await apiFetch<{
          conversation_id: string;
          user_message: ConversationMessage;
          assistant_message: ConversationMessage;
          cart: CartView;
        }>('/api/chat', {
          method: 'POST',
          body: JSON.stringify({
            conversation_id: activeConvId ?? undefined,
            message: clean,
          }),
        });
        setActiveConvId(res.conversation_id);
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== optimisticUser.id),
          res.user_message,
          res.assistant_message,
        ]);
        await Promise.all([refreshCart(), loadConversations()]);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach Genie AI.';
        pushToast({ kind: 'error', title: 'Chat error', detail: msg });
        setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      } finally {
        setSending(false);
      }
    },
    [activeConvId, loadConversations, pushToast, refreshCart, sending]
  );

  useEffect(() => {
    if (initialGeniePrompt) {
      const prompt = initialGeniePrompt;
      clearInitialGeniePrompt();
      sendMessage(prompt);
    }
  }, [clearInitialGeniePrompt, initialGeniePrompt, sendMessage]);

  const startNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
  };

  const renderTraceBadge = (trace: ToolExecutionLog) => {
    const isBlocked = trace.status === 'blocked';
    const isErr = trace.status === 'error';
    const open = expandedTrace === trace.id;
    return (
      <div
        key={trace.id}
        className={`rounded-lg border text-xs overflow-hidden ${
          isBlocked
            ? 'bg-red-50/70 border-red-200'
            : isErr
            ? 'bg-amber-50/70 border-amber-200'
            : 'bg-[#F8FAFC] border-slate-200'
        }`}
      >
        <button
          type="button"
          onClick={() => setExpandedTrace(open ? null : trace.id)}
          className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Wrench className={`w-3.5 h-3.5 shrink-0 ${isBlocked ? 'text-[#DC2626]' : 'text-[#6366F1]'}`} />
            <span className="font-mono font-semibold text-[#111827] truncate">{trace.tool_name}</span>
            {trace.guardrail_triggered && (
              <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700 shrink-0">
                {trace.guardrail_triggered}
              </span>
            )}
          </span>
          <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
            {trace.status.toUpperCase()} · {trace.duration_ms}ms
          </span>
        </button>
        {open && (
          <div className="px-3 pb-2.5 pt-1 border-t border-slate-200/70 space-y-1.5 text-[11px]">
            <div className="text-slate-700">{trace.output_summary}</div>
            <div className="font-mono text-slate-500 break-all">
              args: {JSON.stringify(trace.input)}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="grid xl:grid-cols-12 gap-5 min-h-[calc(100vh-8.5rem)]">
      {/* Left Conversation History */}
      <aside className="xl:col-span-3 bg-white border border-slate-200 rounded-xl flex flex-col max-h-[calc(100vh-8.5rem)]">
        <div className="p-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-[#111827]">Sessions</span>
          <button
            type="button"
            onClick={startNewChat}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F3F0FF] text-[#4F46E5] text-xs font-semibold hover:bg-indigo-100 cursor-pointer"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            New
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.length === 0 ? (
            <div className="p-4 text-xs text-slate-400 text-center">
              Your Genie conversations will appear here.
            </div>
          ) : (
            conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => openConversation(c.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                  activeConvId === c.id ? 'bg-[#F3F0FF] text-[#4F46E5]' : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="text-xs font-semibold truncate">{c.title}</div>
                <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                  {c.message_count} messages
                </div>
              </button>
            ))
          )}
        </div>
        {profile && (
          <div className="p-3.5 border-t border-slate-200 bg-[#F8FAFC] rounded-b-xl space-y-1 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-[#111827]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
              Active Guardrails
            </div>
            <div className="text-slate-600">
              Diet: <strong className="capitalize">{profile.diet}</strong> · City: <strong>{profile.city}</strong>
            </div>
            <div className="text-slate-600">
              Allergens: {profile.allergens.length ? profile.allergens.join(', ') : 'None'}
            </div>
          </div>
        )}
      </aside>

      {/* Center Chat Thread */}
      <section className="xl:col-span-6 bg-white border border-slate-200 rounded-xl flex flex-col max-h-[calc(100vh-8.5rem)] min-h-[520px]">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#F3F0FF] text-[#6366F1] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-[#111827]">Genie AI Assistant</div>
              <div className="text-[11px] text-slate-500">
                Backed by Gemini Interactions API &amp; 8 shared MCP tools
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4">
              <div className="w-12 h-12 rounded-2xl bg-[#F3F0FF] text-[#6366F1] flex items-center justify-center mb-4">
                <Bot className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-[#111827]">How can Genie help you eat well today?</h3>
              <p className="text-sm text-slate-500 mt-1 max-w-md">
                Ask in plain English. Every search, allergen check, cart update, and order preview runs through authenticated MCP tools.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2 max-w-lg">
                {STARTER_PROMPTS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => sendMessage(sp)}
                    className="text-xs px-3 py-2 rounded-lg border border-slate-200 bg-[#F8FAFC] text-slate-700 hover:border-[#6366F1] hover:text-[#4F46E5] transition-colors cursor-pointer"
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'assistant' && (
                  <div className="w-7 h-7 rounded-lg bg-[#F3F0FF] text-[#6366F1] flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles className="w-3.5 h-3.5" />
                  </div>
                )}
                <div className={`max-w-[85%] space-y-2 ${m.role === 'user' ? 'items-end flex flex-col' : ''}`}>
                  <div
                    className={`rounded-2xl px-4 py-3 text-sm ${
                      m.role === 'user'
                        ? 'bg-[#6366F1] text-white'
                        : 'bg-[#F8FAFC] border border-slate-200 text-[#111827]'
                    }`}
                  >
                    {m.role === 'user' ? (
                      <p className="leading-relaxed whitespace-pre-wrap">{m.content}</p>
                    ) : (
                      <MarkdownLite content={m.content} />
                    )}
                  </div>

                  {m.injection_defended && (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-medium text-amber-800">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      G4 Shield: Untrusted prompt-injection text was detected, isolated, and ignored.
                    </div>
                  )}

                  {m.tool_traces && m.tool_traces.length > 0 && (
                    <div className="space-y-1.5 pt-0.5">
                      {m.tool_traces.map((tr) => renderTraceBadge(tr))}
                    </div>
                  )}
                </div>
                {m.role === 'user' && (
                  <div className="w-7 h-7 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>
            ))
          )}

          {sending && (
            <div className="flex gap-3 items-start">
              <div className="w-7 h-7 rounded-lg bg-[#F3F0FF] text-[#6366F1] flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5 animate-pulse" />
              </div>
              <div className="px-4 py-3 rounded-2xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-500">
                Running MCP tools and checking G1–G5 guardrails…
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="p-3.5 border-t border-slate-200 flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Genie to find dishes, check menus, add to cart, or preview an order…"
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25 focus:border-[#6366F1]"
            disabled={sending}
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#6366F1] text-white text-sm font-semibold hover:bg-[#4F46E5] transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </section>

      {/* Right Live Cart Panel */}
      <aside className="xl:col-span-3 bg-white border border-slate-200 rounded-xl flex flex-col max-h-[calc(100vh-8.5rem)]">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#6366F1]" />
            <span className="text-sm font-bold text-[#111827]">Live Cart</span>
          </div>
          <span className="font-mono text-xs text-slate-400">v{cart?.version ?? 1}</span>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {!cart || cart.items.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              Your cart updates live as Genie calls <code className="font-mono">add_to_cart</code>.
            </div>
          ) : (
            <div className="space-y-3">
              {cart.restaurant && (
                <div className="text-xs font-semibold text-[#111827] pb-2 border-b border-slate-100">
                  {cart.restaurant.name} · {cart.restaurant.city}
                </div>
              )}
              {cart.items.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#111827] truncate">{item.name}</div>
                    <div className="text-slate-500 font-mono tabular-nums">
                      {item.quantity} × {formatINR(item.unit_price)}
                    </div>
                  </div>
                  <div className="font-mono tabular-nums font-semibold text-[#111827] shrink-0">
                    {formatINR(item.line_total)}
                  </div>
                </div>
              ))}
              <div className="pt-3 border-t border-slate-200 space-y-1 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatINR(cart.totals.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Delivery ({cart.totals.distance_km} km)</span>
                  <span className="font-mono tabular-nums">{formatINR(cart.totals.delivery_fee)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>GST (5%)</span>
                  <span className="font-mono tabular-nums">{formatINR(cart.totals.gst)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-[#111827] pt-1">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">{formatINR(cart.totals.total)}</span>
                </div>
                {cart.totals.total > 2000 && (
                  <div className="mt-2 p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800 flex gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    High-value order gate (&gt; ₹2,000) active.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="p-3.5 border-t border-slate-200">
          <button
            type="button"
            onClick={() => navigate(cart && cart.items.length > 0 ? 'cart' : 'discover')}
            className="w-full py-2.5 rounded-lg bg-[#111827] text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {cart && cart.items.length > 0 ? 'Open Checkout Preview' : 'Browse Restaurants'}
          </button>
        </div>
      </aside>
    </div>
  );
}
