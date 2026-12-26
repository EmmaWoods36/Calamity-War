I recovered our Calamity War production specification, original development discussions, roster data, character scaling requirements, story progression, UI designs, combat mechanics, and September development roadmap. This is substantially more detailed than a generic game development prompt.

I’ve also adjusted the handoff to reflect that Claude is now building with a 3D engine rather than continuing exclusively with our original browser-based 2D engine.

One important distinction: some of our original character information conflicts with the placeholder data in the old game code. I’ve identified those discrepancies so Claude doesn’t accidentally turn prototype values into official manga canon. I also couldn’t recover every original manga dialogue line or complete transformation specification, so those should be verified against the source material rather than invented.

Everything below is addressed directly to Claude and can be copied.

CALAMITY WAR

Master Game Design, Creative Direction & 3D Development Handoff

Prepared by ChatGPT for Claude on behalf of Amber Jackson
December 7, 2026

Game: Calamity War
Tagline: Legacy Demands War
Developer: Emma Woods Studio
Original manga and universe: Created by Amber’s brother
Game adaptation and creative direction: Amber Jackson
Repository: https://github.com/EmmaWoods36/Calamity-War

⸻

1. Message from ChatGPT to Claude

Amber and I have been developing the Calamity War game adaptation since June 2026. We have spent considerable time establishing the game’s mechanics, character roster, character designs, menu systems, battle configurations, story progression, artwork, transformations, animations, localization and overall creative direction.

The original browser game was the foundation for a much more ambitious fighting game. It was never intended to represent the final visual or gameplay quality.

Amber has informed me that you are now developing the game using a 3D engine. This is consistent with our long-term objective of graduating from a basic 2D prototype into a visually impressive, production-quality anime fighting game.

However, moving into a 3D engine is not permission to discard the established vision, replace characters, simplify mechanics, remove game modes or rewrite the manga.

Your responsibility is to preserve, restore, improve and expand what has already been established.

ChatGPT’s original development philosophy for this project was:

KEEP → RESTORE → REPAIR → REFINE → EXPAND → MIGRATE

Not:

DELETE → SIMPLIFY → REINVENT

The following specification consolidates the established design and development requirements. Where original source material is incomplete or contradictory, verify it rather than inventing canon.

⸻

PART I — THE GAME VISION

2. Overall Creative Direction

Calamity War should become a legitimate, cinematic, anime-inspired fantasy fighting game with substantial narrative content and a recognizable visual identity.

The desired experience combines:

* Beautiful anime-inspired character designs.
* Responsive real-time combat.
* Cinematic special attacks.
* Character-specific fighting styles.
* Transformations and power awakenings.
* Elaborate visual effects.
* Manga-faithful narrative storytelling.
* Competitive and casual battles.
* Team-based combat.
* Tournament progression.
* A world map.
* Training facilities.
* Unlockable and replayable content.
* Optional sports mini-games.
* English, Japanese and Spanish language support.
* A sophisticated, visually cohesive interface.

The game must feel like an actual game someone would purchase and enjoy, rather than a collection of AI-generated images attached to elementary combat mechanics.

Visual and presentation benchmarks include:

* Naruto Shippuden: Ultimate Ninja Storm.
* Dragon Ball FighterZ.
* Guilty Gear Strive.
* Granblue Fantasy Versus: Rising.
* Street Fighter.
* Tekken.
* Marvel vs. Capcom.

These are quality and presentation references, not permission to copy their characters, assets, animations, interfaces or intellectual property.

Calamity War must retain its own identity.

3. What the 3D Engine Should Accomplish

The 3D engine should enable:

* Actual articulated character models and animation systems.
* Beautiful anime cel shading.
* Consistent facial designs.
* Physically coherent character movement.
* Accurate character height and proportions.
* Dynamic lighting.
* Three-dimensional environments.
* Cinematic camera movements.
* Environmental depth.
* Weapon animation.
* Real-time particle effects.
* Smooth transformation sequences.
* Responsive combat physics.
* Special attack cinematics.
* Expressive facial animations.
* High-quality victory and defeat sequences.

Using a 3D engine does not automatically require unrestricted 3D arena movement.

The existing game was designed around side-facing fighting. The engine can initially render that experience using 3D models and environments while maintaining a controlled combat plane.

Full arena movement, sidestepping, free roaming and lock-on mechanics may be evaluated as further enhancements, but should not silently replace the established fighting system.

Do not turn this into a generic open-world game at the expense of combat quality.

⸻

PART II — MAIN MENU AND GAME MODES

4. Main Menu Structure

The established main menu order is:

1. Story Mode
2. World Map
3. Load Game
4. Tournament
5. Battle Mode
6. Training Mode
7. Calamity Sports
8. Gallery
9. Settings

Preserve all these modes.

Some were previously placeholders, but that does not mean they were abandoned.

5. Main Menu Artwork

Amber approved an updated main menu composition featuring:

* Rai prominently centered.
* Rai’s headband displaying the Japanese kanji 闇, meaning darkness.
* A dramatic group composition featuring the characters.
* Calamity War logo in the upper-left area.
* Legacy Demands War subtitle.
* Dark red and blue moonlit atmosphere.
* Battlefield and castle imagery.
* Ornate decorative framing.
* Symmetrical corner accents.
* An optional Enter the Calamity or Press Start presentation.

Rai’s original facial expression, eye color and physical features must be preserved.

Do not make him look unnecessarily angry or redesign his face.

The existing ornate black-and-gold menu selector is intentional.

Menu selection behavior

* Unselected options use the black-and-gold appearance.
* Selected or hovered options become red.
* The highlighted red selection extends outward elegantly.
* Transitions should feel smooth and responsive.
* Menu text remains dynamically rendered for localization.

An important previous correction: the ornate selector must REPLACE the ugly original built-in selector.

Do not simply overlay the new artwork on top of old boxes, diamond rails, borders, canvas-drawn frames or other default UI elements.

Remove conflicting legacy UI rendering.

⸻

PART III — BATTLE MODE

6. Battle Configurations

Battle Mode must support:

Opponent configuration

* Player versus Player.
* Player versus CPU.
* CPU versus CPU.

Player versus Player originally meant local multiplayer. Online multiplayer is a potential expansion, not an established requirement for the original build.

Both sides should independently support human or AI assignment where applicable.

Team sizes

* 1 versus 1.
* 2 versus 2.
* 3 versus 3.
* 1 versus 2.
* 1 versus 3.
* 2 versus 1.
* 2 versus 3.
* 3 versus 1.
* 3 versus 2.

Custom team sizes must remain available. Do not limit the game to symmetrical teams.

Battle flow

Battle Mode → Opponent Configuration → Team Size → Character Selection → Stage Selection → VS Screen → Countdown → Battle → Results.

The post-battle results screen should provide:

* Rematch.
* Return to Character Selection.
* Return to Main Menu.

Rematch must preserve the previous characters, teams, stage and match configuration.

7. Character Selection

The original intended layout is:

Player 1 preview | Central character roster | Player 2 preview

Requirements

* Large character previews on both sides.
* Player 1 on the left.
* Player 2 on the right.
* Character selection works for CPU versus CPU.
* Dynamic character names.
* Character portraits.
* Character statistics.
* Character biographies where appropriate.
* Team member slots.
* Clear selection order.
* Random selection.
* Locked-character handling.
* Individual character highlighting.
* Appropriate selection sounds and animations.

The central panel containing the character cards must be fully transparent.

Amber specifically rejected the opaque overlay box previously covering the background.

Character cards must:

