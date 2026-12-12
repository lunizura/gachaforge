import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mulberry32, PRESETS, validateConfig, rateAtPity, simulateOne,
  runSimulations, probWithin, luckPercentile, histogram,
  exactDistribution, exactMean, PullSession,
} from "./core.mjs";

test("mulberry32 is deterministic and in [0,1)", () => {
  const a = mulberry32(42), b = mulberry32(42);
  for (let i = 0; i < 1000; i++) {
    const v = a();
    assert.equal(v, b());
    assert.ok(v >= 0 && v < 1);
  }
  assert.notEqual(mulberry32(1)(), mulberry32(2)());
});

test("presets are all valid configs", () => {
  for (const [key, cfg] of Object.entries(PRESETS)) {
    assert.deepEqual(validateConfig(cfg), [], key);
  }
});

test("validateConfig rejects unreachable featured", () => {
  const cfg = { ...PRESETS.custom, featuredChance: 0, guarantee: false, spark: 0 };
  assert.ok(validateConfig(cfg).length > 0);
});

test("rateAtPity: base, soft pity ramp, hard pity", () => {
  const cfg = PRESETS["hsr-char"];
  assert.equal(rateAtPity(cfg, 0), 0.006);
  assert.equal(rateAtPity(cfg, 72), 0.006);          // pull 73, still base
  assert.ok(Math.abs(rateAtPity(cfg, 73) - 0.066) < 1e-9); // pull 74
  assert.ok(rateAtPity(cfg, 80) > rateAtPity(cfg, 75));
  assert.equal(rateAtPity(cfg, 89), 1);              // pull 90 = hard pity
  assert.equal(rateAtPity(PRESETS.uma, 500), 0.03);  // no pity in Uma
});

test("hard pity + guarantee bounds HSR featured at 180 pulls", () => {
  const { stats } = runSimulations(PRESETS["hsr-char"], { runs: 20000, seed: 7 });
  assert.ok(stats.max <= 180, `max ${stats.max}`);
  assert.ok(stats.min >= 1);
});

test("guarantee after losing the 50/50", () => {
  // featuredChance 0 + guarantee: first top rarity always off-banner,
  // second always featured. Hard pity 10 → featured in 11..20 pulls.
  const cfg = { ...PRESETS.custom, baseRate: 0.001, softPityStart: 0,
    hardPity: 10, featuredChance: 0, guarantee: true, spark: 0 };
  const rng = mulberry32(3);
  for (let i = 0; i < 500; i++) {
    const pulls = simulateOne(cfg, rng);
    assert.ok(pulls >= 11 && pulls <= 20, `pulls ${pulls}`);
  }
});

test("spark caps Umamusume at 200 pulls", () => {
  const { stats } = runSimulations(PRESETS.uma, { runs: 20000, seed: 11 });
  assert.ok(stats.max <= 200, `max ${stats.max}`);
  // A meaningful share of players hit the spark.
  const { sorted } = runSimulations(PRESETS.uma, { runs: 20000, seed: 11 });
  assert.ok(probWithin(sorted, 199) < 0.85);
});

test("HSR mean pulls matches exact DP distribution", () => {
  const cfg = PRESETS["hsr-char"];
  const exact = exactMean(cfg);
  assert.ok(exact.covered > 0.999999);
  assert.ok(exact.mean > 85 && exact.mean < 105, `exact mean ${exact.mean}`);
  const { stats } = runSimulations(cfg, { runs: 100000, seed: 20261212 });
  assert.ok(Math.abs(stats.mean - exact.mean) < 1.5,
    `MC ${stats.mean} vs exact ${exact.mean}`);
});

test("exact distribution sums to ~1 for every preset", () => {
  for (const [key, cfg] of Object.entries(PRESETS)) {
    const dist = exactDistribution(cfg);
    const total = dist.reduce((a, b) => a + b, 0);
    assert.ok(total > 0.9999 && total <= 1.0000001, `${key}: ${total}`);
  }
});

test("CDF is monotonic and reaches 1", () => {
  const { sorted } = runSimulations(PRESETS["hsr-lc"], { runs: 5000, seed: 5 });
  let prev = 0;
  for (let x = 0; x <= 200; x += 5) {
    const p = probWithin(sorted, x);
    assert.ok(p >= prev && p <= 1);
    prev = p;
  }
  assert.equal(probWithin(sorted, sorted[sorted.length - 1]), 1);
  assert.equal(probWithin(sorted, 0), 0);
});

test("luck percentile: early pull = luckier than most", () => {
  const { sorted } = runSimulations(PRESETS["hsr-char"], { runs: 20000, seed: 9 });
  assert.ok(luckPercentile(sorted, 10) > 90);
  assert.ok(luckPercentile(sorted, 180) < 1);
  assert.ok(luckPercentile(sorted, 30) > luckPercentile(sorted, 120));
});

