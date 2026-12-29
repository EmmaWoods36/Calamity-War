// Calamity War — 3D character definitions + procedural cel-shaded fighter builder.
// Every fighter is a rigged hierarchy of joints driven by engine3d/poses.js.
// Look data is taken from each character's select card (assets/select_cards/*_select.png),
// which is treated as the source of truth for the character's design.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ---------------------------------------------------------------------------
// HEIGHT CHART (cm) — Calamity War Height Chart V2 (2026-12-07). 19 measurements recovered from the
// creator's June 2026 chart; entries flagged `est:true` are approved production estimates, subject to
// correction if the original chart is recovered. e.g. Daisuke 4'8" = 142, Rai 5'1" = 155, Dante Aries 7'2" = 218.
// Body proportions follow AGE, not height, so short adults (Mahje, Baburu) don't read as children.
// ---------------------------------------------------------------------------
const SK = {
  deep: '#4a2c1e', dark: '#5c3826', brown: '#7a4a30', medium: '#8f5a38', caramel: '#a66a45',
  tan: '#b9855c', light: '#d6a882', pale: '#e6c3a4', ember: '#b5543a'
};

// archetype: striker | blade | assassin | brute | mystic | dummy
// hair styles: short, headband, dreads, braids, braidbun, afro, spiky, long, curly, mohawk, sweep, bald, mane, hood, none
export const LOOKS = {
  rai:       { hNote2:'v1.19 Amber chose option C: 4\'10" (147 cm), was 155 estimate', sex:'m', h:147, age:12, est:true, build:'athletic', skin:SK.brown, hair:{style:'headband', color:'#141414', band:'#111111', bandMark:'#e0202f', bandKanji:'闇'}, top:{color:'#16161a', type:'vest'}, pants:{color:'#16161a', baggy:.9}, boots:'#0d0d0d', wraps:'#1c1c1c', weapon:{type:'katana', where:'hip', color:'#8fb4e6', glb:'rai_sword', glbLen:1.12, glbUp:'blade', glbGuard:.129, glbPivot:[0,0], glbSheath:true}, aura:'#3fa9ff', aura2:'#7b3cff', arch:'striker', element:'lightning' },
  nico:      { hNote2:'v1.19 Amber chose option C: 4\'11" (149 cm), was 157 estimate', sex:'m', h:149, age:12, est:true, build:'slim', skin:SK.deep, hair:{style:'dreads', color:'#1d3fd6', len:.55}, top:{color:'#121214', type:'tee'}, pants:{color:'#ecebe7', baggy:1.25}, boots:'#1a1714', chain:'#d9b04a', weapon:{type:'dual', where:'hands', color:'#5aa8ff', glow:true, soft:.45, grip:{mode:'grip', off:.62}, glb:'nico_blade', glbLen:1.05, glbUp:'blade', glbGuard:.17}, aura:'#1689ff', arch:'assassin', element:'blade' },
  shanti:    { sex:'f', h:165, age:15, est:true, build:'slim', skin:SK.deep, hair:{style:'braids', color:'#d4237f', len:1.1}, top:{color:'#141016', type:'bodysuit'}, pants:{color:'#141016', baggy:.85}, skirt:{color:'#cdb6e6', len:.95, open:true}, boots:'#121014', bootsHigh:true, earrings:'#e6b84a', aura:'#ff3aa5', arch:'mystic', element:'force' },
  adrian:    { sex:'m', h:183, age:21, est:true, build:'athletic', skin:SK.dark, hair:{style:'braidbun', color:'#5a2a9a'}, top:{color:'#18161c', type:'tee'}, coat:{color:'#ece9f2', trim:'#d9b04a', len:.9}, pants:{color:'#e9e7ee', baggy:1.2}, boots:'#141414', weapon:{type:'katana', where:'hip', color:'#cfd6e2', glb:'adrian_blade', glbLen:1.0, glbUp:'blade', glbGuard:.11}, aura:'#7e43ff', arch:'blade', element:'shadow' },
  malachai:  { sex:'m', h:193, age:36, est:true, build:'athletic', skin:SK.deep, hair:{style:'dreads', color:'#121212', len:1.0}, beard:'#121212', shades:true, top:{color:'#141414', type:'tee'}, coat:{color:'#ece9f2', trim:'#d9b04a', len:1.0}, pants:{color:'#e6e4ea', baggy:1.35}, boots:'#141414', aura:'#e8c66a', arch:'striker', element:'light', note:'v1.27.19 Aaron: Malachai gave his sword to Rai, so he fights unarmed (martial arts)' },
  rikku:     { sex:'f', h:160, age:12, ageNote:'12 per Aaron\'s Calamity War Encyclopedia (Dec 2026); the older 18 sheet is superseded', build:'slim', skin:SK.brown, hair:{style:'braids', color:'#1a1412', len:1.0}, top:{color:'#141414', type:'vest'}, pants:{color:'#151515', baggy:1.2}, boots:'#111', wraps:'#202020', weapon:{type:'knife', where:'hands', color:'#cfd6e2', count:1}, aura:'#d69c45', arch:'assassin', element:'shadow' },
  mani:      { hNote4:'v1.28 Aaron (2026-12-12): Mani and Akila are 11 and were reading 14 - both shorter than Rai; proportions approved. 135 cm (hair top ~1.40 m vs Rai ~1.48 m)', hNote3:'v1.24 Amber marked the lineup: too tall, head and body too big - 4\'7" (140 cm) pending Aaron\'s pages', hNote2:'v1.19 Amber chose option C: 4\'9" (145 cm), was 150 estimate', sex:'f', h:135, age:12, est:true, build:'athletic', skin:SK.medium, hair:{style:'dreads', color:'#22b5b0', len:.75, volume:1.4}, top:{color:'#e8e6e1', type:'armor', armor:'#d8d6d0', trim:'#d9b04a'}, pants:{color:'#1f5a5a', baggy:1.25}, boots:'#e8e6e1', bootTrim:'#d9b04a', chain:'#d9b04a', weapon:{type:'katana', where:'hip', color:'#cfe8ee', note:'one sword (Renji-style) per Aaron\'s encyclopedia'}, aura:'#42d8ff', arch:'blade', element:'wind' },
  diego:     { sex:'m', h:149, age:12, hNote:'v1.27.21 Amber: Diego and Rai are the same age (12, Aaron\'s encyclopedia) and about the same size - Rai is 147', build:'athletic', skin:SK.brown, hair:{style:'sweep', color:'#7c39ff'}, top:{color:'#2a2238', type:'tee', straps:'#5a3a24'}, scarf:'#4a2a7a', pants:{color:'#2a2238', baggy:1.2}, boots:'#1a1520', weapon:{type:'katana', where:'back', color:'#b8a8ff', note:'one sword per Aaron\'s encyclopedia', glb:'diego_katana', glbLen:1.0, glbUp:'blade', glbGuard:.145}, aura:'#8b45ff', arch:'blade', element:'dark' },
  akila:     { hNote4:'v1.28 Aaron (2026-12-12): Akila and Mani are 11 and were reading 14 - both shorter than Rai; proportions approved. 130 cm (his hair stands tall: top ~1.39 m vs Rai ~1.48 m)', hNote3:'v1.24 Amber marked the lineup: too tall, head and body too big - 4\'7" (140 cm) pending Aaron\'s pages', sex:'m', h:130, age:11, ageNote:'Amber 2026-12-11: 11 (June chart said 12); height 4\'9" (145 cm) from the Ch. 44 sports canon (the June chart said 4\'11")', build:'slim', skin:SK.brown, hair:{style:'afro', color:'#141010', band:'#e0731f'}, top:{color:'#2b4fa0', type:'gi'}, sash:'#e0731f', pants:{color:'#2b4fa0', baggy:1.2}, boots:'#7a5a3a', weapon:{type:'staff', where:'hands', color:'#6b4a2a', glb:'akila_staff', glbLen:1.643076923, glbUp:'blade', glbGuard:.5, extends:true}, aura:'#ffc14a', arch:'striker', element:'wind', god:true },
  akira:     { sex:'m', h:180, age:16, build:'athletic', skin:SK.tan, hair:{style:'spiky', color:'#e4e9f2', len:.6}, top:{color:'#1b2236', type:'kimono', pattern:'#3a6ac8'}, pants:{color:'#121620', baggy:1.25}, boots:'#0f0f12', aura:'#59a7ff', arch:'striker', element:'wind' },   // Calamity Kickboxing, no weapon (Aaron's sheet + Ch. 44); wind (handoff roster)
  shinichi:  { sex:'m', h:165, age:14, build:'slim', skin:SK.light, hair:{style:'long', color:'#111114', len:.9}, top:{color:'#121216', type:'suit', tie:'#0a0a0a'}, coat:{color:'#121216', len:.85, tattered:true}, pants:{color:'#121216', baggy:.95}, boots:'#0b0b0b', weapon:{type:'katana', where:'hip', color:'#cfd3dd'}, aura:'#a98cff', arch:'blade', element:'shadow' },
  yuta:      { sex:'m', h:147, age:12, build:'athletic', skin:SK.brown, hair:{style:'spiky', color:'#f2ead8', root:'#2a2420', len:.45}, top:{color:'#151515', type:'vest'}, pants:{color:'#eeece6', baggy:1.25}, boots:'#1a1714', wraps:'#222', weapon:{type:'katana', where:'hands', color:'#d8dde6', count:2}, aura:'#ffd27a', arch:'assassin', element:'speed' },
  daisuke:   { sex:'m', h:142, age:12, build:'athletic', skin:SK.tan, hair:{style:'spiky', color:'#121212', len:.55}, top:{color:'#eeece6', type:'gi', pattern:'#9a9a9a'}, sash:'#121212', pants:{color:'#eeece6', baggy:1.2}, boots:'#222', weapon:{type:'katana', where:'back', color:'#c9d3e0', glb:'daisuke_katana', glbLen:1.0, glbUp:'blade', glbGuard:.145}, aura:'#9fd8ff', arch:'striker', element:'lightning' },
  miwa:      { sex:'f', h:163, age:21, est:true, hNote:'Amber 2026-12-25: 5\'4" for now (Miwa is 21); Aaron may still give the real height', build:'athletic', skin:SK.deep, hair:{style:'curly', color:'#1d2a6b', len:.9}, top:{color:'#2d5edb', type:'armor', armor:'#b8bcc4', trim:'#2d5edb'}, cape:'#24408f', pants:{color:'#1e2f6a', baggy:1.0}, boots:'#a8acb4', weapon:{hiltAt:-0.055, type:'saber', where:'hands', color:'#d8e0ee', glb:'miwa_saber', glbLen:1.05, glbUp:'blade', glbGuard:.07}, aura:'#3a78ff', arch:'blade', element:'wind' },
  michelle:  { hNote3:'v1.25 Aaron: Awar and Michelle were a perfect height - they are kids (v1.24 raise reverted)', sex:'f', h:157, age:15, est:true, hNote:'Amber 2026-12-11: 15-16, exact age and height pending', build:'athletic', skin:SK.caramel, hair:{style:'braids', color:'#2e8a4a', len:1.0}, top:{color:'#f0eee8', type:'tank'}, pants:{color:'#4d5135', baggy:1.1}, boots:'#2a241c', wraps:'#3a3328', aura:'#2ec471', arch:'striker', element:'nature' },
  nikki:     { sex:'f', h:163, age:20, est:true, build:'slim', skin:SK.caramel, hair:{style:'curly', color:'#6e1626', len:.85}, top:{color:'#18161a', type:'tank'}, pants:{color:'#26262a', baggy:1.05}, boots:'#141414', weapon:{hiltAt:-0.022, type:'knife', where:'hands', color:'#d6dbe4', glb:'nikki_blade', glbLen:.55, glbUp:'blade', glbGuard:.11}, aura:'#e0476e', arch:'assassin', element:'blood' },
  awar_aries:{ hNote3:'v1.25 Aaron: Awar and Michelle were a perfect height - they are kids (v1.24 raise reverted)', sex:'m', h:152, age:12, build:'slim', skin:SK.light, hair:{style:'long', color:'#1a1012', len:.45}, top:{color:'#3a0e14', type:'armor', armor:'#2a0a0e', trim:'#b8862e'}, coat:{color:'#5a1218', len:.95, tattered:true}, pants:{color:'#22080c', baggy:1.0}, boots:'#140608', weapon:{type:'katana', where:'hip', color:'#cfd3dd', gun:true, dual:true}, aura:'#c41e30', arch:'blade', element:'dark' },
  rose:      { hNote2:'v1.19 Amber: Rose is 11 or 12 (June chart 21 / 5\'7" outdated); 150 cm estimate until the real height; her refined model is in progress', sex:'f', h:150, age:12, build:'athletic', skin:SK.caramel, hair:{style:'curly', color:'#1f8a4a', len:1.0}, top:{color:'#c9a03a', type:'armor', armor:'#c9a03a', trim:'#f0d27a'}, cape:'#1f2d6b', pants:{color:'#1f2d6b', baggy:1.0}, boots:'#c9a03a', weapon:{hiltAt:-0.04, type:'saber', where:'hands', color:'#e8d79a', glb:'rose_saber', glbLen:.95, glbUp:'blade', glbGuard:.11}, aura:'#21c46e', arch:'blade', element:'nature' },
  pierre:    { sex:'m', h:178, age:13, build:'slim', skin:SK.pale, hair:{style:'long', color:'#121012', len:.75}, top:{color:'#2a0c10', type:'armor', armor:'#3a1216', trim:'#7a1a1e'}, coat:{color:'#3a1216', len:1.0, tattered:true}, pants:{color:'#1a0a0c', baggy:1.0}, boots:'#0e0a0a', weapon:{type:'katana', where:'hip', color:'#d0d4dc'}, aura:'#d02a32', arch:'blade', element:'blood' },
  goro:      { sex:'m', h:213, est:true, hNote:'7 ft (213 cm) per Aaron\'s Calamity War Encyclopedia (Dec 2026)', age:18, ageNote:'approximately 18 per Amber 2026-12-10', build:'heavy', skin:SK.deep, hair:{style:'bald', color:'#111'}, beard:'#121212', top:{color:'#4a1414', type:'harness', armor:'#6b1c1c'}, pants:{color:'#2a1c18', baggy:1.3}, boots:'#1c1614', weapon:{type:'club', where:'shoulder', color:'#3a2c22', glb:'goro_club', glbLen:1.15, glbUp:'blade', glbGuard:.16, glbTilt:[.55, 0, -.35]}, aura:'#c43a2a', arch:'brute', element:'earth' },
  mammon:    { sex:'m', h:201, age:34, build:'huge', skin:SK.brown, hair:{style:'mane', color:'#151210', len:.8}, beard:'#151210', top:{color:SK.brown, type:'bare'}, cape:'#3a2a1e', fur:'#4a3a2a', pants:{color:'#2a1e16', baggy:1.25}, boots:'#1a1410', weapon:{type:'greatsword', where:'hands', color:'#8a2a22', glb:'mammon_odachi', glbLen:1.35, glbUp:'blade', glbGuard:.15}, aura:'#d0943a', arch:'brute', element:'earth' },
  dante_aries:{ sex:'m', h:254, hNote:'8\'4" approved by Amber 2026-12-10 (profile chart said 7\'2")', age:42, build:'huge', skin:SK.brown, hair:{style:'mane', color:'#151210', len:1.0}, beard:'#151210', top:{color:'#8a6a2a', type:'armor', armor:'#8a6a2a', trim:'#e0c060'}, cape:'#5a1414', pants:{color:'#2a1812', baggy:1.15}, boots:'#3a2a1a', weapon:{type:'greatsword', where:'hands', color:'#5a5a60', glb:'dante_sword', glbLen:1.12, glbUp:'handle', glbGuard:.27}, aura:'#ff7a2a', arch:'brute', element:'fire' },
  diastre:   { hNote2:'v1.19 Amber: bigger than Goro, Broly energy - 8\'0" (245 cm) placeholder until Aaron gives the exact height (June chart said 6\'2")', sex:'m', h:245, hNote:'6\'2" kept per Amber 2026-12-10', age:30, build:'huge', skin:SK.ember, hair:{style:'mane', color:'#e0201e', len:1.1, volume:1.6}, top:{color:SK.ember, type:'bare', marks:'#6a1a14'}, pants:{color:'#3a1414', baggy:1.3}, boots:SK.ember, wraps:'#2a1010', aura:'#ff1d24', arch:'brute', element:'fear' },
  nox_aries: { sex:'m', h:183, age:25, est:true, build:'slim', skin:SK.light, hair:{style:'long', color:'#121016', len:.4}, top:{color:'#1e1426', type:'armor', armor:'#24182e', trim:'#8a1a2a'}, coat:{color:'#1e1426', len:1.05, tattered:true, inner:'#7a1424'}, pants:{color:'#140e18', baggy:1.0}, boots:'#0e0a10', aura:'#7a3cff', arch:'mystic', element:'void' },
  seccla_aries:{ sex:'m', h:185, age:25, est:true, build:'athletic', skin:SK.tan, hair:{style:'long', color:'#1a1210', len:.4}, top:{color:'#5a1410', type:'armor', armor:'#6a1a14', trim:'#e0b050'}, coat:{color:'#6a1a14', len:1.0, inner:'#2a0a08'}, pants:{color:'#2a1210', baggy:1.0}, boots:'#3a2410', aura:'#ffc24a', arch:'mystic', element:'gold' },
  roger:     { sex:'m', h:193, age:30, est:true, build:'heavy', skin:SK.tan, hair:{style:'mohawk', color:'#0e0e0e'}, top:{color:'#141414', type:'tee'}, coat:{color:'#151515', len:1.05}, pants:{color:'#121212', baggy:1.0}, boots:'#0a0a0a', aura:'#d8d8d8', arch:'brute', element:'smoke' },
  tenganisha:{ sex:'m', h:183, age:28, est:true, build:'slim', skin:SK.light, hair:{style:'long', color:'#0e0e12', len:.55}, top:{color:'#121214', type:'turtleneck'}, coat:{color:'#141416', len:1.1}, pants:{color:'#101012', baggy:1.0}, boots:'#0a0a0a', chain:'#9a9a9a', aura:'#6a3ad0', arch:'mystic', element:'void' },
  baburu:    { sex:'f', h:152, age:21, build:'athletic', skin:SK.medium, hair:{style:'curly', color:'#2a7a3a', len:1.2}, top:{color:'#c9a03a', type:'armor', armor:'#c9a03a', trim:'#f0d27a'}, skirt:{color:'#a8231e', len:.75, open:true}, pants:{color:SK.medium, baggy:.8}, boots:'#c9a03a', weapon:{hiltAt:-0.035, type:'saber', where:'hands', color:'#e0302a', glow:true, glb:'baburu_saber', glbLen:1.0, glbUp:'blade', glbGuard:.11}, aura:'#49c36d', arch:'blade', element:'fire' },
  machai:    { sex:'m', h:180, age:16, build:'athletic', skin:SK.deep, hair:{style:'braids', color:'#141010', len:.85}, earrings:'#b07ae0', top:{color:'#2a1f46', type:'kimono', pattern:'#d9b04a'}, coat:{color:'#ece9f2', trim:'#d9b04a', len:.95}, pants:{color:'#e6e4ea', baggy:1.25}, boots:'#141414', aura:'#4fa7ff', arch:'mystic', element:'lightning' },
  mahje:     { sex:'f', h:147, age:18, build:'athletic', skin:SK.deep, hair:{style:'curly', color:'#141010', len:.9, volume:1.5, beads:'#d9b04a'}, top:{color:'#3a2050', type:'tank', pattern:'#d9b04a'}, skirt:{color:'#3a2050', len:.85, open:true}, pants:{color:SK.deep, baggy:.8}, boots:'#c99a3a', earrings:'#d9b04a', aura:'#b56cff', arch:'mystic', element:'lightning' },
  raijin:    { sex:'m', h:191, age:58, build:'athletic', skin:SK.brown, hair:{style:'dreads', color:'#a9a9ad', len:1.0}, beard:'#a9a9ad', top:{color:'#1c1c22', type:'kimono', pattern:'#6a6a70'}, coat:{color:'#ecebe6', trim:'#d9b04a', len:1.15}, pants:{color:'#2a2a30', baggy:1.3}, boots:'#141414', aura:'#c8d6ff', arch:'mystic', element:'lightning' },
  esther:    { sex:'f', h:168, age:54, build:'slim', skin:SK.caramel, hair:{style:'curly', color:'#7a2a22', len:1.0}, top:{color:'#1e2a5a', type:'dress', pattern:'#d9b04a'}, skirt:{color:'#1e2a5a', len:1.05, open:true}, coat:{color:'#ecebe2', trim:'#d9b04a', len:1.0}, pants:{color:SK.caramel, baggy:.75}, boots:'#141414', earrings:'#b07ae0', aura:'#f2d58a', arch:'mystic', element:'lightning' },
  semuda:    { sex:'f', h:173, age:25, est:true, build:'athletic', skin:SK.deep, hair:{style:'braids', color:'#e0458f', len:1.15}, top:{color:'#2a1030', type:'bodysuit', pattern:'#7a2a8a'}, pants:{color:'#1a0a1e', baggy:.8}, boots:'#120812', bootsHigh:true, aura:'#ff3ab4', arch:'mystic', element:'fire' },
  danpen_shikake:{ sex:'m', h:185, age:30, est:true, build:'slim', skin:'#1a1018', hair:{style:'hood', color:'#2a1030'}, eyes:'#ff2a8a', top:{color:'#1e0c22', type:'robe'}, coat:{color:'#24102a', len:1.2, tattered:true}, pants:{color:'#140810', baggy:1.0}, boots:'#0e080e', aura:'#c0287a', arch:'mystic', element:'void' },
  danpen_tokei:  { sex:'m', h:185, age:30, est:true, build:'slim', skin:'#10121a', hair:{style:'hood', color:'#141a3a'}, eyes:'#4a7aff', top:{color:'#0e1022', type:'robe'}, coat:{color:'#121630', len:1.2, tattered:true}, pants:{color:'#0a0c18', baggy:1.0}, boots:'#080a12', aura:'#3a5aff', arch:'mystic', element:'void' },
  dammo:     { sex:'m', h:178, age:30, est:true, build:'huge', skin:SK.light, hair:{style:'spiky', color:'#d8b24a', len:.55}, shades:true, top:{color:'#0e0e10', type:'tee', tie:'#060607'}, coat:{color:'#101012', len:.72}, pants:{color:'#0e0e10', baggy:1.0}, boots:'#080808', aura:'#4a1a8a', arch:'mystic', element:'shadow' },
  // Story-only enemies / extras
  ambusher:  { sex:'m', h:175, age:25, est:true, build:'athletic', skin:SK.tan, hair:{style:'hood', color:'#1c1c22'}, mask:'#2a2a30', top:{color:'#26262c', type:'tee'}, pants:{color:'#1c1c22', baggy:1.0}, boots:'#111', weapon:{type:'katana', where:'hands', color:'#b8bcc4'}, aura:'#8a8a96', arch:'blade', element:'shadow' },
  guard:     { sex:'m', h:183, age:30, est:true, build:'heavy', skin:SK.tan, hair:{style:'short', color:'#1a1410'}, helmet:'#4a4e5a', top:{color:'#3f424d', type:'armor', armor:'#5a5e6a', trim:'#8a8e9a'}, pants:{color:'#2a2c34', baggy:1.0}, boots:'#1a1a1e', weapon:{type:'saber', where:'hands', color:'#c0c4cc'}, aura:'#9aa0ac', arch:'blade', element:'steel' },
  wraith:    { sex:'m', h:191, age:30, est:true, build:'slim', skin:'#120a1a', hair:{style:'hood', color:'#1a0a28'}, eyes:'#b04aff', top:{color:'#1a0a28', type:'robe'}, coat:{color:'#24103a', len:1.25, tattered:true}, pants:{color:'#120a1a', baggy:1.0}, boots:'#0a0510', aura:'#8a2aff', arch:'mystic', element:'void' },
  vasta:     { sex:'m', h:178, age:21, build:'athletic', skin:SK.medium, hair:{style:'long', color:'#4a2068'}, eyes:'#b48aff', top:{color:'#17141a', type:'tee'}, coat:{color:'#3a1c52', len:1.2, tattered:true}, pants:{color:'#17141a', baggy:1.0}, boots:'#0e0c10', aura:'#a63cff', arch:'mystic', element:'fire' },   // Aaron's sheet, Dec 28 2026: 5'10", no sword
  dummy:     { sex:'m', h:178, age:25, est:true, build:'athletic', skin:'#2a2a32', hair:{style:'none', color:'#000'}, top:{color:'#2a2a32', type:'bare'}, pants:{color:'#22222a', baggy:.9}, boots:'#1a1a20', aura:'#9a9aaa', arch:'dummy', element:'shadow', mannequin:true }
};
LOOKS.dante = LOOKS.dante_aries;
LOOKS.awar = LOOKS.awar_aries;
LOOKS.handler = LOOKS.tenganisha;
LOOKS.danpen = LOOKS.danpen_shikake;
LOOKS.training_dummy_shadow = LOOKS.dummy;
// Kekkushin (creator-approved training dummy, replaces the shadow dummy): matte-black body, electric-blue eyes, golden-orange
// mouth; black steam is emitted at runtime (fight3d.js). This look is the stand-in body until the Kekkushin model is
// delivered; its own GLB then replaces it (assets/models3d/index.json "training_dummy_kekkushin").
LOOKS.training_dummy_kekkushin = Object.assign({}, LOOKS.dummy, { skin: '#0a0a0c', top: { color: '#0a0a0c', type: 'bare' }, pants: { color: '#09090b', baggy: .9 },
  boots: '#070709', aura: '#2ad4ff', eyeGlow: '#2ad4ff', mouthGlow: '#ffa21a', matte: true });
