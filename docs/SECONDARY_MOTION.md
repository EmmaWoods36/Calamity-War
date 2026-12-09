# Calamity War: Secondary Motion and Character Physics

This is the handoff between the model pipeline (Tripo, then Codex in Blender) and the game engine (Claude).

| Codex / Blender (model side) | Game engine (`engine3d/secondary.js`, `engine3d/motion3d.js`) |
|---|---|
| Generate the mesh and the skeletal rig | Retarget the rig to the fighting engine (`mesh3d.js`) |
| Add the secondary-motion bones below, with skin weights | Find those bones by name and simulate them every frame |
| Separate hair and loose clothing so they can move | Spring physics: stiffness, damping, gravity, swing limits |
| Export rigged GLB (+ animation clips if made) | Body collision, so hair and cloth don't pass through the body |
| | Reactions to running, jumping, landing, attacks and hits |
| | Settings menu intensity (Off / Subtle / Normal / Full) |

Rule for everyone: **preserve each character's canonical anatomy, proportions and costume.** The bones only let what
the design already has move. Don't add hair, cloth or accessories the canon design doesn't have, and don't change body
shape.

---

## 1. Delivering a model

Put the GLB in `assets/models3d/<id>/<id>.glb` and add it to `assets/models3d/index.json`:

```json
"rai": { "enabled": true, "glb": "rai/rai.glb", "yaw": 0 }
```

* `yaw`: rotation in radians if the model doesn't face +Z (forward).
* `height`: only if the model must not be scaled to the canon height chart (normally leave it out).
* `clips`: optional explicit animation mapping (section 5).

To test without committing: open the game with `?glb=rai:path/to/file.glb`.
To check the physics on its own: `engine3d/physics-test.html?id=rai&src=../assets/models3d/rai/rai.glb`
(it runs idle, run, stop, jump, land and hit, and shows every simulated bone).

The browser console prints what was found, e.g.
`[CW3D] physics rai: hair 18, cloth 0, accessories 0, chest: off (age gate) | clips: idle, walk_forward`.

## 2. Body bones (any standard humanoid rig)

Mixamo, Tripo, Meshy, Rodin, Blender Rigify-export and VRM names are recognised automatically: hips, spine, chest,
neck, head, shoulder/upper arm, forearm, hand, thigh, shin, foot (left and right). No renaming needed.

## 3. Secondary-motion bone naming contract

