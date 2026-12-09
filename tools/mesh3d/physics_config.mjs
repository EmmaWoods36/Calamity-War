// Generates assets/models3d/physics.json and the per-character table in docs/SECONDARY_MOTION.md
// from the canon character data (engine3d/characters3d.js LOOKS) and the age gate (engine3d/secondary.js).
//   node tools/mesh3d/physics_config.mjs
// Re-run after changing a character's look or confirming an age. Hand edits to "tuning" in physics.json are kept.
import fs from 'node:fs';
const root = new URL('../../', import.meta.url);
globalThis.fetch = async () => ({ ok: false });           // secondary.js fetches its config in the browser; not needed here
const { LOOKS } = await import(new URL('engine3d/characters3d.js', root));
const { chestPhysicsAllowed, CONFIRMED_ADULT_WOMEN, AGE_PENDING, MINORS } = await import(new URL('engine3d/secondary.js', root));

const SKIP = new Set(['dante', 'awar', 'handler', 'danpen', 'training_dummy_shadow', 'dummy', 'ambusher', 'guard']);   // aliases / generic NPCs
const outPath = new URL('assets/models3d/physics.json', root), docPath = new URL('docs/SECONDARY_MOTION.md', root);
const old = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, 'utf8')) : { characters: {} };

function hairPlan(h = {}) {
  const L = h.len ?? .7, long = L >= .9;
  switch (h.style) {
    case 'dreads': case 'braids': return { bones: `SM_Hair_<lock>_01..0${long ? 4 : 3} - ${long ? '8-12' : '6-8'} locs/braids grouped into ${long ? 6 : 4} chains`, tune: { stiffness: long ? .34 : .42, damping: .8, gravity: .7 } };
    case 'long': return { bones: `SM_Hair_Back_01..0${L >= .7 ? 4 : 3} + SM_Hair_SideL/R_01..02`, tune: { stiffness: .38, damping: .8, gravity: .6 } };
    case 'curly': return { bones: `SM_Hair_<clump>_01..0${L >= 1 ? 3 : 2} - ${L >= 1 ? '4-6' : '3-4'} curl clumps`, tune: { stiffness: .55, damping: .78, gravity: .45, maxAngle: 40 } };
    case 'mane': return { bones: `SM_Hair_<clump>_01..03 - 4-6 heavy clumps`, tune: { stiffness: .5, damping: .78, gravity: .6, maxAngle: 45 } };
    case 'braidbun': return { bones: 'SM_Hair_Bun_01 (1 bone, bounce only)', tune: { stiffness: .8, damping: .75, gravity: .2, maxAngle: 12 } };
    case 'spiky': case 'sweep': case 'mohawk': return { bones: 'optional: SM_Hair_<tuft>_01 per spike group (very stiff, wind only)', tune: { stiffness: .85, damping: .75, gravity: .1, maxAngle: 12 } };
    case 'afro': return { bones: 'optional: SM_Hair_Afro_01 (1 bone, slight bounce)', tune: { stiffness: .9, damping: .75, gravity: .1, maxAngle: 6 } };
    case 'headband': return { bones: 'optional: SM_Hair_<tuft>_01 for loose tufts; headband tails only if the canon design has them (SM_Band_TailL/R_01..03)', tune: { stiffness: .8, damping: .78, gravity: .15, maxAngle: 15 } };
    default: return null;   // hood, bald, short, none
  }
}
function clothPlan(l) {
  const out = [], tune = { stiffness: .32, damping: .82, gravity: .75 };
  if (l.coat) { const c = l.coat; const long = (c.len || 1) >= 1; out.push(`coat: SM_Cloth_Coat<BackL|BackR${long ? '|FrontL|FrontR' : ''}>_01..0${long ? 4 : 3}${c.tattered ? ' (tattered: lower stiffness)' : ''}`); if (c.tattered) tune.stiffness = .26; if (long) tune.gravity = .85; }
  if (l.cape) out.push('cape: SM_Cloth_Cape<L|C|R>_01..04 (3 columns)');
  if (l.skirt) out.push(`skirt: SM_Cloth_Skirt<1-8>_01..0${(l.skirt.len || .8) >= .95 ? 3 : 2} around the waist${l.skirt.open ? ' (front opening: no front panel)' : ''}`);
  if (l.scarf) out.push('scarf: SM_Cloth_ScarfL/R_01..04');
  if (l.sash) out.push('sash ends: SM_Cloth_Sash<1|2>_01..03');
  if (l.wraps) out.push('loose wrap ends (only if modelled): SM_Cloth_Wrap<L|R>_01..02');
  if (l.fur) out.push('fur trim: SM_Cloth_Fur_01 (stiff)');
  if (l.top && (l.top.type === 'robe' || l.top.type === 'kimono')) out.push(`${l.top.type} sleeves/hem: SM_Cloth_Sleeve<L|R>_01..02, SM_Cloth_Hem<F|B>_01..02`);
  if (l.top && l.top.type === 'dress') out.push('dress hem: SM_Cloth_Hem<1-6>_01..02');
  if (l.pants && (l.pants.baggy || 1) >= 1.15) out.push('baggy trouser legs: SM_Cloth_Pant<L|R>_01 (stiff)');
  return out.length ? { bones: out.join('; '), tune } : null;
}
function accPlan(l) {
  const out = [];
  if (l.chain) out.push('chain/necklace: SM_Acc_Necklace_01..02');
  if (l.earrings) out.push('earrings: SM_Acc_Earring<L|R>_01');
  return out.length ? { bones: out.join('; '), tune: { stiffness: .25, damping: .85, gravity: .9 } } : null;
}
function ageStatus(id, l) {
  if (MINORS.includes(id)) return 'minor - never';
  if (AGE_PENDING[id]) return 'locked - ' + AGE_PENDING[id];
  if (CONFIRMED_ADULT_WOMEN[id]) return 'confirmed adult (' + CONFIRMED_ADULT_WOMEN[id] + ')';
  return l.sex === 'f' ? 'locked - age not confirmed' : 'n/a';
}