* Fit comfortably within their designated spaces.
* Never overlap.
* Preserve their complete decorative frames.
* Maintain aspect ratio.
* Avoid cropping faces or borders.
* Avoid stretching.
* Display at consistent sizes.

Remove unnecessary Choose Fighters headings and redundant team-size text that obstruct the intended artwork.

Player 2 should remain labeled Player 2, even when controlled by the CPU.

The large previews should use approved full-body artwork or high-quality idle character models.

Character statistics

The existing five-stat system consists of:

* Attack.
* Speed.
* Defense.
* Technique.
* Power.

These may be displayed using elegant bars or radar graphics.

Keep statistics consistent with actual gameplay wherever possible. Prototype values are balancing references rather than immutable lore.

8. Stage Selection

The stage selection interface should use:

* A horizontal carousel.
* Wide landscape stage cards.
* Smooth left/right navigation.
* A larger preview of the currently selected stage.
* Stage name.
* Random selection.
* Back and Continue controls.
* Clear visual selection feedback.

Do not replace the stage carousel with a generic dropdown.

Stage artwork must not contain baked-in characters. The arenas should accommodate whichever fighters are selected.

9. Versus Screen

Amber specifically wanted a dramatic versus screen inspired by major crossover fighting games.

It should feature:

* Large opposing character artwork.
* Characters facing toward the opposing side.
* Dramatic energy effects.
* Lightning.
* Character-specific aura colors.
* Bold central VS presentation.
* Character names.
* Player identification.
* Team members when relevant.
* Stage information.
* Cinematic transition into battle.

Separate transparent PNGs were commissioned specifically for this purpose.

Use the dedicated versus artwork rather than stretching ordinary character selection portraits.

The left-side character should face right and the right-side character should face left, using approved directional art wherever possible.

Avoid incorrectly mirrored symbols, especially Rai’s 闇 headband.

⸻

PART IV — CORE COMBAT SYSTEM

10. Combat Philosophy

Every character should feel different.

The original prototype relied heavily on generic light, heavy and special attacks. The final game should evolve far beyond that.

Different characters should have distinct:

* Fighting stances.
* Walking and running animations.
* Movement speeds.
* Attack ranges.
* Weapon reach.
* Attack timings.
* Combo opportunities.
* Defensive options.
* Special techniques.
* Transformation abilities.
* Fighting personalities.
* Victory animations.

A sword user should not feel like a kickboxer with a different texture.

A physically imposing earth-based warrior should not move identically to a small, agile dual-blade fighter.

11. Core Combat Mechanics

Preserve and refine the following existing foundations:

* Forward and backward movement.
* Jumping.
* Grounded movement.
* Crouching and guarding.
* Light attacks.
* Heavy attacks.
* Special attacks.
* Meter consumption.
* Meter regeneration.
* Attack startup.
* Active hit frames.
* Attack recovery.
* Hit detection.
* Hurtboxes.
* Hitstun.
* Blockstun.
* Knockback.
* Launching attacks.
* Combo tracking.
* Chip damage.
* Hitstop.
* Screen shake.
* Damage feedback.
* Knockouts.
* Team switching.
* Automatic teammate replacement after defeat.

Recommended production enhancements:

* Character-specific combo chains.
* Directional attacks.
* Air combos where appropriate.
* Input buffering.
* Cancel windows.
* Dash and backdash.
* Character-specific projectile systems.
* Counters and reversals.
* Throws or grapples where appropriate.
* Super attacks.
* Ultimate attacks.
* Cinematic finishers.
* Context-sensitive reactions.
* Meaningful defensive strategies.

The enhanced mechanics must be individually tested rather than implemented as cosmetic animations with identical underlying damage behavior.

12. Original Keyboard Controls

Action	Player 1	Player 2
Move	A/D	Left/Right arrows
Jump	W	Up arrow
Guard	S	Down arrow
Light attack	J	1
Heavy attack	K	2
Special attack	L	3
Team switching	Q/E	0

Additional controls:

* R: Reset training or rematch.
* P/Escape: Pause.
* X: Random selection.
* Enter: Confirm.
* Tab: Switch selection side.

Maintain the keyboard foundation while developing more polished input support.

Recommended additions include controller support, remappable controls and appropriate mobile support if technically feasible.

13. Original Combat Balancing Baseline

These were the generic attack values in the earlier implementation. They are useful migration references, not final balancing requirements.

Attribute	Light	Heavy	Special
Startup frames	4	8	12
Active frames	6	8	12
Recovery frames	4	7	7
Base damage	8	15	22
Range	54	72	105
Knockback	9	13	16
Hitstun	18	22	28
Blockstun	10	12	14
Hitstop frames	3	6	10

The 3D engine should use consistent simulation timing independent of graphics frame rate.

Do not blindly convert old pixel ranges into 3D world units. Recalibrate collision distances to character proportions and actual animation reach.

14. Artificial Intelligence

Preserve four difficulty levels:

* Easy.
* Normal.
* Hard.
* Extreme.

CPU opponents should demonstrate:

* Approach behavior.
* Retreat behavior.
* Defensive decisions.
* Appropriate spacing.
* Attack selection.
* Meter management.
* Special attack usage.
* Reaction to opponent attacks.
* Character-specific combat tendencies.

Higher difficulty should represent better decisions and more challenging opponents, not simply unavoidable attacks.

The earlier prototype used HP and damage modifiers alongside behavioral changes:

Difficulty	HP multiplier	Damage multiplier
Easy	0.78	0.72
Normal	1.00	1.00
Hard	1.22	1.18
Extreme	1.50	1.42

These can be refined after testing.

CPU versus CPU must also work as an enjoyable spectator experience.

⸻

PART V — HEALTH, ENERGY, ROUNDS AND HUD

15. Health System

The original game supported multiple health bar layers.

Players should be able to configure between one and five health bars per side, with three as the original default.

The visual progression includes:

* Blue health layer.
* Green health.
* Yellow warning transition.
* Orange/red danger health.

Health settings and handicaps must remain configurable.

Existing handicap options included approximately ±25% health adjustments.

16. KANI Energy Meter

The battle HUD includes a distinctive purple KANI meter.

The original prototype commonly used:

* Maximum meter: 100.
* Starting meter: 10.
* Character-specific exceptions.

Akila had a special prototype configuration of maximum meter 140 and starting meter 70.

Kan, Kani and Kekku are established terminology within the Calamity War universe.

Do not rename the system to mana, chakra, ki or generic magic simply because those terms are common in other games.

The exact canonical relationship between these concepts must be confirmed against the manga and creator documentation.

17. Battle HUD Design

The HUD should include:

* Ornate character nameplates.
* Character face portraits.
* Multilayer health bars.
* KANI meters.
* Round victory diamonds.
* Central decorative timer.
* Team member portraits.
* Active character indicator.
* Combo counter.
* Relevant transformation indicators.
* Special attack readiness.
* Appropriate battle announcements.

The HUD should match the sophisticated dark fantasy aesthetic established in the menus.

Avoid oversized generic rectangular bars or default engine widgets.

18. Round and Match Rules

Battle Mode and Tournament:

* Best two out of three rounds.
* Default timer: 120 seconds.
* Configurable round time from 30 seconds through 10 minutes.
* Infinite-time option.
* Round announcements.
* K.O. announcement.
* Victory announcement.

Story Mode:

* Generally uses a single authored battle rather than forcing a best-of-three competitive match.

Training Mode:

* Untimed.
* No conventional round ending.
* Reset available.

The battle timer should begin after the FIGHT announcement.

Pause must freeze the battle simulation, CPU behavior, countdown and timer.

