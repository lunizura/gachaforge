// gachaforge core — Monte Carlo gacha pity simulator.
// Pure logic, no DOM. Source of truth: inlined into index.html by build.mjs,
// imported directly by the Node test suite.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PRESETS = {
  "hsr-char": {
    label: "Honkai: Star Rail — Character",
    baseRate: 0.006, softPityStart: 74, softPityRamp: 0.06, hardPity: 90,
    featuredChance: 0.5, guarantee: true, spark: 0,
    midRate: 0.051, pullCost: 160, currency: "Stellar Jade",
    topLabel: "5★", midLabel: "4★", lowLabel: "3★",
  },
  "hsr-lc": {
    label: "Honkai: Star Rail — Light Cone",
    baseRate: 0.008, softPityStart: 65, softPityRamp: 0.07, hardPity: 80,
    featuredChance: 0.75, guarantee: true, spark: 0,
    midRate: 0.066, pullCost: 160, currency: "Stellar Jade",
    topLabel: "5★ LC", midLabel: "4★ LC", lowLabel: "3★ LC",
  },
  "uma": {
    label: "Umamusume — Support / Character (spark 200)",
    // 3% SSR, featured SSR ≈0.5% absolute → featured share of SSR ≈ 1/6.
    baseRate: 0.03, softPityStart: 0, softPityRamp: 0, hardPity: 0,
    featuredChance: 0.5 / 3, guarantee: false, spark: 200,
    midRate: 0.18, pullCost: 150, currency: "Carats",
    topLabel: "SSR", midLabel: "SR", lowLabel: "R",
  },
  "genshin": {
    label: "Genshin Impact — Character",
    baseRate: 0.006, softPityStart: 74, softPityRamp: 0.06, hardPity: 90,
    featuredChance: 0.5, guarantee: true, spark: 0,
    midRate: 0.051, pullCost: 160, currency: "Primogems",
    topLabel: "5★", midLabel: "4★", lowLabel: "3★",
    note: "Capturing Radiance (post-5.0) is not modelled; real featured share is slightly above 50%, so this is conservative.",
  },
  "zzz-agent": {
    label: "Zenless Zone Zero — Agent",
    baseRate: 0.006, softPityStart: 74, softPityRamp: 0.06, hardPity: 90,
    featuredChance: 0.5, guarantee: true, spark: 0,
    midRate: 0.094, pullCost: 160, currency: "Polychrome",
    topLabel: "S-Rank Agent", midLabel: "A-Rank", lowLabel: "B-Rank",
    note: "Soft-pity ramp is a community estimate; not officially published.",
  },
  "zzz-wengine": {
    label: "Zenless Zone Zero — W-Engine",
    baseRate: 0.01, softPityStart: 65, softPityRamp: 0.07, hardPity: 80,
    featuredChance: 0.75, guarantee: true, spark: 0,
    midRate: 0.15, pullCost: 160, currency: "Polychrome",
    topLabel: "S-Rank W-Engine", midLabel: "A-Rank", lowLabel: "B-Rank",
    note: "Soft-pity ramp is a community estimate; not officially published.",
  },
  "wuwa-resonator": {
    label: "Wuthering Waves — Resonator",
    baseRate: 0.008, softPityStart: 66, softPityRamp: 0.06, hardPity: 80,
    featuredChance: 0.5, guarantee: true, spark: 0,
    midRate: 0.06, pullCost: 160, currency: "Astrite",
    topLabel: "5★ Resonator", midLabel: "4★", lowLabel: "3★",
    note: "Soft-pity ramp is a community estimate; Kuro does not publish it.",
  },
  "wuwa-weapon": {
    label: "Wuthering Waves — Weapon",
    baseRate: 0.008, softPityStart: 66, softPityRamp: 0.06, hardPity: 80,
    featuredChance: 1, guarantee: false, spark: 0,
    midRate: 0.06, pullCost: 160, currency: "Astrite",
    topLabel: "5★ Weapon", midLabel: "4★", lowLabel: "3★",
    note: "Featured weapon is guaranteed on 5★. Soft-pity ramp is a community estimate.",
  },
  "arknights": {
    label: "Arknights — Standard Headhunting",
    // Official escalation: +2pp per pull after 50 misses, 100% at pull 99.
    // Modelled as soft pity starting pull 51 with 2pp ramp, hard pity 99.
    // featuredChance 0.25 = single rate-up operator share of 6★ (pair is 50%).
    baseRate: 0.02, softPityStart: 51, softPityRamp: 0.02, hardPity: 99,
    featuredChance: 0.25, guarantee: false, spark: 0,
    midRate: 0.08, pullCost: 600, currency: "Orundum",
    topLabel: "6★", midLabel: "5★", lowLabel: "3–4★",
    note: "Escalation is official. Featured share assumes one target of a rate-up pair.",
  },
  "arknights-limited": {
    label: "Arknights — Limited (spark 300)",
    baseRate: 0.02, softPityStart: 51, softPityRamp: 0.02, hardPity: 99,
    featuredChance: 0.35, guarantee: false, spark: 300,
    midRate: 0.08, pullCost: 600, currency: "Orundum",
    topLabel: "6★ Limited", midLabel: "5★", lowLabel: "3–4★",
    note: "300-contract spark. The once-per-banner first-6★-after-150 guarantee is not modelled, so this is conservative.",
  },
  "custom": {
    label: "Custom banner",
    baseRate: 0.01, softPityStart: 50, softPityRamp: 0.05, hardPity: 80,
    featuredChance: 0.5, guarantee: true, spark: 0,
    midRate: 0.05, pullCost: 100, currency: "Currency",
    topLabel: "Top rarity", midLabel: "Mid rarity", lowLabel: "Low rarity",
  },
};

