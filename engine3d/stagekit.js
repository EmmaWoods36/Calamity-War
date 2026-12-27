// =====================================================================================================
// Stage kits (v0.94): full-fidelity environments built around the fighting ring, one kit per location.
//
// A kit adds, on top of the stage's combat surface (stage3d.js):
//   terrain      - elevation around the ring (cliffs, mounds, distant ridges), the same ground texture as the floor so
//                  there is no seam, slope/height shading, and a horizon haze that melts it into the painted backdrop
//   vegetation   - dense instanced grass / ferns, trees with real trunks, branches and leaf cards (not blobs), pines
//                  with layered needle tiers; everything sways in the wind and grass parts around the fighters
//   rocks        - sculpted, layered rock formations with normal maps (cliffs, boulders, pebbles)
//   materials    - generated albedo / normal / roughness maps for ground, bark and rock
//   readability  - anything between the camera and the fighters dissolves (dithered), so nothing hides a fighter
//   destruction  - every tree and rock is registered as a destructible (engine3d/destruction.js) with a damage state
// Visual only: no collision or gameplay change (the ring stays the ring), so online play and balance are untouched.
// Quality: setKitQuality('low' | 'medium' | 'high') scales instance counts and shadow casters.
// =====================================================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ARENA_R = 9;
export const KITS = { southernRidge: 'ridge', forest: 'forest' };
export function hasKit(id) { return !!KITS[id]; }
let QUALITY = 'high';
export function setKitQuality(q) { QUALITY = ['low', 'medium', 'high'].includes(q) ? q : 'high'; }
const QK = () => ({ low: .35, medium: .65, high: 1 }[QUALITY]);