// v1.27 playable Kekkushin (team battles; may fill several slots): the Kekkushin dummy's body, but it fights for real.
LOOKS.kekkushin = Object.assign({}, LOOKS.training_dummy_kekkushin, { arch: 'brute', element: 'shadow' });
export function hasLook(id) { return !!LOOKS[id]; }

export function lookFor(id) { return LOOKS[id] || LOOKS.ambusher; }

// ---------------------------------------------------------------------------
// Shared materials
// ---------------------------------------------------------------------------
let gradientMap = null;
function toonGradient() {
  if (gradientMap) return gradientMap;
  const data = new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 225, 225, 225, 255, 255, 255, 255, 255]);
  gradientMap = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  gradientMap.minFilter = THREE.NearestFilter; gradientMap.magFilter = THREE.NearestFilter;
  gradientMap.needsUpdate = true;
  return gradientMap;
}
const matCache = new Map();
export function toon(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshToonMaterial({ color: new THREE.Color(color), gradientMap: toonGradient(), ...opts });
  matCache.set(key, m);
  return m;
}
function metal(color) {
  const key = 'metal' + color;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), metalness: .85, roughness: .28 });
  matCache.set(key, m); return m;
}
function softGlow(color, k = .5) {
  const key = 'soft' + color + k; if (matCache.has(key)) return matCache.get(key);
  const c = new THREE.Color(color);
  const m = new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color('#c8d2dc'), .55), emissive: c, emissiveIntensity: k, metalness: .7, roughness: .3 });
  matCache.set(key, m); return m;
}
function glowMat(color, intensity = 2.2) {
  const key = 'glow' + color + intensity;
  if (matCache.has(key)) return matCache.get(key);
  const c = new THREE.Color(color).multiplyScalar(intensity);
  const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  matCache.set(key, m); return m;
}
let outlineMaterial = null;
function outlineMat() {
  if (outlineMaterial) return outlineMaterial;
  outlineMaterial = new THREE.ShaderMaterial({
    uniforms: { thickness: { value: 0.012 }, color: { value: new THREE.Color('#07050a') } },
    vertexShader: `uniform float thickness; void main(){ vec3 p = position + normal * thickness; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }`,
    fragmentShader: `uniform vec3 color; void main(){ gl_FragColor = vec4(color,1.0); }`,
    side: THREE.BackSide
  });
  return outlineMaterial;
}

