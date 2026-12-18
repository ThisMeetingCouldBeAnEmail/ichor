<p align="center"><img src="docs/readme-banner.svg" alt="Ichor: build and damage lab for SMITE 2" width="100%"></p>

**[Open Ichor →](https://thismeetingcouldbeanemail.github.io/ichor/)**

**Ichor** is a build and damage calculator for SMITE 2. Pick your god and the enemy, rank your abilities, buy six items, switch on passives, buffs and elixirs, and see your combo damage, DPS and time to kill, with every item's share of the damage.

It's a static site with no build step and no tracking: plain HTML, CSS and JavaScript, with game data in one JSON file.

![Ichor in use: Thor against Achilles, with the item shop open and the damage breakdown on the right](docs/screenshot.jpg)

## Features

- **All 97 gods** with their real base stats for every level, ability damage per rank, Strength and Intelligence scaling, and Aspects.
- **All 175 items** (offensive, defensive, hybrid and starters) with costs, stats, passive text and icons, in a shop laid out like the game's.
- **About 50 item passives counted** in the damage: crit damage, Shattering penetration, protection shred, % health procs, next-attack bonuses, stacking items and actives. Each one has a switch or a stack count.
- **Buffs and elixirs:** Fire Giant, Inspiration stacks, Elixir of Strength and Elixir of Intelligence.
- **Enemy setup:** pick any god, level and six items, plus status effects like extra damage taken or protections reduced.
- **Results:** full combo damage, basic attack DPS with crits and on-hit procs, time to kill, % of enemy health, a breakdown by source, and how much damage each item adds.
- Undo for every buy and sell. Your build is saved in your browser.

## Run it locally

The page loads `data/data.json` with `fetch`, so open it through a local web server, not as a file:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Publish on GitHub Pages

1. Push this repository to GitHub, with `main` as the default branch.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. The `Deploy to GitHub Pages` workflow publishes the site on every push to `main`.

## Refresh the game data

Gods, abilities, items and icons come from the [SMITE 2 Wiki](https://wiki.smite2.com/). To rebuild them after a patch:

```bash
pip install -r scripts/requirements.txt
```

```bash
python scripts/build_data.py
```

Use `--no-images` to refresh the numbers and keep the current icons. The script needs `curl`, takes about a minute, and caches downloaded icons in `.cache/`.

The `Refresh game data` workflow runs the same script every Monday and opens a pull request when anything changed. Check a familiar build before you merge it.

## How the damage is worked out

- **Mitigation:** damage × 100 ÷ (100 + protections).
- **Protections:** first cut by % reductions (Executioner, Avenging Blade, status effects), then by flat reductions (Oath-Sworn Spear), then by % penetration up to the cap, then by flat penetration, and never below 0. Shattering and Dominance penetration goes past the cap.
- **Basic attacks:** the god's scaling (usually 100% Strength + 20% Intelligence) + 100% Attack Damage, where Attack Damage is the god's in-hand power plus Basic Attack Power. Expected crit damage is averaged in.
- **Abilities:** damage at the chosen rank + Strength and Intelligence scaling, times the hits you set.
- **Adaptive items:** give Strength or Intelligence based on whichever your items give more of.

The crit multiplier (165%), penetration cap (40%) and attack speed cap (2.5) can be changed under **Effects → Damage formula settings**. The penetration cap and the Inspiration buff value are best guesses, so check them against the current patch.

**Not modelled:** god passives (enter them by hand under Effects), cooldowns, damage over time timing, and item effects not listed under Effects.

## Project layout

```
index.html               the page
assets/css/app.css       styles
assets/js/app.js         views, state and the damage model
assets/js/effects.js     item passives, buffs and elixirs
assets/img/              logo, banner and icon sprite sheets
data/data.json           gods and items (built by the script)
scripts/build_data.py    rebuilds data.json and the sprite sheets from the wiki
scripts/make_brand.py    draws the banner and logo SVGs
```

### Add or fix an item passive

Passives live in `assets/js/effects.js`, keyed by the item's exact name. A passive either changes your stats (`stat`) or adds a damage source (`dmg`). The comment at the top of the file explains each field. The page picks up the change on reload.

## Credits and license

- Code and Ichor's own artwork (logo and banners) are under the [MIT License](LICENSE).
- Game data comes from the [SMITE 2 Wiki](https://wiki.smite2.com/) and is shared under [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). Because of this license, don't use the data commercially.
- God portraits, item icons and ability icons belong to Hi-Rez Studios.

SMITE is a trademark of Hi-Rez Studios, Inc. Ichor is a fan project and is not affiliated with or endorsed by Hi-Rez Studios.
