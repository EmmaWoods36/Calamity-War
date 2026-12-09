# Calamity War: Environment Fidelity and Destruction (v0.94 pilot)

Status: Southern Ridge Gate and the forest are the playable pilots. Every other stage keeps its v0.92 arena and
gains nothing it didn't ask for. The architecture below is what the rest of the roster will plug into.

## 1. What the pilot adds

| Layer | Southern Ridge Gate | Forest |
|---|---|---|
| Terrain | Elevation around the ring: a cliff side, rolling ground, distant ridges; the path corridor stays flat | Rolling ground and root mounds; forested hills in the distance; the road stays flat |
| Combat surface | Painted ground + pebbles/cracks, with generated normal and roughness maps | Painted ground + leaf litter, moss, twigs, roots, with normal and roughness maps |
| Structures | Flagstone path, stone arch gate, stone lanterns (two lit) | Dirt road running away behind the fighters |
| Vegetation | Pines with layered needle tiers, bushes, mountain grass | Tall straight trees, foliage cards, ferns, bushes, grass, fallen logs, stumps |
| Rocks | Sculpted cliff formations and boulders with normal maps | Boulders and stones |
| Atmosphere | Fog toned to the card's night sky and pushed back; horizon haze melts terrain into the painted backdrop; thinner ground mist | Same |
| Lighting | Warm key matching the card's lit path, cool moon rim, lantern point lights | Warm key on the road, cool rim |
| Dynamics | Wind sways trees, needles, grass and bushes; grass and undergrowth part around the fighters | Same |
| Readability | Anything between the camera and the fighters dissolves (dithered) | Same |
| Destruction | Trees, rocks and lanterns break; ground cracks, craters, scorch | Trees, rocks, logs break; ground cracks, craters, scorch |

The terrain uses the same ground texture and UVs as the combat floor, so there is no seam where the ring ends, and
the far terrain fades through fog and a horizon haze into the painted backdrop.

Files: `engine3d/stagekit.js` (kits), `engine3d/destruction.js` (damage), `engine3d/stage3d.js` (combat surface, path,
gate, lanterns), `engine3d/stagedetail.js` (scatter, motes, mist).

## 2. Stage kit structure

A kit is registered per stage id in `KITS` (stagekit.js) and built after the stage's painting loads. It owns:

- terrain (height function + mesh)
- walkable route (path/road curve kept flat and clear)
- structures
- foreground props
- midground scenery
- distant scenery
- atmosphere (fog, haze)
- lighting (biome light profile in stage3d.js)
- destructibles (registered with damage states)

Collision stays the sim's ring for now (see section 5). Environmental sound is listed in the asset manifest and will
be wired when the audio loops exist.

Adding a stage = write its height function, scatter rules and asset list; the shared pieces (terrain mesh, instancing,
wind/parting shader, dissolve, destruction hooks, quality scaling) come for free.

## 3. Destruction

States: **intact → light → heavy → devastated**. Damage points come from combat events:

| Event | Effect |
|---|---|
| Heavy hit on a grounded fighter | Crack |
| Slam or spike | Crater (with real rubble on the rim) |
| Ground bounce | Crater |
| Heavy landing | Crack |
| Knocked into the arena edge | Breaks the tree, rock, log or lantern behind them, plus a crack |
| KANI push wave | Scorch, and breaks small props nearby |
| Final KO | Crater |

- **Damage states:** heavy darkens and churns the ground and adds cracks. Devastated adds fissures, craters and burn
  marks, and breaks every prop nearby.
- **What breaks look like:** trees fall from the stump and stay down, rocks shatter into chunks that stay, and
  lanterns topple and go dark.
- **Who can devastate:** only abilities on the `CALAMITY_APPROVED` list, which starts empty. Aaron decides which canon
  powers are that strong.
- **Persistence:** all damage lasts for the whole match, across rounds. A new match, or a stage break into a new area,
  starts clean.
- **Determinism:** destruction is driven by sim events and doesn't feed back into the sim, so online play stays
  deterministic.

Next steps (architecture already in place):

- Swap procedural cracks and craters for the decal atlas and crater meshes in the manifest.
- Pre-fractured meshes from Codex replace the procedural chunks one for one (the `_frag_##` naming).
- Alternate terrain meshes per state.
- Collision changes once the sim supports per-stage obstacles.

## 4. Quality and performance

Settings → **Graphics quality**: Low / Medium / High. It scales:

- vegetation, rock and tree counts;
- terrain resolution;
- tree and foliage shadow casting;
- the debris budget and the damage-layer resolution.

The existing auto-scaler still lowers pixel ratio if the frame rate drops.

