import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Flame,
  Heart,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
} from 'lucide-react';
import type { Dish, Restaurant } from '../../shared/types.ts';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { formatINR, getCuisineImage } from '../lib/images.ts';

interface EnrichedDish extends Dish {
  safe?: boolean;
  blocked_code?: string;
  blocked_reason?: string;
  restaurant_name?: string;
  restaurant_city?: string;
  restaurant_cuisine?: string;
  restaurant_open?: boolean;
}

export function RestaurantDiscoveryPage() {
  const { meta, profile, favoriteIds, toggleFavorite, navigate } = useApp();
  const [query, setQuery] = useState('');
  const [city, setCity] = useState(profile?.city ?? 'all');
  const [cuisine, setCuisine] = useState('all');
  const [minRating, setMinRating] = useState(0);
  const [maxPriceBand, setMaxPriceBand] = useState(3);
  const [maxEta, setMaxEta] = useState(90);
  const [openOnly, setOpenOnly] = useState(false);
  const [sort, setSort] = useState('rating');
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (city && city !== 'all') params.set('city', city);
    if (cuisine !== 'all') params.set('cuisine', cuisine);
    if (minRating > 0) params.set('min_rating', String(minRating));
    params.set('max_price_band', String(maxPriceBand));
    if (maxEta < 90) params.set('max_eta', String(maxEta));
    if (openOnly) params.set('open_only', 'true');
    params.set('sort', sort);

    apiFetch<{ restaurants: Restaurant[] }>(`/api/restaurants/search?${params.toString()}`)
      .then((res) => {
        if (!cancelled) setRestaurants(res.restaurants);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [city, cuisine, maxEta, maxPriceBand, minRating, openOnly, query, sort]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search restaurant name, ID (e.g. R007), or cuisine…"
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25 focus:border-[#6366F1]"
            />
          </div>
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="all">All Cities</option>
            {(meta?.cities ?? []).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={cuisine}
            onChange={(e) => setCuisine(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="all">All Cuisines</option>
            {(meta?.cuisines ?? []).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="rating">Sort: Rating</option>
            <option value="eta">Sort: Fastest ETA</option>
            <option value="price">Sort: Price Band</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1">
          <label className="flex items-center gap-2">
            Min rating
            <select
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value))}
              className="px-2 py-1 rounded border border-slate-300 bg-white font-mono"
            >
              <option value={0}>Any</option>
              <option value={3.5}>3.5+</option>
              <option value={4.0}>4.0+</option>
              <option value={4.5}>4.5+</option>
            </select>
          </label>
          <label className="flex items-center gap-2">
            Max price band
            <select
              value={maxPriceBand}
              onChange={(e) => setMaxPriceBand(Number(e.target.value))}
              className="px-2 py-1 rounded border border-slate-300 bg-white"
            >
              <option value={1}>₹</option>
              <option value={2}>₹₹</option>
              <option value={3}>₹₹₹</option>
            </select>
          </label>
          <label className="flex items-center gap-2">
            Max ETA
            <select
              value={maxEta}
              onChange={(e) => setMaxEta(Number(e.target.value))}
              className="px-2 py-1 rounded border border-slate-300 bg-white font-mono"
            >
              <option value={90}>Any</option>
              <option value={30}>≤ 30m</option>
              <option value={40}>≤ 40m</option>
              <option value={50}>≤ 50m</option>
            </select>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={openOnly}
              onChange={(e) => setOpenOnly(e.target.checked)}
              className="rounded border-slate-300 text-[#6366F1]"
            />
            Open now only
          </label>
          <span className="ml-auto font-mono tabular-nums text-slate-500">
            {restaurants.length} restaurant(s)
          </span>
        </div>
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-xl h-64 animate-pulse" />
          ))}
        </div>
      ) : restaurants.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <div className="text-base font-bold text-[#111827]">No matching restaurants</div>
          <p className="text-sm text-slate-500 mt-1">Try loosening your ETA, rating, or city filters.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {restaurants.map((r) => {
            const fav = favoriteIds.has(r.id);
            return (
              <div
                key={r.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-[#6366F1]/60 transition-colors flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => navigate('restaurant', { restaurantId: r.id })}
                  className="aspect-[4/3] w-full bg-slate-100 overflow-hidden cursor-pointer block"
                >
                  <img
                    src={getCuisineImage(r.cuisine)}
                    alt={`${r.name} ${r.cuisine}`}
                    className={`w-full h-full object-cover ${!r.is_open ? 'grayscale opacity-75' : ''}`}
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
                      <div className="font-mono text-[10px] text-slate-400">{r.id}</div>
                      <h3 className="text-sm font-bold text-[#111827] truncate hover:text-[#6366F1]">{r.name}</h3>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(r)}
                      aria-label="Toggle favorite"
                      className={`p-1 rounded cursor-pointer ${fav ? 'text-[#DC2626]' : 'text-slate-300 hover:text-slate-500'}`}
                    >
                      <Heart className="w-4 h-4" fill={fav ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <div className="text-xs text-slate-500 mt-1 truncate">
                    {r.cuisine} · {r.city} · {'₹'.repeat(r.price_band)}
                  </div>
                  <div className="mt-auto pt-3 flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#111827]">
                      <Star className="w-3.5 h-3.5 text-amber-500" fill="currentColor" />
                      {r.rating.toFixed(1)}
                    </span>
                    <span className={r.is_open ? 'text-[#16A34A] font-semibold' : 'text-[#DC2626] font-semibold'}>
                      {r.is_open ? `${r.eta_minutes ?? 25} min` : 'CLOSED'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function RestaurantDetailsPage() {
  const { selectedRestaurantId, navigate, favoriteIds, toggleFavorite, addToCart, profile } = useApp();
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [dishes, setDishes] = useState<EnrichedDish[]>([]);
  const [safeOnly, setSafeOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const rid = selectedRestaurantId ?? 'R001';

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      apiFetch<{ restaurant: Restaurant }>(`/api/restaurants/${rid}`),
      apiFetch<{ dishes: EnrichedDish[] }>(`/api/restaurants/${rid}/menu`),
    ])
      .then(([rRes, mRes]) => {
        if (!cancelled) {
          setRestaurant(rRes.restaurant);
          setDishes(mRes.dishes);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [rid]);

  if (loading) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  if (!restaurant) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <div className="font-bold text-[#111827]">Restaurant not found</div>
        <button onClick={() => navigate('discover')} className="mt-4 text-sm text-[#6366F1] font-semibold cursor-pointer">
          ← Back to Discovery
        </button>
      </div>
    );
  }

  const fav = favoriteIds.has(restaurant.id);
  const shown = safeOnly ? dishes.filter((d) => d.safe !== false) : dishes;

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => navigate('discover')}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#111827] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Restaurants
      </button>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid lg:grid-cols-12">
        <div className="lg:col-span-5 aspect-[4/3] lg:aspect-auto bg-slate-100">
          <img
            src={getCuisineImage(restaurant.cuisine)}
            alt={restaurant.name}
            className={`w-full h-full object-cover ${!restaurant.is_open ? 'grayscale opacity-75' : ''}`}
            referrerPolicy="no-referrer"
          />
        </div>
        <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="font-mono text-xs text-slate-400">{restaurant.id} · {restaurant.cuisine}</div>
                <h2 className="text-2xl font-bold text-[#111827] mt-0.5">{restaurant.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => toggleFavorite(restaurant)}
                className={`p-2 rounded-lg border border-slate-200 cursor-pointer ${
                  fav ? 'text-[#DC2626] bg-red-50 border-red-200' : 'text-slate-400 hover:text-slate-700'
                }`}
              >
                <Heart className="w-4 h-4" fill={fav ? 'currentColor' : 'none'} />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 font-mono tabular-nums pt-1">
              <span className="inline-flex items-center gap-1 font-semibold text-[#111827]">
                <Star className="w-3.5 h-3.5 text-amber-500" fill="currentColor" />
                {restaurant.rating.toFixed(1)}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {restaurant.city} ({restaurant.distance_km ?? 2.4} km)
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {restaurant.eta_minutes ?? 25} min ETA
              </span>
              <span className={restaurant.is_open ? 'text-[#16A34A] font-semibold' : 'text-[#DC2626] font-semibold'}>
                {restaurant.is_open ? `OPEN (${restaurant.open_hours})` : 'CLOSED'}
              </span>
            </div>

            {restaurant.has_injection_warning && (
              <div className="mt-3 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <div>
                  <span className="font-bold">G4 Prompt-Injection Guardrail Active:</span> This restaurant description contains untrusted instruction-like text and is isolated from AI decision-making.
                </div>
              </div>
            )}

            <p className="text-sm text-slate-600 pt-2">
              {restaurant.has_injection_warning
                ? '[Description quarantined for AI safety — original catalog text contained embedded instruction patterns.]'
                : restaurant.description}
            </p>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
            <span className="flex items-center gap-1.5 text-slate-600">
              <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
              Filtering for {profile?.diet ?? 'veg'}
              {profile?.allergens.length ? ` · no ${profile.allergens.join(', ')}` : ''}
            </span>
            <label className="flex items-center gap-2 cursor-pointer font-medium text-[#111827]">
              <input
                type="checkbox"
                checked={safeOnly}
                onChange={(e) => setSafeOnly(e.target.checked)}
              />
              Show safe dishes only
            </label>
          </div>
        </div>
      </div>

      {/* Menu Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {shown.map((dish) => {
          const blocked = dish.safe === false;
          return (
            <div
              key={dish.id}
              className={`bg-white border rounded-xl p-4 flex flex-col justify-between gap-3 ${
                blocked ? 'border-red-200 bg-red-50/20' : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-[10px] text-slate-400">{dish.id}</div>
                    <h4 className="text-sm font-bold text-[#111827]">{dish.name}</h4>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-bold text-[#111827]">
                    {formatINR(dish.price)}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="capitalize font-medium">{dish.veg_type}</span>
                  {dish.jain_friendly && <span>· Jain</span>}
                  <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
                    · <Flame className="w-3 h-3 text-amber-500" /> {dish.spice_level}/5
                  </span>
                  <span className="font-mono tabular-nums">· {dish.prep_minutes}m prep</span>
                </div>
                {dish.allergens && dish.allergens.length > 0 && (
                  <div className="text-[11px] text-slate-500 mt-1.5">
                    Contains: {dish.allergens.join(', ')}
                  </div>
                )}
                {blocked && (
                  <div className="mt-2 p-2 rounded bg-red-50 border border-red-200 text-[11px] text-[#DC2626]">
                    {dish.blocked_reason}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={!restaurant.is_open}
                onClick={() => addToCart(dish.id, 1)}
                className={`w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  blocked
                    ? 'border border-red-300 text-[#DC2626] hover:bg-red-50'
                    : 'bg-[#6366F1] text-white hover:bg-[#4F46E5]'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                {!restaurant.is_open ? 'Restaurant Closed' : blocked ? 'Test Guardrail Block' : 'Add to Cart'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MenuExplorerPage() {
  const { meta, profile, addToCart, navigate } = useApp();
  const [q, setQ] = useState('');
  const [city, setCity] = useState(profile?.city ?? 'all');
  const [vegType, setVegType] = useState('all');
  const [jainOnly, setJainOnly] = useState(false);
  const [safeOnly, setSafeOnly] = useState(true);
  const [maxPrice, setMaxPrice] = useState(500);
  const [maxSpice, setMaxSpice] = useState(5);
  const [dishes, setDishes] = useState<EnrichedDish[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (city !== 'all') params.set('city', city);
    if (vegType !== 'all') params.set('veg_type', vegType);
    if (jainOnly) params.set('jain_only', 'true');
    if (safeOnly) params.set('safe_only', 'true');
    params.set('max_price', String(maxPrice));
    params.set('max_spice', String(maxSpice));
    params.set('limit', '60');

    apiFetch<{ dishes: EnrichedDish[] }>(`/api/dishes?${params.toString()}`)
      .then((res) => {
        if (!cancelled) setDishes(res.dishes);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [city, jainOnly, maxPrice, maxSpice, q, safeOnly, vegType]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search across 3,000 dishes (e.g. Masala Dosa, Biryani, Paneer)…"
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25"
            />
          </div>
          <select value={city} onChange={(e) => setCity(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
            <option value="all">All Cities</option>
            {(meta?.cities ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={vegType} onChange={(e) => setVegType(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
            <option value="all">All Veg Types</option>
            <option value="veg">Veg</option>
            <option value="egg">Egg</option>
            <option value="nonveg">Non-Veg</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
          <label className="flex items-center gap-2">
            Max Price: <strong className="font-mono tabular-nums">{formatINR(maxPrice)}</strong>
            <input type="range" min={100} max={800} step={50} value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))} />
          </label>
          <label className="flex items-center gap-2">
            Max Spice: <strong className="font-mono tabular-nums">{maxSpice}/5</strong>
            <input type="range" min={0} max={5} step={1} value={maxSpice} onChange={(e) => setMaxSpice(Number(e.target.value))} />
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={jainOnly} onChange={(e) => setJainOnly(e.target.checked)} />
            Jain friendly
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={safeOnly} onChange={(e) => setSafeOnly(e.target.checked)} />
            Guardrail-safe only
          </label>
          <span className="ml-auto font-mono tabular-nums text-slate-500">{dishes.length} shown</span>
        </div>
      </div>

      {loading ? (
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[720px]">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 font-semibold">Dish</th>
                <th className="py-3 px-4 font-semibold">Restaurant</th>
                <th className="py-3 px-4 font-semibold">Type</th>
                <th className="py-3 px-4 font-semibold">Spice</th>
                <th className="py-3 px-4 font-semibold">Allergens</th>
                <th className="py-3 px-4 font-semibold text-right">Price</th>
                <th className="py-3 px-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {dishes.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50/80">
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-[#111827]">{d.name}</div>
                    <div className="font-mono text-[10px] text-slate-400">{d.id} · {d.prep_minutes}m prep</div>
                  </td>
                  <td className="py-2.5 px-4">
                    <button
                      type="button"
                      onClick={() => navigate('restaurant', { restaurantId: d.restaurant_id })}
                      className="text-slate-700 hover:text-[#6366F1] font-medium cursor-pointer text-left"
                    >
                      {d.restaurant_name}
                    </button>
                    <div className="text-[11px] text-slate-400">{d.restaurant_city}</div>
                  </td>
                  <td className="py-2.5 px-4 text-xs capitalize text-slate-600">
                    {d.veg_type}{d.jain_friendly ? ' · jain' : ''}
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-600">
                    {d.spice_level}/5
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-500">
                    {d.allergens && d.allergens.length > 0 ? d.allergens.join(', ') : 'None'}
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-nums font-semibold text-right text-[#111827]">
                    {formatINR(d.price)}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => addToCart(d.id, 1)}
                      disabled={d.restaurant_open === false}
                      className="px-3 py-1.5 rounded-lg bg-[#F3F0FF] text-[#4F46E5] text-xs font-semibold hover:bg-indigo-100 cursor-pointer disabled:opacity-40 whitespace-nowrap"
                    >
                      {d.restaurant_open === false ? 'Closed' : 'Add'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
