import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Heart,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Restaurant } from '../../shared/types.ts';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { DIET_LABELS, formatINR, getCuisineImage, STATUS_LABELS } from '../lib/images.ts';

const QUICK_PROMPTS = [
  'Order something spicy under 300 that arrives in 30 minutes',
  'Show me top Jain-friendly lunches nearby',
  'Find high-rated South Indian spots open now',
];

export function DashboardPage() {
  const {
    profile,
    cart,
    orders,
    favorites,
    favoriteIds,
    recentlyViewed,
    navigate,
    toggleFavorite,
  } = useApp();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [promptInput, setPromptInput] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiFetch<{ restaurants: Restaurant[] }>('/api/restaurants')
      .then((res) => {
        if (!cancelled) setRestaurants(res.restaurants);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const cityRecommended = useMemo(() => {
    const city = profile?.city?.toLowerCase();
    const filtered = city
      ? restaurants.filter((r) => r.city.toLowerCase() === city && r.is_open)
      : restaurants.filter((r) => r.is_open);
    return filtered.slice(0, 4);
  }, [profile?.city, restaurants]);

  const cuisineCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of restaurants) {
      map.set(r.cuisine, (map.get(r.cuisine) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([cuisine, count]) => ({ cuisine, count }))
      .sort((a, b) => b.count - a.count);
  }, [restaurants]);

  const handlePromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = promptInput.trim();
    if (!text) return;
    navigate('genie', { geniePrompt: text });
  };

  return (
    <div className="space-y-6">
      {/* Welcome & Genie Prompt Composer */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 lg:p-7">
        <div className="grid lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#6366F1]">
              <Sparkles className="w-4 h-4" />
              Welcome back, {profile?.name ?? 'Guest'}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111827]">
              What would you like to order in {profile?.city ?? 'Bengaluru'} today?
            </h2>
            <p className="text-sm text-slate-600 max-w-2xl">
              Genie automatically enforces your <strong className="text-[#111827]">{DIET_LABELS[profile?.diet ?? 'veg']}</strong> diet
              {profile?.allergens.length ? ` and blocks ${profile.allergens.join(', ')}` : ''} with a default budget of{' '}
              <span className="font-mono tabular-nums font-semibold">{formatINR(profile?.budget ?? 600)}</span>.
            </p>
            <form onSubmit={handlePromptSubmit} className="pt-2 flex flex-col sm:flex-row gap-2.5 max-w-2xl">
              <input
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="Ask Genie: e.g. spicy veg dosa under ₹300, no peanuts…"
                className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25 focus:border-[#6366F1]"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#6366F1] text-white text-sm font-semibold hover:bg-[#4F46E5] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Ask Genie
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
            <div className="flex flex-wrap gap-2 pt-1">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => navigate('genie', { geniePrompt: qp })}
                  className="text-xs px-3 py-1.5 rounded-lg bg-[#F8FAFC] border border-slate-200 text-slate-600 hover:border-[#6366F1] hover:text-[#4F46E5] transition-colors cursor-pointer"
                >
                  {qp}
                </button>
              ))}
            </div>
          </div>

          {/* Dietary & Cart Summary Strip */}
          <div className="lg:col-span-4 space-y-3 border-t lg:border-t-0 lg:border-l border-slate-200 pt-5 lg:pt-0 lg:pl-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Current Cart</span>
              <button
                type="button"
                onClick={() => navigate('cart')}
                className="text-xs font-semibold text-[#6366F1] hover:underline cursor-pointer"
              >
                View cart
              </button>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="font-mono tabular-nums text-2xl font-bold text-[#111827]">
                {formatINR(cart?.totals.total ?? 0)}
              </span>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {cart?.totals.item_count ?? 0} item(s)
              </span>
            </div>
            <div className="h-px bg-slate-100" />
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0" />
              <span>
                {DIET_LABELS[profile?.diet ?? 'veg']} ·{' '}
                {profile?.allergens.length ? `Blocking ${profile.allergens.join(', ')}` : 'No allergen blocks'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('preferences')}
              className="text-xs font-semibold text-[#6366F1] hover:underline cursor-pointer"
            >
              Update dietary guardrails →
            </button>
          </div>
        </div>
      </section>

      {/* KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Catalog Open Now</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#111827] mt-1">
            {restaurants.filter((r) => r.is_open).length}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">of {restaurants.length} restaurants</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Orders Placed</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#111827] mt-1">{orders.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {orders.filter((o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED').length} active now
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Saved Favorites</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#111827] mt-1">{favorites.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">quick-access kitchens</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Budget Cap</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#111827] mt-1">
            {formatINR(profile?.budget ?? 600)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">gate above ₹2,000</div>
        </div>
      </section>

      {/* Recommended Restaurants */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-[#111827]">Recommended in {profile?.city ?? 'your city'}</h3>
            <p className="text-xs text-slate-500">Top-rated open kitchens computed with Haversine ETA</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('discover')}
            className="text-sm font-semibold text-[#6366F1] hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            Browse all →
          </button>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-slate-100" />
                <div className="p-4 space-y-2">
                  <div className="h-4 bg-slate-100 rounded w-3/4" />
                  <div className="h-3 bg-slate-100 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cityRecommended.map((r) => {
              const fav = favoriteIds.has(r.id);
              return (
                <div
                  key={r.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-[#6366F1]/60 transition-colors flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => navigate('restaurant', { restaurantId: r.id })}
                    className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden cursor-pointer block"
                  >
                    <img
                      src={getCuisineImage(r.cuisine)}
                      alt={`${r.name} ${r.cuisine}`}
                      className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                      referrerPolicy="no-referrer"
                    />
                  </button>
                  <div className="p-4 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => navigate('restaurant', { restaurantId: r.id })}
                        className="text-left min-w-0 cursor-pointer"
                      >
                        <h4 className="text-sm font-bold text-[#111827] truncate hover:text-[#6366F1]">
                          {r.name}
                        </h4>
                        <div className="text-xs text-slate-500 mt-0.5 truncate">
                          {r.cuisine} · {'₹'.repeat(r.price_band)}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(r)}
                        aria-label="Toggle favorite"
                        className={`p-1 rounded-lg cursor-pointer shrink-0 ${
                          fav ? 'text-[#DC2626]' : 'text-slate-300 hover:text-slate-500'
                        }`}
                      >
                        <Heart className="w-4 h-4" fill={fav ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                    <div className="mt-auto pt-3 flex items-center justify-between text-xs text-slate-600 font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#111827]">
                        <Star className="w-3.5 h-3.5 text-amber-500" fill="currentColor" />
                        {r.rating.toFixed(1)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Clock className="w-3.5 h-3.5" />
                        {r.eta_minutes ?? 25} min
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Cuisine Chart + Recent Orders + Recently Viewed */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-base font-bold text-[#111827]">Popular Categories</h3>
          <p className="text-xs text-slate-500 mb-4">Distribution across the 120 official restaurants</p>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cuisineCounts} layout="vertical" margin={{ left: 10, right: 16 }}>
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="cuisine"
                  width={95}
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F3F0FF' }}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                />
                <Bar dataKey="count" fill="#6366F1" radius={[0, 6, 6, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#111827]">Recent Orders</h3>
              <p className="text-xs text-slate-500">Live status synced from the commerce backend</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('orders')}
              className="text-xs font-semibold text-[#6366F1] hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <ShoppingBag className="w-8 h-8 text-slate-300 mb-2" />
              <div className="text-sm font-semibold text-[#111827]">No orders yet</div>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Ask Genie for a safe meal recommendation or browse menus to place your first order.
              </p>
              <button
                type="button"
                onClick={() => navigate('menus')}
                className="mt-4 px-4 py-2 rounded-lg bg-[#F3F0FF] text-[#4F46E5] text-xs font-semibold hover:bg-indigo-100 cursor-pointer"
              >
                Explore Menus
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {orders.slice(0, 4).map((o) => (
                <div key={o.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#111827] truncate">{o.restaurant_name}</div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {o.id} · {o.totals.item_count} item(s) · {STATUS_LABELS[o.status]}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono tabular-nums text-sm font-bold text-[#111827]">
                      {formatINR(o.totals.total)}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate('tracking', { orderId: o.id })}
                      className="text-xs font-semibold text-[#6366F1] hover:underline cursor-pointer"
                    >
                      Track
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recently Viewed & Favorites */}
      {(recentlyViewed.length > 0 || favorites.length > 0) && (
        <section className="grid md:grid-cols-2 gap-6">
          {recentlyViewed.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-bold text-[#111827] mb-3">Recently Viewed</h3>
              <div className="divide-y divide-slate-100">
                {recentlyViewed.slice(0, 4).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => navigate('restaurant', { restaurantId: r.id })}
                    className="w-full py-2.5 flex items-center justify-between text-left hover:text-[#6366F1] cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#111827]">{r.name}</div>
                      <div className="text-xs text-slate-500">{r.cuisine} · {r.city}</div>
                    </div>
                    <span className="font-mono tabular-nums text-xs text-slate-500">{r.rating.toFixed(1)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {favorites.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-bold text-[#111827] mb-3">Favorite Kitchens</h3>
              <div className="divide-y divide-slate-100">
                {favorites.slice(0, 4).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => navigate('restaurant', { restaurantId: r.id })}
                    className="w-full py-2.5 flex items-center justify-between text-left hover:text-[#6366F1] cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#111827]">{r.name}</div>
                      <div className="text-xs text-slate-500">{r.cuisine} · {r.city}</div>
                    </div>
                    <span className="font-mono tabular-nums text-xs text-slate-500">{r.eta_minutes ?? 25} min</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
