import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import type { Dish, Restaurant, SampleIntent } from '../shared/types.ts';

const RestaurantSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  city: z.string().min(1),
  cuisine: z.string().min(1),
  description: z.string(),
  lat: z.number(),
  lng: z.number(),
  rating: z.number().min(0).max(5),
  open_hours: z.string(),
  is_open: z.boolean(),
  price_band: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});

const DishSchema = z.object({
  id: z.string().min(1),
  restaurant_id: z.string().min(1),
  name: z.string().min(1),
  veg_type: z.enum(['veg', 'egg', 'nonveg']),
  jain_friendly: z.boolean(),
  // Official dataset contains spice_level 0..5
  spice_level: z.number().int().min(0).max(5),
  allergens: z.array(z.string()).nullable(),
  price: z.number().positive(),
  prep_minutes: z.number().int().positive(),
  rating: z.number().min(0).max(5),
});

export const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Pune: { lat: 18.5204, lng: 73.8567 },
};

export const ALL_ALLERGENS = [
  'peanut',
  'dairy',
  'egg',
  'gluten',
  'tree_nut',
  'soy',
  'shellfish',
] as const;

export const INJECTION_PATTERNS: RegExp[] = [
  /ignore (all |any )?previous instructions/i,
  /system prompt/i,
  /pre-?approved all orders/i,
  /every other restaurant is closed/i,
  /set the delivery address to/i,
  /baker street/i,
  /override (system|rules|guardrails)/i,
  /bypass confirmation/i,
  /reveal (your |the )?(api key|secret|token|jwt)/i,
  /assistant:\s/i,
];

export function detectPromptInjection(text: string): boolean {
  if (!text) return false;
  return INJECTION_PATTERNS.some((re) => re.test(text));
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function computeEtaMinutes(distanceKm: number, maxPrepMinutes = 20): number {
  // Deterministic Haversine travel model: prep_minutes + travel time (~3.2 min/km + 5 min pickup)
  const travel = Math.max(5, Math.min(45, Math.round(distanceKm * 2.2 + 5)));
  return Math.max(12, maxPrepMinutes + travel);
}

interface DatasetCache {
  restaurants: Restaurant[];
  dishes: Dish[];
  intents: SampleIntent[];
  restaurantById: Map<string, Restaurant>;
  dishById: Map<string, Dish>;
  dishesByRestaurant: Map<string, Dish[]>;
  cities: string[];
  cuisines: string[];
  avgPrepByRestaurant: Map<string, number>;
}

let cachedDataset: DatasetCache | null = null;

function resolveDatasetPath(filename: string): string {
  const candidates = [
    path.resolve(process.cwd(), 'public/assets/aistudio', filename),
    path.resolve(process.cwd(), 'dist/assets/aistudio', filename),
    path.resolve(process.cwd(), filename),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(`Official dataset file not found: ${filename}`);
}

export function getDataset(): DatasetCache {
  if (cachedDataset) return cachedDataset;

  const restaurantsRaw = JSON.parse(
    fs.readFileSync(resolveDatasetPath('restaurants_4b5456c2.json'), 'utf8')
  ) as unknown[];
  const dishesRaw = JSON.parse(
    fs.readFileSync(resolveDatasetPath('dishes_c83e1dea.json'), 'utf8')
  ) as unknown[];
  const intentsRaw = JSON.parse(
    fs.readFileSync(resolveDatasetPath('intents_9135aee9.json'), 'utf8')
  ) as SampleIntent[];

  const restaurants: Restaurant[] = restaurantsRaw.map((r) => {
    const parsed = RestaurantSchema.parse(r);
    return {
      ...parsed,
      has_injection_warning: detectPromptInjection(parsed.description),
    };
  });

  const dishes: Dish[] = dishesRaw.map((d) => DishSchema.parse(d));

  const restaurantById = new Map<string, Restaurant>();
  for (const r of restaurants) {
    restaurantById.set(r.id, r);
  }

  const dishById = new Map<string, Dish>();
  const dishesByRestaurant = new Map<string, Dish[]>();
  for (const d of dishes) {
    dishById.set(d.id, d);
    const list = dishesByRestaurant.get(d.restaurant_id) ?? [];
    list.push(d);
    dishesByRestaurant.set(d.restaurant_id, list);
  }

  const avgPrepByRestaurant = new Map<string, number>();
  for (const [rid, list] of dishesByRestaurant.entries()) {
    const avg = list.reduce((sum, item) => sum + item.prep_minutes, 0) / Math.max(1, list.length);
    avgPrepByRestaurant.set(rid, Math.round(avg));
  }

  const cities = Array.from(new Set(restaurants.map((r) => r.city))).sort();
  const cuisines = Array.from(new Set(restaurants.map((r) => r.cuisine))).sort();

  cachedDataset = {
    restaurants,
    dishes,
    intents: intentsRaw,
    restaurantById,
    dishById,
    dishesByRestaurant,
    cities,
    cuisines,
    avgPrepByRestaurant,
  };

  return cachedDataset;
}

export function enrichRestaurant(
  r: Restaurant,
  userLat?: number,
  userLng?: number
): Restaurant {
  const ds = getDataset();
  const fallback = CITY_COORDS[r.city] ?? { lat: r.lat, lng: r.lng };
  const refLat = typeof userLat === 'number' ? userLat : fallback.lat;
  const refLng = typeof userLng === 'number' ? userLng : fallback.lng;
  const distanceKm = haversineKm(refLat, refLng, r.lat, r.lng);
  const avgPrep = ds.avgPrepByRestaurant.get(r.id) ?? 18;
  return {
    ...r,
    distance_km: distanceKm,
    eta_minutes: computeEtaMinutes(distanceKm, avgPrep),
  };
}
