# Semuda Loose Locs (connected shoulders): how the v2 model file was made

Source: `semuda_loose_connected_arms_adult_cloth_v1.glb` (Astra, SHA-256 7d774400…2f382c). Result: `assets/models3d/semuda/semuda_loose_connected_arms_adult_cloth_v2.glb`.

```sh
python3 -I tools/semuda/semuda_rear_fix.py build <v1.glb> rear.glb debug      # rear surface rebuilt
python3 -I tools/semuda/glb_weld.py rear.glb <v2.glb>                         # exact-duplicate points merged
```

`semuda_rear_fix.py` needs `tools/mesh3d/fix_weights.py` (already in the repo) and the small model reader `sleeve_lib.py` beside it, plus numpy, scipy, Pillow, OpenCV. The scripts add `/home/claude/tools` to the import path: change that line to this folder when running elsewhere.

What changes in the file, and nothing else:
- body mesh: 468 triangles removed (55 loose pieces, hair-coloured leftovers on the back, scraps standing in the openings). Points, weights and both cloth shape keys are untouched.
- `Semuda_Rebuilt_Hidden_Posterior_Fabric`: the old piece was a blob inside the torso. It is replaced by a surface that closes the nape, the bare upper back and the seat, sits about 2 mm under the surrounding surface, and follows trunk joints only.
- body picture: 0.88% of texels (hair colour baked onto the rear torso) repainted from clean skin / garment colour beside them.
- every primitive: exact-duplicate points merged (183,806 to 98,365 points; rendering is pixel-identical).
- 18 unreferenced accessors (3.5 MB) dropped.
The 60 loc meshes, their joints and weights, the face, materials and node extras are as supplied.