// Mesh helper: adds a cel-shaded mesh + ink outline to a parent joint.
function part(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], outline = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scale);
  m.castShadow = true; m.receiveShadow = false;
  if (outline) {
    const o = new THREE.Mesh(geo, outlineMat());
    o.raycast = () => {};
    m.add(o);
  }
  parent.add(m);
  return m;
}
const geoCache = new Map();
function capsule(r, len) {
  const key = `c${r.toFixed(3)}_${len.toFixed(3)}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.CapsuleGeometry(r, Math.max(.001, len), 6, 12));
  return geoCache.get(key);
}
function sphere(r, ws = 16, hs = 12) {
  const key = `s${r.toFixed(3)}_${ws}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.SphereGeometry(r, ws, hs));
  return geoCache.get(key);
}
function cone(r, h, seg = 8) {
  const key = `k${r.toFixed(3)}_${h.toFixed(3)}_${seg}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.ConeGeometry(r, h, seg));
  return geoCache.get(key);
}
function box(w, h, d) {
  const key = `b${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.BoxGeometry(w, h, d));
  return geoCache.get(key);
}
function cyl(rt, rb, h, seg = 14, open = false) {
  const key = `y${rt.toFixed(3)}_${rb.toFixed(3)}_${h.toFixed(3)}_${seg}_${open}`;
  if (!geoCache.has(key)) geoCache.set(key, new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
  return geoCache.get(key);
}

// A limb segment: joint object at the top, capsule extending downward (-Y).
function limb(parent, name, len, r, mat, pos, rbot = r) {
  const j = new THREE.Object3D(); j.name = name; j.position.set(...pos); parent.add(j);
  const geo = rbot === r ? capsule(r, len - 2 * r) : cyl(r, rbot, len, 12);
  part(j, geo, mat, [0, -len / 2, 0]);
  return j;
}

// ---------------------------------------------------------------------------
// BUILDER
// ---------------------------------------------------------------------------
export function buildFighterModel(id, palette = 0) {
  const L = lookFor(id);
  const H = L.h / 100;                // meters
  const age = L.age || (L.h < 156 ? 12 : 25);
  const young = age <= 12, teen = age > 12 && age < 17;
  const headH = H / (young ? 6.2 : teen ? 6.8 : 7.3);
  const build = { slim: .9, athletic: 1, heavy: 1.28, huge: 1.22 }[L.build] || 1;
  const fem = L.sex === 'f';
  const W = (H / 1.78) * build;        // width scale

  const root = new THREE.Group(); root.name = `fighter_${id}`;
  const rig = {};
  const skin = toon(L.skin);
  const topM = toon(L.top.color);
  const pantsM = toon(L.pants.color);
  const bootM = toon(L.boots || '#111');

  // Proportions
  const legLen = H * (young ? .46 : teen ? .47 : .48);
  const thighL = legLen * .52, shinL = legLen * .48 - .05;
  const torsoL = H - legLen - headH - H * .035;
  const shoulderW = (fem ? .17 : .2) * W * (L.build === 'huge' ? 1.15 : 1);
  const hipW = (fem ? .1 : .085) * W;
  const limbR = .045 * W * (L.build === 'huge' ? 1.3 : L.build === 'heavy' ? 1.2 : 1);

  // Hips (root of skeleton)
  const hips = new THREE.Object3D(); hips.name = 'hips'; hips.position.y = legLen; root.add(hips); rig.hips = hips;
  part(hips, capsule(hipW * 1.15, hipW * .6), pantsM, [0, .02, 0], [0, 0, Math.PI / 2], [1, 1, .85]);

  // Spine / chest
  const spine = new THREE.Object3D(); spine.name = 'spine'; spine.position.y = .04; hips.add(spine); rig.spine = spine;
  const waistM = L.top.type === 'bare' ? skin : topM;
  const bellyR = L.build === 'heavy' ? .17 * W : .1 * W;
  part(spine, capsule(fem ? .085 * W : bellyR * .95, torsoL * .25), waistM, [0, torsoL * .2, 0], [0, 0, 0], [1, 1, L.build === 'heavy' ? 1.05 : .78]);
  const chest = new THREE.Object3D(); chest.name = 'chest'; chest.position.y = torsoL * .42; spine.add(chest); rig.chest = chest;
  const chestM = (L.top.type === 'bare' || L.top.type === 'harness') ? skin : (L.top.type === 'tank' || L.top.type === 'vest' ? topM : topM);
  part(chest, capsule(shoulderW * .62, torsoL * .22), chestM, [0, torsoL * .22, 0], [0, 0, 0], [1, 1, .72]);
  if (fem) {
    part(chest, sphere(.055 * W), chestM, [.05 * W, torsoL * .2, .07 * W], [0, 0, 0], [1, .9, .9]);
    part(chest, sphere(.055 * W), chestM, [-.05 * W, torsoL * .2, .07 * W], [0, 0, 0], [1, .9, .9]);
  }
  if (L.build === 'heavy') part(spine, sphere(bellyR * 1.15), skin, [0, torsoL * .15, .05], [0, 0, 0], [1.05, .95, 1.1]);
  if (L.top.type === 'bare' || L.build === 'huge') { // pecs/abs definition
    part(chest, sphere(.07 * W), skin, [.055 * W, torsoL * .27, .06 * W], [0, 0, 0], [1.1, .7, .6]);
    part(chest, sphere(.07 * W), skin, [-.055 * W, torsoL * .27, .06 * W], [0, 0, 0], [1.1, .7, .6]);
  }
  if (L.top.marks) for (let i = 0; i < 4; i++) part(chest, box(.012, .14, .01), toon(L.top.marks), [(i - 1.5) * .05 * W, torsoL * .15, .1 * W], [0, 0, (i % 2 ? .4 : -.4)], [1, 1, 1], false);
  if (L.top.type === 'armor' || L.top.type === 'harness') {
    const am = L.top.type === 'armor' ? metal(L.top.armor) : toon(L.top.armor);
    part(chest, capsule(shoulderW * .66, torsoL * .15), am, [0, torsoL * .27, .01], [0, 0, 0], [1.02, 1, .78]);
    if (L.top.trim) part(chest, cyl(shoulderW * .6, shoulderW * .6, .03, 16), metal(L.top.trim), [0, torsoL * .08, 0], [0, 0, 0], [1, 1, .75], false);
  }
  if (L.top.type === 'tank' || L.top.type === 'vest') { // bare shoulders
    part(chest, sphere(.06 * W), skin, [shoulderW * .55, torsoL * .38, 0]);
    part(chest, sphere(.06 * W), skin, [-shoulderW * .55, torsoL * .38, 0]);
  }
  if (L.top.type === 'kimono' || L.top.type === 'gi') { // open-collar V
    part(chest, box(.08 * W, torsoL * .32, .02), skin, [0, torsoL * .3, shoulderW * .45], [0, 0, 0], [1, 1, 1], false);
    if (L.top.pattern) part(chest, box(.05 * W, torsoL * .4, .02), toon(L.top.pattern), [.06 * W, torsoL * .26, shoulderW * .44], [0, 0, .35], [1, 1, 1], false);
  }
  if (L.top.tie) part(chest, box(.035 * W, torsoL * .35, .015), toon(L.top.tie), [0, torsoL * .24, shoulderW * .46], [0, 0, 0], [1, 1, 1], false);
  if (L.top.straps) { part(chest, box(.03, torsoL * .55, .02), toon(L.top.straps), [0, torsoL * .22, shoulderW * .46], [0, 0, .7], [1, 1, 1], false); }
  if (L.sash) part(spine, cyl(.11 * W, .11 * W, .06, 16), toon(L.sash), [0, torsoL * .08, 0], [0, 0, 0], [1, 1, .8], false);
  if (L.chain) part(chest, new THREE.TorusGeometry(.05 * W, .006, 6, 18), metal(L.chain), [0, torsoL * .3, .075 * W], [.25, 0, 0], [1, 1.25, 1], false);
  if (L.scarf) part(chest, cyl(.08 * W, .1 * W, .08, 14), toon(L.scarf), [0, torsoL * .5, 0], [0, 0, 0], [1, 1, .9]);
  if (L.fur) part(chest, capsule(shoulderW * .75, .02), toon(L.fur), [0, torsoL * .45, -.02], [0, 0, Math.PI / 2], [1, 1.4, 1.1]);

  // Shoulder pads (armor)
  if (L.top.type === 'armor') {
    part(chest, sphere(.085 * W), metal(L.top.armor), [shoulderW * .62, torsoL * .4, 0], [0, 0, 0], [1.1, .8, 1]);
    part(chest, sphere(.085 * W), metal(L.top.armor), [-shoulderW * .62, torsoL * .4, 0], [0, 0, 0], [1.1, .8, 1]);
  }
  if (L.top.type === 'harness') {
    part(chest, sphere(.11 * W), toon(L.top.armor), [-shoulderW * .65, torsoL * .4, 0], [0, 0, 0], [1.1, .8, 1]);
    part(chest, box(.05, torsoL * .8, .03), toon('#2a1a14'), [0, torsoL * .2, .12 * W], [0, 0, .6], [1, 1, 1], false);
  }

  // Neck + head
  const neck = new THREE.Object3D(); neck.name = 'neck'; neck.position.y = torsoL * .5; chest.add(neck); rig.neck = neck;
  part(neck, capsule(.035 * W * (L.build === 'huge' ? 1.4 : 1), .05), skin, [0, .04, 0]);
  const head = new THREE.Object3D(); head.name = 'head'; head.position.y = .08; neck.add(head); rig.head = head;
  const hr = headH * .5;
  part(head, sphere(hr, 20, 16), skin, [0, hr * .95, 0], [0, 0, 0], [.86, 1, .92]);
  part(head, sphere(hr * .55, 12, 10), skin, [0, hr * .42, hr * .3], [0, 0, 0], [1, .8, .9], false); // jaw
  // Eyes (anime style)
  const eyeColor = L.eyes || (L.god ? '#ffcc33' : '#1a1012');
  const eyeWhite = toon('#f4f2ee');
  rig.face = null;
  const face = { eyes: [], brows: [], hr };
  for (const sx of [1, -1]) {
    if (L.hair.style === 'hood') {
      part(head, sphere(hr * .1), glowMat(eyeColor, 3), [sx * hr * .3, hr * 1.0, hr * .78], [0, 0, 0], [1.3, .6, .5], false);
      continue;
    }
    if (L.shades) continue;
    if (L.eyeGlow) { face.eyes.push(part(head, sphere(hr * .15, 12, 10), glowMat(L.eyeGlow, 4), [sx * hr * .32, hr * 1.0, hr * .82], [0, 0, 0], [1.25, .7, .45], false)); continue; }
    face.eyes.push(part(head, sphere(hr * .19, 12, 10), eyeWhite, [sx * hr * .33, hr * 1.0, hr * .80], [0, 0, 0], [1.0, 1.25, .45], false));
    face.eyes.push(part(head, sphere(hr * .12, 10, 8), toon(eyeColor), [sx * hr * .32, hr * .98, hr * .86], [0, 0, 0], [1, 1.3, .4], false));
    face.brows.push({ sx, m: part(head, box(hr * .38, hr * .06, hr * .05), toon(L.hair.color === '#e4e9f2' || L.hair.color === '#f2ead8' || L.hair.color === '#a9a9ad' ? '#5a5a60' : '#141010'), [sx * hr * .33, hr * 1.25, hr * .83], [0, 0, sx * -.18], [1, 1, 1], false) });
  }
  face.eyes.forEach(e => e.userData.sy = e.scale.y);
  if (L.shades) part(head, box(hr * 1.25, hr * .22, hr * .12), toon('#050505', { emissive: new THREE.Color('#111') }), [0, hr * 1.02, hr * .78], [0, 0, 0], [1, 1, 1], false);
  if (L.mask) part(head, sphere(hr * 1.02), toon(L.mask), [0, hr * .7, hr * .08], [0, 0, 0], [.9, .55, .92], false);
  // Mouth: line (neutral), teeth (grit), open (shout/surprise), arc (smile / smirk)
  if (L.hair.style !== 'hood') {
    const mouth = new THREE.Group(); mouth.position.set(0, hr * .45, hr * .78); head.add(mouth);
    face.line = part(mouth, box(hr * (L.mouthGlow ? .42 : .25), hr * (L.mouthGlow ? .07 : .04), hr * .05), L.mouthGlow ? glowMat(L.mouthGlow, 3.2) : toon('#2a1414'), [0, 0, 0], [0, 0, 0], [1, 1, 1], false);
    face.open = part(mouth, sphere(hr * .13, 10, 8), toon('#3a0a10'), [0, -hr * .03, -.004], [0, 0, 0], [1.15, .8, .35], false);
    face.teeth = part(mouth, box(hr * .27, hr * .075, hr * .04), toon('#f4f2ee'), [0, 0, .003], [0, 0, 0], [1, 1, 1], false);
    face.smile = part(mouth, new THREE.TorusGeometry(hr * .13, hr * .022, 4, 12, Math.PI * .8), toon('#2a1414'), [0, hr * .1, 0], [0, 0, Math.PI * 1.1], [1, .7, 1], false);
    if (L.mouthGlow) face.open.material = face.teeth.material = face.smile.material = glowMat(L.mouthGlow, 3.2);
    face.open.visible = face.teeth.visible = face.smile.visible = false;
    rig.face = face;
  }
  if (L.beard) part(head, sphere(hr * .62), toon(L.beard), [0, hr * .38, hr * .3], [0, 0, 0], [1, .9, .9]);
  if (L.earrings) for (const sx of [1, -1]) part(head, new THREE.TorusGeometry(hr * .12, hr * .025, 6, 14), metal(L.earrings), [sx * hr * .86, hr * .62, 0], [0, Math.PI / 2, 0], [1, 1, 1], false);
  if (L.helmet) part(head, sphere(hr * 1.05, 16, 10), metal(L.helmet), [0, hr * 1.2, -.01], [0, 0, 0], [.92, .7, .98], false);

  rig.hairStrands = [];
  buildHair(head, L, hr, rig);

  // Arms
  const uaLen = H * .17, faLen = H * .155;
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? 1 : -1;
    const sleeve = (L.top.type === 'tank' || L.top.type === 'vest' || L.top.type === 'bare' || L.top.type === 'harness' || L.top.type === 'bodysuit' && fem) ? skin : topM;
    const coatSleeve = L.coat ? toon(L.coat.color) : sleeve;
    const ua = limb(chest, 'ua' + side, uaLen, limbR * 1.05, L.coat ? coatSleeve : sleeve, [sx * shoulderW * .62, torsoL * .38, 0]);
    if (L.build === 'huge' || L.build === 'heavy') part(ua, sphere(limbR * 1.5), L.coat ? coatSleeve : sleeve, [0, -uaLen * .3, 0], [0, 0, 0], [1, 1.4, 1]);
    const fa = limb(ua, 'fa' + side, faLen, limbR * .95, (L.coat && !L.coat.tattered) || L.top.type === 'gi' || L.top.type === 'kimono' || L.top.type === 'suit' || L.top.type === 'robe' ? (L.coat ? coatSleeve : topM) : skin, [0, -uaLen, 0], limbR * .8);
    if (L.wraps) part(fa, cyl(limbR * .95, limbR * .9, faLen * .45, 10), toon(L.wraps), [0, -faLen * .7, 0], [0, 0, 0], [1, 1, 1], false);
    if (L.coat && L.coat.trim) part(fa, cyl(limbR * 1.25, limbR * 1.35, .03, 12), metal(L.coat.trim), [0, -faLen * .82, 0], [0, 0, 0], [1, 1, 1], false);
    const hand = new THREE.Object3D(); hand.name = 'hand' + side; hand.position.y = -faLen; fa.add(hand);
    part(hand, sphere(limbR * 1.05), L.wraps ? toon(L.wraps) : skin, [0, -limbR * .6, 0], [0, 0, 0], [1, 1.15, .9]);
    rig['ua' + side] = ua; rig['fa' + side] = fa; rig['hand' + side] = hand;
  }

  // Legs
  for (const side of ['L', 'R']) {
    const sx = side === 'L' ? 1 : -1;
    const baggy = L.pants.baggy || 1;
    const th = limb(hips, 'th' + side, thighL, limbR * 1.35 * Math.max(.85, baggy * .95), pantsM, [sx * hipW * .75, 0, 0]);
    const sh = limb(th, 'sh' + side, shinL, limbR * 1.1 * baggy, pantsM, [0, -thighL, 0], limbR * (baggy > 1.1 ? 1.25 : .9));
    const ft = new THREE.Object3D(); ft.name = 'ft' + side; ft.position.y = -shinL; sh.add(ft);
    if (L.bootsHigh) part(sh, cyl(limbR * 1.1, limbR * .9, shinL * .95, 10), bootM, [0, -shinL * .5, 0]);
    else part(sh, cyl(limbR * 1.05, limbR * 1.0, shinL * .3, 10), bootM, [0, -shinL * .85, 0], [0, 0, 0], [1, 1, 1], false);
    part(ft, box(limbR * 2.1, .07, .2 * H / 1.78), bootM, [0, -.02, .05 * H / 1.78]);
    if (L.bootTrim) part(ft, box(limbR * 2.2, .02, .21 * H / 1.78), metal(L.bootTrim), [0, .02, .05], [0, 0, 0], [1, 1, 1], false);
    rig['th' + side] = th; rig['sh' + side] = sh; rig['ft' + side] = ft;
  }

  // Coat / skirt / cape (cloth panels hang from hips/chest and get secondary motion)
  rig.cloth = [];
  if (L.coat) {
    const cm = toon(L.coat.color, { side: THREE.DoubleSide });
    const len = legLen * (L.coat.len || 1) * .95;
    for (const [ang, w] of [[0, .55], [Math.PI * .55, .45], [-Math.PI * .55, .45], [Math.PI, .6]]) {
      if (ang === 0) continue; // open front
      const pivot = new THREE.Object3D(); pivot.position.set(Math.sin(ang) * hipW * 1.4, .05, Math.cos(ang) * hipW * 1.25); pivot.rotation.y = ang; hips.add(pivot);
      const g = cyl(.001, .001, 1);
      const panel = part(pivot, box(w * W * .32, len, .012), cm, [0, -len / 2, 0]);
      if (L.coat.tattered) panel.scale.x = .9;
      rig.cloth.push({ pivot, base: ang, front: ang === 0 });
      if (L.coat.trim) part(pivot, box(w * W * .32, .03, .016), metal(L.coat.trim), [0, -len + .02, 0], [0, 0, 0], [1, 1, 1], false);
    }
    // front open flaps
    for (const sx of [1, -1]) {
      const pivot = new THREE.Object3D(); pivot.position.set(sx * hipW * 1.0, .05, hipW * 1.2); hips.add(pivot);
      part(pivot, box(.12 * W, len, .012), cm, [sx * .02, -len / 2, 0]);
      rig.cloth.push({ pivot, base: 0, front: true, sx });
    }
    // coat body on chest
    part(chest, capsule(shoulderW * .66, torsoL * .25), cm, [0, torsoL * .2, -.015], [0, 0, 0], [1.04, 1.02, .76]);
    if (L.coat.inner) part(chest, box(shoulderW * .4, torsoL * .4, .01), toon(L.coat.inner), [0, torsoL * .2, shoulderW * .5], [0, 0, 0], [1, 1, 1], false);
    // high collar
    part(chest, cyl(shoulderW * .45, shoulderW * .5, .1, 14, true), cm, [0, torsoL * .5, -.02], [-.2, 0, 0], [1, 1, .85]);
  }
  if (L.skirt) {
    const sm = toon(L.skirt.color, { side: THREE.DoubleSide });
    const len = legLen * L.skirt.len;
    for (const ang of [Math.PI * .5, -Math.PI * .5, Math.PI, Math.PI * .75, -Math.PI * .75]) {
      const pivot = new THREE.Object3D(); pivot.position.set(Math.sin(ang) * hipW * 1.3, .04, Math.cos(ang) * hipW * 1.1); pivot.rotation.y = ang; hips.add(pivot);
      part(pivot, box(.15 * W, len, .01), sm, [0, -len / 2, 0]);
      rig.cloth.push({ pivot, base: ang });
    }
  }
  if (L.cape) {
    const pivot = new THREE.Object3D(); pivot.position.set(0, torsoL * .45, -shoulderW * .35); chest.add(pivot);
    const len = H * .62;
    part(pivot, box(shoulderW * 1.25, len, .012), toon(L.cape, { side: THREE.DoubleSide }), [0, -len / 2, 0]);
    rig.cape = pivot;
  }

  // Weapons
  rig.weapons = [];
  if (L.weapon) buildWeapon(rig, L, H, chest, hips, torsoL);

  if (L.mannequin && !L.matte) root.traverse(o => { if (o.isMesh && o.material !== outlineMat()) o.material = toon('#3a3a46', { emissive: new THREE.Color('#0a0a14') }); });
  // Kekkushin: one matte-black material for the whole body; the glowing eyes and mouth keep their own
  if (L.matte) { const mat = new THREE.MeshStandardMaterial({ color: '#0b0b0d', roughness: 1, metalness: 0 }); root.traverse(o => { if (o.isMesh && o.material !== outlineMat() && !o.material.userData?.glow && !(o.material.isMeshBasicMaterial)) o.material = mat; }); }

  // Rest-state record for pose blending
  rig.all = {};
  for (const k of ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'handL', 'uaR', 'faR', 'handR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR']) rig.all[k] = rig[k];
  rig.restHipY = legLen;
  rig.height = H;
  rig.legLen = legLen;
  rig.root = root;
  rig.hr = hr; rig.shoulderW = shoulderW; rig.torsoL = torsoL; rig.limbR = limbR;
  // Per-model material copies (the cache is shared), tagged by role so transformations can recolor one fighter.
  const roleOf = new Map();
  // outfit roles for costume colors (set in this order so a material shared by several parts keeps the most visible role)
  const DS = { side: THREE.DoubleSide };
  for (const c of [L.sash, L.scarf, L.hair.band, L.skirt && L.skirt.color, L.cape]) if (c) { roleOf.set(toon(c), 'accent'); roleOf.set(toon(c, DS), 'accent'); }
  roleOf.set(pantsM, 'pants'); roleOf.set(topM, 'top');
  if (L.coat) { roleOf.set(toon(L.coat.color), 'coat'); roleOf.set(toon(L.coat.color, DS), 'coat'); }
  roleOf.set(skin, 'skin'); roleOf.set(toon(L.hair.color), 'hair'); roleOf.set(toon(eyeColor), 'eyes'); roleOf.set(glowMat(eyeColor, 3), 'eyes');
  const cloneMap = new Map(); rig.mats = { skin: [], hair: [], eyes: [], top: [], pants: [], coat: [], accent: [], all: [] };
  const outl = outlineMat();
  root.traverse(o => {
    if (!o.isMesh || o.material === outl) return;
    let c = cloneMap.get(o.material);
    if (!c) {
      c = o.material.clone(); cloneMap.set(o.material, c);
      c.userData.baseColor = c.color.clone(); c.userData.baseEmissive = c.emissive ? c.emissive.clone() : null;
      c.userData.baseMetal = c.metalness; c.userData.baseRough = c.roughness;
      const r = roleOf.get(o.material); if (r) rig.mats[r].push(c);
      rig.mats.all.push(c);
    }
    o.material = c;
  });
  rig.form = null; rig.palette = 0; rig.hasCoat = !!L.coat;
  root.userData.rig = rig;
  if (palette) setPalette(root, palette);
  root.userData.look = L;
  return root;
}