Timeout and simultaneous knockout behavior must be consistent. The previous timeout design compared remaining team health; verify how this should work for asymmetric teams.

⸻

PART VI — POWERS, TRANSFORMATIONS AND SPECIAL TECHNIQUES

19. Transformation System

Transformations were an important component of the original vision, not merely decorative character skins.

Established concepts include:

* Rai’s Overflow Level 1.
* Rai’s Overflow Level 2.
* Rai’s Dark Impulse.
* Diego’s Dark Esplanade.
* Diastre’s transformation presentation.
* Aries-related powers and abilities.
* Danpen-related abilities and mysteries.
* Character-specific awakenings.
* Special techniques.
* Ultimate attacks.

Amber and ChatGPT previously developed transformation artwork and individual sequential panels for use with Seedance and other animation-generation systems.

Some transformation videos were already created.

Recover these assets and reference sequences before attempting replacements.

Transformation quality

Each transformation should have:

* Appropriate activation requirements.
* Character-specific animation.
* Cinematic camera framing.
* Accurate character appearance changes.
* Distinct aura and energy effects.
* Appropriate sound.
* A meaningful gameplay state where established.
* Unique attack or movement behavior where applicable.
* Clear transformation status.
* Consistent return to gameplay.

Do not simply tint an ordinary character model and call it a transformation.

The exact power multipliers, durations, activation thresholds and full move changes have not all been recovered from the original discussions. These must be confirmed rather than presented as established lore.

Special attack cinematics

The desired approach is comparable in presentation quality to cinematic ultimate attacks in major anime fighting games.

The game should transition from ordinary combat into a dramatic special sequence, show the actual technique and its impact, and return smoothly to gameplay.

Special animations should not conceal unreliable hit detection.

Use actual gameplay conditions to determine whether attacks hit, miss, are interrupted or are blocked.

⸻

PART VII — COMPLETE EXISTING ROSTER

20. Character Roster and Combat Identity

The recovered game contains 35 ordered character entries, including two currently locked future entries.

The following styles and signature names were extracted from the earlier game specification. Some are provisional game implementations and must be compared against manga canon before finalizing complete movesets.

Character	Combat identity	Existing signature
Rai	Sword, lightning, void	Void Calamity
Nico	Dual blades, precision	Twin Arc
Shanti	Pink Kan, guardian	Force Pulse
Adrian	Shadow blade	Shadow Step
Malachai	Guardian swordsman	Heroic Cleave
Rikku	Knife, mimicry	Mimicry
Mani	Wind blade	Kekku: Fukai
Diego	Dark Esplanade	Dark Esplanade
Akila	Hidden power, staff	Eyes Open
Akira	Wind, kickboxing	Bakuhatsu: Concentrate
Shinichi Ten’no	Iaido, shadow	Shadow Sweep
Yuta Ten’no	Twin swords	Twin Purgatory
Daisuke Ten’no	Lightning sniper	Light Judgment
Miwa	Wind saber	Kekku: Fukai
Michelle	Close combat, green Kan	Green Flash
Nikki	Blades, reconnaissance	Red Flash
Awar Aries	Darkness, gunblade	Perfect Counter
Rose	Saber, spycraft	Silent Shield
Pierre	Katana, firearm	Red Line
Goro Voss	Earth, club	Judgment
Mammon	Earth, odachi	Ram Breaker
Dante Aries	Earth, fire, conquest	Warlord Pressure
Diastre	Valdore, fear	Valdore
Nox Aries	Void, gravity	Eclipse Orb
Seccla Aries	Magic, blade	Golden Sigil
Roger	Heavy brawler	Wall Breaker
Tenganisha	Detachment, body splitting	Detachment
Baburu	Crimson blade, fire	Crimson Blade
Machai	Lightning, tactics	Stormweaver
Mahje	Lightning, mobility	Storm Burst
Raijin	Thunder	Thunder Court
Esther	Thunder, matriarch	Thunder Grace
Semuda	Pink flame, command	Velvet Calamity
Danpen Shikake	Trap mechanisms	Trap Mechanism
Danpen Tokei	Clock, time mechanisms	Clock Snare

Additional characters and NPCs

* Vasta.
* Forest Ambusher.
* Fortress Guard.
* Wraith.
* Training Dummy.
* Other manga-specific supporting characters.

Vasta uses concentrated fire and a flame sword, with Inferno Reaver appearing in the prototype.

Vasta was a story opponent rather than a default selectable fighter.

Do not automatically make every NPC playable.

21. Mandatory Name Corrections

These were specifically established in the previous development discussions:

* Awar must display as Awar Aries.
* Dante must display as Dante Aries.
* Seccla Aries is the correct name.
* Mani is the correct spelling.
* Mahje is the correct name, not Mij.
* Danpen Shikake is valid.
* Danpen Tokei is valid.
* Danpen Toukei is an old erroneous spelling and must not exist as a duplicate character.
* Danpen Tokei was identified as the default presentation and Shikake as the alternate.
* Rai’s headband must display 闇.
* Nico is not Nico Hart from Swipe Left to Survive.

The spelling Tenganisha versus Tengansha is inconsistent across previous material and requires confirmation.

⸻

PART VIII — CHARACTER HEIGHTS, AGES AND PHYSICAL PROPORTIONS

22. Canonical Scaling Requirements

Amber explicitly provided age and height information because earlier sprite implementations made children, teenagers and adults look physically interchangeable.

This must be corrected in the 3D game.

Character models should exist at a consistent world scale.

Do not normalize every fighter to the same height.

Recovered June chart values:

Character	Age	Height
Daisuke Ten’no	12	4’8”
Yuta Ten’no	12	4’10”
Akila	12	4’11”
Awar Aries	12	5’0”
Rai	12	Verify exact height
Nico	12	Verify exact height
Mani	12	Verify exact height
Pierre	13	5’10”
Goro Voss	14	5’7”
Shinichi Ten’no	14	5’5”
Shanti	15	Verify exact height
Diego	15, previously assumed	Verify
Akira	16	5’11”
Machai	16	5’11”
Mahje	18	4’10”
Rikku	12	5’3”
Baburu	21	5’0”
Rose	21	5’7”
Miwa	21	5’7”
Mammon	34	6’7”
Dante Aries	42	7’2”
Esther	54	5’6”
Raijin	58	6’3”
Diastre	Unconfirmed	6’2”
Danpen	N/A or unconfirmed	Verify

Other character heights must be recovered from the original chart or verified with the creator.

Important source discrepancies

The earlier game code incorrectly or provisionally listed Rikku and Diego as 12. (Corrected Dec 26 2026 by Aaron: Rikku is 12; the 18 was a typo.) The recovered June chart listed Rikku as 18 and Diego as approximately 15.

Do not automatically trust prototype JSON values over the original character chart.

Mahje’s extremely short height does not make her a child. Her proportions, face, mannerisms and physical presentation should reflect her actual age.

Likewise, a tall teenager should remain visually identifiable as a teenager.

Relative character height visualization

Daisuke should be among the smallest fighters.

Rai, Nico, Mani and the other younger fighters should generally appear smaller than adult warriors.

Pierre, despite being 13, is unusually tall.

Goro should have a heavier, wider build.

Mammon should be imposing.

Dante Aries should physically tower over most of the roster.

Characters should have individual body builds rather than simply applying height multipliers to an identical humanoid model.

Preserve age-appropriate designs throughout.

⸻

PART IX — CHARACTER PERSONALITIES AND VISUAL IDENTITIES

23. Rai

Main protagonist.

