# tools/hair

For characters whose hair, head and body are one sealed mesh (most of the roster).

- `hair_chain_audit.py <model.glb> [...]`
  Reads the hair joints as chains and reports how cleanly the mesh follows them: hair triangles whose corners follow two
  different chains, and hair triangles joined to head/body points. Per-loc models (Semuda, Nico, Mani, Rikku) are at about 0%
  and under 10%. Python 3 + numpy.

- `hair_curtain_fix.py <in.glb> <out.glb> <debug_prefix> [R=0.030] [wide=0.10] [band=0.016] [skip=Fringe] [cut=0]`
  Weight repair for long hair that hangs from chains (pilot: Mahje, v1.28.27). The braids AND the surface between them are
  handed to the chains; where braid ends are welded onto the back, the hair eases into the back's weights over a long band
  (`wide`), so the pull spreads along the braid instead of ripping at the weld. Only JOINTS_0 / WEIGHTS_0 are rewritten, in
  place: no point moves, the file keeps its size. Needs numpy, OpenCV, Pillow.
  `cut=1` instead cuts the welds and folds the bridging triangles into caps on the torso. Tried on Mahje and rejected: the cap
  shows as a grey star on her back when the hair swings away.

Mahje's file in v1.28.27 was made with `wide=0.16 band=0.03`.
Hair triangles stretched past 3x / 5x of their modelled size, same hair spring, same inputs, before -> after:
idle 320/114 -> 140/9, guard 623/227 -> 154/32, roundhouse 895/322 -> 267/26, landing 190/36 -> 44/1, walk 278/75 -> 108/8.
With `wide=0.10 band=0.016` the hair is a little freer and tears more (guard 257/51, roundhouse 420/67).
Better, not clean: the hair is still one shell with her back, and the lower part of the long braids now leans on the back.
Free-swinging hair needs the hair as its own piece (docs/LOC_SPEC.md).
