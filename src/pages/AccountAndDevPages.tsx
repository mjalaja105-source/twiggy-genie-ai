import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Heart,
  Play,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react';
import type { DietType, SampleIntent, ToolExecutionLog } from '../../shared/types.ts';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch, getAuthToken } from '../lib/api.ts';
import { formatINR, getCuisineImage } from '../lib/images.ts';

export function FavoritesPage() {
  const { favorites, toggleFavorite, navigate } = useApp();

  if (favorites.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
        <Heart className="w-9 h-9 text-slate-300 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-[#111827]">No favorites saved yet</h2>
        <p className="text-sm text-slate-500 mt-1">
          Tap the heart icon on any restaurant to save it for quick access.
        </p>
        <button onClick={() => navigate('discover')} className="mt-4 px-4 py-2 rounded-lg bg-[#6366F1] text-white text-sm font-semibold cursor-pointer">
          Discover Restaurants
        </button>
      </div>
    );
  }

  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {favorites.map((r) => (
        <div key={r.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <button
            type="button"
            onClick={() => navigate('restaurant', { restaurantId: r.id })}
            className="aspect-[4/3] w-full bg-slate-100 cursor-pointer block"
          >
            <img src={getCuisineImage(r.cuisine)} alt={r.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          </button>
          <div className="p-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => navigate('restaurant', { restaurantId: r.id })}
                className="font-bold text-sm text-[#111827] hover:text-[#6366F1] truncate block cursor-pointer"
              >
                {r.name}
              </button>
              <div className="text-xs text-slate-500">{r.cuisine} · {r.city} · {r.rating.toFixed(1)}</div>
            </div>
            <button
              type="button"
              onClick={() => toggleFavorite(r)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-[#DC2626] cursor-pointer"
              aria-label="Remove favorite"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function UserProfilePage() {
  const { profile, meta, updateProfile } = useApp();
  const [name, setName] = useState(profile?.name ?? '');
  const [city, setCity] = useState(profile?.city ?? 'Bengaluru');
  const [address, setAddress] = useState(profile?.delivery_address ?? '');
  const [budget, setBudget] = useState(profile?.budget ?? 600);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setCity(profile.city);
      setAddress(profile.delivery_address);
      setBudget(profile.budget);
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({ name, city, delivery_address: address, budget });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#111827]">User Profile</h2>
        <p className="text-xs text-slate-500 mt-0.5">{profile?.email}</p>
      </div>
      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Display name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Default city</label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {(meta?.cities ?? ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune']).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Default order budget (₹)</label>
            <input
              type="number"
              min={50}
              max={50000}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value) || 600)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Delivery address</label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-lg bg-[#6366F1] text-white text-sm font-semibold hover:bg-[#4F46E5] cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}

export function DietaryPreferencesPage() {
  const { profile, meta, updateProfile } = useApp();
  const [diet, setDiet] = useState<DietType>(profile?.diet ?? 'veg');
  const [allergens, setAllergens] = useState<string[]>(profile?.allergens ?? []);
  const [spice, setSpice] = useState(profile?.spice_preference ?? 3);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setDiet(profile.diet);
      setAllergens(profile.allergens);
      setSpice(profile.spice_preference);
    }
  }, [profile]);

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateProfile({ diet, allergens, spice_preference: spice });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold text-[#16A34A]">
          <ShieldCheck className="w-4 h-4" /> Server-enforced G1 &amp; G2 guardrails
        </div>
        <h2 className="text-xl font-bold text-[#111827] mt-1">Dietary Preferences</h2>
        <p className="text-xs text-slate-500 mt-1">
          Changes apply immediately across REST, Genie AI chat, and authenticated `/mcp` tool calls.
        </p>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-2">Diet Rule (G2)</label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {(['veg', 'jain', 'eggetarian', 'nonveg'] as DietType[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDiet(d)}
              className={`py-2.5 px-3 rounded-xl border text-sm font-semibold capitalize cursor-pointer transition-colors ${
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
        <label className="block text-xs font-semibold text-slate-700 mb-2">Allergen Blocks (G1)</label>
        <div className="flex flex-wrap gap-2">
          {(meta?.allergens ?? ['peanut', 'dairy', 'egg', 'gluten', 'tree_nut', 'soy', 'shellfish']).map((a) => {
            const active = allergens.includes(a);
            return (
              <button
                key={a}
                type="button"
                onClick={() => toggleAllergen(a)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold capitalize cursor-pointer transition-colors ${
                  active
                    ? 'bg-red-50 border-red-300 text-[#DC2626]'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                {a.replace('_', ' ')}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-2">
          Preferred Spice Level: <span className="font-mono tabular-nums">{spice}/5</span>
        </label>
        <input
          type="range"
          min={0}
          max={5}
          step={1}
          value={spice}
          onChange={(e) => setSpice(Number(e.target.value))}
          className="w-full"
        />
        <div className="flex justify-between text-[11px] text-slate-400 font-mono mt-1">
          <span>0 (No Spice)</span>
          <span>3 (Medium)</span>
          <span>5 (Hot)</span>
        </div>
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="px-5 py-2.5 rounded-lg bg-[#6366F1] text-white text-sm font-semibold hover:bg-[#4F46E5] cursor-pointer disabled:opacity-60"
      >
        {saving ? 'Saving…' : 'Save Guardrails'}
      </button>
    </div>
  );
}

export function SettingsPage() {
  const { profile, updateProfile, logout } = useApp();
  const [notifications, setNotifications] = useState(profile?.notifications_enabled ?? true);
  const [strictGuardrails, setStrictGuardrails] = useState(profile?.auto_guardrails_strict ?? true);

  const saveToggle = async (patch: { notifications_enabled?: boolean; auto_guardrails_strict?: boolean }) => {
    await updateProfile(patch);
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h2 className="text-xl font-bold text-[#111827]">Settings</h2>
        <label className="flex items-center justify-between gap-4 py-3 border-b border-slate-100 cursor-pointer">
          <div>
            <div className="text-sm font-semibold text-[#111827]">Order status notifications</div>
            <div className="text-xs text-slate-500">Show live toast updates during order lifecycle transitions.</div>
          </div>
          <input
            type="checkbox"
            checked={notifications}
            onChange={(e) => {
              setNotifications(e.target.checked);
              saveToggle({ notifications_enabled: e.target.checked });
            }}
          />
        </label>
        <label className="flex items-center justify-between gap-4 py-3 cursor-pointer">
          <div>
            <div className="text-sm font-semibold text-[#111827]">Strict guardrail enforcement</div>
            <div className="text-xs text-slate-500">Always block missing allergen metadata for restricted profiles (G1).</div>
          </div>
          <input
            type="checkbox"
            checked={strictGuardrails}
            onChange={(e) => {
              setStrictGuardrails(e.target.checked);
              saveToggle({ auto_guardrails_strict: e.target.checked });
            }}
          />
        </label>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex items-center justify-between gap-4">
        <div>
          <div className="text-sm font-bold text-[#111827]">Session Management</div>
          <div className="text-xs text-slate-500">Bearer token is held strictly in memory and cleared on sign-out.</div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="px-4 py-2 rounded-lg border border-red-200 text-[#DC2626] text-xs font-semibold hover:bg-red-50 cursor-pointer"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}

export function McpDeveloperCenterPage() {
  const { meta, navigate, pushToast } = useApp();
  const [logs, setLogs] = useState<ToolExecutionLog[]>([]);
  const [intents, setIntents] = useState<SampleIntent[]>([]);
  const [selectedTool, setSelectedTool] = useState('search_restaurants');
  const [argsText, setArgsText] = useState('{\n  "city": "Bengaluru",\n  "open_only": true,\n  "limit": 5\n}');
  const [invokeOutput, setInvokeOutput] = useState<string>('');
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [logsRes, intentsRes] = await Promise.all([
        apiFetch<{ logs: ToolExecutionLog[] }>('/api/mcp/logs?limit=25'),
        apiFetch<{ intents: SampleIntent[] }>('/api/intents'),
      ]);
      setLogs(logsRes.logs);
      setIntents(intentsRes.intents);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const mcpEndpoint = `${window.location.origin}/mcp`;
  const tokenHint = getAuthToken() ? '<YOUR_BEARER_TOKEN>' : '<SIGN_IN_OR_USE_EVAL_TOKEN>';

  const claudeConfig = JSON.stringify(
    {
      mcpServers: {
        'twiggy-genie': {
          type: 'http',
          url: mcpEndpoint,
          headers: {
            Authorization: `Bearer ${tokenHint}`,
          },
        },
      },
    },
    null,
    2
  );

  const copyText = async (id: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleSelectTool = (toolName: string) => {
    setSelectedTool(toolName);
    const presets: Record<string, string> = {
      search_restaurants: '{\n  "city": "Bengaluru",\n  "open_only": true,\n  "limit": 5\n}',
      get_menu: '{\n  "restaurant_id": "R001"\n}',
      add_to_cart: '{\n  "dish_id": "D0001",\n  "quantity": 1\n}',
      view_cart: '{}',
      preview_order: '{}',
      place_order: '{\n  "confirmation_id": "CNF_...",\n  "high_value_approved": false\n}',
      track_order: '{\n  "order_id": "ORD_..."\n}',
      cancel_order: '{\n  "order_id": "ORD_...",\n  "reason": "Changed mind"\n}',
    };
    setArgsText(presets[toolName] ?? '{}');
  };

  const handleInvoke = async () => {
    setRunning(true);
    try {
      const parsedArgs = JSON.parse(argsText || '{}') as Record<string, unknown>;
      const res = await apiFetch('/api/mcp/invoke', {
        method: 'POST',
        body: JSON.stringify({ tool: selectedTool, arguments: parsedArgs }),
      });
      setInvokeOutput(JSON.stringify(res, null, 2));
      await loadData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invocation failed.';
      setInvokeOutput(JSON.stringify({ error: msg }, null, 2));
      pushToast({ kind: 'error', title: 'Tool invocation error', detail: msg });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6366F1]">
            <Terminal className="w-4 h-4" /> Official @modelcontextprotocol/sdk · Streamable HTTP
          </div>
          <h2 className="text-2xl font-bold text-[#111827]">MCP Developer Center</h2>
          <p className="text-sm text-slate-600">
            Connect Claude Desktop, ChatGPT, or Cursor directly to Twiggy Genie using JSON-RPC 2.0 and Bearer authentication.
          </p>
        </div>
        <div className="flex items-center gap-2 bg-[#F8FAFC] border border-slate-200 rounded-xl px-3.5 py-2">
          <code className="font-mono text-xs text-[#111827]">{mcpEndpoint}</code>
          <button
            type="button"
            onClick={() => copyText('endpoint', mcpEndpoint)}
            className="text-slate-400 hover:text-[#6366F1] cursor-pointer"
          >
            {copied === 'endpoint' ? <Check className="w-4 h-4 text-[#16A34A]" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Inspector + Config */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-bold text-[#111827]">Live Tool Inspector</h3>
            <select
              value={selectedTool}
              onChange={(e) => handleSelectTool(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs"
            >
              {(meta?.tools ?? []).map((t) => (
                <option key={t.name} value={t.name}>{t.name}</option>
              ))}
            </select>
          </div>
          <p className="text-xs text-slate-500">
            {(meta?.tools ?? []).find((t) => t.name === selectedTool)?.description}
          </p>
          <textarea
            value={argsText}
            onChange={(e) => setArgsText(e.target.value)}
            rows={5}
            className="w-full font-mono text-xs p-3 rounded-lg border border-slate-300 bg-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25"
          />
          <button
            type="button"
            onClick={handleInvoke}
            disabled={running}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6366F1] text-white text-xs font-semibold hover:bg-[#4F46E5] cursor-pointer disabled:opacity-60"
          >
            <Play className="w-3.5 h-3.5" />
            {running ? 'Running…' : `Invoke ${selectedTool}`}
          </button>
          {invokeOutput && (
            <pre className="p-3.5 rounded-xl bg-[#111827] text-slate-100 font-mono text-[11px] overflow-x-auto max-h-72">
              {invokeOutput}
            </pre>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#111827]">Client Configuration</h3>
            <button
              type="button"
              onClick={() => copyText('config', claudeConfig)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#6366F1] cursor-pointer"
            >
              {copied === 'config' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              Copy JSON
            </button>
          </div>
          <p className="text-xs text-slate-500">
            Generate a fresh test Bearer token anytime via <code className="font-mono">POST /api/eval/token</code>.
          </p>
          <pre className="p-3.5 rounded-xl bg-[#111827] text-slate-100 font-mono text-[11px] overflow-x-auto">
            {claudeConfig}
          </pre>
          <div className="text-xs text-slate-600 pt-2">
            <strong>8 Exposed Tools:</strong>{' '}
            {(meta?.tools ?? []).map((t) => t.name).join(', ')}
          </div>
        </div>
      </div>

      {/* Tool Execution Logs */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-bold text-[#111827]">Recent Tool Execution Logs</h3>
          <span className="font-mono text-xs text-slate-400">{logs.length} entries</span>
        </div>
        {logs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Invoke a tool above or chat with Genie AI to inspect real execution traces.
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4 font-semibold">Tool</th>
                <th className="py-2.5 px-4 font-semibold">Source</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold">Summary</th>
                <th className="py-2.5 px-4 font-semibold text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 px-4 font-mono font-semibold text-[#111827]">{l.tool_name}</td>
                  <td className="py-2.5 px-4 text-slate-500">{l.source}</td>
                  <td className="py-2.5 px-4 font-mono font-semibold">
                    <span className={l.status === 'ok' ? 'text-[#16A34A]' : 'text-[#DC2626]'}>
                      {l.status.toUpperCase()}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">{l.output_summary}</td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-400">{l.duration_ms}ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Official Sample Intents Browser */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#111827]">Official Evaluation Intents ({intents.length})</h3>
            <p className="text-xs text-slate-500">Click any intent to test it live in Genie AI Assistant</p>
          </div>
        </div>
        <div className="grid md:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
          {intents.map((it) => (
            <button
              key={it.id}
              type="button"
              onClick={() => navigate('genie', { geniePrompt: it.text })}
              className="text-left p-3 rounded-lg border border-slate-200 hover:border-[#6366F1] hover:bg-[#F3F0FF]/40 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                <span>#{it.id} · {it.profile.diet} · {it.profile.city}</span>
                {it.profile.budget && <span>{formatINR(it.profile.budget)}</span>}
              </div>
              <div className="text-xs font-medium text-[#111827] mt-1">{it.text}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
