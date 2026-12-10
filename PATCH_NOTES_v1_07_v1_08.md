# v1.07 / v1.08 — Character Select, Results, localisation, Semuda, Calamity Basketball

Build label: shown bottom-right on the main menu and Settings (`BUILD v1.08`).

## v1.07 Character Select (Amber / Shun brief, 2026-12-10)
- The big P1 / P2 spaces are the live 3D lead on the real rig, idling, facing inward, on one shared scale (Goro still
  reads taller and broader than Semuda). No card art behind or in place of the model.
- Hover, keyboard arrows or a controller D-pad preview a fighter on the side being picked. That never changes a pick.
  Click / Enter locks it. Each side keeps its own cursor; one side browsing doesn't move the other.
- State tag over each lead: CHOOSING / PREVIEW / PREVIEWING SLOT 2 / LOCKED IN / NOT LOCKED IN.
- Team battles: slot 1 is the 3D lead; slots 2–3 sit under it as small cards once locked. Open slots are empty frames.
  1v1 shows no bench. Previewing a bench candidate uses the lead space with "PREVIEWING SLOT n"; leaving or confirming
  restores the lead.
- Continue with open slots jumps the cursor to the first open slot (Battle Mode). Story / Tournament / Training keep the
  one-click flow.
- Cursor start: a fresh setup = Rai (P1) / Nico (P2), nothing locked. Character Select from Results = the last match's
  original leads (slot 1, not whoever was tagged in at the end), bench kept as editable "NAME?" suggestions, nothing
  locked. A fighter that is no longer available is replaced and named in a note.
- Loading: the panel keeps the previous model's last frame, dimmed, under "LOADING <NAME>", so a name is never shown with
  the wrong model as if ready. A fighter with no 3D rig (Dante) is shown as flat art with a visible
  "2D ART · NO 3D MODEL YET" tag.
- Portrait phones get their own stacked layout (leads on top, roster below; the info card is hidden there).

## v1.07 Results
- Opens once the match is decided. Winner by name (1v1) or "PLAYER 1 TEAM WINS", round score.
- Rematch: identical setup (same resolved fighters, slots, sides, colours, original stage even if it broke), fresh state.
- Character Select: as above. Settings: language, volume, frame rate; Back returns to the same Results. Main Menu: exits
  cleanly and the next setup starts on Rai / Nico.
- Keyboard / controller navigation; a button held through the KO can't fire Rematch until it's released.

## v1.07 Localisation (English, Spanish, Japanese)
- All new Select / Results strings, plus win / round / KO / tag / stage-break announcements, are translated.
- The painted "CHARACTER SELECT" title, the hint bar, the info card labels and the Select buttons now translate.
- Aaron's taglines are English originals: in Spanish / Japanese they carry an "EN" marker until translated.
- The language persists between sessions; changing it from Results does not clear the result or the picks.

## v1.07 Other
- Semuda: her locs are rebound to head and spine (`tools/mesh3d/rebind_hair.py`), so they no longer stretch into flat
  sheets when she crouches or raises her arms. Remaining slivers are in the mesh itself; a proper fix is a re-rig with
  the hair as its own mesh (Blender), or a regenerated model.
- HUD: names no longer clipped at the top; P2's Kani digits and the HP numbers are upright.
- Nico's blades are lit steel with a blue tint instead of pure-light bars.

## v1.08 Calamity Basketball (playable preview)
- Sports → Basketball → pick two rigged fighters → half court, you vs CPU, first to 7 → Results → Rematch or Sports Menu.
- Movement with acceleration (feet plant on stops), dribble that follows the rig's real hand to the floor and back,
  crossover, drive, layup, jumper with a timed release meter (forgiving green window, PERFECT / GOOD / EARLY / LATE),
  contest and block, steals, live rebounds, take-it-back after a change of possession, out-of-bounds reset, check ball.
- The ball is physics (rim, glass, net, floor). Release timing and the contest change the launch; nothing is a canned make.
- Size matters both ways: taller = higher release and reach, slower feet and first step.
- Keyboard first (WASD, Shift, J, K, Esc); controller: left stick, A shoot, X crossover / steal, RB drive, Start pause.
- Tennis is still a placeholder; Soccer not started.