export function escapeHtml(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const NUM_FIELDS = ["baseRate","softPityStart","softPityRamp","hardPity",
  "featuredChance","spark","midRate","pullCost"];
const STR_FIELDS = ["label","currency","topLabel","midLabel","lowLabel","note"];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Whitelist + clamp untrusted config (e.g. from a share-link hash).
// Unknown fields are dropped; strings length-capped; numbers finite + in range.
export function sanitizeConfig(input, base = PRESETS.custom) {
  const out = { ...base };
  if (!input || typeof input !== "object" || Array.isArray(input)) return out;
  for (const f of NUM_FIELDS) {
    const v = Number(input[f]);
    if (Number.isFinite(v)) out[f] = v;
  }
  for (const f of STR_FIELDS) {
    if (typeof input[f] === "string") out[f] = input[f].slice(0, 80);
  }
  if (typeof input.guarantee === "boolean") out.guarantee = input.guarantee;
  out.baseRate = clamp(out.baseRate, 0.0001, 1);
  out.featuredChance = clamp(out.featuredChance, 0, 1);
  out.midRate = clamp(out.midRate ?? 0, 0, 1);
  out.softPityRamp = clamp(out.softPityRamp, 0, 1);
  out.softPityStart = clamp(Math.floor(out.softPityStart), 0, 10000);
  out.hardPity = clamp(Math.floor(out.hardPity), 0, 10000);
  out.spark = clamp(Math.floor(out.spark), 0, 10000);
  out.pullCost = clamp(out.pullCost, 0, 1e9);
  if (out.hardPity > 0 && out.softPityStart > out.hardPity)
    out.softPityStart = out.hardPity;
  return out;
}

export function sanitizeState(state) {
  if (!state || typeof state !== "object") return null;
  const preset = state.p in PRESETS ? state.p : "custom";
  const runsRaw = Math.floor(Number(state.runs));
  const copiesRaw = Math.floor(Number(state.copies));
  const seedRaw = Math.floor(Number(state.seed));
  return {
    p: preset,
    cfg: sanitizeConfig(state.cfg, PRESETS[preset]),
    seed: Number.isFinite(seedRaw) ? seedRaw | 0 : 1,
    runs: Number.isFinite(runsRaw) ? clamp(runsRaw, 1, 200000) : 50000,
    copies: Number.isFinite(copiesRaw) ? clamp(copiesRaw, 1, 7) : 1,
  };
}

export function validateConfig(cfg) {
  const errors = [];
  for (const f of NUM_FIELDS) {
    if (!Number.isFinite(cfg[f])) errors.push(`${f} must be a finite number`);
  }
  if (errors.length) return errors;
  if (!(cfg.baseRate > 0 && cfg.baseRate <= 1)) errors.push("baseRate must be in (0, 1]");
  if (!(cfg.featuredChance >= 0 && cfg.featuredChance <= 1)) errors.push("featuredChance must be in [0, 1]");
  if (!(cfg.midRate >= 0 && cfg.midRate <= 1)) errors.push("midRate must be in [0, 1]");
  if (!(cfg.softPityRamp >= 0 && cfg.softPityRamp <= 1)) errors.push("softPityRamp must be in [0, 1]");
  if (cfg.pullCost < 0) errors.push("pullCost cannot be negative");
  for (const f of ["hardPity","softPityStart","spark"]) {
    if (cfg[f] < 0) errors.push(`${f} cannot be negative`);
    if (!Number.isInteger(cfg[f])) errors.push(`${f} must be a whole number`);
    if (cfg[f] > 10000) errors.push(`${f} is unreasonably large`);
  }
  if (cfg.hardPity > 0 && cfg.softPityStart > cfg.hardPity)
    errors.push("softPityStart cannot exceed hardPity");
  if (!cfg.guarantee && cfg.featuredChance === 0 && cfg.spark === 0)
    errors.push("featured is unreachable: no guarantee, 0% featured chance, no spark");
  return errors;
}

// Probability that the NEXT pull (the pity+1-th since last top rarity) is top rarity.
export function rateAtPity(cfg, pity) {
  const pullNumber = pity + 1;
  if (cfg.hardPity > 0 && pullNumber >= cfg.hardPity) return 1;
  let rate = cfg.baseRate;
  if (cfg.softPityStart > 0 && pullNumber >= cfg.softPityStart) {
    rate += cfg.softPityRamp * (pullNumber - cfg.softPityStart + 1);
  }
  return Math.min(1, rate);
}

// Simulate pulls until `copies` featured copies are obtained. Returns pull count.
// Spark progress does NOT reset when the featured unit is obtained (Umamusume
// exchange points / Arknights contracts accumulate); it is spent only on claim.
export function simulateOne(cfg, rng, copies = 1, start = {}) {
  copies = clamp(Math.floor(copies) || 1, 1, 7);
  let pulls = 0, pity = start.pity | 0, guaranteed = !!start.guaranteed,
      got = 0, sparkProgress = start.sparkProgress | 0;
  while (got < copies) {
    pulls++; sparkProgress++;
    const rate = rateAtPity(cfg, pity);
    if (rng() < rate) {
      pity = 0;
      if (guaranteed || rng() < cfg.featuredChance) {
        got++; guaranteed = false; // spark progress kept
      } else if (cfg.guarantee) {
        guaranteed = true;
      }
    } else {
      pity++;
    }
    while (cfg.spark > 0 && sparkProgress >= cfg.spark && got < copies) {
      got++; sparkProgress -= cfg.spark; pity = 0; guaranteed = false;
    }
    if (pulls > 10_000_000) throw new Error("simulation did not converge");
  }
  return pulls;
}

export function summarize(sorted) {
  const n = sorted.length;
  if (!n) return { runs: 0, mean: 0, median: 0, p10: 0, p25: 0, p75: 0,
    p90: 0, p99: 0, min: 0, max: 0, stdDev: 0 };
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const q = (p) => sorted[Math.min(n - 1, Math.floor(p * n))];
  const variance = sorted.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
  return {
    runs: n, mean, median: q(0.5), p10: q(0.1), p25: q(0.25),
    p75: q(0.75), p90: q(0.9), p99: q(0.99),
    min: sorted[0], max: sorted[n - 1], stdDev: Math.sqrt(variance),
  };
}

export function runSimulations(cfg, { runs = 10000, seed = 1, copies = 1, start = {} } = {}) {
  const errors = validateConfig(cfg);
  if (errors.length) throw new Error(errors.join("; "));
  runs = clamp(Math.floor(runs) || 1, 1, 200000);
  copies = clamp(Math.floor(copies) || 1, 1, 7);
  const rng = mulberry32(seed | 0);
  const results = new Array(runs);
  for (let i = 0; i < runs; i++) results[i] = simulateOne(cfg, rng, copies, start);
  results.sort((a, b) => a - b);
  return { sorted: results, stats: summarize(results), seed: seed | 0, copies };
}

// P(featured within x pulls) from a sorted result array.
export function probWithin(sorted, x) {
  if (!sorted.length) return 0;
  let lo = 0, hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] <= x) lo = mid + 1; else hi = mid;
  }
  return lo / sorted.length;
}

