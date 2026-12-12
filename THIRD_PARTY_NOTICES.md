# Third-party notices - Calamity War

Shipped means wired into the playable build. Downloaded-but-unused material is listed separately and is not credited
in-game until it ships. Raw source packs are kept private and are never published as standalone downloads; only the
converted clips the game loads are in this repository. Clip-by-clip detail (original file, cut, converted file, action,
status): `assets/anim/MOCAP_MANIFEST.json`.

## Animation and motion capture

### Adobe Mixamo - https://www.mixamo.com
Character animations (assets/anim/clips/mixamo/), used under the Mixamo terms. **Shipped.**

### Anderson Rohr - Free Mocap Pack 09: Basketball - https://andersonrohr.gumroad.com/l/mocap_pack9
License (product page): free for personal and commercial projects including games; attribution not required (credited
anyway); the pack may not be redistributed, resold or repackaged as a standalone product.
Shipped (Rokoko_Default skeleton, converted to assets/anim/clips/basketball_mocap/):
16_Layup (ar_layup), 18_Mid_Range_Jump_Shot (ar_jumpshot), 22_Three_Point_Shot (ar_three), 19_Slam_Dunk_01 (ar_dunk1),
20_Slam_Dunk_02 (ar_dunk2), 14_Shot_Block_01 (ar_block1), 15_Shot_Block_02 (ar_block2), 12_Defensive_Stance
(ar_def_stance), 01_Stationary_Dribble (ar_dribble_stand).
Not used: 02-07 Dribble_01-06, 08-09 Chest_Pass, 10 Behind_The_Back_Pass, 11 Inbound_Pass_01, 13 Defense_And_Block,
17 Mid_Range_Shot, 21 Free_Throw, 23 Game_Winning_Shot.

### Anderson Rohr - Free Mocap Pack 04: Crowd Reactions - https://andersonrohr.gumroad.com/l/mocap_pack4
Same terms as Pack 09. Status: being integrated into the Calamity Sports audience (see the manifest).

### CMU Graphics Lab Motion Capture Database - http://mocap.cs.cmu.edu
"The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF
EIA-0196217." Free for any use including commercial; the data itself may not be resold. BVH conversion by Bruce Hahne
(cgspeed.com), obtained via https://github.com/sfd158/cmu-mocap.
Shipped: 124_05 (bb_jumpshot), 124_06 (bb_layup), 06_15 (bb_dribble_shot), 06_02 (bb_dribble_walk).
Converted, not used: 124_03 (bb_setshot), 124_04 (bb_freethrow), 06_14 (bb_crossover), 06_13 (bb_dribble_low).

### Tennis-MoCap - https://github.com/jdpulgarin/Tennis-MoCap
"A tennis action dataset: competitive performance of Caldas-Colombia tennis players" - J.D. Pulgarin-Giraldo,
A.M. Alvarez-Meza, L.G. Melo-Betancourt, S. Ramos-Bermudez, G. Castellanos-Dominguez.
License: CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/). Attribution required.
Changes: single strokes cut from the 30-second takes, bones renamed, resampled to 30 fps, turned to face the shot,
converted to GLB. The adapted clips (assets/anim/clips/tennis_mocap/) are released under CC BY-SA 3.0.
Shipped: jgacosta Servicio / Remate / Derecha / VDerecha / Reves / VReves; lvargas Servicio_21seg / Remate /
Derecha_7seg / VDerecha / Reves.

### Rokoko - 12 free sports animations - https://www.rokoko.com/resources/rokoko-mocap-12-free-sports-animations
Received (Mixamo skeleton versions). Not used yet.

## Software
- three.js - MIT License, Copyright © 2010-2024 three.js authors (vendor/three/).
- PeerJS - MIT License (vendor/peerjs.min.js).

## Fonts
- Cinzel by Natanael Gama - SIL Open Font License 1.1.
- Knewave by Tyler Finck - SIL Open Font License 1.1.

## Production tools
- 3D character models generated with Tripo AI.
- ChatGPT (OpenAI): art and production assistance. Claude (Anthropic): engineering and integration assistance.