test("same seed reproduces identical results", () => {
  const a = runSimulations(PRESETS.genshin, { runs: 3000, seed: 123 });
  const b = runSimulations(PRESETS.genshin, { runs: 3000, seed: 123 });
  assert.deepEqual(a.sorted, b.sorted);
  const c = runSimulations(PRESETS.genshin, { runs: 3000, seed: 124 });
  assert.notDeepEqual(a.sorted, c.sorted);
});

test("multiple copies cost roughly copies × single mean", () => {
  const one = runSimulations(PRESETS["hsr-char"], { runs: 20000, seed: 21, copies: 1 });
  const seven = runSimulations(PRESETS["hsr-char"], { runs: 20000, seed: 21, copies: 7 });
  assert.ok(seven.stats.mean > 5.5 * one.stats.mean);
  assert.ok(seven.stats.mean < 8.5 * one.stats.mean);
  assert.ok(seven.stats.max <= 7 * 180);
});

test("histogram counts sum to runs", () => {
  const { sorted } = runSimulations(PRESETS.uma, { runs: 4000, seed: 2 });
  const bins = histogram(sorted, 10);
  assert.equal(bins.reduce((a, b) => a + b.count, 0), 4000);
});

test("pull session: pity, guarantee flag, spark claim", () => {
  const cfg = { ...PRESETS.uma };
  const s = new PullSession(cfg, 99);
  s.pull(200);
  assert.equal(s.totalPulls, 200);
  if (s.featuredCount === 0) {
    assert.ok(s.canSpark());
    const e = s.claimSpark();
    assert.equal(e.rarity, "spark");
    assert.equal(s.featuredCount, 1);
    assert.equal(s.sparkProgress, 0);
  }
  // Deterministic session replay.
  const s2 = new PullSession(cfg, 99);
  s2.pull(200);
  assert.deepEqual(
    s.log.slice(0, 200).map(e => e.rarity),
    s2.log.map(e => e.rarity));
});

test("pull session: losing 50/50 sets guarantee, next top is featured", () => {
  const cfg = { ...PRESETS["hsr-char"], baseRate: 1, softPityStart: 0,
    hardPity: 0, featuredChance: 0, guarantee: true };
  const s = new PullSession(cfg, 1);
  const [first] = s.pull(1);
  assert.equal(first.rarity, "offbanner");
  assert.equal(s.guaranteed, true);
  const [second] = s.pull(1);
  assert.equal(second.rarity, "featured");
  assert.equal(second.guaranteedUsed, true);
  assert.equal(s.guaranteed, false);
});

import {
  escapeHtml, sanitizeConfig, sanitizeState, encodeState, decodeState,
  statsFromDist, distCdf, planBudget, histogramFromDist, summarize,
} from "./core.mjs";

test("escapeHtml neutralises markup (share-link XSS regression)", () => {
  const payload = `<img src=x onerror="alert(1)">`;
  const out = escapeHtml(payload);
  assert.ok(!out.includes("<img"));
  assert.ok(out.includes("&lt;img"));
  assert.equal(escapeHtml(`a&b"'`), "a&amp;b&quot;&#39;");
});

test("malicious share hash is sanitised, strings kept but inert", () => {
  const evil = {
    p: "hsr-char",
    cfg: { currency: `<img src=x onerror=alert(1)>`, topLabel: "<script>alert(1)</script>",
      baseRate: "0.006", copies: 999, __proto__: { polluted: true } },
    seed: "abc", runs: 10 ** 12, copies: 999,
  };
  const state = decodeState(encodeState(evil));
  assert.equal(state.copies, 7);
  assert.equal(state.runs, 200000);
  assert.equal(state.seed, 1);
  assert.ok(!escapeHtml(state.cfg.currency).includes("<img"));
  assert.equal({}.polluted, undefined);
  assert.deepEqual(validateConfig(state.cfg), []);
});

test("sanitizeConfig clamps NaN/negative/out-of-range", () => {
  const cfg = sanitizeConfig({ baseRate: NaN, featuredChance: 5, midRate: -1,
    softPityRamp: -0.5, hardPity: 3.7, spark: -10, pullCost: -5,
    softPityStart: 99999, currency: "x".repeat(500), evil: 1 });
  assert.ok(Number.isFinite(cfg.baseRate));
  assert.equal(cfg.featuredChance, 1);
  assert.equal(cfg.midRate, 0);
  assert.equal(cfg.hardPity, 3);
  assert.equal(cfg.spark, 0);
  assert.equal(cfg.pullCost, 0);
  assert.ok(cfg.softPityStart <= cfg.hardPity);
  assert.equal(cfg.currency.length, 80);
  assert.equal(cfg.evil, undefined);
});

test("validateConfig rejects NaN and absurd values", () => {
  assert.ok(validateConfig({ ...PRESETS.custom, baseRate: NaN }).length);
  assert.ok(validateConfig({ ...PRESETS.custom, midRate: 2 }).length);
  assert.ok(validateConfig({ ...PRESETS.custom, hardPity: 1e9 }).length);
  assert.ok(validateConfig({ ...PRESETS.custom, softPityRamp: -1 }).length);
});

