# gachaforge

**Simulate 100,000 gacha pulls in your browser** — Honkai: Star Rail 50/50 &
soft pity, Umamusume spark, Genshin, Zenless Zone Zero, Wuthering Waves, Arknights,
or your own custom banner — Monte Carlo or exact probability. Charts, luck
percentile, currency cost, and shareable seeds. One self-contained HTML file,
zero dependencies, no build step to use it.

![gachaforge screenshot](docs/assets/screenshot.png)

## Why

"How many pulls should I save?" has a real answer, and it is not the hard pity.
For an HSR character the *mean* cost of the featured unit is ~93.5 pulls, the
median is 80, and the 90th percentile is 155 — because losing the 50/50
stretches the tail. gachaforge runs the Monte Carlo so you can plan with the
whole distribution instead of vibes.

## Features

- **Presets** — HSR character (0.6%, soft pity 74, hard 90, 50/50 + guarantee),
  HSR light cone (0.8%, hard 80, 75/25), Umamusume (3% SSR, featured ≈0.5%,
  200-pull spark), Genshin character, ZZZ agent/W-Engine, Wuthering Waves
  resonator/weapon, Arknights standard/limited (official +2pp escalation,
  300-contract spark), and a fully custom banner. Community-estimated ramps
  are labelled in the UI.
- **Monte Carlo engine** — 1k–200k runs in well under a second, seeded with
  mulberry32 so results are reproducible.
- **Shareable links** — config + seed are encoded in the URL hash; whoever opens
  your link sees your exact simulation.
- **Distribution + CDF charts** — hand-rolled canvas, no chart library. The
  bimodal HSR histogram (soft-pity spike, then the lost-50/50 second spike) is
  the whole story of gacha in one picture.
- **Luck percentile** — got her in 62 pulls? Find out what share of players
  needed more.
- **Currency planning** — mean / p90 cost in Stellar Jade, Carats, Primogems,
  or your custom currency; simulate up to 7 copies (E6 / NP5 dreams included).
- **Pull session mode** — pull ×1 / ×10 with pity counter, guarantee flag,
  spark progress bar, and a colour-coded log. Cheaper than the real thing.
- **Export** — results as JSON, full distribution as CSV.
- **Exact probability mode** — dynamic programming over (copies, pity,
  guarantee, spark) gives the true distribution, including multi-copy and
  starting pity/guarantee. Monte Carlo is cross-checked against it in tests.
- **Multi-banner budget planner** — exact success chance per banner within a
  pull budget, and the combined chance of getting everything.
- **Share image** — one-click PNG summary card with distribution + stats.
- **PWA** — installable, offline after first load (still works from `file://`).
- **Safe share links** — restored config is whitelist-sanitised and escaped;
  a crafted link cannot inject markup or hang the tab.

## Quick start

Open `index.html` in any browser. That's it — it works offline, from `file://`,
or hosted anywhere static.

To host it: push this repo to GitHub and enable **Settings → Pages → Deploy
from branch (main)**. Your simulator is live at
`https://<you>.github.io/gachaforge/`.

## How the pity math works

Each pull, the top-rarity probability is:

```
rate(pity) = baseRate                                  normally
           = baseRate + ramp × (pull − softStart + 1)  in soft pity
           = 1                                         at hard pity
```

On a top-rarity hit, you win the featured unit with `featuredChance`
probability (50% HSR character, 75% light cone, ≈1/6 of SSRs in Umamusume).
Losing sets the guarantee flag where the game has one, so the next top rarity
is featured for sure. Umamusume instead has the 200-pull spark exchange, which
caps the worst case — at the price of a much higher mean (~127 pulls).

| Preset | Base | Soft pity | Hard pity | Featured | Guarantee | Spark | Mean pulls* |
|---|---|---|---|---|---|---|---|
| HSR character | 0.6% | 74 (+6%/pull) | 90 | 50% | yes | — | ~93.5 |
| HSR light cone | 0.8% | 65 (+7%/pull) | 80 | 75% | yes | — | ~66.0 |
| Umamusume | 3% SSR | — | — | ~0.5% abs. | no | 200 | ~126.6 |
| Genshin character | 0.6% | 74 (+6%/pull) | 90 | 50% | yes | — | ~93.5 |
| ZZZ agent | 0.6% | 74 (+6%/pull)* | 90 | 50% | yes | — | ~93.5 |
| ZZZ W-Engine | 1.0% | 65 (+7%/pull)* | 80 | 75% | yes | — | ~62 |
| WuWa resonator | 0.8% | 66 (+6%/pull)* | 80 | 50% | yes | — | ~80 |
| WuWa weapon | 0.8% | 66 (+6%/pull)* | 80 | 100% | — | — | ~54 |
| Arknights standard | 2% | 51 (+2pp/pull) | 99 | 25% of 6★ | no | — | ~138 |
| Arknights limited | 2% | 51 (+2pp/pull) | 99 | 35% of 6★ | no | 300 | ~96 |

\* Exact mean from the DP distribution in `core.mjs`, cross-checked by Monte Carlo.

> **Disclaimer:** soft-pity start/ramp values are community-estimated from large
> pull datasets; HoYoverse and Cygames do not officially publish them. Treat
> outputs as planning estimates. Fan-made tool, not affiliated with HoYoverse
> or Cygames.

## Development

The simulation core lives in `core.mjs` (pure logic, no DOM) and is inlined
into `index.html` by the build script, so the shipped page stays a single file
while the logic stays testable:

```sh
node --test     # 29 tests: RNG determinism, pity bounds, spark cap, XSS/sanitisation,
                # guarantee logic, MC-vs-exact mean, CDF monotonicity
node build.mjs  # regenerate index.html from template.html + core.mjs
```

Edit `template.html` for UI, `core.mjs` for math, then rebuild. `index.html`
is committed so GitHub Pages works with zero setup.

## Related tools by lunizura

Part of a small ecosystem of free, open-source tools — if this one helped, these might too:

| Tool | What it does |
| :--- | :--- |
| [stardew-save-studio](https://github.com/lunizura/stardew-save-studio) | Edit Stardew Valley saves entirely in the browser — skills, relationships, inventory, bundles |
| **gachaforge** | Monte Carlo gacha pity simulator for Honkai: Star Rail, Umamusume, Genshin and custom banners |
| [binscope](https://github.com/lunizura/binscope) | Zero-dependency binary triage toolkit for game files and mods: parsing, strings, diffing, carving |
| [glbdiff](https://github.com/lunizura/glbdiff) | Semantic diff for glTF/GLB 3D assets — see what actually changed between model versions |

## License

MIT