// ---------------------------------------------------------------------------------------------- noise
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function makeNoise(seed) {
  const r = mulberry(seed), P = new Uint8Array(512), G = new Float32Array(256);
  for (let i = 0; i < 256; i++) { P[i] = i; G[i] = r() * 2 - 1; }
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const v = (x, y) => G[P[(P[x & 255] + y) & 255]];
  const n2 = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf);
    return (v(xi, yi) * (1 - u) + v(xi + 1, yi) * u) * (1 - w) + (v(xi, yi + 1) * (1 - u) + v(xi + 1, yi + 1) * u) * w; };
  const fbm = (x, y, o = 4) => { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * n2(x * f, y * f); f *= 2.03; a *= .5; } return s; };
  return { n2, fbm };
}
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------------------------------------- textures
const C = {};
function cnv(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function texFrom(c, srgb = true, rep = 1) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
// normal map from a height (or albedo luminance) canvas
export function normalFrom(src, strength = 2, invert = false) {
  const W = src.width, H = src.height, d = src.getContext('2d').getImageData(0, 0, W, H).data;
  const L = new Float32Array(W * H); for (let i = 0; i < W * H; i++) L[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255 * (invert ? -1 : 1);
  const o = cnv(W, H), g = o.getContext('2d'), im = g.createImageData(W, H), D = im.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const l = L[y * W + ((x - 1 + W) % W)], r = L[y * W + ((x + 1) % W)], u = L[((y - 1 + H) % H) * W + x], dn = L[((y + 1) % H) * W + x];
    let nx = (l - r) * strength, ny = (u - dn) * strength, nz = 1; const k = 1 / Math.hypot(nx, ny, nz); nx *= k; ny *= k; nz *= k;
    const i = (y * W + x) * 4; D[i] = (nx * .5 + .5) * 255; D[i + 1] = (ny * .5 + .5) * 255; D[i + 2] = (nz * .5 + .5) * 255; D[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return o;
}
function roughFrom(src, base = .9, wetDark = 0) {
  const W = src.width, H = src.height, d = src.getContext('2d').getImageData(0, 0, W, H).data, o = cnv(W, H), g = o.getContext('2d'), im = g.createImageData(W, H), D = im.data;
  for (let i = 0; i < W * H; i++) { const l = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 765; const r = Math.max(.35, Math.min(1, base - (l - .4) * .35 - wetDark * (1 - l))); D[i * 4] = D[i * 4 + 1] = D[i * 4 + 2] = r * 255; D[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return o;
}
function rockCanvas(tint) {
  const key = 'rock' + tint; if (C[key]) return C[key];
  const S = 512, c = cnv(S), g = c.getContext('2d'), N = makeNoise(41), im = g.createImageData(S, S), D = im.data, base = new THREE.Color(tint);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const strata = Math.sin(y / S * 40 + N.fbm(x / 90, y / 60, 3) * 6) * .5 + .5;   // layered sediment
    const n = N.fbm(x / 40, y / 40, 5) * .9 + N.fbm(x / 9, y / 9, 3) * .35;
    const v = .55 + n * .45 + strata * .18 - Math.pow(Math.max(0, N.fbm(x / 70 + 9, y / 70, 4)), 2) * .5;
    const i = (y * S + x) * 4; D[i] = Math.min(255, base.r * 255 * v); D[i + 1] = Math.min(255, base.g * 255 * v); D[i + 2] = Math.min(255, base.b * 255 * v * 1.04); D[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  g.globalAlpha = .35; for (let k = 0; k < 60; k++) { g.strokeStyle = 'rgba(10,8,6,.9)'; g.lineWidth = .6 + Math.random() * 1.4; g.beginPath(); let px = Math.random() * S, py = Math.random() * S; g.moveTo(px, py); for (let j = 0; j < 8; j++) { px += (Math.random() - .5) * 30; py += Math.random() * 18; g.lineTo(px, py); } g.stroke(); }
  g.globalAlpha = 1;
  return (C[key] = c);
}
function barkCanvasK(tint) {
  const key = 'bark' + tint; if (C[key]) return C[key];
  const W = 256, H = 512, c = cnv(W, H), g = c.getContext('2d'), N = makeNoise(77), im = g.createImageData(W, H), D = im.data, base = new THREE.Color(tint);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ridge = Math.abs(Math.sin((x / W) * Math.PI * 14 + N.fbm(x / 30, y / 140, 4) * 5));   // vertical furrows
    const v = .45 + ridge * .5 + N.fbm(x / 12, y / 12, 3) * .25;
    const i = (y * W + x) * 4; D[i] = base.r * 255 * v; D[i + 1] = base.g * 255 * v; D[i + 2] = base.b * 255 * v; D[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return (C[key] = c);
}
function grassCanvasK() {
  if (C.grass) return C.grass;
  const S = 256, c = cnv(S), g = c.getContext('2d'), r = mulberry(5);
  for (let i = 0; i < 70; i++) {
    const x = 10 + r() * (S - 20), h = S * (.45 + r() * .55), lean = (r() - .5) * 70, w = 2 + r() * 4;
    const gr = g.createLinearGradient(0, S, 0, S - h); const t = .55 + r() * .45;
    gr.addColorStop(0, `rgb(${30 * t},${36 * t},${18 * t})`); gr.addColorStop(.5, `rgb(${120 * t},${140 * t},${70 * t})`); gr.addColorStop(1, `rgb(${190 * t},${200 * t},${130 * t})`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, S); g.quadraticCurveTo(x + lean * .3, S - h * .55, x + lean, S - h); g.quadraticCurveTo(x + lean * .3 + w * .4, S - h * .55, x + w, S); g.fill();
  }
  return (C.grass = c);
}
function fernCanvas() {
  if (C.fern) return C.fern;
  const S = 256, c = cnv(S), g = c.getContext('2d'), r = mulberry(8);
  for (let f = 0; f < 7; f++) {
    const a = -Math.PI / 2 + (f - 3) * .32 + (r() - .5) * .1, len = S * (.55 + r() * .35); g.save(); g.translate(S / 2, S); g.rotate(a + Math.PI / 2);
    g.strokeStyle = '#2a3a18'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .5, -len * .08, len, 0); g.stroke();
    for (let k = 4; k < 30; k++) { const t = k / 30, px = len * t, py = -len * .08 * Math.sin(t * Math.PI), s = (1 - t) * 22 + 4, sh = 70 + r() * 60;
      g.fillStyle = `rgb(${sh * .45},${sh},${sh * .35})`; for (const sg of [-1, 1]) { g.beginPath(); g.ellipse(px, py + sg * s * .55, s * .5, s * .18, sg * .9, 0, 6.28); g.fill(); } }
    g.restore();
  }
  return (C.fern = c);
}
function leafClusterCanvas() {
  if (C.leafc) return C.leafc;
  const S = 256, c = cnv(S), g = c.getContext('2d'), r = mulberry(13);
  for (let i = 0; i < 420; i++) {
    const a = r() * 6.28, d = Math.pow(r(), .7) * S * .42, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d * .85;
    const sh = .35 + (1 - d / (S * .42)) * .3 + r() * .35;   // darker inside the cluster
    g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = `rgb(${70 * sh},${110 * sh},${48 * sh})`;
    g.beginPath(); g.moveTo(0, -9); g.quadraticCurveTo(7, -2, 0, 9); g.quadraticCurveTo(-7, -2, 0, -9); g.fill(); g.restore();
  }
  return (C.leafc = c);
}
function pineCanvas() {
  if (C.pine) return C.pine;
  const S = 256, c = cnv(S), g = c.getContext('2d'), r = mulberry(21);
  // one pine tier seen from the side: a wide, drooping mound of needle sprays, dark underneath, lit on top
  for (let k = 0; k < 2600; k++) {
    const t = r(), x = S * (.04 + .92 * t), edge = Math.sin(t * Math.PI);                 // taller in the middle
    const top = S * (.62 - .34 * Math.pow(edge, .8)), bot = S * (.72 + .06 * edge);
    const y = top + (bot - top) * Math.pow(r(), .8), lit = 1 - (y - top) / (bot - top + 1);
    const sh = .25 + lit * .55 + r() * .2;
    g.strokeStyle = `rgb(${40 * sh},${78 * sh},${52 * sh})`; g.lineWidth = 1.4;
    const a = -.6 + r() * 1.2 + (t - .5) * .8, l = 6 + r() * 10; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * .5 + 3); g.stroke();
  }
  return (C.pine = c);
}
// a leafy bush seen from the side (undergrowth at eye level)
function bushCanvas() {
  if (C.bush) return C.bush;
  const S = 256, c = cnv(S), g = c.getContext('2d'), r = mulberry(31);
  for (let i = 0; i < 1500; i++) {
    const a = r() * Math.PI, d = Math.pow(r(), .6), x = S / 2 + Math.cos(a) * d * S * .46, y = S - Math.sin(a) * d * S * .78 - 4;
    const sh = .3 + (1 - d) * .15 + (1 - y / S) * .35 + r() * .2;
    g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = `rgb(${62 * sh},${100 * sh},${44 * sh})`;
    g.beginPath(); g.moveTo(0, -8); g.quadraticCurveTo(6, -2, 0, 8); g.quadraticCurveTo(-6, -2, 0, -8); g.fill(); g.restore();
  }
  return (C.bush = c);
}

// ---------------------------------------------------------------------------------------------- shared shader
// wind sway + parting around fighters (vegetation) and camera-line dissolve (everything in a kit)
export const KU = {
  uTime: { value: 0 }, uWind: { value: new THREE.Vector2(.8, .35) },
  uActors: { value: [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)] },
  uCamA: { value: new THREE.Vector3(0, 2, 9) }, uCamB: { value: new THREE.Vector3(0, 1, 0) }, uCut: { value: 2.4 }
};
// v1.03 ring ground painting for forest stages, cached per stage (rematches and later rounds reuse it)
const SPLATS = new Map();
function ringSplat(id, laneD, N, rng) {
  if (SPLATS.has(id)) return SPLATS.get(id);
  const S = 512, half = ARENA_R + 3.5, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const img = g.createImageData(S, S), d = img.data;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = (i / S * 2 - 1) * half, z = (j / S * 2 - 1) * half, r = Math.hypot(x, z), L = laneD(x, z), n = N.fbm(x * .7, z * .7, 2), n2 = N.fbm(x * 2.3 + 9, z * 2.3, 2);
    const fade = Math.min(1, Math.max(0, (half - .4 - r) / 2.4));
    const soilK = Math.min(1, Math.max(0, (-L + .15 + n * .35) / .7));          // 1 = bare compacted soil
    // soil: warm brown, darker in ruts; moss: dark green-olive, patchy
    const sr = 74 + n2 * 22, sg = 58 + n2 * 16, sb = 40 + n2 * 10;
    const mr = 38 + n * 14, mg = 52 + n * 18, mb = 26 + n * 8;
    const k = soilK, o = (i + j * S) * 4;
    d[o] = sr * k + mr * (1 - k); d[o + 1] = sg * k + mg * (1 - k); d[o + 2] = sb * k + mb * (1 - k);
    d[o + 3] = 255 * fade * (k * .78 + (1 - k) * Math.min(.62, Math.max(0, .35 + n * .5)));
  }
  g.putImageData(img, 0, 0);
  const px = v => (v / half * .5 + .5) * S;
  // ruts and scuffs along the lane, leaf litter heavier at the margins, small twigs
  g.lineCap = 'round';
  for (let i = 0; i < 70; i++) { const x = (rng() * 2 - 1) * half * .8, z = (rng() * 2 - 1) * 2.2; if (laneD(x, z) > -.3) continue;
    g.strokeStyle = `rgba(30,20,12,${.12 + rng() * .14})`; g.lineWidth = 1 + rng() * 2.5; g.beginPath(); g.moveTo(px(x), px(z)); g.lineTo(px(x + (rng() - .5) * 2.2), px(z + (rng() - .5) * .5)); g.stroke(); }
  const leafCols = ['#6a3e18', '#8a5420', '#5a4a1c', '#7a3a14', '#9a6a28'];
  for (let i = 0; i < 1600; i++) { const x = (rng() * 2 - 1) * half, z = (rng() * 2 - 1) * half, L = laneD(x, z); if (L < -.8 && rng() < .75) continue; if (Math.hypot(x, z) > half - 1.2) continue;
    const s = 1.4 + rng() * 2.6; g.save(); g.translate(px(x), px(z)); g.rotate(rng() * 6.28); g.globalAlpha = .55 + rng() * .4;
    g.fillStyle = leafCols[Math.floor(rng() * leafCols.length)]; g.beginPath(); g.ellipse(0, 0, s, s * .45, 0, 0, 6.28); g.fill(); g.restore(); }
  g.globalAlpha = 1;
  for (let i = 0; i < 60; i++) { const x = (rng() * 2 - 1) * half * .9, z = (rng() * 2 - 1) * half * .9; if (laneD(x, z) < 0) continue;
    g.strokeStyle = `rgba(${50 + rng() * 30},${34 + rng() * 20},20,.75)`; g.lineWidth = .8 + rng() * 1.2; g.beginPath(); g.moveTo(px(x), px(z)); g.lineTo(px(x + (rng() - .5) * .8), px(z + (rng() - .5) * .8)); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  SPLATS.set(id, t); return t;
}
function kitMaterial(params, o = {}) {
  const m = new THREE.MeshStandardMaterial(params);
  const amp = o.amp || 0, push = o.push || 0, hScale = o.hScale || 1;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, KU, { uAmp: { value: amp }, uPush: { value: push }, uHScale: { value: hScale } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uTime, uAmp, uPush, uHScale, uCut; uniform vec3 uCamA, uCamB; uniform vec2 uWind; uniform vec4 uActors[4]; varying vec3 vKW;`)
      .replace('#include <project_vertex>', `
vec4 kw = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
kw = instanceMatrix * kw;
#endif
kw = modelMatrix * kw;
// v1.46 (Amber: "why does grass cover the camera view sometimes?"): plants in front of the fighters lie down, flat right by the camera
if (uAmp > 0.0) {
  vec4 kb = vec4(transformed.x, 0.0, transformed.z, 1.0);
#ifdef USE_INSTANCING
  kb = instanceMatrix * kb;
#endif
  kb = modelMatrix * kb;
  vec3 kv = uCamB - uCamA; float kl2 = max(dot(kv.xz, kv.xz), 1e-3), kq = dot(kb.xz - uCamA.xz, kv.xz) / kl2, kc = length(kb.xz - uCamA.xz);
  float klow = mix(1.0, .34, 1.0 - smoothstep(.72, .97, kq)) * smoothstep(1.2, 4.2, kc);
  kw.xyz = kb.xyz + (kw.xyz - kb.xyz) * klow;
}
float kh = clamp(transformed.y * uHScale, 0.0, 1.0);
float kph = dot(kw.xz, vec2(.31, .17));
vec2 ksw = uWind * (sin(uTime * 1.7 + kph) * .6 + sin(uTime * 3.3 + kph * 1.9) * .25 + .35) * kh * kh * uAmp;
for (int i = 0; i < 4; i++) { vec2 kd = kw.xz - uActors[i].xy; float kl = length(kd) + 1e-4; float kf = (1.0 - smoothstep(0.0, uActors[i].z, kl)) * uActors[i].w; ksw += kd / kl * kf * kh * uPush; }
kw.xz += ksw; kw.y -= dot(ksw, ksw) * .35 * kh;
vKW = kw.xyz;
vec4 mvPosition = viewMatrix * kw;
gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uCamA, uCamB; uniform float uCut; varying vec3 vKW;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
{ vec3 kab = uCamB - uCamA; float kt = clamp(dot(vKW - uCamA, kab) / max(dot(kab, kab), 1e-4), 0.0, 1.0); float kd = length(vKW - (uCamA + kab * kt));
  // v1.51 the camera stands outside the clearing on a tall phone: everything between it and the ring is left out completely
  vec2 kc = normalize(uCamA.xz - uCamB.xz + 1e-4); float kr = length(vKW.xz), ko = min(smoothstep(9.0, 9.9, kr), smoothstep(3.5, 5.5, dot(vKW.xz, kc)));
  if (length(uCamA.xz) > 9.6 && ko > .0 && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) < ko * 1.001) discard;
  if (kt > .03 && kt < .96 && kd < uCut) { float kn = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453); if (kn < .85 - kd / uCut * .5) discard; } }`);
  };
  m.customProgramCacheKey = () => 'kit' + amp + '_' + push + '_' + hScale + (params.alphaTest ? 'a' : '');
  return m;
}

// ---------------------------------------------------------------------------------------------- geometry helpers
function crossQuads(n = 3, w = 1, h = 1, tilt = 0) {
  const gs = []; for (let k = 0; k < n; k++) { const p = new THREE.PlaneGeometry(w, h, 1, 3); p.translate(0, h / 2, 0); if (tilt) p.rotateX(tilt); p.rotateY(k * Math.PI / n); gs.push(p); }
  return mergeGeometries(gs);
}
function rockGeometry(seed, layered = true) {
  const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, v = new THREE.Vector3(), N = makeNoise(seed);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let s = 1 + N.fbm(v.x * 1.3 + seed, v.z * 1.3, 4) * .45 + N.fbm(v.y * 3 + seed, v.x * 3, 3) * .12;
    if (v.y < -.2) s *= .9 + (v.y + .2) * .3;   // flatter underside
    v.multiplyScalar(s);
    if (layered) { const stepY = Math.round(v.y * 4) / 4; v.y = v.y * .8 + stepY * .2; }   // soft ledges / strata
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
function trunkGeometry(seed, h, r, branches, kind) {
  const N = makeNoise(seed), rng = mulberry(seed), gs = [];
  const t = new THREE.CylinderGeometry(r * .32, r, h, 12, 14, false); t.translate(0, h / 2, 0);
  const p = t.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), u = y / h; p.setX(i, p.getX(i) * (1 + .25 * Math.pow(1 - u, 6)) + N.n2(u * 3, 1) * r * 1.6 * u * u); p.setZ(i, p.getZ(i) * (1 + .25 * Math.pow(1 - u, 6)) + N.n2(u * 3, 7) * r * 1.6 * u * u); }
  t.computeVertexNormals(); gs.push(t);
  const ends = [];
  for (let b = 0; b < branches; b++) {
    const a = b / branches * 6.28 + rng() * .8, y0 = h * (kind === 'pine' ? .35 + .6 * b / branches : .45 + rng() * .35), len = (kind === 'pine' ? 1.2 + (1 - b / branches) * 2.2 : 2.4 + rng() * 2.6);
    const p0 = new THREE.Vector3(Math.cos(a) * r * .3, y0, Math.sin(a) * r * .3);
    const p2 = new THREE.Vector3(Math.cos(a) * len, y0 + (kind === 'pine' ? -.2 : len * (.4 + rng() * .4)), Math.sin(a) * len);
    const p1 = p0.clone().lerp(p2, .5).add(new THREE.Vector3(0, kind === 'pine' ? .2 : .8, 0));
    gs.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, p1, p2), 6, r * (kind === 'pine' ? .09 : .2), 5, false));
    ends.push(p2);
  }
  // roots flaring into the ground
  if (kind !== 'pine') for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 + rng(); const q0 = new THREE.Vector3(Math.cos(a) * r * .5, .7, Math.sin(a) * r * .5), q2 = new THREE.Vector3(Math.cos(a) * (r + 1.4), -.05, Math.sin(a) * (r + 1.4));
    gs.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(q0, q0.clone().lerp(q2, .5).setY(.5), q2), 6, r * .2, 5, false)); }
  const geo = mergeGeometries(gs.map(x => { x.deleteAttribute('uv2'); return x.index ? x.toNonIndexed() : x; }));
  return { geo, ends };
}

// ---------------------------------------------------------------------------------------------- the kit
export function buildKit(state, env) {
  const kind = KITS[state.id]; if (!kind) return null;
  const { group, floorMat, col } = env;
  const K = QK(), rng = mulberry(0x51 + state.id.length * 977), N = makeNoise(state.id.length * 31 + 7);
  const kit = { kind, destructibles: [], meshes: [], heightAt: () => 0, stats: { instances: 0 } };
  const ridge = kind === 'ridge';
  // the walkable route through the kit: ridge = the flagstone path to the gate; forest = the dirt road from the card,
  // running away behind the fighters (default camera looks down -z) and back behind the camera
  const path = state.pathCurve ? state.pathCurve.getSpacedPoints(60)
    : kind === 'forest' ? new THREE.CatmullRomCurve3([new THREE.Vector3(1, 0, 40), new THREE.Vector3(0, 0, 10), new THREE.Vector3(0, 0, -8), new THREE.Vector3(-2.5, 0, -28), new THREE.Vector3(1.5, 0, -56)]).getSpacedPoints(80) : [];
  const pathDist = (x, z) => { let m = 1e9; for (const p of path) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
  const angOf = (x, z) => { let a = Math.atan2(z, x); if (a < 0) a += Math.PI * 2; return a; };
  const cliffW = (a) => Math.exp(-Math.pow((a - 3.1) / .75, 2));   // ridge: the cliff side (matches stage3d's cliff arc)

  // ---- terrain height
  const R0 = ARENA_R + 1.2, R1 = 57;
  const height = (x, z) => {
    const r = Math.hypot(x, z); if (r < R0) return 0;
    const a = angOf(x, z), near = sstep(R0, R0 + 7, r);
    let h = near * (.35 + 1.6 * Math.max(0, N.fbm(x * .07, z * .07, 4) + .25));
    if (ridge) {
      h += cliffW(a) * (3 + 11 * sstep(R0 + 2, R0 + 15, r)) * (.75 + .5 * N.fbm(a * 3, r * .05, 3));
      h += sstep(30, 54, r) * (4 + 7 * Math.abs(N.fbm(a * 2.2, 3, 4)));
      if (path.length) h *= sstep(2.6, 7, pathDist(x, z));
    } else {
      h += sstep(28, 54, r) * (3 + 6 * Math.abs(N.fbm(a * 2.6, 9, 4)));
      h += near * Math.max(0, N.fbm(x * .3, z * .3, 2)) * .6;   // root mounds
      if (path.length) h *= sstep(3, 8, pathDist(x, z));
    }
    return Math.max(0, h);
  };
  kit.heightAt = height;

  // ---- ground: normal + roughness for the combat surface (shared with the terrain so they read as one ground)
  const groundImg = floorMat.map && floorMat.map.image;
  if (groundImg && groundImg.getContext) {
    floorMat.normalMap = texFrom(normalFrom(groundImg, ridge ? 3.2 : 2.6), false); floorMat.normalMap.repeat.copy(floorMat.map.repeat);
    floorMat.normalScale = new THREE.Vector2(1, 1);
    floorMat.roughnessMap = texFrom(roughFrom(groundImg, ridge ? .92 : .86, ridge ? 0 : .2), false); floorMat.roughnessMap.repeat.copy(floorMat.map.repeat);
    floorMat.roughness = 1; floorMat.needsUpdate = true;
  }

  // ---- terrain mesh (polar grid, same world-space UVs as the floor disc, vertex shading for slope / AO)
  {
    const RA = Math.round(160 * Math.max(.6, K)), RR = Math.round(46 * Math.max(.6, K));
    const pos = [], uv = [], colA = [], idx = [];
    const radAt = j => R0 + (R1 - R0) * Math.pow(j / RR, 1.6);
    for (let j = 0; j <= RR; j++) for (let i = 0; i <= RA; i++) {
      const a = i / RA * Math.PI * 2, r = radAt(j), x = Math.cos(a) * r, z = Math.sin(a) * r, y = height(x, z) + (j === 0 ? -.02 : 0);
      pos.push(x, y, z); uv.push((x / 70 + 1) / 2, (-z / 70 + 1) / 2);
    }
    for (let j = 0; j < RR; j++) for (let i = 0; i < RA; i++) { const k = j * (RA + 1) + i; idx.push(k, k + RA + 1, k + 1, k + 1, k + RA + 1, k + RA + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const nrm = g.attributes.normal, P = g.attributes.position;
    const rockC = new THREE.Color(ridge ? '#6a6a78' : '#3a3428'), grassC = new THREE.Color(ridge ? '#6e7450' : '#2e3a20'), tmp = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      const slope = 1 - nrm.getY(i), y = P.getY(i), x = P.getX(i), z = P.getZ(i);
      tmp.setRGB(1, 1, 1);
      tmp.lerp(grassC.clone().multiplyScalar(2.2), Math.min(.55, Math.max(0, .5 - slope * 2) * (.5 + .5 * N.fbm(x * .15, z * .15, 3) + .3) * (ridge ? .55 : .9)));
      tmp.lerp(rockC.clone().multiplyScalar(1.8), sstep(.25, .6, slope));
      tmp.multiplyScalar(.82 + .18 * Math.min(1, y / 4) - (slope > .5 ? .1 : 0));
      colA.push(tmp.r, tmp.g, tmp.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3));
    const m = new THREE.MeshStandardMaterial({ map: floorMat.map, normalMap: floorMat.normalMap, roughnessMap: floorMat.roughnessMap, roughness: 1, vertexColors: true, color: floorMat.color.clone() });
    m.onBeforeCompile = sh => {   // v1.51 the hill on the camera's side is left out too when the camera stands behind it (same rule as kitMaterial)
      Object.assign(sh.uniforms, { uCamA: KU.uCamA, uCamB: KU.uCamB });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKW;').replace('#include <project_vertex>', '#include <project_vertex>\nvKW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uCamA, uCamB; varying vec3 vKW;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
{ vec2 kc = normalize(uCamA.xz - uCamB.xz + 1e-4); if (length(uCamA.xz) > 9.6 && vKW.y > .015 && dot(vKW.xz, kc) > 4.5) discard; }`);
    }; m.customProgramCacheKey = () => 'kitTerrain';
    const terrain = new THREE.Mesh(g, m); terrain.receiveShadow = true; terrain.name = 'kitTerrain'; group.add(terrain); kit.meshes.push(terrain);
  }

  // ---- atmosphere: fog pushed back and toned to the card's night sky, so detail survives at fighting distance
  if (env.scene && env.scene.fog) { const f = env.scene.fog; f.near = ridge ? 26 : 20; f.far = ridge ? 80 : 70; f.color.copy(col.sky).lerp(col.mid, .5).multiplyScalar(ridge ? .62 : .5); }
  // ---- horizon haze: melts the far terrain into the painted backdrop (no hard seam)
  {
    const c = cnv(4, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 256, 0, 0);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c);
    const fogC = (env.scene && env.scene.fog) ? env.scene.fog.color.clone() : col.mid.clone();
    const haze = new THREE.Mesh(new THREE.CylinderGeometry(58.5, 58.5, 22, 64, 1, true), new THREE.MeshBasicMaterial({ map: t, color: fogC, transparent: true, side: THREE.BackSide, depthWrite: false, fog: false }));
    haze.position.y = 9; haze.renderOrder = -1; group.add(haze);
  }

  // ---- materials
  const rockTint = ridge ? '#8a8898' : '#6a6256';
  const rockAlb = rockCanvas(rockTint);
  const rockMat = kitMaterial({ map: texFrom(rockAlb, true, 2), normalMap: texFrom(normalFrom(rockAlb, 4), false, 2), roughness: .92, color: col.mid.clone().lerp(new THREE.Color('#ffffff'), .55) });
  const barkAlb = barkCanvasK(ridge ? '#5a4634' : '#4a3a2a');
  const barkMat = kitMaterial({ map: texFrom(barkAlb, true, 1), normalMap: texFrom(normalFrom(barkAlb, 5), false, 1), roughness: .95, color: new THREE.Color('#d8c8b0').lerp(col.ground, .25) }, { amp: .02, hScale: 1 / 14 });
  [rockMat.map, rockMat.normalMap].forEach(t => t.repeat.set(2, 2)); [barkMat.map, barkMat.normalMap].forEach(t => t.repeat.set(2, 3));

  // ---- instancing helper
  const dummy = new THREE.Object3D();
  const instanced = (geo, mat, list, shadow = false) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((t, i) => { dummy.position.set(t.x, t.y, t.z); dummy.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0); dummy.scale.set(t.sx ?? t.s, t.sy ?? t.s, t.sz ?? t.s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); if (t.color) m.setColorAt(i, t.color); });
    m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; group.add(m); kit.meshes.push(m); kit.stats.instances += list.length; return m;
  };
  const okSpot = (x, z, minR, clearPath = 2.2) => { const r = Math.hypot(x, z); if (r < minR) return false; if (path.length && pathDist(x, z) < clearPath) return false; return true; };
  const scatter = (n, r0, r1, test) => { const out = []; let guard = n * 20; while (out.length < n && guard-- > 0) { const a = rng() * 6.28, r = r0 + Math.sqrt(rng()) * (r1 - r0), x = Math.cos(a) * r, z = Math.sin(a) * r; if (test(x, z, a, r)) out.push({ x, z, a, r }); } return out; };

  // ---- rocks: cliff formations (ridge), boulders and stones
  const rockGeos = [0, 1, 2, 3].map(i => rockGeometry(101 + i * 17, true));
  // v1.28 perf: gravel and half-sunk stones are a few centimetres across - a 500-triangle rock each was ~80k triangles nobody can see
  const pebbleGeo = new THREE.IcosahedronGeometry(1, 0);
  const rocksByGeo = [[], [], [], []];
  const addRock = (x, z, s, sy = 1, sink = .3, big = false) => { const gi = Math.floor(rng() * 4), y = height(x, z) - s * sy * sink; const t = { x, y, z, ry: rng() * 6.28, rx: (rng() - .5) * .25, rz: (rng() - .5) * .25, sx: s * (.8 + rng() * .5), sy: s * sy, sz: s * (.8 + rng() * .5), color: new THREE.Color().setScalar(.8 + rng() * .35) }; rocksByGeo[gi].push(t); if (s > .5) kit.destructibles.push({ kind: 'rock', geo: gi, idx: rocksByGeo[gi].length - 1, pos: new THREE.Vector3(x, Math.max(0, y), z), radius: s * 1.1, hp: big ? 3 : 1, t }); };
  if (ridge) {
    for (const p of scatter(Math.round(26 * Math.max(.6, K)), ARENA_R + 5, ARENA_R + 18, (x, z, a) => cliffW(a) > .35)) addRock(p.x, p.z, 2.2 + rng() * 3.2, .9 + rng() * .7, .25, true);
    for (const p of scatter(Math.round(10 * Math.max(.6, K)), 30, 48, (x, z, a) => cliffW(a) > .3)) addRock(p.x, p.z, 4 + rng() * 4, 1.2, .3, true);
  }
  for (const p of scatter(Math.round((ridge ? 22 : 16) * K + 6), ARENA_R + 1.4, ARENA_R + 12, (x, z) => okSpot(x, z, ARENA_R + 1.2, 2.6))) addRock(p.x, p.z, .35 + Math.pow(rng(), 2) * 1.4, .6 + rng() * .4, .35);
  for (const p of scatter(Math.round(40 * K), ARENA_R - 1, ARENA_R + 8, (x, z) => okSpot(x, z, ARENA_R - 1.5, 2))) addRock(p.x, p.z, .08 + rng() * .18, .6, .4);
  kit.rockMeshes = rocksByGeo.map((list, i) => list.length ? instanced(rockGeos[i], rockMat, list, true) : null);

  // ---- trees: real trunks with branches; canopies of leaf cards (broadleaf) or layered needle tiers (pine)
  const leafTex = texFrom(ridge ? pineCanvas() : leafClusterCanvas(), true); leafTex.wrapS = leafTex.wrapT = THREE.ClampToEdgeWrapping;
  const leafMat = kitMaterial({ map: leafTex, alphaTest: .45, side: THREE.DoubleSide, roughness: .85, color: (ridge ? new THREE.Color('#9ab0a0') : new THREE.Color('#b8c8a0')).lerp(col.mid, .25) }, { amp: .35, hScale: 1 / 16 });
  const templates = [0, 1, 2].map(ti => {
    const h = ridge ? 9 + ti * 2.5 : 17 + ti * 3.5, r = ridge ? .32 + ti * .06 : .3 + ti * .07;
    const { geo, ends } = trunkGeometry(300 + ti * 41 + (ridge ? 7 : 0), h, r, ridge ? 9 : 6, ridge ? 'pine' : 'broad');
    const cards = [];
    if (ridge) { // layered tiers up the trunk, widest low, flat crown: upright crossed cards read as tiers from the side,
      // a near-flat card on each tier fills it in from above
      for (let k = 0; k < 6; k++) { const y = h * (.4 + k * .1), w = (3.8 - k * .48) * (.85 + Math.random() * .3);
        for (let j = 0; j < 3; j++) cards.push({ x: (Math.random() - .5) * .4, y: y - w * .3, z: (Math.random() - .5) * .4, ry: j * Math.PI / 3 + k * .5, rx: 0, s: w, sy: w * .75 });
        cards.push({ x: 0, y: y + .15, z: 0, ry: k, rx: -Math.PI / 2 + .12, s: w * .9 }); }
      for (let j = 0; j < 3; j++) cards.push({ x: 0, y: h * 1.0, z: 0, ry: j * Math.PI / 3, rx: 0, s: 2.6, sy: 1.1 });
    } else { // tall straight trunks, foliage in the upper third (like the card's forest wall)
      for (const e of ends) for (let j = 0; j < 5; j++) cards.push({ x: e.x * .7 + (Math.random() - .5) * 2, y: e.y + (Math.random() - .3) * 1.6, z: e.z * .7 + (Math.random() - .5) * 2, ry: Math.random() * 6.28, rx: (Math.random() - .5) * .9, s: 2.4 + Math.random() * 1.4 });
      for (let j = 0; j < 26; j++) { const a = Math.random() * 6.28, d = Math.random() * 2.8, y = h * (.38 + Math.random() * .66); cards.push({ x: Math.cos(a) * d, y, z: Math.sin(a) * d, ry: Math.random() * 6.28, rx: (Math.random() - .5) * .8, s: 2.6 + Math.random() * 1.6 }); }
    }
    // LOD: distant trees use a light trunk (no roots or branch tubes, fewer segments)
    const low = new THREE.CylinderGeometry(r * .32, r, h, 6, 3, false); low.translate(0, h / 2, 0);
    return { geo, geoLow: low.toNonIndexed(), h, r, cards, trees: [] };
  });
  const cardGeo = new THREE.PlaneGeometry(1, 1);
  const treeSpots = ridge
    ? [...scatter(Math.round(9 * Math.max(.6, K)), ARENA_R + 8, ARENA_R + 17, (x, z, a) => okSpot(x, z, ARENA_R + 7, 4) && cliffW(a) < .7),
       ...scatter(Math.round(16 * K + 4), ARENA_R + 18, 44, (x, z) => okSpot(x, z, 0, 4))]
    : [...scatter(Math.round(34 * Math.max(.6, K)), ARENA_R + 3.5, ARENA_R + 14, (x, z) => okSpot(x, z, ARENA_R + 3, 4.5)),
       ...scatter(Math.round(70 * K + 12), ARENA_R + 14, 50, (x, z) => okSpot(x, z, 0, 4.5))];
  treeSpots.forEach(p => { const ti = Math.floor(rng() * 3); const T = templates[ti]; T.trees.push({ x: p.x, y: height(p.x, p.z) - .1, z: p.z, ry: rng() * 6.28, s: .85 + rng() * .4, rz: (rng() - .5) * .06 }); });
  kit.trees = templates.map((T, ti) => {
    if (!T.trees.length) return null;
    // near trees: full trunk; far trees (beyond the first ring of the forest wall): LOD trunk, never casting shadows
    const nearIdx = [], farIdx = []; T.trees.forEach((t, k) => (Math.hypot(t.x, t.z) < ARENA_R + 15 ? nearIdx : farIdx).push(k));
    const nearList = nearIdx.map(k => T.trees[k]), farList = farIdx.map(k => T.trees[k]);
    const trunk = nearList.length ? instanced(T.geo, barkMat, nearList, QUALITY !== 'low') : null;
    const trunkFar = farList.length ? instanced(T.geoLow, barkMat, farList, false) : null;
    T.trees.forEach((t, k) => { const ni = nearIdx.indexOf(k); t.trunkMesh = ni >= 0 ? trunk : trunkFar; t.trunkIdx = ni >= 0 ? ni : farIdx.indexOf(k); });
    const cl = []; const M = new THREE.Matrix4(), Mc = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const leaves = new THREE.InstancedMesh(cardGeo, leafMat, T.trees.length * T.cards.length);
    let n = 0;
    T.trees.forEach((t, k) => {
      M.compose(new THREE.Vector3(t.x, t.y, t.z), q.setFromEuler(e.set(0, t.ry, t.rz)), new THREE.Vector3(t.s, t.s, t.s));
      t.cardRange = [n, n + T.cards.length];
      for (const c of T.cards) { Mc.compose(new THREE.Vector3(c.x, c.y, c.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(c.rx, c.ry, 0, 'YXZ')), new THREE.Vector3(c.s, c.sy ?? c.s, c.s)); leaves.setMatrixAt(n++, M.clone().multiply(Mc)); }
      kit.destructibles.push({ kind: 'tree', tpl: ti, idx: k, pos: new THREE.Vector3(t.x, t.y, t.z), radius: T.r * t.s + .6, hp: 2, t });
    });
    leaves.castShadow = QUALITY === 'high'; leaves.receiveShadow = true; leaves.frustumCulled = false; group.add(leaves); kit.meshes.push(leaves); kit.stats.instances += n;
    return { trunk, leaves, T };
  });
  kit.templates = templates;

  // ---- ground cover: grass everywhere it can grow (sparse and short inside the ring), ferns in the forest
  const grassTex = texFrom(grassCanvasK(), true); grassTex.wrapS = grassTex.wrapT = THREE.ClampToEdgeWrapping;
  const grassMat = kitMaterial({ map: grassTex, alphaTest: .42, side: THREE.DoubleSide, roughness: 1, color: (ridge ? new THREE.Color('#a8a07a') : new THREE.Color('#7a9a62')).lerp(col.mid, .2) }, { amp: .55, push: .6, hScale: 1 });
  const grassGeo = crossQuads(3, 1, 1);
  const gl = [];
  for (const p of scatter(Math.round((ridge ? 2600 : 3600) * K), ARENA_R - 2.5, 30, (x, z, a, r) => okSpot(x, z, ARENA_R - 3, 1.6) && (ridge ? cliffW(a) < .8 || r < ARENA_R + 6 : true) && N.fbm(x * .18, z * .18, 3) > -.18)) {
    const inside = p.r < ARENA_R + .5, s = inside ? .22 + rng() * .18 : .45 + rng() * .55;
    gl.push({ x: p.x, y: height(p.x, p.z) - .02, z: p.z, ry: rng() * 6.28, sx: s * (1 + rng() * .5), sy: s, sz: s * (1 + rng() * .5), color: new THREE.Color().setScalar(.7 + rng() * .45) });
  }
  // v1.03 the fighting ground (forest): a naturally worn lane across the ring where the fighters stand, soil and leaf
  // litter in it, grass thick on both sides and spilling over its ragged edges, roots and stones along the margins.
  // laneD < 0 inside the lane. The same function drives the ground painting (ringSplat), the grass and the dressing.
  if (!ridge) {
    const laneC = x => .9 * Math.sin(x * .21 + 1.3) + .45 * Math.sin(x * .53 + .4);
    const laneHW = x => 1.55 + .55 * N.fbm(x * .13, 3.7, 2);   // narrow enough that grass fills most of the view
    const laneD = (x, z) => Math.abs(z - laneC(x)) - laneHW(x) + N.fbm(x * .9, z * .9, 2) * .45;
    kit.laneD = laneD;
    for (const p of scatter(Math.round(2600 * K), 0, ARENA_R + .8, () => true)) {
      const d = laneD(p.x, p.z), clump = N.fbm(p.x * .55, p.z * .55, 2);
      let keep, sc;
      if (d < -.35) { keep = rng() < .13 + Math.max(0, clump) * .12; sc = .07 + rng() * .07; }                   // trampled lane: a stray tuft
      else if (d < 1.1) { keep = rng() < .45 + (d + .35) * .35 + clump * .3; sc = .16 + (d + .35) * .09 + rng() * .1; }  // ragged edge, spilling in
      else { keep = clump > -.28 && rng() < .9; sc = .3 + rng() * .2 + Math.max(0, clump) * .25; }               // thick beside the lane
      if (!keep) continue;
      gl.push({ x: p.x, y: -.01, z: p.z, ry: rng() * 6.28, sx: sc * (1 + rng() * .5), sy: sc, sz: sc * (1 + rng() * .5), color: new THREE.Color().setScalar(.55 + rng() * .45) });
    }
    // exposed roots arcing out of the soil at the lane margins, with grass bunched around them
    const rootList = [];
    for (let i = 0; i < Math.round(10 * Math.max(.5, K)); i++) {
      const a = rng() * 6.28, r = 3 + rng() * (ARENA_R - 2.5), x0 = Math.cos(a) * r, z0 = Math.sin(a) * r;
      if (laneD(x0, z0) < .2) continue;
      const dir = rng() * 6.28, len = 1.4 + rng() * 2.2, pts = [];
      for (let k = 0; k <= 4; k++) { const t = k / 4, w = Math.sin(t * Math.PI); pts.push(new THREE.Vector3(x0 + Math.cos(dir) * len * t + Math.sin(t * 5 + i) * .15, -.05 + w * (.07 + rng() * .05), z0 + Math.sin(dir) * len * t)); }
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, .045 + rng() * .04, 6, false);
      const m = new THREE.Mesh(g, barkMat); m.receiveShadow = true; m.castShadow = QUALITY === 'high'; group.add(m); kit.meshes.push(m); rootList.push(m);
      for (let k = 0; k < 10; k++) { const p = pts[1 + Math.floor(rng() * 3)]; gl.push({ x: p.x + (rng() - .5) * .5, y: -.01, z: p.z + (rng() - .5) * .5, ry: rng() * 6.28, s: .22 + rng() * .2, color: new THREE.Color().setScalar(.6 + rng() * .35) }); }
    }
    // stones half-sunk along the edges of the lane (low enough never to read as a step)
    const stones = [];
    for (let i = 0; i < Math.round(46 * K + 8); i++) { const a = rng() * 6.28, r = 1.5 + Math.sqrt(rng()) * (ARENA_R - 1), x = Math.cos(a) * r, z = Math.sin(a) * r, d = laneD(x, z);
      if (d < -.6 || d > 1.8) continue; const s2 = .05 + rng() * .09; stones.push({ x, y: -s2 * .45, z, ry: rng() * 6.28, rx: rng() * .4, sx: s2 * (1.2 + rng()), sy: s2 * .55, sz: s2 * (1 + rng() * .6) }); }
    if (stones.length) kit.stones = instanced(pebbleGeo, rockMat, stones, false);
    // the ground painting for the ring: soil in the lane, moss either side, a ragged boundary, fading into the forest floor
    const splat = ringSplat(state.id, laneD, N, rng);
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(2 * (ARENA_R + 3.5), 2 * (ARENA_R + 3.5)), new THREE.MeshStandardMaterial({ map: splat, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
    sm.rotation.x = -Math.PI / 2; sm.position.y = .006; sm.receiveShadow = true; sm.renderOrder = 1; group.add(sm); kit.meshes.push(sm); kit.splat = sm;
  } else {
    // a few clumps scattered right through the ring edges (short, so they never hide feet)
    for (const p of scatter(Math.round(260 * K), 3, ARENA_R - 1, (x, z) => okSpot(x, z, 3, 1.6))) gl.push({ x: p.x, y: -.01, z: p.z, ry: rng() * 6.28, s: .14 + rng() * .1, color: new THREE.Color().setScalar(.6 + rng() * .3) });
  }
  kit.grass = instanced(grassGeo, grassMat, gl);
  if (!ridge) {
    const fernTex = texFrom(fernCanvas(), true); fernTex.wrapS = fernTex.wrapT = THREE.ClampToEdgeWrapping;
    const fernMat = kitMaterial({ map: fernTex, alphaTest: .4, side: THREE.DoubleSide, roughness: .9, color: new THREE.Color('#9ab888').lerp(col.mid, .2) }, { amp: .4, push: .5, hScale: 1 });
    const fl = scatter(Math.round(420 * K), ARENA_R + .8, 26, (x, z) => okSpot(x, z, ARENA_R + .5)).map(p => ({ x: p.x, y: height(p.x, p.z) - .05, z: p.z, ry: rng() * 6.28, s: .8 + rng() * .9, color: new THREE.Color().setScalar(.7 + rng() * .4) }));
    kit.ferns = instanced(crossQuads(2, 1.6, 1), fernMat, fl);
  }

  {
    const bushTex = texFrom(bushCanvas(), true); bushTex.wrapS = bushTex.wrapT = THREE.ClampToEdgeWrapping;
    const bushMat = kitMaterial({ map: bushTex, alphaTest: .45, side: THREE.DoubleSide, roughness: .9, color: (ridge ? new THREE.Color('#c8d0a8') : new THREE.Color('#d0e8b8')).lerp(col.mid, .15) }, { amp: .25, push: .25, hScale: .5 });
    const bl = scatter(Math.round((ridge ? 90 : 240) * K + 10), ARENA_R + 2.2, ridge ? 26 : 30, (x, z, a) => okSpot(x, z, ARENA_R + 2, 3.2) && (!ridge || cliffW(a) < .85)).map(p => ({ x: p.x, y: height(p.x, p.z) - .1, z: p.z, ry: rng() * 6.28, sx: 1.6 + rng() * 1.8, sy: 1 + rng() * 1.4, sz: 1.6 + rng() * 1.8, color: new THREE.Color().setScalar(.65 + rng() * .45) }));
    kit.bushes = instanced(crossQuads(3, 1, 1), bushMat, bl);
  }
  if (!ridge) {
    const logGeo = new THREE.CylinderGeometry(.32, .38, 1, 10, 4); logGeo.rotateZ(Math.PI / 2);
    const logs = scatter(Math.round(14 * K + 4), ARENA_R + 2, 24, (x, z) => okSpot(x, z, ARENA_R + 1.5, 3.5)).map(p => ({ x: p.x, y: height(p.x, p.z) + .22, z: p.z, ry: rng() * 6.28, rz: (rng() - .5) * .15, sx: 2.5 + rng() * 4, sy: .7 + rng() * .5, sz: .7 + rng() * .5 }));
    kit.logs = instanced(logGeo, barkMat, logs, QUALITY !== 'low');
    logs.forEach((t, i) => kit.destructibles.push({ kind: 'log', mesh: kit.logs, idx: i, pos: new THREE.Vector3(t.x, t.y, t.z), radius: t.sx * .5, hp: 1, t }));
    const stumpGeo = new THREE.CylinderGeometry(.42, .55, 1, 10, 2); stumpGeo.translate(0, .5, 0);
    const stumps = scatter(Math.round(10 * K + 3), ARENA_R + 1.5, 20, (x, z) => okSpot(x, z, ARENA_R + 1.2, 3)).map(p => ({ x: p.x, y: height(p.x, p.z) - .05, z: p.z, ry: rng() * 6.28, sx: .8 + rng() * .6, sy: .4 + rng() * 1, sz: .8 + rng() * .6 }));
    kit.stumps = instanced(stumpGeo, barkMat, stumps, QUALITY !== 'low');
    // v1.05 small ground detail the fight camera actually sees: 3D fallen leaves (curled, autumn and olive tones, densest at
    // the lane margins, a scatter in the lane), twigs, and pale mushroom clusters at roots, logs and stumps
    const laneD = kit.laneD || (() => 2);
    const leafShape = new THREE.Shape(); leafShape.moveTo(0, -.5); leafShape.quadraticCurveTo(.42, -.1, 0, .5); leafShape.quadraticCurveTo(-.42, -.1, 0, -.5);
    const leafGeo = new THREE.ShapeGeometry(leafShape, 3); { const P = leafGeo.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getX(i) * P.getX(i) * .55 + Math.abs(P.getY(i)) * .08); leafGeo.computeVertexNormals(); }
    leafGeo.rotateX(-Math.PI / 2);
    const leafMat = new THREE.MeshStandardMaterial({ roughness: .88, side: THREE.DoubleSide });
    const leafTones = ['#6e3f17', '#8a5521', '#5d4b1d', '#7a3816', '#9a6c2a', '#4f4a22', '#3e3a1a'].map(c => new THREE.Color(c));
    const leaves = [];
    for (const p of scatter(Math.round(3600 * K + 400), 0, ARENA_R + 6, () => true)) {
      const d = laneD(p.x, p.z), keep = d < -.5 ? .62 : d < 1.4 ? .95 : .6; if (rng() > keep) continue;
      const sc = .085 + rng() * .085; leaves.push({ x: p.x, y: height(p.x, p.z) + .006 + rng() * .01, z: p.z, ry: rng() * 6.28, rx: (rng() - .5) * .35, rz: (rng() - .5) * .35, sx: sc, sy: sc, sz: sc * (1.3 + rng() * .5), color: leafTones[Math.floor(rng() * leafTones.length)].clone().multiplyScalar(.75 + rng() * .45) });
    }
    kit.leaves3d = instanced(leafGeo, leafMat, leaves, false);
    // fine gravel worked into the trampled lane
    const grit = []; for (const p of scatter(Math.round(700 * K + 100), 0, ARENA_R + 1, () => true)) { if (laneD(p.x, p.z) > .4 || rng() < .25) continue; const g2 = .012 + rng() * .022; grit.push({ x: p.x, y: height(p.x, p.z) - g2 * .3, z: p.z, ry: rng() * 6.28, rx: rng(), sx: g2 * (1 + rng()), sy: g2 * .6, sz: g2 }); }
    kit.gravel = instanced(pebbleGeo, rockMat, grit, false);
    const twigGeo = new THREE.CylinderGeometry(.5, .7, 1, 4, 1); twigGeo.rotateZ(Math.PI / 2);
    const twigs = [];
    for (const p of scatter(Math.round(260 * K + 40), 0, ARENA_R + 5, () => true)) { const d = laneD(p.x, p.z); if (d < -.7 && rng() < .7) continue;
      const L = .18 + rng() * .5, r = .008 + rng() * .01; twigs.push({ x: p.x, y: height(p.x, p.z) + r, z: p.z, ry: rng() * 6.28, rz: (rng() - .5) * .1, sx: L, sy: r * 2, sz: r * 2 }); }
    kit.twigs = instanced(twigGeo, barkMat, twigs, false);
    const capGeo = new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), stemGeo = new THREE.CylinderGeometry(.32, .4, 1, 6, 1); stemGeo.translate(0, .5, 0);
    const capMat = new THREE.MeshStandardMaterial({ color: '#d8c8b0', roughness: .7, emissive: '#1a1410' }), stemMat = new THREE.MeshStandardMaterial({ color: '#e6dccb', roughness: .85 });
    const caps = [], stems = [], spots = [...stumps.map(t => ({ x: t.x, z: t.z, r: .7 })), ...logs.map(t => ({ x: t.x, z: t.z, r: 1.2 }))];
    for (let i = 0; i < Math.round(26 * K + 8) && spots.length; i++) {
      const sp = spots[Math.floor(rng() * spots.length)], n = 2 + Math.floor(rng() * 4), a0 = rng() * 6.28;
      for (let k = 0; k < n; k++) { const a = a0 + (rng() - .5) * 1.4, rr = sp.r + rng() * .35, x = sp.x + Math.cos(a) * rr, z = sp.z + Math.sin(a) * rr, h = .04 + rng() * .07, w = .025 + rng() * .035, y = height(x, z);
        stems.push({ x, y: y - .005, z, ry: 0, rz: (rng() - .5) * .25, sx: w * .5, sy: h, sz: w * .5 }); caps.push({ x, y: y + h - .004, z, ry: rng() * 6.28, rz: (rng() - .5) * .3, sx: w, sy: w * (.5 + rng() * .35), sz: w, color: new THREE.Color().setScalar(.7 + rng() * .35) }); }
    }
    if (caps.length) { kit.mushStems = instanced(stemGeo, stemMat, stems, false); kit.mushCaps = instanced(capGeo, capMat, caps, false); }
  }

  // ---- per frame: wind, fighters parting the grass, camera-line dissolve
  kit.update = (dt, time) => { KU.uTime.value = time; KU.uWind.value.set(.8 + Math.sin(time * .23) * .25, .35 + Math.sin(time * .17) * .15); };
  kit.setView = (camPos, look, actors = []) => {
    KU.uCamA.value.copy(camPos); KU.uCamB.value.copy(look);
    for (let i = 0; i < 4; i++) { const a = actors[i]; KU.uActors.value[i].set(a ? a.x : 0, a ? a.z : 0, a ? a.r || 1.1 : 0, a ? a.k ?? 1 : 0); }
  };
  // hide / show an instance (used by destruction)
  kit.hideInstance = (mesh, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); mesh.userData.saved = mesh.userData.saved || {}; mesh.userData.saved[i] = m.clone(); m.makeScale(0, 0, 0); mesh.setMatrixAt(i, m); mesh.instanceMatrix.needsUpdate = true; };
  kit.dispose = () => { kit.meshes.forEach(m => { group.remove(m); }); };
  return kit;
}