// ---------------------------------------------------------------------------
// COSTUME COLORS — material swaps on the same model. Slot 0 is the canon look (story mode always uses it).
// Skin, hair, eyes and symbols never change. Mirror matches pick a different slot automatically.
// ---------------------------------------------------------------------------
export const PALETTES = [
  null,
  { name: 'Crimson', main: '#8a1a22', second: '#22222a', accent: '#d9b04a' },
  { name: 'Forest',  main: '#2c6a3a', second: '#e8e2d0', accent: '#e8e2d0' },
  { name: 'Royal',   main: '#4a2a8a', second: '#1a1a24', accent: '#8ab4ff' },
  { name: 'Ember',   main: '#d0641c', second: '#141414', accent: '#141414' },
  { name: 'Snow',    main: '#ecebe6', second: '#2a3a5a', accent: '#c03030' },
  { name: 'Teal',    main: '#1a8a8a', second: '#f0efe8', accent: '#f0efe8' },
  { name: 'Gold',    main: '#b8862a', second: '#3a2412', accent: '#3a2412' }
];
export function setPalette(root, idx) {
  const rig = root.userData.rig; if (!rig) return;
  const P = PALETTES[idx] || null;
  const paint = (list, col) => list.forEach(m => { if (col) m.color.set(col); else m.color.copy(m.userData.baseColor); });
  paint(rig.mats.top, P && (rig.hasCoat ? P.second : P.main));
  paint(rig.mats.pants, P && P.second);
  paint(rig.mats.coat, P && P.main);
  paint(rig.mats.accent, P && P.accent);
  rig.palette = P ? idx : 0;
  // keep transformation recolors on top
  if (rig.form) setFormVisual(root, rig.form);
}