// If you got the featured unit in `actualPulls`, what % of players needed MORE pulls?
export function luckPercentile(sorted, actualPulls) {
  return (1 - probWithin(sorted, actualPulls)) * 100;
}

export function histogram(sorted, binWidth = 5) {
  if (!sorted.length || !(binWidth > 0)) return [];
  const max = sorted[sorted.length - 1];
  const bins = [];
  for (let start = 1; start <= max; start += binWidth) {
    bins.push({ start, end: start + binWidth - 1, count: 0 });
  }
  for (const v of sorted) bins[Math.floor((v - 1) / binWidth)].count++;
  return bins;
}

// Histogram (expected counts per `total`) from an exact distribution.
export function histogramFromDist(dist, binWidth = 5, total = 100000) {
  if (!(binWidth > 0)) return [];
  let max = dist.length - 1;
  while (max > 0 && dist[max] === 0) max--;
  if (max < 1) return [];
  const bins = [];
  for (let start = 1; start <= max; start += binWidth)
    bins.push({ start, end: start + binWidth - 1, count: 0 });
  for (let p = 1; p <= max; p++)
    bins[Math.floor((p - 1) / binWidth)].count += dist[p] * total;
  return bins;
}

// Exact distribution via DP over (copiesGot, pity, guaranteed, sparkProgress).
// Spark accumulates through featured hits and is spent only on claim,
// matching simulateOne. dist[p] = P(finishing exactly on pull p).
export function exactDistribution(cfg, maxPulls = 4000, opts = {}) {
  const errors = validateConfig(cfg);
  if (errors.length) throw new Error(errors.join("; "));
  const copies = clamp(Math.floor(opts.copies) || 1, 1, 7);
  const startKey = `0|${opts.startPity | 0}|${opts.startGuaranteed ? 1 : 0}|${opts.startSpark | 0}`;
  let states = new Map([[startKey, 1]]);
  const dist = new Array(maxPulls + 1).fill(0);
  for (let pull = 1; pull <= maxPulls; pull++) {
    const next = new Map();
    const add = (got, pity, guar, spark, p) => {
      if (p <= 0) return;
      // Spark claims resolve immediately, possibly multiple times.
      while (cfg.spark > 0 && spark >= cfg.spark && got < copies) {
        got++; spark -= cfg.spark; pity = 0; guar = 0;
      }
      if (got >= copies) { dist[pull] += p; return; }
      const key = `${got}|${pity}|${guar}|${spark}`;
      next.set(key, (next.get(key) || 0) + p);
    };
    for (const [key, prob] of states) {
      const [got, pity, guar, spark] = key.split("|").map(Number);
      const rate = rateAtPity(cfg, pity);
      const sparkAfter = cfg.spark > 0 ? spark + 1 : 0;
      const pTop = prob * rate;
      if (pTop > 0) {
        if (guar === 1) add(got + 1, 0, 0, sparkAfter, pTop);
        else {
          add(got + 1, 0, 0, sparkAfter, pTop * cfg.featuredChance);
          add(got, 0, cfg.guarantee ? 1 : 0, sparkAfter, pTop * (1 - cfg.featuredChance));
        }
      }
      const pMiss = prob * (1 - rate);
      if (pMiss > 0) add(got, pity + 1, guar, sparkAfter, pMiss);
    }
    states = next;
    if (states.size === 0) break;
  }
  return dist;
}

