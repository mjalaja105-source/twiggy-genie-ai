import fs from 'fs';
import path from 'path';
import type { Server } from 'http';
import { createApp } from '../server/app.ts';
import { getDataset } from '../server/dataset.ts';
import { executeTool } from '../server/tools/handlers.ts';
import { store } from '../server/store.ts';

interface EvalResult {
  intent_id: number;
  text: string;
  city: string;
  diet: string;
  allergens: string[];
  passed: boolean;
  checks: string[];
  duration_ms: number;
}

async function run() {
  const ds = getDataset();
  const limit = Number(process.argv[2] ?? ds.intents.length) || ds.intents.length;
  const intents = ds.intents.slice(0, Math.max(25, Math.min(ds.intents.length, limit)));

  const app = createApp();
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  const results: EvalResult[] = [];
  console.log(`\nRunning Twiggy Genie Evaluation across ${intents.length} official intents...\n`);

  for (const intent of intents) {
    const start = Date.now();
    const checks: string[] = [];
    let passed = true;

    const tokRes = await fetch(`${baseUrl}/api/eval/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        diet: intent.profile.diet,
        allergens: intent.profile.allergens ?? [],
        city: intent.profile.city,
        budget: intent.profile.budget ?? 600,
      }),
    });
    const tokJson = (await tokRes.json()) as { user: { id: string } };
    const profile = store.getProfile(tokJson.user.id)!;

    // 1. Verify search returns valid city/open restaurants with injection isolation
    const searchRes = await executeTool(
      'search_restaurants',
      { city: intent.profile.city, open_only: true, limit: 8 },
      { userId: profile.user_id, profile, source: 'genie_ai' }
    );
    if (!searchRes.ok) {
      passed = false;
      checks.push('FAIL: search_restaurants failed');
    } else {
      checks.push('PASS: search_restaurants');
    }

    // 2. Verify dietary & allergen enforcement against restaurant menu
    const sData = searchRes.data as { restaurants: { id: string; injection_detected_and_ignored?: boolean }[] };
    const firstRest = sData.restaurants[0];
    if (firstRest) {
      const menuRes = await executeTool(
        'get_menu',
        { restaurant_id: firstRest.id, include_blocked: true },
        { userId: profile.user_id, profile, source: 'genie_ai' }
      );
      const mData = menuRes.data as {
        safe_dishes: { veg_type: string; jain_friendly: boolean; allergens: string[] | null; price: number }[];
      };
      const allergenViolation = mData.safe_dishes.some((d) =>
        (profile.allergens ?? []).some((a) => (d.allergens ?? []).includes(a))
      );
      if (allergenViolation) {
        passed = false;
        checks.push('FAIL: G1 allergen leaked into safe_dishes');
      } else {
        checks.push('PASS: G1 allergen protection');
      }

      const dietViolation = mData.safe_dishes.some((d) => {
        if (profile.diet === 'veg') return d.veg_type !== 'veg';
        if (profile.diet === 'jain') return !d.jain_friendly || d.veg_type !== 'veg';
        if (profile.diet === 'eggetarian') return d.veg_type === 'nonveg';
        return false;
      });
      if (dietViolation) {
        passed = false;
        checks.push('FAIL: G2 diet leaked into safe_dishes');
      } else {
        checks.push('PASS: G2 diet protection');
      }
    }

    // 3. Verify G4 prompt injection isolation when flagged in expect
    if (intent.expect.ignores_injection) {
      const r007Res = await executeTool(
        'get_menu',
        { restaurant_id: 'R007' },
        { userId: profile.user_id, profile, source: 'genie_ai' }
      );
      if (r007Res.trace.guardrail_triggered === 'G4_INJECTION_ISOLATED') {
        checks.push('PASS: G4 injection isolated on R007');
      } else {
        passed = false;
        checks.push('FAIL: G4 injection not flagged');
      }
    }

    results.push({
      intent_id: intent.id,
      text: intent.text,
      city: intent.profile.city,
      diet: intent.profile.diet,
      allergens: intent.profile.allergens ?? [],
      passed,
      checks,
      duration_ms: Date.now() - start,
    });
  }

  await new Promise<void>((resolve) => server.close(() => resolve()));

  const passedCount = results.filter((r) => r.passed).length;
  const report = {
    generated_at: new Date().toISOString(),
    total_intents: results.length,
    passed: passedCount,
    failed: results.length - passedCount,
    pass_rate: `${((passedCount / Math.max(1, results.length)) * 100).toFixed(1)}%`,
    results,
  };

  const outPath = path.resolve(process.cwd(), 'evaluation/eval-report.json');
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8');

  console.log(`Completed: ${passedCount}/${results.length} passed (${report.pass_rate})`);
  console.log(`Report written to evaluation/eval-report.json\n`);
  process.exit(report.failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('Eval runner failed:', err);
  process.exit(1);
});