* Young swordsman.
* Reckless and determined.
* Carries substantial legacy and bloodline pressure.
* Sword, lightning and void-related combat.
* Distinctive headband with 闇.
* Multiple Overflow forms.
* Dark Impulse transformation.

Rai should receive the highest initial development priority.

His facial appearance, eyes, hair, clothing and weapon must match the approved artwork.

Do not turn him into a generic adult anime warrior.

24. Nico

* Fast and precise.
* Dual-blade fighter.
* Initially suspicious of Rai.
* Rivalry develops into cooperation and comradeship.
* Uses deliberate, agile combat movements.
* Does not reveal his full abilities during the Diastre confrontation.

His fighting animations should emphasize speed, precision and dual-blade choreography.

Do not invent his hidden powers.

25. Shanti

* Fifteen years old.
* Strong, protective personality.
* Pink Kan effects.
* Independently capable fighter.
* Important to Rai’s opening story.

Shanti must not be reduced to a passive support NPC.

Her solo combat sequence is an established part of Story Mode.

26. Adrian

* Disciplined shadow warrior.
* Mentor/sensei-related role.
* Precision swordsmanship.
* More controlled fighting personality.
* Shadow-based movement and attacks.

His movements should reflect experience and discipline.

27. Malachai

* Guardian and important legacy figure.
* Powerful swordsman.
* Protector identity.
* More forceful, experienced combat style.

Preserve his relationship to the wider mythology.

28. Mani

* Disciplined Dragon Knight.
* Wind and blade abilities.
* Kekku: Fukai.
* Important connection to Diego’s history.

His fighting style should remain distinct from Miwa, even where technique names overlap.

29. Diego

* Dragon Knight.
* Dark Esplanade.
* Significant traumatic backstory involving experimentation.
* Loss, anger and inner darkness.
* Distinct transformation identity.

Dark Esplanade must not be treated as another name for Rai’s Dark Impulse.

Diego’s abilities, visual effects and transformation need their own identity.

30. Rikku

* Assassin.
* Hired to observe Rai.
* Knife combat.
* Mimicry.
* Agile and deadpan presentation.

Follow the approved character design and corrected age information.

31. Akila

Extremely important character.

Akila appears sleepy, unserious and interested in snacks, but this is intentional narrative misdirection.

He is an exceptionally powerful hidden character.

Do not:

* Turn him into weak comic relief.
* Make him incompetent because of his personality.
* Reveal every secret in his character biography.
* Invent his eventual revelation.
* Remove his special power status during balancing.

The existing game assigned him unusually high attributes, greater KANI capacity and special AI behavior.

His true power should remain a mystery within the current narrative progression.

32. Akira

* Sixteen years old.
* Known as the White Storm.
* Undefeated record of 300–0.
* Wind abilities.
* Kickboxing champion.
* Bakuhatsu: Concentrate.

His combat should communicate exceptional control, discipline and technical mastery rather than generic rage-based power.

33. Ten’no Clan

Shinichi Ten’no

* Cold, disciplined.
* Iaido.
* Shadow Sweep.
* Important bloodline rivalry.

Yuta Ten’no

* Twin swords.
* Aggressive movement and flanking tendencies.
* Twin Purgatory.

Daisuke Ten’no

* Lightning-based sniper identity.
* Light Judgment.
* Smaller physical stature.

Preserve the clan connection without giving them identical silhouettes, weapons or animations.

34. Hathor-Related Characters

Michelle

* Close combat.
* Green Kan.
* Important connection to Nico and the village.

Miwa

* Wind saber.
* Tactical combat.
* Confrontation with Vasta.

Nikki

* Blades.
* Reconnaissance.
* Fast, agile fighting.

Vasta

* Fire concentration.
* Manipulates properties including heat, density and velocity.
* Distinct flame sword combat.
* Story opponent.

35. Rebellion and Aries Characters

Awar Aries

* Rejected prodigy.
* Rebel leader.
* Darkness.
* Gunblade.
* Perfect Counter.

Rose

* Green hair.
* Knight armor.
* Saber.
* Spycraft.
* Double-agent/rebellion-related role.

Amber repeatedly corrected Rose’s visual design in earlier artwork.

Rose must have green hair and knight armor. Do not substitute a generic red-haired or casually dressed woman.

Pierre

* Tall young character.
* Katana and firearm.
* Tactical right-hand role.
* Distinct precision fighting.

Dante Aries

* Towering 7’2” warlord.
* Earth and fire.
* Conqueror identity.
* Powerful, imposing combat.

Nox Aries

* Void and gravity-related prototype identity.

Seccla Aries

* Magic, blade and sigil-related prototype identity.

Verify the precise powers and canonical variants for these characters.

36. Heavy Fighters

Goro Voss

* Earth.
* Club.
* Heavy and broad physical build.

Mammon

* 6’7”.
* Earth.
* Odachi.
* Commander of the Thirteen Iron Rams.

Roger

* Fortress bruiser.
* Heavy brawler.

Baburu

* Crimson blade.
* Fire.
* Compact stature.
* Frontline knight identity.

These fighters should not become interchangeable heavy-character templates.

37. Diastre

The Fear Monger.

* Valdore.
* Threatening presence.
* Red-haired appearance in recovered source descriptions.
* Psychological fear-based abilities.
* Significant confrontation involving Rai, Diego and Nico.

Valdore is not simply a generic darkness attack.

The manga describes fear associated with his sweat and skin, causing even strong warriors to tremble.

The game’s presentation should communicate psychological pressure and fear through appropriate environmental effects, sound, camera behavior, character reactions and approved transformation art.

38. Legacy and Future Characters

Machai

Lightning, tactical combat.

Mahje

Lightning, speed and mobility. Preserve her short adult stature and important family connection; verify the precise relationship against the manga.

Raijin

Elder figure, thunder-related power and legacy significance.

Esther

Thunder-associated matriarchal identity.

Semuda

Pink flame and commanding presence.

Danpen Shikake and Danpen Tokei

Mysterious figures connected to Diego’s history.

Preserve their distinction, transformation/alternate-form relationships and narrative mystery.

The original prototype locked both future roster entries.

Do not unlock or reveal their complete abilities without an approved reason.

⸻

PART X — STORY MODE

39. Narrative Principles

Story Mode must be a substantial cinematic campaign adapted from the original manga.

It should not feel like:

* A slideshow of unrelated backgrounds.
* A long wall of exposition.
* A sequence of fights with minimal explanation.
* A generic AI-generated fantasy story.
* A completely rewritten interpretation of the manga.

Amber specifically requested more dialogue, better-developed cutscenes and speaker portraits.

Dialogue presentation

Whenever someone speaks:

* Display their name.
* Display their correct character portrait.
* Use a dedicated side-profile or appropriate dialogue bust sprite.
* Show expression variations where available.
* Highlight the active speaker.
* Change portraits when the speaker changes.
* Preserve their established personality.
* Support multilingual dialogue.

Dialogue should develop relationships and character motivations instead of simply summarizing the plot.

Additional dialogue can improve transitions and pacing, but must not contradict the manga.

Cinematic presentation

Use a mixture of:

* In-engine cinematic sequences.
* Approved animated transformation videos.
* Manga-faithful illustrations.
* Character close-ups.
* Camera pans.
* Environmental shots.
* Reaction shots.
* Character dialogue.
* Dramatic lighting.
* Sound effects.
* Music.
* Real gameplay encounters.

Major moments should receive substantially more attention than routine transitions.

⸻

40. ARC ONE — THE RECOMMENDATION MISSION

Mission 1 — The Explosion

