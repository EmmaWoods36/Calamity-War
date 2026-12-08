# 2.5D fighter sets

`build.py` turns the character art in `assets/sprites/<id>/<id>_<pose>.png` into the sets the 3D engine draws in fights
(`assets/fighters/<id>/<pose>.webp` + `assets/fighters/manifest.json`).

- Every pose is put on one scale per character (body area, ignoring glowing effect pixels), so swapping poses doesn't
  make the character grow or shrink. Standing poses are kept within ±12% of idle height.
- Flat gray backgrounds (Akila, Dante, Goro, Shinichi, Yuta sets) are removed with a flood fill plus anime matting.
- Small stray bits away from the figure (baked "KO" labels, specks) are dropped.
- Facing is auto-detected from the attack poses; override in `FACING` if one is wrong.
- Danpen is skipped (locked).

Run from the repo root after adding or replacing art: `python3 tools/fighters25d/build.py [id,id]`

In the engine (`engine3d/sprites25d.js`): characters with a set are drawn as camera-facing cards at canon height;
everyone else uses the procedural model. Open a fight with `?rig=1` to see the procedural models instead. The browser
console lists which source each fighter loaded, and `CW3D.assetReport()` returns the same list.

## Pilot sets from the 3D-style reference sheets (v0.84: Rai, Nico)

`sheet.py` slices a character's combat-pose sheet (`docs/reference_pack_2026-12-07/<id>/combat_poses.png`) instead of the
older per-pose sprites. A sheet draws every pose at one scale on a shared ground line, so the sheet's own scale is kept:
the standing pose is matched to canon height and every other pose keeps its real size. It also writes:

- `<pose>.m.webp` outfit masks (R = top garment, G = bottom) for the PvP palettes from `palettes.png`
  (skin, hair, eyes, jewellery, weapons, headband never change colour)
- `<pose>.f.webp` pre-mirrored poses for sets with a symbol that must keep reading correctly (Rai's 闇 headband)

Poses a sheet doesn't have borrow the closest one (`borrow` in the config). Rai's sheet has no hit-reaction or guard
art yet, so those use his stance with recoil; asking Higgsfield for those two poses would finish his set.