export function exactMean(cfg, maxPulls = 4000, opts = {}) {
  const dist = exactDistribution(cfg, maxPulls, opts);
  let mean = 0, total = 0;
  for (let p = 1; p < dist.length; p++) { mean += p * dist[p]; total += dist[p]; }
  return { mean, covered: total };
}

export function distCdf(dist, x) {
  let t = 0;
  const up = Math.min(Math.floor(x), dist.length - 1);
  for (let p = 1; p <= up; p++) t += dist[p];
  return clamp(t, 0, 1);
}

export function statsFromDist(dist) {
  let total = 0, mean = 0, min = 0, max = 0;
  for (let p = 1; p < dist.length; p++) {
    if (dist[p] > 0) { if (!min) min = p; max = p; }
    total += dist[p]; mean += p * dist[p];
  }
  if (total > 0) mean /= total;
  let variance = 0;
  for (let p = 1; p < dist.length; p++) variance += dist[p] * (p - mean) ** 2;
  if (total > 0) variance /= total;
  const q = (prob) => {
    let cum = 0;
    for (let p = 1; p < dist.length; p++) {
      cum += dist[p];
      if (cum >= prob * total) return p;
    }
    return max;
  };
  return { runs: 0, mean, median: q(0.5), p10: q(0.1), p25: q(0.25),
    p75: q(0.75), p90: q(0.9), p99: q(0.99), min, max,
    stdDev: Math.sqrt(variance), covered: total };
}