Add these as **children of the body bone they hang from**, as chains (each bone parented to the previous one). Bones
should point along the strand (Blender default: the bone's Y axis runs from head to tail). Give each chain an end bone
or at least two bones so the engine knows the strand's direction.

| Prefix | Use | Parent |
|---|---|---|
| `SM_Hair_<name>_01..NN` | locs, braids, ponytails, long strands, curl clumps | head |
| `SM_Band_<name>_01..NN` | headband / bandana tails (only if the canon design has them) | head |
| `SM_Cloth_<name>_01..NN` | coat tails, capes, skirts, sashes, scarves, sleeves, hems, loose trouser legs | hips, chest or upper arm |
| `SM_Acc_<name>_01..NN` | earrings, necklaces, chains, charms, tassels | head, neck or chest |
| `SM_Chest_L`, `SM_Chest_R` | **only** for confirmed adult women (section 6) | chest |

Examples: `SM_Hair_Loc3_01`, `SM_Hair_Loc3_02`, `SM_Cloth_CoatBackL_01..04`, `SM_Cloth_Skirt5_01..02`,
`SM_Acc_EarringL_01`.

VRM spring-bone names (`J_Sec_Hair...`, `J_Sec_..._Skirt...`) and common Blender names (`hair_01`, `ponytail`,
`skirt`, `cape`, `earring`) also work, but `SM_` names are the contract and are the most reliable.

### Skin weights

* Hair: each strand's vertices weighted along its own chain, blending 30-50% into the previous bone at each joint,
  root weighted partly to the head so the scalp never moves.
* Cloth panels: weight smoothly down the chain; the top row stays mostly on the body bone (hips/chest) so seams don't
  tear. Neighbouring skirt or coat panels should share a little weight at their edges.
* Accessories: rigid. 100% on their one bone.
* Chest (adults only): a soft falloff from the bone centre, 0% at the ribcage edges and the collar so the silhouette
  never deforms. The engine caps this motion to a few degrees.
* Keep at most 4 influences per vertex (glTF limit).

### Attachment points (optional)

`SM_Socket_WeaponR`, `SM_Socket_WeaponL` (hand), `SM_Socket_Back` (sheathed weapon), `SM_Socket_Aura` (chest
centre, for KANI / kekku aura effects). Empty bones with no skin weights. If missing, the engine uses the hands
and chest.

## 4. How the engine simulates it

Every `SM_` bone is a damped spring that tries to return to its rest pose under its (animated) parent:

* **stiffness**: how quickly it returns to rest (higher = stiffer: spiky hair 0.8+, long locs 0.35, capes 0.3)
* **damping**: velocity kept per frame (lower = more air drag, settles faster)
* **gravity**: how much it sags
* **maxAngle**: swing limit in degrees from rest
* **radius**: collision thickness of the strand

Collision: capsules on head, neck, chest, spine, hips, thighs, shins, upper arms and forearms keep strands outside
the body. Capsule sizes scale with the character's canon height; per-character overrides go in
`physics.json -> characters.<id>.colliders` (e.g. `{ "hips": 0.16 }` for a wider coat).

Reactions: running and jumping come from the physics itself (strands carry their own momentum). On top of that the
engine adds a jolt on landings, attack swings, dashes and when the fighter is hit (hair whips toward the attacker as
the body is knocked back).

Tuning: `assets/models3d/physics.json`. Per-character values for `hair`, `cloth`, `acc`, and per-bone overrides under
`bones` (e.g. `"bones": { "SM_Hair_Loc1_01": { "stiffness": 0.6 } }`). Player setting: Settings > Character physics.
For testing: `?phys=0.55` (subtle) up to `?phys=1.35` (full).

## 5. Animation clips (for the fight animations)

If the GLB contains animation clips, the fighter plays them instead of the engine's procedural poses. States
without a clip keep using the procedural moves, so a partial set works. Secondary motion runs on top of clips too.

Clip names are matched automatically (`idle`, `walk`, `walk_back`, `run`/`dash`, `jump`, `crouch`, `guard`/`block`,
`jab`/`light`, `heavy`/`kick`, `special`, `throw`, `charge`, `hit`/`hurt`, `knockback`/`fall`, `ko`/`death`,
`getup`, `victory`, `intro`, `taunt`), or mapped explicitly:

```json
"rai": { "glb": "rai/rai.glb", "clips": { "light": "Rai_Jab", "special": "Rai_VoidCalamity", "move:voidCalamity": "Rai_VoidCalamity" } }
```

Attack clips are stretched to the move's frame data, so hit timing and balance never change. Animate in place (no
root motion); the game moves the fighter.

## 6. Chest physics: age gate (mandatory)

Chest physics is subtle, natural and only for **canonically confirmed adult women**. It is enforced in code
(`engine3d/secondary.js`, `chestPhysicsAllowed`), not by the config: physics.json cannot switch it on, and if a model
for anyone else contains chest bones, the engine ignores them.

* Confirmed adults (canon chart): Miwa (21), Rose (21), Baburu (21), Mahje (18), Esther (54).
* Locked until the creator confirms the age: **Semuda** (age not established), **Rikku** (June chart says 18,
  prototype says 12), **Nikki** (age unknown), **Michelle** (prototype 12, unverified).
* Never: every minor (Rai, Nico, Shanti, Mani, Diego, Akila, Akira, Shinichi, Yuta, Daisuke, Michelle, Awar Aries,
  Pierre, Goro, Machai).

To unlock a locked character after the creator confirms an adult age, add them to `CONFIRMED_ADULT_WOMEN` in
`engine3d/secondary.js` and re-run `node tools/mesh3d/physics_config.mjs`. Models for anyone not on the confirmed list
should be delivered **without** `SM_Chest` bones.

The motion is hard-capped (a few degrees of swing, high stiffness, low inertia) and the meshes must keep the canon
proportions. The physics never enlarges or reshapes anything.

## 7. Per-character physics configuration

Generated from the canon character data by `node tools/mesh3d/physics_config.mjs` (tuning values live in
`assets/models3d/physics.json`). The bone lists say what to rig **if the canon design has that feature**. Aaron's
artwork is the authority. Where the artwork and this table differ, follow the artwork and tell Claude so the table is
updated.

