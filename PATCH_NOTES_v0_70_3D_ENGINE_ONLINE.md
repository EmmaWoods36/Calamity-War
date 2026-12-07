# Calamity War v0.70 — 3D Fight Engine, Online Versus, Menu Fixes

## How to play this build
- **GitHub Pages / any web server:** open the site normally. The 3D engine loads automatically.
- **Double-clicking `index.html` from a folder:** browsers block ES modules on `file://`, so the game falls back to the classic 2D engine. To test 3D locally, run a tiny server in the folder (`python -m http.server`) and open `http://localhost:8000`.
- Settings → **3D fight engine** toggles 3D/2D. Settings → **Blood effects** toggles blood.

## 3D fight engine (`engine3d/`)
| File | What it does |
|---|---|
| `fight3d.js` | Renderer (cel shading, bloom, ACES tone mapping, shadows), dynamic + cinematic camera, HUD, input (keyboard + gamepads), audio, pause/move list, adaptive quality |
| `sim.js` | Combat simulation (60 Hz fixed step). Renderer-agnostic so the online host can run it |
| `characters3d.js` | 3D look data for every fighter (from the select cards) + procedural rigged model builder |
| `poses.js` | Animation pose library and keyframed move animations |
| `fx.js` | Particles, hit sparks, KANI bursts, blood + floor splatter, shockwaves, impact lights, weapon trails, ki auras, blasts, beams |
| `stage3d.js` | Builds a 3D arena from each stage's background art (panorama, floor, props, lighting/fog sampled from the art) |
| `ai.js` | CPU brain (reaction-time blocking, combos, launch → chase → air juggles, throws, zoning, sidestepping, ki charge) |
| `online.js` | Online lobby + PeerJS networking |
| `lineup.html` | Dev tool: all fighters side by side for height/look checks (`engine3d/lineup.html?ids=rai,goro`) |
| `test.html` | Dev tool: launch a fight directly (`engine3d/test.html?p1=rai&p2=goro&ai=0,1`) |

### Heights and ages
Heights come from the recovered June 2026 character chart where available, e.g. Daisuke 4'8", Akila 4'11", Pierre 5'10" (age 13), Goro 5'7" (heavy build), Akira and Machai 5'11", Mahje 4'10" (age 18), Mammon 6'7", Dante Aries 7'2".
Body proportions follow **age**, not height, so short adults like Mahje and Baburu don't look like children.
Rai, Nico, Mani, Shanti, Diego, Adrian, Malachai, Michelle, Nikki, Nox, Seccla, Roger, Tenganisha, Semuda and the Danpen pair are flagged `unverified` in `engine3d/characters3d.js` until the creator confirms them.
Hitbox size and reach scale with height and build.

### Mechanics
- Strings: **J J J K**, **J K**, **J J K** (launcher)
- Launcher (back+K or J J K) → press **W** to **chase-teleport** and juggle in the air (J J K spike → ground bounce)
- Sweep (down+K, low), power strike (forward+K, armored on bruisers), throws (U or J+K, breakable)
- KANI: blast (L), rush combo (forward+L), invincible rising strike (back/down+L), charge (hold O). Meter starts at 10 (Akila: 140 max, starts at 70)
- **Vanish**: Guard + L while being hit/blocking → teleport behind them (33 KANI)
- **Ultimate** (I at full KANI): cinematic camera, 10-hit beam. Sidestep can dodge it
- Original keys kept: A/D move, W jump, **S guard** (crouch guard), J/K/L attacks, **Q/E team switch** (P2: 0). Holding back also guards. New: dash/backdash (double tap), sidestep (Z/X), throw (U), ultimate (I), charge (O)
- Counter hits, combo damage scaling, juggle limits, wall splats on the arena barrier, hitstop, slow-mo KO
- Teams 1–3 per side: Q/E team switch, next teammate drops in on KO
- Archetypes give different movesets/projectiles: striker, blade, assassin, brute, mystic

## Online versus
Battle Mode → **🌐 Online**. Create Room → send the 5-letter code (or "Copy invite link"). Each player picks 1–3 fighters (any combination). The host picks the stage and round time. Both press Ready, then the host starts.
Peer-to-peer over WebRTC using the free PeerJS signaling server. The host runs the match; the guest streams inputs.
Note: very strict networks (some school/corporate Wi-Fi, some mobile carriers) can block peer-to-peer connections. That needs a TURN relay server, which isn't included.

## HUD
- KANI meter (purple), multi-layer health bars (1–5 layers from Settings, blue → green → yellow → orange/red), and Player 2 stays labelled "Player 2" when the CPU controls it.
- Rai's headband shows 闇 as a 3D decal, so it can never appear mirrored.

## Menus
- Battle Setup / Story Setup / Settings: no longer clipped at the top; they scroll inside the panel.
- Character Select: three columns that always fit the screen (the P2 panel was cut off), fully transparent centre panel. Previews are now live 3D fighters.
- Ready/VS: shows the lead fighters in 3D plus card portraits (the boxes were empty).
- Gallery → Characters: real card art instead of placeholder blobs; 3D model preview.
- Tournament: now opens Character Select first.
- Esc during a fight pauses instead of dumping you to the main menu.

## Performance
- Boot no longer downloads and pixel-scrubs ~400 full-size sprite PNGs. Sprites load lazily, only for the 2D engine.
- 3D quality auto-scales (pixel ratio, shadows, bloom) on slower machines.
