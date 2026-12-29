// Calamity War — 3D arenas.
// v0.81: every stage gets its own foreground instead of the same gray platform and boulders:
//  • the floor is the painting's own ground (sampled where the walkable ground is, lighting removed, made seamless),
//    so the 3D floor matches the horizon of the backdrop it sits in front of
//  • per-biome props (trees/roots/grass, monoliths, continuous stone walls + torches, plaza lanterns & banners,
//    training posts, deck railing over a cloud sea, a floating platform over the void with chains, lab consoles/tanks…)
//  • per-biome lighting (moon, day, sunset, torch-lit, lab flicker) with local coloured point lights
//  • wet floors reflect (environment map from the painting), and footsteps use the right material (leaves, dust,
//    splashes, sparks, ash)
//  • props that come between the camera and the fighters fade out, so they never block the fight
//  • an unknown stage id gets an explicit, logged generic arena instead of silently recycling one
import * as THREE from 'three';
import { buildKit } from './stagekit.js';
import { makeCrowd, makeFarCrowd } from './sports/crowd.js';   // v1.28 Badge Trials stands: the Sports audience + packed far stands

export const ARENA_R = 9;
const TOURNEY_HALF = ARENA_R + 1.4, TOURNEY_H = 1.7;   // Badge Trials ring: half-width and height of the raised platform

// ---------------------------------------------------------------------------------------------- biome table
// floor: rectangle (fractions of the painting) where its walkable ground is; kind: surface type
const BIOMES = {
  forest:        { floor: [.3, .80, .7, .95], kind: 'earth', detail: 'forestFloor', kit: true, props: 'forest', light: 'forestMoon', foot: 'leaves' },
  moonlitRuins:  { floor: [.3, .80, .7, .95], kind: 'earth', props: 'forestRuins', light: 'moon', foot: 'leaves' },
  stoneRuins:    { floor: [.3, .70, .7, .80], kind: 'stone', detail: 'ruinSlabs', wear: 'ruin', props: 'monoliths', light: 'moonTeal', foot: 'dust' },
  southernRidge: { floor: [.25, .83, .75, .97], kind: 'earth', detail: 'dirt', kit: true, props: 'ridge', light: 'ridgeMoon', foot: 'dust' },
  redForest:     { floor: [.3, .74, .7, .86], kind: 'earth', props: 'redForest', light: 'blood', foot: 'ash' },
  stoneCorridor: { floor: [.3, .76, .7, .88], kind: 'wet', detail: 'ashlar', wear: 'hall', props: 'corridor', light: 'blueTorch', foot: 'splash' },
  terraPlaza:    { floor: [.3, .80, .7, .93], kind: 'tile', props: 'plaza', light: 'day', foot: 'dust' },
  academy:       { floor: [.3, .70, .7, .82], kind: 'tile', props: 'academy', light: 'day', foot: 'dust' },
  airship:       { floor: null, kind: 'deck', props: 'airship', light: 'sunset', foot: 'dust', edge: 'deck' },
  darkEsplanade: { floor: [.35, .68, .65, .78], kind: 'void', props: 'esplanade', light: 'void', foot: 'voidSparks', edge: 'void' },
  courtyard:     { floor: [.25, .83, .75, .97], kind: 'wet', detail: 'ashlar', wear: 'yard', props: 'courtyard', light: 'torch', foot: 'splash' },
  hall:          { floor: [.3, .74, .7, .90], kind: 'wet', detail: 'ashlar', wear: 'hall', props: 'hall', light: 'purpleTorch', foot: 'splash' },
  experimentLab: { floor: [.3, .74, .7, .86], kind: 'metal', props: 'lab', light: 'lab', foot: 'sparks' },
  ruinedLab:     { floor: [.3, .80, .7, .93], kind: 'stone', props: 'ruinedLab', light: 'lab', foot: 'dust' },
  village:       { floor: [.3, .78, .7, .92], kind: 'earth', props: 'village', light: 'dusk', foot: 'dust' },
  dojo:          { floor: [.25, .83, .75, .97], kind: 'earth', props: 'manor', light: 'day', foot: 'dust' },
  // v1.27.21 Aaron: Badge Trials final tournament arena (his art is the backdrop; the floor is a drawn arena, not the painting)
  finalArena:    { floor: [.35, .62, .65, .70], kind: 'polished', detail: 'arena', props: 'arena', light: 'arena', foot: 'dust', raised: 1.3 },   // raised competition ring (Aaron)
  // v1.27.22 (Amber): the Badge Trials tournament ring - a raised stone platform the fighters fight on top of, with stairs,
  // corner braziers, banners and a crowd in the stands, set in Terra's tournament plaza
  badgeTrials:   { floor: [.3, .80, .7, .93], kind: 'tile', detail: 'ashlar', props: 'tourney', light: 'day', foot: 'dust', edge: 'tourney' },
  // v1.28.4 Aaron's manga locations (Amber, painted from his panels). Each reuses the prop kit of the nearest existing
  // place; the floor patch is the open, unobstructed lower centre of the painting.
  umoyaRoad:     { floor: [.3, .72, .7, .88], kind: 'earth', detail: 'forestFloor', props: 'clearing', light: 'day', foot: 'leaves' },   // Ch.7-8 daylight road: an open clearing so the painted sunlit forest stays in view
  prisonerWing:  { floor: [.3, .74, .7, .92], kind: 'wet', detail: 'ashlar', wear: 'hall', props: 'prisonWing', light: 'torch', foot: 'splash' },    // Ch.11-12 chandelier hall
  hallCollapse:  { floor: [.3, .78, .7, .95], kind: 'wet', detail: 'ashlar', wear: 'ruin', props: 'hall', light: 'purpleTorch', foot: 'dust' }, // Ch.19-20 the hall breaking apart
  // v1.45.0 the fortress roof (Amber, Dec 24 2026): Aaron's own anime frames are the painting (tools/roof_plate.py)
  fortressRoof:  { floor: [.1, .80, .5, .99], kind: 'wet', detail: 'ashlar', props: 'roof', light: 'roofStorm', foot: 'splash', edge: 'roof', sky: ['bg_fortress_roof.webp', 'bg_fortress_roof_sky.webp'], rep: 17, half: 15.6 },
  ariesCity:     { floor: [.3, .78, .7, .95], kind: 'wet', detail: 'ashlar', wear: 'yard', props: 'ariesStreet', light: 'torch', foot: 'splash' }, // Ch.20-21 Aries street at night
  hathorGrounds: { floor: [.3, .72, .7, .92], kind: 'earth', detail: 'dirt', props: 'academy', light: 'day', foot: 'dust' },                  // Ch.23-31 mountain training yard
};
const LIGHTS = {
  moon:        { key: '#d0d8ff', keyI: 1.9, hemiI: .85, rimA: '#7aa8ff', rimB: '#c8d8ff' },
  ridgeMoon:   { lift: [1.3, .012], key: '#ffdcb4', keyI: 1.45, hemiI: .6, rimA: '#6f9cff', rimB: '#b8ccff', torch: '#ffb45a', rimI: .55, floorTint: '#d2b08a' },   // card: warm-lit path under a blue moon
  forestMoon:  { lift: [1.35, .014], key: '#ffdcb4', keyI: 2.3, hemiI: .85, rimA: '#5f8cff', rimB: '#a8c0ff', rimI: .5, floorTint: '#f0c8a0' },   // card: warm-lit road, blue night canopy
  moonTeal:    { key: '#a8e4ff', keyI: 1.7, hemiI: .85, rimA: '#4affd8', rimB: '#9fc0ff' },
  blood:       { lift: [1.35, .014], key: '#ff8a70', keyI: 1.5, hemiI: .65, rimA: '#ff3a2a', rimB: '#ff7a5a' },
  blueTorch:   { lift: [1.3, .012], key: '#9ab8ff', keyI: 1.0, hemiI: .6, rimA: '#4a8aff', rimB: '#9ab8ff', torch: '#4a9aff' },
  day:         { key: '#fff1dc', keyI: 2.8, hemiI: 1.25, rimA: '#bcd8ff', rimB: '#ffd8a8' },
  sunset:      { key: '#ffb070', keyI: 2.6, hemiI: 1.0, rimA: '#ff8a4a', rimB: '#8a7aff' },
  void:        { lift: [1.15, .01], key: '#e0a0ff', keyI: 1.4, hemiI: .75, rimA: '#ff4ad8', rimB: '#9a4aff', torch: '#d04aff' },
  torch:       { lift: [1.35, .014], key: '#ffb070', keyI: 1.1, hemiI: .6, rimA: '#ff8a3a', rimB: '#8aa8ff', torch: '#ff8a3a' },
  purpleTorch: { lift: [1.35, .014], key: '#c8a0ff', keyI: .9, hemiI: .55, rimA: '#a050ff', rimB: '#d080ff', torch: '#a64dff' },
  roofStorm:   { lift: [1.15, .01], key: '#d3dbec', keyI: 2.15, hemiI: 1.0, rimA: '#a050ff', rimB: '#9fbbea', torch: '#a64dff', floorTint: '#8b8d92' },   // cold storm light, purple torches
  lab:         { lift: [1.4, .016], key: '#c8b0ff', keyI: 1.0, hemiI: .6, rimA: '#9a5aff', rimB: '#5ac8ff', torch: '#b06aff', flicker: true },
  dusk:        { lift: [1.35, .014], key: '#ffc090', keyI: 1.5, hemiI: .8, rimA: '#ff9a5a', rimB: '#8aa0ff', torch: '#ffb060' },
  arena:       { key: '#f4ecff', keyI: 2.5, hemiI: 1.05, rimA: '#9a4aff', rimB: '#ffd27a', torch: '#b46aff' },
  generic:     { key: '#fff0dc', keyI: 2.3, hemiI: 1.1, rimA: '#7aa8ff', rimB: '#ff7a5a' },
};
const FOOT = { // footstep / landing material
  leaves: { kind: 'leaves', color: '#7a5a30' }, dust: { kind: 'dust', color: '#a89a88' }, ash: { kind: 'ash', color: '#5a2a22' },
  splash: { kind: 'splash', color: '#a8c0e0' }, sparks: { kind: 'sparks', color: '#ffb060' }, voidSparks: { kind: 'sparks', color: '#d080ff' },
};

// ---------------------------------------------------------------------------------------------- textures
function sampleColors(img) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 36;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, 64, 36);
  const d = g.getImageData(0, 0, 64, 36).data;
  const band = (y0, y1) => { let r = 0, gg = 0, b = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < 64; x++) { const i = (y * 64 + x) * 4; r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; } return new THREE.Color(r / n / 255, gg / n / 255, b / n / 255); };
  let best = null, bs = -1;
  for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2]; const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); const s = (mx - mn) * mx; if (s > bs) { bs = s; best = [r, gg, b]; } }
  return { sky: band(0, 10), mid: band(12, 22), ground: band(27, 36), accent: new THREE.Color(best[0] / 255, best[1] / 255, best[2] / 255) };
}
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, rx = 1, ry = rx, srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const hex = col => '#' + col.getHexString();

