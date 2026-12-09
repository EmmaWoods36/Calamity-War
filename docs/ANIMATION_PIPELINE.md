# Calamity War animation and prop pipeline (v1.01)

## Animation (`engine3d/animlib.js`)

Every rigged fighter is driven by an `AnimGraph`. Each frame, it does three things:

1. It maps the sim state to an animation state (see `animState()`).
2. It picks a source: a library clip, or the procedural rig as the fallback.
3. It crossfades and applies the result to the model's bones (`applyDirPose`).

Poses are exchanged as **DirPose**: pelvis offset (in hip-height units), pelvis turn, segment directions, hand aim and palm roll, foot/toe aim, and finger joint directions. Retargeting aims each bone along the source direction. It therefore works across rest poses (T, A, arms-down) and across heights.

### Library: `assets/anim/library.json`

```json
{
  "sources": { "mx_core": { "file": "clips/core.fbx" } },
  "clips": {
    "idle.fight": { "src": "mx_core", "clip": "Fighting Idle", "loop": true },
    "hit.head":   { "src": "mx_core", "clip": "Head Hit" },
    "heavy.hook": { "src": "mx_core", "clip": "Hook Punch", "keys": { "contact": 0.38, "recover": 0.55 } }
  },
  "sets": {
    "default": { "idle": "idle.fight", "hit_high": "hit.head", "attack_heavy": "heavy.hook" },
    "blade":   { "inherit": "default" },
    "rai":     { "inherit": "default", "move:voidCalamity": "..." }
  }
}
```

- `file` paths are relative to the library file. FBX and GLB/GLTF are both accepted. Mixamo names, with or without the `mixamorig:` prefix, are matched.
- **Set resolution:** fighter id, then fighting style (`look.arch`), then `default`. Within a set, the lookup order is:
  1. `move:<moveId>`
  2. `anim:<poseName>`
  3. the state
  4. the attack class: `attack_light`, `attack_light_kick`, `attack_heavy`, `attack_heavy_kick`, `attack_air`, `attack_special`, `attack_grab`, `attack_super`
  5. the broader state: `hit_*` → `hit`, `jump`/`fall` → `air`, `backdash` → `dash`, `crouch_guard` → `crouch`, `select_idle` → `idle`
  6. procedural
- **States:** idle, walk_forward, walk_back, dash, backdash, sidestep, jump_start, jump, fall, land, guard, crouch, crouch_guard, hit_high, hit_mid, hit_low, launched, thrown, down, getup, ko, charge, throw, attack, victory, intro, select_idle.
- **Attack sync:** `keys.contact` and `keys.recover` are in clip seconds (defaults are 42% and 62% of the clip). The clip is time-warped as follows:
  - startup frames → `0..contact`
  - active frames → `contact..recover`
  - recovery frames → `recover..end`

  Hitboxes, damage, sparks and SFX fire from sim events on the first active frame, so they always line up.
- **Root motion:** XZ travel is stripped (the sim owns position) unless `"root": "keep"`.
- `speed` scales loop playback.
- **Preload:** `prepareFight` loads every clip source the matchup's sets reference.
- **QA:** `engine3d/test.html?animlib=<url>` swaps in a test library.

## Stage props (`engine3d/props3d.js`)

`assets/props/index.json`:

```json
{
  "props": {
    "forest_tree_a": {
      "glb": "assets/props/forest_tree_a.glb", "broken": "assets/props/forest_tree_a_stump.glb",
      "kind": "tree", "material": "wood", "height": 6.5, "hp": 2, "break": "topple", "pieces": 12
    }
  },
  "stages": {
    "forest": [ { "prop": "forest_tree_a", "x": -6, "z": -11, "ry": 0.4, "s": 1 } ]
  }
}
```

**Prop fields**
- `kind` picks the collision proxy and the default break style:
  - Cylinder proxy: tree, pillar, lantern, statue, rock.
  - Box proxy: wall, building, crate, fence.
  - Topple: tree, pillar, lantern, statue, fence.
  - Shatter: rock, crate.
  - Crumble: wall, building.
- `material` sets debris colour, dust and sparks: wood, stone, metal, glass, earth or ice.

**Placement and loading**
- Keep props outside the ring (`ARENA_R` = 9 m). A console warning names any prop that overlaps.
- Chunks are cut from the prop's own triangles during idle time after the stage loads.
- Stage props preload with the fighters when `prepareFight` gets `stageId`.

**Behaviour**
- Props are visual only. The deterministic sim never sees them.
- **QA:** `engine3d/test.html?props=<url>` swaps in a test index.

## Audit

`python3 tools/rig_audit.py` writes `docs/rig_audit.csv` and `docs/rig_audit.json`. It checks bones, naming, fingers, hierarchy, facing, rest pose, symmetry, proportions, bind pose, weights, cross-limb binding, triangle counts, textures and file sizes.
