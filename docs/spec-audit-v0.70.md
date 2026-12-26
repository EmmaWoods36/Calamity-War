# Calamity War — v0.70 audit against the Design Handoff (2026-12-07)

Source of truth: [`DESIGN_HANDOFF_2026-12-07.md`](DESIGN_HANDOFF_2026-12-07.md). Status legend: ✅ working · 🟡 partial / placeholder quality · ❌ not built · ❓ needs creator input.

## Aligned in v0.70
| Area | Status | Notes |
|---|---|---|
| Main menu (9 modes, ornate selector) | ✅ | Untouched |
| Battle Mode: PvP / PvCPU / CPUvCPU, all 9 team-size combos | ✅ | Plus Online (Amber requested it 2026-12-07) |
| Rematch keeps characters/teams/stage | ✅ | |
| Character Select 3-column layout, transparent centre panel, P2 stays "Player 2" | ✅ | Previews are live 3D models |
| Stage select carousel | ✅ | Unchanged |
| KANI meter (purple), start 10, Akila 140 max / 70 start | ✅ | Renamed from "ki" |
| Multi-layer health (1–5, blue→green→yellow→orange/red), handicap | ✅ | |
| Original keys: A/D, W, S guard, J/K/L, Q/E team switch, P2 arrows/1/2/3/0 | ✅ | New extras: U throw, I ultimate, O charge, Z/X sidestep |
| Best 2 of 3, 120 s default, ∞ option, Story single round, Training untimed | ✅ | |
| Pause freezes sim/CPU/timer | ✅ | |
| 4 CPU difficulties with HP/damage multipliers | ✅ | Behaviour also scales (reaction, blocking, combos) |
| Tournament: pick fighter → 13 CPU fights, rising difficulty | ✅ | Ladder graphics/finale ❌ |
| Training: infinite HP/KANI, idle/block/attack dummy, R reset | ✅ | Input history/frame data ❌ |
| Heights from June chart, age-based proportions | ✅ | Unverified heights flagged in `engine3d/characters3d.js` |
| Rai's 闇 headband | ✅ | 3D decal, never mirrored |
| Hitstop, shake, chip, launchers, juggles, buffering, cancels, dash, throws, counters, supers | ✅ | |

## Partial
| Area | Status | Gap |
|---|---|---|
| 3D character models | 🟡 | Procedural, stylized. Not approved-art quality: faces, hair and outfits are simplified. Needs real modelled/rigged characters (Rai first). |
| Character-specific movesets | 🟡 | 5 archetypes (striker/blade/assassin/brute/mystic), not 35 unique movesets. Signature techniques use the shared ultimate beam. |
| VFX per element | 🟡 | Colour varies per character; effect shapes are mostly shared. |
| VS screen | 🟡 | Shows 3D lead fighters + card portraits. The commissioned VS PNGs are **not in the repo**. |
| Arena movement | 🟡 | 3D ring with sidestep (Tekken/Bloody Roar style). The handoff prefers a side-facing plane. ❓ choose. |
| Stage environments | 🟡 | Painted backdrop + generic 3D props; no stage-specific animation (torches, banners, etc.). |
| Localization | 🟡 | Menus translate; 3D HUD/announcer/move list are English-only. |
| Announcer | 🟡 | Still speech-synthesis fallback. |

## Not built
Transformations (Overflow L1/L2, Dark Impulse, Dark Esplanade, etc.) · cinematic story cutscenes with speaker portraits · per-character victory/entrance animations · World Map progression · Calamity Sports gameplay · Cutscene gallery · key remapping, graphics/accessibility settings · training input history/frame data.

## Needs creator input ❓
1. **Story fighter override:** Story currently lets the player's chosen fighter replace authored encounters (e.g. Shanti's solo fight). Handoff recommends canonical fighters in Story, free substitution in a replay mode. Confirm before changing.
2. **Combat plane:** keep 3D sidestep ring, or lock to a side-facing plane (or a setting)?
3. Heights/ages for Rai, Nico, Mani, Shanti, Diego and other `unverified` entries. Rikku is 12 (Aaron, Dec 26 2026; the 18 was a typo) and Diego ~15 per the chart (prototype data said 12).
4. Transformation designs, durations and activation rules; approved transformation art/videos.
5. The commissioned VS transparent PNGs and any full-body/dialogue portrait art not in this repo.
6. Tenganisha vs Tengansha spelling; Danpen Tokei as default presentation.
7. Mission 15 control setup (Rai + Diego vs Diastre).
