# Free-moving locs: what a character file needs

Version 1, 15 December 2026. For whoever builds or rebuilds a character's head and hair.

This covers locs, braids, twists and long strands: hair that should hang and swing piece by piece, the way Semuda's Loose Locs do.
The game switches the motion on from the file itself. Nothing in the code names the character.

## The build in four lines

1. One mesh piece per loc.
2. One chain of joints per loc, root to tip, under the head joint.
3. Each loc piece is moved only by its own chain and the head.
4. Two custom properties on the first joint of every loc.

## Must

The game refuses the file if any of these fail, and prints the reason in the browser console (`free locs are OFF for <name>: ...`).

| | Rule | Semuda's file |
|---|---|---|
| Joint names | `SM_Hair_TrueLoc_NN_KK`. NN is the loc number. KK counts along the loc, 01 at the scalp. | `01_01` to `60_06` |
| How many locs | 1 to 80 | 60 |
| Joints per loc | 2 to 9, numbered in order, each the child of the one before, none sitting exactly on its parent | 4 on short locs, 6 on long |
| Where it hangs | The first joint is a child of the head joint, never of another loc | head |
| Weights | Every loc's chain moves some part of a mesh | one piece per loc |
| Tags | On the first joint of every loc: `cwLocRig` = `free_locs_v1` (text) and `cwLocChains` = the number of locs (whole number). The same on all of them. | her older tag names still work |

## Should

| | Advice | Why |
|---|---|---|
| Pieces | One mesh piece per loc, weighted to that loc's chain plus the head at the scalp end | Locs that share a piece cannot separate |
| Triangles | About 150 to 400 a loc | Semuda's are 540 to 1,530 and make up three quarters of her file. This range is my advice; I have not tested her at it |
| Points | Merge by distance before export, so triangles share points | Her file arrived with 3 points per triangle; shared it is about 1.5 |
| Spacing | Roots at least about 9 mm apart on a 1.57 m character | Closer than that, locs can come to rest crossed (seen in a synthetic test, not on a real model) |
| Under the hair | Closed scalp, nape and upper back | Swinging locs show whatever is under them |
| Influences | At most 4 joints move any one point | The game uses 4 |

## Optional custom properties

| Property | Where | What it does |
|---|---|---|
| `cwLocFront` = true | First joint of a face-framing loc | That loc moves less, so it stays off the face |
| `cwLocTail` = [x, y, z] | Last joint of a loc | Where the tip is, in that joint's own space. A child joint named `SM_LocTip_NN` does the same. With neither, the game continues the last link at 0.8 of its length |
| `cwLocBodyScale` = 0.6 to 1.6 | First joint of loc 01 | Widens or narrows the unseen body the locs collide with. 1 is Semuda's build scaled to the character's height |
| `cwLocProfile` = {"gain": 0.9 to 1.18, "arc": 0.72 to 1} | First joint of a loc | Per-loc tune. Higher gain is a looser, wider swing. Lower arc limits how far each link may bend. Shanti's sports model uses it |

## In Blender

Add the properties under Bone, Custom Properties. Export glTF with Include, Custom Properties ticked. They arrive in the file as `extras` on the joint.

## Check before sending

```
python3 tools/locs/check_loc_model.py model.glb
python3 tools/locs/check_loc_model.py model.glb --tag tagged.glb
```

The first line runs the same checks the game makes, plus the advice above. The second also writes a copy with the two tags added and nothing else changed. Needs Python 3 and numpy.

## What the game does with a passing file

- Runs `engine3d/semudaDanglingLocs.js` on the locs: each one keeps its own momentum, hangs under gravity, collides with the torso, neck, head and arms, and comes back to the modelled pose a few seconds after the head stops.
- Scales everything to the character's height.
- Physics Off holds the modelled pose.
- Hair only. Chest and cloth motion is a separate driver, limited to confirmed adult characters, and is not switched on by anything in this document.

## Where each character stands

| Character | File | Locs | Joints per loc | Status in v1.28.26 |
|---|---|---|---|---|
| Semuda (Loose Locs) | `semuda_loose_connected_arms_adult_cloth_v2.glb` | 60 | 4 or 6 | On, tagged in the file |
| Nico | `nico_locs.glb`, sports `nico_sports_locs.glb` | 50, 39 | 3 (two with 4) | On. Short locs: 3 to 7% of his height |
| Mani | `mani_locs.glb` | 31 | 3 or 4 | On |
| Rikku | `rikku_locs.glb` | 12 | 4 | On |
| Shanti (sports) | `shanti_sports_locs.glb` | 9 | 4 | On, with her per-loc tune |

Nico, Mani, Rikku and Shanti were built this way before the tag existed and have been running an older copy of the same solver.
The game tags them at load (`FREE_LOC_IDS` in `engine3d/secondary.js`), so all five now share one solver. Their motion is unchanged.

Semuda swings the way she does because her locs are long (13 to 59% of her height) with 4 to 6 joints each. The physics is the same for everyone.
Short locs with 3 joints, like Nico's, can only wobble. More length or more joints is a model change.