// Multi-banner budget planner: exact success probability per banner and combined.
export function planBudget(banners) {
  const rows = banners.map((b) => {
    const cfg = sanitizeConfig(b.cfg, PRESETS.custom);
    const budget = clamp(Math.floor(b.budgetPulls) || 0, 0, 100000);
    const copies = clamp(Math.floor(b.copies) || 1, 1, 7);
    const dist = exactDistribution(cfg, Math.max(budget, 1), {
      copies, startPity: b.startPity | 0,
      startGuaranteed: !!b.startGuaranteed, startSpark: b.startSpark | 0,
    });
    const success = distCdf(dist, budget);
    const stats = statsFromDist(exactDistribution(cfg, 4000, { copies }));
    return { label: String(b.label ?? cfg.label ?? "Banner").slice(0, 80),
      budgetPulls: budget, copies, success,
      meanPulls: stats.mean, p90Pulls: stats.p90,
      budgetCost: budget * cfg.pullCost, currency: cfg.currency };
  });
  return { rows, combinedSuccess: rows.reduce((a, r) => a * r.success, 1),
    totalBudgetPulls: rows.reduce((a, r) => a + r.budgetPulls, 0) };
}

// Share-link state codec: base64url of UTF-8 JSON via TextEncoder (no deprecated escape).
export function encodeState(state) {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
export function decodeState(hash) {
  const b64 = String(hash).replaceAll("-", "+").replaceAll("_", "/");
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return sanitizeState(JSON.parse(new TextDecoder().decode(bytes)));
}

// Interactive pull session.
export class PullSession {
  constructor(cfg, seed = 1) {
    this.cfg = cfg;
    this.rng = mulberry32(seed);
    this.pity = 0;
    this.guaranteed = false;
    this.sparkProgress = 0;
    this.totalPulls = 0;
    this.featuredCount = 0;
    this.log = [];
  }
  pull(count = 1) {
    const events = [];
    for (let i = 0; i < count; i++) {
      this.totalPulls++; this.sparkProgress++;
      const rate = rateAtPity(this.cfg, this.pity);
      const roll = this.rng();
      let result;
      if (roll < rate) {
        const pityAtHit = this.pity + 1;
        this.pity = 0;
        if (this.guaranteed || this.rng() < this.cfg.featuredChance) {
          result = { rarity: "featured", pityAtHit, guaranteedUsed: this.guaranteed };
          this.guaranteed = false; this.featuredCount++; // spark points accumulate
        } else {
          result = { rarity: "offbanner", pityAtHit };
          if (this.cfg.guarantee) this.guaranteed = true;
        }
      } else if (roll < rate + this.cfg.midRate * (1 - rate)) { // conditional mid rate (simplification: no 10-pull mid guarantee modelled)
        this.pity++;
        result = { rarity: "mid" };
      } else {
        this.pity++;
        result = { rarity: "low" };
      }
      result.pullNumber = this.totalPulls;
      result.pityAfter = this.pity;
      result.sparkAfter = this.sparkProgress;
      events.push(result);
      this.log.push(result);
    }
    return events;
  }
  canSpark() {
    return this.cfg.spark > 0 && this.sparkProgress >= this.cfg.spark;
  }
  claimSpark() {
    if (!this.canSpark()) return null;
    this.featuredCount++;
    this.sparkProgress -= this.cfg.spark;
    this.pity = 0;
    this.guaranteed = false;
    const event = { rarity: "spark", pullNumber: this.totalPulls, pityAfter: 0, sparkAfter: this.sparkProgress };
    this.log.push(event);
    return event;
  }
}