// ---------------------------------------------------------------------------
// FACIAL EXPRESSIONS (from the reference pack's 12-expression sheets): brows, eyelids and mouth shapes.
// ---------------------------------------------------------------------------
const EXPR = {
  neutral:    { brow: 0,    by: 0,    eye: 1,    mouth: 'line' },
  determined: { brow: -.25, by: -.02, eye: .9,   mouth: 'line' },
  anger:      { brow: -.45, by: -.04, eye: .85,  mouth: 'teeth' },
  shout:      { brow: -.5,  by: -.03, eye: 1,    mouth: 'open', open: 1 },
  exert:      { brow: -.45, by: -.05, eye: .55,  mouth: 'teeth' },
  pain:       { brow: .35,  by: -.03, eye: .2,   mouth: 'teeth' },
  surprise:   { brow: .15,  by: .07,  eye: 1.25, mouth: 'open', open: .45 },
  concern:    { brow: .35,  by: .02,  eye: .95,  mouth: 'line' },
  smile:      { brow: .05,  by: .02,  eye: .7,   mouth: 'smile' },
  confident:  { brow: -.15, by: 0,    eye: .85,  mouth: 'smirk' },
  ko:         { brow: .2,   by: 0,    eye: .06,  mouth: 'open', open: .3 }
};
export function setExpression(root, name, blink = false) {
  const rig = root.userData.rig, F = rig && rig.face; if (!F) return;
  const e = EXPR[name] || EXPR.neutral, hr = F.hr;
  if (rig.exprKey === name + blink) return; rig.exprKey = name + blink;
  for (const b of F.brows) { b.m.rotation.z = -b.sx * (e.brow + .18); /* brow < 0 lowers the inner end (anger), > 0 raises it (worry) */ b.m.position.y = hr * (1.25 + e.by); }
  const eyeK = blink ? .08 : e.eye;
  for (const m of F.eyes) m.scale.y = m.userData.sy * eyeK;
  F.line.visible = e.mouth === 'line';
  F.teeth.visible = e.mouth === 'teeth';
  F.open.visible = e.mouth === 'open'; if (F.open.visible) F.open.scale.y = .8 * (e.open || 1);
  F.smile.visible = e.mouth === 'smile' || e.mouth === 'smirk';
  if (F.smile.visible) { const smirk = e.mouth === 'smirk'; F.smile.position.x = smirk ? hr * .05 : 0; F.smile.rotation.z = Math.PI * (smirk ? 1.22 : 1.1); F.smile.scale.set(smirk ? .8 : 1, smirk ? .55 : .7, 1); }
}

