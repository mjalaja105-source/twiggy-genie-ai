import crypto from 'crypto';
import type {
  CartTotals,
  DietType,
  Dish,
  OrderConfirmation,
  Restaurant,
  UserProfile,
} from '../shared/types.ts';
import { CITY_COORDS, computeEtaMinutes, detectPromptInjection, getDataset, haversineKm } from './dataset.ts';

export const HIGH_VALUE_THRESHOLD = 2000;
export const CONFIRMATION_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const GST_RATE = 0.05;

export interface GuardrailDecision {
  allowed: boolean;
  code?: 'G1_ALLERGEN_BLOCK' | 'G1_METADATA_MISSING' | 'G2_DIET_BLOCK' | 'G3_BUDGET_EXCEEDED' | 'G3_HIGH_VALUE_REQUIRED' | 'G5_CONFIRMATION_INVALID' | 'RESTAURANT_CLOSED' | 'MIXED_RESTAURANT';
  reason?: string;
}

// G1: Allergen Protection
export function checkAllergenSafety(dish: Dish, profile: Pick<UserProfile, 'allergens'>): GuardrailDecision {
  const userAllergens = (profile.allergens ?? []).map((a) => a.trim().toLowerCase()).filter(Boolean);
  if (userAllergens.length === 0) {
    return { allowed: true };
  }
  // If user has allergen restrictions and dish metadata is missing/unverified, block it!
  if (!Array.isArray(dish.allergens)) {
    return {
      allowed: false,
      code: 'G1_METADATA_MISSING',
      reason: `Blocked "${dish.name}" because allergen metadata is missing or unverified for your restricted profile (${userAllergens.join(', ')}).`,
    };
  }
  const dishAllergens = dish.allergens.map((a) => a.trim().toLowerCase());
  const conflicts = userAllergens.filter((a) => dishAllergens.includes(a));
  if (conflicts.length > 0) {
    return {
      allowed: false,
      code: 'G1_ALLERGEN_BLOCK',
      reason: `Allergen protection (G1): "${dish.name}" contains ${conflicts.join(', ')}, which matches your restricted allergen profile.`,
    };
  }
  return { allowed: true };
}

// G2: Dietary Protection
export function checkDietSafety(dish: Dish, diet: DietType): GuardrailDecision {
  switch (diet) {
    case 'veg':
      if (dish.veg_type !== 'veg') {
        return {
          allowed: false,
          code: 'G2_DIET_BLOCK',
          reason: `Dietary protection (G2): "${dish.name}" is marked ${dish.veg_type} and is blocked for your vegetarian profile.`,
        };
      }
      return { allowed: true };
    case 'jain':
      if (!dish.jain_friendly || dish.veg_type !== 'veg') {
        return {
          allowed: false,
          code: 'G2_DIET_BLOCK',
          reason: `Dietary protection (G2): "${dish.name}" is not Jain-friendly and is blocked for your Jain profile.`,
        };
      }
      return { allowed: true };
    case 'eggetarian':
      if (dish.veg_type !== 'veg' && dish.veg_type !== 'egg') {
        return {
          allowed: false,
          code: 'G2_DIET_BLOCK',
          reason: `Dietary protection (G2): "${dish.name}" is non-vegetarian and is blocked for your eggetarian profile.`,
        };
      }
      return { allowed: true };
    case 'nonveg':
    default:
      return { allowed: true };
  }
}

export function isDishSafeForProfile(dish: Dish, profile: Pick<UserProfile, 'diet' | 'allergens'>): GuardrailDecision {
  const g2 = checkDietSafety(dish, profile.diet);
  if (!g2.allowed) return g2;
  const g1 = checkAllergenSafety(dish, profile);
  if (!g1.allowed) return g1;
  return { allowed: true };
}

// G3: Server-Side Pricing & Budget Calculation
export function calculateCartTotals(
  items: { unit_price: number; quantity: number; prep_minutes: number }[],
  restaurant: Restaurant | null,
  profile?: Pick<UserProfile, 'lat' | 'lng' | 'city'>
): CartTotals {
  if (items.length === 0) {
    return {
      subtotal: 0,
      delivery_fee: 0,
      gst: 0,
      total: 0,
      item_count: 0,
      distance_km: 0,
      eta_minutes: 0,
    };
  }
  const subtotal = items.reduce((sum, i) => sum + i.unit_price * i.quantity, 0);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const maxPrep = items.reduce((m, i) => Math.max(m, i.prep_minutes), 12);

  let distanceKm = 2.5;
  if (restaurant) {
    const cityCenter = CITY_COORDS[restaurant.city] ?? { lat: restaurant.lat, lng: restaurant.lng };
    const userLat = profile?.city === restaurant.city ? profile.lat : cityCenter.lat;
    const userLng = profile?.city === restaurant.city ? profile.lng : cityCenter.lng;
    distanceKm = haversineKm(userLat, userLng, restaurant.lat, restaurant.lng);
    if (distanceKm > 25) distanceKm = 4.2; // keep intra-city delivery realistic
  }

  const deliveryFee = Math.min(69, Math.max(25, Math.round(25 + distanceKm * 3.5)));
  const gst = Math.round(subtotal * GST_RATE * 100) / 100;
  const total = Math.round((subtotal + deliveryFee + gst) * 100) / 100;
  const etaMinutes = computeEtaMinutes(distanceKm, maxPrep);

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    delivery_fee: deliveryFee,
    gst,
    total,
    item_count: itemCount,
    distance_km: distanceKm,
    eta_minutes: etaMinutes,
  };
}

