import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Lock, ShieldCheck, Sparkles, Terminal, UtensilsCrossed } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { BrandMark, ToastStack } from '../components/AppShell.tsx';
import { HERO_IMAGE } from '../lib/images.ts';
import type { DietType } from '../../shared/types.ts';

const GUARDRAILS = [
  { code: 'G1', title: 'Allergen Blocking', detail: 'Blocks conflicting dishes and missing allergen metadata across search, cart, preview, and checkout.' },
  { code: 'G2', title: 'Dietary Enforcement', detail: 'Strict server rules for veg, jain, eggetarian, and nonveg profiles.' },
  { code: 'G3', title: 'Budget & High-Value Gate', detail: 'Server recalculates delivery fee + 5% GST and pauses orders above ₹2,000 for renewed approval.' },
  { code: 'G4', title: 'Prompt Injection Shield', detail: 'Isolates untrusted restaurant descriptions so embedded instructions never hijack ordering.' },
  { code: 'G5', title: 'Single-Use Confirmation', detail: 'Cryptographic 5-minute confirmation token bound to your cart version and fingerprint.' },
];

export function LandingPage() {
  const { navigate, meta, startQuickSession } = useApp();
  const [busy, setBusy] = useState(false);

  const handleQuickStart = async () => {
    setBusy(true);
    try {
      await startQuickSession('veg', 'Bengaluru');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#111827] flex flex-col">
      {/* Top Bar */}
      <header className="h-16 bg-white/90 backdrop-blur border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <button type="button" onClick={() => navigate('landing')} className="cursor-pointer">
            <BrandMark />
          </button>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('login')}
              className="px-3.5 py-1.5 text-sm font-semibold text-slate-700 hover:text-[#111827] cursor-pointer whitespace-nowrap shrink-0"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => navigate('register')}
              className="px-4 py-2 rounded-lg bg-[#6366F1] text-white text-sm font-semibold hover:bg-[#4F46E5] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Get started
            </button>
          </div>
        </div>
      </header>

      {/* Split Editorial Hero */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-16 lg:pb-20">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="text-xs font-semibold uppercase tracking-widest text-[#6366F1]">
              AI-Native Food Commerce · Model Context Protocol
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] text-[#111827]">
              Your Food.<br />Your Preferences.<br />Your AI.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              Twiggy Genie pairs natural-language ordering with strict server-side allergen, dietary, budget, and prompt-injection guardrails — exposed to external assistants over a secure remote MCP endpoint.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleQuickStart}
                disabled={busy}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#6366F1] text-white text-sm font-semibold hover:bg-[#4F46E5] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                {busy ? 'Preparing workspace…' : 'Launch Interactive Workspace'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('register')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-[#111827] hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Create free account
              </button>
            </div>
            <div className="pt-4 border-t border-slate-200 grid grid-cols-3 gap-6 max-w-lg">
              <div>
                <div className="font-mono tabular-nums text-2xl font-bold text-[#111827]">
                  {meta?.counts.restaurants ?? 120}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">Restaurants across 6 cities</div>
              </div>
              <div>
                <div className="font-mono tabular-nums text-2xl font-bold text-[#111827]">
                  {(meta?.counts.dishes ?? 3000).toLocaleString()}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">Verified menu dishes</div>
              </div>
              <div>
                <div className="font-mono tabular-nums text-2xl font-bold text-[#111827]">8</div>
                <div className="text-xs text-slate-500 mt-0.5">Authenticated MCP tools</div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="lg:col-span-6"
          >
            <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
              <div className="aspect-[16/10] w-full bg-slate-100 overflow-hidden">
                <img
                  src={HERO_IMAGE}
                  alt="Editorial spread of crispy South Indian dosa and saffron biryani on cool stone"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="p-5 flex items-center justify-between gap-4 border-t border-slate-100">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#111827]">Live Tool Trace &amp; Safety Check</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Every Genie reply executes real backend MCP tools with G1–G5 enforcement.
                  </div>
                </div>
                <div className="font-mono text-xs font-semibold text-[#16A34A] shrink-0">
                  /mcp · JSON-RPC 2.0
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Capabilities Strip */}
      <section className="bg-white border-y border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <div className="text-xs font-semibold uppercase tracking-widest text-[#6366F1]">
              Server-Side Guardrails
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111827] mt-2">
              Five safety gates enforced on every order path
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              Whether ordering through Genie AI, the web dashboard, or an external MCP client like Claude or Cursor, every mutation passes the exact same backend checks.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {GUARDRAILS.map((g) => (
              <div key={g.code} className="p-5 rounded-xl border border-slate-200 bg-[#F8FAFC] flex flex-col">
                <span className="font-mono text-xs font-bold text-[#6366F1] mb-2">{g.code}</span>
                <h3 className="text-sm font-bold text-[#111827] mb-1.5">{g.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{g.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture Highlights */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 grid md:grid-cols-3 gap-6">
        <div className="p-6 rounded-xl bg-white border border-slate-200">
          <UtensilsCrossed className="w-5 h-5 text-[#6366F1] mb-3" />
          <h3 className="text-base font-bold text-[#111827]">Official 120-Restaurant Catalog</h3>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Real coordinates, Haversine ETA modeling, 0–5 spice levels, allergen arrays, closed-store blocking, and embedded prompt-injection cases for live testing.
          </p>
        </div>
        <div className="p-6 rounded-xl bg-white border border-slate-200">
          <Terminal className="w-5 h-5 text-[#6366F1] mb-3" />
          <h3 className="text-base font-bold text-[#111827]">Remote Streamable HTTP MCP</h3>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Authenticated `/mcp` endpoint speaking JSON-RPC 2.0 with all 8 tools: search, menu, cart, preview, place, track, and cancel.
          </p>
        </div>
        <div className="p-6 rounded-xl bg-white border border-slate-200">
          <Lock className="w-5 h-5 text-[#6366F1] mb-3" />
          <h3 className="text-base font-bold text-[#111827]">Real-Time SSE Order Tracking</h3>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Watch orders transition live from Placed to Accepted, Preparing, Out for Delivery, and Delivered over authenticated Server-Sent Events.
          </p>
        </div>
      </section>

      <footer className="mt-auto border-t border-slate-200 bg-white py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>Twiggy Genie · Your Food. Your Preferences. Your AI.</span>
          <span>120 restaurants · 3,000 dishes · 8 MCP tools · G1–G5 guardrails</span>
        </div>
      </footer>
      <ToastStack />
    </div>
  );
}

export function LoginPage() {
  const { navigate, loginWithEmail, loginWithGoogle, startQuickSession, pushToast } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginWithEmail(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setError(msg);
      pushToast({ kind: 'error', title: 'Google sign-in failed', detail: msg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <div className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between">
        <button type="button" onClick={() => navigate('landing')} className="cursor-pointer">
          <BrandMark />
        </button>
        <button
          type="button"
          onClick={() => navigate('register')}
          className="text-sm font-semibold text-[#6366F1] hover:text-[#4F46E5] cursor-pointer"
        >
          Create account
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8">
          <h1 className="text-2xl font-bold text-[#111827] tracking-tight">Sign in to Twiggy Genie</h1>
          <p className="text-sm text-slate-600 mt-1">
            Access Genie AI, saved preferences, live tracking, and your MCP workspace.
          </p>

          {error && (
            <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626] font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25 focus:border-[#6366F1]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25 focus:border-[#6366F1]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[#6366F1] text-white text-sm font-semibold hover:bg-[#4F46E5] transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
            <div className="h-px flex-1 bg-slate-200" />
            OR
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleGoogle}
              disabled={loading}
              className="w-full py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-[#111827] hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60"
            >
              Continue with Google
            </button>
            <button
              type="button"
              onClick={() => startQuickSession('veg', 'Bengaluru')}
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[#F3F0FF] text-[#4F46E5] text-sm font-semibold hover:bg-indigo-100 transition-colors cursor-pointer disabled:opacity-60"
            >
              Instant Guest Session (Veg · Peanut-free)
            </button>
          </div>
        </div>
      </div>
      <ToastStack />
    </div>
  );
}

export function RegisterPage() {
  const { navigate, registerWithEmail, loginWithGoogle, meta } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [diet, setDiet] = useState<DietType>('veg');
  const [allergens, setAllergens] = useState<string[]>([]);
  const [budget, setBudget] = useState(600);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await registerWithEmail({ name, email, password, city, diet, allergens, budget });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <div className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between">
        <button type="button" onClick={() => navigate('landing')} className="cursor-pointer">
          <BrandMark />
        </button>
        <button
          type="button"
          onClick={() => navigate('login')}
          className="text-sm font-semibold text-[#6366F1] hover:text-[#4F46E5] cursor-pointer"
        >
          Sign in instead
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6366F1] mb-2">
            <ShieldCheck className="w-4 h-4" />
            Configure your safety profile
          </div>
          <h1 className="text-2xl font-bold text-[#111827] tracking-tight">Create your Twiggy Genie account</h1>
          <p className="text-sm text-slate-600 mt-1">
            Your dietary and allergen settings are enforced automatically across every menu search and order.
          </p>

          {error && (
            <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626] font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25 focus:border-[#6366F1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aarav@example.com"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25 focus:border-[#6366F1]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 chars"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25 focus:border-[#6366F1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">City</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25"
                >
                  {(meta?.cities ?? ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune']).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Default Budget (₹)</label>
                <input
                  type="number"
                  min={50}
                  max={50000}
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value) || 600)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Dietary preference (G2)</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['veg', 'jain', 'eggetarian', 'nonveg'] as DietType[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDiet(d)}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      diet === d
                        ? 'bg-[#F3F0FF] border-[#6366F1] text-[#4F46E5]'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Restricted allergens (G1)</label>
              <div className="flex flex-wrap gap-2">
                {(meta?.allergens ?? ['peanut', 'dairy', 'egg', 'gluten', 'tree_nut', 'soy', 'shellfish']).map((a) => {
                  const selected = allergens.includes(a);
                  return (
                    <button
                      key={a}
                      type="button"
                      onClick={() => toggleAllergen(a)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium capitalize cursor-pointer transition-colors ${
                        selected
                          ? 'bg-red-50 border-red-300 text-[#DC2626]'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {selected && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {a.replace('_', ' ')}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[#6366F1] text-white text-sm font-semibold hover:bg-[#4F46E5] transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Creating account…' : 'Create account'}
            </button>
          </form>

          <button
            type="button"
            onClick={loginWithGoogle}
            disabled={loading}
            className="mt-3 w-full py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-[#111827] hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Or continue with Google
          </button>
        </div>
      </div>
      <ToastStack />
    </div>
  );
}
