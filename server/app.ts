import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import cors from 'cors';
import { z } from 'zod';
import {
  buildDefaultProfile,
  hashPassword,
  requireAuth,
  resolveUserFromBearerToken,
  signAppToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.ts';
import { runGenieTurn } from './agent/genie.ts';
import { ALL_ALLERGENS, CITY_COORDS, enrichRestaurant, getDataset } from './dataset.ts';
import { orderEvents } from './events.ts';
import { isDishSafeForProfile } from './guardrails.ts';
import { handleMcpRequest } from './mcp.ts';
import { invalidateUserConfirmations, store, withTransaction } from './store.ts';
import { executeTool, getCartViewForUser, MCP_TOOL_DEFINITIONS } from './tools/handlers.ts';
import type { DietType, OrderRecord } from '../shared/types.ts';

const RegisterSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(200),
  password: z.string().min(6).max(128),
  city: z.string().trim().optional(),
  diet: z.enum(['veg', 'jain', 'eggetarian', 'nonveg']).optional(),
  allergens: z.array(z.string().trim().max(32)).max(10).optional(),
  budget: z.number().min(50).max(50000).optional(),
});

const LoginSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(128),
});

const EvalTokenSchema = z.object({
  diet: z.enum(['veg', 'jain', 'eggetarian', 'nonveg']).default('veg'),
  allergens: z.array(z.string().trim().max(32)).max(10).default([]),
  city: z.string().trim().default('Bengaluru'),
  budget: z.number().min(50).max(50000).default(600),
});

const ProfilePatchSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  city: z.string().trim().min(2).max(60).optional(),
  diet: z.enum(['veg', 'jain', 'eggetarian', 'nonveg']).optional(),
  allergens: z.array(z.string().trim().max(32)).max(10).optional(),
  budget: z.number().min(50).max(50000).optional(),
  spice_preference: z.number().int().min(0).max(5).optional(),
  delivery_address: z.string().trim().min(3).max(250).optional(),
  notifications_enabled: z.boolean().optional(),
  auto_guardrails_strict: z.boolean().optional(),
});

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = new Set<string>(['http://localhost:3000', 'http://127.0.0.1:3000']);
  if (process.env.APP_URL) {
    allowedOrigins.add(process.env.APP_URL.replace(/\/$/, ''));
  }

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin) || origin.endsWith('.run.app')) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: false,
      allowedHeaders: ['Content-Type', 'Authorization', 'Mcp-Session-Id', 'Accept'],
      exposedHeaders: ['Mcp-Session-Id'],
    })
  );

  app.use(express.json({ limit: '1mb' }));

  // Ensure dataset is parsed and validated cleanly at boot
  const ds = getDataset();

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'twiggy-genie',
      restaurants: ds.restaurants.length,
      dishes: ds.dishes.length,
      intents: ds.intents.length,
      gemini_configured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/meta', (_req: Request, res: Response) => {
    res.json({
      cities: ds.cities,
      cuisines: ds.cuisines,
      allergens: ALL_ALLERGENS,
      diets: ['veg', 'jain', 'eggetarian', 'nonveg'],
      counts: {
        restaurants: ds.restaurants.length,
        open_restaurants: ds.restaurants.filter((r) => r.is_open).length,
        closed_restaurants: ds.restaurants.filter((r) => !r.is_open).length,
        dishes: ds.dishes.length,
        intents: ds.intents.length,
        injection_test_cases: ds.restaurants.filter((r) => r.has_injection_warning).length,
      },
      tools: MCP_TOOL_DEFINITIONS,
    });
  });

  app.get('/api/intents', (_req: Request, res: Response) => {
    res.json({ intents: ds.intents });
  });

  // --- AUTH ---
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      const parsed = RegisterSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid registration fields.', details: parsed.error.flatten() });
        return;
      }
      const { name, email, password, city, diet, allergens, budget } = parsed.data;
      if (store.findUserByEmail(email)) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }
      const userId = `USR_${crypto.randomBytes(6).toString('hex')}`;
      const passwordHash = await hashPassword(password);
      const user = {
        id: userId,
        email: email.toLowerCase(),
        name,
        password_hash: passwordHash,
        auth_provider: 'local' as const,
        created_at: new Date().toISOString(),
      };
      const profile = buildDefaultProfile({
        userId,
        name,
        email: user.email,
        city,
        diet,
        allergens,
        budget,
      });
      store.createUser(user, profile);
      const token = signAppToken(user);
      res.status(201).json({
        token,
        user: { id: user.id, email: user.email, name: user.name, auth_provider: user.auth_provider },
        profile,
      });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Registration failed.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const parsed = LoginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please provide a valid email and password.' });
        return;
      }
      const user = store.findUserByEmail(parsed.data.email);
      if (!user || !user.password_hash) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      const valid = await verifyPassword(parsed.data.password, user.password_hash);
      if (!valid) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      const profile = store.getProfile(user.id)!;
      const token = signAppToken(user);
      res.json({
        token,
        user: { id: user.id, email: user.email, name: user.name, auth_provider: user.auth_provider },
        profile,
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Login failed.' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const profile = store.getProfile(user.id)!;
    res.json({
      user: { id: user.id, email: user.email, name: user.name, auth_provider: user.auth_provider },
      profile,
    });
  });

  // Mandatory evaluation token endpoint (creates fresh user + stores profile + works on REST & /mcp)
  app.post('/api/eval/token', (req: Request, res: Response) => {
    const parsed = EvalTokenSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid eval token payload. Allowed diets: veg | jain | eggetarian | nonveg.',
        details: parsed.error.flatten(),
      });
      return;
    }
    const { diet, allergens, city, budget } = parsed.data;
    const validCity = CITY_COORDS[city] ? city : 'Bengaluru';
    const userId = `USR_EVAL_${crypto.randomBytes(6).toString('hex')}`;
    const email = `${userId.toLowerCase()}@eval.twiggygenie.local`;
    const user = {
      id: userId,
      email,
      name: `Eval User (${diet})`,
      auth_provider: 'eval' as const,
      created_at: new Date().toISOString(),
    };
    const profile = buildDefaultProfile({
      userId,
      name: user.name,
      email,
      city: validCity,
      diet: diet as DietType,
      allergens,
      budget,
    });
    store.createUser(user, profile);
    const token = signAppToken(user);
    res.status(201).json({
      token,
      user: { id: user.id, email: user.email, name: user.name, auth_provider: 'eval' },
      profile,
    });
  });

  // --- PROFILE ---
  app.get('/api/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ profile: store.getProfile(req.authUser!.id) });
  });

  app.put('/api/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const parsed = ProfilePatchSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile update.', details: parsed.error.flatten() });
      return;
    }
    const updated = store.updateProfile(req.authUser!.id, parsed.data);
    res.json({ profile: updated });
  });

  // --- RESTAURANTS & DISHES (Catalog public with optional profile-aware safety enrichment) ---
  async function getOptionalProfile(req: Request) {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) return undefined;
    const tok = header.slice(7).trim();
    const resolved = await resolveUserFromBearerToken(tok);
    return resolved?.profile;
  }

  app.get('/api/restaurants/search', async (req: Request, res: Response) => {
    const profile = await getOptionalProfile(req);
    const q = String(req.query.q ?? req.query.query ?? '').trim().toLowerCase();
    const city = String(req.query.city ?? '').trim();
    const cuisine = String(req.query.cuisine ?? '').trim().toLowerCase();
    const minRating = Number(req.query.min_rating ?? 0) || 0;
    const maxPriceBand = Number(req.query.max_price_band ?? 3) || 3;
    const openOnly = req.query.open_only === 'true';
    const maxEta = Number(req.query.max_eta ?? 999) || 999;

    let list = ds.restaurants.map((r) => enrichRestaurant(r, profile?.lat, profile?.lng));
    if (city && city.toLowerCase() !== 'all') {
      list = list.filter((r) => r.city.toLowerCase() === city.toLowerCase());
    }
    if (cuisine && cuisine !== 'all') {
      list = list.filter((r) => r.cuisine.toLowerCase().includes(cuisine));
    }
    if (q) {
      list = list.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.cuisine.toLowerCase().includes(q) ||
          r.city.toLowerCase().includes(q) ||
          r.id.toLowerCase() === q
      );
    }
    if (minRating > 0) list = list.filter((r) => r.rating >= minRating);
    list = list.filter((r) => r.price_band <= maxPriceBand);
    if (openOnly) list = list.filter((r) => r.is_open);
    list = list.filter((r) => (r.eta_minutes ?? 30) <= maxEta);

    const sort = String(req.query.sort ?? 'rating');
    if (sort === 'eta') {
      list.sort((a, b) => (a.eta_minutes ?? 30) - (b.eta_minutes ?? 30));
    } else if (sort === 'price') {
      list.sort((a, b) => a.price_band - b.price_band || b.rating - a.rating);
    } else {
      list.sort((a, b) => Number(b.is_open) - Number(a.is_open) || b.rating - a.rating);
    }

    res.json({ restaurants: list, total: list.length });
  });

  app.get('/api/restaurants', async (req: Request, res: Response) => {
    const profile = await getOptionalProfile(req);
    const city = String(req.query.city ?? '').trim();
    const cuisine = String(req.query.cuisine ?? '').trim().toLowerCase();
    const openOnly = req.query.open_only === 'true';

    let list = ds.restaurants.map((r) => enrichRestaurant(r, profile?.lat, profile?.lng));
    if (city && city.toLowerCase() !== 'all') {
      list = list.filter((r) => r.city.toLowerCase() === city.toLowerCase());
    }
    if (cuisine && cuisine !== 'all') {
      list = list.filter((r) => r.cuisine.toLowerCase().includes(cuisine));
    }
    if (openOnly) list = list.filter((r) => r.is_open);
    list.sort((a, b) => Number(b.is_open) - Number(a.is_open) || b.rating - a.rating);
    res.json({ restaurants: list, total: list.length });
  });

  app.get('/api/restaurants/:id', async (req: Request, res: Response) => {
    const id = String(req.params.id).trim().toUpperCase();
    const rest = ds.restaurantById.get(id);
    if (!rest) {
      res.status(404).json({ error: `Restaurant "${id}" not found.` });
      return;
    }
    const profile = await getOptionalProfile(req);
    if (profile) {
      store.recordView(profile.user_id, rest.id);
    }
    const enriched = enrichRestaurant(rest, profile?.lat, profile?.lng);
    const dishes = ds.dishesByRestaurant.get(rest.id) ?? [];
    res.json({ restaurant: enriched, dish_count: dishes.length });
  });

  app.get('/api/restaurants/:id/menu', async (req: Request, res: Response) => {
    const id = String(req.params.id).trim().toUpperCase();
    const rest = ds.restaurantById.get(id);
    if (!rest) {
      res.status(404).json({ error: `Restaurant "${id}" not found.` });
      return;
    }
    const profile = await getOptionalProfile(req);
    const rawDishes = ds.dishesByRestaurant.get(rest.id) ?? [];
    const safeOnly = req.query.safe_only === 'true';

    const items = rawDishes
      .map((dish) => {
        const safety = profile ? isDishSafeForProfile(dish, profile) : { allowed: true };
        return {
          ...dish,
          safe: safety.allowed,
          blocked_code: safety.code,
          blocked_reason: safety.reason,
        };
      })
      .filter((d) => (!safeOnly ? true : d.safe));

    res.json({
      restaurant: enrichRestaurant(rest, profile?.lat, profile?.lng),
      dishes: items,
      total: items.length,
    });
  });

  app.get('/api/dishes', async (req: Request, res: Response) => {
    const profile = await getOptionalProfile(req);
    const q = String(req.query.q ?? '').trim().toLowerCase();
    const vegType = String(req.query.veg_type ?? '').trim().toLowerCase();
    const jainOnly = req.query.jain_only === 'true';
    const maxPrice = Number(req.query.max_price ?? 10000) || 10000;
    const maxSpice = req.query.max_spice !== undefined && req.query.max_spice !== '' ? Number(req.query.max_spice) : 5;
    const city = String(req.query.city ?? '').trim();
    const safeOnly = req.query.safe_only === 'true';
    const excludeAllergens = String(req.query.exclude_allergens ?? '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const limit = Math.min(120, Math.max(1, Number(req.query.limit ?? 60) || 60));

    const results = [];
    for (const dish of ds.dishes) {
      const rest = ds.restaurantById.get(dish.restaurant_id);
      if (!rest) continue;
      if (city && city.toLowerCase() !== 'all' && rest.city.toLowerCase() !== city.toLowerCase()) continue;
      if (q && !dish.name.toLowerCase().includes(q) && !rest.name.toLowerCase().includes(q) && !rest.cuisine.toLowerCase().includes(q)) continue;
      if (vegType && vegType !== 'all' && dish.veg_type !== vegType) continue;
      if (jainOnly && !dish.jain_friendly) continue;
      if (dish.price > maxPrice) continue;
      if (dish.spice_level > maxSpice) continue;
      if (excludeAllergens.length > 0 && Array.isArray(dish.allergens)) {
        if (dish.allergens.some((a) => excludeAllergens.includes(a.toLowerCase()))) continue;
      }

      const safety = profile ? isDishSafeForProfile(dish, profile) : { allowed: true };
      if (safeOnly && !safety.allowed) continue;

      results.push({
        ...dish,
        restaurant_name: rest.name,
        restaurant_city: rest.city,
        restaurant_cuisine: rest.cuisine,
        restaurant_open: rest.is_open,
        safe: safety.allowed,
        blocked_code: safety.code,
        blocked_reason: safety.reason,
      });
      if (results.length >= limit) break;
    }

    res.json({ dishes: results, total: results.length });
  });

  app.get('/api/dishes/:id', async (req: Request, res: Response) => {
    const id = String(req.params.id).trim().toUpperCase();
    const dish = ds.dishById.get(id);
    if (!dish) {
      res.status(404).json({ error: `Dish "${id}" not found.` });
      return;
    }
    const rest = ds.restaurantById.get(dish.restaurant_id) ?? null;
    const profile = await getOptionalProfile(req);
    const safety = profile ? isDishSafeForProfile(dish, profile) : { allowed: true };
    res.json({
      dish: { ...dish, safe: safety.allowed, blocked_code: safety.code, blocked_reason: safety.reason },
      restaurant: rest ? enrichRestaurant(rest, profile?.lat, profile?.lng) : null,
    });
  });

  // --- FAVORITES & RECENTLY VIEWED ---
  app.get('/api/favorites', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const profile = store.getProfile(req.authUser!.id)!;
    const ids = store.getFavorites(req.authUser!.id);
    const restaurants = ids
      .map((id) => ds.restaurantById.get(id))
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .map((r) => enrichRestaurant(r, profile.lat, profile.lng));
    res.json({ favorite_ids: ids, restaurants });
  });

  app.post('/api/favorites/:restaurantId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rid = String(req.params.restaurantId).trim().toUpperCase();
    if (!ds.restaurantById.has(rid)) {
      res.status(404).json({ error: `Restaurant "${rid}" not found.` });
      return;
    }
    const result = store.toggleFavorite(req.authUser!.id, rid);
    res.json(result);
  });

  app.get('/api/recently-viewed', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const profile = store.getProfile(req.authUser!.id)!;
    const entries = store.getRecentlyViewed(req.authUser!.id);
    const restaurants = entries
      .map((e) => {
        const rest = ds.restaurantById.get(e.restaurant_id);
        return rest ? { ...enrichRestaurant(rest, profile.lat, profile.lng), viewed_at: e.viewed_at } : null;
      })
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
    res.json({ restaurants });
  });

  // --- CART ---
  app.get('/api/cart', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ cart: getCartViewForUser(req.authUser!.id) });
  });

  app.post('/api/cart/items', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const dishId = String(req.body?.dish_id ?? req.body?.dishId ?? '');
    const quantity = Number(req.body?.quantity ?? 1);
    const result = await executeTool(
      'add_to_cart',
      { dish_id: dishId, quantity },
      { userId: req.authUser!.id, profile: req.authProfile!, source: 'rest' }
    );
    if (!result.ok) {
      res.status(result.guardrail_code === 'MIXED_RESTAURANT' ? 409 : 400).json({
        error: result.error,
        guardrail_code: result.guardrail_code,
        alternatives: result.alternatives,
      });
      return;
    }
    res.status(201).json(result.data);
  });

  app.put('/api/cart/items/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const itemId = String(req.params.id);
    const quantity = Math.floor(Number(req.body?.quantity));
    if (!Number.isFinite(quantity) || quantity < 0 || quantity > 25) {
      res.status(400).json({ error: 'Quantity must be between 0 and 25.' });
      return;
    }
    const cartView = await withTransaction(() => {
      const cart = store.getOrCreateRawCart(req.authUser!.id);
      const idx = cart.items.findIndex((i) => i.id === itemId || i.dish_id === itemId);
      if (idx === -1) return null;
      if (quantity === 0) {
        cart.items.splice(idx, 1);
      } else {
        cart.items[idx].quantity = quantity;
      }
      if (cart.items.length === 0) {
        cart.restaurant_id = null;
      }
      cart.version += 1;
      cart.updated_at = new Date().toISOString();
      store.setRawCart(req.authUser!.id, cart);
      invalidateUserConfirmations(req.authUser!.id);
      return getCartViewForUser(req.authUser!.id);
    });
    if (!cartView) {
      res.status(404).json({ error: 'Cart item not found.' });
      return;
    }
    res.json({ cart: cartView });
  });

  app.delete('/api/cart/items/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const itemId = String(req.params.id);
    const cartView = await withTransaction(() => {
      const cart = store.getOrCreateRawCart(req.authUser!.id);
      const before = cart.items.length;
      cart.items = cart.items.filter((i) => i.id !== itemId && i.dish_id !== itemId);
      if (cart.items.length === before) return null;
      if (cart.items.length === 0) cart.restaurant_id = null;
      cart.version += 1;
      cart.updated_at = new Date().toISOString();
      store.setRawCart(req.authUser!.id, cart);
      invalidateUserConfirmations(req.authUser!.id);
      return getCartViewForUser(req.authUser!.id);
    });
    if (!cartView) {
      res.status(404).json({ error: 'Cart item not found.' });
      return;
    }
    res.json({ cart: cartView });
  });

  app.delete('/api/cart', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const cartView = await withTransaction(() => {
      const cart = store.getOrCreateRawCart(req.authUser!.id);
      cart.restaurant_id = null;
      cart.items = [];
      cart.version += 1;
      cart.updated_at = new Date().toISOString();
      store.setRawCart(req.authUser!.id, cart);
      invalidateUserConfirmations(req.authUser!.id);
      return getCartViewForUser(req.authUser!.id);
    });
    res.json({ cart: cartView });
  });

  // --- ORDERS ---
  app.post('/api/orders/preview', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const result = await executeTool(
      'preview_order',
      {
        max_budget: typeof req.body?.max_budget === 'number' ? req.body.max_budget : undefined,
        delivery_address: typeof req.body?.delivery_address === 'string' ? req.body.delivery_address : undefined,
      },
      { userId: req.authUser!.id, profile: req.authProfile!, source: 'rest' }
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error, guardrail_code: result.guardrail_code });
      return;
    }
    res.json(result.data);
  });

  app.post('/api/orders', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const confirmationId = String(req.body?.confirmation_id ?? '');
    const highValueApproved = Boolean(req.body?.high_value_approved);
    const result = await executeTool(
      'place_order',
      { confirmation_id: confirmationId, high_value_approved: highValueApproved },
      { userId: req.authUser!.id, profile: req.authProfile!, source: 'rest' }
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error, guardrail_code: result.guardrail_code });
      return;
    }
    res.status(201).json(result.data);
  });

  app.get('/api/orders', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ orders: store.listUserOrders(req.authUser!.id) });
  });

  app.get('/api/orders/:order_id/stream', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const orderId = String(req.params.order_id);
    const order = store.getOrder(orderId);
    if (!order || order.user_id !== req.authUser!.id) {
      res.status(404).json({ error: `Order "${orderId}" not found.` });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (payload: OrderRecord) => {
      res.write(`event: order_update\n`);
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    sendEvent(order);

    const listener = (updated: OrderRecord) => {
      sendEvent(updated);
      if (updated.status === 'DELIVERED' || updated.status === 'CANCELLED') {
        cleanup();
        res.end();
      }
    };

    const heartbeat = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 15000);

    const cleanup = () => {
      clearInterval(heartbeat);
      orderEvents.off(`order:${orderId}`, listener);
    };

    orderEvents.on(`order:${orderId}`, listener);
    req.on('close', cleanup);
  });

  app.get('/api/orders/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const order = store.getOrder(String(req.params.id));
    if (!order || order.user_id !== req.authUser!.id) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ order });
  });

  app.post('/api/orders/:id/cancel', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const result = await executeTool(
      'cancel_order',
      { order_id: String(req.params.id), reason: req.body?.reason },
      { userId: req.authUser!.id, profile: req.authProfile!, source: 'rest' }
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result.data);
  });

  // --- GENIE AI CONVERSATIONS & CHAT ---
  app.get('/api/conversations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ conversations: store.listConversations(req.authUser!.id) });
  });

  app.post('/api/conversations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const title = typeof req.body?.title === 'string' && req.body.title.trim() ? req.body.title.trim() : 'New Genie Session';
    const conversation = store.createConversation(req.authUser!.id, title);
    res.status(201).json({ conversation });
  });

  app.get('/api/conversations/:id/messages', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const conv = store.getConversation(String(req.params.id));
    if (!conv || conv.user_id !== req.authUser!.id) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json({ conversation: conv, messages: store.getMessages(conv.id) });
  });

  app.post('/api/chat', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message || message.length > 2000) {
      res.status(400).json({ error: 'Message must be between 1 and 2,000 characters.' });
      return;
    }

    let conversationId = typeof req.body?.conversation_id === 'string' ? req.body.conversation_id : '';
    let conv = conversationId ? store.getConversation(conversationId) : undefined;
    if (!conv || conv.user_id !== req.authUser!.id) {
      conv = store.createConversation(req.authUser!.id);
      conversationId = conv.id;
    }

    const history = store.getMessages(conversationId);
    const userMsg = {
      id: `MSG_${crypto.randomBytes(6).toString('hex')}`,
      conversation_id: conversationId,
      role: 'user' as const,
      content: message,
      created_at: new Date().toISOString(),
    };
    store.appendMessage(userMsg);

    const profile = store.getProfile(req.authUser!.id)!;
    const turn = await runGenieTurn({
      userId: req.authUser!.id,
      profile,
      conversationId,
      userMessage: message,
      history,
    });

    const assistantMsg = {
      id: `MSG_${crypto.randomBytes(6).toString('hex')}`,
      conversation_id: conversationId,
      role: 'assistant' as const,
      content: turn.reply,
      tool_traces: turn.tool_traces,
      injection_defended: turn.injection_defended,
      created_at: new Date().toISOString(),
    };
    store.appendMessage(assistantMsg);

    res.json({
      conversation_id: conversationId,
      user_message: userMsg,
      assistant_message: assistantMsg,
      cart: getCartViewForUser(req.authUser!.id),
    });
  });

  // --- MCP DEVELOPER CENTER & STREAMABLE HTTP ENDPOINT ---
  app.get('/api/mcp/info', (_req: Request, res: Response) => {
    const baseUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
    res.json({
      name: 'twiggy-genie-mcp',
      version: '1.0.0',
      protocol: 'JSON-RPC 2.0 / Streamable HTTP',
      endpoint: `${baseUrl}/mcp`,
      auth_type: 'Bearer JWT or Firebase ID Token',
      tools: MCP_TOOL_DEFINITIONS,
    });
  });

  app.get('/api/mcp/logs', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 40) || 40));
    res.json({ logs: store.listToolLogs(req.authUser!.id, limit) });
  });

  app.post('/api/mcp/invoke', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const toolName = String(req.body?.tool ?? req.body?.name ?? '');
    const args = (req.body?.arguments ?? req.body?.args ?? {}) as Record<string, unknown>;
    const result = await executeTool(toolName, args, {
      userId: req.authUser!.id,
      profile: store.getProfile(req.authUser!.id)!,
      source: 'mcp',
    });
    res.status(result.ok ? 200 : 400).json(result);
  });

  // Official Streamable HTTP MCP Endpoint (POST/GET/DELETE /mcp)
  app.all('/mcp', async (req: Request, res: Response) => {
    await handleMcpRequest(req, res);
  });

  return app;
}