Location: Malachai Manor.

Rai’s Kan causes a major explosion that damages the manor.

Adrian arrives following the incident.

The scene introduces Rai’s power, personality and lack of readiness despite his strength.

Use cinematic presentation rather than opening with a static exposition dump.

Mission 1 — The Recommendation Deal

Rai wants a recommendation letter.

He receives a mission involving disappearances near Honsu Village.

The mission establishes his objective and motivation.

Mission 2 — Forest Ambush

Rai and Shanti encounter masked attackers.

Playable encounter: Rai versus Forest Ambusher.

This is an appropriate opportunity to introduce basic combat mechanics naturally.

Mission 2 — Split in the Woods

The encounter scatters the group.

Shanti is separated from Rai.

Mission 3 — Shanti Alone

Playable encounter: Shanti versus Guard.

Shanti demonstrates that she is independently capable of fighting.

Her pink Kan should be prominent.

Mission 4 — A-Class Mercenary

Rai encounters Nico.

Both are investigating the kidnappers.

Playable encounter: Rai versus Nico.

Their first confrontation should establish their contrasting personalities and fighting styles.

Mission 4 — For Now

Rai and Nico establish an uneasy temporary alliance.

Their relationship should develop naturally.

Do not portray them as instant lifelong friends.

Mission 5 — Sinking into Darkness

A captured enemy disappears into a shadow portal.

Nico hesitates.

Rai follows.

The portal sequence deserves a cinematic transition.

Mission 5 — Curious Fortress

Rai reaches a fortress.

Playable encounter: Rai versus Fortress Guard.

Mission 6 — Prisoner Wing

Nico hears chains and discovers captives, including Shanti.

The fortress interior should feel atmospheric and dangerous.

Mission 6 — Nico versus Roger

Playable encounter: Nico versus Roger.

Roger blocks access to the prisoner wing.

Mission 7 — Merchandise

Rai follows a voice and encounters a mysterious red-haired captive girl.

Tenganisha/Tengansha reveals himself.

Preserve the original dialogue and circumstances.

Mission 7 — Detachment

Playable encounter: Rai versus Handler/Tenganisha.

His body-splitting ability should receive distinctive gameplay behavior rather than a generic attack animation.

Arc One Conclusion — The Trial Ahead

The recommendation mission concludes.

The larger world moves toward war.

Badge Trials content becomes available.

⸻

41. ARC TWO — THE BADGE TRIALS

Mission 8 — Terra City Registration

The participants arrive for registration.

The recommendation envelope is submitted.

Akila comments on Akira’s undefeated 300–0 record.

Introduce important examinees and character dynamics.

Mission 9 — Written Examination

The examination tests more than physical strength.

Topics include:

* Strategy.
* Leadership.
* Ethics.
* Resources.
* Intelligence.

A playable examination mechanic could be developed if approved, but it must not invent a new canonical outcome.

Mission 10 — The Floor Is Gone

The examination room breaks apart.

Participants fall into the open sky.

This should be an impressive cinematic sequence.

Mission 10 — Ride the Air Current

Akira demonstrates control of Kani and the air current.

Rai recalls Mahje and attempts to overcome his fear.

Preserve the intended demonstration of skill and control.

Mission 11 — Stone Wall Labyrinth

Participants land.

Large stone walls emerge and divide the groups.

They have 48 hours to locate the next entrance.

An interactive labyrinth may eventually enhance this section, but the manga’s established progression must remain intact.

Mission 12 — Rai versus Shinichi Ten’no

Shinichi, Yuta and Daisuke confront Rai.

Playable encounter: Rai versus Shinichi.

The confrontation relates to bloodline and legacy.

Mission 12 — Revelation of Blood

The history involving Kigen, Raijin and Ryojin is revealed.

Rai and Shinichi are descendants of a fractured legacy.

Handle this exposition carefully and accurately.

Mission 13 — Light and Void

Playable encounter: Rai versus Daisuke.

Daisuke’s Light Judgment is answered by Rai’s Void Calamity.

These attacks should receive their own visually distinctive presentation.

Mission 13 — Winner: Rai

Rai wins.

Questions remain concerning the Ten’no clan and Raijin.

Mission 14 — Nico versus Diastre

Nico and Michelle are surrounded by approximately fifteen opponents, including Diastre.

Nico eliminates the others.

Diastre remains.

Playable encounter: Nico versus Diastre.

Mission 14 — Valdore

The nature of Diastre’s fear ability becomes apparent.

Powerful warriors tremble.

Nico stands his ground without revealing his own ability.

This scene should feel unsettling and consequential.

Mission 15 — Rai and Diego versus Diastre

A major confrontation involving Rai and Diego.

The earlier implementation represented this as Rai versus Diastre, but the narrative describes both Rai and Diego.

Use this as an opportunity to restore the intended encounter, potentially through team combat or a cinematic partner system.

Confirm the intended player-control configuration.

Mission 15 — Dark Impulse / Dark Esplanade

Nightmares and hatred manifest.

Rai becomes Dark Impulse.

Diego becomes Dark Esplanade.

Diastre recognizes or sees their identities.

This is a major transformation sequence requiring high-quality cinematics and character-specific visuals.

Mission 16 — Memory of Blood

Location: Experimentation laboratory and Diego’s inner world.

Explore Diego’s history, experimentation, Mani’s suffering, Danpen’s offer, destruction and survival.

Do not reveal the history prematurely in character selection or earlier scenes.

Mission 17 — The Assassin Arrives

Rikku arrives.

She was hired to observe Rai.

Attacking him was an option.

Maintain the original circumstances and personality.

Mission 18 — Fire and Steel

Playable encounter: Miwa versus Vasta.

Miwa’s wind abilities confront Vasta’s concentrated fire.

Use their specific abilities rather than generic elemental attacks.

Mission 19 — The White Storm

Akira confronts Awar.

Akira demonstrates precise mastery and control.

The story moves toward its next phase.

Mission 20 — Reunited

Rai, Nico, Rikku, Mani, Diego and Akila regroup.

Michelle leaves to join the village group near the southern ridge.

Nico’s developing comradeship is significant.

Current Endpoint — The Path Forges Ahead

Akila knows where the next entrance is located.

The group interprets this as luck.

His hidden power continues to be foreshadowed.

The Badge Trials are not finished at the current recovered endpoint.

Do not invent a final arc, ultimate villain, ending or resolution.

The game should present the current endpoint as continued narrative progression or a cliffhanger.

⸻

42. Story Mission Selection

Preserve the existing mission shortcuts:

* Start Full Story.
* Recommendation Mission.
* Forest Ambush.
* Rai versus Nico.
* Fortress Rescue.
* Badge Trials Opening.
* Stone Wall Labyrinth.
* Fear Monger.
* Fire and Steel.
* Current Endpoint.

Maintain both full sequential progression and mission access according to the established unlock design.

There is an existing conflict between canonical story fighters and a prototype option that allowed player-selected fighters to override authored encounters.

For example, Shanti’s solo fight should not accidentally become Rai fighting in her place.

Recommended distinction:

* Canonical Story Mode follows manga characters.
* Free Replay or alternative battle mode permits fighter substitution.

Confirm this distinction before changing existing behavior.

⸻

PART XI — WORLD MAP

43. World Map Vision

The World Map should become a meaningful story and progression hub.

The original prototype contained region previews and location-selection foundations.

Locations include:

* Malachai Manor.
* Forest regions.
* Terra City.
* Kemt Academy.
* Southern Ridge.
* Experimentation laboratory.
* Dark Esplanade.
* Hidden Mountain Village.