// The painting's own ground: crop where the walkable floor is, remove its lighting gradient, make it seamless.
function floorFromPainting(img, r) {
  const S = 512, W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
  const a = canvas(S), ag = a.getContext('2d'); ag.imageSmoothingQuality = 'high';
  ag.drawImage(img, W * r[0], H * r[1], W * (r[2] - r[0]), H * (r[3] - r[1]), 0, 0, S, S);
  const lo = canvas(6), lg = lo.getContext('2d'); lg.imageSmoothingQuality = 'high'; lg.drawImage(a, 0, 0, 6, 6);
  const bl = canvas(S), bg = bl.getContext('2d'); bg.imageSmoothingQuality = 'high'; bg.drawImage(lo, 0, 0, S, S);
  const A = ag.getImageData(0, 0, S, S), L = bg.getImageData(0, 0, S, S).data, d = A.data;
  let mr = 0, mg = 0, mb = 0; for (let i = 0; i < d.length; i += 4) { mr += d[i]; mg += d[i + 1]; mb += d[i + 2]; } const n = d.length / 4; mr /= n; mg /= n; mb /= n;
  const f = new Float32Array(d.length);
  for (let i = 0; i < d.length; i += 4) { f[i] = d[i] - L[i] + mr; f[i + 1] = d[i + 1] - L[i + 1] + mg; f[i + 2] = d[i + 2] - L[i + 2] + mb; }
  const H2 = S / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, j = (((y + H2) % S) * S + ((x + H2) % S)) * 4;
    const w = Math.min(1, Math.min(Math.min(x, S - 1 - x), Math.min(y, S - 1 - y)) / (S - 1) * 4.4);
    d[i] = f[i] * w + f[j] * (1 - w); d[i + 1] = f[i + 1] * w + f[j + 1] * (1 - w); d[i + 2] = f[i + 2] * w + f[j + 2] * (1 - w); d[i + 3] = 255;
  }
  ag.putImageData(A, 0, 0);
  return a;
}
// Packed-dirt detail painted over the painting's ground: pebbles with lit tops and contact shadows, hairline cracks,
// darker scuffs. Keeps the painting's colour, adds the close-range texture the painting can't have.
function dirtDetail(c, seed = 1) {
  const g = c.getContext('2d'), S = c.width; let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) { const x = rnd() * S, y = rnd() * S, rr = 14 + rnd() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(40,26,14,${.08 + rnd() * .12})`); gr.addColorStop(1, 'rgba(40,26,14,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 6.28); g.fill(); }
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) { let x = rnd() * S, y = rnd() * S, a = rnd() * 6.28; g.strokeStyle = `rgba(30,18,8,${.25 + rnd() * .25})`; g.lineWidth = .8 + rnd() * 1.4; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5 + rnd() * 6; k++) { a += (rnd() - .5) * 1.1; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 420; i++) {
    const x = rnd() * S, y = rnd() * S, rr = 1.5 + Math.pow(rnd(), 3) * 11, sq = .55 + rnd() * .4, rot = rnd() * 3;
    const tone = 95 + rnd() * 70;
    g.fillStyle = 'rgba(20,12,6,.45)'; g.beginPath(); g.ellipse(x + rr * .35, y + rr * .45, rr * 1.05, rr * sq * 1.05, rot, 0, 6.28); g.fill();          // contact shadow
    g.fillStyle = `rgb(${tone + 12},${tone + 2},${tone - 14})`; g.beginPath(); g.ellipse(x, y, rr, rr * sq, rot, 0, 6.28); g.fill();
    g.fillStyle = 'rgba(255,240,215,.35)'; g.beginPath(); g.ellipse(x - rr * .25, y - rr * .25, rr * .5, rr * sq * .45, rot, 0, 6.28); g.fill();       // lit top
  }
  return c;
}
// Forest floor: dark loam, leaf litter, moss patches, twigs and small roots over the painting's ground colour
function forestFloorDetail(c, seed = 3) {
  const g = c.getContext('2d'), S = c.width; let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) { const x = rnd() * S, y = rnd() * S, rr = 20 + rnd() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, rr); const moss = rnd() < .4;
    gr.addColorStop(0, moss ? `rgba(60,80,30,${.18 + rnd() * .2})` : `rgba(20,14,8,${.15 + rnd() * .2})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 6.28); g.fill(); }
  const leafCols = ['#5a3a1a', '#7a4a1e', '#6a5a22', '#4a3a18', '#8a5a22', '#3e3418'];
  for (let i = 0; i < 420; i++) { const x = rnd() * S, y = rnd() * S, s = 3 + rnd() * 6; g.save(); g.translate(x, y); g.rotate(rnd() * 6.28);
    g.fillStyle = 'rgba(10,6,2,.35)'; g.beginPath(); g.ellipse(1.5, 2, s, s * .45, 0, 0, 6.28); g.fill();
    g.fillStyle = leafCols[Math.floor(rnd() * leafCols.length)]; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * .55, s, 0); g.quadraticCurveTo(0, s * .55, -s, 0); g.fill();
    g.strokeStyle = 'rgba(20,12,4,.5)'; g.lineWidth = .7; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke(); g.restore(); }
  g.lineCap = 'round';
  for (let i = 0; i < 40; i++) { let x = rnd() * S, y = rnd() * S, a = rnd() * 6.28; g.strokeStyle = `rgba(${40 + rnd() * 30},${28 + rnd() * 20},${16},.9)`; g.lineWidth = 1 + rnd() * 2.5; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4 + rnd() * 5; k++) { a += (rnd() - .5) * .7; x += Math.cos(a) * 12; y += Math.sin(a) * 12; g.lineTo(x, y); } g.stroke(); }
  return c;
}
// v1.03 indoor / built floors: dressed stone slabs in running bond over the painting's floor colour. Each slab has its
// own tone, chamfered lit edge, dark grout, chips and hairline cracks; 'moss' (ruins) puts moss in the joints and lifts
// or drops some slabs. Seamless: rows and joints wrap at the tile edge.
function ashlarDetail(c, seed = 5, moss = false) {
  const g = c.getContext('2d'), S = c.width; let r = seed * 7919 + 13; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const rows = 4, rh = S / rows;
  g.lineCap = 'round';
  for (let j = 0; j < rows; j++) {
    const cols = rnd() < .5 ? 3 : 2, off = (j % 2) * (S / cols / 2) + rnd() * 12, w = S / cols;
    for (let i = -1; i < cols; i++) for (const wrap of [0, S]) {
      const x = off + i * w - wrap, y = j * rh; if (x > S || x + w < 0) continue;
      const t = (rnd() - .5) * .5, lift = moss && rnd() < .12 ? (rnd() < .5 ? -.12 : .1) : 0;
      g.fillStyle = t + lift > 0 ? `rgba(255,248,235,${(t + lift) * .55})` : `rgba(0,0,0,${-(t + lift) * .9})`; g.fillRect(x + 2, y + 2, w - 4, rh - 4);
      // worn centre (lighter) and grimy rim per slab
      const gr = g.createRadialGradient(x + w / 2, y + rh / 2, 2, x + w / 2, y + rh / 2, Math.max(w, rh) * .6); gr.addColorStop(0, 'rgba(255,250,240,.06)'); gr.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = gr; g.fillRect(x + 2, y + 2, w - 4, rh - 4);
      // chamfer: lit top/left edge, shadowed bottom/right, then the grout joint
      g.fillStyle = 'rgba(255,240,220,.3)'; g.fillRect(x + 3, y + 3, w - 6, 3); g.fillRect(x + 3, y + 3, 3, rh - 6);
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x + 3, y + rh - 6, w - 6, 3); g.fillRect(x + w - 6, y + 3, 3, rh - 6);
      g.strokeStyle = moss ? 'rgba(30,40,20,.95)' : 'rgba(4,3,3,.95)'; g.lineWidth = moss ? 4.5 + rnd() * 2 : 4; g.strokeRect(x + 1, y + 1, w - 2, rh - 2);
      if (moss && rnd() < .5) { g.fillStyle = `rgba(52,70,30,${.25 + rnd() * .3})`; for (let k = 0; k < 14; k++) { g.beginPath(); g.arc(x + (rnd() < .5 ? rnd() * 10 : w - rnd() * 10), y + rnd() * rh, 1 + rnd() * 3, 0, 6.28); g.fill(); } }
      for (let k = 0; k < 3; k++) if (rnd() < .5) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x + (rnd() < .5 ? 3 : w - 3), y + (rnd() < .5 ? 3 : rh - 3), 2 + rnd() * 4, 0, 6.28); g.fill(); }   // chipped corners
      if (rnd() < .35) { let cx = x + rnd() * w, cy = y + rnd() * rh; g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = .8; g.beginPath(); g.moveTo(cx, cy); for (let k = 0; k < 5; k++) { cx += (rnd() - .5) * 26; cy += (rnd() - .5) * 18; g.lineTo(cx, cy); } g.stroke(); }
    }
  }
  return c;
}
// v1.03 wear at arena scale (one painting over the ring): polished where fighters move, grime gathering toward the walls and
// the column bases, scuff arcs; ruins get moss creeping in from the edges
function wearOverlay(kind, seed = 9) {
  const S = 512, c = canvas(S), g = c.getContext('2d'); let r = seed * 48271 + 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const h = S / 2, gr = g.createRadialGradient(h, h, S * .05, h, h, h);
  gr.addColorStop(0, 'rgba(255,245,230,.07)'); gr.addColorStop(.5, 'rgba(0,0,0,0)'); gr.addColorStop(.7, 'rgba(10,8,6,.14)'); gr.addColorStop(1, 'rgba(6,5,4,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  g.lineCap = 'round';
  for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, rr = rnd() * S * .32, x = h + Math.cos(a) * rr, y = h + Math.sin(a) * rr; g.strokeStyle = `rgba(255,240,220,${.03 + rnd() * .05})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.arc(x, y, 8 + rnd() * 30, rnd() * 6.28, rnd() * 6.28); g.stroke(); }
  if (kind === 'ruin' || kind === 'yard') for (let i = 0; i < 160; i++) { const a = rnd() * 6.28, rr = S * (.36 + rnd() * .14), x = h + Math.cos(a) * rr, y = h + Math.sin(a) * rr; g.fillStyle = kind === 'ruin' ? `rgba(46,64,26,${.15 + rnd() * .25})` : `rgba(20,24,16,${.1 + rnd() * .15})`; g.beginPath(); g.arc(x, y, 3 + rnd() * 12, 0, 6.28); g.fill(); }
  return c;
}
// Flagstone path texture (alpha edges), like the stone path climbing to the gate on the stage card
function flagstoneCanvas() {
  const W = 256, H = 1024, c = canvas(W, H), g = c.getContext('2d'); let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let y = -40; y < H + 40; y += 46 + rnd() * 20) {
    let x = 18 + rnd() * 20;
    while (x < W - 30) {
      const w = 50 + rnd() * 60, h = 40 + rnd() * 26, pts = [];
      for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28, rx = w / 2 * (.8 + rnd() * .25), ry = h / 2 * (.8 + rnd() * .25); pts.push([x + w / 2 + Math.cos(a) * rx, y + h / 2 + Math.sin(a) * ry]); }
      const tone = 118 + rnd() * 50;
      g.fillStyle = 'rgba(18,12,8,.55)'; g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(px + 3, py + 4) : g.moveTo(px + 3, py + 4)); g.fill();
      g.fillStyle = `rgb(${tone},${tone - 6},${tone - 18})`; g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.fill();
      g.fillStyle = 'rgba(255,236,205,.16)'; g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(px - (px - x - w / 2) * .25 - 3, py - (py - y - h / 2) * .25 - 3) : g.moveTo(px - (px - x - w / 2) * .25 - 3, py - (py - y - h / 2) * .25 - 3)); g.fill();
      for (let k = 0; k < 10; k++) { g.fillStyle = `rgba(0,0,0,${rnd() * .12})`; g.fillRect(x + rnd() * w, y + rnd() * h, 2 + rnd() * 6, 1 + rnd() * 3); }
      x += w + 6 + rnd() * 10;
    }
  }
  // soft edges + moss in the joints
  const m = g.getImageData(0, 0, W, H), d = m.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; const e = Math.min(1, Math.min(x, W - 1 - x) / 34); if (d[i + 3] === 0) { d[i] = 52; d[i + 1] = 58; d[i + 2] = 30; d[i + 3] = 120 * e; } else d[i + 3] = Math.round(d[i + 3] * Math.min(1, e * 1.4)); }
  g.putImageData(m, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function noiseCanvas(S, base, specks, dark = .16, light = .07) {
  const c = canvas(S), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, S, S);
  for (let i = 0; i < specks; i++) { g.fillStyle = Math.random() < .5 ? `rgba(0,0,0,${Math.random() * dark})` : `rgba(255,255,255,${Math.random() * light})`; const s = 1 + Math.random() * S / 40; g.beginPath(); g.ellipse(Math.random() * S, Math.random() * S, s, s * (.4 + Math.random() * .6), Math.random() * 3, 0, 6.28); g.fill(); }
  return c;
}
function plankCanvas(base) {
  const S = 512, c = noiseCanvas(S, base, 900, .12, .05), g = c.getContext('2d');
  for (let y = 0; y < S; y += 64) {
    g.fillStyle = `rgba(0,0,0,${.05 + Math.random() * .1})`; g.fillRect(0, y, S, 64);
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, y, S, 3);
    const off = Math.random() * S; g.fillRect(off, y, 3, 64); g.fillRect((off + S / 2) % S, y, 3, 64);
    g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1; for (let k = 0; k < 6; k++) { g.beginPath(); const yy = y + 8 + Math.random() * 48; g.moveTo(0, yy); for (let x = 0; x <= S; x += 32) g.lineTo(x, yy + Math.sin(x / 40 + k) * 2); g.stroke(); }
    g.fillStyle = 'rgba(30,20,10,.6)'; for (let x = 20; x < S; x += 128) { g.beginPath(); g.arc(x, y + 14, 3, 0, 6.28); g.arc(x, y + 50, 3, 0, 6.28); g.fill(); }
  }
  return c;
}
function grateOverlay(c) {
  const g = c.getContext('2d'), S = c.width;
  g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 4; for (let k = 0; k <= S; k += S / 4) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, S); g.moveTo(0, k); g.lineTo(S, k); g.stroke(); }
  g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1; for (let k = 3; k <= S; k += S / 4) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, S); g.moveTo(0, k); g.lineTo(S, k); g.stroke(); }
  g.fillStyle = 'rgba(200,200,220,.25)'; for (let x = S / 8; x < S; x += S / 4) for (let y = S / 8; y < S; y += S / 4) for (const [dx, dy] of [[-48, -48], [48, -48], [-48, 48], [48, 48]]) { g.beginPath(); g.arc(x + dx, y + dy, 3, 0, 6.28); g.fill(); }
  return c;
}
function arenaFloorCanvas() {   // dark violet competition panels with fine seams (tiles about 1.4 m)
  const S = 256, c = canvas(S), g = c.getContext('2d');
  g.fillStyle = '#2a1d4a'; g.fillRect(0, 0, S, S);
  const gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, 'rgba(120,80,200,.18)'); gr.addColorStop(1, 'rgba(20,10,40,.2)'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(10,6,22,.75)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, S - 3, S - 3);
  g.strokeStyle = 'rgba(190,150,255,.12)'; g.lineWidth = 1; g.strokeRect(5, 5, S - 10, S - 10);
  return c;
}
function arenaEmblemCanvas() {   // gold rings and an eight-point compass star at centre ring (Badge Trials floor)
  const S = 1024, c = canvas(S), g = c.getContext('2d'), h = S / 2;
  const gold = '#e2b34a';
  g.strokeStyle = gold; g.shadowColor = 'rgba(255,200,90,.6)'; g.shadowBlur = 8;
  for (const [r, w] of [[.96, 10], [.9, 4], [.62, 8], [.56, 3], [.2, 6]]) { g.lineWidth = w; g.beginPath(); g.arc(h, h, r * h, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = gold;
  const star = (n, R, r, rot) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? r : R; g.lineTo(h + Math.cos(a) * rr, h + Math.sin(a) * rr); } g.closePath(); g.fill(); };
  // v1.28 closer to Aaron's art: a smaller emblem inside the rings (the giant four-point star swallowed the whole floor)
  g.globalAlpha = .3; star(8, h * .4, h * .07, -Math.PI / 2 + Math.PI / 8); g.globalAlpha = .9; star(4, h * .46, h * .06, -Math.PI / 2);
  g.fillStyle = '#2a1d4a'; g.beginPath(); g.arc(h, h, h * .12, 0, Math.PI * 2); g.fill();
  g.strokeStyle = gold; g.lineWidth = 5; g.beginPath(); g.arc(h, h, h * .12, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; g.lineWidth = i % 4 ? 2 : 4; g.beginPath(); g.moveTo(h + Math.cos(a) * h * .9, h + Math.sin(a) * h * .9); g.lineTo(h + Math.cos(a) * h * (i % 4 ? .87 : .83), h + Math.sin(a) * h * (i % 4 ? .87 : .83)); g.stroke(); }
  return c;
}
function puddleRough(S = 256) { // roughness map: dark = glossy puddles, light = rough stone
  const c = canvas(S), g = c.getContext('2d'); g.fillStyle = '#d0d0d0'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) { const x = Math.random() * S, y = Math.random() * S, r = 6 + Math.random() * 34; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(70,70,70,.9)'); gr.addColorStop(1, 'rgba(70,70,70,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * (.5 + Math.random() * .5), Math.random() * 3, 0, 6.28); g.fill(); }
  return tex(c, 6, 6, false);
}
function barkCanvas(base) {
  const c = canvas(128, 512), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(0,0,0,${.15 + Math.random() * .35})`; g.lineWidth = 1 + Math.random() * 4; g.beginPath(); let x = Math.random() * 128; g.moveTo(x, 0); for (let y = 0; y <= 512; y += 32) { x += (Math.random() - .5) * 10; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 2; g.beginPath(); let x = Math.random() * 128; g.moveTo(x, 0); for (let y = 0; y <= 512; y += 32) { x += (Math.random() - .5) * 8; g.lineTo(x, y); } g.stroke(); }
  return c;
}
function brickCanvas(base, rows = 8) {
  const S = 512, c = noiseCanvas(S, base, 1400, .2, .06), g = c.getContext('2d'), h = S / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * h; g.fillStyle = `rgba(0,0,0,${Math.random() * .12})`; g.fillRect(0, r * h, S, h);
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, r * h, S, 3);
    for (let x = off; x < S + h * 2; x += h * 2) { g.fillRect(x % S, r * h, 3, h); g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * .08})`; g.fillRect(x % S + 3, r * h + 3, h * 2 - 6, h - 6); g.fillStyle = 'rgba(0,0,0,.5)'; }
  }
  return c;
}
function grassCanvas(color) {
  const c = canvas(128), g = c.getContext('2d');
  for (let i = 0; i < 26; i++) { const x = 8 + Math.random() * 112, h = 50 + Math.random() * 74, lean = (Math.random() - .5) * 40; const gr = g.createLinearGradient(0, 128, 0, 128 - h); gr.addColorStop(0, '#000'); gr.addColorStop(.25, color); gr.addColorStop(1, color); g.strokeStyle = gr; g.lineWidth = 2 + Math.random() * 3; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + lean * .3, 128 - h * .6, x + lean, 128 - h); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function targetCanvas() {
  const c = canvas(128), g = c.getContext('2d'); const cols = ['#e8e0d0', '#c0281e', '#e8e0d0', '#c0281e', '#f0c040'];
  cols.forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.arc(64, 64, 62 - i * 13, 0, 6.28); g.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function flameCanvas() {
  const c = canvas(64, 128), g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 92, 2, 32, 80, 52); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.9)'); gr.addColorStop(.6, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(32, 4); g.quadraticCurveTo(62, 70, 32, 124); g.quadraticCurveTo(2, 70, 32, 4); g.fill();
  return new THREE.CanvasTexture(c);
}
function cloudCanvas(top, bottom) {
  const c = canvas(512), g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) { const x = Math.random() * 512, y = Math.random() * 512, r = 20 + Math.random() * 70; const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(255,255,255,${.08 + Math.random() * .16})`); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 6.28); g.fill(); }
  return tex(c, 3, 3);
}

