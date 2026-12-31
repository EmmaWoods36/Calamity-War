# Calamity War v1.60.0 — Akira, fists, Sports sneakers (Amber)

- **Akira:** `akira_head.py` puts one head on the jacket, Sports and the new Gray Gi (`akira_gi`): his Sports face under the new hair, one skin tone, settled weights.
- **Fists:** `animlib.js` closes every free hand the same way, thumb across the fingers; hands on weapons are unchanged.
- **Sports:** new side panels on the sneakers in all four team colors; Baburu's Red, Purple and Green jerseys are back.
- **Stages:** `realStage()` recognises a stage by its painting, so plain stand-in rocks and pillars are never drawn. **Mouths:** `mouth_seat.py` for Shinichi, Tenganisha, Vasta and Baburu.

# Calamity War v1.59.5 — Diastre's and Pierre's hair (Amber)

- **Lunges:** the strands travel with a head that moves far in one step (`semudaDanglingLocs.js`, `hairBounce.js`, tagged models only) and keep their swing.
- **Heads:** `head_core.py` closes both heads behind the temples; `hair_locks.py` keeps the hair whole down to the jaw on these two.
- **Diastre:** `whole_spikes.py` and `diastre_knot.py`, spikes in one piece and the knot on his back gone.

# Calamity War v1.59.4 — hair in separate locks (Amber)

- **Hair:** `hair_locks.py` gives every lock its own strand and parts the shell between them; `hairBounce.js` fans each lock out on its own beat, with far less stretch. Semuda and suit Diastre are untouched.
- **Mammon:** `mammon_hair.py`, one hair texture on crown and back. **Backs:** `clean_back.py` for Diastre, Esther, Shinichi and Rose.

# Calamity War v1.59.3 — hair, and outfits you can find (Amber, Aaron)

- **Hair:** Astra V15 hair on 11 looks; `whole_hair.py` ties it to its strands from the root, `hairBounce.js` springs the crown, the roots and the lengths. Semuda and suit Diastre keep their own motion.
- **Nikki:** `nikki_back.py` gives her the back that was missing under her hair. **Diastre (suit):** `full_ponytail.py`.
- **Outfits:** the picker shows itself when the list arrives late, a failed list is asked for again, `markOutfits()` adds the shirt tag.

# Calamity War v1.59.2 — Shinichi's neck, Mammon's roar (Amber, Aaron)

- **Shinichi:** `clean_neck.py` replaces five torn neck pieces with one, adds a collar rim and a lapel edge. Face, hair and tie unchanged.
- **Mammon:** `mouth_out.py` moves only the mouth's own points; his jaw opens wider (`GAIN_BY`).

# Calamity War v1.59.1 — Diastre's suit face, eyes shut on hits (Amber, Aaron)

- **Diastre (suit):** `suit_face.py` adds shape keys and eyelids to the face he already has; the resting face is unchanged.
- **Hits:** `shutBy()` in faceRig.js closes simple lids the rest of the way at full pain.
- **Mammon:** mouth line moved to his lips (`add_keys.py`), `mouth_out.py`. **Shinichi, Sports Baburu:** `neck_scraps.py`.

# Calamity War v1.59.0 — faces that show it, Sports Baburu (Amber, Aaron)

- **Expressions:** `GAIN` in faceRig.js turns up the anger and smiles already in the models; `SMIRK` for Awar. Face sheets keep their drawing order (`stackFace`).
- **Blinks:** `snap_lids.py` puts the closed lids on the face (Mammon, Nico x2, Raijin).
- **Sports Baburu:** `sports_head.py` sets the head of her fight model on the Sports body.
- **Semuda (ponytail):** `hand_lining.py`. **Shinichi:** `inner_collar.py`. **Nikki:** `skull_shade.py`, `hair_core.py`.

# Calamity War v1.58.3 — Mimicry, poison mist, Plot Armor, arms (Amber, Aaron)

- **Mimicry:** `abilitiesOf()` + `doMimicry()` in sim.js. Any fighter's Kekku and specials (never supers or transformations): the last ability they used, else the next on their list. One use per copy. 311 abilities on 38 fighters tested.
- **Toxic Mist:** poison on touch, 300 frames, about 2% of max HP a second (`db.poisonStr`); a new dose only when the last one is done. Fog puffs in fx.js (`mistPuffs`).
- **Plot Armor:** full HP, KANI, Kekku (no seal, no cooldowns, statuses cleared), then a normal transformation to the top form (`f.plotForm`).
- **Arms:** `engine3d/armGuard.js` measures the chest and the sleeves of each model and keeps the arms outside (Semuda, Baburu, Esther, Mahje; fights, dances, sports).
- **Semuda:** sleeve linings (`sleeve_lining.py`). **Chest spring:** matched to Semuda, also in Sports and her transformed look (`add_bounce.py`; the same four confirmed adults only).
- **Hair:** edge light and glare turned down on hair only; Mammon's locks (`wave` in physics.json).
- **Story:** the training arc is in Kemt (text only; stage id `hathorGrounds` unchanged so saves keep working).
- **Camera:** returns to its own side after a transformation scene.

# Calamity War v1.57.0 — new hair, outfits everywhere, Rai's sword (Amber, Aaron, Astra)

- **Hair:** ChatGPT Astra's hair pack on 12 models, driven by `engine3d/waveBounce.js` (only where every hair joint carries `cwWave`). Baburu and Shinichi took only the hair (`take_hair.py`).
- **Models:** new Shinichi and normal Tenganisha. Shinichi has the neck, jaw and collar of Amber's model (`own_neck.py`) and stands as modelled. Baburu has the face of Amber's model (`own_face.py`), gold hoops, no brown in the hair.
- **Outfits:** `outfitRows()` in game.js, used by the gallery, Sports, Dance Studio and online (the lobby sends each pick). `prepareFight` loads only the picked outfit.
- **Rai:** Aaron's canon sword (`assets/weapons/rai_sword.glb`), in the hand and at the hip.
- **Chest spring:** `engine3d/bounce.js`, only for confirmed adults (Semuda, Baburu, Esther, Mahje) and only on models that mark the bones.

# Calamity War v1.56.0 — loose hair, matched outfits, Artificial Overflow (Amber, Aaron)

- **Tenganisha, Artificial Overflow:** own model from Amber's art, still comes apart, strength x1.2 while transformed.
- **Hair:** Mammon's hair is cut free of his fur (`mammon_locks.py`); Vasta's joints follow the hair; looser settings for Roger, Diego, Dante, Diastre and Baburu; Vasta's cape stays lower.
- **Outfits:** original heads, hands and builds; necks and wrists bend as one; Awar's shades, Shanti's street clothes, Diastre's ponytail, Nico's build, Malachai's slim band, Miwa's yukata weights.
- **Faces:** Shinichi and Baburu look at the opponent while they stand, walk and guard (`LOOK_AHEAD`). **Story:** Rose's line is "warlord trusts him".
- Held back: the new Shinichi and normal Tenganisha models.

# Calamity War v1.55.0 — new Baburu, Vasta, outfits, story faces (Amber, Aaron)

- **Baburu:** new model (`baburu/baburu_new.glb`) with shape keys, plus a Street outfit. Moves unchanged. **Vasta:** playable. **14 alternate outfits** on the select screen.
- **Story scenes:** an expression for every spoken line (`data/scene-faces.json`).
- **Weapons:** the handle sits in the closed fist. **Mission 18:** both Rai vs Diego fights are in the Dark Esplanade.

# Calamity War v1.54.4 — the Aries brothers (Aaron)

- **Awar, Vengeance Cannon** (up + super): 100 Kani (was 75), about 480 damage (was 260), its own red look (`look: 'vengeance'`).
- **Nox:** Dante's gravity and Awar's kicks and counter; Black Flame, Eclipse Orb. **Seccla:** rapid gold sigils and Dante's heavy blows; Sigil Rain, Golden Sigil. Neither has a weapon.
- **Dante:** the one-bar slash is "Diagon Death".

# Calamity War v1.54.3 — Dante's gravity (Aaron)

- **The Weight of a Kingdom** (up + super, 100 Kani): gravity for 5 s. Pinned for the first second, then very slow: no jump, dash, sidestep or teleport, slower attacks. Can't be blocked; Malachai can turn it back on Dante. The one-bar slash (back + super) is called "Ultimatum" until Aaron names it.
- **Move list:** Nikki, Nox and Seccla have no kit of their own, so the pause menu skipped them. They now list the moves they really have.

# Calamity War v1.54.2 — Chapter 39, Examinee Melee (Aaron's pages)

- His lines before and after Pierre vs Rose and Nikki vs Goro. Nikki loses to Goro in the manga, so that fight continues the story win or lose (`loseContinues`). Saves 0.34.

# Calamity War v1.54.1 — two more Badge Trials fights (Aaron)

- **Pierre vs Rose**, Mission 20, before Pierre finds Awar. **Nikki vs Goro**, Mission 21, before Akila's nap. One narrated scene leads into each. Saves 0.33.

# Calamity War v1.54.0 — Aaron's notes of Dec 28

- **Dante, The Weight of a Kingdom:** one slash (`oneBar`): exactly one bar of the target's health, whatever their defense. Can be blocked, sidestepped or parried.
- **Malachai, Overflow: Pitch Black (Ultimatum):** a parry (`parryAll`), live for about 1.3 s. Strikes, throws, Kani, beams, supers and Ultimatums do nothing to him; the damage of the attack goes back to the attacker. Clouds that outlast the window still hurt.
- **Secret bosses:** after winning the final. Badge Trials: Dante, 1 in 3, always for Awar. Zenith: Malachai, 1 in 3, never twice in a row. Neither is in that tournament's own bracket. They start each round with 85 Kani and save up for their Ultimatum (`tune.ultFirst`).
- **Scenes:** Trespassers (M11), Special Delivery (M15), Just Like Home and The Southern Ridge (M17). Saves 0.32.

# Calamity War v1.53.3 — Akila off the ring (Amber)

- Badge Trials: a stone wall and balustrade at r 17.5, in front of the stands. Final Arena: the existing barrier has a flat top. Akila sits, reads, snacks or sleeps up there (`on: 'rail'`), never on the ring.
- Sleeping, manga and snacks now come up about equally.

# Calamity War v1.53.2 — Daisuke's hair, a real bench, more snacks (Amber)

- **Spiky hair sway:** each spike was split between two joints that both took nearly all of it, so the crown folded into a lump. The joints now share it softly and only a third of it sways (`SPIKY.soft`, `SPIKY.sway`). Daisuke, Yuta, Diego, Roger, Dammo, Akira, Awar, Nox, Seccla.
- **Daisuke:** leftover eyebrow above his left eye painted out.
- **Stone bench:** slab on four legs with a rail, open underneath. The slab-on-a-block seats are gone; on the raised rings the bench stands on the ring.
- **Akila:** the box is on his right, he reaches for the next brownie, four bites, repeat all round.

# Calamity War v1.53.1 — cracked faces (Amber)

- **Split skin:** points that repeat along a seam had different head and neck weights, so the skin opened when the head moved. `tools/mesh3d/seal_seams.py` gives them the same weights. Akila, Michelle, Diego, Daisuke, Yuta, Mani, Nikki, Rai. Not Semuda: sealing puckers her cheek, she needs her own fix.
- **Akila in the background:** face lit like the rest of his skin, only the eye whites held down; stray marks by his temples and on his neck painted out. The brownie shrinks over four bites, then the next one leaves the box.

# Calamity War v1.53.0 — brownies (Amber)

- Akila grips the brownie between thumb and fingertips and the hand comes up from below to his mouth (`holdBrownie`: finger bones plus arm IK). It used to float by his wrist with his palm over his face.
- His face in the background is no longer bright enough to glow.

# Calamity War v1.52.9 — Akila and stage breaks (Amber)

- After a stage break Akila is in a new spot with a different activity (`moveCameo`, `CAMEO_AFTER`). Before, he and his bench stayed where they were inside the new area. Not in Valore Nightmare Forest.
- In Story he only appears from the Badge Trials arc on.

# Calamity War v1.52.8 — Akila at the Badge Trials (Aaron, Amber)

- **Akila in the background** of fights at Terra Registration Plaza, the Tournament Stage, the Final Arena, the Stone Wall Labyrinth, Southern Ridge Gate and Moonlit Forest Ruins (not Valore Nightmare Forest). A random spot (bench, his own tree, a stone block, the ground) and activity (sleeping, manga, brownies) each fight, never the same twice in a row. Not in training, not when he is on either team, not in fights with more than four fighters. `CAMEO_SPOTS` in fight3d.js.
- **Stage cards:** the Tournament Stage used the same painting as the plaza; it now shows the ring.

# Calamity War v1.52.7 — clean text (Amber)

- **Fonts:** Cinzel and Knewave were drawn from overlapping pieces, so every outlined letter and number showed its seams (the "4" in 4 HITS). The pieces are merged in the font files, for every screen.
- **Numbers in Georgia** (old-style, uneven heights) now use Cinzel's level ones ('CW Num'); the damage line is Cinzel.
- **Phones:** gauge names are no longer cut by their bar, READY no longer runs into the clock. Sideways: hit counter clear of the side step buttons, Kani level diamond full size, Kani bar below the round markers.
- `cameo: { spot: 'tree' }` puts the Mission 21 sleeper on a tree limb instead of the bench. Not switched on.

# Calamity War v1.52.6 — Akira's afterimage, stone bench, Vasta's kick (Aaron, Amber)

- **Akira, Replace Step:** his own body stays where he stood, holds a beat, turns to blue light and fades, with three fainter ones on the way to where he turns up. Looks only; damage, cost and timing are unchanged.
- **Mission 21:** Akila's bench is stone, his bubble is about twice the size and brighter, and his breathing shows more.
- **Kicks:** `roundhouse2` had no pose for stand-in bodies, so Vasta's second kick hit without a kick. A kick whose capture has not loaded now borrows one that has.

# Calamity War v1.52.5 — Akila gets a bench (Amber)

- **Mission 21:** Akila lies on a bench back by the trees (z -8.8), asleep the whole fight, eyes shut, bubble off to the side of his face. The manga and chocolate props are gone. The scene text after the fight still mentions them.

# Calamity War v1.52.3 — blue Kani, sleeping Akila (Aaron)

- **Akira:** the moves he throws with his body carried a "vfx: explode" note that nothing drew. `kaniFx` on a move (kits.js) now gathers blue Kani in the striking limb, burns along it and bursts on contact: Bakuhatsu, Rush, Upper, Drop, Combination, Intercepting Fist, Blind Spot, Phantom Pressure, Hojuko's Finest. Rai's Rising Bakuhatsu too.
- **Mission 21:** Akila sleeps (snot bubble), reads manga and eats chocolate at the edge of the fight, on a 40 second loop. `cameo` on a story fight. Fighters go around him.
- **Pause menu:** volume. Touch buttons hide while paused.

# Calamity War v1.52.1 — the Flame Sword, Story Mode rules (Aaron, Amber)