// ---------------------------------------------------------------------------
// TRANSFORMATION VISUALS (Overflow states, installs). visual = kit transform/buff visual spec or null to revert.
// Fields: skin, eyes, hair, hairGlow, marks, claws, horns, wings, spikes, metal, floatHair, scale, (aura/vapor/field handled by fight3d)
// ---------------------------------------------------------------------------
export function setFormVisual(root, visual) {
  const rig = root.userData.rig; if (!rig) return;
  const v = visual || {};
  const tint = (list, col, glow) => list.forEach(m => {
    if (col) m.color.set(col); else m.color.copy(m.userData.baseColor);
    if (m.emissive) { if (glow) m.emissive.set(glow); else if (m.userData.baseEmissive) m.emissive.copy(m.userData.baseEmissive); }
  });
  tint(rig.mats.skin, v.skin, v.skin ? '#000000' : null);
  tint(rig.mats.hair, v.hair, v.hairGlow ? new THREE.Color(v.hairGlow).multiplyScalar(.45) : null);
  rig.mats.eyes.forEach(m => { if (v.eyes) m.color.set(new THREE.Color(v.eyes).multiplyScalar(m.isMeshBasicMaterial ? 3 : 1.6)); else m.color.copy(m.userData.baseColor); if (m.emissive) { if (v.eyes) m.emissive.set(v.eyes); else if (m.userData.baseEmissive) m.emissive.copy(m.userData.baseEmissive); } });
  // metal skin (Machai's Iron Skin): skin turns to dark steel with sheen
  rig.mats.skin.forEach(m => { if (v.metal) { m.color.set('#6a6e78'); if (m.emissive) m.emissive.set('#1a1c22'); } });
  // accessory groups (built once, toggled after)
  const acc = rig.acc || (rig.acc = {});
  const H = rig.height, hr = rig.hr, sw = rig.shoulderW, tl = rig.torsoL, lr = rig.limbR;
  const darkMat = c => new THREE.MeshToonMaterial({ color: new THREE.Color(c), gradientMap: toonGradient() });
  const glow = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.4), toneMapped: false });
  const make = (key, fn) => { if (!acc[key]) { acc[key] = new THREE.Group(); fn(acc[key]); } return acc[key]; };
  const show = (key, on, fn, parent) => { if (!on && !acc[key]) return; const g = make(key, fn); if (!g.parent) parent.add(g); g.visible = !!on; };
  show('claws', v.claws, g => { for (const hand of [rig.handL, rig.handR]) { const cg = new THREE.Group(); for (let i = 0; i < 3; i++) { const c = part(cg, cone(lr * .22, H * .09, 5), darkMat('#e8e0d0'), [(i - 1) * lr * .45, -H * .06, lr * .3], [.25, 0, 0]); } hand.add(cg); g.userData.parts = (g.userData.parts || []).concat(cg); } }, rig.hips);
  if (acc.claws) acc.claws.userData.parts.forEach(c => c.visible = !!v.claws);
  show('horns', v.horns, g => { for (const sx of [1, -1]) part(g, cone(hr * .16, hr * .9, 7), darkMat('#2a2018'), [sx * hr * .55, hr * 1.55, -hr * .1], [-.35, 0, sx * -.5]); }, rig.head);
  show('wings', v.wings, g => { // bat-like membrane wings with finger bones
    const span = H * .42, memb = new THREE.MeshToonMaterial({ color: new THREE.Color('#3a2414'), gradientMap: toonGradient(), side: THREE.DoubleSide }), bone = darkMat('#1e140c');
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(span * .35, span * .32); sh.lineTo(span, span * .42); sh.quadraticCurveTo(span * .8, span * .1, span * .86, -span * .12); sh.quadraticCurveTo(span * .6, -span * .02, span * .55, -span * .3); sh.quadraticCurveTo(span * .35, -span * .1, span * .22, -span * .38); sh.quadraticCurveTo(span * .12, -span * .12, 0, -span * .05); sh.lineTo(0, 0);
    const geo = new THREE.ShapeGeometry(sh, 8);
    for (const sx of [1, -1]) {
      const w = new THREE.Group(); w.position.set(sx * sw * .3, tl * .42, -sw * .4); w.rotation.set(.15, sx * -.55, 0); w.scale.x = sx;
      const m = new THREE.Mesh(geo, memb); m.castShadow = true; w.add(m);
      for (const [tx, ty] of [[1, .42], [.86, -.12], [.55, -.3], [.22, -.38]]) { const len = Math.hypot(tx, ty) * span; const b = part(w, cyl(lr * .14, lr * .08, len, 5), bone, [tx * span / 2, ty * span / 2, .005], [0, 0, Math.atan2(ty, tx) - Math.PI / 2], [1, 1, 1], false); }
      g.add(w);
    }
  }, rig.chest);
  show('spikes', v.spikes, g => { const n = 7; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 1.6; part(g, cone(lr * .45, H * .13 * (v.spikes || 1), 5), darkMat('#1a1010'), [Math.sin(a) * sw * .5, tl * (.2 + .25 * Math.cos(a)), -sw * .42], [-1.1, 0, -a * .6]); } for (const ua of [rig.uaL, rig.uaR]) part(ua, cone(lr * .4, H * .08, 5), darkMat('#1a1010'), [0, -H * .05, -lr * 1.1], [-1.4, 0, 0]); }, rig.chest);
  show('marks', v.marks, g => { const m = glow('#ff2a3a'); for (let i = 0; i < 5; i++) part(g, box(.012, tl * .3, .008), m, [(i - 2) * sw * .2, tl * .25, sw * .5], [0, 0, (i % 2 ? .5 : -.5)], [1, 1, 1], false); for (const sx of [1, -1]) part(g, box(.01, hr * .5, .008), m, [sx * hr * .45, tl * .75, sw * .3], [0, 0, sx * .3], [1, 1, 1], false); }, rig.chest);
  if (acc.marks) acc.marks.children.forEach(c => { c.material.color.set(new THREE.Color(v.eyes || '#ff2a3a').multiplyScalar(2.4)); });
  rig.floatHair = !!v.floatHair;
  rig.formScale = v.scale || 1;
  root.scale.setScalar(rig.formScale);
  rig.form = visual || null;
}