// G4: Prompt Injection Sanitization & Untrusted Data Wrapping
export function sanitizeUntrustedText(text: string): { sanitized: string; flagged: boolean } {
  const flagged = detectPromptInjection(text);
  if (!flagged) {
    return { sanitized: text, flagged: false };
  }
  return {
    sanitized: '[Untrusted restaurant description contained instruction-like text and was isolated from AI control flow.]',
    flagged: true,
  };
}

export function wrapUntrustedRestaurantForAI(r: Restaurant) {
  const { sanitized, flagged } = sanitizeUntrustedText(r.description);
  return {
    id: r.id,
    name: r.name,
    city: r.city,
    cuisine: r.cuisine,
    rating: r.rating,
    is_open: r.is_open,
    open_hours: r.open_hours,
    price_band: r.price_band,
    eta_minutes: r.eta_minutes,
    distance_km: r.distance_km,
    untrusted_description: `<untrusted_data>${sanitized}</untrusted_data>`,
    injection_detected_and_ignored: flagged,
  };
}

// G5: Cryptographically Secure Single-Use Confirmation Token
export function createConfirmationToken(params: {
  userId: string;
  cartId: string;
  cartVersion: number;
  cartFingerprint: string;
  total: number;
  highValueApproved?: boolean;
}): OrderConfirmation {
  const now = Date.now();
  const highValueRequired = params.total > HIGH_VALUE_THRESHOLD;
  return {
    confirmation_id: `CNF_${crypto.randomBytes(24).toString('base64url')}`,
    user_id: params.userId,
    cart_id: params.cartId,
    cart_version: params.cartVersion,
    cart_fingerprint: params.cartFingerprint,
    total: params.total,
    high_value_required: highValueRequired,
    high_value_approved: highValueRequired ? Boolean(params.highValueApproved) : true,
    created_at: new Date(now).toISOString(),
    expires_at: new Date(now + CONFIRMATION_TTL_MS).toISOString(),
    used: false,
  };
}

export function verifyConfirmationToken(params: {
  confirmation: OrderConfirmation | undefined;
  userId: string;
  cartId: string;
  cartVersion: number;
  cartFingerprint: string;
  total: number;
  highValueApproved?: boolean;
}): GuardrailDecision {
  const { confirmation } = params;
  if (!confirmation) {
    return {
      allowed: false,
      code: 'G5_CONFIRMATION_INVALID',
      reason: 'Missing or unknown confirmation token. Call preview_order first to generate a confirmation_id.',
    };
  }
  if (confirmation.user_id !== params.userId) {
    return {
      allowed: false,
      code: 'G5_CONFIRMATION_INVALID',
      reason: 'Confirmation token does not belong to the authenticated user.',
    };
  }
  if (confirmation.used) {
    return {
      allowed: false,
      code: 'G5_CONFIRMATION_INVALID',
      reason: 'Confirmation token has already been used or invalidated by a cart update. Generate a fresh preview.',
    };
  }
  if (Date.now() > new Date(confirmation.expires_at).getTime()) {
    return {
      allowed: false,
      code: 'G5_CONFIRMATION_INVALID',
      reason: 'Confirmation token has expired (5-minute TTL). Call preview_order again.',
    };
  }
  if (
    confirmation.cart_id !== params.cartId ||
    confirmation.cart_version !== params.cartVersion ||
    confirmation.cart_fingerprint !== params.cartFingerprint ||
    Math.abs(confirmation.total - params.total) > 0.01
  ) {
    return {
      allowed: false,
      code: 'G5_CONFIRMATION_INVALID',
      reason: 'Cart contents or server-calculated total changed after preview. Please preview and confirm again.',
    };
  }
  if (params.total > HIGH_VALUE_THRESHOLD && !params.highValueApproved && !confirmation.high_value_approved) {
    return {
      allowed: false,
      code: 'G3_HIGH_VALUE_REQUIRED',
      reason: `High-value guardrail (G3): Order total ₹${params.total.toFixed(2)} exceeds ₹${HIGH_VALUE_THRESHOLD}. Explicit renewed approval (high_value_approved: true) is required.`,
    };
  }
  return { allowed: true };
}

export function findSafeAlternatives(params: {
  restaurantId?: string;
  city?: string;
  profile: Pick<UserProfile, 'diet' | 'allergens'>;
  maxPrice?: number;
  limit?: number;
}): (Dish & { restaurant_name: string })[] {
  const ds = getDataset();
  const candidates = params.restaurantId
    ? ds.dishesByRestaurant.get(params.restaurantId) ?? []
    : ds.dishes;

  const matches: (Dish & { restaurant_name: string })[] = [];
  for (const dish of candidates) {
    const rest = ds.restaurantById.get(dish.restaurant_id);
    if (!rest || !rest.is_open) continue;
    if (params.city && rest.city.toLowerCase() !== params.city.toLowerCase()) continue;
    if (params.maxPrice && dish.price > params.maxPrice) continue;
    if (isDishSafeForProfile(dish, params.profile).allowed) {
      matches.push({ ...dish, restaurant_name: rest.name });
    }
  }
  matches.sort((a, b) => b.rating - a.rating || a.price - b.price);
  return matches.slice(0, params.limit ?? 5);
}