Techniques in use:

- instanced geometry (one draw call per plant, rock or tree type);
- a tree LOD (distant trunks use a light mesh with no shadows);
- generated texture atlases;
- selective shadows (near trunks and rocks only);
- pooled, capped debris;
- static lighting with a few point lights.

Measured (this build, renderer counters, 1280×720):

| Stage | Quality | Draw calls | Triangles | Kit instances |
|---|---|---|---|---|
| Forest | Low | 54 | 91k | 4.9k |
| Forest | High | 62 | 262k (425k before the tree LOD) | 11.2k |
| Southern Ridge | Low | 75 | 82k | 1.5k |
| Southern Ridge | High | 81 | 189k | 3.9k |
| Dojo (no kit) | High | 28 | <1k | 0 |

These budgets are well within a mid-range desktop GPU at 60 FPS (a few hundred draw calls and a few million triangles
is typical). The sandbox here renders in software, so real frame rates must be measured on the target PC: open a fight
with `?fps=1` (e.g. `engine3d/test.html?p1=rai&p2=nico&sid=forest&stage=bg_forest.jpg&fps=1`) for a live FPS, draw-call
and triangle readout.

## 5. Can the current architecture carry a Steam release?

**Current stack.** Three.js r170 on WebGL2, plain JavaScript, a fixed-step deterministic sim, 2.5D character art
today with rigged GLB support ready, and procedural stage kits.

**What works in its favour:**

- **Shipping on Steam is proven.** A Chromium wrapper (Electron, NW.js or Tauri) is a well-trodden path for HTML5 games
  (CrossCode is the best-known example), and steamworks.js covers achievements and lobbies.
- **The art direction suits it.** Stylised, painted visuals with instanced vegetation and baked/static lighting run
  comfortably in WebGL.
- **Online is cheap.** The deterministic sim makes rollback/lockstep online straightforward and engine-independent.
- **Fast iteration.** The browser build doubles as the playtest build.

**Limitations, documented before proposing any migration:**

1. **Lighting.** There's no built-in global illumination or lightmap baking. Fix: bake in Blender and ship lightmaps
   with the GLBs, or accept the stylised look. There is one shadowed directional light, and point-light shadows are
   costly.
2. **Destruction physics.** There's no physics engine today: debris is simple ballistic motion. Real rigid-body
   destruction would need Rapier (WASM) in a worker, which is doable but adds work.
3. **Performance ceiling.** JavaScript is single-threaded, with garbage-collection pauses and shader compile hitches
   (these need a warm-up pass on load). The frame budget is fine for 2 fighters plus a stage kit; 6 rigged fighters
   with heavy post-processing at 1440p or 4K needs profiling on target hardware.
4. **Content tooling.** There's no level editor: kits are code plus imported meshes. Fine at this roster size, slower
   at 16+ stages.
5. **Platforms.** PC and Steam Deck only, realistically. Console ports would mean a different engine.
6. **WebGPU.** Three.js's WebGPU renderer is maturing; moving to it later is incremental, not a rewrite.

**Recommendation.** Stay on the current stack through the pilot and the first wave of Tripo/Codex meshes. Measure on
the target PC with `?fps=1`. Revisit only if one of these happens:

- the target PC can't hold 60 FPS at 1080p with a full stage kit and rigged fighters;
- console releases become a goal;
- the destruction spec needs real rigid-body physics at scale.

If a migration is ever justified, Godot 4 is the closest fit: GLB-native, open-source, a good 2.5D and 3D mix. Unity
URP is the safe commercial option, and Unreal is for maximum fidelity at the highest cost. A migration keeps the sim,
kits and asset pipeline but rewrites rendering, UI and menus.

## 6. Asset requests for ChatGPT and Codex

See `docs/environment_asset_requests.csv`, one row per asset. Columns:

- stage
- asset
- type
- intended use
- reference art
- world scale
- texture maps
- collision
- destruction variants
- format
- priority

Conventions for delivered meshes:

- **Units and orientation:** metres, Y-up, origin at the base centre.
- **Format:** GLB (glTF 2.0).
- **Textures:** 2K PBR (albedo, normal, roughness, AO; height where noted), no lighting baked into albedo.
- **Destruction variants:** separate nodes named `<asset>_state_intact`, `_damaged`, `_broken`; pre-fractured pieces
  named `<asset>_frag_01..NN`.
- **Wind:** foliage carries vertex-colour wind weights.
- **LODs:** LOD0, LOD1 and LOD2 for trees.

P1 assets are what's needed to take the two pilots from procedural to production quality. P2 deepens damage and
scenery. P3 covers ambience and secondary areas.