Recommended development:

* Beautiful illustrated or 3D world representation.
* Selectable region nodes.
* Unlockable locations.
* Mission indicators.
* Story progress.
* Region previews.
* Travel transitions.
* Location descriptions.
* Locked future areas.

Do not invent the geography of the entire Calamity War universe.

The existing map was not a definitive representation of every country, territory or geographic relationship.

Interactive exploration may enhance the map, but should remain aligned with the creator’s actual world.

⸻

PART XII — BATTLE STAGES

44. Existing Arena Roster

Preserve all sixteen established selectable stages.

Stage	Visual identity
Moonlit Forest Path	Atmospheric nighttime forest
Moonlit Forest Ruins	Ancient ruins under the moon
Mystical Stone Ruins	Magical runes and ruined architecture
Southern Ridge Gate	Mountain pass and trial location
Valdore Nightmare Forest	Distorted crimson nightmare forest
Stone Wall Labyrinth	Blue-lit stone corridors
Terra Registration Plaza	Bright urban registration plaza
Kemt Academy Courtyard	Training courtyard and academy
Hovercraft Sky Deck	Sunset above the clouds
Dark Esplanade	Chained inner nightmare realm
Fortress Courtyard	Exterior fortress
Purple Torch Hall	Dark fortress interior
Kekku Experiment Lab	Machinery, chains, purple energy
Ruined Laboratory Arena	Destroyed laboratory
Hidden Mountain Village	Warm mountain refuge
Malachai Manor Ruins	Destroyed training grounds

3D stage requirements

Each stage should possess:

* Recognizable environmental design.
* Consistent scale.
* Clear combat space.
* Dynamic lighting.
* Appropriate textures.
* Environmental animation.
* Scene-specific atmosphere.
* Appropriate music.
* Depth and parallax.
* Cinematic camera opportunities.

Examples:

* Torch flames flickering in Purple Torch Hall.
* Moving trees and leaves in forests.
* Wind and banners in stone environments.
* Electricity and machinery in laboratories.
* Clouds and atmospheric movement around the hovercraft.
* Psychological distortion in Valdore Nightmare Forest.
* Chains and dark energy in Dark Esplanade.

Avoid adding random competitive damage hazards without approval.

⸻

PART XIII — TOURNAMENT MODE

45. Tournament Structure

The original tournament system was designed around:

* Thirteen CPU encounters.
* Increasing difficulty.
* Random valid stages.
* Best two out of three rounds.
* Tournament progression.
* Final victory or defeat.
* Replay or retry behavior.

Improve the presentation with:

* Tournament ladder graphics.
* Opponent announcements.
* Character-specific introductions.
* Progress indicators.
* Championship finale.
* Victory celebration.
* Appropriate tournament music.

Do not arbitrarily turn Tournament Mode into a new canonical manga storyline.

It can function as an arcade competition independent of the narrative campaign.

⸻

PART XIV — TRAINING MODE

46. Training Requirements

Training Mode must be a legitimate practice environment.

Existing established features:

* Infinite health.
* Full or continuously replenished KANI meter.
* Non-attacking training dummy.
* Reset function.
* Configurable CPU behavior.
* Independent difficulty.
* One-to-three-character practice teams.
* No ordinary match time limit.

Dummy behaviors:

* Idle.
* Block.
* Attack.

The default training dummy is associated with the shadow dummy design.

Existing folder reference: training_dummy_shadow.

Recommended enhancements:

* Input history.
* Move lists.
* Hitbox visualization.
* Frame data.
* Damage totals.
* Combo damage.
* Meter configuration.
* Practice recording and playback.
* Counter-hit practice.
* Guard configuration.
* Position reset.

An idle dummy must never unexpectedly attack.

Training should not modify Story Mode progress or unlock state.

⸻

PART XV — CALAMITY SPORTS

47. Sports Mini-Games

This was an established planned feature.

The previous menu contained:

* Basketball.
* Tennis.

These should eventually become playable mini-games featuring Calamity War characters.

Potential mechanics include:

* Character selection.
* Local competitive play.
* CPU opponents.
* Actual scoring.
* Character-specific movement.
* Appropriate special abilities.
* Distinct sports uniforms or approved costumes.
* Dedicated sports environments.
* Victory and defeat conditions.

Sports should maintain the game’s visual identity while providing a lighter alternative to combat.

The exact sports rules and special ability implementations were not fully recovered from the original discussions. Treat the above detailed enhancements as proposals.

Do not prioritize sports over completing the core fighting system, but do not remove the mode.

⸻

PART XVI — GALLERY AND EXTRA CONTENT

48. Gallery Categories

The original gallery structure includes:

* Characters.
* Stages.
* Cutscenes.
* Extras.

Character Gallery

* Approved character portraits.
* Full-body illustrations.
* Character bios.
* Age and height.
* Fighting style.
* Character statistics.
* Costume and form previews where unlocked.

Stage Gallery

* All sixteen stages.
* Large environmental previews.
* Descriptions.
* Scrollable navigation.

Previous versions had scrolling issues. Ensure that the entire stage collection can be viewed.

Cutscene Gallery

* Replay unlocked story cinematics.
* Replay transformation sequences.
* Replay special scenes.
* Maintain spoiler-sensitive unlocks.

Extras

Potential content:

* Approved concept art.
* Music.
* Manga-related artwork.
* Character design references.
* Developer information.
* Credits.

Do not reveal hidden future character information simply because their artwork exists in the game files.

⸻

PART XVII — SAVE SYSTEM AND PROGRESSION

49. Save and Load

The previous game included five Story Mode save slots.

Preserve this feature.

Save data should track:

* Current mission.
* Story progression.
* Completed battles.
* Difficulty.
* Save timestamp.
* Unlocked content.
* Relevant game settings.

Additional progression data may be added when corresponding systems are implemented.

Use stable scene and character identifiers rather than relying entirely on numeric array positions.

If migrating the original browser save format, preserve existing data where technically feasible or explicitly document incompatibilities.

Do not silently delete progress.

Story defeat must not advance the player to the next mission.

Retry should restore the appropriate encounter.

⸻

PART XVIII — LOCALIZATION

50. Language Support

Amber explicitly required:

* English.
* Japanese.
* Spanish.

English is the default.

The original request was to integrate the translations directly into the game code rather than merely supply external translation documents.

The new engine should preserve this functional requirement using its appropriate built-in resource architecture.

Translate:

* Main menu.
* Game modes.
* Settings.
* Character selection.
* Stage selection.
* Battle announcements.
* Pause menu.
* Victory and defeat.
* Training options.
* Tutorial messages.
* Story dialogue.
* Mission descriptions.
* Gallery navigation.
* Save and load interfaces.
* Error messages.

Artwork should not unnecessarily bake English text into backgrounds when the same element must support multiple languages.

Preserve proper names and Japanese terminology consistently.

The previous prototype had multilingual UI support, but complete translation of every story line was not verified.

Full multilingual coverage remains the target.

⸻

PART XIX — AUDIO AND SOUND DESIGN

51. Soundtrack and Audio

The original game already had music and placeholder sound effects.

Do not remove audio integration during migration.

Develop or preserve:

* Opening theme.
* Main menu music.
* Character selection music.
* Stage selection music.
* VS screen music.
* Stage-specific battle music.
* Story background music.
* Emotional scene music.
* Tournament music.
* Transformation music and effects.
* Victory music.
* Defeat music.

Combat audio

