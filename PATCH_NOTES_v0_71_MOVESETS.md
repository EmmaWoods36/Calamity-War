# Calamity War v0.71 — Character Movesets, Overflow, Height Chart V2

Date: 2026-12-07 · Engine: 3D (Three.js) · Builds on v0.70 (3D engine + online)

## What changed

**28 characters now have their own moveset from the character sheets** (Danpen's kit is built, but Danpen stays locked as before).
Each character keeps the shared basics (strings, launcher, chase, throws, vanish, sidestep). Their special (L) and super (I) buttons now do that character's own moves.

### Inputs

| Input | What it does |
|---|---|
| L / →+L / ←+L / ↓+L / ↑+L / Guard+L | Specials (each character's list is in the pause menu) |
| ↓↘→+L, ↓↙←+L, →↓↘+L, ↓↑+L, hold ← then →+L | Motion specials (characters with longer sheets) |
| →+J, →↓↘+J, →+K, ↓↘→+K | Command normals (some characters) |
| I | Level 1 super (50 KANI) |
| →+I | Level 2 super (75) |
| ↓+I | Transformation / Overflow (50) |
| ↑+I | Level 3 (100), for characters that have one |
| ←+I | Ultimate (100) |

KANI is still 4 bars of 25 (Akila: 140 max).

### Lore rules the engine enforces

- **Cancel (Nico) only shuts off Kekku.** It suppresses Kekku moves, Kekku passives and Overflow states for 6 s. A fighter with no Kekku (Akila) is unaffected, and the game says so.
- **Mimicry (Rai) only copies Kekku**, at 80% power, and fails against Akila. It can copy Nico's Cancel.
- **Qahr is a Kani contest.** Damage scales by attacker Kani ÷ defender Kani (×0.5 to ×2.2). Mahje vs Diego hits for 2.2×; Mahje vs Akila only 0.8×. Qahr knocks out a defender below 20% HP when the attacker's Kani is equal or higher.
- **Overflow never refills KANI.** It boosts strengths without removing weaknesses. Classes: natural (Rai Dark Impulse, Diego Dark Esplanade), attained (Adrian Elemental Black, Malachai Pitch Black), artificial (Roger, Tenganisha, Semuda, Dammo) and Valore (Diastre Lv.3).
- **Akila** has the highest Kani profile (10). His sheet's late-game Durga's Pole is his ultimate. Nothing in the game reveals his true level.

### New systems in the simulation (sim.js)

- **Statuses:** fear, glass gaze (petrifies at max), corruption, pressure, slow, poison, confuse, mark, link, suppress.
- **Field objects:** zones, traps (visible and hidden), barrier walls, orbiting blades and decoys.
- **Counter stances:** trigger on hit, startup, advance or whiff, then lunge into range. Also reflect, projectile counters and armor counters.
- **Character gauges:** Bloodlust, Pressure, Discipline, Corruption, Gaze, Fear, Element cycle, Formula cycle, Ironhide, Veteran, Injury, Copy Cat, Mimicry, and more.
- **Passives:** regeneration, Ironhide, Numb plus Last Breath, Refuse Defeat, No Wasted Motion and Predator Instinct.
- **Transformations** are timed buffs. They pause (keep ticking, do nothing) while Cancel suppresses them.
- **Cinematic supers** use real hit detection: a whiff is a whiff.
- **Netplay:** buffs, statuses, gauges, field objects and copied moves all sync to the guest.

### Visuals (fight3d.js, fx.js, characters3d.js, poses.js)

- **Transformations:** skin, eye and hair recolors per fighter, glowing marks, claws, horns, bat wings (Mammon), body spikes (Roger), metal skin (Machai), floating hair, Tenganisha's jitter, Overflow vapor and fields, and size change.
- **New animations:** parry, install, step, spinning blade, capoeira kick, lotus. Spinning moves rotate the whole body; Mani's and Tenganisha's moves stretch the limb or blade.
- **Field objects:** zone discs, a dome for Barrier Prison, trap glyphs, barrier slabs, orbiting blades and ghost decoys.
- **Statuses:** particles per status, plus a glass tint while petrified.
- **HUD:** a character gauge row, status and buff chips, and DBZ-style move-name callouts.
- **Camera:** orbiting shot for cinematic supers.
- **Pause menu:** the move list now shows each human player's own moves.

### Roster and heights

- **Dammo added as a playable fighter:** 178 cm, black suit and tie, blond hair, sunglasses (matches his select card).
- **Height Chart V2 applied** to all 35 fighters plus NPCs. The source register is in `data/heights_v2/`.
- **Shanti** fights with hands and feet (no weapon).

### CPU

The CPU now uses each character's specials by range, supers at close range, transformations, and counter stances against attacks.

### Fixes found while testing

- Four command grabs lost their damage (Akira's clinch knee, Mammon's feast, sky hunter and chimera crush, Mani's coiling dragon). Fixed in the grab helper.
- Training mode now refills KANI on the first fight frame.
- Scripted super hits are no longer crushed by combo scaling (60% floor).

## Tests run

- Every special slot and super for all 28 kits, near and mid range: 356 trials, 0 crashes.
- All 19 counter moves against a live attacker: 19 / 19 connect.
- Lore checks: Cancel vs Rai and vs Akila, Mimicry vs Nico and vs Akila, Qahr contests, all 8 Overflow transformations.
- 28 CPU-vs-CPU team matches on hard: all finish, no invalid state.
- Browser: transformations and supers for 11 characters, Battle / Training / Tournament flows, online 2v3 host/guest sync.

## Known gaps

- Kuromaku (Obsidian Marionettist) has no data yet, so no kit or model.
- Characters without a sheet keep the shared archetype moveset: Yuta, Daisuke, Nikki, Goro, Nox, Seccla, Esther.
- Some sheet details are simplified to fit the button layout. Examples: a "battlefield-wide" effect becomes a large zone, and "hundreds of projectiles" becomes a capped volley.
