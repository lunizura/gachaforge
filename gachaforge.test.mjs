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