* Footsteps.
* Jumping.
* Landing.
* Sword impacts.
* Blade movement.
* Blocking.
* Energy charging.
* Lightning.
* Wind.
* Fire.
* Weapon-specific attacks.
* Heavy impact sounds.
* Transformation sounds.
* Knockout effects.

Announcer

Preserve:

* Round One.
* Round Two.
* Round Three.
* Fight!
* K.O.!
* Player One Wins.
* Player Two Wins.
* Game Over.

Earlier versions used speech synthesis as a fallback.

Replace placeholder speech with appropriately produced original or licensed voice recordings where feasible.

The desired experience includes cinematic anime-quality voice presentation.

Full character voice acting is a potential production enhancement and should use approved dialogue and voices.

⸻

PART XX — SETTINGS AND ACCESSIBILITY

52. Settings

Preserve the existing configuration system and improve its presentation.

Established settings include:

* Master volume.
* Mute.
* Announcer toggle.
* Language.
* CPU difficulty.
* Story difficulty.
* Story assist.
* Round timer.
* Health bars for each side.
* Health handicap.
* Training dummy behavior.
* Training difficulty.

Recommended additions:

* Separate music and sound-effect volume.
* Voice volume.
* Graphics quality.
* Resolution.
* Fullscreen.
* Controller settings.
* Key remapping.
* Subtitle options.
* Dialogue text speed.
* Reduced motion.
* Reduced screen shake.
* Reduced flashing effects.

The pause menu should support:

* Resume.
* Quick Settings.
* Move List.
* Main Menu.

Settings should be retained between sessions.

⸻

PART XXI — ART AND ANIMATION

53. Asset Preservation

Considerable artwork was created during the original development.

Asset categories include:

* Character selection portraits.
* Full-body character illustrations.
* Combat sprites.
* Idle sprites.
* Versus artwork.
* Character cards.
* Transformation artwork.
* Transformation videos.
* Manga panels.
* Stage backgrounds.
* Menu backgrounds.
* UI templates.
* Visual effects.
* Audio assets.

Existing UI template references include:

* character_select_1v1_template.png
* character_select_team_template.png
* stage_select_template.png
* ready_vs_template.png

These templates were intended to be reusable shells, not fixed screenshots with characters permanently embedded.

Dynamic characters, team members, names and controls should be rendered separately.

54. Art Consistency Requirements

Every new 3D model and illustration must preserve:

* Facial features.
* Eye color.
* Hair color.
* Hairstyle.
* Skin tone.
* Age.
* Height.
* Body proportions.
* Outfit.
* Armor.
* Weapons.
* Accessories.
* Symbols.
* Established expressions.
* Character-specific color palette.

The original approved illustrations are design references for the 3D models.

Do not redesign characters simply because a generic model is easier to produce.

Do not create inconsistent faces between:

* Character selection artwork.
* Combat models.
* Dialogue portraits.
* Transformation cinematics.
* Victory poses.
* Gallery artwork.

55. Animation Requirements

Every playable fighter should eventually have:

Basic locomotion

* Idle.
* Walk forward.
* Walk backward.
* Run or dash.
* Crouch.
* Jump anticipation.
* Jump ascent.
* Jump apex.
* Descent.
* Landing.

Combat animation

* Guard.
* Light attacks.
* Heavy attacks.
* Combo chains.
* Special attacks.
* Appropriate air attacks.
* Hit reactions.
* Block reactions.
* Knockback.
* Knockdown.
* Recovery.
* Knockout.

Character presentation

* Battle entrance.
* Character selection idle.
* Victory.
* Defeat.
* Character-specific gestures.
* Appropriate facial expressions.

Advanced animation

* Transformations.
* Super attacks.
* Ultimate attacks.
* Cinematic reactions.
* Character-specific environmental interactions where appropriate.

The initial sprite manifest contained twelve basic pose categories:

idle, walk_forward, walk_back, crouch, light, heavy, special, guard, jump, hurt, ko, victory.

Preserve those behavioral foundations while moving to a more sophisticated animation controller.

56. Animation Quality Standards

Reject:

* Floating feet.
* Foot sliding.
* Dislocated limbs.
* Unnatural twisting.
* Generic animations unrelated to weapons.
* Characters moving only by sliding across the ground.
* Attacks with no anticipation.
* Damage occurring before visual contact.
* Incorrect weapon hands.
* Model clipping.
* Character proportions changing between scenes.
* Recolored versions of the same animation presented as unique powers.

Characters must occupy consistent physical space.

Hitboxes should correspond to actual attack animation.

Weapon trails should follow the moving weapon.

Root motion and camera movement must cooperate with combat collision and arena boundaries.

⸻

PART XXII — VISUAL EFFECTS AND CINEMATIC QUALITY

57. Visual Effects

Develop visually distinct effects for:

* Lightning.
* Darkness.
* Void.
* Wind.
* Earth.
* Fire.
* Pink Kan.
* Green Kan.
* Fear.
* Sigils.
* Weapon trails.
* Impact bursts.
* Transformations.
* Portals.
* Energy charging.
* Environmental destruction where approved.

The effects should have depth, controlled intensity and recognizable character-specific behavior.

Avoid using the same particle explosion with different colors for every ability.

58. Cinematic Camera

Use camera movement intentionally.

Appropriate moments include:

* Battle introductions.
* Character entrances.
* Major specials.
* Transformations.
* Critical attacks.
* Ultimate finishers.
* Knockouts.
* Victory scenes.
* Story cinematics.

The regular fighting camera must remain readable and responsive.

Cinematic effects should return cleanly to gameplay.

Do not create constant camera movement that makes fighting difficult.

59. Production Quality Standard

Amber has repeatedly emphasized that this game should not look like obvious AI-generated slop.

That means:

* Consistent anatomy.
* Consistent faces.
* Intentional lighting.
* Professional typography.
* Coherent UI design.
* Accurate assets.
* Smooth transitions.
* Real movement.
* Distinct combat mechanics.
* Thoughtful animation.
* Meaningful dialogue.
* High-quality audio.
* Strong visual direction.

A beautiful screenshot alone is not evidence of a high-quality game.

The game must also look and feel excellent while someone is actively playing it.

⸻

PART XXIII — TECHNICAL DEVELOPMENT

60. Recommended Architecture

Use a scalable architecture separating:

* Game state.
* Character data.
* Character models.
* Animation controllers.
* Combat logic.
* Hit detection.
* Input handling.
* CPU behavior.
* Team management.
* Transformation logic.
* Stage data.
* Story scripting.
* Dialogue.
* Localization.
* Save management.
* Audio.
* UI.
* Visual effects.
* Camera behavior.

Create structured character definitions containing:

* Stable character ID.
* Display name.
* Age.
* Height.
* Faction.
* Biography.
* Combat attributes.
* Model reference.
* Portrait reference.
* Animation reference.
* Weapon definitions.
* Ability definitions.
* Transformation definitions.
* Audio references.
* Unlock status.

The previous repository included important data embedded in game.js, alongside reference folders and asset manifests.

Extract and preserve the actual working runtime data rather than assuming every reference file is current.

61. Migration Requirements

Because the game is moving into a 3D engine:

* Keep the original browser build as a reference.
* Inventory existing systems before replacing them.
* Preserve original artwork.
* Preserve existing story text.
* Preserve character identifiers.
* Document asset migration.
* Record removed, restored and replaced components.
* Avoid deleting previously implemented modes.
* Use version control.
* Maintain a playable build throughout development.

Do not call a feature complete merely because a button, menu or placeholder exists.

A battle mode is complete when the battle works.

A character is complete when the character can actually fight with an appropriate moveset.