// ---------------------------------------------------------------------------------------------- build
export function buildStage(scene, bgUrl, onReady, stageId, opts = {}) {
  const crowdOn = opts.crowd !== false;   // v1.28 Versus: audience on/off (presentation only)
  const group = new THREE.Group(); group.name = 'stage'; scene.add(group);
  let biome = BIOMES[stageId];
  if (!biome) {
    console.warn(`[stage3d] no arena biome for stage "${stageId}" (${bgUrl}) — using the generic arena`);
    biome = { floor: [.3, .80, .7, .95], kind: 'earth', props: 'generic', light: 'generic', foot: 'dust' };
  }
  const L = LIGHTS[biome.light] || LIGHTS.generic;
  const rng = mulberry(hash(stageId || bgUrl));
  const state = { group, id: stageId, biome, colors: null, ambientColor: new THREE.Color(L.rimA), foot: FOOT[biome.foot] || FOOT.dust, occluders: [], animated: [], flicker: [], t: 0, wet: biome.kind === 'wet', autoProps: [] };   // v1.28 autoProps: generic pillars / rocks that authored props replace (props3d.js)

  // ---- lights
  const hemi = new THREE.HemisphereLight('#a8b8ff', '#2a2018', L.hemiI); group.add(hemi);
  const key = new THREE.DirectionalLight(L.key, L.keyI); key.position.set(6, 12, 8); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
  group.add(key); group.add(key.target);
  const rimA = new THREE.DirectionalLight(L.rimA, 1.6 * (L.rimI ?? 1)); rimA.position.set(-8, 10, -6); group.add(rimA);
  const rimB = new THREE.DirectionalLight(L.rimB, 1.0 * (L.rimI ?? 1)); rimB.position.set(8, 10, -8); group.add(rimB);
  state.key = key; state.hemi = hemi; state.rim = rimA;
  state.lift = L.lift || null;
  // 2.5D fighter cards are unlit art: tint them toward the stage's key light so they sit in the scene
  state.spriteTint = new THREE.Color('#ffffff').lerp(new THREE.Color(L.key), .32).multiplyScalar(Math.min(1, Math.max(.78, .72 + .22 * L.hemiI + .04 * L.keyI)));
  let pointLights = 0; const MAX_POINTS = 4;
  const addPoint = (pos, color, intensity = 18, dist = 14) => {
    if (pointLights >= MAX_POINTS) return null; pointLights++;
    const p = new THREE.PointLight(color, intensity, dist, 2); p.position.copy(pos); group.add(p);
    if (L.flicker || biome.light.includes('orch') || biome.light === 'dusk') state.flicker.push({ light: p, base: intensity, ph: rng() * 6 });
    return p;
  };

  // ---- materials that get tinted once the painting loads
  const floorMat = new THREE.MeshStandardMaterial({ color: '#4a4038', roughness: biome.kind === 'polished' ? .32 : biome.kind === 'wet' ? .6 : biome.kind === 'metal' ? .6 : .9, metalness: biome.kind === 'polished' ? .15 : biome.kind === 'metal' ? .25 : biome.kind === 'wet' ? .08 : .04, envMapIntensity: biome.kind === 'polished' ? 1.0 : biome.kind === 'wet' ? .9 : biome.kind === 'metal' ? .2 : .35 });
  if (biome.kind === 'wet') floorMat.roughnessMap = puddleRough();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#4a443c', roughness: .88 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#5a3e26', roughness: .8 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#3a3a44', roughness: .4, metalness: .7 });
  const barkMat = new THREE.MeshStandardMaterial({ color: '#3a2c20', roughness: .95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#1e2a1a', roughness: .9, flatShading: true });
  const tinted = { floorMat, stoneMat, woodMat, metalMat, barkMat, leafMat };

  // ---- floor (finite deck / floating platform for the sky and void stages)
  let floor;
  if (biome.edge === 'deck') {
    floor = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 4.5, 8), floorMat); floor.rotation.x = -Math.PI / 2; floor.rotation.z = Math.PI / 8;
  } else if (biome.edge === 'roof') {   // the roof ends at its battlement; below it, only rain and dark
    floor = new THREE.Mesh(new THREE.PlaneGeometry(biome.half * 2, biome.half * 2), floorMat); floor.rotation.x = -Math.PI / 2;
    const deep = new THREE.Mesh(new THREE.CircleGeometry(61, 48), new THREE.MeshBasicMaterial({ color: '#2b3a50', fog: false })); deep.rotation.x = -Math.PI / 2; deep.position.y = -9; group.add(deep);
  } else if (biome.edge === 'void') {
    const g = new THREE.CircleGeometry(ARENA_R + 5, 48); const pos = g.attributes.position;
    for (let i = 1; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), r = Math.hypot(x, y); if (r > ARENA_R + 4) { const k = 1 + (rng() - .5) * .22; pos.setXY(i, x * k, y * k); } }
    floor = new THREE.Mesh(g, floorMat); floor.rotation.x = -Math.PI / 2;
    const cliff = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R + 4.8, ARENA_R + 1.5, 7, 48, 3, true), stoneMat); cliff.position.y = -3.5; group.add(cliff);
  } else if (biome.edge === 'tourney') {
    // The ring: a square stone platform whose top is the fighting floor (y = 0, as on every stage), standing
    // TOURNEY_H above the plaza. Its half-width clears the arena circle, so the fight never reaches the drop.
    const H = TOURNEY_HALF, D = TOURNEY_H;
    floor = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, H * 2), floorMat); floor.rotation.x = -Math.PI / 2;
    const platMat = new THREE.MeshStandardMaterial({ color: '#b8ad9c', roughness: .85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#e2d8c4', roughness: .7 });
    const bandMat = new THREE.MeshStandardMaterial({ color: '#24408f', roughness: .6 });                       // Badge Trials blue
    const goldMat = new THREE.MeshStandardMaterial({ color: '#d8aa48', roughness: .35, metalness: .6 });
    state.tourney = { platMat, trimMat, groundMat: new THREE.MeshStandardMaterial({ color: '#8a8070', roughness: .95 }) };
    const body = new THREE.Mesh(new THREE.BoxGeometry(H * 2, D, H * 2), platMat); body.position.y = -D / 2 - .002; body.castShadow = body.receiveShadow = true; group.add(body);
    // pale capstone border round the top edge (outside the fighting circle) and a plinth step at the foot
    for (const [w, d, x, z] of [[H * 2 + .3, .7, 0, H - .2], [H * 2 + .3, .7, 0, -H + .2], [.7, H * 2 - 1.1, H - .2, 0], [.7, H * 2 - 1.1, -H + .2, 0]]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w, .16, d), bandMat); cap.position.set(x, -.06, z); cap.castShadow = cap.receiveShadow = true; group.add(cap);
    }
    // a thin gold line inside the blue band: the ring's outline reads from the fight camera
    const R0 = H - .62;
    for (const [w, d, x, z] of [[R0 * 2 + .08, .08, 0, R0], [R0 * 2 + .08, .08, 0, -R0], [.08, R0 * 2, R0, 0], [.08, R0 * 2, -R0, 0]]) {
      const g = new THREE.Mesh(new THREE.BoxGeometry(w, .03, d), goldMat); g.position.set(x, .012, z); group.add(g);
    }
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(H * 2 + 1.2, .35, H * 2 + 1.2), trimMat); plinth.position.y = -D + .175; plinth.receiveShadow = true; group.add(plinth);
    // stairs down the back (away from the default camera) to the plaza
    const steps = 5, rise = D / steps, run = .55;
    for (let k = 0; k < steps; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(5, rise * (steps - k), run), trimMat); st.position.set(0, -D + rise * (steps - k) / 2, -H - .6 - run * (k + .5)); st.castShadow = st.receiveShadow = true; group.add(st); }
    // the plaza below
    const ground = new THREE.Mesh(new THREE.CircleGeometry(70, 64), state.tourney.groundMat); ground.rotation.x = -Math.PI / 2; ground.position.y = -D; ground.receiveShadow = true; group.add(ground);
  } else {
    floor = new THREE.Mesh(new THREE.CircleGeometry(70, 64), floorMat); floor.rotation.x = -Math.PI / 2;
  }
  floor.receiveShadow = true; group.add(floor);
  if (biome.raised) {
    // v1.28 raised ring (tournament): the fighters stay on y = 0 - the platform top - and the hall floor drops below it
    const R = ARENA_R + 1.6, H = biome.raised;
    floor.position.y = -H; floor.material = new THREE.MeshStandardMaterial({ color: '#16111f', roughness: .55, metalness: .2 });   // dark hall floor around the ring
    const top = new THREE.Mesh(new THREE.CircleGeometry(R, 96), floorMat); top.rotation.x = -Math.PI / 2; top.receiveShadow = true; group.add(top);
    const side = new THREE.Mesh(new THREE.CylinderGeometry(R, R + .35, H, 96, 1, true), new THREE.MeshStandardMaterial({ color: '#1a1430', roughness: .35, metalness: .65 }));
    side.position.y = -H / 2; side.receiveShadow = true; group.add(side);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(R, .07, 8, 160), new THREE.MeshStandardMaterial({ color: '#e2b34a', roughness: .3, metalness: .8, emissive: '#5a3a10', emissiveIntensity: .5 }));
    lip.rotation.x = Math.PI / 2; lip.position.y = -.02; group.add(lip);
    const glow = new THREE.Mesh(new THREE.TorusGeometry(R + .18, .05, 6, 160), new THREE.MeshBasicMaterial({ color: '#b46aff', toneMapped: false }));
    glow.rotation.x = Math.PI / 2; glow.position.y = -H * .55; group.add(glow);
    for (let i = 0; i < 4; i++) {   // steps up to the ring at the four corners of the compass star
      const a = i * Math.PI / 2 + Math.PI / 4, st = new THREE.Group(); st.position.set(Math.cos(a) * (R + .9), -H, Math.sin(a) * (R + .9)); st.rotation.y = -a + Math.PI / 2;
      for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.2, H * (3 - k) / 3, .45), side.material); b.position.set(0, H * (3 - k) / 6, (k - 1) * .45); b.castShadow = b.receiveShadow = true; st.add(b); }
      group.add(st);
    }
    state.raised = H;
  }

  // ---- boundary marker: faint, in the stage's colour (the walls / rails / edges carry the real edge treatment)
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(L.rimA), transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(ARENA_R - .05, ARENA_R + .05, 128), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = .02; group.add(ring);
  ring.visible = false;   // v1.16 (Shun): no visible combat perimeter; collision, camera and stage breaks are unchanged (sim-side)
  state.ring = ringMat;
  if (biome.edge !== 'deck' && biome.edge !== 'void' && biome.edge !== 'tourney' && biome.edge !== 'roof') {
    const fc = canvas(256), fg = fc.getContext('2d'); const gr = fg.createRadialGradient(128, 128, 30, 128, 128, 128); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.55, 'rgba(0,0,0,.03)'); gr.addColorStop(1, 'rgba(0,0,0,.3)');   // v1.29.4 was .8: the dark rim read as a hole
    fg.fillStyle = gr; fg.fillRect(0, 0, 256, 256);
    const shade = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(fc), transparent: true, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.y = .01 - (biome.raised || 0); group.add(shade);
  }

  // ---- panoramic backdrop
  const skyMat = new THREE.MeshBasicMaterial({ color: '#888', side: THREE.BackSide, fog: false });
  const sky = new THREE.Mesh(new THREE.CylinderGeometry(62, 62, 74, 64, 1, true), skyMat); sky.position.y = 10; sky.name = 'sky'; group.add(sky);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(61, 32, 12, 0, Math.PI * 2, 0, Math.PI * .32), new THREE.MeshBasicMaterial({ color: '#111', side: THREE.BackSide, fog: false })); dome.position.y = 20; dome.name = 'dome'; group.add(dome);

  // ---- prop helpers
  const P = new THREE.Vector3();
  const occluder = (obj, rad) => { obj.traverse(o => { if (o.isSprite) o.material = o.material.clone(); if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material = Array.isArray(o.material) ? o.material.map(m => { const c = m.clone(); c.transparent = true; return c; }) : Object.assign(o.material.clone(), { transparent: true }); } }); state.occluders.push({ obj, rad, fade: 1 }); group.add(obj); return obj; };
  // v1.28 a packed stadium bowl: rows rising from (r0, y0) outward, a riser surface behind them, flat fans on every row
  const ANIME_HAIR = ['#0c0a0a', '#16100c', '#2a1a10', '#5a3a1a', '#c8a060', '#e8dcc8', '#7a3ad8', '#2ab0b8', '#c8302c', '#f0f0f4', '#e870b0', '#e8c25a', '#3a64c8', '#1a1a2a', '#8a1a2a'];
  const stadiumBowl = (r0, y0, rows, dr, dy, color = '#241c32') => {
    const r1 = r0 + rows * dr, y1 = y0 + rows * dy;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(r1 + .6, r0 - .4, y1 - y0 + .4, 96, rows, true), new THREE.MeshStandardMaterial({ color, roughness: .8, side: THREE.DoubleSide }));
    bowl.position.y = (y0 + y1) / 2 - .35; group.add(bowl);
    if (!crowdOn) return null;
    const seats = [];
    for (let k = 0; k < rows; k++) { const r = r0 + k * dr, y = y0 + k * dy, n = Math.round(2 * Math.PI * r / .6);
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + k * .13, x = Math.cos(a) * r, z = Math.sin(a) * r; seats.push({ x, y, z, yaw: Math.atan2(-x, -z) }); } }
    const far = makeFarCrowd(group, seats, { hair: ANIME_HAIR }); (state.farCrowds || (state.farCrowds = [])).push(far); return far;
  };
  const around = (n, r0, r1, jitter = .5) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + (rng() - .5) * jitter * (Math.PI * 2 / n); const r = r0 + rng() * (r1 - r0); return [Math.cos(a) * r, Math.sin(a) * r, a]; });
  const rock = (x, z, s) => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), stoneMat); m.position.set(x, s * .25, z); m.rotation.set(rng() * 3, rng() * 3, rng() * 3); m.scale.y = .5 + rng() * .5; m.castShadow = m.receiveShadow = true; group.add(m); state.autoProps.push({ type: 'rock', x, z, s, obj: m, ry: rng() * 6.28 }); return m; };
  const tree = (x, z, r = .7, h = 18, twisted = false) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(r * .7, r * 1.15, h, 10, 6), barkMat); trunk.position.y = h / 2;
    if (twisted) { const p = trunk.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h + .5; p.setX(i, p.getX(i) + Math.sin(y * 5 + x) * .35 * y); p.setZ(i, p.getZ(i) + Math.cos(y * 4 + z) * .35 * y); } trunk.geometry.computeVertexNormals(); }
    g.add(trunk);
    const nRoots = 4 + Math.floor(rng() * 3);
    for (let k = 0; k < nRoots; k++) {
      const a = (k / nRoots) * Math.PI * 2 + rng() * .6, len = 1.6 + rng() * 1.8;
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(Math.cos(a) * r * .6, .9, Math.sin(a) * r * .6), new THREE.Vector3(Math.cos(a) * (r + len * .45), .35, Math.sin(a) * (r + len * .45)), new THREE.Vector3(Math.cos(a) * (r + len), -.05, Math.sin(a) * (r + len))]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, r * .22, 6, false), barkMat));
    }
    for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(2.5 + rng() * 2, 0), leafMat); c.position.set((rng() - .5) * 3, h - 1 + rng() * 3, (rng() - .5) * 3); g.add(c); }
    return occluder(g, r + 1.2);
  };
  let grassMat = null;
  const grass = (x, z, s = 1) => { if (!grassMat) return; const g = new THREE.Group(); for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4 * s, 1.1 * s), grassMat); m.position.y = .55 * s; m.rotation.y = k * Math.PI / 3; g.add(m); } g.position.set(x, 0, z); group.add(g); };
  const grassSpots = [];
  const torch = (x, z, h, color, withLight) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const post = new THREE.Mesh(new THREE.BoxGeometry(.7, h, .7), stoneMat); post.position.y = h / 2; g.add(post);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(.42, .22, .35, 10), metalMat); bowl.position.y = h + .15; g.add(bowl);
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: new THREE.Color(color).multiplyScalar(1.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    fl.scale.set(.9, 1.6, 1); fl.position.y = h + .9; g.add(fl); state.animated.push({ type: 'flame', obj: fl, ph: rng() * 6 });
    if (withLight) addPoint(new THREE.Vector3(x, h + 1.2, z), color, 4.5, 11);
    return occluder(g, 1.1);
  };
  const banner = (x, z, h, color) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(-x, -z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, h, 6), woodMat); pole.position.y = h / 2; g.add(pole);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.8, 6), metalMat); bar.rotation.z = Math.PI / 2; bar.position.set(0, h - .2, 0); g.add(bar);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.2, 1, 8), new THREE.MeshStandardMaterial({ color, roughness: .8, side: THREE.DoubleSide })); cloth.position.set(0, h - 1.85, .05); g.add(cloth);
    state.animated.push({ type: 'sway', obj: cloth, ph: rng() * 6 });
    return occluder(g, 1.2);
  };
  // v1.45.0 a thin iron stand with a basket of fire (the roof's torches in Aaron's scenes)
  const ironTorch = (x, z, h, color, withLight) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.045, .06, h, 6), metalMat); pole.position.y = h / 2; g.add(pole);
    for (const [r, y] of [[.2, h], [.27, h + .28]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, .025, 5, 14), metalMat); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, b = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .3, 4), metalMat); b.position.set(Math.cos(a) * .235, h + .14, Math.sin(a) * .235); g.add(b); }
    for (const [s, c, y] of [[1.5, 1.7, .95], [.75, 3, .6]]) { const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), s < 1 ? .4 : 0).multiplyScalar(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); fl.scale.set(.9 * s, 1.6 * s, 1); fl.position.y = h + y; g.add(fl); state.animated.push({ type: 'flame', obj: fl, ph: rng() * 6, s }); }
    if (withLight) addPoint(new THREE.Vector3(x * .96, h + .9, z * .96), color, 4, 11);
    return occluder(g, .7);
  };
  const lantern = (x, z, h, color, withLight) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.1, .14, h, 8), metalMat); post.position.y = h / 2; g.add(post);
    const box = new THREE.Mesh(new THREE.BoxGeometry(.6, .8, .6), new THREE.MeshStandardMaterial({ color: '#fff', emissive: color, emissiveIntensity: 2.2, roughness: .4 })); box.position.y = h + .3; g.add(box);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(.55, .45, 4), metalMat); cap.position.y = h + .95; cap.rotation.y = Math.PI / 4; g.add(cap);
    if (withLight) addPoint(new THREE.Vector3(x, h + .4, z), color, 4.5, 10);
    return occluder(g, .9);
  };
  const crate = (x, z, s = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), woodMat); m.position.set(x, s / 2, z); m.rotation.y = rng() * 3; return occluder(m, s); };
  const barrel = (x, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.45, .5, 1.1, 12), woodMat); m.position.set(x, .55, z); return occluder(m, .8); };
  // v1.29.4 (Amber: "less like a pit"): no wall or raised curb circles the fight any more. The floor runs out to the painting, and a low
  // haze in the stage's own colour softens the line where they meet.
  const haze = (() => {
    if (biome.edge === 'deck' || biome.edge === 'void' || biome.edge === 'roof') return null;
    const hc = canvas(4, 64), hg = hc.getContext('2d'), gr = hg.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,.6)'); gr.addColorStop(.35, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); hg.fillStyle = gr; hg.fillRect(0, 0, 4, 64);
    const base = -(biome.raised || (biome.edge === 'tourney' ? TOURNEY_H : 0));
    const m = new THREE.Mesh(new THREE.CylinderGeometry(58, 58, 4.5, 64, 1, true), new THREE.MeshBasicMaterial({ map: tex(hc), color: '#1a1520', transparent: true, depthWrite: false, side: THREE.BackSide, fog: false })); m.position.y = base + 2.2; m.renderOrder = 1; group.add(m); return m;
  })();
  const chain = (x, z, top, bottom) => { const g = new THREE.Group(); for (let y = top, k = 0; y > bottom; y -= .55, k++) { const l = new THREE.Mesh(new THREE.TorusGeometry(.28, .08, 6, 12), metalMat); l.position.y = y; l.rotation.y = k % 2 ? Math.PI / 2 : 0; g.add(l); } g.position.set(x, 0, z); state.animated.push({ type: 'swing', obj: g, ph: rng() * 6 }); return occluder(g, .8); };
  const pillar = (x, z, h, r = .6) => { const g = new THREE.Group(); g.position.set(x, 0, z); const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, h, 12), stoneMat); p.position.y = h / 2; g.add(p); const c = new THREE.Mesh(new THREE.BoxGeometry(r * 2.6, .4, r * 2.6), stoneMat); c.position.y = h; g.add(c); const b = c.clone(); b.position.y = .2; g.add(b); state.autoProps.push({ type: 'pillar', x, z, h, r, obj: g, ry: rng() * 6.28 }); return occluder(g, r + .8); };
  const flameTex = flameCanvas();
  let brickMat = stoneMat;

  // ---- per-biome dressing (big props start beyond the arena edge; anything that crosses the camera's view fades)
  const dress = {
    forest() {
      if (biome.kit) return;   // the stage kit (stagekit.js) builds this forest at full fidelity
      around(14, ARENA_R + 3.5, ARENA_R + 14).forEach(([x, z]) => tree(x, z, .55 + rng() * .5));
      around(10, ARENA_R + 16, 30).forEach(([x, z]) => tree(x, z, .8 + rng() * .6, 22));
      around(16, ARENA_R + 1.5, ARENA_R + 9, 1).forEach(([x, z]) => rock(x, z, .25 + rng() * .6));
      around(70, ARENA_R + .5, ARENA_R + 12, 1).forEach(([x, z]) => grassSpots.push([x, z, .7 + rng() * .7]));
    },
    forestRuins() {
      dress.forest();
      around(6, ARENA_R + 5, ARENA_R + 12).forEach(([x, z]) => { const h = 1.5 + rng() * 4; const m = new THREE.Mesh(new THREE.BoxGeometry(1.4 + rng(), h, 1.2), brickMat); m.position.set(x, h / 2 - .2, z); m.rotation.set((rng() - .5) * .25, rng() * 3, (rng() - .5) * .25); occluder(m, 1.6); state.autoProps.push({ type: 'block', x, z, h, obj: m }); });
    },
    redForest() {
      around(12, ARENA_R + 3.5, ARENA_R + 14).forEach(([x, z]) => tree(x, z, .5 + rng() * .5, 16, true));
      around(8, ARENA_R + 16, 30).forEach(([x, z]) => tree(x, z, .8 + rng() * .5, 20, true));
      // glowing red cracks in the ground
      const cm = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a12').multiplyScalar(1.6), toneMapped: false, transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false });
      for (let i = 0; i < 9; i++) { const pts = []; let a = rng() * 6.28, r = ARENA_R + 1 + rng() * 6; for (let k = 0; k < 7; k++) { pts.push(new THREE.Vector3(Math.cos(a) * r, .03, Math.sin(a) * r)); a += (rng() - .5) * .12; r += (rng() - .3) * 1.4; } group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .05, 4, false), cm)); }
      around(12, ARENA_R + 1.5, ARENA_R + 9, 1).forEach(([x, z]) => rock(x, z, .3 + rng() * .5));
    },
    monoliths() {
      const rune = new THREE.MeshBasicMaterial({ color: new THREE.Color('#4affd8').multiplyScalar(1.4), toneMapped: false });
      around(8, ARENA_R + 4.5, ARENA_R + 9).forEach(([x, z, a]) => {
        const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -a + Math.PI / 2;
        const h = 4 + rng() * 4; const m = new THREE.Mesh(new THREE.BoxGeometry(1.8, h, 1), brickMat); m.position.y = h / 2; g.add(m);
        const r = new THREE.Mesh(new THREE.PlaneGeometry(.6, .6), rune); r.position.set(0, h * .6, .51); g.add(r);
        occluder(g, 1.6);
      });
      around(9, ARENA_R + 14, 28).forEach(([x, z]) => tree(x, z, .8 + rng() * .5, 22));
      around(50, ARENA_R + .5, ARENA_R + 10, 1).forEach(([x, z]) => grassSpots.push([x, z, .6 + rng() * .6]));
      addPoint(new THREE.Vector3(0, 6, 0), '#4affd8', 10, 26);
    },
    ridge() {
      // Southern Ridge Gate, as on its stage card: a flagstone path winds from the clearing up to a stone arch gate,
      // small stone lanterns light it warm, a cliff of layered rock rises on one side, flat-topped pines, mist below.
      const GATE = new THREE.Vector3(-3, 0, -27);
      // path: a winding ribbon from behind the arena centre to the gate
      const pts = [new THREE.Vector3(2.5, 0, 6), new THREE.Vector3(.8, 0, 0), new THREE.Vector3(-1.2, 0, -7), new THREE.Vector3(1.8, 0, -14), new THREE.Vector3(-.5, 0, -20), GATE.clone().add(new THREE.Vector3(0, 0, 1.5))];
      const curve = new THREE.CatmullRomCurve3(pts), N = 90, w = 1.9, pos = [], uv = [], idx = [];
      state.pathCurve = curve; state.lanterns = [];
      const len = curve.getLength();
      for (let i = 0; i <= N; i++) { const u = i / N, p = curve.getPointAt(u), t = curve.getTangentAt(u), nx = -t.z, nz = t.x, ww = w * (1 - u * .25);
        pos.push(p.x + nx * ww, .025, p.z + nz * ww, p.x - nx * ww, .025, p.z - nz * ww); uv.push(0, u * len / 4.2, 1, u * len / 4.2);
        if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }   // wound to face up
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); pg.setIndex(idx); pg.computeVertexNormals();
      const pathMat = new THREE.MeshStandardMaterial({ map: flagstoneCanvas(), transparent: true, roughness: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      pathMat.color.copy(stoneMat.color).lerp(new THREE.Color('#d8ccb8'), .55);
      const path = new THREE.Mesh(pg, pathMat); path.receiveShadow = true; path.renderOrder = 1; group.add(path);
      // stone lanterns along the path (warm), two of them lit
      let lit = 0;
      for (const u of [.12, .3, .48, .66, .84]) for (const sd of [-1, 1]) {
        if ((u * 10 + sd) % 2 < 1 && u < .4) continue;
        const p = curve.getPointAt(u), t = curve.getTangentAt(u); const x = p.x - t.z * sd * (w + .9), z = p.z + t.x * sd * (w + .9);
        if (Math.hypot(x, z) < ARENA_R + .6) continue;   // never inside the fighting ring
        const g = new THREE.Group(); g.position.set(x, 0, z);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(.22, .3, .55, 6), stoneMat); base.position.y = .27; g.add(base);
        const box = new THREE.Mesh(new THREE.BoxGeometry(.42, .38, .42), new THREE.MeshStandardMaterial({ color: '#2a2018', emissive: '#ffa040', emissiveIntensity: 2.4, roughness: .6 })); box.position.y = .74; g.add(box);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(.42, .32, 4), stoneMat); cap.position.y = 1.08; cap.rotation.y = Math.PI / 4; g.add(cap);
        const pl = lit < 2 ? addPoint(new THREE.Vector3(x, 1, z), LIGHTS.ridgeMoon.torch, 5, 9) : null; if (pl) lit++;
        occluder(g, .6); state.lanterns.push({ group: g, light: pl, pos: new THREE.Vector3(x, 0, z) });
      }
      // the gate: twin pillars with stepped bases and finials, joined by an arch
      { const g = new THREE.Group(); g.position.copy(GATE); g.rotation.y = .12;
        for (const sx of [-3.1, 3.1]) {
          const b0 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.1, 1.9), brickMat); b0.position.set(sx, .55, 0); g.add(b0);
          const col = new THREE.Mesh(new THREE.BoxGeometry(1.25, 7.5, 1.25), brickMat); col.position.set(sx, 4.8, 0); g.add(col);
          const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, .45, 1.6), stoneMat); c1.position.set(sx, 8.75, 0); g.add(c1);
          const fin = new THREE.Mesh(new THREE.ConeGeometry(.55, 1.6, 8), stoneMat); fin.position.set(sx, 9.8, 0); g.add(fin);
          const ball = new THREE.Mesh(new THREE.SphereGeometry(.22, 10, 8), stoneMat); ball.position.set(sx, 10.7, 0); g.add(ball);
        }
        const arch = new THREE.Mesh(new THREE.TorusGeometry(3.1, .48, 8, 24, Math.PI), brickMat); arch.position.y = 7.2; g.add(arch);
        const key = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.1, .9), stoneMat); key.position.y = 10.6; g.add(key);
        g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); group.add(g); }
      if (biome.kit) return;   // terrain, cliff, rocks, pines and grass come from the stage kit
      // cliff: layered rock slabs rising on the side opposite the valley
      const rockGeo = () => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3(), ph = rng() * 9;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + .16 * Math.sin(v.x * 3.1 + ph) * Math.cos(v.z * 2.7 + ph) + .08 * Math.sin(v.y * 7 + ph * 2) + (v.y > .35 ? -.12 * (v.y - .35) : 0); v.multiplyScalar(n); v.y = Math.round(v.y * 4) / 4 * .35 + v.y * .65; p.setXYZ(i, v.x, v.y, v.z); }   // lumpy, with layered ledges
        g.computeVertexNormals(); return g; };
      const slabMat = stoneMat.clone(); slabMat.color.lerp(new THREE.Color('#3a3a48'), .35); slabMat.flatShading = true;
      const slab = (x, z, sx, sy, sz, ry) => { const m = new THREE.Mesh(rockGeo(), slabMat); m.scale.set(sx, sy, sz); m.position.set(x, sy * .55, z); m.rotation.set((rng() - .5) * .2, ry, (rng() - .5) * .2); return occluder(m, Math.max(sx, sz)); };
      for (let i = 0; i < 16; i++) { const a = 2.2 + (i / 15) * 1.9 + (rng() - .5) * .15, r = ARENA_R + 5 + rng() * 5; slab(Math.cos(a) * r, Math.sin(a) * r, 2 + rng() * 2.5, 1.6 + rng() * 3.5 + (r - ARENA_R - 5) * .5, 1.6 + rng() * 1.8, rng() * 3); }
      for (let i = 0; i < 9; i++) { const a = 2.3 + rng() * 1.7, r = ARENA_R + 11 + rng() * 6; slab(Math.cos(a) * r, Math.sin(a) * r, 3 + rng() * 3, 5 + rng() * 5, 2.5 + rng() * 2, rng() * 3); }
      // loose rocks on the ground edge
      around(16, ARENA_R + 1.2, ARENA_R + 8, 1).forEach(([x, z]) => rock(x, z, .25 + rng() * .8));
      // flat-topped pines (layered canopies, like the card)
      const pine = (x, z, h) => { const g = new THREE.Group(); g.position.set(x, 0, z);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.22, .45, h, 8, 4), barkMat); trunk.position.y = h / 2; trunk.rotation.z = (rng() - .5) * .25; g.add(trunk);
        for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) {   // each tier: a few irregular needle clumps, not one disc
          const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), leafMat); const s2 = (1.5 - k * .22) * (.7 + rng() * .5);
          c.scale.set(s2, .38 + rng() * .2, s2 * (.7 + rng() * .4)); const a2 = rng() * 6.28, d2 = (1.4 - k * .25) * rng();
          c.position.set(Math.cos(a2) * d2 + (rng() - .5) * .8, h * (.52 + k * .15) + (rng() - .5) * .5, Math.sin(a2) * d2); c.rotation.y = rng() * 3; g.add(c); }
        return occluder(g, 2); };
      around(6, ARENA_R + 9, ARENA_R + 16).forEach(([x, z]) => { if (Math.hypot(x - GATE.x * .5, z - GATE.z * .5) > 6) pine(x, z, 7 + rng() * 5); });
      around(10, ARENA_R + 15, 32).forEach(([x, z]) => pine(x, z, 9 + rng() * 7));
      around(46, ARENA_R + .5, ARENA_R + 10, 1).forEach(([x, z]) => grassSpots.push([x, z, .45 + rng() * .4]));
    },
    corridor() { around(8, 13.5, 13.5, 0).forEach(([x, z], i) => torch(x, z, 3.2, LIGHTS.blueTorch.torch, i % 2 === 0)); around(4, 20, 20, 0).forEach(([x, z]) => banner(x, z, 7, '#1d3a8a')); },
    courtyard() { around(6, 14, 14, 0).forEach(([x, z], i) => torch(x, z, 2.6, LIGHTS.torch.torch, i % 2 === 0)); around(5, 21, 21, 0).forEach(([x, z]) => banner(x, z, 7, '#8a1a1a')); around(6, ARENA_R + 3, ARENA_R + 8).forEach(([x, z]) => rng() < .5 ? crate(x, z, .9) : barrel(x, z)); },
    // v1.28.4 Umoya Road: the painting's sunlit clearing - grass, roots-and-rocks at the edges, no 3D trees in front of the painted ones
    clearing() { around(12, ARENA_R + 1.5, ARENA_R + 9, 1).forEach(([x, z]) => rock(x, z, .2 + rng() * .45)); around(90, ARENA_R + .4, ARENA_R + 14, 1).forEach(([x, z]) => grassSpots.push([x, z, .5 + rng() * .6])); },
    // v1.28.4 Fortress Prisoner Wing: the hall's pillars, lit amber like the painting's chandeliers (no purple flames)
    prisonWing() { around(10, 14, 14, 0).forEach(([x, z], i) => { pillar(x, z, 11, .8); if (i % 2 === 0) torch(x * .92, z * .92, 2.4, LIGHTS.torch.torch, i % 4 === 0); }); },
    // v1.28.4 Aries City Aftermath: open to the city skyline (no wall ring), warm street lanterns, Aries red banners, rubble
    ariesStreet() { around(6, 14, 15, 0).forEach(([x, z], i) => lantern(x, z, 3.4, LIGHTS.torch.torch, i < 2)); around(4, 18, 19, 0).forEach(([x, z]) => banner(x, z, 8, '#8a1a1a')); around(10, ARENA_R + 2, ARENA_R + 9, 1).forEach(([x, z]) => rock(x, z, .3 + rng() * .5)); },
    hall() { around(10, 14, 14, 0).forEach(([x, z], i) => { pillar(x, z, 11, .8); if (i % 2 === 0) torch(x * .92, z * .92, 2.4, LIGHTS.purpleTorch.torch, i % 4 === 0); }); },
    // v1.45.0 the roof of Dammo's fortress, as in Aaron's Dammo scenes: a square of wet flagstones inside a battlement, purple torches on
    // the wall, rain, and purple lightning behind the castle
    roof() {
      const W = 15.5, wallMat = brickMat.clone(); wallMat.map = brickMat.map.clone(); wallMat.map.repeat.set(12, .6); wallMat.map.needsUpdate = true; wallMat.color.set('#8e97a6'); wallMat.roughness = .55;
      const capMat = wallMat.clone(); capMat.map = brickMat.map.clone(); capMat.map.repeat.set(1, .5); capMat.map.needsUpdate = true; capMat.color.set('#a9b2c2'); capMat.roughness = .4;
      const n = 13, pitch = W * 2 / n, toothG = new THREE.BoxGeometry(pitch * .6, .62, .72), lipG = new THREE.BoxGeometry(pitch * .68, .12, .86), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
      for (let s = 0; s < 4; s++) {   // v1.46.5 each side is its own piece, so the one the camera is standing behind can step out of the way (Aaron: the tiles blocked the view)
        const wm = wallMat.clone(), cm = capMat.clone(), tooth = new THREE.InstancedMesh(toothG, cm, n), lip = new THREE.InstancedMesh(lipG, cm, n), g = new THREE.Group(); g.rotation.y = s * Math.PI / 2; q.setFromAxisAngle(Y, s * Math.PI / 2);
        const wall = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + .6, 1.05, .6), wm); wall.position.set(0, .525, -W); wall.receiveShadow = true; g.add(wall);
        const edge = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + .8, .1, .78), cm); edge.position.set(0, 1.1, -W); g.add(edge); group.add(g);
        for (let i = 0; i < n; i++) { const x = -W + pitch * (i + .5); v.set(x, 1.44, -W).applyAxisAngle(Y, s * Math.PI / 2); tooth.setMatrixAt(i, m4.compose(v, q, one)); v.y = 1.8; lip.setMatrixAt(i, m4.compose(v, q, one)); }
        tooth.castShadow = lip.castShadow = true; group.add(tooth, lip); const out = new THREE.Vector3(0, 0, -1).applyAxisAngle(Y, s * Math.PI / 2); (state.sideWalls = state.sideWalls || []).push({ x: out.x, z: out.z, at: W, parts: [g, tooth, lip], mats: [wm, cm], fade: 1 });
        for (const [i, lit] of [[-1, s % 2 === 0], [1, false]]) { const p = new THREE.Vector3(i * W * .46, 0, -W + .55).applyAxisAngle(Y, s * Math.PI / 2); ironTorch(p.x, p.z, 2.5, L.torch, lit); }
      }
      // rain: one box of streaks, drawn twice and scrolled down
      const N = opts.quality === 'low' ? 260 : 620, H = 13, rp = []; for (let i = 0; i < N; i++) { const x = (rng() - .5) * 34, z = (rng() - .5) * 34, y = rng() * H, l = .28 + rng() * .4; rp.push(x, y, z, x + l * .16, y + l, z); }
      const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); const rm = new THREE.LineBasicMaterial({ color: '#a9c0e8', transparent: true, opacity: .3, depthWrite: false, fog: false }), rain = new THREE.Group();
      for (const o of [0, H]) { const l = new THREE.LineSegments(rg, rm); l.position.y = o; l.frustumCulled = false; rain.add(l); } group.add(rain);
      // rings where drops land
      const rc = canvas(64), rx = rc.getContext('2d'); rx.strokeStyle = '#fff'; rx.lineWidth = 3; rx.beginPath(); rx.arc(32, 32, 26, 0, 7); rx.stroke(); const rt = new THREE.CanvasTexture(rc), rings = Array.from({ length: opts.quality === 'low' ? 10 : 26 }, () => { const r = new THREE.Mesh(new THREE.PlaneGeometry(.5, .5), new THREE.MeshBasicMaterial({ map: rt, color: '#b8ccf0', transparent: true, opacity: 0, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.y = .02; r.userData.p = rng(); r.renderOrder = 2; group.add(r); return r; });
      // lightning: drawn new each time, slow enough not to strobe (one soft double beat, seconds apart); off for people who ask for less motion
      const bc = canvas(256, 512), bx = bc.getContext('2d'), bt = new THREE.CanvasTexture(bc), bolt = new THREE.Mesh(new THREE.PlaneGeometry(20, 34), new THREE.MeshBasicMaterial({ map: bt, color: new THREE.Color('#c08cff').multiplyScalar(1.5), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); bolt.renderOrder = -1; group.add(bolt);
      const draw = () => { bx.clearRect(0, 0, 256, 512); const run = (x, y, a, w, len) => { bx.lineWidth = w; bx.beginPath(); bx.moveTo(x, y); while (len-- > 0 && y < 505) { x += Math.sin(a) * 14 + (Math.random() - .5) * 26; y += 10 + Math.random() * 12; bx.lineTo(x, y); if (w > 2 && Math.random() < .16) { const s = [x, y, w, len]; bx.stroke(); run(x, y, a + (Math.random() - .5) * 2, w * .45, 9); bx.lineWidth = w; bx.beginPath(); bx.moveTo(x, y); } } bx.stroke(); }; bx.strokeStyle = '#fff'; bx.lineCap = 'round'; bx.shadowColor = '#b060ff'; bx.shadowBlur = 16; run(128, 0, 0, 5, 60); bt.needsUpdate = true; };
      const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; let next = 2.5, at = -9; const base = new THREE.Color('#ffffff');
      state.weather = (dt, t) => {
        rain.position.y = -(t * 17 % H);
        for (const r of rings) { r.userData.p += dt * 2.1; if (r.userData.p > 1) { r.userData.p = 0; const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * 13; r.position.x = Math.cos(a) * d; r.position.z = Math.sin(a) * d; } const p = r.userData.p; r.scale.setScalar(.15 + p * .85); r.material.opacity = (1 - p) * .3; }
        if (calm) return;
        if (t > next) { next = t + 6 + Math.random() * 7; at = t; draw(); const a = (state.lookAng ?? 0) + (Math.random() - .5) * 1.1; bolt.position.set(Math.sin(a) * 57, 19, Math.cos(a) * 57); bolt.rotation.y = a + Math.PI; }
        const e = t - at, f = e < 0 || e > 1.1 ? 0 : Math.max(Math.exp(-e * 5), e > .34 ? .7 * Math.exp(-(e - .34) * 5) : 0); bolt.material.opacity = f; skyMat.color.copy(base).multiplyScalar(1 + f * .75); hemi.intensity = L.hemiI * (1 + f * .9);
      };
    },
    arena() {
      // Badge Trials final: gold emblem on the competition floor, a glowing purple barrier ring, banners and spotlights
      const em = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + .6, 96), new THREE.MeshStandardMaterial({ map: tex(arenaEmblemCanvas()), transparent: true, depthWrite: false, roughness: .3, metalness: .5, emissive: '#6a2ac0', emissiveIntensity: .45 }));   // v1.28 purple glow, as in Aaron's art
      em.material.emissiveMap = em.material.map; em.rotation.x = -Math.PI / 2; em.position.y = .012; em.receiveShadow = true; em.renderOrder = 2; group.add(em);
      const nBefore = group.children.length;   // props added below (outside the ring) drop to the hall floor
      const R = ARENA_R + 3.2, n = 36, panelMat = new THREE.MeshStandardMaterial({ color: '#1c1630', roughness: .35, metalness: .6 });
      const glowMat = new THREE.MeshBasicMaterial({ color: '#b46aff', toneMapped: false });
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R;
        const ph = .45 + (biome.raised || 0);   // on a raised ring the barrier stands on the hall floor, so it's taller
        const p = new THREE.Mesh(new THREE.BoxGeometry(2 * Math.PI * R / n - .08, ph, .14), panelMat); p.position.set(x, ph / 2, z); p.rotation.y = -a + Math.PI / 2; p.castShadow = true; p.receiveShadow = true; group.add(p);
        const post = new THREE.Mesh(new THREE.BoxGeometry(.12, ph + .15, .2), metalMat); post.position.set(Math.cos(a + Math.PI / n) * R, (ph + .15) / 2, Math.sin(a + Math.PI / n) * R); group.add(post);
      }
      for (const y of [.08, .42 + (biome.raised || 0)]) { const t = new THREE.Mesh(new THREE.TorusGeometry(R - .09, .035, 6, 160), glowMat); t.rotation.x = Math.PI / 2; t.position.y = y; group.add(t); }
      { const y1 = .63 + (biome.raised || 0), cap = new THREE.Mesh(new THREE.LatheGeometry([[R - .2, y1 - .07], [R + .2, y1 - .07], [R + .2, y1], [R - .2, y1], [R - .2, y1 - .07]].map(q => new THREE.Vector2(...q)), 108), new THREE.MeshStandardMaterial({ color: '#8d80b4', roughness: .5, metalness: .25, emissive: '#4a3a78', emissiveIntensity: .55, side: THREE.DoubleSide, flatShading: true })); cap.receiveShadow = true; group.add(cap); }   // v1.53.3 a flat top on the barrier: Akila sits up there, not on the ring
      const floorGlow = new THREE.Mesh(new THREE.RingGeometry(R - .4, R - .12, 160), new THREE.MeshBasicMaterial({ color: '#8a3aff', transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      floorGlow.rotation.x = -Math.PI / 2; floorGlow.position.y = .015; group.add(floorGlow);
      // v1.28: no pole banners or stone lanterns on the hall floor - the dome's banners hang in the backdrop, and the lanterns
      // read as white boxes in front of the crowd. Purple uplights along the barrier instead.
      around(8, R + .6, R + .6, 0).forEach(([x, z]) => { const l = new THREE.PointLight('#a050ff', 6, 9, 1.8); l.position.set(x, .4, z); group.add(l); });
      if (biome.raised) group.children.slice(nBefore).forEach(o => { if (o.isLight && o.parent !== group) return; o.position.y -= biome.raised; });
      // v1.28 (Amber): the big screen over the ring shows the fight live, so the crowd watches the real match. The screen is
      // part of Aaron's backdrop painting (it wraps the arena three times), so a curved panel sits exactly over each painted
      // picture and fight3d.js renders a broadcast camera into it (state.jumbo.rt).
      {
        const jg = new THREE.Group(); jg.name = 'jumbotron';
        const rt = new THREE.WebGLRenderTarget(512, 256, { samples: 0 });
        const mat = new THREE.MeshBasicMaterial({ map: rt.texture, toneMapped: false, fog: false, side: THREE.DoubleSide, color: new THREE.Color(1.05, 1.05, 1.05) });
        // v1.28 (Amber: "it should show on all sides, so it looks intentional"): the painted screen is a round drum - a front
        // face and a tapered face on each side. Each face is a curved patch laid over its painted corners (pixels of the
        // 1756x896 backdrop, which wraps the arena three times, the middle copy mirrored). The front shows the whole feed,
        // the side faces its middle, so the picture reads as wrapping round the drum.
        const IW = 1756, IH = 896, R = 61.2;
        const FACES = [
          { c: [[650, 150], [1120, 150], [1120, 347], [650, 347]], u: [0, 1] },     // front
          { c: [[586, 195], [650, 152], [650, 348], [617, 356]], u: [.3, .7] },     // left drum side
          { c: [[1120, 152], [1183, 195], [1152, 356], [1120, 348]], u: [.3, .7] }, // right drum side
        ];
        const lerp2 = (A, B, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
        for (let tile = 0; tile < 3; tile++) {
          const mirrored = tile === 1;   // MirroredRepeatWrapping flips every other copy
          for (const F of FACES) {
            const NX = 12, NY = 2, pos = [], uv = [], idx = [];
            for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
              const a = i / NX, b = j / NY, top = lerp2(F.c[0], F.c[1], a), bot = lerp2(F.c[3], F.c[2], a), [px, py] = lerp2(top, bot, b);
              const tu = mirrored ? 1 - px / IW : px / IW, th = ((tile + tu) / 3) * Math.PI * 2, y = -27 + (1 - py / IH) * 74;
              pos.push(Math.sin(th) * R, y, Math.cos(th) * R);
              const s01 = mirrored ? a : 1 - a;   // screen-left is the larger angle when seen from inside
              uv.push(F.u[0] + (F.u[1] - F.u[0]) * s01, 1 - b);
            }
            for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * (NX + 1) + i; idx.push(k, k + 1, k + NX + 1, k + 1, k + NX + 2, k + NX + 1); }
            const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
            const m = new THREE.Mesh(g, mat); m.renderOrder = -1; m.frustumCulled = false; jg.add(m);
          }
        }
        group.add(jg);
        state.jumbo = { group: jg, rt, w: 512, h: 256 };
      }
      // v1.28 the clean backdrop's stands are empty: the Sports audience fills four tiers in front of them (hall floor level),
      // with natural-to-anime hair, posed every other frame
      {
        const base = -(biome.raised || 0), tierMat = new THREE.MeshStandardMaterial({ color: '#2a2238', roughness: .6, metalness: .3 }), seats = [];
        for (let t = 0; t < 4; t++) {
          const r = 29 + t * 2.3, y = base + .7 + t * .85;   // v1.29.4 stands further out and lower: an arena around the ring, not a hole
          const tier = new THREE.Mesh(new THREE.CylinderGeometry(r + 1.15, r + 1.15, y - base + .02, 72, 1, true), tierMat); tier.position.y = base + (y - base) / 2; tier.material.side = THREE.DoubleSide; group.add(tier);
          const step = new THREE.Mesh(new THREE.RingGeometry(r - 1.15, r + 1.15, 72), tierMat); step.rotation.x = -Math.PI / 2; step.position.y = y; group.add(step);
          const trim = new THREE.Mesh(new THREE.TorusGeometry(r - 1.12, .03, 4, 120), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9a50ff').multiplyScalar(1.3), toneMapped: false })); trim.rotation.x = Math.PI / 2; trim.position.y = y + .01; group.add(trim);
          const n = Math.round(2 * Math.PI * r / 1.75);
          for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + t * .41, x = Math.cos(a) * (r - .2), z = Math.sin(a) * (r - .2); seats.push({ x, y: y + .45, z, yaw: Math.atan2(-x, -z) }); }
        }
        if (crowdOn) state.crowd = makeCrowd(group, seats, { hair: ANIME_HAIR, stride: 2 });
        stadiumBowl(37.2, base + 3.8, 18, 1.15, .42);   // filled to the brim, up in front of the painted stands
      }
    },
    plaza() { around(6, 14, 15, 0).forEach(([x, z], i) => lantern(x, z, 3.4, '#ffd48a', i < 2)); around(6, 18, 19, 0).forEach(([x, z]) => banner(x, z, 8, rng() < .5 ? '#2a4ab0' : '#e8d8a8')); },
    academy() {
      const tgt = new THREE.MeshStandardMaterial({ map: targetCanvas(), roughness: .8 });
      around(5, ARENA_R + 4, ARENA_R + 7).forEach(([x, z, a]) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -a - Math.PI / 2; const post = new THREE.Mesh(new THREE.CylinderGeometry(.12, .14, 2.2, 8), woodMat); post.position.y = 1.1; g.add(post); const disc = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, .14, 24), [woodMat, tgt, tgt]); disc.rotation.x = Math.PI / 2; disc.position.y = 2; g.add(disc); occluder(g, 1); });
      around(3, ARENA_R + 8, ARENA_R + 10).forEach(([x, z, a]) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -a; for (const dx of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.12, 2, .12), woodMat); l.position.set(dx, 1, 0); g.add(l); } const bar = new THREE.Mesh(new THREE.BoxGeometry(2.3, .12, .12), woodMat); bar.position.y = 1.7; g.add(bar); for (let k = -2; k <= 2; k++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1.9, 6), woodMat); s.position.set(k * .35, .95, .1); s.rotation.z = .12; g.add(s); } occluder(g, 1.4); });
      around(4, 18, 19, 0).forEach(([x, z]) => banner(x, z, 8, '#2a4ab0'));
      around(30, ARENA_R + .5, ARENA_R + 10, 1).forEach(([x, z]) => grassSpots.push([x, z, .5 + rng() * .4]));
    },
    airship() {
      // railing at the deck edge, crates and barrels, and a sea of clouds far below
      const R = ARENA_R + 4.2, n = 40;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const post = new THREE.Mesh(new THREE.BoxGeometry(.18, 1.2, .18), woodMat); post.position.set(Math.cos(a) * R, .6, Math.sin(a) * R); post.castShadow = true; group.add(post); }
      for (const y of [.55, 1.15]) { const rail = new THREE.Mesh(new THREE.TorusGeometry(R, .07, 6, 96), woodMat); rail.rotation.x = Math.PI / 2; rail.position.y = y; group.add(rail); }
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R + 4.6, ARENA_R + 3.6, 1.6, 8, 1, true), woodMat); rim.rotation.y = Math.PI / 8; rim.position.y = -.8; group.add(rim);
      around(5, ARENA_R + 1.6, ARENA_R + 3.2).forEach(([x, z]) => rng() < .5 ? crate(x, z, .8) : barrel(x, z));
      state.cloudSea = true;
    },
    esplanade() {
      around(7, ARENA_R + 7, 24).forEach(([x, z]) => chain(x, z, 26, 4 + rng() * 6));
      const voidRock = new THREE.MeshStandardMaterial({ color: '#2a2232', roughness: 1, flatShading: true, emissive: '#3a1050', emissiveIntensity: .25 });
      for (let i = 0; i < 12; i++) { const a = rng() * 6.28, r = 26 + rng() * 22; const m = new THREE.Mesh(new THREE.DodecahedronGeometry(.8 + rng() * 1.8, 0), voidRock); m.scale.set(1, .6 + rng() * .5, 1); m.position.set(Math.cos(a) * r, -4 + rng() * 16, Math.sin(a) * r); m.rotation.set(rng() * 3, rng() * 3, rng() * 3); occluder(m, 2); state.animated.push({ type: 'float', obj: m, ph: rng() * 6, y: m.position.y }); }
      addPoint(new THREE.Vector3(0, 7, 0), '#d04aff', 14, 30);
      state.voidBelow = true;
    },
    lab() {
      const screen = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#9a5aff', emissiveIntensity: 1.6 });
      around(6, ARENA_R + 4, ARENA_R + 7).forEach(([x, z, a]) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -a - Math.PI / 2; const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, .9), metalMat); body.position.y = .7; g.add(body); const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .6), screen); scr.position.set(0, 1.2, .46); scr.rotation.x = -.3; g.add(scr); occluder(g, 1.2); });
      const glass = new THREE.MeshStandardMaterial({ color: '#c8b0ff', transparent: true, opacity: .25, roughness: .05, metalness: .1 });
      const liquid = new THREE.MeshStandardMaterial({ color: '#2a0a4a', emissive: '#9a3aff', emissiveIntensity: 1.2, transparent: true, opacity: .8 });
      around(4, ARENA_R + 9, ARENA_R + 12).forEach(([x, z], i) => { const g = new THREE.Group(); g.position.set(x, 0, z); const t = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 4.4, 20, 1, true), glass); t.position.y = 2.4; g.add(t); const l = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 3.2, 20), liquid); l.position.y = 1.9; g.add(l); for (const y of [.15, 4.7]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, .3, 20), metalMat); c.position.y = y; g.add(c); } if (i < 2) addPoint(new THREE.Vector3(x, 2.4, z), '#9a3aff', 6, 10); occluder(g, 1.6); });
      const cable = new THREE.MeshStandardMaterial({ color: '#141418', roughness: .6 });
      for (let i = 0; i < 8; i++) { const a = rng() * 6.28, r = ARENA_R + 1 + rng() * 2; const pts = [new THREE.Vector3(Math.cos(a) * r, .06, Math.sin(a) * r)]; for (let k = 0; k < 4; k++) pts.push(new THREE.Vector3(Math.cos(a + k * .12) * (r + k * 2), .06, Math.sin(a + k * .12) * (r + k * 2))); group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, .07, 5, false), cable)); }
     
    },
    ruinedLab() {
      dress.lab();
      around(22, ARENA_R + 1.5, ARENA_R + 10, 1).forEach(([x, z]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.3 + rng() * 1.4, .2 + rng() * .6, .3 + rng() * 1.2), rng() < .5 ? metalMat : stoneMat); m.position.set(x, .2, z); m.rotation.set(rng(), rng() * 3, rng()); m.castShadow = m.receiveShadow = true; group.add(m); });
      const crystal = new THREE.MeshStandardMaterial({ color: '#6a2aff', emissive: '#7a3aff', emissiveIntensity: 1.4, roughness: .2, flatShading: true });
      around(8, ARENA_R + 2, ARENA_R + 8).forEach(([x, z]) => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.4 + rng() * .6, 0), crystal); m.position.set(x, .4, z); m.scale.y = 2; m.rotation.z = (rng() - .5) * .6; group.add(m); });
    },
    village() {
      around(7, 13, 15, .4).forEach(([x, z], i) => lantern(x, z, 2.8, '#ffb060', i < 3));
      around(8, ARENA_R + 3, ARENA_R + 8).forEach(([x, z]) => rng() < .5 ? crate(x, z, .8 + rng() * .4) : barrel(x, z));
      around(12, ARENA_R + 9, 22).forEach(([x, z, a]) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -a; for (let k = -2; k <= 2; k++) { const p = new THREE.Mesh(new THREE.BoxGeometry(.14, 1.2, .14), woodMat); p.position.set(k * .8, .6, 0); g.add(p); } const rail = new THREE.Mesh(new THREE.BoxGeometry(3.4, .1, .1), woodMat); rail.position.y = 1; g.add(rail); occluder(g, 1.8); });
      around(40, ARENA_R + .5, ARENA_R + 10, 1).forEach(([x, z]) => grassSpots.push([x, z, .5 + rng() * .4]));
    },
    manor() {
      around(14, ARENA_R + 2, ARENA_R + 12, 1).forEach(([x, z]) => { const l = 1.5 + rng() * 3; const m = new THREE.Mesh(new THREE.BoxGeometry(l, .28, .28), woodMat); m.position.set(x, .3 + rng() * .4, z); m.rotation.set(rng() * .5, rng() * 3, rng() * .6); m.castShadow = m.receiveShadow = true; group.add(m); state.autoProps.push({ type: 'plank', x, z, obj: m }); });
      around(14, ARENA_R + 2, ARENA_R + 11, 1).forEach(([x, z]) => rock(x, z, .2 + rng() * .6));
      // v1.28 (Amber): a lot more grass round the dojo yard - well short of the forest, well past the old handful
      if (stageId === 'dojo') { around(380, ARENA_R + .3, ARENA_R + 16, 1.4).forEach(([x, z]) => grassSpots.push([x, z, .45 + rng() * .55])); around(60, ARENA_R - 1.2, ARENA_R + .4, 1).forEach(([x, z]) => grassSpots.push([x, z, .3 + rng() * .25])); }
      around(5, ARENA_R + 8, 20).forEach(([x, z]) => { const h = 1 + rng() * 4; const m = new THREE.Mesh(new THREE.BoxGeometry(2 + rng() * 2, h, .8), brickMat); m.position.set(x, h / 2, z); m.rotation.y = rng() * 3; occluder(m, 2); state.autoProps.push({ type: 'wall', x, z, h, w: m.geometry.parameters.width, obj: m, ry: m.rotation.y }); });
      around(30, ARENA_R + .5, ARENA_R + 10, 1).forEach(([x, z]) => grassSpots.push([x, z, .5 + rng() * .4]));
    },
    tourney() {
      const D = TOURNEY_H, H = TOURNEY_HALF;
      const low = o => { o.position.y -= D; return o; };   // props stand on the plaza, below the ring
      // corner braziers on stone posts, two of them lit
      [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sz], i) => low(torch(sx * (H + 1.3), sz * (H + 1.3), 3.6, '#ffb45a', i >= 2)));
      // Badge Trials banners in blue and gold, and lanterns between them
      around(10, 18, 18.5, 0).forEach(([x, z], i) => low(banner(x, z, 8.5, i % 2 ? '#e8c25a' : '#2a4ab0')));
      around(6, 15, 15, 0).forEach(([x, z]) => low(lantern(x, z, 3.2, '#ffd48a', false)));
      // v1.53.3 (Amber: "chilling on a banister in front of the audience... there shouldn't be a random bench on the tournament stage"):
      // a stone wall with a balustrade between the plaza and the stands. Akila's seat when he watches the Badge Trials
      { const R = 17.5, top = .5, mk = pts => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), 120), wallM); m.receiveShadow = true; group.add(m); return m; }, wallM = stoneMat.clone(); wallM.side = THREE.DoubleSide; wallM.color.set('#cbbfae');
        const w0 = top - .82; mk([[R - .24, -D], [R - .24, w0 - .08], [R - .3, w0 - .08], [R - .3, w0], [R + .3, w0], [R + .3, -D]]); mk([[R - .24, top - .1], [R + .24, top - .1], [R + .24, top], [R - .24, top], [R - .24, top - .1]]);
        const n = 256, bal = new THREE.InstancedMesh(new THREE.LatheGeometry([[.07, 0], [.07, .06], [.045, .1], [.085, .27], [.045, .52], [.07, .62], [.07, .72]].map(q => new THREE.Vector2(...q)), 8), wallM, n), q = new THREE.Object3D(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; q.position.set(Math.cos(a) * R, w0, Math.sin(a) * R); q.updateMatrix(); bal.setMatrixAt(i, q.matrix); } bal.frustumCulled = false; group.add(bal);
        const m2 = 24, post = new THREE.InstancedMesh(new THREE.BoxGeometry(.5, .76, .42), wallM, m2); for (let i = 0; i < m2; i++) { const a = (i + .5) / m2 * Math.PI * 2; q.position.set(Math.cos(a) * R, w0 + .38, Math.sin(a) * R); q.rotation.y = -a + Math.PI / 2; q.updateMatrix(); post.setMatrixAt(i, q.matrix); } post.frustumCulled = false; group.add(post); }
      // tiered stands all round, out beyond the camera
      // v1.28 (Amber: the spectators should look like the Sports audience, only more of them, with all kinds of hair): the
      // same seated humanoid fans with anime faces and mocap reactions as Calamity Sports, on the four tiers, posed every
      // other frame. Hair colours run from natural to anime (purple, teal, red, white, pink, blonde).
      const tierMat = new THREE.MeshStandardMaterial({ color: '#6a6070', roughness: .9 });
      const seats = [];
      for (let t = 0; t < 4; t++) {
        const r = 33 + t * 2.2, y = -D + .9 + t * .9;
        const tier = new THREE.Mesh(new THREE.CylinderGeometry(r + 1.1, r + 1.1, .9 + t * .9 + .9, 72, 1, true), tierMat);
        tier.position.y = -D + (.9 + t * .9 + .9) / 2 - .9; tier.material.side = THREE.DoubleSide; group.add(tier);
        const seat = new THREE.Mesh(new THREE.RingGeometry(r - 1.1, r + 1.1, 72), tierMat); seat.rotation.x = -Math.PI / 2; seat.position.y = y; group.add(seat);
        const n = Math.round(2 * Math.PI * r / 1.6);
        for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + t * .37 + (rng() - .5) * .01, x = Math.cos(a) * (r - .2), z = Math.sin(a) * (r - .2);
          seats.push({ x, y: y + .45, z, yaw: Math.atan2(-x, -z) }); }
      }
      if (crowdOn) state.crowd = makeCrowd(group, seats, { hair: ANIME_HAIR, stride: 2 });
      stadiumBowl(41, -D + 4.3, 15, 1.1, .45, '#4a4250');   // the packed upper stands
    },
    generic() {
      around(26, ARENA_R + 3, ARENA_R + 25, 1).forEach(([x, z]) => rock(x, z, .4 + rng() * 1.6));
      around(8, ARENA_R + 6, ARENA_R + 12).forEach(([x, z]) => pillar(x, z, 2 + rng() * 6));
    },
  };

  scene.fog = biome.props === 'arena' || biome.props === 'tourney' ? new THREE.Fog('#1a1520', 34, 120) : new THREE.Fog('#1a1520', 20, 64);   // v1.29.4 the far stands keep their colours

  const loader = new THREE.TextureLoader();
  if (biome.sky) bgUrl = bgUrl.replace(biome.sky[0], biome.sky[1]);
  loader.load(bgUrl, tex0 => {
    tex0.colorSpace = THREE.SRGBColorSpace; tex0.wrapS = THREE.MirroredRepeatWrapping; tex0.repeat.set(3, 1);
    skyMat.map = tex0; skyMat.color.set('#ffffff'); skyMat.needsUpdate = true;
    state.bgTex = tex0;
    const col = sampleColors(tex0.image); state.colors = col;
    // floor: the painting's own ground (deck stages get planks in the deck's wood colour)
    let fc;
    if (biome.kind === 'deck') { const g = canvas(4); g.getContext('2d').drawImage(tex0.image, tex0.image.width * .3, tex0.image.height * .7, tex0.image.width * .4, tex0.image.height * .1, 0, 0, 4, 4); const p = g.getContext('2d').getImageData(1, 1, 1, 1).data; fc = plankCanvas(`rgb(${p[0]},${p[1]},${p[2]})`); }
    else if (biome.detail === 'arena') fc = arenaFloorCanvas();
    else { fc = floorFromPainting(tex0.image, biome.floor); if (biome.kind === 'metal') grateOverlay(fc); if (biome.detail === 'dirt') dirtDetail(fc, hash(stageId || 'x') % 9999 + 1); if (biome.detail === 'ashlar') ashlarDetail(fc, hash(stageId || 'x') % 9999 + 1, false); if (biome.detail === 'ruinSlabs') ashlarDetail(fc, hash(stageId || 'x') % 9999 + 1, true); if (biome.detail === 'forestFloor') forestFloorDetail(fc, hash(stageId || 'x') % 9999 + 3); }
    const rep = biome.rep ? biome.rep * biome.half / 60 : biome.detail === 'arena' ? 50 : biome.detail === 'ashlar' || biome.detail === 'ruinSlabs' ? 9 : biome.kind === 'deck' ? 6 : biome.edge === 'void' ? 6 : 26;   // slabs about 1 m
    if (biome.wear) { const wm = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 7, 48), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(wearOverlay(biome.wear, hash(stageId || 'x') % 999 + 1)), transparent: true, depthWrite: false, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 }));
      wm.material.map.colorSpace = THREE.SRGBColorSpace; wm.rotation.x = -Math.PI / 2; wm.position.y = .005; wm.receiveShadow = true; wm.renderOrder = 1; group.add(wm); }
    if (state.tourney) {
      // the ring's top: big pale slabs; the plaza below keeps the painting's own paving; the sides are dressed stone
      const T = state.tourney;
      T.groundMat.map = tex(floorFromPainting(tex0.image, biome.floor), 26, 26); T.groundMat.color.set('#8a8278');   // the plaza sits in the ring's shade: darker, so the drop reads T.groundMat.needsUpdate = true;
      T.platMat.map = tex(brickCanvas(hex(col.mid.clone().lerp(new THREE.Color('#c8bca8'), .7))), 12, 1); T.platMat.color.set('#ffffff'); T.platMat.needsUpdate = true;
    }
    floorMat.map = tex(fc, state.tourney ? 1.4 : rep, state.tourney ? 1.4 : rep); floorMat.color.set(L.floorTint || { wet: '#d0d0d8', earth: '#fff0dc', void: '#9a88a8', metal: '#d8d8e0' }[biome.kind] || '#ffffff'); floorMat.needsUpdate = true;
    // tint the props from the painting
    const groundCol = col.ground.clone().lerp(col.mid, .25).multiplyScalar(.55);
    stoneMat.color.copy(col.mid).lerp(new THREE.Color('#5a5048'), .5).multiplyScalar(.9);
    brickMat = new THREE.MeshStandardMaterial({ map: tex(brickCanvas(hex(col.mid.clone().lerp(new THREE.Color('#4a4450'), .55))), 3, 1), roughness: .9 });
    barkMat.map = tex(barkCanvas(hex(groundCol.clone().lerp(new THREE.Color('#2a1e16'), .5))), 1, 3); barkMat.color.set('#ffffff'); barkMat.needsUpdate = true;
    leafMat.color.copy(col.mid).lerp(new THREE.Color(biome.props === 'redForest' ? '#3a0808' : '#14200f'), biome.props === 'ridge' ? .9 : .7);
    if (biome.props === 'ridge') { leafMat.color.multiplyScalar(.7); leafMat.flatShading = false; leafMat.needsUpdate = true; }
    woodMat.color.copy(groundCol).lerp(new THREE.Color('#5a3e26'), .6);
    grassMat = new THREE.MeshStandardMaterial({ map: grassCanvas(hex(col.mid.clone().lerp(new THREE.Color(biome.props === 'redForest' ? '#5a1010' : stageId === 'dojo' ? '#3f6a24' : '#2e4a22'), biome.props === 'ridge' ? .85 : stageId === 'dojo' ? .8 : .6).multiplyScalar(biome.props === 'ridge' ? .8 : 1))), transparent: true, alphaTest: .35, side: THREE.DoubleSide, roughness: 1, depthWrite: true });
    // the props (built now so they get the tinted materials)
    (dress[biome.props] || dress.generic)();
    // v1.28 (Amber: "it needs more grass, significantly more"): every tuft is three crossed cards; all tufts of a stage are
    // drawn as three instanced meshes (3 draw calls whatever the count) instead of three meshes per tuft
    if (grassMat && grassSpots.length) {
      const card = new THREE.PlaneGeometry(1.4, 1.1); card.translate(0, .55, 0);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
      for (let k = 0; k < 3; k++) {
        const im = new THREE.InstancedMesh(card, grassMat, grassSpots.length);
        grassSpots.forEach(([x, z, s], i) => { const yaw = k * Math.PI / 3 + ((i * 2.399) % 6.283); m4.compose(v.set(x, 0, z), q.setFromAxisAngle(Y, yaw), sc.set(s, s * (.85 + ((i * 7) % 5) * .07), s)); im.setMatrixAt(i, m4); });
        im.receiveShadow = true; group.add(im);
      }
    }
    if (state.cloudSea) { const m = new THREE.Mesh(new THREE.CircleGeometry(80, 48), new THREE.MeshBasicMaterial({ map: cloudCanvas(hex(col.mid.clone().lerp(col.accent, .4)), hex(col.sky)), fog: false })); m.rotation.x = -Math.PI / 2; m.position.y = -14; group.add(m); }
    if (state.voidBelow) { const m = new THREE.Mesh(new THREE.CircleGeometry(80, 48), new THREE.MeshBasicMaterial({ color: col.mid.clone().lerp(new THREE.Color('#2a0a3a'), .6), fog: false })); m.rotation.x = -Math.PI / 2; m.position.y = -18; group.add(m); }
    scene.fog.color.copy(col.mid).lerp(col.ground, .4).multiplyScalar(.85);
    if (haze) haze.material.color.copy(scene.fog.color);
    hemi.color.copy(col.sky).lerp(new THREE.Color(L.key), .5); hemi.groundColor.copy(col.ground).multiplyScalar(.6);
    dome.material.color.copy(col.sky).multiplyScalar(.8);
    state.ambientColor = col.accent.clone();
    if (biome.kit) { try { state.kit = buildKit(state, { group, floorMat, col, scene }); } catch (err) { console.warn('[stage3d] stage kit failed, keeping the basic arena:', err); } }
    onReady && onReady(state);
  }, undefined, () => { (dress[biome.props] || dress.generic)(); onReady && onReady(state); });

  // per-frame: flames flicker, banners sway, chains swing, rocks float, torch lights breathe
  state.update = (dt, time) => {
    if (state.crowd) state.crowd.update(dt);
    if (state.farCrowds) for (const fc of state.farCrowds) fc.update(dt);
    state.t += dt; const t = state.t;
    if (state.kit) state.kit.update(dt, time);
    if (state.weather) state.weather(dt, t);
    for (const a of state.animated) {
      if (a.type === 'flame') { const s = 1 + Math.sin(t * 13 + a.ph) * .08 + Math.sin(t * 23 + a.ph * 2) * .05; a.obj.scale.set(.9 * s * (a.s || 1), 1.6 * (2 - s) * (a.s || 1), 1); }
      else if (a.type === 'sway') a.obj.rotation.y = Math.sin(t * 1.3 + a.ph) * .18;
      else if (a.type === 'swing') a.obj.rotation.z = Math.sin(t * .7 + a.ph) * .05;
      else if (a.type === 'float') a.obj.position.y = a.y + Math.sin(t * .6 + a.ph) * .6;
      else if (a.type === 'cheer') a.obj.position.y = a.y + Math.abs(Math.sin(t * 4.2 + a.ph)) * .07;
    }
    for (const f of state.flicker) f.light.intensity = f.base * (L.flicker ? (Math.random() < .03 ? .2 : .85 + Math.sin(t * 9 + f.ph) * .15) : .88 + Math.sin(t * 11 + f.ph) * .07 + Math.sin(t * 17 + f.ph) * .05);
  };
  // fade any prop that sits between the camera and the fighters
  const _ab = new THREE.Vector3(), _ap = new THREE.Vector3(), _c = new THREE.Vector3();
  state.fadeOccluders = (cam, look, dt = 1 / 60) => {
    _ab.subVectors(look, cam); state.lookAng = Math.atan2(_ab.x, _ab.z); const len2 = _ab.lengthSq() || 1;
    for (const w of state.sideWalls || []) {   // a battlement between the camera and the fighters clears away until the camera is back inside it
      const want = cam.x * w.x + cam.z * w.z > w.at - 1.1 ? 0 : 1; if (want === w.fade) continue;
      w.fade = want ? Math.min(1, w.fade + dt * 5) : Math.max(0, w.fade - dt * 9); w.parts.forEach(p => { p.visible = w.fade > .02; }); w.mats.forEach(m => { m.transparent = w.fade < 1; m.opacity = w.fade; m.depthWrite = w.fade > .95; });
    }
    for (const o of state.occluders) {
      o.obj.getWorldPosition(_c); _c.y = Math.min(Math.max(_c.y, 0), 3);
      // v1.29.0 measured on the ground plan: from its foot, a tall post right in the line of sight counted as 2 m away and stayed
      _ap.subVectors(_c, cam); const t = Math.max(0, Math.min(1, (_ap.x * _ab.x + _ap.z * _ab.z) / (_ab.x * _ab.x + _ab.z * _ab.z || 1)));
      const d = Math.hypot(_ap.x - _ab.x * t, _ap.z - _ab.z * t);
      const want = (t > .02 && t < .98 && d < o.rad + .9) || Math.hypot(_ap.x, _ap.z) < o.rad + 1.2 ? 0 : 1;   // v1.29.0 fully gone, not a see-through ghost: a huge faint archery target used to hang over the fight
      if (Math.abs(want - o.fade) < .01) continue;
      o.fade += (want - o.fade) * Math.min(1, dt * 8); if (o.lit === undefined) { o.lit = false; o.obj.traverse(q => { if (q.isLight) o.lit = true; }); } if (!o.lit) o.obj.visible = o.fade > .02;   // (hiding a lamp would change the light count and recompile every material)
      o.obj.traverse(m => { if (m.isMesh || m.isSprite) for (const mm of (Array.isArray(m.material) ? m.material : [m.material])) { mm.opacity = m.isSprite ? Math.max(0, (o.fade - .3) / .7) : o.fade; if (m.isMesh) mm.depthWrite = o.fade > .95; } });
    }
  };
  state.dispose = () => { if (state.jumbo) state.jumbo.rt.dispose(); if (state.kit && state.kit.dispose) state.kit.dispose(); scene.remove(group); group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); };
  return state;
}

function hash(s) { s = String(s || ''); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