test("runs/copies clamped in runSimulations (hash DoS regression)", () => {
  const r = runSimulations(PRESETS["hsr-char"], { runs: 10 ** 9, seed: 1, copies: 999 });
  assert.equal(r.sorted.length, 200000);
  assert.equal(r.copies, 7);
  const r2 = runSimulations(PRESETS["hsr-char"], { runs: 0, seed: 1, copies: 0 });
  assert.equal(r2.sorted.length, 1);
  assert.equal(r2.copies, 1);
});

test("spark progress does not reset on featured (Uma semantics)", () => {
  const cfg = { ...PRESETS.uma, baseRate: 1, featuredChance: 1 };
  const s = new PullSession(cfg, 1);
  s.pull(150);
  assert.equal(s.featuredCount, 150);
  assert.equal(s.sparkProgress, 150); // accumulated, not reset
  s.pull(50);
  assert.ok(s.canSpark());
  const before = s.featuredCount;
  s.claimSpark();
  assert.equal(s.featuredCount, before + 1);
  assert.equal(s.sparkProgress, 0); // 200 - 200 spent
});

test("exact multi-copy mean matches Monte Carlo", () => {
  const cfg = PRESETS["hsr-char"];
  const exact = exactMean(cfg, 4000, { copies: 3 });
  assert.ok(exact.covered > 0.999999);
  const { stats } = runSimulations(cfg, { runs: 60000, seed: 5, copies: 3 });
  assert.ok(Math.abs(stats.mean - exact.mean) < 2.5, `MC ${stats.mean} exact ${exact.mean}`);
});

test("exact with starting pity/guarantee", () => {
  const cfg = PRESETS["hsr-char"];
  const fresh = exactMean(cfg).mean;
  const guaranteed = exactMean(cfg, 4000, { startGuaranteed: true }).mean;
  const deepPity = exactMean(cfg, 4000, { startPity: 80 }).mean;
  assert.ok(guaranteed < fresh);
  assert.ok(deepPity < guaranteed);
  const dist = exactDistribution(cfg, 4000, { startPity: 89, startGuaranteed: true });
  assert.ok(dist[1] > 0.999); // hard pity + guarantee = featured next pull
});

test("statsFromDist and distCdf agree with exactMean", () => {
  const dist = exactDistribution(PRESETS.uma);
  const stats = statsFromDist(dist);
  assert.ok(Math.abs(stats.mean - exactMean(PRESETS.uma).mean) < 0.01);
  assert.ok(distCdf(dist, 200) > 0.999999);
  assert.ok(distCdf(dist, 100) > 0.2 && distCdf(dist, 100) < 0.6);
  assert.equal(histogramFromDist(dist, 10).length, 20);
});

test("new presets: bounds and exact means sane", () => {
  const bounds = { "zzz-agent": 180, "zzz-wengine": 160, "wuwa-resonator": 160,
    "wuwa-weapon": 80, "arknights-limited": 300 };
  for (const [key, cap] of Object.entries(bounds)) {
    const { stats } = runSimulations(PRESETS[key], { runs: 20000, seed: 3 });
    assert.ok(stats.max <= cap, `${key} max ${stats.max} > ${cap}`);
  }
  // Arknights escalation guarantees 6★ by 99, but featured may take longer.
  const ark = exactMean(PRESETS.arknights);
  assert.ok(ark.mean > 40 && ark.mean < 160, `ark mean ${ark.mean}`);
  assert.ok(PRESETS["wuwa-weapon"].featuredChance === 1);
});

test("planBudget combined probability", () => {
  const plan = planBudget([
    { label: "HSR", cfg: PRESETS["hsr-char"], budgetPulls: 180, copies: 1 },
    { label: "Uma", cfg: PRESETS.uma, budgetPulls: 200, copies: 1 },
  ]);
  assert.ok(plan.rows[0].success > 0.999999); // 180 = guaranteed featured
  assert.ok(plan.rows[1].success > 0.999999); // spark
  assert.ok(plan.combinedSuccess > 0.999999);
  const tight = planBudget([
    { label: "HSR", cfg: PRESETS["hsr-char"], budgetPulls: 90, copies: 1 },
    { label: "HSR2", cfg: PRESETS["hsr-char"], budgetPulls: 90, copies: 1 },
  ]);
  assert.ok(tight.combinedSuccess < tight.rows[0].success);
  assert.ok(Math.abs(tight.combinedSuccess - tight.rows[0].success ** 2) < 1e-9);
});

test("empty-input guards", () => {
  assert.deepEqual(histogram([], 5), []);
  assert.deepEqual(histogram([1, 2], 0), []);
  assert.equal(summarize([]).mean, 0);
  assert.equal(probWithin([], 10), 0);
});

test("state codec round-trips unicode", () => {
  const state = { p: "uma", cfg: { ...PRESETS.uma, currency: "🥕キャロット" },
    seed: 42, runs: 10000, copies: 2 };
  const back = decodeState(encodeState(state));
  assert.equal(back.cfg.currency, "🥕キャロット");
  assert.equal(back.seed, 42);
  assert.equal(back.copies, 2);
});
