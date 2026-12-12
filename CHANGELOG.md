# Changelog

## 2.0.0 — 2026-12-12

### Security
- **Fixed share-link XSS**: hash-controlled currency/labels were interpolated
  into `innerHTML` unescaped. All config-derived strings are now escaped and
  restored state is whitelist-sanitised (types, ranges, string length).
- Hash-driven DoS fixed: runs clamped 1–200k, copies 1–7, strict finite/range
  validation, empty-input guards in histogram/summarize.

### Fixed
- Spark progress no longer resets when the featured unit is obtained
  (Umamusume/Arknights points accumulate; spent only on claim).
- Mid-rarity roll is now conditional on missing top rarity (10-pull mid
  guarantee still not modelled, labelled in UI).
- Share-state codec uses TextEncoder base64url (deprecated escape/unescape gone).

### Added
- Presets: ZZZ agent + W-Engine, Wuthering Waves resonator + weapon,
  Arknights standard + limited. Community-estimated ramps labelled.
- Exact probability mode: DP distribution with multi-copy, starting
  pity/guarantee; stats/CDF/histogram from the exact distribution.
- Multi-banner budget planner with combined success probability.
- Share image PNG export.
- PWA: manifest, service worker, icons; offline after first load.

## 1.0.0 — 2026-12-11

Initial release: HSR/Umamusume/Genshin/custom presets, Monte Carlo engine,
seeded share links, distribution + CDF charts, luck percentile, pull session,
JSON/CSV export, exact DP validation in tests.
