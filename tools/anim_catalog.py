#!/usr/bin/env python3
"""Write docs/ANIMATION_CATALOG.md from assets/anim/library.json.

Every clip in the library, grouped by what it is (fight strike, hit reaction, idle, victory, sports, dance ...), with
where the game uses it today (which set / state / move) or, if unused, the home recommended for it.
Run:  python3 tools/anim_catalog.py
"""
import json, os, re

ROOT = os.path.join(os.path.dirname(__file__), '..')
LIB = json.load(open(os.path.join(ROOT, 'assets/anim/library.json')))
C, T = LIB['clips'], LIB['sets']

# where each clip is used: set -> key
used = {}
for sid, s in T.items():
    for k, v in s.items():
        if k.startswith('_') or k == 'inherit' or v is None: continue
        for cid in (v if isinstance(v, list) else [v]):
            if isinstance(cid, str): used.setdefault(cid, []).append(f'{sid}.{k}')

# recommended homes for clips nothing uses yet (the judgement calls, kept here so they are reviewable)
HOLD = {
    'brutal_assassination': 'Paired cinematic (attacker half). Needs its victim clip; then a finisher / Dark Impulse super.',
    'fist_fight_b': 'Choreographed exchange - story cutscenes, not live fights.',
    'fist_fight_b_1': 'Same motion as fist_fight_b.',
    'double_leg_takedown_attacker': 'Complete pair with the victim clip. A takedown grab for an MMA-style fighter - needs Aaron to name who has one.',
    'double_leg_takedown_victim': 'Victim half of the double-leg takedown.',
    'stable_sword_inward_slash': 'Sword users\' heavy slash - candidate for blade-style heavies once timed per character.',
    'heavy_weapon_swing': 'Two-handed heavy swing - Mammon (odachi) / Goro (club) heavy normal candidate.',
    'flying_bicycle_kick': 'Air kick - candidate for an airborne special (needs a character whose kit has one).',
    'back_flip_to_uppercut': 'Flashy special - candidate for a launcher super.',
    'surprise_uppercut': 'Moves 1.1 m - a rushing uppercut special.',
    'punch_to_elbow_combo': 'Multi-hit string - a rush super for a hand-to-hand fighter.',
    'elbow_punch': 'Close elbow - a short-range special for Akira / Michelle.',
    'drop_kick': 'Leaping drop kick - a special for a brawler (Roger?).',
    'illegal_headbutt': 'Headbutt - fits a brute (Goro / Diastre) if Aaron gives one a headbutt move.',
    'headbutt': 'Headbutt - as above.',
    'flying_knee_punch_combo': 'Knee + punch combo - Akira\'s Bakuhatsu Combination candidate.',
    'flying_knee_punch_combo_1': 'Alt take of the flying knee combo.',
    'block': 'Guard variant.', 'body_block_1': 'Guard variant.', 'center_block_1': 'Guard variant.', 'right_block': 'Guard variant (right arm high).',
    'dodging_1': 'Evade - sidestep variant.', 'idle_1': 'Crouched fighting idle - a low-stance character\'s idle.',
    'warrior_idle': 'Long relaxed idle - character select for weapon users.', 'crouch_to_stand_1': 'Get-up variant.',
    'female_standing_pose_1': 'Select-screen pose variant.', 'taunt_2': 'Same motion as taunt_1.', 'reaction_2': 'Same motion as reaction_1.',
    'receiving_an_uppercut': 'Big stagger - for an eff:"stagger" state if the sim gets one.',
    'jogging_stumble': 'Sports trip / "whoops" stumble.',
    'grab_and_slam': '(used by Goro / Mammon slams)',
    'dancing_twerk': 'Adult-only rule: Sports celebrations for confirmed adults only (Semuda, Baburu, Esther so far) - needs a per-character celebration hook first.',
    'sp_quarterback_pass': 'American football - no sport for it yet.', 'sp_receiver_catch': 'American football - no sport for it yet.',
    'punching_bag': 'Training mode flavour (hitting the bag between drills).', 'snatch': 'Weightlifting - Goro / Roger intro or a Sports flex.',
    'hurricane_kick': 'Spinning kick that ends mid-air - needs trimming before a kit can use it.',
    'illegal_elbow_punch': 'Dirty elbow - a brute special candidate.', 'jumping_down': 'Drop from a ledge - stage-break transitions.',
    'kicking': 'Replaced by mma_kick / side_kick for roundhouses.', 'punching': 'Replaced by hook / punching_1.',
    'dodging': 'Evade - sidestep variant.', 'crouch_to_stand': 'Get-up variant.', 'idle': 'Relaxed idle - story scenes.',
    'situp_to_idle': 'Get-up from lying on the back - a getup variant to test.', 'standing_up': 'Get-up variant to test.',
}
def hold(cid):
    if cid in HOLD: return HOLD[cid]
    if cid.startswith('adv_') and ('cover' in cid or 'sneak' in cid): return 'Stealth / cover - story infiltration scenes, not combat.'
    if cid.startswith('adv_idle'): return 'Standing idle - story scenes and menus.'
    if cid.startswith('adv_'): return 'Locomotion polish (turns, stops, jumps, landings) for Sports and story scenes.'
    if cid.startswith('sp_'): return 'Alternate take of a soccer move already wired.'
    if cid.startswith('nico_'): return 'Nico spare - more capoeira variety when his kit grows.'
    return 'spare'