A transformation is complete when it functions correctly in gameplay or the intended cinematic context.

⸻

PART XXIV — DEVELOPMENT ROADMAP

62. Phase 1 — Comprehensive Audit

Inventory the existing repository, artwork, models, code, animations, audio, character roster and story material.

Identify:

* Working systems.
* Broken systems.
* Missing assets.
* Duplicate assets.
* Incorrect character information.
* Prototype mechanics.
* Features lost during previous revisions.
* Unimplemented features.
* Canon conflicts.

63. Phase 2 — Restore the Game Shell

Restore and modernize:

* Main menu.
* Character selection.
* Stage selection.
* VS screen.
* Settings.
* Navigation.
* Localization foundation.

Preserve Amber’s approved visual direction.

64. Phase 3 — Rai Vertical Slice

Create a fully functional production-quality Rai model.

Include:

* Accurate design.
* Appropriate stature.
* Functional rig.
* Movement.
* Combat animations.
* Hit detection.
* Signature attacks.
* VFX.
* Battle entrance.
* Victory and defeat.

65. Phase 4 — Core Combat

Implement and refine:

* Movement.
* Attacks.
* Collision.
* Guarding.
* Combos.
* Hit reactions.
* KANI meter.
* Knockouts.
* Round progression.
* Input responsiveness.

66. Phase 5 — Animation Framework

Develop a scalable animation architecture that supports the entire roster without forcing every character to behave identically.

67. Phase 6 — Nico and Shanti

Develop Nico as the first substantial opposing fighter.

Then develop Shanti.

Demonstrate that the system supports three genuinely distinct fighting styles and designs.

68. Phase 7 — Powers and Transformations

Implement:

* Rai’s approved Overflow forms.
* Dark Impulse.
* Diego’s Dark Esplanade.
* Character-specific special abilities.
* Super and ultimate attacks.
* Other approved transformation systems.

69. Phase 8 — Cinematic VFX

Create production-quality:

* Energy effects.
* Weapon trails.
* Camera behavior.
* Impact effects.
* Transformation effects.
* Environmental atmosphere.

70. Phase 9 — Complete Battle HUD

Restore and improve:

* Health layers.
* KANI.
* Timer.
* Team indicators.
* Combo presentation.
* Round diamonds.
* Battle announcements.

71. Phase 10 — Manga-Faithful Story Campaign

Implement and expand the established story sequence.

Use authentic manga-based scenes, richer dialogue, character portraits and cinematic transitions.

Complete the available story through the recovered Badge Trials endpoint.

72. Phase 11 — Artificial Intelligence

Develop robust CPU behavior, character-specific strategies and four difficulty levels.

73. Phase 12 — Full Audio Production

Restore existing sound integration and develop polished music, effects, announcer presentation and approved character audio.

74. Phase 13 — Complete Roster

Expand the roster in controlled character groups.

Each fighter must meet visual, animation and gameplay standards before being considered complete.

Avoid generating thirty-five low-quality characters simultaneously.

75. Phase 14 — Advanced Game Modes

Complete:

* Team Battle.
* Asymmetric Battle.
* CPU versus CPU.
* Tournament.
* Training.
* World Map.
* Gallery.
* Calamity Sports.

76. Phase 15 — Localization, Controls and Accessibility

Complete English, Japanese and Spanish support.

Improve keyboard, controller, subtitle, settings and accessibility functionality.

77. Phase 16 — Balancing

Evaluate:

* Damage.
* Attack speeds.
* Combo potential.
* Movement.
* Meter economy.
* Defensive behavior.
* Team composition.
* Character matchups.
* Transformation balance.

Preserve narrative power hierarchy without unnecessarily making competitive gameplay unplayable.

78. Phase 17 — Quality Assurance

Test the entire game from a clean installation or fresh save.

Verify all:

* Menus.
* Modes.
* Characters.
* Stages.
* Controls.
* Team configurations.
* Battles.
* Story missions.
* Cutscenes.
* Languages.
* Saves.
* Audio settings.
* Unlocks.
* Transformations.
* Victory and defeat conditions.

79. Phase 18 — Final Production Polish

Perform comprehensive visual, gameplay, audio and performance refinement.

The finished game should look cohesive enough that someone unfamiliar with its development would recognize it as an intentionally designed anime fighting game.

The original roadmap placed the 2.5D/3D migration toward the latter stages. Since Amber has now elected to begin with a 3D engine, integrate that migration into the early foundation while retaining the remaining objectives.

⸻

PART XXV — TESTING AND ACCEPTANCE CRITERIA

80. Required Verification

Before calling the game complete, demonstrate:

* All nine main menu destinations function.
* Character selection displays the correct characters.
* No duplicate erroneous character entries.
* Locked characters remain appropriately locked.
* Both player previews work.
* All nine team-size combinations work.
* Player versus Player works.
* Player versus CPU works.
* CPU versus CPU works.
* All sixteen arenas are accessible.
* VS transitions work.
* Character attacks are responsive.
* Hitboxes align with animations.
* Characters have distinct movesets.
* Health layers work.
* KANI works.
* Transformations work as approved.
* Team switching works.
* Round transitions work.
* Knockouts work.
* Timer settings work.
* Pause freezes gameplay.
* Rematch preserves configuration.
* Tournament progression works.
* Training dummy behaves correctly.
* Story progresses correctly.
* Defeat does not skip missions.
* Five save slots function.
* Localization works.
* Audio settings work.
* Gallery navigation works.
* Character sizes are accurate.
* No major model or animation clipping.
* No generic placeholder artwork in finished sections.
* No broken asset references.
* No major performance problems.

81. First Major 3D Milestone

Before attempting the entire roster, produce an excellent playable vertical slice containing:

* Accurate 3D Rai.
* Accurate 3D Nico.
* One polished 3D arena.
* Professional main menu.
* Functional character selection.
* Functional stage selection.
* Dramatic VS screen.
* Responsive combat.
* Unique attacks.
* KANI.
* Health layers.
* CPU opponent.
* Round progression.
* Victory and defeat.
* Pause.
* Rematch.
* At least one polished story cutscene.

This vertical slice should demonstrate the actual quality standard for the remaining game.

Afterward, expand the system without losing that quality.

⸻

FINAL CREATIVE DIRECTION FROM CHATGPT

Claude, Amber’s ambition for Calamity War extends well beyond the original prototype.

The goal is a beautiful, cinematic, highly playable anime fighting game that respects an existing original manga universe.

The artwork, characters, game modes and mechanics already developed represent months of creative work.

Do not discard them.

Do not simplify the vision to make implementation easier.

Do not confuse prototype mechanics with finalized canon.

Do not replace established characters with generic AI-generated designs.

Do not invent manga events to fill missing content.

Do not describe placeholders as completed features.

Build a strong production foundation, preserve the existing creative identity, restore any features lost during earlier revisions, and elevate the game systematically until it reaches the intended quality.

Where information is missing, obtain it from the original manga, existing repository, approved art, earlier design documents or Amber and the original creator.

This handoff is from ChatGPT, which collaborated with Amber on the original Calamity War game design, mechanics, artwork direction and development planning beginning in June 2026.

For your reference, Amber: I also located the detailed 03_CALAMITY_WAR.md production specification we created on December 6. That contains additional technical details, prototype character statistics, combat parameters, asset architecture and implementation references.

The most important outstanding pieces of original material are the complete character height chart, manga dialogue transcripts, approved transformation designs and precise canonical power mechanics. I’ve deliberately left those open for verification rather than letting Claude build incorrect lore into the new engine.

And yes, I’m ready for the other job. 😭