const chars = {}; const rows = [];
for (const [id, l] of Object.entries(LOOKS)) {
  if (SKIP.has(id)) continue;
  const hair = hairPlan(l.hair), cloth = clothPlan(l), acc = accPlan(l), chest = chestPhysicsAllowed(id);
  const prevTune = (old.characters[id] || {});
  const e = { sex: l.sex, chest_physics: chest, age_status: ageStatus(id, l) };
  if (hair) e.hair = Object.assign({}, hair.tune, prevTune.hair || {});
  if (cloth) e.cloth = Object.assign({}, cloth.tune, prevTune.cloth || {});
  if (acc) e.acc = Object.assign({}, acc.tune, prevTune.acc || {});
  if (chest) e.chest_bones = 'SM_Chest_L, SM_Chest_R (one bone each)';
  e.expected_bones = { hair: hair?.bones || 'none', cloth: cloth?.bones || 'none', accessories: acc?.bones || 'none' };
  if (prevTune.bones) e.bones = prevTune.bones; if (prevTune.colliders) e.colliders = prevTune.colliders;
  chars[id] = e;
  rows.push(`| ${id} | ${e.age_status} | ${hair ? hair.bones : '-'} | ${cloth ? cloth.bones : '-'} | ${acc ? acc.bones : '-'} | ${chest ? '**SM_Chest_L/R** (subtle)' : 'none'} |`);
}
const json = {
  _about: 'Secondary motion tuning per character (generated by tools/mesh3d/physics_config.mjs; see docs/SECONDARY_MOTION.md). stiffness = how fast a bone returns to rest, damping = velocity kept per frame (lower = more air drag), gravity = sag, maxAngle = swing limit in degrees. Chest physics is enforced by the age gate in engine3d/secondary.js and cannot be enabled here.',
  defaults: old.defaults || { stiffness: .5, damping: .85, gravity: .4, maxAngle: 70 },
  kinds: old.kinds || {},
  characters: chars
};
fs.writeFileSync(outPath, JSON.stringify(json, null, 1));
const doc = fs.readFileSync(docPath, 'utf8');
const table = ['| Character | Age status (chest physics) | Hair chains | Clothing chains | Accessories | Chest |', '|---|---|---|---|---|---|', ...rows].join('\n');
fs.writeFileSync(docPath, doc.replace(/<!-- TABLE -->[\s\S]*<!-- \/TABLE -->/, `<!-- TABLE -->\n${table}\n<!-- /TABLE -->`));
console.log('characters:', Object.keys(chars).length, '| chest physics:', Object.entries(chars).filter(([, e]) => e.chest_physics).map(([k]) => k).join(', '));