def group(cid, c):
    f = (LIB['sources'].get(c.get('src'), {}) or {}).get('file', '')
    n = cid
    if '/dance/' in f or 'dancing' in n or 'hip_hop' in n or n.startswith('dance_'): return '7. Dances (Calamity Sports celebrations)'
    if n.startswith('sp_') or '/soccer/' in f: return '6. Sports - soccer, goalkeeping, football'
    if n.startswith('adv_'): return '5. Locomotion and adventure (run, walk, jump, fall, cover)'
    if '/nico/' in f or n.startswith('nico_'): return '8. Nico - capoeira (his only)'
    if 'spell' in n or 'magic' in n: return '9. Semuda - magic (hers only)'
    if re.search(r'hit|reaction|smashed|receiv|taking|thrown|stumble', n): return '2. Hit reactions, knockdowns, being thrown'
    if re.search(r'idle|stance|pose|stand', n): return '3. Idles, stances, get-ups'
    if re.search(r'victory|taunt|excited|cheer|celebrat|laugh|joy|clap|flex', n): return '4. Victory, taunts, intros'
    if re.search(r'block|dodg|guard|step|evade', n): return '1b. Defence and footwork'
    return '1. Strikes, throws, grapples'

groups = {}
for cid, c in C.items():
    groups.setdefault(group(cid, c), []).append(cid)

lines = ['# Calamity War animation catalog', '',
         f'Generated by `tools/anim_catalog.py` from `assets/anim/library.json` - {len(C)} clips.', '',
         'Rules: magic is Semuda\'s only; capoeira is Nico\'s only; hip-hop / dance is for Calamity Sports victories only; '
         'suggestive dances only for confirmed adults. Mixamo strikes go only to hand-to-hand fighters '
         '(Rai, Akira, Daisuke, Michelle, Roger, Diastre); weapon users keep their weapon motion.', '']
for g in sorted(groups):
    ids = sorted(groups[g]); n_used = sum(1 for i in ids if i in used)
    lines += [f'## {g}  ({len(ids)} clips, {n_used} in use)', '', '| Clip | Where it is used | Note |', '|---|---|---|']
    for cid in ids:
        where = ', '.join(sorted(set(used.get(cid, [])))) or ('**not used yet** - ' + hold(cid))
        lines.append(f"| `{cid}` | {where} | {C[cid].get('note', '')} |")
    lines.append('')
out = os.path.join(ROOT, 'docs/ANIMATION_CATALOG.md')
open(out, 'w').write('\n'.join(lines) + '\n')
print(out, len(C), 'clips,', sum(1 for i in C if i in used), 'in use')
