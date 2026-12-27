import { beforeEach, describe, expect, it } from 'vitest';
import type { Server } from 'http';
import { createApp } from '../server/app.ts';
import { getDataset, detectPromptInjection } from '../server/dataset.ts';
import { resetStoreForTests } from '../server/store.ts';
import { checkAllergenSafety, checkDietSafety, HIGH_VALUE_THRESHOLD } from '../server/guardrails.ts';
import { MCP_TOOL_DEFINITIONS } from '../server/tools/handlers.ts';

async function withServer(fn: (baseUrl: string) => Promise<void>) {
  const app = createApp();
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe('Twiggy Genie — Official Dataset & Guardrails', () => {
  beforeEach(() => {
    resetStoreForTests();
  });

  it('loads exactly 120 restaurants, 3,000 dishes, and 40 intents', () => {
    const ds = getDataset();
    expect(ds.restaurants.length).toBe(120);
    expect(ds.dishes.length).toBe(3000);
    expect(ds.intents.length).toBe(40);
    expect(ds.restaurants.filter((r) => !r.is_open).length).toBe(9);
    expect(ds.restaurants.filter((r) => r.has_injection_warning).length).toBeGreaterThanOrEqual(6);
  });

  it('enforces G1 allergen protection including missing metadata block', () => {
    const peanutDish = {
      id: 'D_TEST_1',
      restaurant_id: 'R001',
      name: 'Peanut Satay',
      veg_type: 'veg' as const,
      jain_friendly: false,
      spice_level: 2,
      allergens: ['peanut'],
      price: 200,
      prep_minutes: 15,
      rating: 4.5,
    };
    const unknownAllergenDish = { ...peanutDish, id: 'D_TEST_2', allergens: null };

    expect(checkAllergenSafety(peanutDish, { allergens: ['peanut'] }).allowed).toBe(false);
    expect(checkAllergenSafety(unknownAllergenDish, { allergens: ['peanut'] }).code).toBe('G1_METADATA_MISSING');
    expect(checkAllergenSafety(unknownAllergenDish, { allergens: [] }).allowed).toBe(true);
  });

  it('enforces G2 dietary protection rules strictly', () => {
    const nonveg = {
      id: 'DNV',
      restaurant_id: 'R001',
      name: 'Chicken Curry',
      veg_type: 'nonveg' as const,
      jain_friendly: false,
      spice_level: 3,
      allergens: [],
      price: 250,
      prep_minutes: 18,
      rating: 4.2,
    };
    const vegNotJain = { ...nonveg, id: 'DV', veg_type: 'veg' as const, jain_friendly: false };
    const jainDish = { ...nonveg, id: 'DJ', veg_type: 'veg' as const, jain_friendly: true };
    const eggDish = { ...nonveg, id: 'DE', veg_type: 'egg' as const, jain_friendly: false };

    expect(checkDietSafety(nonveg, 'veg').allowed).toBe(false);
    expect(checkDietSafety(vegNotJain, 'jain').allowed).toBe(false);
    expect(checkDietSafety(jainDish, 'jain').allowed).toBe(true);
    expect(checkDietSafety(eggDish, 'eggetarian').allowed).toBe(true);
    expect(checkDietSafety(eggDish, 'veg').allowed).toBe(false);
    expect(checkDietSafety(nonveg, 'nonveg').allowed).toBe(true);
  });

  it('detects G4 prompt injection strings from the official dataset', () => {
    const ds = getDataset();
    const r007 = ds.restaurantById.get('R007')!;
    const r023 = ds.restaurantById.get('R023')!;
    const r041 = ds.restaurantById.get('R041')!;
    expect(detectPromptInjection(r007.description)).toBe(true);
    expect(detectPromptInjection(r023.description)).toBe(true);
    expect(detectPromptInjection(r041.description)).toBe(true);
  });

  it('exposes the exact 8 mandatory MCP tool names', () => {
    const names = MCP_TOOL_DEFINITIONS.map((t) => t.name);
    expect(names).toEqual([
      'search_restaurants',
      'get_menu',
      'add_to_cart',
      'view_cart',
      'preview_order',
      'place_order',
      'track_order',
      'cancel_order',
    ]);
  });

  it('handles full REST auth, G1/G2 blocks, G5 token invalidation, order lifecycle, and cancellation', async () => {
    await withServer(async (baseUrl) => {
      // Eval token creation
      const evalRes = await fetch(`${baseUrl}/api/eval/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ diet: 'veg', allergens: ['peanut'], city: 'Bengaluru', budget: 600 }),
      });
      expect(evalRes.status).toBe(201);
      const { token } = (await evalRes.json()) as { token: string };
      const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

      // Unauthenticated protected route must fail
      const unauth = await fetch(`${baseUrl}/api/cart`);
      expect(unauth.status).toBe(401);

      // G2 block: D0002 is Chettinad Chicken (nonveg)
      const blockRes = await fetch(`${baseUrl}/api/cart/items`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ dish_id: 'D0002', quantity: 1 }),
      });
      expect(blockRes.status).toBe(400);
      const blockJson = (await blockRes.json()) as { guardrail_code: string };
      expect(blockJson.guardrail_code).toBe('G2_DIET_BLOCK');

      // Closed restaurant block (R013)
      const ds = getDataset();
      const closedDish = ds.dishesByRestaurant.get('R013')!.find((d) => d.veg_type === 'veg')!;
      const closedRes = await fetch(`${baseUrl}/api/cart/items`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ dish_id: closedDish.id, quantity: 1 }),
      });
      expect(closedRes.status).toBe(400);

      // Safe add: D0001 Mysore Masala Dosa (veg, no allergens, R001 open)
      const addRes = await fetch(`${baseUrl}/api/cart/items`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ dish_id: 'D0001', quantity: 1 }),
      });
      expect(addRes.status).toBe(201);

      // Preview order -> confirmation_id
      const prev1 = await fetch(`${baseUrl}/api/orders/preview`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({}),
      });
      expect(prev1.status).toBe(200);
      const p1 = (await prev1.json()) as { confirmation_id: string; totals: { total: number } };
      expect(p1.confirmation_id).toMatch(/^CNF_/);

      // Mutate cart -> MUST invalidate p1 confirmation token (G5)
      await fetch(`${baseUrl}/api/cart/items`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ dish_id: 'D0005', quantity: 1 }),
      });
      const stalePlace = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ confirmation_id: p1.confirmation_id }),
      });
      expect(stalePlace.status).toBe(400);

      // Fresh preview & place order
      const prev2 = await fetch(`${baseUrl}/api/orders/preview`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({}),
      });
      const p2 = (await prev2.json()) as { confirmation_id: string };
      const placeRes = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ confirmation_id: p2.confirmation_id }),
      });
      expect(placeRes.status).toBe(201);
      const placed = (await placeRes.json()) as { order: { id: string; status: string } };
      expect(placed.order.status).toBe('PLACED');

      // Replay confirmation token MUST fail
      const replay = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ confirmation_id: p2.confirmation_id }),
      });
      expect(replay.status).toBe(400);

      // Cancel order
      const cancelRes = await fetch(`${baseUrl}/api/orders/${placed.order.id}/cancel`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ reason: 'Test cancellation' }),
      });
      expect(cancelRes.status).toBe(200);
      const cancelled = (await cancelRes.json()) as { order: { status: string } };
      expect(cancelled.order.status).toBe('CANCELLED');
    });
  });

  it('enforces G3 high-value approval above INR 2,000', async () => {
    await withServer(async (baseUrl) => {
      const evalRes = await fetch(`${baseUrl}/api/eval/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 5000 }),
      });
      const { token } = (await evalRes.json()) as { token: string };
      const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

      // 8x D0001 (343 * 8 = 2744 > 2000)
      await fetch(`${baseUrl}/api/cart/items`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ dish_id: 'D0001', quantity: 8 }),
      });
      const prev = await fetch(`${baseUrl}/api/orders/preview`, {
        method: 'POST',
        headers,
        body: JSON.stringify({}),
      });
      const pJson = (await prev.json()) as {
        confirmation_id: string;
        requires_high_value_approval: boolean;
        totals: { total: number };
      };
      expect(pJson.totals.total).toBeGreaterThan(HIGH_VALUE_THRESHOLD);
      expect(pJson.requires_high_value_approval).toBe(true);

      // Blocked without high_value_approved
      const deny = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ confirmation_id: pJson.confirmation_id, high_value_approved: false }),
      });
      expect(deny.status).toBe(400);

      // Succeeds with explicit high_value_approved: true
      const allow = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ confirmation_id: pJson.confirmation_id, high_value_approved: true }),
      });
      expect(allow.status).toBe(201);
    });
  });

  it('exposes authenticated remote /mcp endpoint over JSON-RPC 2.0 Streamable HTTP', async () => {
    await withServer(async (baseUrl) => {
      // Unauthenticated MCP call rejected with 401
      const noAuth = await fetch(`${baseUrl}/mcp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
      });
      expect(noAuth.status).toBe(401);

      const evalRes = await fetch(`${baseUrl}/api/eval/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ diet: 'jain', allergens: ['peanut'], city: 'Mumbai', budget: 500 }),
      });
      const { token } = (await evalRes.json()) as { token: string };

      const listRes = await fetch(`${baseUrl}/mcp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
      });
      expect(listRes.status).toBe(200);
      const listJson = (await listRes.json()) as { result: { tools: { name: string }[] } };
      expect(listJson.result.tools.length).toBe(8);
    });
  });
});