<!-- TABLE -->
| Character | Age status (chest physics) | Hair chains | Clothing chains | Accessories | Chest |
|---|---|---|---|---|---|
| rai | minor - never | optional: SM_Hair_<tuft>_01 for loose tufts; headband tails only if the canon design has them (SM_Band_TailL/R_01..03) | loose wrap ends (only if modelled): SM_Cloth_Wrap<L|R>_01..02 | - | none |
| nico | minor - never | SM_Hair_<lock>_01..03 - 6-8 locs/braids grouped into 4 chains | baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff) | chain/necklace: SM_Acc_Necklace_01..02 | none |
| shanti | minor - never | SM_Hair_<lock>_01..04 - 8-12 locs/braids grouped into 6 chains | skirt: SM_Cloth_Skirt<1-8>_01..03 around the waist (front opening: no front panel) | earrings: SM_Acc_Earring<L|R>_01 | none |
| adrian | n/a | SM_Hair_Bun_01 (1 bone, bounce only) | coat: SM_Cloth_Coat<BackL|BackR>_01..03; baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff) | - | none |
| malachai | n/a | SM_Hair_<lock>_01..04 - 8-12 locs/braids grouped into 6 chains | coat: SM_Cloth_Coat<BackL|BackR|FrontL|FrontR>_01..04; baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff) | - | none |
| rikku | locked - June chart says 18, prototype says 12 - pending creator verification | SM_Hair_<lock>_01..04 - 8-12 locs/braids grouped into 6 chains | loose wrap ends (only if modelled): SM_Cloth_Wrap<L|R>_01..02; baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff) | - | none |
| mani | minor - never | SM_Hair_<lock>_01..03 - 6-8 locs/braids grouped into 4 chains | baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff) | chain/necklace: SM_Acc_Necklace_01..02 | none |
| diego | minor - never | optional: SM_Hair_<tuft>_01 per spike group (very stiff, wind only) | scarf: SM_Cloth_ScarfL/R_01..04; baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff) | - | none |
| akila | minor - never | optional: SM_Hair_Afro_01 (1 bone, slight bounce) | sash ends: SM_Cloth_Sash<1|2>_01..03; baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff) | - | none |
| akira | minor - never | optional: SM_Hair_<tuft>_01 per spike group (very stiff, wind only) | kimono sleeves/hem: SM_Cloth_Sleeve<L|R>_01..02, SM_Cloth_Hem<F|B>_01..02; baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff) | - | none |
| shinichi | minor - never | SM_Hair_Back_01..04 + SM_Hair_SideL/R_01..02 | coat: SM_Cloth_Coat<BackL|BackR>_01..03 (tattered: lower stiffness) | - | none |
| yuta | minor - never | optional: SM_Hair_<tuft>_01 per spike group (very stiff, wind only) | loose wrap ends (only if modelled): SM_Cloth_Wrap<L|R>_01..02; baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff) | - | none |
| daisuke | minor - never | optional: SM_Hair_<tuft>_01 per spike group (very stiff, wind only) | sash ends: SM_Cloth_Sash<1|2>_01..03; baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff) | - | none |
| miwa | confirmed adult (21) | SM_Hair_<clump>_01..02 - 3-4 curl clumps | cape: SM_Cloth_Cape<L|C|R>_01..04 (3 columns) | - | **SM_Chest_L/R** (subtle) |
| michelle | minor - never | SM_Hair_<lock>_01..04 - 8-12 locs/braids grouped into 6 chains | loose wrap ends (only if modelled): SM_Cloth_Wrap<L|R>_01..02 | - | none |
| nikki | locked - age unknown | SM_Hair_<clump>_01..02 - 3-4 curl clumps | - | - | none |
| awar_aries | minor - never | SM_Hair_Back_01..03 + SM_Hair_SideL/R_01..02 | coat: SM_Cloth_Coat<BackL|BackR>_01..03 (tattered: lower stiffness) | - | none |
| rose | confirmed adult (21) | SM_Hair_<clump>_01..03 - 4-6 curl clumps | cape: SM_Cloth_Cape<L|C|R>_01..04 (3 columns) | - | **SM_Chest_L/R** (subtle) |
| pierre | minor - never | SM_Hair_Back_01..04 + SM_Hair_SideL/R_01..02 | coat: SM_Cloth_Coat<BackL|BackR|FrontL|FrontR>_01..04 (tattered: lower stiffness) | - | none |
| goro | minor - never | - | baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff) | - | none |
| mammon | n/a | SM_Hair_<clump>_01..03 - 4-6 heavy clumps | cape: SM_Cloth_Cape<L|C|R>_01..04 (3 columns); fur trim: SM_Cloth_Fur_01 (stiff); baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff) | - | none |
| dante_aries | n/a | SM_Hair_<clump>_01..03 - 4-6 heavy clumps | cape: SM_Cloth_Cape<L|C|R>_01..04 (3 columns); baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff) | - | none |
| diastre | n/a | SM_Hair_<clump>_01..03 - 4-6 heavy clumps | loose wrap ends (only if modelled): SM_Cloth_Wrap<L|R>_01..02; baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff) | - | none |
| nox_aries | n/a | SM_Hair_Back_01..03 + SM_Hair_SideL/R_01..02 | coat: SM_Cloth_Coat<BackL|BackR|FrontL|FrontR>_01..04 (tattered: lower stiffness) | - | none |
| seccla_aries | n/a | SM_Hair_Back_01..03 + SM_Hair_SideL/R_01..02 | coat: SM_Cloth_Coat<BackL|BackR|FrontL|FrontR>_01..04 | - | none |
| roger | n/a | optional: SM_Hair_<tuft>_01 per spike group (very stiff, wind only) | coat: SM_Cloth_Coat<BackL|BackR|FrontL|FrontR>_01..04 | - | none |
| tenganisha | n/a | SM_Hair_Back_01..03 + SM_Hair_SideL/R_01..02 | coat: SM_Cloth_Coat<BackL|BackR|FrontL|FrontR>_01..04 | chain/necklace: SM_Acc_Necklace_01..02 | none |
| baburu | confirmed adult (21) | SM_Hair_<clump>_01..03 - 4-6 curl clumps | skirt: SM_Cloth_Skirt<1-8>_01..02 around the waist (front opening: no front panel) | - | **SM_Chest_L/R** (subtle) |
| machai | minor - never | SM_Hair_<lock>_01..03 - 6-8 locs/braids grouped into 4 chains | coat: SM_Cloth_Coat<BackL|BackR>_01..03; kimono sleeves/hem: SM_Cloth_Sleeve<L|R>_01..02, SM_Cloth_Hem<F|B>_01..02; baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff) | earrings: SM_Acc_Earring<L|R>_01 | none |
| mahje | confirmed adult (18) | SM_Hair_<clump>_01..02 - 3-4 curl clumps | skirt: SM_Cloth_Skirt<1-8>_01..02 around the waist (front opening: no front panel) | earrings: SM_Acc_Earring<L|R>_01 | **SM_Chest_L/R** (subtle) |
| raijin | n/a | SM_Hair_<lock>_01..04 - 8-12 locs/braids grouped into 6 chains | coat: SM_Cloth_Coat<BackL|BackR|FrontL|FrontR>_01..04; kimono sleeves/hem: SM_Cloth_Sleeve<L|R>_01..02, SM_Cloth_Hem<F|B>_01..02; baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff) | - | none |
| esther | confirmed adult (54) | SM_Hair_<clump>_01..03 - 4-6 curl clumps | coat: SM_Cloth_Coat<BackL|BackR|FrontL|FrontR>_01..04; skirt: SM_Cloth_Skirt<1-8>_01..03 around the waist (front opening: no front panel); dress hem: SM_Cloth_Hem<1-6>_01..02 | earrings: SM_Acc_Earring<L|R>_01 | **SM_Chest_L/R** (subtle) |
| semuda | locked - age not established | SM_Hair_<lock>_01..04 - 8-12 locs/braids grouped into 6 chains | - | - | none |
| danpen_shikake | n/a | - | coat: SM_Cloth_Coat<BackL|BackR|FrontL|FrontR>_01..04 (tattered: lower stiffness); robe sleeves/hem: SM_Cloth_Sleeve<L|R>_01..02, SM_Cloth_Hem<F|B>_01..02 | - | none |
| danpen_tokei | n/a | - | coat: SM_Cloth_Coat<BackL|BackR|FrontL|FrontR>_01..04 (tattered: lower stiffness); robe sleeves/hem: SM_Cloth_Sleeve<L|R>_01..02, SM_Cloth_Hem<F|B>_01..02 | - | none |
| dammo | n/a | optional: SM_Hair_<tuft>_01 per spike group (very stiff, wind only) | coat: SM_Cloth_Coat<BackL|BackR>_01..03 | - | none |
| wraith | n/a | - | coat: SM_Cloth_Coat<BackL|BackR|FrontL|FrontR>_01..04 (tattered: lower stiffness); robe sleeves/hem: SM_Cloth_Sleeve<L|R>_01..02, SM_Cloth_Hem<F|B>_01..02 | - | none |
| vasta | n/a | optional: SM_Hair_<tuft>_01 per spike group (very stiff, wind only) | coat: SM_Cloth_Coat<BackL|BackR>_01..03 | - | none |
<!-- /TABLE -->
