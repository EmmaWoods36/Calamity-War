# tools/locs

- `check_loc_model.py <model.glb> [--tag out.glb] [--height 1.57]`
  Checks a character file against docs/LOC_SPEC.md: the same checks the game makes before switching free locs on, plus advice
  (triangles per loc, shared points, spacing). `--tag` writes a copy with the two tags added. Python 3 + numpy.

- `loc_solver_test.mjs <path to engine3d/semudaDanglingLocs.js>`
  The solver on made-up skeletons, no browser: switches on for any fighter name from the tags alone, 1 to 80 locs, 2 to 9 joints a
  loc, different heights; swings, comes back to the modelled pose and stops; Physics Off holds rest; broken models are refused with
  the reason. Needs Node and a `node_modules/three` beside the script that points at vendor/three/three.module.js:

      mkdir -p node_modules/three && cp ../../vendor/three/three.module.js node_modules/three/ && \
      echo '{"name":"three","type":"module","exports":{".":"./three.module.js"}}' > node_modules/three/package.json
      node loc_solver_test.mjs ../../engine3d/semudaDanglingLocs.js

- `loc_solver_vs_older_controller.mjs <path to engine3d>`
  The solver and the older full-loc controller (fullLocMotion.js) on the same made-up skeletons, with and without per-loc tunes:
  prints the largest difference in any rotation value (0 = the same motion). Same `node_modules/three` set-up as above.
