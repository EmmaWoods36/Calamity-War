# Real 3D fighters from four-view turnarounds (v0.86)

The Higgsfield turnarounds (front, right side, back, left side on one ground line, `docs/reference_pack_2026-12-07/<id>/turnaround.png`)
are rebuilt into skinned 3D meshes the engine animates with its own poses.

    python3 tools/mesh3d/views.py <id>            # split + matte the four views (rembg isnet-anime)
    python3 tools/mesh3d/build.py <id> <height_m> # volume -> surface -> paint weights -> joints -> skin weights
    # then enable it in assets/models3d/index.json

- Body volume: each row of the front silhouette is split into body / arm / leg runs, each becomes a rounded cross-section
  with its depth from the side silhouette, then the side profile cuts it (nose, chest, back of head, hair keep their shape).
- Paint: each vertex blends the four drawings by which way it faces; a view that can't see the vertex is switched off.
- Rig: joints (hips, knees, ankles, neck, shoulders, wrists) are measured from the mesh; `engine3d/mesh3d.js` moves the
  engine's rig pivots onto them and skins the mesh to it, so every move, reaction, dodge and special animates the body.
- Height: canon height from the height chart, with a small allowance for hair.
- Loose thin parts (headband tails, single strands) can't be rebuilt from silhouettes and are left out.
- Weapons: the turnarounds have none, so the engine's own weapon models stay attached to the hands.
