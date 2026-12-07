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
| `fx.js` | Particles, hit sparks, mana bursts, blood + floor splatter, shockwaves, impact lights, weapon trails, ki auras, blasts, beams |
| `stage3d.js` | Builds a 3D arena from each stage's background art (panorama, floor, props, lighting/fog sampled from the art) |
| `ai.js` | CPU brain (reaction-time blocking, combos, launch → chase → air juggles, throws, zoning, sidestepping, ki charge) |
| `online.js` | Online lobby + PeerJS networking |
| `lineup.html` | Dev tool: all fighters side by side for height/look checks (`engine3d/lineup.html?ids=rai,goro`) |
| `test.html` | Dev tool: launch a fight directly (`engine3d/test.html?p1=rai&p2=goro&ai=0,1`) |

### Heights (consistent, age-based)
12-year-olds ≈ 146–153 cm · 13–14 ≈ 158–168 · 15–16 ≈ 163–176 · adults 170–192 · giants (Goro, Dante, Mammon, Diastre) 196–210.
The old 2D table had the 12-year-olds taller than the 16-year-olds; fixed. Hitbox size and reach scale with height and build.

### Mechanics
- Strings: **J J J K**, **J K**, **J J K** (launcher)
- Launcher (back+K or J J K) → press **W** to **chase-teleport** and juggle in the air (J J K spike → ground bounce)
- Sweep (down+K, low), power strike (forward+K, armored on bruisers), throws (U or J+K, breakable)
- Ki: blast (L), rush combo (forward+L), invincible rising strike (back/down+L), charge (hold O)
- **Vanish**: Guard + L while being hit/blocking → teleport behind them (33 ki)
- **Ultimate** (I at full ki): cinematic camera, 10-hit beam. Sidestep can dodge it
- High/mid/low/overhead blocking, hold back to auto-guard, dash/backdash (double tap), sidestep (Q/E)
- Counter hits, combo damage scaling, juggle limits, wall splats on the arena barrier, hitstop, slow-mo KO
- Teams 1–3 per side: tag (F), next teammate drops in on KO
- Archetypes give different movesets/projectiles: striker, blade, assassin, brute, mystic

## Online versus
Battle Mode → **🌐 Online**. Create Room → send the 5-letter code (or "Copy invite link"). Each player picks 1–3 fighters (any combination). The host picks the stage and round time. Both press Ready, then the host starts.
Peer-to-peer over WebRTC using the free PeerJS signaling server. The host runs the match; the guest streams inputs.
Note: very strict networks (some school/corporate Wi-Fi, some mobile carriers) can block peer-to-peer connections. That needs a TURN relay server, which isn't included.

## Menus
- Battle Setup / Story Setup / Settings: no longer clipped at the top; they scroll inside the panel.
- Character Select: three columns that always fit the screen (the P2 panel was cut off). Previews are now live 3D fighters.
- Ready/VS: shows the lead fighters in 3D plus card portraits (the boxes were empty).
- Gallery → Characters: real card art instead of placeholder blobs; 3D model preview.
- Tournament: now opens Character Select first.
- Esc during a fight pauses instead of dumping you to the main menu.

## Performance
- Boot no longer downloads and pixel-scrubs ~400 full-size sprite PNGs. Sprites load lazily, only for the 2D engine.
- 3D quality auto-scales (pixel ratio, shadows, bloom) on slower machines.