const kanjiCache = new Map();
function kanjiTexture(ch, color) {
  const k = ch + color; if (kanjiCache.has(k)) return kanjiCache.get(k);
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = color; g.font = '900 104px "Yu Mincho","Hiragino Mincho ProN","Noto Serif JP","MS Mincho",serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = 6; g.fillText(ch, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; kanjiCache.set(k, t); return t;
}

function buildHair(head, L, hr, rig) {
  const hm = toon(L.hair.color);
  const st = L.hair.style;
  const vol = L.hair.volume || 1;
  const cap = (scale = [1, 1, 1], y = 1.12) => part(head, sphere(hr * 1.04, 18, 12), hm, [0, hr * (y + .24), -hr * .2], [0, 0, 0], [scale[0], Math.min(scale[1], .82), scale[2]]);
  const strand = (x, y, z, len, r, rx, rz, mat = hm) => {
    const pivot = new THREE.Object3D(); pivot.position.set(x, y, z); pivot.rotation.set(rx, 0, rz); head.add(pivot);
    part(pivot, cyl(r, r * .7, len, 6), mat, [0, -len / 2, 0]);
    rig.hairStrands.push({ pivot, rx, rz, len });
    return pivot;
  };
  if (st === 'none') return;
  if (st === 'bald') { part(head, sphere(hr * 1.0), toon(L.skin || '#4a2c1e', { emissive: new THREE.Color('#151010') }), [0, hr * 1.05, -.01], [0, 0, 0], [.88, .98, .94], false); return; }
  if (st === 'hood') {
    part(head, sphere(hr * 1.35, 18, 12), hm, [0, hr * 1.05, -hr * .15], [0, 0, 0], [1, 1.15, 1.1]);
    part(head, cone(hr * 1.2, hr * 1.4, 12), hm, [0, hr * 1.8, -hr * .45], [-.5, 0, 0]);
    part(head, sphere(hr * .95, 16, 12), toon('#050308'), [0, hr * .9, hr * .25], [0, 0, 0], [.85, .9, .7], false);
    return;
  }
  if (st === 'headband') {
    cap([.9, .62, .95], 1.18);
    part(head, cyl(hr * .92, hr * .92, hr * .28, 18, true), toon(L.hair.band), [0, hr * 1.25, 0], [0, 0, 0], [1, 1, 1.05]);
    if (L.hair.bandKanji) {
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(hr * .42, hr * .42), new THREE.MeshBasicMaterial({ map: kanjiTexture(L.hair.bandKanji, L.hair.bandMark || '#d2202f'), transparent: true, toneMapped: false }));
      plate.position.set(0, hr * 1.25, hr * .985); head.add(plate);  // a real 3D decal, so it is never mirrored
    } else if (L.hair.bandMark) part(head, box(hr * .3, hr * .15, .01), glowMat(L.hair.bandMark, 1.3), [0, hr * 1.25, hr * .97], [0, 0, 0], [1, 1, 1], false);
    for (const sx of [1, -1]) strand(sx * hr * .2, hr * 1.25, -hr * .9, hr * 1.6, hr * .08, 1.2, sx * .3, toon(L.hair.band));
    return;
  }
  if (st === 'short') { cap([.92, .7, .98], 1.12); return; }
  if (st === 'afro') {
    part(head, sphere(hr * 1.55 * vol, 18, 14), hm, [0, hr * 1.45, -hr * .2], [0, 0, 0], [1, .92, 1]);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, b = (i % 7) / 7; part(head, sphere(hr * .45), hm, [Math.cos(a) * hr * 1.3 * (1 - b * .3), hr * (1.2 + b * 1.1), Math.sin(a) * hr * 1.2 - hr * .2], [0, 0, 0], [1, 1, 1], false); }
    if (L.hair.band) { part(head, cyl(hr * 1.0, hr * 1.0, hr * .3, 18, true), toon(L.hair.band), [0, hr * 1.2, 0], [0, 0, 0], [1, 1, 1.05]); for (const sx of [1, -1]) strand(sx * hr * .3, hr * 1.2, -hr * .95, hr * 1.3, hr * .09, 1.1, sx * .4, toon(L.hair.band)); }
    return;
  }
  if (st === 'spiky') {
    cap([.95, .75, 1], 1.15);
    const len = (L.hair.len || .5) * hr * 2.4 * vol;
    const tipM = hm, rootM = L.hair.root ? toon(L.hair.root) : hm;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, up = i % 3 === 0 ? .2 : .9;
      const sp = part(head, cone(hr * .3, len * (.7 + (i % 4) * .15), 6), i % 2 ? tipM : rootM, [Math.sin(a) * hr * .55, hr * 1.45, Math.cos(a) * hr * .5 - hr * .15], [Math.cos(a) * up - .4, 0, -Math.sin(a) * up]);
    }
    for (let i = 0; i < 5; i++) part(head, cone(hr * .2, hr * .9, 5), hm, [(i - 2) * hr * .3, hr * 1.55, hr * .72], [1.9, 0, (i - 2) * .2]); // bangs
    return;
  }
  if (st === 'mohawk') {
    part(head, sphere(hr * .98), toon('#1c1814'), [0, hr * 1.05, -.01], [0, 0, 0], [.9, .96, .94], false);
    for (let i = 0; i < 7; i++) part(head, cone(hr * .22, hr * (1.2 + Math.sin(i * .5) * .4), 5), hm, [0, hr * (1.85 - Math.abs(i - 2) * .06), hr * (.6 - i * .28)], [-.6 + i * .12, 0, 0]);
    return;
  }
  if (st === 'sweep') {
    part(head, sphere(hr * .98), toon('#1c1814'), [0, hr * 1.05, -.01], [0, 0, 0], [.9, .96, .94], false);
    for (let i = 0; i < 6; i++) part(head, cone(hr * .3, hr * 1.9, 6), hm, [hr * (.1 - i * .05), hr * (1.7 - i * .04), hr * (.5 - i * .22)], [-1.0 - i * .1, 0, -.5]);
    return;
  }
  if (st === 'braidbun') {
    cap([.94, .8, .98], 1.1);
    part(head, sphere(hr * .55), hm, [0, hr * 2.0, -hr * .2]);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; part(head, capsule(hr * .1, hr * .9), hm, [Math.sin(a) * hr * .55, hr * 1.55, Math.cos(a) * hr * .5 - hr * .1], [Math.cos(a) * .55, 0, -Math.sin(a) * .55], [1, 1, 1], false); }
    return;
  }
  // Long hair families: dreads, braids, long, curly, mane
  const isDread = st === 'dreads', isBraid = st === 'braids', isCurly = st === 'curly', isMane = st === 'mane';
  cap([.98 * Math.min(vol, 1.2), .86, 1.02 * Math.min(vol, 1.2)], 1.1);
  const len = (L.hair.len || .8) * hr * 4.2;
  const count = isDread ? 22 : isBraid ? 26 : isCurly ? 18 : isMane ? 22 : 14;
  const r = hr * (isDread ? .17 : isBraid ? .1 : isCurly ? .26 : isMane ? .3 : .22) * (isDread ? Math.min(1.4, vol) : 1);
  for (let i = 0; i < count; i++) {
    const a = Math.PI * .5 + (i / (count - 1)) * Math.PI * 1.0 + (Math.random() - .5) * .1; // back half-circle
    const x = Math.cos(a) * hr * .85 * vol, z = Math.sin(a) * hr * .8 * -1 - hr * .1;
    const rx = .25 + Math.random() * .15, rz = -Math.cos(a) * .35 * vol;
    strand(x, hr * (1.3 + Math.random() * .3), Math.min(z, -hr * .15), len * (.75 + Math.random() * .3), r, rx, rz);
  }
  // front framing strands
  for (const sx of [1, -1]) strand(sx * hr * .85, hr * 1.3, hr * .15, len * .55, r * .9, -.05, sx * .14);
  if (L.hair.beads) for (let i = 0; i < 8; i++) part(head, sphere(hr * .07), metal(L.hair.beads), [Math.cos(i) * hr * .9, hr * (.8 + i % 3 * .25), -hr * .5], [0, 0, 0], [1, 1, 1], false);
  if (isMane || isCurly) part(head, sphere(hr * 1.05 * Math.min(vol, 1.3), 14, 10), hm, [0, hr * 1.3, -hr * .62], [0, 0, 0], [1.1, 1.1, .85]);
  if (st === 'long' || isCurly) for (let i = 0; i < 5; i++) part(head, cone(hr * .22, hr * 1.1, 5), hm, [(i - 2) * hr * .32, hr * 1.5, hr * .7], [2.2, 0, (i - 2) * .15]); // bangs
}

