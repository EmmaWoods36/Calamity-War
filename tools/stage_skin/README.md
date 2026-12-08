# Stage select skin

`assets/ui/stage_select_skin.webp` is generated from Amber's "Select Battle Stage" mockup (`mockup.jpg`):
the picture areas of the 11 frames are cut out (live stage art shows through), the baked hover glow on one
side frame is neutralized, the baked pips are removed, and the background is made partly see-through so the
live 3D arena behind it shows.

Rebuild (from this folder): `python3 build_skin.py 0.30` (the number is how opaque the background is).
`slots.py` holds the frame polygons; `SS_SLOTS` in game.js must match it.