- **Vasta, Flame Sword (Guard + L):** fire runs out of his hand into a blade (Aaron's painting, `assets/weapons/vasta_flame_sword.webp`), stretches from 1.1 m to 3.1 m in the swing, then burns away. **Flame Sword: Inferno Reaver (Up + I, 50 Kani):** the same sword at 7.4 m, brought down overhead. Damage is a placeholder.
- **Story Mode:** no Settings button on the setup and VS screens. Handicap and round time from the main settings no longer reach story fights (90 s). Difficulty stays; controls stay in the pause menu.

# Calamity War v1.52.0 — Vasta, training lessons, the straw post (Aaron)

- **Vasta (Aaron's sheet):** age 21, 5'10", Hathor mercenary, ranged, no sword. Will-o'-the-Wisp (tracks), Explosive Burst (goes off where it stops), Searing Comet (pierces, burns through other shots), Phantom Flame (a fake flame hiding a real one), Infernal Orbit (five fireballs that leave one by one), Steel-Melt (level 1), Overheat Zone (level 2, burns him too), Black Sun (ultimate). Damage numbers are placeholders until Aaron sets them. New art, six expressions; still the stand-in body until his 3D model arrives.
- **Training arc lessons:** Mission 13, Training with Mahje (charge, Bakuhatsu, Rising Bakuhatsu, Hyper Awareness, Mimicry, Bakuhatsu: Concentrate) and Training with Adrian (three ults, transforming). `lessons: 'kani' | 'power'` on the story fight, `engine3d/tutorial.js`. The clock waits, SKIP ends them, a rematch in the same session goes straight to the fight.
- **Straw post:** on Attack every training dummy deals real damage; the post swings its crossbar, hops into kicks and topples onto people.

# Calamity War v1.51.2 — no more stick figures (Aaron and Aiden)

- Ambushers had no 3D model and fell back to the plain stand-in body. They use the ninja model now (Missions 1, 3, 17 and 18).
- Fortress Guards and ambushers show the ninja in story scenes, the VS screen and the fight portraits. The two placeholder drawings are gone.

# Calamity War v1.51.1 — Rikku arrives earlier (Aaron)

- The Next Morning, The Assassin Arrives, Suspicion, Interest and A Change of Heart moved from Mission 22 to Mission 18: the morning after Rai and Diego's fight (and Danpen), before Diastre. The group scenes with Akila stay in Mission 22.
- Story save version 0.31; older saves are read in the old order.

# Calamity War v1.51.0 — headband, blinks, Nico

- **Rai's headband (Amber):** tails re-rigged from the knot to the tip on all six models (`tools/mesh3d/band_tails.py`), own ribbon solver with wind, drag, head and back collision (`engine3d/bandTails.js`). Never across his face. Charging lifts them.
- **Blinks:** drawn faces get real eyelids (`tools/mesh3d/real_lids.py`): Rai, Yuta, Daisuke, Diego, Shinichi, Pierre, Mani, Shanti, Awar, Seccla, Nox, Akila, Mahje. The open face is unchanged.
- **Nico:** clean matching eyes from Aaron's art and lids that fit (`tools/mesh3d/nico_eyes.py`), fighter and Sports. Head, nose and brows unchanged.
- **Overflow Rai:** both wrist joints set where the wrists are (`tools/mesh3d/set_wrists.py`); his forearm no longer stretches.

# Calamity War v1.50.2 — tester videos (iPhone)

- **White screen on a stage break:** the next arena is now built, compiled and drawn once out of sight during the intro (`prepareNext`, fight3d.js), one small piece per frame. The break swaps finished groups. Before: 29 shader programs built at that moment. Now: 0. The wall holds until the next arena is ready.
- **Black view in the forest tutorial on a tall phone:** the camera stood 24 m back, inside the hills. The lens now opens to 66 degrees on tall screens first; the kit's plants, rocks and hill on the camera's side are left out; big scenery there steps aside (`clearSight`).
- **Sports music (Aaron):** the Sports menu song plays through every sport; the Dance Studio keeps its own.

# Calamity War v1.50.1 — Aaron's line fixes

- The strategist is Pierre (Loyalty Beyond Defeat).
- A Change of Heart: Rai says "Finally, something we agree on." The Next Morning: Diego says "I won't do that again."
- Stronger Together: Mani's "everyday negativity" line removed.

# Calamity War v1.50.0 — Aaron's pages between the fights

- **Mission 15:** Adrian's letters, A Test of Character, The Envelope, Akira and Diastre, Someone from Home, Hooosh!
- **Mission 18:** Diego and Mani confront Rai. **Mission 20:** Loyalty Beyond Defeat, Still Marching.
- **Mission 22:** The Next Morning, The Assassin Arrives, Suspicion, Interest, A Change of Heart (replace the draft Rai and Rikku talk); Stronger Together, She Walks Her Own Path, Little Crumb, One Path.
- **Memory of Blood (Aaron):** Diego was drained of almost all his Kani, not Mani, and Mani is a girl.
- Left out: the romantic lines between the kids. Page typos tidied: "Akwky" is Akira here, "doesn't cure" is doesn't care, "you're already be dead" is you'd already be dead.
- Scene player: more than four speakers in one scene; the quietest one steps out. Story save version 0.30, older saves move along.

# Calamity War v1.49.4 — Game Over in 2D

- Amber: the knocked-out fighters looked 3D next to Rai's painting and all lay the same way. Each now has their own pose and direction, drawn with ink lines, flat colours, hard shadows and a warm edge light. Made from the 3D models (gameover_pose.py, then gameover_art.py), so real paintings can replace any of them: assets/ui/gameover_<id>.webp.

# Calamity War v1.49.3 — Story fights stay as written

- **Aaron:** the VS screen's Battle Stage button is gone in Story Mode. Battle Mode and Training keep it.
- Leaving a story fight from its VS screen left it queued, so the next Battle Mode match could start it. Fixed.

# Calamity War v1.49.2 — Rai and Rikku

- **Mission 22 (Aaron):** The Assassin Arrives is now a conversation between Rai and Rikku. DRAFT lines (no manga page with this talk was found), for Aaron to correct.
- The reunion plays in full with Aaron's own lines: Reunited, All Together Now, No Matter the Path. Story save version 0.29; older saves move along.
- **Game Over (Aaron):** shows whoever you were playing (one, two or three fighters) and names them. Rai alone keeps his painting. Tools: gameover_pose.py, then gameover_art.py; a new playable story fighter needs a run of both.
- Rikku is 12 everywhere; leftover 18s in sports_canon.json and two docs corrected (Aaron).
- Known: one of Nico's eyelids doesn't fully cover his eye when he blinks.

# Calamity War v1.49.1 — Diego and Mani vs the Ambushers

- **Mission 18 (Aaron):** play as Diego and Mani against three ambushers (75% health, 80% damage each) right before Rai vs Diego. Story save version 0.28; older saves move along.

# Calamity War v1.49.0 — Aaron's list: Mahje's barriers, Nico vs the Kekkushin, Terra City

- **Mahje:** nothing harms her while Barrier Bubble, Barrier Dome or Fortress of the Qahri is up (strikes, throws, shots, beams, traps, counters, poison). Any ultimate shatters the barrier as it comes out. New: all three share a 4 s recharge after they end, because she could charge Kani inside the bubble faster than it ran out. The CPU steps off and charges, or uses its ultimate.
- **Mission 06:** Nico vs three Kekkushin right before Roger (30% health, 60% damage each: they come one after another and he never heals).
- **Mission 15:** Ch.31 scenes: While in Line, Not Your Buddy, Don't Touch Me, and Michelle's introduction. Saves from 0.24 on move along (story save version 0.27).
- **Story scenes:** the speaker stands in front of the others (on phones Nico was hidden behind Diego).

# Calamity War v1.48.6 — Nikki's forehead and temple

- The dark smudge and dots above Nikki's eyebrow and the rough ledge at its end (left over from her first face) are gone. Stray skin-coloured bits in her curls are now hair.
- Unused data removed from both of her models, so they download faster.
- Tool: nikki_temple.py, after nikki_gaps.py.

# Calamity War v1.48.5 — Nikki's last gray specks

- Small openings in Nikki's curls still showed the background when her head turned. An inner layer of hair, fitted to her curls and using her own hair texture, now closes them in fights and Sports. It replaces the flat patch from v1.48.4.
- Tool: nikki_gaps.py.

# Calamity War v1.48.4 — Nikki's ears and hoops

- Nikki had stray spikes instead of ears. She now has real ears and the gold hoops of her art, in fights and Sports.
- The see-through gaps in her hair and at her hairline are filled, the pale smudges on her hair are gone, and the hole under the Sports model's cheek is closed.
- Tools: nikki_ears.py, then nikki_gaps.py (--jaw for Sports).

# Calamity War v1.48.3 — A fairer first 20 seconds

- Easy and Normal: the CPU keeps its supers and transformations back for the first 20 seconds of round 1. Hard, Extreme and Crazy are unchanged.

# Calamity War v1.48.2 — Nikki, calmer

- Nikki (Aaron and Amber): lids rest on her eyes, dark reddish-brown irises like her art, a hint of a smile, a little fat on her cheeks, and a blink where only the lash line moves. Fights and Sports.
- Tools: nikki_calm.py --brown, then nikki_cheeks.py with 38.

# Calamity War v1.48.1 — First playtester notes (phone, Normal)

- Guard: holding a button on a phone no longer selects text or opens the long-press menu.
- Backflips: hopping over somebody with the stick held turned "forward" into "back" in the air, so the fighter backflipped off screen again and again. A back flip now needs a fresh press of up, and the phone stick needs a real push up to jump.
- Kani: the lessons say what it is, and the first phone fight outside the lessons shows one short tip (CHARGE, KANI, ULT). English, Japanese, Spanish.
- Ultimate: its own lesson in Mission 00, and the enemy there cannot use a super before it.
- TAG button in Japanese and Spanish: it said the playground game; now 交代 / CAMBIO. (The mission called Tag keeps its name.)

# Calamity War v1.48.0 — Public beta

- Main menu: "Public Beta" with the real version, a short welcome for playtesters (first visit only), What's New and Known Issues. English, Japanese and Spanish menus.
- What's New and Known Issues are data/whats-new.json: add each release at the top.
- The Cinzel font is bundled (assets/fonts), so the menu no longer contacts Google.
- Optional statistics, feedback and the Privacy page are built but OFF (beta-config.js) until Amber and Aaron approve them. Nothing is collected or sent.

# Calamity War v1.47.10 — New faces for Nikki and Baburu

- Nikki: her eyes sit closer together, her lashes flick at the ends, and her face has real shape: cheekbones, nose, lips and chin.
- Baburu: reworked. Green eyes like her art, arched brows, fuller lips, and a sculpted nose, cheekbones and chin.
- Both in fights and Sports, with all their expressions. Adrian stays on his original face (Aaron).
- Tools: tools/mesh3d/baburu_face.py, paintkit.py, and `fields` in nose_up.py.

# Calamity War v1.47.9 — Akira without the shine, Japanese and Spanish menus back

- Akira's skin no longer shines like plastic, so his face reads harder. His features are unchanged.
- Menus in Japanese and Spanish: the file with most of the translations (i18n-ui.js) had stopped loading since v1.47.0. It is back.

# Calamity War v1.47.8 — Semuda's nose

- Semuda has more nose (Amber's pick, "B") and deeper blue eyes, on her loose locs, ponytail and Sports looks. Nothing else on her face changed.
- Her eyes close fully when she blinks.
- Tools: tools/mesh3d/nose_up.py, small_fix.py, blink_tuck.py.

# Calamity War v1.47.7 — New tournament screens

- The bracket now closes in from both sides on the trophy, over the arena. After a win the other results fall one by one, the losing side is
  crossed out, and your portrait rides its gold path to the next round. Then the next opponent is called out, the Final turns red, and
  winning it all gives you a champion screen. Tap or press to skip ahead. Works with keys, controller and touch, upright or sideways.
- Fight portraits for training dummies, Kuromaku and older saves line up too.

# Calamity War v1.47.6 — Diastre and Mammon in one piece, three original faces back

- Diastre and Mammon: the see-through patches on their shoulders, arms and backs are closed. An earlier anti-stretch fix had cut skin away, and
  the models never had any skin under the hair and cape; both are filled now (tools/mesh3d/fill_cuts.py, under_body.py).
- Adrian, Roger and Rikku have their original faces back (Aaron), in fights and Sports, and can blink, shout, smile and wince.

# Calamity War v1.47.5 — Expressions for the untouched faces

- Goro, Raijin, Mammon, Dante, Malachai, Diastre, Nico, Tenganisha, Dammo, Rose, Miwa and Akira now blink, shout, smile, get angry, look
  surprised and wince when hit, in fights and (where they have a Sports model) in Sports. Their faces at rest are the same as before. Rai is untouched.
- Akila and Semuda have blue eyes in their art; Akila's models too (Semuda's already were).
- Theater: Act 3 of the opening is Rai vs Shanti (it said Semuda).
- Fight portraits: everyone's eyes sit on the same line of the diamond, from Amber's portrait sheet.
- Tools: tools/mesh3d/add_keys.py, tools/mesh3d/blue_eyes.py.

# Calamity War v1.47.4 — Three more of Aaron's scenes

- Rai vs Diego plays after their second fight (Diamonds). Rai and Diego vs Diastre plays in two parts, after the first team fight and after
  the transformed one (AmPm Inferno, continuing across both). All three are in Theater. Original audio is muted, as Aaron asked.

# Calamity War v1.47.3 — Phones, Kuromaku and two of Aaron's scenes

- **Story:** Aaron's Rai vs Shinichi and Nico vs Diastre videos play after their fights and are in Theater. Their own music was not from the
  soundtrack, so "-3" and "Not a Drill" play instead until Aaron confirms. Kuromaku has her own pictures (eight expressions; three used so far).
- **Miwa** is 5'4" (163 cm) and 21 for now.
- **Touch tutorial:** the control each lesson is about lights up, and the card no longer covers the fighters on sideways phones.
- **TRANSFORM** is a button of its own on phones while a form is ready.
- **Memory:** a finished sport or dance now hands back its graphics memory, and raw model files are no longer kept after loading. Measured on
  a simulated phone, every sport then a 3v3 with a transformation: textures 990 -> 305 MB, page memory 685 -> 409 MB.
- **Offline copy:** story videos are optional (off by default on phones) and old model versions are left out. About 1.05 GB without videos.
- **Dark stages:** fighters are drawn brighter there (LIGHTS `lift` in stage3d.js); the stages are unchanged.

# Calamity War: Genten v1.38.0 — New name and main menu

- The game is now **Calamity War: Genten** (原点, origin). The name sits under "Legacy Demands War", which the buttons used to hide.
- The main menu is eight buttons. Gallery and World Map are inside Extras & Credits; Calamity Dance Studio is inside Calamity Sports.
- One side column on computers and sideways phones, so the cast is never covered. Upright phones have their own art and layout.
- New files: `genten.css`, `assets/main_menu_genten.webp`, `assets/main_menu_genten_upright.webp`, `assets/genten_lockup.svg`.

# Calamity War v1.37.0 — Aaron's World Map

- The World Map menu is now Aaron's map. Tap a region for his description, its story missions and its fight stages; both start
  from the map. Drag and zoom, and a phone layout. Replaces the placeholder screen.
- New files: `world-map.js` (regions, missions and stages are one table at the top), `world-map.css`, `assets/world_map.webp`.
- Waiting on Aaron: the numbered gates (two are #2), where the Aries Kingdom sits, Lem City, Neo City, Akila's village.

# Calamity War v1.36.0 — Online rooms and invite links that hold up (Aaron's feedback)

- Invite links open the lobby, not the opening video. "Send invite" opens the phone's share sheet.
- The host keeps the same room code after switching apps or losing signal; a friend who is early waits for the room; a dropped
  friend rejoins by themselves. Every wait now ends in a clear message, and a third person is told the room is taken.
- Relay servers are back in the connection list (our own list had replaced PeerJS's). Not tested on real phone networks.
- A guest's quick button press can no longer be lost between two host frames.

# Calamity War v1.35.0 — Fight keys, Chart Maker, richer shading (Aiden's feedback)

- **Fight keys:** Settings > Controls and the pause menu. Two one-player layouts or any key per move; separate keys for two
  players on one keyboard. Hints, move list and Mission 00 follow the player's keys. Controllers and touch are unchanged.
  The old 2D fight mode and Calamity Sports still use fixed keys. New file: `engine3d/fightKeys.js`.
- **Chart Maker:** Dance Battle > Music > Chart this song. Tap along to make a chart per difficulty; songs without one keep the
  automatic notes. New file: `engine3d/dance/charter.js` (its header says how to ship a chart to everyone).
- **Fighter shading:** the fill light now follows the body's shape and surface detail is at full strength. To go back, set
  `formK` to 0 and `detail` to .7 in FIGHTER_LOOK (`engine3d/mesh3d.js`).

# Calamity War v1.34.0 — Dance Battle keys & scroll speed (Aiden's feedback)

- **Keys & speed menu** in Dance Battle, on the Music step and in the pause menu: arrows, WASD, DFJK or any keys, saved
  separately for 1 and 2 players. Scroll speed 0.5x-3x. Note timing, controllers and touch are unchanged.
- **Esc pauses Dance Battle.** The menus' own Esc also ran and sent the player to the main menu mid-song.
- New file: `engine3d/dance/rhythmOptions.js`.

# Calamity War v1.33.4 — Aaron's Story notes

- Whoever is talking is always on screen (Rai's "We're going to see Gramps?" showed Nico instead of Rai).
- "We're flying!" is Akila's line, not Diego's.
- Training arc: Rai and Nico now also fight Machai and Adrian (Mission 13), as in the manga.
- Rai fights Diego twice before he fights Diastre (Mission 18).
- The second Diastre fight (Clash of Wills): Diastre starts transformed, has more health, hits harder, attacks more relentlessly and blocks far more. No easy K.O. this time.
- Saved games keep their place: a save made before this update opens on the same fight it was on.

# Calamity War v1.33.3 — Tenganisha blocks in pieces

- Aaron: he should move and separate his body to block too, so he fights both whole and in pieces. Light blows he guards normally. A heavier blow goes through a gap he opens where it lands, then the gap closes: high, his head and arms jump apart; mid, his top half lifts off his waist; low, his legs hop off the ground and the sweep passes under. Visual only: blocking works exactly as before.

# Calamity War v1.33.2 — Tenganisha: one part for specials, the whole body for finishers and supers

- Aaron: one limb flying off looks right; the whole body only comes apart on big moves. Detached Rush now sends his top half in one piece, and False Opening only pops his head off.
- Aaron: "whole body can come apart for combo finisher". The last hit of a combo chain blows him apart: every piece bursts out, the striking hand or foot flies into the opponent, then he snaps back together.
- Second Tornado / Overflow tornado redone to look like the manga: a funnel of body parts all whipping round the same way (about four turns a second, shins at the bottom, head on top), a swish streak behind each piece and dark wind round the column.
- His hair no longer whips out of shape while he's in pieces; it rides still on his head and goes back to moving when he's whole.
- Fixed the pieces drifting off over a long move: each frame now measures his whole body before moving the parts.

# Calamity War v1.33.1 — Nastier Tenganisha, Hyper Awareness

- Aaron: Tenganisha detaches "like Buggy but more malicious". His pieces now lunge out fast, twitch and twist at wrong angles, snake in before they strike, and black steam pours off the cut ends.
- Hyper Awareness (Aaron's list: Rai, Malachai, Raijin, Mahje, Machai, Adrian, AkiRa, Akila). Everyone keeps their own counter move. Malachai, Raijin, Mahje and Machai get it as a super on ↑ + I, Akila on ↓ + I (her ↑ + I is Infinite Lesson): faster, quicker recovery, stronger counters for 8 seconds, like AkiRa's. Adrian gets Rai's version, the counter stance, on his guard special (it was a spare Wind Step; Wind Step is still on ←).

# Calamity War v1.33.0 — Tenganisha comes apart

- Aaron: everything on Tenganisha comes apart, like Buggy. His body now splits at every joint (head, chest, waist, upper arms, forearms, thighs, shins) during his Kekku moves (`engine3d/pieces.js`). Looks only: hits and damage are unchanged.
- Phantom Arm: his forearm and fist fly across to punch, then return. Twisted Kick: his leg comes off and kicks from behind. Detached Rush: his top half charges ahead of his legs. False Opening: head and arms float apart so the hit goes through. Second Tornado and the Overflow version: every part spins around him. Unnatural Assault: arms, legs and head attack from all sides.

# Calamity War v1.32.0 — Powers and transformations in sports, and Miwa's sword

- Basketball, tennis and soccer: every player has a Kani meter, yours and the CPU's. Full meter: E (pad Y, POWER on a phone) uses the fighter's power, R (pad B, TRANSFORM) transforms them for 15 seconds: faster, stronger, and in their transformed body. Powers Off on the setup screen still gives a straight match.
- Soccer: E on the ball is a power strike that can flatten people on its way to goal; E off the ball rocks whoever has it. All six players can do it. Tennis: E loads your next shot. Basketball: as before.
- Transformations: the fighters who transform in fights (Rai, Adrian, Diego, Semuda, Dammo, Diastre, Malachai, Mammon, Roger). Nobody got a new one. Powers carry each fighter's own move name; the "KANI BURST - DEV" label is gone.
- Soccer fix: one press of pass used to keep passing every time you got the ball back.
- Miwa holds one sword, by the handle. The model file had two side by side with her fist in the gap (`tools/mesh3d/keep_one_sword.py`).
- Miwa's arms bend and swing properly: her upper arms were attached to her spine and thigh bones (`tools/mesh3d/rebuild_arm_weights.py`). Fixed in her fight and sports outfits.

# Calamity War v1.31.0 — New sound effects, the first Shanti fight, and offline play

- Every sound effect is new. The old ones were short computer tones. Hits are now layered: a skin slap, a recorded thud, a body thump and bone cracks on the heavy ones. 25 fight sounds, most with three or four takes that never repeat back to back.
- Fists, blades, forearm blocks and steel blocks each have their own sound; so do light swings, heavy swings and blade swings. Big blasts, beams and transformations have their own sounds instead of a slowed-down punch.
- The sounds load before the match and play through a limiter, so busy moments stay clear (`engine3d/sfx.js`). Menus, countdown, KO, victory and breaking scenery are new too.
- Story, Mission 02 (Aaron: the early Shanti fight is canon): after the Adrian spar, the next day Rai goes for payback and fights Shanti. It ends in the Bakuhatsu that shakes Umoya. "Show me what you've got, kid" is Shanti's line in Ch. 4, so it moved to her. Adrian's fight stays. Older saves land on the same mission as before.
- Play offline: a button on the main menu installs the game and saves it for playing without internet (`offline/README.md`).
- Miwa's long hair moves in separate strands and hangs straight down when she looks down. `?locs=0` shows the previous hair.
- Fighters: flat pale patches on badly lit folds are gone.

# Calamity War v1.30.3 — Nico cancels Diego, and a level for older computers

- Aaron's rule: Diego's telekinesis does not work on Nico. Pull, Push, Gravity Slam and Crush are cancelled in front of him. They work on everyone else as before, and the CPU Diego stops trying them on Nico from range.
- New Graphics choice: Lowest (older computers). Auto moves to it by itself when a fight runs under 30 fps. The fight itself never changes.
- Light versions of the stone arches and lanterns (they used 30,000 triangles each).
- Shift+P shows the graphics level and how much of each frame is drawing.

# Calamity War v1.30.2 — Ring out ends it

- Aaron's rule: a ring out in a tournament ends the whole match on the spot, whatever the round score. Story Badge Trials use the same rule. Battle mode is unchanged: you climb back in.

# Calamity War v1.30.1 — Thrown for real, and new hair (test branch)

- Going through a wall is now the signature throw. They struggle in the clinch, trade blows, and the thrower breaks their guard, rips them off their feet, swings them round and hurls them. The heavies crush, hoist and throw overhand.
- The grab follows the fighter's own moves: Rai shoots a double-leg, Goro uses his Bear Hug, Mammon his Chimera Crush, everyone else the standard collar grab with a headbutt.
- The thrower's own eyes: a wide, tilted lens with their hands still reaching. Player 1 flies up and to the right, Player 2 up and to the left. The legs snap open into the airborne straddle and the arms flail.
- They burst through a shockwave that bends the picture, with leaves, debris and a flash, into the next arena: slow motion at the top, then a violent drop, an impact freeze, a crater and a long skid.
- New sound: launch boom, rushing wind, silence on the way down, then a bass-heavy slam. The fight music dips around it.
- Hair, coats, headbands and weapons react to the throw. The health bars step aside so the face is never covered.
- Ring outs: the camera now stays on the falling fighter in both tournament arenas, with a heavier landing.
- Landings (after a throw and after a ring out): back first, one bounce, a slide, then sprawled, instead of folding up.
- New moving locs and braids for Mahje, Malachai (both forms), Machai, Raijin, Adrian (both forms), Shanti and Semuda's Obsidian form; Rai's bandana tails move in all three forms. Everyone else keeps their own hair. `?locs=0` shows the previous hair.
- Clean anime focus lines in the throw, all aimed at the fighter; ground cracks are jagged and taper off.

# Calamity War v1.30.0 — Tournaments, ring outs, real falls

- Tournament mode (Aaron: "like Dragon Ball Z"): pick your fighter, then pick the tournament - Badge Trials (the stone ring in Terra) or the
  Zenith Tournament (the dome). Every round of the bracket is fought on that stage, and the stage never breaks into another area.
- Ring out: in a tournament, getting knocked over the edge of the ring loses the round, whatever your health. You can't walk, dash or roll off by
  accident. Story fights on a tournament stage follow the same rule (there are none yet; the Badge Trials chapters are still being written).
- Everywhere else on those two stages (Battle mode, Training) you fall off, get up and leap back in. It costs the same as a wall splat. Online
  matches keep the old edge for now.
- Floor breaks: both fighters panic on the way down, crash, and get back up before the fight goes on.
- Wall breaks: the fighter who was hit is carried through the air into the next area and skids to a stop; the other one leaps in after them.
- Devices set to reduced motion keep the gentle descent. To compare on any device, add ?fall=calm to the address.

# Calamity War v1.29.4 — Open stages, Rai's buttons

- Stages feel open, not like a pit: no wall or round curb circles the fight, the floor no longer fades to black at the edge, and the stands in
  both tournament arenas sit lower and further back so the crowd, the sky and the big screen show.
- Rai (Aaron): up + I is Bakuhatsu: Infinite again. His ki blast (down, down-forward, forward + J or L, and Charge + K) is Bakuhatsu: Concentrate.
  Naraku Barai is out. Void Calamity stays as his defensive move.

# Calamity War v1.29.3 — Aaron's new opening

Date: 2026-12-19

- New opening: Aaron's 41 s cut, with "Way Up" from 0:16 of the song. The video's own audio was replaced by the song.
- The Semuda kick clip is now Opening Draft V4 in Theater.
- Theater says "Anime coming to Theater Mode soon".
- Rai: Naraku Barai (up + I), a low sweep that launches. Void Calamity is back as a defensive move (down, down-back, back + L): it sends shots
  back and breaks beams, blows and Light Judgment.
- Sports cameras (basketball, tennis, soccer): Broadcast, Bird's-eye, Close-up and POV. Press C, tap the camera button, or use the pause menu.
  Drag to pan around, scroll or pinch to zoom, V or a double tap to reset; right stick on a controller. Movement follows the view.
- Sports: sheathed swords no longer show on the court.
- Shift+P shows the performance numbers on a Mac (the pause key used to swallow it, and F3 is Mission Control there).
- Shanti: Durga's Breath is purple. AkiRa: his L move is named Bakuhatsu.

# Calamity War v1.29.2 — Aaron's corrections

Date: 2026-12-19

- Rai: Void Calamity is off his move list. up + I does Bakuhatsu: Infinite until Aaron picks the move that goes there.
- Nico: Bathynomous Slice (L) is now the special shown on his profile; it was Vulcan Strike (still on forward + L).

# Calamity War v1.29.1 — New opening, Theater

Date: 2026-12-19

- New opening (Semuda vs Rai, 5 s) plays after the splash.
- Gallery > Cut Scenes is now **Theater**. The old openings are there as Opening Draft V1, V2 and V3, each with its chapters.
- V1 and V2 play without sound: their music was a placeholder. V3 keeps Aaron's "Way Up".

# Calamity War v1.29.0 — Aaron's Battle Development Reference (Dec 18, 2026)

Date: 2026-12-19

**Bugs**
- Rai no longer sinks into the floor while charging. With a full bar, holding Charge flipped the game between "charge" and
  "stand" every frame, and his stance's built-in crouch was added again on each flip. Holding Charge on a full bar now keeps the
  power-up stance, and a stance crouch can't stack for anyone.
- Semuda's glass meter could never reach its trigger, so nobody ever turned to glass. It works now.
- "Restart" from the pause menu switched the automatic graphics step-down off.

**Jumping (camera)**
- An ordinary jump happens inside a nearly still frame. Measured over four jumps against v1.28.27: background pan speed -79%,
  zoom speed -75%, sudden changes of direction -96%.
- Settings > Video > Gentle Camera: less shake, weaker punch-in zooms, calmer jumps. On by itself if the device asks for reduced motion.
- Props between the camera and the fight disappear completely instead of hanging there as a see-through ghost.

**Performance** (numbers and method: docs/BATTLE_PERFORMANCE.md)
- No shader is built mid-fight any more (it was 6 on the first special, 7-8 a match).
- Low / Medium / High set resolution, shadows, glow, moving lights and spark density. Same fight on every preset: checked step by step.
- Auto starts at Medium on integrated graphics and phones and may go down to Low if it can't hold about 50 FPS.
- Even motion at any refresh rate; a quick tap between two slow frames still counts; sounds load before the match.

**Moves**
- Rai: Bakuhatsu is blue and gathers at the fingertip. New Bakuhatsu: Concentrate (down, down-forward, forward + L). Bakuhatsu: Infinite is an
  eruption in every direction that empties his Kani and slows him. New Void Calamity (up + I). Overflow no longer boosts his Kani.
- Nico: Vulcan Strike is a descending blade and a bright green eruption. Bathynomous Slice (Aaron's spelling) is four slices that throw light.
- Shanti: Durga's Breath hides its charge in real palm blocks; Durga's Grace is a large purple barrier; Salon added: Hair Strike (up + L),
  Hair Bind (down, down-forward, forward + L), Hair Shield (down, down-back, back + L).
- Diego: Tag Assault (I) replaces Esplanade Rush. Telekinesis throws, drops and blows up objects and never moves a person.
- AkiRa: Bakuhatsu: Concentrate (forward + I) replaces Replace Barrage there and overwhelms the Vengeance Cannon. Longer glide.
- Awar Aries: Vengeance Cannon (up + I), a massive red discharge.
- Semuda: Charm Nebula Blast is pink; Meteor Shower is real rubble; Glass Stare works on men only and turns the whole body to glass;
  regeneration happens in black dust and steam.
- Miwa: Kani: Spirit-Blade Concealment (down, up + L) replaces Steel and Wind. Fukai (forward + I) takes the air away. Tempest Fang moved to up + I.
- Daisuke: Light Judgment is a sphere nine times his height. Blade Separation (down, down-forward, forward + K). Light Judgment and Void Calamity collide.
- Rose: unchanged on purpose. What still needs Aaron: docs/MOVES_TO_CONFIRM.md

# Calamity War v0.99.1 — Fighters stand ready and breathe in Character Select

Date: 2026-12-09

- The previews now stand ready instead of slack: arms a little out and forward, elbows and knees soft, feet apart.
- They're alive the way a paused Kingdom Hearts menu is:
  - the chest and shoulders rise on each breath (in over ~40% of the cycle, out over ~60%);
  - the weight drifts from foot to foot, the hips rolling with it;
  - the head turns slightly now and then.
- Bigger fighters breathe slower (3.4 s for Rai, about 4.5 s for Diastre). Each fighter has their own timing, so two
  previews never move in sync.
- Procedural, so it works for every rigged fighter with no animation files.

# Calamity War v0.99 — Menus and fight screen matched to the target art

Date: 2026-12-09

- **Character Select (IMG_0490):**
  - Gold "CHARACTER SELECT" title with a format subtitle (1V1 SINGLE BATTLE / 3V2 TEAM BATTLE).
  - Red P1 and blue P2 sides with big P1/P2 tags, a gold-framed 7-column roster grid, READY-style select buttons and a
    controller-hint bar (Confirm, Back, Random, Options).
  - Info card for the fighter being picked or hovered: name, title, age, style, special, five segmented stat bars and
    bio, all from characters.json.
  - Fighters stand neutral (rest pose, breathing, blades hanging at the side), not in a fight stance.
  - Both previews share one scale framed to the taller fighter, so a pair stays proportional and a lone pick fills its
    panel.
  - Hovering a card previews that fighter, loading only that model.
  - The colour picker is hidden for rigged models, since palettes only recolour the 2.5D art for now.
- **Battle Mode (IMG_0489):** Battle Type, P1/P2 Team Size, VS silhouettes with the 1v1-3v3 matchup grid, P1/P2
  Control (Player / CPU / Online), CPU Difficulty (only when a CPU plays), Randomize Match, Back and Continue. It drives
  the same setup state as before.
- **Settings (IMG_0491):** Gameplay, Audio, Video and Accessibility tabs, with arrow toggles, styled dropdowns and a
  purple volume slider. The existing controls are moved into the tabs, so saved settings and listeners are unchanged.
  - No Controls tab yet: there's no button remapping behind it.
  - Only one volume: the game has a single volume.
- **Fight screen (IMG_0488):**
  - Closer, lower camera: the fighters fill about three quarters of the frame, with feet low and heads clear of the HUD.
  - Ornate gold timer, red PLAYER 1 / blue PLAYER 2 labels with Cinzel names, and a big red combo counter with italic
    HITS and damage.
  - "FIRST STRIKE!" on the first clean hit of each round.
  - Settings and pause buttons in the top-right corner.
- **Not copied from the mockups (canon):**
  - The fighter labelled "Rai" has Nico's blue dreads.
  - Rai's mock bio ("Son of Malachai and Nyla") isn't canon.
  - "Goro Voss" and a playable Dante Aries.
  - The rank/XP badge (no system behind it).

# Calamity War v0.98 — Real models from the first frame, in-engine heights, Diastre fixed

Date: 2026-12-09

- **No more stand-ins:**
  - The VS screen holds its 3-2-1 until every rigged body in the match is downloaded and its textures are on the GPU:
    both teams, the bench and transformation forms. Shaders compile before the arena's first frame.
  - The arena opens with the real models drawn. Checked on cold starts and rematches: Rai/Nico, Rai/Diastre (both
    sides) and a 3v3 with all forms.
  - A slow connection shows "LOADING FIGHTERS n / m". A failure names the fighter and the reason (fighter, variant,
    path and reason are also logged), with Retry and Back.
- **Character select shows the real 3D fighters:**
  - Facing inward, at the same scale as the fight, with a fixed camera so heights compare.
  - Until a model is ready, you see the fighter's card with a "LOADING 3D" badge, never the mannequin. Switching fast
    never shows the previous fighter.
  - Only previewed and picked fighters load (highlighted ones first), not the whole roster.
- **Loading order:** a small priority queue (3 at once) puts base bodies ahead of transformation forms.
  Before, Rai's two forms competed with Diastre's body, which is why Diastre stayed a stand-in.
- **Heights:**
  - Models are now fitted by the head joint instead of their outline, so big hair (Diastre) no longer shrinks the body.
  - On these rigs the head joint sits at mouth level: measured at ~91% of skull height for adults and ~87.5% for
    under-14s.
  - New `tools/heights_chart.py` + `engine3d/heights.html` render the in-engine chart at fight scale (feet on one line,
    orthographic camera) and list the listed and measured heights and scale factors.
  - Listed heights marked * are estimates, not approved canon.
- **Diastre's arm:** v0.97's surface pass in `fix_weights.py` dragged his bare forearm skin toward his hips. Diastre
  now uses his clean raw weights. The surface pass is kept only for Raijin, Malachai and Goro (wide sleeves), and
  everyone else is back on the v3 cleanup.
- **Late-loading models** are now centred on their own fighter. Before, a model that attached after the fighter had
  moved was centred in world space.

# Calamity War v0.97 — Third batch, transformation models, three Rais, training dummies

Date: 2026-12-09

- **14 more characters fight as rigged 3D models:** Rose, Roger, Rikku, Raijin, Nox Aries, Pierre, Dammo, Yuta,
  Shinichi, Seccla Aries, Diastre and the Fortress Guard, plus the shadow and stationary training dummies.
  - The Ninja Fortress Guard is the same model as the ninja training dummy, so both use it.
- **Transformations swap to the transformed model:**
  - Rai: Overflow Level 1, then Overflow Level 2: Dark Impulse;
  - Diego: Overflow Level 2: Dark Esplanade;
  - Malachai: Overflow Level 3: Pitch Black;
  - Adrian: Elemental Black;
  - Diastre: Liberation: Valore Lv.3.

  The new body flickers in during the build-up, takes over on release and goes back when the form ends or is cancelled.
- **Three Rais (per Amber):** the transformation input takes Rai to Overflow Level 1; the same input inside Level 1
  takes him to Level 2: Dark Impulse. The CPU uses both steps.
  - Level 1's stats are placeholders between base and Dark Impulse until Aaron sets them.
  - The visuals follow Aaron's transformation pages: Level 1 has red eyes and purple-black darkness; Dark Impulse is red.
- **Level names on the title cards:** Dark Esplanade now reads Overflow Level 2 and Pitch Black reads Overflow
  Level 3, as on Aaron's pages. The pages are saved in `assets/cutscenes/transformations/` as canon reference.
- **Training:**
  - New "Stationary" dummy: a straw post that rocks and topples as one solid piece.
  - The Dummy setting (Shadow / Ninja / Stationary) now reaches the 3D fight. Before, it always showed the shadow art.
- **`fix_weights.py` v4** adds a surface-distance pass. A sleeve is reached from its hand by walking along the arm;
  a coat panel beside the hand is only reached by going over the shoulder and down the body. Those panels now follow
  the body. This clearly improves Raijin, Malachai and Goro. Every model was re-cleaned with it.
- **Fixes:**
  - The model delivered as "Miwa" is a Rose variant (green hair, gold armour, blue cape), so Miwa keeps her 2.5D art.
  - The red-haired model from the last batch labelled "Dante" was Diastre.
- **Not installed:** Tenganisha. Tripo's auto-rig put his hand joints in the wrong place (the right hand sits at the
  knee), so he needs a re-rig in Tripo.
- **Known issues:**
  - Shinichi's coat and the shadow dummy's cloak still throw a sheet when the arms go fully up.
  - The training dummies' fingers are slightly off.
- **Checked:** transformation swaps for all five forms; Rai base → L1 → L2 → no third step; all three dummies in
  training; two 3v3 fights with the 12 new fighters (correct facing, no page errors); menu regression.

# Calamity War v0.96 — Rigged 3D fighters (second batch)

Date: 2026-12-09

- Eleven more playable characters now fight as Amber's rigged Tripo models: Michelle, Nikki, Miwa, Mani, Machai,
  Mammon, Goro, Mahje, Malachai, Diego and Awar Aries. With v0.95's nine, 20 playable fighters are now real 3D.
- Danpen (Tokei and Shikake) models are installed but stay locked, as before.
- Esther's model is stored for story/cutscene use only; she is still not playable.
- `fix_weights.py` v3: besides the radius check, it now rebinds anything hanging below the fingertips or rising
  above the shoulders that was tied to the arms (coat tails, skirts, collar flaps, hair). All 20 models (and
  Semuda's ponytail alternate) were re-cleaned with it.
- Known issue: Malachai's and Goro's wide sleeves still stretch into sheets when their arms are high. Better than
  the raw rig, but they need a short weight touch-up in Blender for a clean result.
- Not installed, waiting on Aaron: the rigged red-haired shirtless man and the unrigged armoured man in the flame
  cape (both labelled Dante; neither matches Dante's card). Miwa's model has green hair; her card shows dark
  blue-black, so that's flagged too.
- Checked: two full 3v3 fights (Southern Ridge, forest) with all 12 new fighters tagging in and out, facing the
  opponent, no page errors; menu regression passes.

# Calamity War v0.95 — Rigged 3D fighters (first nine)

Date: 2026-12-09

- Nine characters now fight as rigged 3D models made in Tripo: Adrian, Rai, Nico, Shanti, Akila, Akira, Daisuke,
  Baburu and Semuda (story look, loose locs). Semuda's ponytail alternate is installed but not wired to the roster yet.
  They use the existing moves (retargeted onto each model's Mixamo skeleton), canon heights, opponent facing,
  weapons, tag-ins and the 3v3 flow. Every other character keeps their 2.5D art.
- FBX exports were converted to GLB in the browser with Three.js (textures embedded, capped at 2K; 5–9 MB per
  character).
- New `tools/mesh3d/fix_weights.py`: Tripo's auto-rig binds long coats, drapes, loincloths and hair to the arms when
  they hang next to the hands in the rest pose, so they flew up with the arms (Adrian's coat became a "slab" in his
  guard). The tool rebinds those parts to the torso, hips and head; sleeves and gloves still follow the arms.
  Applied to all nine.
- 3D fighter lighting: a soft fill from the model's own colours plus a rim light in each stage's rim colour, so dark
  outfits read under night stages, like the 2.5D art's rim light.
- Effects: heavy hits now throw a flat ground ring instead of an upright "dome", which was covering fighters in busy
  fights. Crater rubble is darker and smaller.
- Esther is a story/cutscene character only (per Aaron): removed from the roster and every pick path.

# Calamity War v0.94 — Environment pilot (Southern Ridge Gate + forest), destruction, blood stains, battle damage

Date: 2026-12-08

- New stage kits (`engine3d/stagekit.js`) for the two pilot stages:
  - terrain with elevation (cliffs, rolling ground, distant ridges), using the same ground texture as the combat floor
    so there's no seam;
  - instanced vegetation: pines with layered needle tiers; tall forest trees with branches and foliage cards; ferns,
    bushes and grass that sway in the wind and part around the fighters;
  - sculpted rock formations;
  - generated normal and roughness maps for ground, bark and rock;
  - fog toned to each card's night sky, and a horizon haze that blends the terrain into the painted backdrop;
  - fallen logs and stumps in the forest.

  Anything between the camera and the fighters dissolves, so nothing hides a fighter. The forest gets the card's dirt
  road running away behind the fighters. The stage carousel's live preview builds the same kit.
- Destruction foundation (`engine3d/destruction.js`):
  - The arena keeps its damage for the whole match: cracks, craters with real rubble rims, scorch marks.
  - Knocking a fighter into the arena edge breaks what's behind them (trees fall from the stump, rocks shatter into
    chunks that stay, lanterns topple and go dark).
  - States: intact → light → heavy → devastated. Devastated is reserved for abilities Aaron approves; the
    CALAMITY_APPROVED list starts empty.
- Blood stains: painted splatter shapes (pools, directional splashes, satellite drops). Glossy when fresh, then they
  dry darker and matte. Stretched in the direction the drop flew, thinner on wet floors, and kept across rounds.
- Battle damage: fighters' art picks up grime, scuffs and darkening as health drops, plus a few small cuts when blood
  is on.
- Settings → Graphics quality (Low / Medium / High). Distant trees use a light LOD mesh. `?fps=1` shows FPS, draw
  calls and triangles for testing on real hardware.
- Docs: `docs/ENVIRONMENT_ROADMAP.md` (kit structure, destruction design, performance numbers, engine evaluation for
  Steam) and `docs/environment_asset_requests.csv` (asset manifest for ChatGPT and Codex).

# Calamity War v0.93 — Dante faces the right way (and uses his own art)

Date: 2026-12-08

- Dante Aries now fights with his own art: the bearded greatsword warlord that matches his select card, portrait and
  VS art. The 3D engine had been loading the fighters/dante_aries/ folder, which holds a spear fighter in Awar
  Aries' design (same spear, coat and red flames as Awar's set), mislabeled in the source pack and drawn facing the
  other way. That is why Dante looked like he faced the wrong direction.
- Round intro camera: the opening swing starts off to the side instead of from behind a fighter, so big characters
  like Dante no longer fill the screen with their back before ROUND 1.

# Calamity War v0.92 — Story handoff, countdown, Southern Ridge Gate, readable combat (Shun's first milestone)

Date: 2026-12-08

- Mission Select lists every story fight in manga order, built from the same records as the briefing, VS card and
  fight. Each card says who you play, who you face and where (e.g. "You play Rai & Diego · vs Diastre · Valdore
  Nightmare Forest"). Start Full Story still assigns each mission's canon fighter; there is no global character pick.
- VS countdown: one live numeral at a time at about half the old size, below the VS mark, clear of the portraits and
  the stage label. Round 1 now goes from the cut to ROUND 1 and FIGHT! in about 1.75 s instead of 2.8 s. Input and
  the round timer start on the FIGHT! frame (verified: the timer holds until FIGHT! and counts from the next frame).
- Fight camera: the round intro no longer flips sides partway through. P1 is always on the left when FIGHT! is called.
- Southern Ridge Gate matches its stage card: warm packed-dirt ground with pebbles and cracks, a flagstone path
  winding from the clearing up to a stone arch gate, small stone lanterns lighting the path, a cliff of layered rock,
  flat-topped pines, cool moon rim light and blue mist. The blue rim lights no longer bleach the floor grey.
- Combat reads (blade vs fist, guard vs clean vs heavy):
  - Blade hits: a cut line with metal sparks along it. Fist hits: a radial impact burst and a compression ring.
  - Guard: a blue hex shield flash with sparks thrown back at the attacker; blade blocks ring higher. Never blood.
  - Whiff: a faint air-cut where the attack missed.
  - Heavy damage: ground shockwave, debris, a white impact flash and speed lines.
  - Blood only backs up a solid hit (clean blade cuts; heavy or counter fist hits) and leaves fewer floor splats.
  - Dust is soft, billowing puffs instead of solid discs.
- Fixed: every normal attack was firing a KANI push-wave effect (dome rings, camera shake, heavy-hit sound) because
  normals store their knockback in the same field name. Visual only, no gameplay change.
- Transformation is discoverable: when a human player's fighter has the KANI for their form, a pulsing prompt above
  the KANI meter shows the input and the form ("↓ + I · DARK IMPULSE"). It reads the form name from the kit, so it
  works for every character with a canon transformation.
- Tag-ins and KO replacements enter facing the opponent (they used to copy the outgoing fighter's facing).
- QA hook: `window.CWVersusBeat` slows the VS count for screenshots.

# Calamity War v0.91 — Secondary Motion, Character Physics and Animation Clips (ready for the Tripo models)

Date: 2026-12-08

- New `engine3d/secondary.js`: real-time spring physics for rigged 3D fighters (hair, locs and braids, coats,
  capes, skirts, sashes, scarves, earrings, chains). Strands carry their own momentum when running and jumping, and
  get an extra jolt on landings, attack swings, dashes and hits. Collision capsules on the head, torso, arms and legs
  keep hair and cloth out of the body. Stiffness, damping, gravity and swing limits can be tuned per character and
  per bone.
- Chest physics: subtle, hard-capped, and only for canonically confirmed adult women (Miwa, Rose, Baburu, Mahje,
  Esther). It is enforced in code, so config files can't turn it on for anyone else. Semuda, Rikku, Nikki and
  Michelle stay locked until the creator confirms their ages. It is never applied to minors.
- New `engine3d/motion3d.js`: when a model carries animation clips, the fighter plays them per state (idle, walk,
  dash, jump, guard, light, heavy, special, throw, charge, hurt, knockback, KO, get-up, victory, intro). Attack clips
  are stretched to the move's frame data, so timing and balance don't change. States without a clip keep the
  procedural moves.
- Settings: "Character physics" Off / Subtle / Normal / Full.
- `docs/SECONDARY_MOTION.md`: the bone-naming contract for Codex/Blender (SM_Hair_, SM_Cloth_, SM_Acc_, SM_Band_,
  sockets), skin-weight guidance, clip naming, the age-gate policy, and a per-character table generated from canon
  data. `assets/models3d/physics.json` holds the tuning (generated by `tools/mesh3d/physics_config.mjs`).
- `engine3d/physics-test.html`: drop in any GLB and watch its secondary bones through idle, run, stop, jump, land and
  hit.

# Calamity War v0.90 — Forged Health Bars

Date: 2026-12-08

- Health bars rebuilt: angled forged-gold frames with blade end caps, engraved liquid-metal fill, a glint that travels
  along the bar, and a jewel at the inner end in each player's colour (red / blue). HP shows as "current / max" above
  the bar, like the target screenshot. The timer now sits between the two bars.
- Damage reads instantly: the bar flashes white and shakes on every hit, and the red damage trail holds for a beat
  before draining, so you can see how much a combo took. Healing sweeps green.
- Below 25%: the frame pulses red like a heartbeat, the jewel throbs and the portrait frame turns red. At KO the
  portrait greys out.
- Rai's and Nico's art no longer has a pale halo around the edges (leftover sheet background removed from soft edges).

# Calamity War v0.89 — Ready for Rigged 3D Models (Tripo / Meshy / Rodin)

Date: 2026-12-08

- The engine now loads rigged 3D characters (GLB) from any of the AI 3D tools or an artist. The game's own fighter
  skeleton keeps doing all the animation, and each frame the model's bones are aimed along it, so every existing move,
  reaction, dodge, special and transformation works on day one. The model's bone names, proportions and rest pose don't
  have to match ours (Mixamo, Tripo, Meshy, Rodin, Blender and VRM naming are recognized).
- Models are scaled to canon height, feet on the floor. Weapons ride on the model's hands.
- To add one: put it in assets/models3d/<id>/<id>.glb and list it in assets/models3d/index.json, e.g.
  "rai": { "enabled": true, "glb": "rai/rai.glb", "yaw": 0 }. A rigged model takes priority over the art.
- Test without installing: open the game with ?glb=rai:path/to/file.glb
- engine3d/glb-test.html shows a model in several poses for a quick check.
- tools/mesh3d/views.py can export each turnaround as four clean view images for multi-view 3D generation.

# Calamity War v0.88 — Dammo Reveal

Date: 2026-12-08

- Dammo's creator-approved reveal (Cinematics Batch 01, 8 seconds, original audio) is in Gallery → Cut Scenes under a new
  CINEMATICS row. Tap, Enter or Esc closes it. Opening V1 is unchanged; the reveal is kept ready for Opening V2.
- Dammo's fallback fighter model is broader-shouldered to match the reveal (blond spiked hair, sunglasses, dark suit
  were already in place). He has no fight art yet.

# Calamity War v0.87 — Closer to the Target Look

Date: 2026-12-08

- Detailed character art is the default again. The experimental 3D Rai/Nico models stay available behind a Settings
  switch ("Experimental 3D models"), because silhouette-rebuilt 3D can't reach the target's level of detail.
- Fighters fill most of the screen height (camera much closer, eye-level), like the target screenshot.
- Wet stages reflect the fighters in the floor, fading away from the feet.
- Rain falls through the Stone Corridor and Fortress Courtyard.
- HUD after the target screenshot: stage name under the timer, KANI LEVEL meters in the bottom corners (purple for
  Player 1, blue for Player 2) with big diamond level counters, and the Calamity War logo at the bottom centre.
  The controls line fades away after the first few seconds.

# Calamity War v0.86 — Real 3D Rai and Nico, New Fight HUD

Date: 2026-12-08

## v1.47.2 — Ages, bios and leftover wording

- Ages now match Amber's list: Mahje 32, Miwa 21, Rose 16, Mani 11.
- Developer notes that had ended up in character bios are gone.
- Sports, difficulty, language and map text no longer say prototype, placeholder or QA, in all three languages.

## v1.47.1 — Pick a dance stage like a battle stage

- Dance Battle and Freestyle: the stage step shows one big stage at a time. Use the arrows, swipe, tap a small picture, or hit Random (Amber).

## v1.47.0 — Kickball, and basketball from 1v1 to 5v5

- **Kickball** (Aaron: 6v6, normal rules plus superpowers): three innings, strikes, balls, fouls, walks, caught flies, forced outs, tags, pegging runners, home runs. Kick, run the bases, pitch and field. E is a power kick, power pitch, burst of speed or field power; R transforms. Red is the manga's kickball six.
- **Basketball** is 1v1, 2v2, 3v3, 4v4, 5v5 or anything between, like 2v4. L or Q (LB on a controller, PASS on a phone) passes where you aim, and switches defender without the ball.
- Both have a new team picker: pick a card for every spot on both sides.
- **Walking and running in every sport** (Amber): dribblers move on real walking and running legs, players turn and run instead of shuffling sideways at speed, steps match each body's height, and the legs keep the right pace on phones that draw fewer pictures a second.
- Versus and HUD pictures: 17 characters had hair or clothes erased with the background (Mahje, Nikki, Shanti, Esther, Machai, Michelle, Awar, Dante, Goro, Mammon, Pierre, Miwa, Raijin, Semuda, Rikku and both Danpens). All re-cut from their card art (Amber).

## v1.46.5 — No more double-tap zoom on phones

- Tapping twice quickly no longer zooms the page in, in menus or in a match, and a pinch no longer zooms the page mid-match (Amber and Aaron).
- Fortress Roof: the stone battlement no longer blocks the view when the camera swings outside it (Aaron).
- Ready for Cloudflare: `wrangler.jsonc` and `cloudflare/worker.js` let the free Cloudflare plan host the whole game from this repository.

## v1.46.4 — Sound in the cutscene videos

- The anime cutscenes play with their music again in Safari (Aaron). If a browser still refuses sound, a TAP FOR SOUND button shows, and the first tap turns the sound on instead of skipping the scene.

## v1.46.3 — Music

- Music (Aaron): songs play again in browsers that refuse a song started without a tap (Safari). The game uses one music player, unlocked by the first tap or key, and restarts the song whenever something stops it.

## v1.46.2 — Lag fix, the Kekkushin

- Lag (Aaron): v1.46.0 forgot the graphics level a computer had already settled on, and stopped lowering it when one step wasn't enough. Computers get their old level back and keep stepping down until the fight is smooth.
- Pressing Enter on the VS screen while fighters are still loading no longer opens the fight with black stand-in bodies.
- The Kekkushin faces his opponent when he stands still (First Lesson): his idle had been recorded facing backwards. Shanti and Semuda's crouch used the same one. Any body that arrives during a fight now faces the right way.
- Nox is back to the skin tone in his art: people from the Aries Kingdom come in different skin tones (Amber).
- The Kekkushin can be picked in Calamity Sports and in the Dance Studio.

## v1.46.1 — Online battle, phone memory, Danpen

- Online battle: both players load every fighter first and start together, so nobody sees stand-in bodies. Each side sends less, and a slow line skips pictures instead of queueing them. Two different versions of the game are told to refresh.
- Phones: only the current match stays in memory (fighters, animations, the menu's 3D view), with fighter textures at 1024. The page used to grow with every fight until the browser restarted it.
- Story, Mission 18: Rai vs Diego, Rai vs Diego II, Rai and Diego vs Danpen Tokei (new), Rai and Diego vs Diastre, then all three transformed. Diastre is at his most aggressive in the last one, on every difficulty. Older saves keep their place.
- Nico: his fists close round the hilts, and his blades point forward when he runs, never back along his arms.
- Shadow decoys look like the fighter who made them.
- Character Roster: the cards no longer stack on top of each other on iPhone.
- New top difficulty, Crazy ahh mf, for versus, story and training: x1.8 health, x1.65 damage, and the quickest, most aggressive CPU.
- Nox and Pierre have brown skin like the rest of the Aries Kingdom: both 3D fighters, Pierre's Sports version, and Nox's portrait and card.
- Fighters can't turn black on iPhone when the browser runs out of room for pictures: they take far less of it.
- Phone screens: Settings has its tabs along the top and uses the full width, the Gallery and Stage Gallery are tidied up, and victory lines show above the buttons.

## v1.46.0 — Best of three in Story, a meaner Dammo, the ambush

- Music in the Dammo scenes (Aaron): the live copy of The Fall of the Fortress had no sound track, so the music died half way through the overflow scenes. It has its song now.
- The Dammo videos are cut into pieces that play where they happen (Amber, Aaron). Before the Mission 09 fight: the shadows attack. After it: the brawl and the transformation, then Shanti and Nico confront Dammo on the roof, Rai's dream, and his overflow awakening, which runs into the Mission 10 fight. After that: giant Dammo and the fall of the fortress. Theater keeps the full versions and adds Shanti and Nico vs Dammo.
- New video, Shanti vs Semuda: plays after that fight in Mission 08 and unlocks in Theater once you beat her.
- Rai and Nico fight every trainer (Amber): Raijin, Mahje, Machai, Adrian, Granny Esther (new fight, Day 20) and Shanti. Trainers fight at Hard level or above, even on Easy.
- Sudden death (Amber): a drawn round goes to nobody. Still level after the last round: both fighters start on a sliver of health with no clock. A double K.O. is a draw.
- Mahje makes a pink bubble, not a wall (Aaron). It moves with her, keeps the other fighter out on every side and stops shots. Barrier Dome, Fortress and Prison are pink bubbles too.
- A card before the opening movie, and the first section of the credits, say that AI was used to create the game and that the original story and character designs were created by a human. Finishing the story opens the credits.
- All 37 songs can be played in Dance Battle and Freestyle.
- Phone: story characters stand above the text box, long titles fit, a sharper picture, no leaves or grass over the camera, and a side step you can see.
- Dammo and the Kekkushin use Aaron's front-facing art. Nico holds his swords in his fists. Vulcan Strike is Nico's in the story text.
- Story fights are best 2 out of 3 (Aaron). The Mission 00 lesson stays one round.
- New story fight in Mission 17 (Aaron): Nico and Michelle against three ambushers, right before Nico vs Diastre. Older saves keep their place.
- Dammo is harder (Aaron). Mission 10: health x2.1 (was 1.6), damage x1.5 (was 1.25), and he fights two difficulty levels up, attacking and blocking more. Mission 09: health x1.25, damage x1.15, one level up.
- Faces (Amber's picks, Dec 24 2026): one face per character, worn by both the fighter and the Sports version, with six shape keys (blink, shout, smile, anger, pain, surprise). Fighter face kept: Rai, Mahje, Rikku, Daisuke, Baburu, Pierre, Machai, Michelle. Sports face kept: Shanti, Nikki, Esther, Adrian, Diego, Yuta, Akila, Shinichi. New faces also for Roger, Mani, Nox, Awar and Seccla. Sports skin and hair colours follow the fighter.
- Daisuke: redone from his select card (thick straight brows, bigger brown eyes). Yuta smoothed. Machai: rounder jaw, real lips, and his own head on the Sports body.
- Semuda: heavier lids, smoky shadow, blue eyes without the orange glare, full wine lips. The same in loose locs, ponytail and Sports.
- Smooth faces with real profiles (Amber: "they looked better when you smoothed out their faces, but I still want them to have noses"): clean skin as before, plus a sculpted nose, lips and chin on every character, visible from the side. Earlier drafts of this version (never live) were flat, or rough.
- Same heads (Amber): the 18 characters with a Sports version now wear the fighter's actual head there: skull, jaw, ears, hair and hair joints are cut from the fighter model and set on the Sports body (tools/mesh3d/same_head.py). Before, only the painted face matched. Fighter heads were narrowed or widened to the picked Sports face for Shanti, Nikki, Adrian, Diego, Yuta, Akila and Shinichi.
- New: Sports Michelle (her head on Shanti's team-kit body). Before, she played in her fighting clothes.
- Nico, Akira, Tenganisha, Dammo, Goro, Malachai, Raijin, Mammon, Dante, Diastre, Miwa, Rose and all transformed forms are unchanged.

## v1.45.0 — The fortress roof, and faces you can see

- New stage: Fortress Roof. Built from Aaron's Dammo scenes (tools/roof_plate.py): wet stone, battlements, purple torches, rain, and purple lightning behind the castle. In Versus, and in the story for Mission 10. A big slam can drop the fight into the Purple Torch Hall; going over the wall lands in the courtyard. Lightning is off for anyone whose device asks for less motion.
- The Fall of the Fortress now plays Aaron's Indestructible Evil, continuing from where Dammo Transforms leaves off.
- Akira, Awar, Seccla, Pierre and Esther hold their heads up in their fighting stances (Yuta and Adrian a little). They stared at the floor, so hair hid their faces.
- Esther: the blue placeholder guitar that went through her face is gone. In Aaron's art her hands are empty.

## v1.44.3 — Shinichi's face, Tenganisha's long hair, the fall of the fortress

- Shinichi: a new smooth face behind his bangs, close to Aaron's drawing. Healthy skin, brown eyes, straight mouth, shorter nose, chin level.
- Shinichi and Tenganisha: eyes and brows traced line by line from Aaron's character art. Earlier drafts (never live) were guessed shapes, and one was a narrow, slanted stereotype.
- Tenganisha: hair down to the middle of his back, from Aaron's art. It swings, rests on his coat, and goes with his head when he comes apart. Same in Story mode.
- New anime scene: The Fall of the Fortress (Rai and Nico vs giant Dammo). In Theater, and in the story right after the Mission 10 fight. Silent: its music was not ours to use.

## v1.44.2 - Tenganisha's eyebrows, Shinichi's face
- Tenganisha: two separate, shaped eyebrows instead of one dark slab running into his eyelids; clean lids and no smudge under the eye.
- Shinichi: his whole face is repainted from his character art (brown eyes, sharp brows, nose, mouth, even skin with no wet shine), and he holds his head up. His stance had his chin on his chest, so his hair hid his face.

## v1.44.1 - Tenganisha's eyes
- Tenganisha has real eyes: amber irises, clear whites and a heavy dark lid, from Aaron's manga (chapter 13). They were grey smudges. They have their own sharp patch of texture (tools/mesh3d/paint_face.py).
- Story mode's Tenganisha (called 'handler' there) now loads the same 3D model as everywhere else, and comes apart like he should.

## v1.44.0 - Transformations are a whole sequence, and Aaron's 16 new songs
- **Transformations, shot from the manga** (all 11 forms): the first one in a match plays Aaron's own pages panel by panel (engine3d/tfboards.js): his shots, in his order. Pictures only: no words on screen. Sources: the six transformation pages, and chapters 14 (Roger), 15 (Tenganisha), 17 (Semuda), 19 (Dammo) and 21 (Mammon). About 7 to 9 seconds; tap or J / K to skip; later ones in the same match take under 3.
- The darkness cracks across the skin and takes the body, from one side for Rai's Dark Impulse. The ink storm behind changes colour with the panel: Adrian's water, fire, earth and air, then all four turning together; Malachai's and Adrian's sigil lights up; Diastre gets his halo.
- Each body acts the panel: head down, clutching the head, roaring, an open hand to the reader, Dammo on all fours. It never stops moving: every pose runs into the next, straight through the change.
- **Mammon's sword** no longer passes through his body for long: the blade turns about his grip to clear his trunk. Dante Aries has the same fix.
- **Mammon and Diastre no longer stretch**: capes, hair and skin follow the right bones (tools/mesh3d/settle_weights.py), a few triangles that joined cape to boots or hair to arms are gone, and their trunks bend far less.
- Online matches keep the short version so both players stay in step.
- **Battle Mode music**: 11 new songs (17 in all): AmPm Inferno, -3, TDFW, AmPm Trap...almost, Vibes, Diamonds, Not a Drill, Neck Tie Ball, Somethinn, Acoustic, Guitar Instrumental. Settings > Fight music picks one or shuffles them all.
- **Menus**: wake up (Battle Mode menu), fresh flight (Calamity Sports selection), yea (Dance Studio selection).
- **Phones**: side step buttons over the stick (up = away from you, down = closer). There was no side step on touch before. The tutorial names the on-screen buttons.
- **Team picks**: a fighter standing in on an unpicked slot (often Shanti) could not be chosen. Now only real picks block.
- **Story**: Indestructible Evil on the villain scenes and both Rai vs Dammo edits; titi (Sad Memory) on the flashbacks.

## v1.43.0 - Every step, dash and grab, and winners who put the sword away
- Quick steps, charges, grabs, leaps, flying strikes and roars now use motion captures (Amber's Magic Locomotion, Great Sword, Creature and Free Test packs plus takes already in the game).
- Sword winners (Adrian, Shinichi, Mani, Diego, Pierre, Rikku) sheathe the sword after the fight.
- New entrances: Raijin, Dammo, Seccla, Kekkushin and Malachai wave the opponent off; Rikku, Michelle, Nox and Yuta show off; Mammon roars.
- Goro swings the club on every punch, kick button and special (Amber).
- Charges run: the legs drive while the shoulder, claw or horns go in. Diastre's rush is a running claw, Yuta cuts down as he vaults.
- Hair physics: long hair no longer shakes or snaps. Being pushed out of the body used to count as speed, so strands on Diastre, Mammon, Shinichi, Pierre, Dante, Nikki, Tenganisha, Baburu and Rai's headband never settled.
- Roars stay tall (Mammon used to squash down to half his height).
- Dance Studio: eight new breaking moves (Footwork, Swipes, Freezes, Throwdown).
- Online: the host now sees when a friend is trying to get in, both players are told what to do if a network blocks the match, and the relay is also tried over TCP.
- **Every special has its own motion (Amber).** 418 entries, one per move, in `tools/signatures.py`: which capture carries the body, how the
  arms wind up and where they end, the lean, the turn, where the blade points. Before, 81 moves shared one power-up and 39 one palm blast.
  Each super throws its own string and finisher. Still shared: the transformation build-up, and dodge or teleport steps.
- New captures: `gs_plunge`, `ss_plunge`, `flex`, `toss`, `jump_slam`. After editing the table run `python3 tools/signatures.py`.
- **Roger's spikes (Aaron's video):** spikes grow from his back, burst out of him, run through the opponent and rain from above; tendrils in Overflow. They stay
  inside him until he uses a spike move or charges Kani (Amber).
  New special **Spike Rain** (up + L). New file `engine3d/spikes.js`.
- **Tenganisha (Aaron's video):** purple smoke ties every loose piece to him, Unnatural Assault bursts into a ring of limbs, and a new special
  **Creeping Hand** (down + L, block it low). Twisted Kick moves from down to up + L. In Story he now has his real moves (he had generic ones).
- **Theater:** eight of Aaron's videos under Cinematics. Each has a song from the Calamity War soundtrack (Aaron): Whooohoowhooooh, Hood
  Rat Bass, Hit, Storm, Choir, Misunderstood, Tell Kinn. **Story:** six of them play after their fights (skippable). Flashback look, Nico's backstory
  as a flashback; Kigen's and Diego's memories use it too. Scene fields: `film`, `back` / `backOf`, `flash` (game.js). Story saves are unaffected.
- **Mahje** rebuilt from her art sheet: low planted stance, open palms, high kick, leaping slam.
- **Real button strings (everyone):** J J J J is left, right, hook, uppercut; K K K is three heavy hits. Each hit gets a beat to land
  before the next. The first and second K now stagger; the third K is the one that knocks away.
- **Goro** swings left, right, then down. **Mammon** idles with the sword low, slashes left and right and chops down; Savage Roar
  drives the sword into the ground. **D'Astre** alternates hooks and claws, runs low like an animal in Predator Rush and lands it shoulder first.
- Club swings, claws and tackles are no longer bent into a straight-arm punch at impact.
- New file: `assets/anim/clips/mixamo/move/beast_run.fbx`.

## v1.42.0 - Real swordplay, real supers
- 30 new motion captures (Amber's Great Sword, Sword and Shield and Creature packs, plus the outward slash). The blade now follows the performer's own grip.
- Every sword fighter has their own mix: Adrian two-handed, Shinichi draw cuts, Mani spins and leaps, Diego low running cuts, Miwa turning cuts, Awar big one-handed cuts, Rose fencing thrusts, Pierre spinning combinations, Baburu knightly great-sword cuts, Nico leaping twin cuts, Yuta and Rikku crouching lunges.
- Goro, Dante, Mammon and Diastre have their own heavy strings; the beasts swipe, leap and roar.
- Multi-hit supers no longer jog in place: every fighter throws a string of their own strikes, each landing on a hit.
- Blasts, parries, power-ups and rising attacks use captures instead of hand-set poses.
- Miwa, Rose, Baburu, Mammon and Dante stand ready with the sword up, and guard with it (except where noted in library.json).
- Looks only: damage, reach and frame data are unchanged.

## v1.41.1 - The party link works again
- Battle Mode > Player 2 > ONLINE now opens the room screen. Since the v0.99 Battle Mode redesign it only lit up, and Continue started a same-screen fight, so nobody could reach Create Room from the menus.
- New "PLAY A FRIEND ONLINE" button at the top of Battle Mode, on phones and computers.
- New shortcut link: add ?online to the game's address to open a fresh room straight away.

## v1.41.0 - Nico's katanas, Awar's lasers (2026-12-22)
- Nico (Aaron: he looked like Wolverine): two full-length katanas in his hands the whole fight, handle and guard showing, held as on docs/reference_pack_2026-12-07/nico/combat_poses. Low and forward when ready, trailing when he moves, crossed on block. His light attacks, launcher and heavy are sword moves; kicks and capoeira stay. This replaces the v1.22 pop-out blades (kits.js / characters3d.js say how to bring them back).
- Awar (Amber: "make Awar's gun go pew pew"): the pistol shoots red laser bolts with a muzzle flash, recoil and its own sounds (laser, laser_heavy; tools/audio/build_laser.py). He aims with the hand that holds the gun; he used to throw a right punch while the left hand fired. Damage and timing are unchanged.

## v1.40.0 - Sword fighting (2026-12-22)
- Sword fighters use captured cuts instead of hand-posed slashes: forehand, full-body backhand, two-handed heavy swing, plus a lunging stab (straight-right capture) and a rising slash (uppercut capture, the launcher). Library ids sword_forehand / backhand / heavy / thrust / rise; the "cut" key tells swordCut (animlib.js) how to lay the blade into the swing.
- The blade points where the cut goes. It used to copy the hidden procedural hand and stood upright through every slash.
- Weapons stay in the hand: they are re-seated after everything that moves the arm (the hilt drifted up to 75 cm on a fast swing, now a constant 5 cm).
- Overhead smashes (Goro, Diastre, Dante, Machai) use the two-handed swing. Nico keeps his own moves with his blades in.
- Sword hit flashes are shorter and dimmer. Frame data, reach and damage are unchanged.

## v1.39.0 - Phones, song previews, hit impact (2026-12-21)
- Phones, upright and sideways: new layouts for Battle Mode, Character Select, Battle Stage, dance setup, Freestyle and the fight screen. Start Dancing is always in reach. Touch buttons say what they do; keyboard hints are hidden on touch.
- The game never drops to the old 2D fighter by itself. If a 3D file fails to download it retries once, then shows Try Again / Back.
- Every script and stylesheet carries the version, and an open page updates itself from version.json, so old and new files can't mix. Stamp each release with `python3 tools/stamp_version.py vX.Y.Z`.
- Song previews: tap a song to hear 25 seconds from a third of the way in, tap again to stop.
- Dance Battle on touch: tap hint and a pause button.
- Hit impact: heavier freeze on heavy hits, the victim reacts along the blow, a firm camera push instead of random shake. Moves blend with their momentum.
- Body movement, every fighter (Amber: "like a 5 year old playing with action figures"): the capture transfer dropped the shoulder twist, collarbones, head turn and weight shift; all four are back (engine3d/animlib.js applyDirPose). Shared strikes play the strike itself instead of a whole take squeezed into the frame data. strikeLayer adds the load, drive, full extension and settle; plantFeet keeps the feet down. Looks only: hit frames, reach and damage are unchanged. Dances, sports and paired throws keep their old transfer. Compare with ?notwist.
- Straight punches aim at the opponent's real height. The contact light and slash arcs are dimmer, so the strike is visible through the hit freeze.
- Real kicks (Amber: "no one kicks like that in a real fight"): heavy kicks are the MMA roundhouse and straight kick captures for everyone, weapon fighters included; the karate side kick is retired and nothing is layered on top of a kick. Weapon fighters also use the captured leg sweep and punches.
- Strike captures load with the fighter. They used to load on first use, so the first punch or kick of a match fell back to a stiff stand-in pose.
- Hit flashes fade in real time through the hit freeze, and heavy hits lost their white ball: you can see the strike land.
- Credits: Shun (Dot) removed; that work was ChatGPT, already credited.

## Rai and Nico are real 3D models now
- Rebuilt from their four-view turnarounds (3D Assets pack): a full 3D body for each, painted with the turnaround art from
  every side (front, profile, back), lit by the stage's real lights and casting real shadows.
- Skinned to the engine's own fighter skeleton, with joints measured from each body, so every existing animation moves
  them: stance, walking, dashing, strikes, kicks, guard, hit reactions, launches, knockdowns, specials and transformations.
- Canon heights (Rai 5'1", Nico 5'2"). Weapons use the engine's blade models (the turnarounds have none).
- Partly self-lit shading so the black outfits keep their design in dark arenas.
- Dash afterimages are glowing copies of the 3D body.
- Settings has a new switch: "3D character models". Turn it off to use the 2.5D character art instead.
  `?sprites=1` does the same for a single test.
- Every other fighter keeps the v0.84/v0.83 art until their 3D builds are checked.

## Fight HUD
- Big diamond-framed busts using the character's cut-out art (same as the VS screen), glowing in their aura colour.
- Thicker gold-framed health bars with glossy highlights and 10% tick marks.
- KANI meter: flowing energy cells with a diamond stock counter.
- Brush-lettered names and a larger round timer. Scales down on phones.

# Calamity War v0.85 — Closer Camera, Fighters Lit Into the Scene, Organic Energy

Date: 2026-12-08

## Camera
- Regular combat is framed much closer, scaled to who is fighting (two 12-year-olds sit closer than Mammon vs Dante),
  from a slightly lower, more heroic angle.
- Specials and ultimates push the camera in and lean the frame toward the attacker, then ease back out. Big hits add a
  short punch-in. Super, transformation, intro and KO camera shots are unchanged.

## Fighters belong in the stage
- Rim light: the edge of each character facing the stage's back light picks up that light's color (blue moonlight in
  the forest, red in the Red Forest), so the art reads as lit by the scene instead of pasted on.
- Contact darkening at the feet, plus a cast silhouette shadow on the floor pointing away from the key light, on top
  of the soft contact shadow.

## Energy effects
- The flat geometric rings are gone. Every shockwave (hits, blocks, counters, bounces, auras pulsing, stage breaks) is now
  a layered energy burst: a noisy front that breaks up as it expands, wisps, a soft inner glow and a hot core that
  burns out first. They are also smaller, so they no longer cover the fighters.

# Calamity War v0.84 — Rai vs Nico Visual Pilot

Date: 2026-12-08

## Rai and Nico fight as their 3D-style character art (pilot before the roster)
- Rai's and Nico's fights now use the Higgsfield 3D-style combat poses from the character expansion pack (the same
  approach as Amy, Chloe and Mia in Swipe Left to Survive). Every pose keeps the sheet's own scale and is matched to
  canon height (Rai 5'1", Nico 5'2"), feet on the ground line.
- Rai: stance, relaxed intro pose, walk, dash, sword slash, heavy overhead slash, jump, landing, knockdown, victory,
  and the purple Void Calamity charge, which only shows for Void Calamity. His other specials use the sword poses and
  KANI charge uses his stance with his blue aura.
- Nico: twin-blade stance, walk, dash, jump, light and second slash, crossed-blade guard, heavy sweep, Twin Arc special,
  recoil, knockdown, victory.
- Rai's sheet has no hit-reaction or guard art yet: those use his stance with recoil until the poses exist.
- The rest of the roster keeps the v0.83 character art until the pilot is approved.

## Facing and spacing
- Fighters always face each other: the art flips by which side of the screen the opponent is on, not the sim's
  turning angle. At point-blank range the two pictures ease apart so faces and blades stay readable (the sim is unchanged).
- Rai's headband still reads 闇 when he faces left: the mirrored art has the symbol flipped back.

## PvP palettes
- Rai (5 colourways) and Nico (8) use the colourways from their palette sheets. Only the outfit changes; skin, hair,
  eyes, jewellery, weapons and the headband stay canon.
- The battle-setup color picker lists each character's own colourways. The select previews now show the same art and
  colours the fight uses.
- Mirror matches give Player 2 a contrasting colourway. Story fights keep the canon look.

## Canon
- Rai's aura stays blue. Dark Impulse turns the aura red (as before) and now also tints his art toward red.

## Stages feel lived-in
- New detail layer: leaves and twigs (forest) or rubble and cracks (stone halls) scattered across the arena floor,
  light shafts, slow ground mist, fireflies or dust motes, and a soft out-of-focus foreground frame (foliage or dark
  column edges) for depth. Visual only: no collision changes.

## Stage breaks
- Launch someone hard into the arena edge and they smash through the wall into a connected area
  (Fortress Hall to Courtyard, Forest to Moonlit Ruins, Experiment Lab to Ruined Lab, and more). A throw slam can
  break through the floor where there's a level below (Hall or Courtyard to Stone Corridor, Airship to Southern Ridge,
  Academy to Terra Plaza).
- Debris, a shock ring, "STAGE BREAK!" or "FLOOR BREAK!", a flash wipe, then the fight continues in the new area with
  its name shown. Once per round. Off in training and online. Damage, positions and timing are untouched.

# Calamity War v0.83 — The Real Characters in the Fight

Date: 2026-12-08

## Fighters now use the character art
- Fights no longer show the stand-in practice models. 36 characters now fight as their own art: every pose from the
  character sprite sets (idle, walk forward/back, guard, light, heavy, special, jump, hurt, crouch, knockdown, victory)
  stands in the 3D arena as a camera-facing card at the character's canon height, flipped to face the opponent.
- The pose follows the fight state: wind-up, lunge on the active frames, recoil when hit, shake on block, tilt when
  launched, lying down on knockdown, victory pose at the end. Pose changes cross-fade, idle breathes, and dashes and
  dash specials leave glowing afterimages of the art itself.
- Each card is tinted by the stage's light and has a soft contact shadow. Whoever is attacking draws in front.
- Mirror matches: Player 2's copy is tinted cooler so the two are easy to tell apart.
- Fighters without art (Ambusher, Fortress Guard, Vasta, Wraith, the locked Danpen) keep the procedural model.
  Nothing is invented for them.
- The procedural rig still runs hidden underneath, so hit sparks, auras and camera shots stay in place.

## Asset honesty (Shun's item 1)
- Every fight logs which source each fighter loaded ("2.5D character art" or "procedural fallback") in the console,
  and `CW3D.assetReport()` returns the list. `?rig=1` forces the procedural models for comparison.

## Pipeline
- `tools/fighters25d/build.py` builds the sets from `assets/sprites/`. It puts every pose of a character on one
  scale, removes the five sets' flat gray backgrounds, drops stray labels, and detects facing. See its README.

# Calamity War v0.82 — Shun's Handoff, Part 3: Mission Scenes

Date: 2026-12-08

## Story scenes with talking portraits (stand-in until story videos exist)
- Story text no longer sits on a static card. Each mission plays as an illustrated scene: the location painting slowly drifts behind, character portraits slide in, and a dialogue box types out the lines.
- Everything comes from the existing story data. Narration uses each scene's `text`, dialogue uses its `line`, and the fight briefing uses the fight record (`intro`, team1/team2, stage). No new dialogue was written.
- The speaking character is lit and their name plate uses their color. Everyone else on screen dims.
- Sides are consistent: the coming fight's own side stands on the left and its opponents on the right, matching the VS screen.
- Every fight opens with a **Briefing** beat: mission title, location, both teams with a VS mark, then the intro line. It then goes straight to the VS countdown. The briefing, VS and fight all read from the same encounter record, so they can't disagree.
- Missions picked from the mission list play their briefing first. Retry after a loss still goes straight back into the fight.
- Controls: click, Enter, Space or Ⓐ to advance (the first press finishes the line), A toggles auto-play, and Esc or Ⓑ skips the whole scene. There are also on-screen MENU, SAVE, AUTO and SKIP buttons.
- Portraits and backgrounds preload before the scene starts, so nothing pops in mid-line.

## Replay from the Gallery
- Gallery → Cut Scenes now has a **Story Scenes** grid, one tile per mission chapter. Chapters you've reached can be replayed; the rest stay locked as "???".
- The Cut Scenes panel scrolls on small screens.

# Calamity War v0.81 — Shun's Handoff, Part 2: Every Arena Gets Its Own Ground

Date: 2026-12-08

## Arena foregrounds (all 16 stages)
- The gray practice platform is gone. Each stage now has its own floor, props, lighting and edge treatment, picked from a biome table in `engine3d/stage3d.js`.
- Floors are sampled from the stage painting's walkable ground, flattened and tiled seamlessly, so the arena floor matches the backdrop. Special floors: airship deck planks, the dark esplanade's jagged void disc with a cliff edge, and wet stone with puddles in the fortress, corridor and lab stages.
- Props match the location: trees, roots and grass in the forests, ruins and monoliths, torches and banners in the fortress, lanterns in the plaza and village, archery targets at the academy, deck rails and a cloud sea on the airship, chains and floating rocks on the esplanade, tanks and consoles in the labs.
- Props are kept outside the fighting ring. Anything that comes between the camera and the fighters fades out.
- Per-stage light rigs: moonlight, torchlight, blood-red, void, lab flicker. Torches and lanterns flicker. Wet floors reflect the painting through an environment map.
- Footsteps, landings and dashes kick up the right material: leaves, dust, ash, water splashes or sparks.
- An unknown stage ID logs a console warning and uses the generic biome instead of failing silently.

## Fixes found while tuning
- Bright white glare on the wet floors (hall, corridor, courtyard): it was low rim lights reflecting off the glossy floor. Rim lights were raised, and the wet floor and torch lights were toned down.
- Lab floor cyan wash: metal floor reflectivity reduced.
- Academy crash on load (props with multi-material meshes): fixed.
- Esplanade: floating rocks moved out of the ring, made smaller and darker, and they fade when they block the view.

# Calamity War v0.80 — Shun's Handoff, Part 1: Game Over, Countdown, Story Encounters, Controller Menus

Date: 2026-12-08

## Game Over: one screen
- **Art as the screen:** the defeat art is now the screen, with its painted GAME OVER and "Story Mode Defeat" and nothing drawn twice.
- **Buttons:** the three buttons are drawn live inside the art's empty frames. The art's permanently lit "Retry Battle" row was replaced with a plain one, so the red highlight bar moves with your selection (↑↓ / W S / mouse / D-pad). Enter or A picks the highlighted button, and Retry is selected by default.
- **Mission line:** shows the mission and the opponent who beat you ("MISSION 02 · Forest Ambush — Defeated by Ambusher").
- **Prompts:** the painted "Press Ⓐ" was removed and a live prompt drawn instead: keyboard keys normally, controller buttons when a pad is connected.
- **Retry:** still drops you straight back into the same fight, without replaying the scene or the versus screen.

## Versus countdown
- **One number at a time:** one large numeral slams in, 3 → 2 → 1, each with a tick sound, instead of a faded "3 · 2 · 1" row.
- **No false start:** the versus screen no longer shows FIGHT!. It wipes and cuts to the arena, where FIGHT! is called on the first frame you can act and the round timer starts (that part of the engine was already right).
- **Steady beat:** the count runs on the clock, so a slow frame can't stretch one number longer than another.
- **Preloading:** the arena's stage textures load during the count, so the cut doesn't hitch.

## Story Mode: one encounter record drives everything
- **No fighter picker:** Story Mode no longer opens a picker that showed a placeholder opponent (always Nico) and then replaced the mission's fighter with your pick, which broke canon matchups like "Shanti Alone" and "Nico vs Roger". Each mission's own data now decides who fights.
- **Versus screen for story fights:** labelled with the mission ("MISSION 02 · Forest Ambush"), built from the same record as the fight.
- **Fear Monger (Mission 15):** "Rai and Diego vs Diastre" is now actually Rai and Diego vs Diastre.
- **Characters without art:** the Ambusher and Fortress Guard get deliberate shadow silhouettes with glowing eye slits. Vasta, a named character with no portrait yet, gets a neutral "art pending" bust; nothing was invented for her.

## Controllers in menus
- **New:** menus had no gamepad support. Outside of fights, the D-pad or left stick moves, A confirms and B goes back, with hold-to-repeat. Fights already read the pad on their own.

## Not changed yet (next)
- Per-stage arena foregrounds, illustrated pre-fight scenes, hit readability, training tools, and fighter models and heights. See the handoff task list.

---

# Calamity War v0.79 — Opening Cinematic, Gallery Cut Scenes, Team HUD, Versus Fixes

Date: 2026-12-08

## Opening cinematic ("Legacy Demands War", 1st draft)
- **When it plays:** fullscreen, once per session, right after the Emma Woods splash, then it fades into the main menu with the menu music starting after it.
- **Skip:** the SKIP button, Esc, Enter or Space.
- **Chapter bar:** appears when you move the mouse, showing the current act (Introduction, Badge Trials, Coming Calamity, Grand Finale), act markers, a seekable progress bar and the time.
- **Gallery > Cut Scenes:** this now holds the opening, with a poster, a PLAY OPENING button and four act buttons that jump straight to each act.
- **Replay controls:** Space or a click pauses, ← → jump between acts, and Esc closes back to the Gallery. Menu music pauses while it plays and resumes after.
- **Streaming:** the video is remuxed so it starts streaming right away.

## Team fights: HUD
- **Team cards:** each team now shows a card per fighter, like the HUD mockup: a numbered portrait and that fighter's own health bar and percentage.
  - The active fighter is highlighted.
  - Knocked-out fighters are greyed out with a KO stamp.
  - The switch key is shown (Q / E for Player 1, 0 for Player 2 when human).
- **Already in the engine, now visible:** every teammate keeps independent health. When one is knocked out, the next living teammate jumps in, and the round only ends when the whole team is down. Switching works from neutral stance.

## Versus screen
- **Labels:** LEADER and SUPPORT tags removed.
- **Name colors:** one color per side. Everyone on Player 1's team is red, everyone on Player 2's team is purple.
- **Spacing:** leader names sit higher and supports a bit lower and smaller, so no name lands on another fighter's face.
- **Akila:** his afro is back (the cut-out models lost it against the dark background).
- **Semuda:** her braids are complete.
- **Yuta:** his eye is fixed (one model had punched a hole through it).
- **Frame traces:** the top edge of the card art is trimmed so no frame ornaments peek through.

---

# Calamity War v0.78 — Versus Screen Rebuilt From Amber's READY? Mockup

Date: 2026-12-08

## Versus screen
- **From the mockup:** the Calamity War logo, the chrome READY?, the stage plate (its text erased so the real stage name goes in), the cracked red-and-purple VS, the gold 3 · 2 · 1 countdown with its sparkling line, and the red and violet player emblems are all cut from Amber's READY? mockup.
- **Fighters:** they're now cut out of their art, so they come out of the darkness with their aura like in the mockup, instead of sitting in card frames.
  - Every character was run through three background-removal models and the best result was picked by hand.
  - Where none came out clean (Goro, Awar, Raijin, Mammon, Miwa, Pierre, Dante), the card art fades softly into the dark instead.
- **Layout:**
  - Leaders are big on each side, P1 in a blue storm and P2 in a violet one, with live lightning and drifting sparks.
  - Leader names are in painted brush lettering on the chest (red for P1, violet for P2), each with a LEADER tag.
  - Supports stand in front at the bottom with SUPPORT tags.
  - Each side has PLAYER 1/2 and the team name next to its emblem.
- **Names:** long names shrink to fit their space.
- **Animation:**
  - The fighters slide in, READY? drops in, and the VS slams with a shockwave.
  - The countdown lights each number, then a fiery FIGHT! stamps over READY? while the leaders lean in and the VS shakes.
- **Buttons:** Back and Settings moved up beside the logo so they don't cover the fighters.
- **Lightning flashes:** softer and less frequent.
- **Fonts:** Knewave (the brush lettering, open font license) and Cinzel now ship with the game, so they don't depend on Google Fonts loading.
- **Tooling:** see `tools/cutouts/` (README inside).

---

# Calamity War v0.77 — Stage Select Is Now Amber's Mockup, Live, With a 3D Arena Behind It

Date: 2026-12-07

## Stage select
- **Skin:** Amber's "Select Battle Stage" mockup is now the screen itself. That means the carved SELECT BATTLE STAGE title with its spire and red gem, the curved metal band of gothic frames, the big arched purple center frame with crystal diamonds, the stone dais, the RANDOM STAGE plaque, the key prompts and the quote.
- **Frames:** every frame shows a real stage. When you rotate, the art slides through the frames like reels. The center frame shows the highlighted stage big, with its tag, name, description and a pulsing star sigil, and two sparks race around its border.
- **Live 3D preview:** the real 3D arena for the highlighted stage (the same one you'll fight in) flies by behind everything with a slow orbiting camera. It cross-fades when the stage changes.
- **Hover:** hovering a side frame lights it purple, and clicking it brings that stage to the center.
- **Random:** the reels spin fast with motion blur and streaks, slow into the landing, then hit with a shockwave, lightning and a flash.
- **Confirm:** the 3D camera dives into the arena, the big frame punches, the rest dims, and STAGE LOCKED stamps in.
- **Controls:** the painted keys work: A/D (or the diamonds) rotate, R spins Random, Esc goes back, Enter confirms. The mouse wheel and swiping work too.
- **Extras:** live pips, rising embers, and lightning arcing between frames.
- **Screen sizes:** letterboxes cleanly on phones and ultra-wides, with the 3D arena filling the sides.
- **Fix:** hovering the Random key no longer cycles stages by itself (an old leftover).
- **Tooling:** the skin is generated by `tools/stage_skin/build_skin.py` from the mockup. See the README there.

---

# Calamity War v0.76 — Stage Select Rebuilt to the Mockup; Versus Names Off the Faces

Date: 2026-12-07

## Stage select (Amber's "Select Battle Stage" mockup)
- **Layout:** tall stage cards sit edge to edge on a curved band that bows away from you, with the band framed in dark metal and violet trim.
- **Center card:** the highlighted stage is blown up in the middle with a glowing purple frame, a white-violet energy trace running around its edge, its tag, name, description and sigil inside, and a diamond ornament on each side. The diamonds are the rotate arrows.
- **Dais:** the lava-cracked stone summoning circle (the stone-dais art) sits under the band, with the RANDOM STAGE plaque on it.
- **Footer:** keys, then "Honor is not given. It is earned in war.", then the pips.
- **Atmosphere:** the whole screen takes on the highlighted stage (blurred and darkened behind everything, cross-fading as you rotate). Red and violet embers rise, and lightning crawls along the band and strikes the center card.
- **Random:** the band spins hard with motion blur and speed streaks, the "?" spins, and it lands with a shockwave ring, lightning and a flash.
- **Confirm:** the stage punches forward, the other cards dim, and STAGE LOCKED stamps across the screen before the versus screen.
- **Controls:** A/D, ← →, the diamonds, mouse wheel, swipe, tapping a card, R or X for random, Enter to confirm.
- **Title:** carved-silver SELECT BATTLE STAGE with a red line and gem under it.
- **Phones:** compact layout for short screens.
- **Fixes:** removed the stray black bar at the bottom left and the "×" ornament that sat over the cards.

## Versus screen
- **Leader names:** moved below the faces, onto the chest, like the READY? mockup. Each leader's art is framed so the face sits high and the card's own engraved name plate stays hidden.
- **Supports:** slightly smaller so the leader name has room.
- **Lightning flashes:** capped at one every ~1.4 s and softened. Before this the screen could stay tinted, or strobe.
- **Face framing:** corrected face heights for about a dozen characters (Goro, Diastre, Machai, Mahje, Semuda, Shanti, Adrian and others). This also improves their super cut-ins.

---

# Calamity War v0.75 — Stage Wheel and Versus Screen, Redone to Amber's References

Date: 2026-12-07

## Stage select (matches Amber's sketch and the stage-select mockup)
- **Layout:** a large purple-framed projection of the highlighted stage sits up top, with the stage name, tag and description inside its lower edge.
- **The arc:** the stage cards wrap underneath in an arc, like the lower half of a wheel facing you. The front card sits lowest and biggest, and the cards lean in toward the center as they climb the sides, then fade out behind the projection.
- **Controls:** ‹ ›, A/D, mouse wheel, swipe, or click a card to rotate it to the front. Random spins the arc fast and lands with a lightning burst.
- **Look:** purple space void, a glowing rune arc under the cards, and lightning between cards and from the projection.

## Versus screen (matches the READY? mockup)
- **Leaders:** large illustrated art on each side, angled toward each other, names in big italic red (P1) or purple (P2), tagged LEADER.
- **Supports:** smaller art underneath with names, tagged SUPPORT. 1v1 shows leaders only.
- **Center:** the selected stage dimmed behind everything, then READY? (turning into FIGHT!), the stage name plate, a red-and-purple VS slam, and a 3 · 2 · 1 countdown that lights each number.
- **Lightning:** blue crackle on the P1 side, purple on the P2 side, strikes into the VS, and screen flashes.

---

# Calamity War v0.74 — Stage Wheel, Versus Poster, Face Cut-ins, Opening Support

Date: 2026-12-07

## Stage select: the wheel
- **The ring:** every stage is a glowing, outlined panel floating in a circle that faces you, in a purple space-lair void with stars, nebula and a slowly turning rune ring.
- **The projection:** the highlighted stage turns to the front (bottom of the ring) and is projected large in the middle. It pans slowly, shows hologram scanlines and glitches when the stage changes, with the stage's tag, name and description below.
- **Controls:**
  - ‹ › buttons, A/D, mouse wheel, swipe, or click any panel to rotate it to the front.
  - **Random** spins the wheel fast for 2–3 full turns, ticks as stages pass, and lands with a lightning burst.
- **Lightning:** purple and pink bolts arc between panels, from the projection down to the front panel, and across the void.

## Versus screen: Marvel vs. Capcom-style poster
- **Layout:** slanted halves, crimson for Player 1 on the left, blue for Player 2 on the right, split by a glowing lightning seam.
- **Fighters:**
  - Each team's lead is shown in full-body 3D, P1 facing right and P2 facing left, over large character card art with speed streaks.
  - Teammates' faces (framed on the actual face) sit stacked behind the lead.
  - In 1v1, only the leads are shown.
- **Entrance:** the halves slam in, the gold VS crashes down with a shockwave, and lightning strikes all over the screen with flashes.
- **Info:** name plates, team size, the stage name banner, and the countdown under the VS.

## Cut-ins frame the face
- Super and transformation cut-ins now show the character's face (eyes to chin) instead of the forehead. Each card has a face height, and the crop centers on it.

## Opening cinematic support
- **Playback:** a fullscreen opening video plays once per session after the Emma Woods splash, then fades into the main menu, where the menu music starts.
- **Skip:** SKIP button, Esc, Enter, Space or a tap.
- **Sound:** browsers block autoplay with sound, so it can start muted with a "TAP FOR SOUND" button.
- **To enable:** add `assets/opening/opening.mp4` and set `"enabled": true` in `assets/opening/opening.json`. Tested with a placeholder clip, not shipped.

## Other
- Daisuke's Light Judgment beam is electric blue instead of white.
- The 3D preview renderer supports a fixed facing direction, sway amount, pose and no floor ring.

---

# Calamity War v0.73 — Faces, Costume Colors, Pose Variety (from the reference pack)

Date: 2026-12-07

The reference pack (`docs/reference_pack_2026-12-07/`, compressed copies plus the README and manifest) is reference art: expression sheets, palette sheets and pose sheets. As its own README says, it is not 3D models. Everything below is built on the existing 3D fighters.

## Facial expressions

- **New face rig:** brows that move, eyelids (blinking every few seconds) and four mouth shapes (line, gritted teeth, open shout, smile or smirk).
- **Expressions follow the fight:**
  - determined at rest, worried below 25% health;
  - angry or shouting when attacking, shouting on supers, transformations, rush supers and beams;
  - gritted teeth when blocking, charging KANI or getting up;
  - pain when hit, surprise on a big counter;
  - eyes closed on KO, a smile on victory, a confident smirk in intros and menu previews.
- **Bigger anime eyes**, moved forward so they actually show (before, they sat mostly inside the head).
- Hooded fighters (Danpen) keep their glowing eyes and no face, as the pack's notes ask.

## Costume colors

- **8 color slots per fighter:** Canon, Crimson, Forest, Royal, Ember, Snow, Teal, Gold. Only the outfit is recolored (top, pants, coat and accents such as sashes, scarves and headbands). Skin, hair, eyes and symbols never change; Rai's 闇 stays red.
- **Battle setup:** ◀ ▶ under each fighter's 3D preview picks the color. The choice is saved per side and per fighter.
- **Mirror matches** (e.g. Rai vs Rai) give player 2 a different color automatically.
- **Story mode** always uses canon colors.

## Poses

- **Victory:**
  - sword resting on the shoulder for blade fighters and assassins (blade drawn);
  - arms crossed for bruisers;
  - fist raised or arms crossed for strikers, varying by character.
- **Intro:** fist-in-palm bow for strikers and mystics; pointing at the opponent or the taunt for others.

## Lore

- **Daisuke's lightning is Kekku**: Nico's Cancel suppresses it and Rai's Mimicry copies Lightning Bolt. His plain martial arts are technique.
- **Yuta's abilities are Kani**: Cancel and Mimicry don't affect him.

## Tests

- All kit, counter and lore tests pass; 31 CPU matches finish.
- Online 2v3 host/guest stay in sync; game modes and tournament flows work.
- Browser close-ups of expressions; mirror-match colors; the color picker.

---

# Calamity War v0.72 — Transformation Cutscenes, Special-Move Animation, 3 New Movesets

Date: 2026-12-07

## Transformations (↓+I)

- Each transformation is now a 1.1-second cutscene. The opponent is frozen and the transformer can't be hit, Budokai-style.
- **Build-up:** a power-up pose (hunched, fists clenched); a pillar of aura that grows; lightning crackling off the body (red and black for Artificial Overflow); energy pulling inward; the ground cracking; debris rising; and the new form flickering on, faster and faster.
- **Release:** the fighter throws their head back with arms wide. A white flash, a shockwave and flying debris follow.
- **Title card:** the form's name, e.g. "DARK IMPULSE · NATURAL OVERFLOW".
- **Camera:** a low, slow orbit during the build-up that pulls back hard on release.

## Special moves and supers

- **Charge-up glow:** energy gathers at the striking hand or foot during the wind-up; supers gather around the whole body.
- **Slash arcs:** blade specials and big kicks draw a slash arc; spinning moves draw full circles.
- **Projectiles** are shaped by type: blade crescents (X-shaped for Cross Fang), spikes, knives, bullets, shadow orbs with a smoke trail, fireballs, spinning glass shards (Semuda's meteors), and ground shockwaves.
- **Afterimages** on dashes, dash-strikes, teleports, vanishes and teleporting rush supers.
- **Hit effects** match the attack: shadow smoke, fire embers, glass sparkle, wind rings, slash marks, chemical clouds, gravity rings.
- **Portrait cut-ins:** Level 2+ supers and transformations show the character's select-card art sliding across a slanted band, DBZ / Marvel style.

## New movesets (from the author's descriptions)

- **Daisuke Ten'no — lightning plus martial arts** ("a strict lightning bender"). Lightning Bolt, Thunderclap Palm, Rising Thunder, Ground Current, Sky Strike, Chain Lightning, Lightning Step, Storm Kicks and Overcharge. Lightning slows the target briefly. **Redirect Lightning** catches projectiles, sends damage back and counter-strikes. Supers: Thousand Volts, Light Judgment (beam) and Heaven's Wrath. Gauge: Static Charge. His model now has an electric-blue aura and the sword on his back from his card.
- **Yuta Ten'no — twin daggers plus enhanced speed.** He moves 15% faster with longer dashes. Moves: Dagger Toss, Flash Lunge (goes through), Hundred Cuts, Ankle Cutter, Vault Strike, Blur Counter, Blind Spot, Rising Fang, Phantom Rush and Overdrive. Supers: Twin Purgatory, Limit Break and Zero Second. Gauge: Momentum. His model now holds daggers instead of katanas.
- **Goro Voss — big, strong, not bright, spiked club.** Armored Club Swing, Bull Charge, Upper Smash, Ground Pound, Belly Flop, Earthquake Slam (low shockwave), Bear Hug and Spin to Win. "Not Even Hurt" absorbs a hit and bonks back. Rage Roar gives full armor. Supers: Judgment, Unstoppable and Club of Judgment. Gauge: Rage.

## Story fixes

- **Mahje** is Rai's aunt: The Qahri, she/her, 147 cm.

## Tests

- 398 special/super trials across 31 movesets (0 crashes); 22/22 counters; 31 CPU matches.
- Lore checks; Daisuke's Redirect Lightning against a projectile.
- Browser: transformation frame-by-frame, eight special-move captures, cut-in and title card.
- Online 2v3 host/guest sync; game modes.

## Still open

- Kuromaku (female) needs a picture.
- Rai's cousins: notes coming from the author.
- Nikki, Nox, Seccla and Esther still use the shared moveset.

---

# Calamity War v0.71 — Character Movesets, Overflow, Height Chart V2

Date: 2026-12-07 · Engine: 3D (Three.js) · Builds on v0.70 (3D engine + online)

## What changed

**28 characters got their own moveset from the character sheets** (31 as of v0.72) (Danpen's kit is built, but Danpen stays locked as before).
Each character keeps the shared basics (strings, launcher, chase, throws, vanish, sidestep). Their special (L) and super (I) buttons now do that character's own moves.

### Inputs

| Input | What it does |
|---|---|
| L / →+L / ←+L / ↓+L / ↑+L / Guard+L | Specials (each character's list is in the pause menu) |
| ↓↘→+L, ↓↙←+L, →↓↘+L, ↓↑+L, hold ← then →+L | Motion specials (characters with longer sheets) |
| →+J, →↓↘+J, →+K, ↓↘→+K | Command normals (some characters) |
| I | Level 1 super (50 KANI) |
| →+I | Level 2 super (75) |
| ↓+I | Transformation / Overflow (50) |
| ↑+I | Level 3 (100), for characters that have one |
| ←+I | Ultimate (100) |

KANI is still 4 bars of 25 (Akila: 140 max).

### Lore rules the engine enforces

- **Cancel (Nico) only shuts off Kekku.** It suppresses Kekku moves, Kekku passives and Overflow states for 6 s. A fighter with no Kekku (Akila) is unaffected, and the game says so.
- **Mimicry (Rai) only copies Kekku**, at 80% power, and fails against Akila. It can copy Nico's Cancel.
- **Qahr is a Kani contest.** Damage scales by attacker Kani ÷ defender Kani (×0.5 to ×2.2). Mahje vs Diego hits for 2.2×; Mahje vs Akila only 0.8×. Qahr knocks out a defender below 20% HP when the attacker's Kani is equal or higher.
- **Overflow never refills KANI.** It boosts strengths without removing weaknesses. Classes: natural (Rai Dark Impulse, Diego Dark Esplanade), attained (Adrian Elemental Black, Malachai Pitch Black), artificial (Roger, Tenganisha, Semuda, Dammo) and Valore (Diastre Lv.3).
- **Akila** has the highest Kani profile (10). His sheet's late-game Durga's Pole is his ultimate. Nothing in the game reveals his true level.

### New systems in the simulation (sim.js)

- **Statuses:** fear, glass gaze (petrifies at max), corruption, pressure, slow, poison, confuse, mark, link, suppress.
- **Field objects:** zones, traps (visible and hidden), barrier walls, orbiting blades and decoys.
- **Counter stances:** trigger on hit, startup, advance or whiff, then lunge into range. Also reflect, projectile counters and armor counters.
- **Character gauges:** Bloodlust, Pressure, Discipline, Corruption, Gaze, Fear, Element cycle, Formula cycle, Ironhide, Veteran, Injury, Copy Cat, Mimicry, and more.
- **Passives:** regeneration, Ironhide, Numb plus Last Breath, Refuse Defeat, No Wasted Motion and Predator Instinct.
- **Transformations** are timed buffs. They pause (keep ticking, do nothing) while Cancel suppresses them.
- **Cinematic supers** use real hit detection: a whiff is a whiff.
- **Netplay:** buffs, statuses, gauges, field objects and copied moves all sync to the guest.

### Visuals (fight3d.js, fx.js, characters3d.js, poses.js)

- **Transformations:** skin, eye and hair recolors per fighter, glowing marks, claws, horns, bat wings (Mammon), body spikes (Roger), metal skin (Machai), floating hair, Tenganisha's jitter, Overflow vapor and fields, and size change.
- **New animations:** parry, install, step, spinning blade, capoeira kick, lotus. Spinning moves rotate the whole body; Mani's and Tenganisha's moves stretch the limb or blade.
- **Field objects:** zone discs, a dome for Barrier Prison, trap glyphs, barrier slabs, orbiting blades and ghost decoys.
- **Statuses:** particles per status, plus a glass tint while petrified.
- **HUD:** a character gauge row, status and buff chips, and DBZ-style move-name callouts.
- **Camera:** orbiting shot for cinematic supers.
- **Pause menu:** the move list now shows each human player's own moves.

### Roster and heights

- **Dammo added as a playable fighter:** 178 cm, black suit and tie, blond hair, sunglasses (matches his select card).
- **Height Chart V2 applied** to all 35 fighters plus NPCs. The source register is in `data/heights_v2/`.
- **Shanti** fights with hands and feet (no weapon).

### CPU

The CPU now uses each character's specials by range, supers at close range, transformations, and counter stances against attacks.

### Fixes found while testing

- Four command grabs lost their damage (Akira's clinch knee, Mammon's feast, sky hunter and chimera crush, Mani's coiling dragon). Fixed in the grab helper.
- Training mode now refills KANI on the first fight frame.
- Scripted super hits are no longer crushed by combo scaling (60% floor).

## Tests run

- Every special slot and super for all 28 kits, near and mid range: 356 trials, 0 crashes.
- All 19 counter moves against a live attacker: 19 / 19 connect.
- Lore checks: Cancel vs Rai and vs Akila, Mimicry vs Nico and vs Akila, Qahr contests, all 8 Overflow transformations.
- 28 CPU-vs-CPU team matches on hard: all finish, no invalid state.
- Browser: transformations and supers for 11 characters, Battle / Training / Tournament flows, online 2v3 host/guest sync.

## Known gaps

- Kuromaku (Obsidian Marionettist) has no data yet, so no kit or model.
- Characters without a sheet keep the shared archetype moveset: Nikki, Nox, Seccla, Esther. (Yuta, Daisuke and Goro got movesets in v0.72.)
- Some sheet details are simplified to fit the button layout. Examples: a "battlefield-wide" effect becomes a large zone, and "hundreds of projectiles" becomes a capped volley.