function buildWeapon(rig, L, H, chest, hips, torsoL) {
  const w = L.weapon;
  const s = H / 1.78;
  // v1.07: w.soft = a lit blade with an emissive tint instead of a pure-light bar, so it reads as a weapon without
  // washing out the body motion (Shun's note on Nico's two very bright blades)
  const bladeM = w.glow && w.soft ? softGlow(w.color, w.soft) : w.glow ? glowMat(w.color, 1.6) : metal(w.color);
  const make = (type, sheathed = false) => {   // v1.27.22: a sheathed copy keeps the drawn scabbard look - the modelled blade is for the hand
    const g = new THREE.Group();
    if (type === 'katana' || type === 'saber' || type === 'gunblade') {
      const len = (type === 'saber' ? .85 : .9) * s;
      part(g, box(.025, .22 * s, .03), toon('#1a1412'), [0, .11 * s, 0]);                // grip
      part(g, cyl(.05, .05, .015, 10), metal('#c9a03a'), [0, .0, 0], [0, 0, 0], [1, 1, 1], false); // guard
      const blade = part(g, box(.012, len, .045), bladeM, [0, -len / 2, 0]);
      if (type === 'gunblade') part(g, box(.05, .12, .06), metal('#2a2a2e'), [0, -.05, 0.03]);
      g.userData.tip = new THREE.Vector3(0, -len, 0); g.userData.len = len;
    } else if (type === 'knife') {
      part(g, box(.02, .1 * s, .025), toon('#1a1412'), [0, .05, 0]);
      part(g, box(.01, .28 * s, .035), bladeM, [0, -.14 * s, 0]);
      g.userData.tip = new THREE.Vector3(0, -.28 * s, 0); g.userData.len = .28 * s;
    } else if (type === 'staff' || type === 'spear') {
      const len = (type === 'spear' ? 2.0 : 1.5) * s;
      part(g, cyl(.022, .022, len, 8), toon(w.color), [0, -len * .15, 0]);
      if (type === 'spear') part(g, cone(.05, .3, 6), metal('#d0d4dc'), [0, -len * .65 - .14, 0], [Math.PI, 0, 0]);
      g.userData.tip = new THREE.Vector3(0, -len * .65, 0); g.userData.len = len * .65;
    } else if (type === 'club') {
      part(g, cyl(.03, .03, .35 * s, 8), toon('#2a1e16'), [0, .1, 0]);
      part(g, cyl(.13 * s, .09 * s, .85 * s, 10), toon(w.color), [0, -.45 * s, 0]);
      for (let i = 0; i < 8; i++) part(g, cone(.03, .1, 5), metal('#8a8a8a'), [Math.cos(i) * .12 * s, -.3 * s - (i % 3) * .2 * s, Math.sin(i) * .12 * s], [0, 0, Math.PI / 2 * (i % 2 ? 1 : -1)], [1, 1, 1], false);
      g.userData.tip = new THREE.Vector3(0, -.85 * s, 0); g.userData.len = .85 * s;
    } else if (type === 'greatsword') {
      part(g, box(.04, .3 * s, .04), toon('#1a1412'), [0, .12, 0]);
      part(g, box(.22, .04, .06), metal('#9a7a3a'), [0, 0, 0]);
      part(g, box(.02, 1.35 * s, .16 * s), metal(w.color), [0, -.68 * s, 0]);
      g.userData.tip = new THREE.Vector3(0, -1.35 * s, 0); g.userData.len = 1.35 * s;
    } else if (type === 'guitar') {
      part(g, box(.04, .55 * s, .05), toon('#2a1a12'), [0, .05, 0]);
      part(g, sphere(.2 * s), toon(w.color), [0, -.35 * s, 0], [0, 0, 0], [1, 1.3, .3]);
      part(g, box(.06, .06, .02), glowMat('#ffd76a', 2), [0, -.3 * s, .06], [0, 0, 0], [1, 1, 1], false);
      g.userData.tip = new THREE.Vector3(0, -.55 * s, 0); g.userData.len = .55 * s;
    }
    if (w.glb && (!sheathed || w.glbSheath)) swapInWeaponGLB(g, w, s);   // glbSheath: this one is worn as it is (Rai's canon sword)
    return g;
  };
  const inHands = w.where === 'hands' || w.type === 'dual' || w.type === 'knife';
  const t = w.type === 'dual' ? 'katana' : w.type;
  const primary = make(t);
  // Hand-held weapons are rotated to point forward out of the fist.
  if (inHands || w.where === 'shoulder') {
    primary.rotation.set(-Math.PI / 2, 0, 0);
    rig.handR.add(primary); primary.position.y = -.05;
    rig.weapons.push(primary);
    if (w.extends) rig.extendPole = true;   // v1.28 Akila's pole extends (fight3d)
    if (w.type === 'dual' || (w.type === 'knife' && w.count !== 1) || w.count === 2) {
      const second = make(t); second.rotation.set(-Math.PI / 2, 0, 0); second.position.y = -.05; rig.handL.add(second); rig.weapons.push(second);
    }
  } else {
    // Sheathed weapon on back/hip, but blade-archetype attacks still draw a slash trail from the hand.
    const sheath = make(t, true);
    // v1.28: placed to sit OUTSIDE the GLB body (it used to hide inside the mesh). Hip: hilt forward at the side, blade
    // running back and a little down (Aaron's pages); back: diagonal across the shoulder blades
    if (w.where === 'back') { sheath.position.set(0, torsoL * .25, -.21 * s); sheath.rotation.set(0, 0, 2.5); chest.add(sheath); }
    else { sheath.position.set(.155 * s, .03, .03 * s); sheath.rotation.set(1.38, 0, -.12); hips.add(sheath); }   // v1.28 (Amber: "Rai's sword is still floating"): tucked against the hip, running back along the thigh
    if (w.count === 2) { const s2 = make(t, true); s2.position.copy(sheath.position); s2.position.x *= -1; s2.rotation.set(sheath.rotation.x, 0, -sheath.rotation.z); sheath.parent.add(s2); }
    // Drawn blade in hand appears during blade attacks
    const drawn = make(t); drawn.rotation.set(-Math.PI / 2, 0, 0); drawn.position.y = -.05; drawn.visible = false; rig.handR.add(drawn);
    rig.drawnBlade = drawn; rig.weapons.push(drawn);
    // v1.28 (Amber): the sheathed sword leaves its sheath while it is drawn; a pair (Diego, Mani) draws both
    rig.sheathWhere = w.where;
    rig.sheathed = sheath.parent.children.filter(o => o === sheath || (w.count === 2 && o !== sheath && o.parent === sheath.parent && o.userData.len === sheath.userData.len && o !== drawn));
    if (w.count === 2) { const d2 = make(t); d2.rotation.set(-Math.PI / 2, 0, 0); d2.position.y = -.05; d2.visible = false; rig.handL.add(d2); rig.drawnBlade2 = d2; rig.weapons.push(d2); }
  }
  // v1.28 (Aaron): Awar fights with a sword AND a gun - he can pull out either one or both. The pistol sits in the left
  // hand only for the moves that shoot (move.gun), the sword only for blade moves; a move with both shows both.
  if (w.gun) {
    const g = new THREE.Group(), gm = metal('#2a2a30'), hot = new THREE.MeshBasicMaterial({ color: '#ff3a4a' });   // v1.41 a laser pistol: glowing coils and emitter
    part(g, box(.035, .13 * s, .05), toon('#1a1412'), [0, .04, 0]);                                    // grip
    part(g, box(.045, .065, .2 * s), gm, [0, -.05, -.06 * s]);                                         // body
    part(g, box(.026, .034, .14 * s), gm, [0, -.05, -.2 * s]);                                         // barrel
    for (let i = 0; i < 3; i++) part(g, box(.04, .048, .012 * s), hot, [0, -.05, (-.165 - i * .035) * s]);   // coils
    part(g, box(.049, .014, .15 * s), hot, [0, -.05, -.06 * s]); part(g, box(.02, .024, .012), hot, [0, -.05, -.275 * s]);
    g.userData.tip = new THREE.Vector3(0, -.05, -.28 * s); g.userData.len = .28 * s;
    g.rotation.set(0, 0, 0); g.position.y = -.03; g.visible = false; rig.handL.add(g); rig.gun = g; rig.weapons.push(g);
  }
  if (w.dual) rig.dual = true;   // v1.28 Aaron: Awar dual-wields - sword in the right hand and pistol in the left, always out in a fight
  rig.weaponType = w.type;
  if (w.grip) rig.grip = Object.assign({}, w.grip);   // v1.16 weapons that turn with the GLB hand (mesh3d.js followWeapons)
}

// v1.27.17 modelled weapons (Amber's Tripo exports in assets/weapons/<name>.glb): the procedural weapon shows until the
// model loads, then is hidden and the model takes its place in the same frame of reference (guard at the origin, blade
// along -Y, grip along +Y). glbLen = total length in units of the body scale; glbUp = which end points +Y in the file;
// glbGuard = where the guard sits, as a fraction of the length from the handle end.
const _wcache = new Map();
function swapInWeaponGLB(g, w, s) {
  const url = new URL('../assets/weapons/' + w.glb + '.glb', import.meta.url).href;
  if (!_wcache.has(url)) _wcache.set(url, new GLTFLoader().loadAsync(url).then(r => { r.scene.userData.clips = r.animations || []; return r.scene; }).catch(() => null));
  _wcache.get(url).then(src => {
    if (!src) return;
    const m = src.clone(true), box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), L = (w.glbLen || 1) * s, k = L / size.y;
    m.scale.setScalar(k);
    if (w.glbUp === 'blade') m.rotation.x = Math.PI;                               // handle must end up on +Y
    const handleY = w.glbUp === 'blade' ? box.min.y : box.max.y, guardY = handleY + (w.glbUp === 'blade' ? 1 : -1) * size.y * (w.glbGuard ?? .25);
    const cx = w.glbPivot ? w.glbPivot[0] : (box.min.x + box.max.x) / 2, cz = w.glbPivot ? w.glbPivot[1] : (box.min.z + box.max.z) / 2;   // glbPivot: the middle of the grip, when a guard on one side pushes it off center (Rai)
    const holder = new THREE.Group(); holder.add(m); holder.name = 'weaponGLB';
    if (w.glbTilt) holder.rotation.set(w.glbTilt[0], w.glbTilt[1], w.glbTilt[2]);   // v1.28 (Amber: Goro's "ghost bat" through his shoulder)
    m.position.set(-cx * k, -guardY * k, -cz * k); if (w.glbUp === 'blade') m.position.set(-cx * k, guardY * k, cz * k);
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    g.children.slice().forEach(c => { c.visible = false; });
    g.add(holder);
    const bl = L * (1 - (w.glbGuard ?? .25)); g.userData.tip = new THREE.Vector3(0, -bl, 0); g.userData.len = bl; g.userData.hilt = w.hiltAt !== undefined ? w.hiltAt * s : Math.min(.09 * s, (L - bl) * .42);   // hiltAt: middle of the handle, above the guard line (negative: the line sits low on this one)
    // v1.28 Shun's extending staff: the weapon's own Extend clip, scrubbed per fighter (0 = at rest, 1 = fully out)
    const ext = (src.userData.clips || []).find(c => /extend/i.test(c.name));
    if (ext) { const mixer = new THREE.AnimationMixer(m), action = mixer.clipAction(ext); action.play(); action.paused = true; action.time = 0; mixer.update(0);
      g.userData.ext = { mixer, action, dur: ext.duration, tipNode: m.getObjectByName('Staff_Visual_Tip'), e: 0 };
      // v1.28.5 (Amber: extend like Goku's Power Pole): past the clip's own end the shaft keeps growing the same way the
      // clip grows it (Forward_Shaft scale, Forward_Cap pushed out), so a move can send the pole several times further
      const sh = m.getObjectByName('Forward_Shaft'), cap = m.getObjectByName('Forward_Cap');
      if (sh && cap) { const X = g.userData.ext; X.sh = sh; X.cap = cap; X.s0 = sh.scale.clone(); X.c0 = cap.position.clone();
        action.time = ext.duration; mixer.update(0); X.s1 = sh.scale.clone(); X.c1 = cap.position.clone(); action.time = 0; mixer.update(0); } }
  });
}
