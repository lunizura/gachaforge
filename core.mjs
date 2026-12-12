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
  },
  "custom": {
    label: "Custom banner",
    baseRate: 0.01, softPityStart: 50, softPityRamp: 0.05, hardPity: 80,
    featuredChance: 0.5, guarantee: true, spark: 0,
    midRate: 0.05, pullCost: 100, currency: "Currency",
    topLabel: "Top rarity", midLabel: "Mid rarity", lowLabel: "Low rarity",
  },
};

export function validateConfig(cfg) {
  const errors = [];
  if (!(cfg.baseRate > 0 && cfg.baseRate <= 1)) errors.push("baseRate must be in (0, 1]");
  if (!(cfg.featuredChance >= 0 && cfg.featuredChance <= 1)) errors.push("featuredChance must be in [0, 1]");
  if (cfg.hardPity < 0) errors.push("hardPity cannot be negative");
  if (cfg.softPityStart < 0) errors.push("softPityStart cannot be negative");
  if (cfg.hardPity > 0 && cfg.softPityStart > cfg.hardPity)
    errors.push("softPityStart cannot exceed hardPity");
  if (cfg.spark < 0) errors.push("spark cannot be negative");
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
export function simulateOne(cfg, rng, copies = 1) {
  let pulls = 0, pity = 0, guaranteed = false, got = 0, sparkProgress = 0;
  while (got < copies) {
    pulls++; sparkProgress++;
    const rate = rateAtPity(cfg, pity);
    if (rng() < rate) {
      pity = 0;
      if (guaranteed || rng() < cfg.featuredChance) {
        got++; guaranteed = false; sparkProgress = 0;
      } else if (cfg.guarantee) {
        guaranteed = true;
      }
    } else {
      pity++;
    }
    if (cfg.spark > 0 && sparkProgress >= cfg.spark && got < copies) {
      // Spark exchange: claim the featured unit.
      got++; sparkProgress = 0; pity = 0; guaranteed = false;
    }
    if (pulls > 10_000_000) throw new Error("simulation did not converge");
  }
  return pulls;
}

export function summarize(sorted) {
  const n = sorted.length;
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const q = (p) => sorted[Math.min(n - 1, Math.floor(p * n))];
  const variance = sorted.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
  return {
    runs: n, mean, median: q(0.5), p10: q(0.1), p25: q(0.25),
    p75: q(0.75), p90: q(0.9), p99: q(0.99),
    min: sorted[0], max: sorted[n - 1], stdDev: Math.sqrt(variance),
  };
}

export function runSimulations(cfg, { runs = 10000, seed = 1, copies = 1 } = {}) {
  const errors = validateConfig(cfg);
  if (errors.length) throw new Error(errors.join("; "));
  const rng = mulberry32(seed);
  const results = new Array(runs);
  for (let i = 0; i < runs; i++) results[i] = simulateOne(cfg, rng, copies);
  results.sort((a, b) => a - b);
  return { sorted: results, stats: summarize(results), seed, copies };
}

// P(featured within x pulls) from a sorted result array.
export function probWithin(sorted, x) {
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
  const max = sorted[sorted.length - 1];
  const bins = [];
  for (let start = 1; start <= max; start += binWidth) {
    bins.push({ start, end: start + binWidth - 1, count: 0 });
  }
  for (const v of sorted) bins[Math.floor((v - 1) / binWidth)].count++;
  return bins;
}

// Exact distribution for ONE featured copy via dynamic programming over
// (pity, guaranteed, sparkProgress). Validates the Monte Carlo engine.
export function exactDistribution(cfg, maxPulls = 2000) {
  const errors = validateConfig(cfg);
  if (errors.length) throw new Error(errors.join("; "));
  // state key: pity|guaranteed|spark — spark dimension only when enabled.
  let states = new Map([["0|0|0", 1]]);
  const dist = new Array(maxPulls + 1).fill(0);
  for (let pull = 1; pull <= maxPulls; pull++) {
    const next = new Map();
    const add = (key, p) => { if (p > 0) next.set(key, (next.get(key) || 0) + p); };
    for (const [key, prob] of states) {
      const [pity, guar, spark] = key.split("|").map(Number);
      const rate = rateAtPity(cfg, pity);
      const sparkAfter = cfg.spark > 0 ? spark + 1 : 0;
      const sparkClaims = cfg.spark > 0 && sparkAfter >= cfg.spark;
      // Top rarity hit.
      const pTop = prob * rate;
      if (pTop > 0) {
        if (guar === 1) {
          dist[pull] += pTop;
        } else {
          dist[pull] += pTop * cfg.featuredChance;
          const pLose = pTop * (1 - cfg.featuredChance);
          if (sparkClaims) dist[pull] += pLose;
          else add(`0|${cfg.guarantee ? 1 : 0}|${sparkAfter}`, pLose);
        }
      }
      // Miss.
      const pMiss = prob * (1 - rate);
      if (pMiss > 0) {
        if (sparkClaims) dist[pull] += pMiss;
        else add(`${pity + 1}|${guar}|${sparkAfter}`, pMiss);
      }
    }
    states = next;
    if (states.size === 0) break;
  }
  return dist; // dist[p] = P(featured exactly on pull p)
}

export function exactMean(cfg, maxPulls = 2000) {
  const dist = exactDistribution(cfg, maxPulls);
  let mean = 0, total = 0;
  for (let p = 1; p < dist.length; p++) { mean += p * dist[p]; total += dist[p]; }
  return { mean, covered: total };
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
          this.guaranteed = false; this.featuredCount++; this.sparkProgress = 0;
        } else {
          result = { rarity: "offbanner", pityAtHit };
          if (this.cfg.guarantee) this.guaranteed = true;
        }
      } else if (roll < rate + this.cfg.midRate) {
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
    this.sparkProgress = 0;
    this.pity = 0;
    this.guaranteed = false;
    const event = { rarity: "spark", pullNumber: this.totalPulls, pityAfter: 0, sparkAfter: 0 };
    this.log.push(event);
    return event;
  }
}
