// =====================================================================================================
// Real 3D fighters rebuilt from four-view turnarounds (v0.86 experiment; tools/mesh3d/build.py).
// The mesh is painted from all four views at once: each vertex blends the front, back and side drawings by which way
// it faces (views that can't see it are switched off), so the character keeps the artwork's look from any angle.
// It is skinned to the engine's own fighter rig, so every pose the combat engine already animates moves it.
// =====================================================================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BASE = new URL('../assets/models3d/', import.meta.url).href;
const cache = new Map();
let index = null;
// v1.59.3 (Aaron: "still isn't seeing alternate outfits"): one failed download used to mean no outfits for the whole visit. It tries again before giving up.
const indexTry = n => fetch(BASE + 'index.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('models list ' + r.status); return r.json(); }).catch(e => { if (n >= 4) throw e; return new Promise(ok => setTimeout(ok, 500 * 2 ** n)).then(() => indexTry(n + 1)); });
export const meshIndexReady = indexTry(0).then(j => (index = j || {})).catch(() => (index = {}));
export function hasMesh(id) { return !!(index && index[id] && index[id].enabled !== false); }

export function loadMesh(id) {
  if (cache.has(id)) return cache.get(id);
  const p = Promise.all([fetch(`${BASE}${id}/mesh.json`).then(r => r.json()), fetch(`${BASE}${id}/mesh.bin`).then(r => r.arrayBuffer()),
    new Promise(res => new THREE.TextureLoader().load(`${BASE}${id}/skin.webp`, res, undefined, () => res(null)))])
    .then(([hdr, buf, tex]) => {
      const g = new THREE.BufferGeometry();
      const A = (name) => { const a = hdr.attrs[name]; const T = a.type === 'f32' ? Float32Array : a.type === 'u16' ? Uint16Array : Uint32Array; return new T(buf, a.offset, a.count); };
      g.setAttribute('position', new THREE.BufferAttribute(A('position'), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(A('normal'), 3));
      g.setAttribute('uvA', new THREE.BufferAttribute(A('uvA'), 4));
      g.setAttribute('uvB', new THREE.BufferAttribute(A('uvB'), 4));
      g.setAttribute('vw', new THREE.BufferAttribute(A('vw'), 4));
      { const ua = A('uvA'), uv = new Float32Array(ua.length / 2); for (let i = 0, j = 0; i < ua.length; i += 4, j += 2) { uv[j] = ua[i]; uv[j + 1] = ua[i + 1]; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(A('skinIndex'), 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(A('skinWeight'), 4));
      g.setIndex(new THREE.BufferAttribute(A('index'), 1));
      g.computeBoundingSphere();
      if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; }
      return { hdr, geometry: g, texture: tex };
    });
  cache.set(id, p); return p;
}

export function viewBlendMaterial(tex, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: opts.roughness ?? .82, metalness: 0, envMapIntensity: .35 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 uvA; attribute vec4 uvB; attribute vec4 vw; varying vec4 vUvA; varying vec4 vUvB; varying vec4 vVW;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvUvA = uvA; vUvB = uvB; vVW = vw;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vUvA; varying vec4 vUvB; varying vec4 vVW;')
      .replace('#include <map_fragment>', `
        vec4 cF = texture2D(map, vUvA.xy), cB = texture2D(map, vUvA.zw), cR = texture2D(map, vUvB.xy), cL = texture2D(map, vUvB.zw);
        vec4 tcol = cF * vVW.x + cB * vVW.y + cR * vVW.z + cL * vVW.w;
        diffuseColor *= tcol;`)
      // anime look: part of the artwork's own colour is self-lit, so dark outfits keep their design in dim arenas
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += tcol.rgb * selfLit;')
      .replace('#include <common>', '#include <common>\nuniform float selfLit;');
    sh.uniforms.selfLit = m.userData.selfLit;
  };
  m.userData.selfLit = { value: opts.selfLit ?? .42 };
  m.customProgramCacheKey = () => 'cwViewBlend';
  // the shader needs a uv attribute to exist for USE_MAP's default path
  return m;
}

// Fit the procedural rig to the mesh's own joints, then skin the mesh to it.
// The rig keeps driving every pose; only its pivot offsets change (its own procedural meshes are hidden).
export function attachMesh(model, data) {
  const rig = model.userData.rig, L = data.hdr.landmarks;
  const set = (o, x, y, z = 0) => o.position.set(x, y, z);
  // hips at the measured hip height, legs at the measured stance width
  rig.hips.position.y = L.hipY; rig.restHipY = L.hipY;
  set(rig.spine, 0, .04); set(rig.chest, 0, L.chestY - L.hipY - .04); set(rig.neck, 0, L.neckY - L.chestY); set(rig.head, 0, .06);
  set(rig.thL, L.legLX, 0); set(rig.thR, L.legRX, 0);
  set(rig.shL, 0, -(L.hipY - L.kneeY)); set(rig.shR, 0, -(L.hipY - L.kneeY));
  set(rig.ftL, 0, -(L.kneeY - L.ankleY)); set(rig.ftR, 0, -(L.kneeY - L.ankleY));
  const arm = (s) => {
    const sh = L['sh' + s], wr = L['wr' + s]; if (!sh) return 0;
    set(rig['ua' + s], sh[0], sh[1] - L.chestY);
    const dx = wr[0] - sh[0], dy = wr[1] - sh[1], len = Math.hypot(dx, dy);
    set(rig['fa' + s], 0, -len * .5); set(rig['hand' + s], 0, -len * .5);
    return Math.atan2(dx, -dy);   // A-pose angle away from the body
  };
  const aL = arm('L'), aR = arm('R');
  // bind pose: everything neutral, arms out in the turnaround's A-pose
  const saved = {}; for (const k in rig.all) { saved[k] = rig.all[k].rotation.clone(); rig.all[k].rotation.set(0, 0, 0); }
  const rootPos = model.position.clone(), rootRot = model.rotation.clone(), rootScale = model.scale.clone();
  model.position.set(0, 0, 0); model.rotation.set(0, 0, 0); model.scale.set(1, 1, 1);
  rig.uaL.rotation.z = aL; rig.uaR.rotation.z = aR;
  model.updateMatrixWorld(true);
  const bones = data.hdr.bones.map(b => rig.all[b]);
  const skel = new THREE.Skeleton(bones, bones.map(b => new THREE.Matrix4().copy(b.matrixWorld).invert()));
  const mesh = new THREE.SkinnedMesh(data.geometry, viewBlendMaterial(data.texture));
  mesh.name = 'mesh3d'; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  // attached bind: three.js cancels the mesh's own world transform each frame, so only the bones place it
  model.add(mesh); model.updateMatrixWorld(true);
  mesh.bind(skel);
  for (const k in rig.all) rig.all[k].rotation.copy(saved[k]);
  model.position.copy(rootPos); model.rotation.copy(rootRot); model.scale.copy(rootScale);
  // the rig's procedural body parts hide; the rebuilt body takes over (weapons stay: the turnaround has none)
  const keep = new Set(); (rig.weapons || []).forEach(w => w.traverse(o => keep.add(o)));
  // (a hidden layer, not .visible: the engine toggles visibility of face/blade parts every frame)
  model.traverse(o => { if ((o.isMesh || o.isLine || o.isPoints) && o !== mesh && !keep.has(o)) o.layers.set(5); });
  model.userData.mesh3d = mesh;
  return mesh;
}

// =====================================================================================================
// Rigged GLB characters (v0.89): models from Tripo / Meshy / Rodin / an artist, any humanoid skeleton.
// The engine's own fighter rig keeps doing all the animation (every move, reaction, dodge and special); each frame the
// GLB's bones are aimed along the rig's limbs ("direction retargeting"), so rest pose, bone names and proportions of
// the imported model don't have to match ours. Weapons stay with the engine and ride on the model's hands.
// assets/models3d/index.json:  "rai": { "enabled": true, "glb": "rai/rai.glb", "yaw": 0 }
// =====================================================================================================
let _GLTF = null;
async function gltfLoader() {
  if (_GLTF) return _GLTF;
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  return (_GLTF = new GLTFLoader());
}
// test any GLB in a real fight without touching the index: ?glb=rai:assets/models3d/rai/rai.glb (path from the site root)
export function devGLB(id) {
  const m = /[?&]glb=([^&]+)/.exec(location.search); if (!m) return null;
  for (const part of decodeURIComponent(m[1]).split(',')) { const [k, path] = part.split(':'); if (k === id && path) return { glb: path, dev: true, yaw: 0 }; }
  return null;
}
// v1.22 staged model set: ?models=v2 (or localStorage cw_models=v2) loads Shun's repainted handoff GLBs where they exist,
// so Amber can review them in the real game before they replace the live models
const MODELS_V2 = (() => { try { return new URLSearchParams(location.search).get('models') === 'v2' || localStorage.getItem('cw_models') === 'v2'; } catch (e) { return false; } })();
const _v2 = new Map();
// v1.28.11 the reviewed loc/braid models are the default (Shun's 'Michelle reviewed locs default' + Rikku/Shanti/Nico/Mani runtime
// packs). ?locs=0 switches back to the previous models (remembered); ?locs=1 clears that.
const LOCS_REVIEW = (() => { try { const q = new URLSearchParams(location.search).get('locs'); if (q === '0') localStorage.setItem('cw_locs', '0'); if (q === '1') localStorage.removeItem('cw_locs'); return q === '1' || (q !== '0' && localStorage.getItem('cw_locs') !== '0'); } catch (e) { return true; } })();
const _locs = new Map();
// v1.27.17 outfits: a model entry may carry "sports": "<id>/<id>_sports.glb" (Amber's sports fits). Calamity Sports calls
// setOutfit('sports') while it runs; everywhere else uses the fighting outfit.
let OUTFIT = null; const _fit = new Map();
export function setOutfit(o) { OUTFIT = o || null; }
export function glbEntry(id) {
  if (id === 'kekkushin') id = 'training_dummy_kekkushin';   // v1.46.2 he plays Sports and dances too
  if (id === 'handler') id = 'tenganisha';   // v1.44.1 the story calls Tenganisha 'handler': same model
  let e = index && index[id] && index[id].enabled !== false && index[id].glb ? index[id] : null;
  // v1.28: a fighter may have a sports fit only for a transformed form (Dammo #27) - the base keeps the fight outfit then
  if (e && OUTFIT === 'sports' && (e.sports || e.sportsForms)) { const sk = id + (LOCS_REVIEW && e.sportsLocs ? ':locs' : ''); if (!_fit.has(sk)) _fit.set(sk, Object.assign({}, e, { glb: (LOCS_REVIEW && e.sportsLocs) || e.sports || e.glb, team: e.sports ? (e.teamSports || null) : (e.team || null), forms: e.sportsForms || e.forms })); return _fit.get(sk); }   // v1.28.10 ?locs=1 also swaps in reviewed sports loc models
  // v1.28.9 review flag (?locs=1, remembered): the reviewed individually rigged loc models (Michelle; v1.28.10 Rikku, Nico, Mani) + the loc solvers, not yet the default
  if (e && LOCS_REVIEW && (e.glbLocs || e.formsLocs) && OUTFIT !== 'sports') { if (!_locs.has(id)) _locs.set(id, Object.assign({}, e, { glb: e.glbLocs || e.glb, forms: e.formsLocs ? Object.assign({}, e.forms, e.formsLocs) : e.forms }));   // v1.30.1 transformed models have their own rebuilt hair
    return _locs.get(id); }
  if (!e || !MODELS_V2 || !e.glbV2) return e;
  if (!_v2.has(id)) _v2.set(id, Object.assign({}, e, { glb: e.glbV2, headScale: e.headScaleV2 ?? e.headScale }));
  return _v2.get(id);
}
// v0.98 loading: a small priority queue (3 downloads at once). Character-select previews and the picked fighters jump
// the line; transformation forms come after base bodies. Finished models are also kept in `ready` so a fight that was
// prepared can attach them on its very first frame (no stand-in flash).
const Q = { active: 0, max: 3, wait: [] }, ready = new Map(), waiting = new Map();
function pump() {
  while (Q.active < Q.max && Q.wait.length) {
    Q.wait.sort((x, y) => y.prio - x.prio); const w = Q.wait.shift(); waiting.delete(w.key); Q.active++;
    w.run().then(w.res, w.rej).finally(() => { Q.active--; pump(); });
  }
}
export function glbUrl(e) { return e.dev ? new URL('../' + e.glb.replace(/^\.?\//, ''), import.meta.url).href : BASE + e.glb; }
// v1.46.1 (Amber: online battle "kept freezing and the browser kept restarting"): a phone browser closes a page that holds too much
// memory. Every fighter ever loaded used to stay (about 100 MB each). Phones now keep textures at 1024 and only the current match.
export const SMALL_DEVICE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
let TEXCAP = 1024; const keyOf = (id, e) => 'glb:' + id + ':' + e.glb + (TEXCAP === 1024 ? '' : '@' + TEXCAP);   // a small-picture copy made for a 5v5 is never reused in a fight
export function setTexCap(n) { TEXCAP = n; }   // v1.47 a 5v5 has ten bodies on court: smaller pictures on each
const TEX = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'];
async function shrinkTextures(root, cap) {
  const done = new Map(), use = [];
  root.traverse(o => { for (const m of [].concat(o.material || [])) for (const k of TEX) {
    const t = m[k], im = t && t.image; if (!im || !im.width || Math.max(im.width, im.height) <= cap) continue;
    let c = done.get(im);
    if (!c) { const s = cap / Math.max(im.width, im.height); c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); try { c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); } catch (e) { continue; } done.set(im, c); }
    use.push([t, c]);
  } });
  // iPhones also limit how much canvas a page may hold (past it, pictures turn black): hand over plain bitmaps and empty the canvases
  const bmp = new Map(); if (typeof createImageBitmap === 'function') for (const c of done.values()) try { bmp.set(c, await createImageBitmap(c)); } catch (e) {}
  for (const [t, c] of use) { const d = bmp.get(c) || c; t.image = d; t.source && (t.source.data = d); t.needsUpdate = true; }
  for (const c of bmp.keys()) c.width = c.height = 0;
  for (const im of done.keys()) if (im.close) try { im.close(); } catch (e) {}
}
// v1.47.3 the end of a sports match or dance: hand back everything it had on the graphics chip. renderer.dispose() alone kept it all, so on a
// phone basketball, then kickball, then soccer, then a fight added up to nearly 1 GB. Cached fighters are simply uploaded again when next drawn.
export function closeGL(renderer, scene) {
  const all = new Set();
  if (scene) {
    scene.traverse(o => { if (o.geometry) all.add(o.geometry); if (o.skeleton && o.skeleton.boneTexture) all.add(o.skeleton.boneTexture); if (o.isLight && o.shadow && o.shadow.map) all.add(o.shadow.map);
      for (const m of [].concat(o.material || [])) { all.add(m); for (const k in m) if (m[k] && m[k].isTexture) all.add(m[k]); } });
    for (const t of [scene.background, scene.environment]) if (t && t.isTexture) all.add(t);
  }
  for (const x of all) try { x.dispose(); } catch (e) {}
  if (renderer) { renderer.domElement.remove(); try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) {} }
}
// drop fighters nobody is using: everything whose id is not in `keep`, beyond the `extra` most recent ones
export function trimModels(keep, extra = SMALL_DEVICE ? 0 : 10) {
  const old = [...ready.keys()].filter(k => !keep.has(k.split(':')[1])), drop = old.slice(0, Math.max(0, old.length - extra));
  for (const k of drop) {
    const g = ready.get(k); ready.delete(k); cache.delete(k);
    g.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.skeleton) o.skeleton.dispose(); for (const m of [].concat(o.material || [])) { for (const t of TEX) if (m[t]) m[t].dispose(); m.dispose(); } });
  }
  return drop.length;
}
export function loadGLB(id, e = glbEntry(id), prio = 1) {
  const key = keyOf(id, e);
  if (cache.has(key)) { const w = waiting.get(key); if (w && prio > w.prio) w.prio = prio; return cache.get(key); }
  const url = glbUrl(e);
  const p = new Promise((res, rej) => {
    // v1.28.13 a model that fails to arrive (dropped connection, browser hiccup) is retried twice before the fighter stays on
    // the stand-in body (Aaron's Daisuke fight stayed a pink mannequin for the whole round)
    const once = () => gltfLoader().then(L => new Promise((ok, bad) => L.load(url, ok, undefined, bad)));
    const tries = (n, wait) => once().catch(err => n <= 0 ? Promise.reject(err) : new Promise(r => setTimeout(r, wait)).then(() => { console.warn('[CW3D] retrying model', id, e.glb); return tries(n - 1, wait * 2.5); }));
    const w = { key, prio, res, rej, run: () => tries(2, 1500) };
    waiting.set(key, w); Q.wait.push(w); pump();
  }).then(async g => { mergeSkinnedParts(g.scene); if (SMALL_DEVICE || TEXCAP < 1024) await shrinkTextures(g.scene, TEXCAP); ready.set(key, g); return g; }, err => {
    cache.delete(key);   // so Retry really retries
    const why = String(err && (err.message || err.type || err));
    const er = new Error('[CW3D] model failed: ' + id + ' (' + e.glb + ') - ' + why);
    er.fighter = id; er.path = url; er.reason = why; throw er;
  });
  cache.set(key, p); return p;
}
// v1.28 (Shun's separated loc tails: Nico arrives as 43 skinned meshes): parts that share one skin, one material and one
// bind pose are merged into a single skinned mesh right after loading, so separated hair costs one draw call, not forty.
// Every vertex keeps its own joints and weights, so each tip still moves on its own control.
function mergeSkinnedParts(root) {
  const groups = new Map();
  root.traverse(o => {
    if (!o.isSkinnedMesh || Array.isArray(o.material) || !o.skeleton || Object.keys(o.geometry.morphAttributes).length) return;
    // Dammo's Overflow body uses byte joint indices, his separate coat tails use shorts.
    // The byte -> short conversion is lossless. Keep all other incompatible layouts separate.
    const g = o.geometry;
    const layout = Object.keys(g.attributes).sort().map(name => {
      const a = g.attributes[name];
      const type = name === 'skinIndex' && !a.normalized && a.array instanceof Uint8Array
        ? 'Uint16Array' : a.array.constructor.name;
      return [name, type, a.itemSize, a.normalized, a.gpuType].join(':');
    });
    const k = [o.material.uuid, o.skeleton.uuid, o.bindMatrix.elements.join(','), !!g.index,
      g.morphTargetsRelative, layout.join(',')].join('|');
    (groups.get(k) || groups.set(k, []).get(k)).push(o);
  });
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const wide = list.some(o => o.geometry.attributes.skinIndex?.array instanceof Uint16Array);
    const geos = list.map(({ geometry: g }) => {
      const a = g.attributes.skinIndex;
      if (!wide || !(a?.array instanceof Uint8Array)) return g;
      // Only the joint indices need new storage. Do not mutate the loader's shared geometry.
      const joints = new Uint16Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) {
        joints[i * a.itemSize + j] = a.getComponent(i, j);
      }
      const copy = new THREE.BufferGeometry();
      copy.index = g.index;
      copy.morphTargetsRelative = g.morphTargetsRelative;
      copy.attributes = { ...g.attributes, skinIndex: new THREE.BufferAttribute(joints, a.itemSize) };
      copy.attributes.skinIndex.gpuType = a.gpuType;
      return copy;
    });
    let merged = null; try { merged = mergeGeometries(geos, false); } catch (e) { merged = null; }
    if (!merged) continue;
    const keep = list[0]; keep.geometry = merged; merged.computeBoundingSphere();
    for (const o of list.slice(1)) { if (o.parent) o.parent.remove(o); }
    keep.userData.mergedParts = list.length;
  }
}
// already downloaded and parsed? (sync)
export function glbNow(id, e = glbEntry(id)) { return e ? ready.get(keyOf(id, e)) || null : null; }
// which index entry a fighter id uses (the training dummy follows the Dummy setting)
export function glbIdFor(id, dummyType) { if (id === 'kekkushin') return 'training_dummy_kekkushin'; return id === 'dummy' ? 'training_dummy_' + (dummyType === 'shadow' || !dummyType ? 'kekkushin' : dummyType) : id; }

// which imported bone plays which part of our rig (names from Mixamo, Tripo, Meshy, Rodin, Blender/Rigify, VRM…)
const SIDE = { L: /(^|[^a-z])(left|l)([^a-z]|$)|left|_l$|\.l$|^l_/i, R: /(^|[^a-z])(right|r)([^a-z]|$)|right|_r$|\.r$|^r_/i };
const PART = {
  hips: /hips?$|pelvis|^root_?hips/i, spine: /^spine$|spine0?1?$|abdomen|waist/i, chest: /spine0?2|chest|upper_?chest|spine3/i,
  neck: /neck/i, head: /head$|^head/i,
  ua: /upper_?arm|^arm$|(left|right)arm$|arm_?[lr]$|[lr]_?arm$|shoulder_?twist/i, fa: /fore_?arm|lower_?arm|elbow/i, hand: /hand$|wrist|^hand/i,
  th: /up_?leg|upper_?leg|thigh/i, sh: /^leg$|(left|right)leg$|lower_?leg|calf|shin|knee|leg_?[lr]$|[lr]_?leg$/i, ft: /foot$|ankle|^foot/i
};
function mapBones(root) {
  const bones = []; root.traverse(o => { if (o.isBone) bones.push(o); });
  const clean = n => n.replace(/^mixamorig[:_]?|^armature[|_]|^bip0?1?[ _]|^def[-_]|^j_bip_[cl]?_?/i, '');
  const find = (part, side) => bones.find(b => { const n = clean(b.name); return PART[part].test(n) && (!side || SIDE[side].test(b.name)) && (side || !(SIDE.L.test(n) || SIDE.R.test(n))) && !/twist|end|tip|toe|finger|thumb|index|middle|ring|pinky|eye|jaw/i.test(n); });
  const m = { hips: find('hips'), spine: find('spine'), chest: find('chest'), neck: find('neck'), head: find('head') };
  for (const s of ['L', 'R']) for (const p of ['ua', 'fa', 'hand', 'th', 'sh', 'ft']) m[p + s] = find(p, s);
  return m;
}
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4();
// aim bone b (world) so its rest direction toward child points along d, keeping the rest of its rotation
function aim(b, child, d) {
  if (!b || !child || d.lengthSq() < 1e-8) return;
  b.updateMatrixWorld(true);
  b.getWorldPosition(_a); child.getWorldPosition(_b);
  const cur = _b.sub(_a).normalize();
  _q.setFromUnitVectors(cur, _c.copy(d).normalize());
  b.getWorldQuaternion(_q2); _q2.premultiply(_q);
  const pq = new THREE.Quaternion(); if (b.parent) b.parent.getWorldQuaternion(pq);
  b.quaternion.copy(pq.invert().multiply(_q2));
  b.updateMatrixWorld(true);
}
// v0.95 fighter look for rigged models: the painted 2.5D art had its own rim light and fill; real 3D materials under a
// moonlit stage go nearly black. This adds the same treatment: a soft fill from the model's own colours (so dark
// outfits keep their detail) and a fresnel rim in the stage's rim colour (FIGHTER_LOOK.rim, set per stage).
export const FIGHTER_LOOK = { rim: new THREE.Color('#9fc0ff'), rimK: { value: .38 }, fillK: { value: .25 }, formK: { value: 1 }, lift: { value: new THREE.Vector2(1, 0) }, detail: 1 };
// v1.47.3 (playtest: dark outfits melted into the darkest stages): lift = how much brighter fighters are drawn there [gain, a little light on black cloth].
// Only the fighters: the stage keeps its mood. Set per stage in LIGHTS (stage3d.js), and back to none when the fight ends.
export function setFighterLift(l) { FIGHTER_LOOK.lift.value.set(l ? l[0] : 1, l ? l[1] : 0); }
   // v1.03: rim cut from .9 (read as a blue outline), fill up a touch
const DARK_GLSL = `
uniform float cwDk, cwDkH, cwDkZ; uniform vec3 cwDkC, cwDkO, cwDkS; varying vec3 cwP; varying vec3 cwQ;
float cwH3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cwN3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(cwH3(i), cwH3(i + vec3(1,0,0)), f.x), mix(cwH3(i + vec3(0,1,0)), cwH3(i + vec3(1,1,0)), f.x), f.y), mix(mix(cwH3(i + vec3(0,0,1)), cwH3(i + vec3(1,0,1)), f.x), mix(cwH3(i + vec3(0,1,1)), cwH3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float cwFbm(vec3 p){ vec3 w = p + (cwN3(p * .9) - .5) * 1.6; return clamp((cwN3(w) * .55 + cwN3(w * 2.3) * .3 + cwN3(w * 5.1) * .15 - .2) / .6, 0., 1.); }
`;
// how much of this fighter the darkness has (0..1); half: 1 = it comes across from one side of the face (dir, from the point o), 0 = patches everywhere
export function setDark(model, a, half = 0, col, o, dir) {
  model.traverse(x => { if (!x.isMesh || !x.material) return; for (const m of (Array.isArray(x.material) ? x.material : [x.material])) { const d = m.userData && m.userData.cwDk; if (!d) continue; d.a.value = a; d.h.value = half; if (col) d.c.value.set(col); if (o) d.o.value.copy(o); if (dir) d.s.value.copy(dir);
    if (!x.userData.cwZ) { if (!x.geometry.boundingBox) x.geometry.computeBoundingBox(); const s = x.geometry.boundingBox.getSize(new THREE.Vector3()); x.userData.cwZ = 1 / Math.max(s.x, s.y, s.z, 1e-6); } d.z.value = x.userData.cwZ; } });
}
const _rimU = { value: FIGHTER_LOOK.rim };
// v1.28 (Amber): alternate colours for the 3D fighters. The texture's hue turns by cwHue, except skin and skin-like
// browns (hue ~5-50 degrees at moderate saturation) and anything near grey - so outfits, hair and trim take the new colour
// while faces, hands and black/white stay as painted.
const HUE_GLSL = `vec3 cwShift(vec3 lin) {
  vec3 c = pow(max(lin, vec3(0.)), vec3(1. / 2.2));   // judge colours as painted (sRGB), not in linear light
  vec4 K = vec4(0., -1. / 3., 2. / 3., -1.); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r)); float d = q.x - min(q.w, q.y), e = 1.0e-10;
  vec3 hsv = vec3(abs(q.z + (q.w - q.y) / (6. * d + e)), d / (q.x + e), q.x);
  if (hsv.y < .14) return lin;                                         // greys, black, white
  if (hsv.x > .012 && hsv.x < .15 && hsv.y < .9) return lin;           // skin and browns
  if ((hsv.x >= .955 || hsv.x <= .012) && hsv.y < .72) return lin;     // reddish skin tones
  hsv.x = fract(hsv.x + cwHue);
  vec4 K2 = vec4(1., 2. / 3., 1. / 3., 3.); vec3 pp = abs(fract(hsv.xxx + K2.xyz) * 6. - K2.www);
  return pow(hsv.z * mix(K2.xxx, clamp(pp - K2.xxx, 0., 1.), hsv.y), vec3(2.2));
}`;
export const GLB_HUES = [0, .5, .17, .7];   // Canon, then three alternate colours
export const GLB_HUE_NAMES = ['Canon', 'Alt 1', 'Alt 2', 'Alt 3'];
export function setGLBHue(model, idx) { const h = GLB_HUES[(idx || 0) % GLB_HUES.length]; model.traverse(o => { if (o.isMesh && o.material && o.material.userData && o.material.userData.cwHue) o.material.userData.cwHue.value = h; }); }
// v1.58 how much of each point is hair (its share of the hair joints): the edge light drew a pale outline round every curl and spike
function markHair(o) {
  const g = o.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight; if (!o.isSkinnedMesh || !si || !sw || g.attributes._cwhair) return;
  const hair = o.skeleton.bones.map(b => /hair|ponytail|braid|loc_/i.test(b.name)), all = /hair|locks|braids|ponytail/i.test((o.material && o.material.name) || ''), a = new Float32Array(si.count); let any = all;
  for (let i = 0; i < si.count; i++) { let w = 0; if (all) w = 1; else for (let k = 0; k < 4; k++) if (hair[si.getComponent(i, k)]) w += sw.getComponent(i, k); if (w > 0) any = true; a[i] = Math.min(1, w * 1.6); }
  if (any) g.setAttribute('_cwhair', new THREE.BufferAttribute(a, 1));
}
function fighterMaterial(src) {
  const m = src.clone();
  if (m.isMeshStandardMaterial) {
    if (m.map && !m.emissiveMap) { m.emissiveMap = m.map; m.emissive = new THREE.Color('#ffffff'); }
    // v1.28.17 one rendering standard for the roster, per texel rather than one value for everything (the roster's maps
    // ranged from Akira's 71% glossy texels to Diastre's matte .85, and Semuda's metal map smeared ~.3 metal over skin and
    // cloth). Metal stays only where the map really says metal (weapons, armour, buckles - up to .8); the low "metal haze"
    // on skin, hair and fabric goes to zero. Roughness keeps each surface's own variation but is pulled into one band, so
    // no costume reads as wet plastic or chalk. Over-baked normal detail is softened a little.
    if (m.metalnessMap) m.metalness = 1; else m.metalness = Math.min(m.metalness ?? 0, .35);
    if (m.normalMap && m.normalScale) m.normalScale.multiplyScalar(FIGHTER_LOOK.detail);
    const hueU = m.userData.cwHue = { value: 0 };   // v1.28 alternate colours (0 = canon); setGLBHue sets it per fighter
    // v1.28.21 (Amber, Mammon's Horned Beast: "his hair should never disappear beneath his wings ... the hair should be over the wings").
    // His wings ride a third of a metre and more behind his back, further than the loose hair can reach, so no amount of hair physics
    // can lay it on top of them. A material named CW_HairOverWings is therefore depth-tested as if it were `pull` metres closer to the
    // camera: it is drawn exactly where it is, but wins against the wing sheets just in front of it. One-sided, so seen from the front
    // the hair behind his head is still hidden by his head.
    const pull = /^CW_HairOverWings/.test(src.name || '') ? .65 : 0;   // v1.28.23: the wings no longer shove the hair (it thrashed), so the full head start is back
    if (pull) m.side = THREE.FrontSide;
    // v1.56 (Amber: "I took all that time building new Shinichi and Tenganisha. Why they look like that?"): black cloth and black hair under the stage lights turned grey and shiny. These keep the model's own black:
    // [glare kept, edge light kept]
    const soft = /^CW_New_hair/.test(src.name || '') ? [.42, .3] : /^CW_(New_body|Turtleneck|Collar)/.test(src.name || '') ? [.16, .22] : null;
    const dk = m.userData.cwDk = { a: { value: 0 }, h: { value: 0 }, c: { value: new THREE.Color('#8a3cff') }, o: { value: new THREE.Vector3() }, s: { value: new THREE.Vector3(1, 0, 0) }, z: { value: 1 } };   // v1.44 the darkness that eats a body in Aaron's transformation pages (setDark)
    m.onBeforeCompile = sh => {
      // _cwpull (0..1, stored in the model) is how squarely each hair point faces behind him, and the last factor is whether it faces
      // the camera right now: only hair that faces back AND is seen from behind gets the head start, so nothing can show through his
      // head or horns from the front or the side
      if (pull) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float _cwpull;').replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 cwNear = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + ${pull.toFixed(2)} * _cwpull * smoothstep(.1, .5, normalize(transformedNormal).z), mvPosition.w); gl_Position.z = cwNear.z / cwNear.w * gl_Position.w; }`);
      sh.uniforms.cwRim = _rimU; sh.uniforms.cwRimK = FIGHTER_LOOK.rimK; sh.uniforms.cwFillK = FIGHTER_LOOK.fillK; sh.uniforms.cwFormK = FIGHTER_LOOK.formK; sh.uniforms.cwHue = hueU; sh.uniforms.cwLift = FIGHTER_LOOK.lift;
      sh.uniforms.cwDk = dk.a; sh.uniforms.cwDkH = dk.h; sh.uniforms.cwDkC = dk.c; sh.uniforms.cwDkO = dk.o; sh.uniforms.cwDkS = dk.s; sh.uniforms.cwDkZ = dk.z;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float _cwhair; varying float cwHr; varying vec3 cwP; varying vec3 cwQ;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  cwHr = _cwhair; cwP = position; cwQ = (modelMatrix * vec4(transformed, 1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float cwHr; uniform vec3 cwRim; uniform vec2 cwLift; uniform float cwRimK, cwFillK, cwFormK, cwHue;\n' + HUE_GLSL + DARK_GLSL)
        .replace('#include <map_fragment>', '#include <map_fragment>\n  if (cwHue > .001) diffuseColor.rgb = cwShift(diffuseColor.rgb);')
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
  metalnessFactor = smoothstep(.42, .75, metalnessFactor) * .8;
  roughnessFactor = mix(clamp(roughnessFactor * .55 + .34, .4, .9), roughnessFactor * .6 + .2, metalnessFactor);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  if (cwHue > .001) totalEmissiveRadiance = cwShift(totalEmissiveRadiance);
  float cwK = 0.;
  if (cwDk > .001) { float cwN = cwFbm(cwP * cwDkZ * 17.); { float cwV = abs(cwN3(cwP * cwDkZ * 26.) - .5) * 2.; cwN = min(cwN, .16 + cwV * 2.6); } float  cwSd = dot(cwQ - cwDkO, cwDkS), cwT = mix(cwN, .5 + cwSd * 2.4 + (cwN - .5) * .5, cwDkH), cwL = cwDk * 1.12;
    cwK = smoothstep(cwT, cwT + .035, cwL); float cwE = smoothstep(cwT - .05, cwT, cwL) - cwK; diffuseColor.rgb *= mix(1., .035, cwK); totalEmissiveRadiance = totalEmissiveRadiance * mix(1., .03, cwK) + cwDkC * max(cwE, 0.) * .9 * step(cwDk, .995); }
  // Aiden: "a bit bland ... lacking in shading". The fill used to be one flat value over the whole body, which evened out the folds
  // and muscles. It now falls off with the surface: full where it faces up and out, thin underneath and in the hollows.
  { vec3 cwUp = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz * .85 + vec3(-.35, 0., .45)); float cwForm = dot(normal, cwUp) * .5 + .5;
    totalEmissiveRadiance *= cwFillK * mix(1., .4 + 2.6 * cwForm * cwForm * cwForm, cwFormK); }
  { float fd = dot(normalize(vViewPosition), normal), fr = pow(1. - clamp(fd, 0., 1.), 4.) * smoothstep(-.3, .02, fd);   // v1.30.4 a surface whose shading points away from us is not an edge: it used to glow flat and pale (Pierre's back)
    totalEmissiveRadiance += cwRim * fr * (1. - .82 * cwHr) * cwRimK${soft ? ' * ' + soft[1].toFixed(2) : ''}; }`)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  { float cwHm = 1. - .5 * cwHr; reflectedLight.directSpecular *= cwHm; reflectedLight.indirectSpecular *= cwHm; }' + (soft ? `\n  { float cwM = mix(${soft[0].toFixed(2)}, 1., step(.3, metalnessFactor)); reflectedLight.directSpecular *= cwM; reflectedLight.indirectSpecular *= cwM; }` : ''))
        .replace('#include <opaque_fragment>', '  outgoingLight = outgoingLight * cwLift.x + cwLift.y * (.25 + .75 * clamp(dot(normal, normalize(vec3(-.35, .8, .5))), 0., 1.)) * mix(cwRim, vec3(1.), .6);\n  outgoingLight *= mix(1., .3, cwK);\n#include <opaque_fragment>');
    };
    // The hair shader reads _cwpull. Never reuse a body program compiled without it.
    m.customProgramCacheKey = () => pull ? 'cwFighter7:hairOverWings:' + pull : soft ? 'cwFighter7:soft' + soft[0] : 'cwFighter7';
    m.needsUpdate = true;
  }
  return m;
}

// opts.form: attach as a transformation form (hidden until setGLBForm switches to it)
export function attachGLB(model, gltf, entry = {}, H = 1.7, opts = {}) {
  const rig = model.userData.rig, L = model.userData.look || {};
  const g = gltf.scene.clone(true);   // per fighter (mirror matches get their own)
  // skinned clones need their skeletons rebound to the cloned bones
  const srcBones = {}; gltf.scene.traverse(o => { if (o.isBone) srcBones[o.name] = o; });
  const map = new Map(); g.traverse(o => { if (o.isBone) map.set(o.name, o); });
  g.traverse(o => { if (o.isSkinnedMesh) { const sk = o.skeleton; o.bind(new THREE.Skeleton(sk.bones.map(b => map.get(b.name) || b), sk.boneInverses), o.bindMatrix); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  g.traverse(o => { if (o.isMesh && o.material) { markHair(o); o.material = fighterMaterial(o.material); } });
  g.traverse(o => { if (o.isMesh && o.material && o.material.name === 'CW_Face') { o.material.depthWrite = true; o.renderOrder = 1; o.castShadow = false; } });   // v1.46 painted faces: soft edges, still solid to everything behind them
  // fit: canon height, feet on the floor, facing +z
  const holder = new THREE.Group(); holder.name = 'glbHolder';
  g.rotation.y = entry.yaw || 0;
  // v0.98: fit the model on its own (not yet parented), so where the fighter stands, which way it faces or a form's scale
  // can't skew the centring or the height. (Late loads used to be centred in world space.)
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g); const h = box.max.y - box.min.y || 1;
  // v0.98 height: fit by the head joint, not the outline, so big hair, horns or a raised weapon don't shrink the body.
  // On these Tripo/Mixamo rigs the Head joint sits at about mouth level: measured on the short-haired cast (Goro, Dammo)
  // it is ~91% of the top of the skull for adults, ~87.5% for under-14s (bigger heads for their height). With those
  // ratios the top of the skull, not the top of the hair, lands on the fighter's listed height (tools/heights_chart.py).
  let headB = null; g.traverse(o => { if (o.isBone && !headB && /^head$/i.test(o.name.replace(/^mixamorig[:_]?/i, ''))) headB = o; });
  let k;
  if (headB && !entry.static && !entry.bboxFit) {
    const hp = new THREE.Vector3(); headB.getWorldPosition(hp);
    const hh = hp.y - box.min.y, ratio = L.age && L.age < 14 ? .875 : .91;
    k = (entry.height || H) * ratio / Math.max(hh, 1e-3);
  } else k = (entry.height || H) * (entry.hairAllowance ?? 1.03) / h;
  g.scale.multiplyScalar(k); g.updateMatrixWorld(true);
  // v1.19 (Amber chose option C, 2026-12-11): the Tripo kids were authored with chibi heads that made 11-12-year-olds read
  // as big as adults. Until the refined models land, the head joint (head, hair, face) is scaled down by age: under 14 to
  // 80%, 14-17 to 90%. The body and the fitted height don't change (the fit uses the head joint, which stays put).
  // A model entry can set its own "headScale" (1 = off) once its proportions are fixed at the source.
  if (headB && !entry.static) {
    const hs = entry.headScale ?? (L.age && L.age < 14 ? .8 : L.age && L.age < 18 ? .9 : 1);
    if (hs !== 1) { if (!headB.userData.s0) headB.userData.s0 = headB.scale.clone(); headB.scale.copy(headB.userData.s0).multiplyScalar(hs); g.updateMatrixWorld(true); }
  }
  // v1.24 (Amber): builds that read too bulky next to the rest of the roster get a per-model "girth" (width and depth only)
  // until the model is fixed at the source; keep it close to 1 - it narrows limbs a little when they swing sideways
  if (entry.girth && entry.girth !== 1 && !entry.static) { g.scale.x *= entry.girth; g.scale.z *= entry.girth; g.updateMatrixWorld(true); }
  const box2 = new THREE.Box3().setFromObject(g); g.position.y -= box2.min.y; g.position.x -= (box2.min.x + box2.max.x) / 2; g.position.z -= (box2.min.z + box2.max.z) / 2;
  holder.add(g); model.add(holder);
  holder.updateMatrixWorld(true);
  const B = mapBones(g);
  const missing = Object.entries(B).filter(([k2, v]) => !v).map(([k2]) => k2);
  if (missing.length) console.warn('[CW3D] GLB bones not matched:', missing.join(', '));
  const rest = new Map(); g.traverse(o => { if (o.isBone) rest.set(o, o.quaternion.clone()); });
  const hip0 = new THREE.Vector3(); if (B.hips) { B.hips.getWorldPosition(hip0); holder.worldToLocal(hip0); }
  // the engine's rig stays for animation; its own body hides (a hidden layer: face/blade parts toggle .visible every frame)
  hideRigBody(model);
  const G = { g, holder, B, rest, hip0: hip0.clone(), hipH: hip0.y, rigHip: rig.restHipY || 1, static: !!entry.static, physics: entry.physics || null }; Object.defineProperty(B, 'G', { value: G, enumerable: false, configurable: true });
  if (opts.form) {   // v0.97 transformation model: kept ready, shown only while that form is active
    holder.visible = false;
    (model.userData.glbForms ||= {})[opts.form] = G;
    return g;
  }
  model.userData.glb = model.userData.glbBase = G;
  model.userData.mesh3dOn = true; model.userData.mesh3d = null;
  return g;
}
function underHolder(o) { for (let p = o; p; p = p.parent) if (p.name === 'glbHolder') return true; return false; }
// the engine's procedural body stays for animation but is hidden (layer 5); called again after form visuals add parts
export function hideRigBody(model) {
  const rig = model.userData.rig || {}; const keep = new Set(); [...(rig.weapons || []), ...(rig.sheathed || [])].forEach(w => w.traverse(o => keep.add(o)));   // v1.28 sheathed swords stay visible on the hip / back
  model.traverse(o => { if ((o.isMesh || o.isLine || o.isPoints) && !keep.has(o) && !underHolder(o)) o.layers.set(5); });
}
// v0.97: switch to a transformation model (or back to the base model with null). Returns true if a model exists for it.
export function setGLBForm(model, formId) {
  const base = model.userData.glbBase; if (!base) return false;
  const forms = model.userData.glbForms || {}; const want = (formId && forms[formId]) || base;
  if (model.userData.glb !== want) {
    base.holder.visible = want === base; for (const k in forms) forms[k].holder.visible = forms[k] === want;
    model.userData.glb = want;
  }
  return want !== base;
}
const J = (rig, k) => { rig.all[k].getWorldPosition(new THREE.Vector3()); return rig.all[k]; };
const wp = (o, v) => o.getWorldPosition(v);
// call every frame after the engine has posed the rig
// o.clip: an animation clip is driving the bones this frame - only the weapons follow the hands
export function updateGLB(model, o = {}) {
  const G = model.userData.glb; if (!G) return;
  const rig = model.userData.rig, B = G.B;
  if (o.clip) { G.holder.position.set(0, 0, 0); model.updateMatrixWorld(true); followWeapons(rig, B); return; }
  for (const [b, q] of G.rest) b.quaternion.copy(q);
  if (G.static) {   // props (the stationary straw dummy): no limbs to aim, the whole thing rocks, lifts and topples with the hips
    const s = G.hipH / G.rigHip;
    G.holder.position.set(rig.hips.position.x * s, (rig.hips.position.y - G.rigHip) * s, rig.hips.position.z * s);
    G.holder.quaternion.copy(rig.hips.quaternion);
    model.updateMatrixWorld(true); return;
  }
  // hips: same lift/shift as the rig's hips, scaled to the model's own hip height; same turn as the rig's pelvis
  if (B.hips) {
    const s = G.hipH / G.rigHip;
    B.hips.position.copy(B.hips.position); // keep x/z from rest
    const lift = (rig.hips.position.y - G.rigHip) * s;
    G.holder.position.set(rig.hips.position.x * s, lift, rig.hips.position.z * s);
    _q.copy(rig.hips.quaternion); B.hips.getWorldQuaternion(_q2);
    G.holder.updateMatrixWorld(true);
    // apply the rig hips rotation on top of the model's rest pelvis
    const pq = new THREE.Quaternion(); if (B.hips.parent) B.hips.parent.getWorldQuaternion(pq);
    const mq = new THREE.Quaternion(); model.getWorldQuaternion(mq);
    const want = mq.clone().multiply(rig.hips.quaternion).multiply(mq.clone().invert()).multiply(_q2);
    B.hips.quaternion.copy(pq.invert().multiply(want));
  }
  model.updateMatrixWorld(true);
  const seg = (a, b, v) => { wp(rig.all[b], v); wp(rig.all[a], _b); return v.sub(_b); };
  const d = new THREE.Vector3();
  // spine chain, then head
  if (B.spine && B.chest) aim(B.spine, B.chest, seg('spine', 'chest', d));
  if (B.chest && B.neck) aim(B.chest, B.neck, seg('chest', 'neck', d));
  if (B.neck && B.head) aim(B.neck, B.head, seg('neck', 'head', d));
  if (B.head) { // head turns like the rig's head (relative to its neck)
    const hq = new THREE.Quaternion(); rig.head.getWorldQuaternion(hq); const nq = new THREE.Quaternion(); rig.neck.getWorldQuaternion(nq);
    const rel = nq.invert().multiply(hq); B.head.quaternion.multiply(rel); B.head.updateMatrixWorld(true);
  }
  for (const s of ['L', 'R']) {
    aim(B['ua' + s], B['fa' + s], seg('ua' + s, 'fa' + s, d));
    aim(B['fa' + s], B['hand' + s], seg('fa' + s, 'hand' + s, d));
    aim(B['th' + s], B['sh' + s], seg('th' + s, 'sh' + s, d));
    aim(B['sh' + s], B['ft' + s], seg('sh' + s, 'ft' + s, d));
  }
  followWeapons(rig, B);
}
// weapons follow the model's hands (the rig's hands sit where the rig's shorter/longer arms end)
// v1.16 (Shun: Nico's blades looked like rigid extensions of his arms): hand-held weapons used to take only the GLB
// hand's POSITION; their angle came from the hidden procedural hand, which doesn't play the clips. Now a weapon in a
// GLB hand also takes that hand's orientation: the blade leaves the fist along the grip axis (in the hand bone's own
// frame, so it turns with every wrist movement of the clip). Grip: blade along the hand's thumb side, perpendicular to
// the fingers, tilted toward the knuckles - a forward sword grip. GRIP can be overridden per character for testing.
const _wq = new THREE.Quaternion(), _wq2 = new THREE.Quaternion(), _gv = new THREE.Vector3(), _down = new THREE.Vector3(0, -1, 0);
export const GRIP = { axis: { L: [0, .35, 1], R: [0, .35, 1] }, mode: 'legacy' };   // hand-local blade direction; mode 'grip' | 'legacy'
// piloted on Nico first (Shun: finish a small set before rolling across the roster); others keep 'legacy' for now
// v1.40 captured sword cuts: the blade used to copy its angle from the hidden procedural hand, so it stood upright through
// every cut. rig.cut (set by animlib.js swordCut) lays it into the swing: it trails the arm on the wind-up, lines up with it
// on contact and sweeps past after. w fades it in and out of the normal hold.
const _cf = new THREE.Vector3(), _cd = new THREE.Vector3(), _ct = new THREE.Vector3(), _cq = new THREE.Quaternion(), _cp = new THREE.Quaternion(), _cy = new THREE.Vector3(0, 1, 0);
function layBlade(w, cut, s, B) {
  const tip = w.userData.tip; if (!tip || !B['fa' + s]) return;
  if (s === 'L' && cut.off && cut.over) return;   // twin blades: the off hand keeps its own hold on a one-handed stab or rise
  if (cut.real) { _cd.copy(cut.real[s]); if (_cd.lengthSq() < 1e-6) return; }
  else if (cut.over) _cd.copy(cut.fwd).multiplyScalar(Math.sin(cut.a)).addScaledVector(_cy, Math.cos(cut.a));
  else {
    B['hand' + s].getWorldPosition(_cd).sub(B['fa' + s].getWorldPosition(_cf)); _cd.y = 0;
    if (_cd.lengthSq() < 1e-6) return; _cd.normalize().lerp(cut.fwd, cut.face).normalize();
    _cd.applyAxisAngle(_cy, cut.a * (s === 'L' && B.handR ? .8 : 1) - (cut.off || 0) * (cut.sg || 0));   // off: a short-armed twin-blade hold never lines up with the forearm (that reads as claws)
    _cd.y = cut.tilt; _cd.normalize();
  }
  if (w.userData.hilt && cut.off) wristAngle(_cd, B['fa' + s], B['hand' + s], true);
  w.updateWorldMatrix(true, false); w.getWorldQuaternion(_cq);
  _ct.copy(tip).normalize().applyQuaternion(_cq); _cp.setFromUnitVectors(_ct, _cd); _cp.multiply(_cq);
  w.parent.getWorldQuaternion(_cq).invert(); w.quaternion.slerp(_cq.multiply(_cp), cut.w);
}
// v1.41 twin blades between cuts: held out from the body in one steady direction per hand (rig.carry, set by animlib.js), so a
// swaying stance or a kick never sweeps a blade through his own legs
const _fd = new THREE.Vector3(), _fe = new THREE.Vector3();
// v1.46 a sword is held across the fist: never closer than about 60 degrees to the line of the forearm (in line it reads as an arm blade)
function wristAngle(dir, fa, hand, backOnly) {
  fa.getWorldPosition(_fe); hand.getWorldPosition(_fd).sub(_fe); if (_fd.lengthSq() < 1e-8) return dir; _fd.normalize();
  const c = _fd.dot(dir), M = .46; if ((c <= M || backOnly) && c >= -.3) return dir;
  if (c < -.3) { _fe.copy(dir).addScaledVector(_fd, -c); if (_fe.lengthSq() < 1e-4) return dir; _fe.normalize(); return dir.copy(_fd).multiplyScalar(-.3).addScaledVector(_fe, .954); }   // nor folded back along the arm: that looks like it grows out of the wrist
  _fe.copy(dir).addScaledVector(_fd, -c).multiplyScalar(.45); _fe.y = Math.abs(_fe.y) + 1.1; _fe.addScaledVector(_fd, -_fe.dot(_fd)); if (_fe.lengthSq() < 1e-6) return dir; _fe.normalize();
  return dir.copy(_fd).multiplyScalar(M).addScaledVector(_fe, Math.sqrt(1 - M * M));
}
function carryBlade(w, dir, k) {
  const tip = w.userData.tip; if (!tip || !dir || k <= .001) return;
  w.updateWorldMatrix(true, false); w.getWorldQuaternion(_cq);
  _ct.copy(tip).normalize().applyQuaternion(_cq); _cp.setFromUnitVectors(_ct, dir); _cp.multiply(_cq);
  w.parent.getWorldQuaternion(_cq).invert(); w.quaternion.slerp(_cq.multiply(_cp), k);
}
// v1.46 (Amber: "Nico's swords are still coming out of his wrists"): weapons used to sit on the wrist joint. The hilt now sits inside the
// fist: between the knuckles and the curled fingers, or a hand's half-length past the wrist on a body without finger joints
const _cn = new THREE.Vector3(), _pk = new THREE.Vector3(), _pm = new THREE.Vector3();
// v1.55 (Amber: "characters should hold weapons naturally"): the handle used to hang at the fingertips of an open hand. A hand that holds
// something closes round it, whatever the captured fingers were doing, and the handle runs through the middle of the closed hand.
const FN = ['Index', 'Middle', 'Ring', 'Pinky'], _h1 = new THREE.Vector3(), _h2 = new THREE.Vector3(), _h3 = new THREE.Vector3(), _hx = new THREE.Vector3(), _hq = new THREE.Quaternion(), _hq2 = new THREE.Quaternion();
export const HOLD = { curl: [1.12, 1.35, .75], thumb: [.35, .55, .5], across: .55 };
function handBones(h) {
  let H = h.userData.cwHold; if (H) return H; H = h.userData.cwHold = { f: {} };
  h.traverse(o => { const m = /(Thumb|Index|Middle|Ring|Pinky)_?0?([1-4])$/i.exec(o.name || ''); if (m) (H.f[m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()] ||= [])[m[2] - 1] = o; });
  H.ok = !!(H.f.Index && H.f.Middle && H.f.Pinky && H.f.Index[0] && H.f.Index[2] && H.f.Pinky[0] && H.f.Pinky[2]); return H;
}
export function closeHand(B, s) {
  const h = B['hand' + s], G = B.G, H = h && handBones(h); if (!H || !H.ok || !G) return false;
  for (const k in H.f) for (const b of H.f[k]) if (b && G.rest.has(b)) b.quaternion.copy(G.rest.get(b));
  h.updateWorldMatrix(true, true); const W = (o, v) => v.setFromMatrixPosition(o.matrixWorld), turn = (b, ax, a) => { _hq.setFromAxisAngle(ax, a); b.getWorldQuaternion(_hq2).premultiply(_hq); b.quaternion.copy(b.parent.getWorldQuaternion(_hq).invert().multiply(_hq2)); b.updateWorldMatrix(false, true); };
  // the knuckle line is the hinge; which way the palm looks follows from which hand it is
  const pinkToIndex = W(H.f.Index[0], _h1).sub(W(H.f.Pinky[0], _h2)).normalize(), hinge = _hx.copy(pinkToIndex).multiplyScalar(s === 'R' ? 1 : -1).clone(), dir = W(H.f.Middle[0], _h3).sub(W(h, _h2)).normalize().clone(), palm = hinge.clone().cross(dir).normalize();
  for (const k of FN) if (H.f[k]) for (let i = 0; i < 3; i++) if (H.f[k][i]) turn(H.f[k][i], hinge, HOLD.curl[i]);
  if (H.f.Thumb && H.f.Thumb[0] && H.f.Thumb[1]) { const T = H.f.Thumb, tip = T[3] || T[2]; for (let i = 0; i < 3; i++) if (T[i] && T[i + 1]) { W(T[i], _h1); W(T[i + 1], _h2).sub(_h1).normalize(); const to = palm.clone().multiplyScalar(.75).addScaledVector(dir, i ? .1 : .55).addScaledVector(hinge, (s === 'R' ? -1 : 1) * (i ? .75 : .05)).normalize(); _h3.crossVectors(_h2, to); if (_h3.lengthSq() > 1e-6) turn(T[i], _h3.normalize(), _h2.angleTo(to) * HOLD.thumb[i]); } }
  return true;
}
export function gripPoint(B, s, out) {
  { const h = B['hand' + s], H = h && h.userData.cwHold; if (H && H.ok && H.on) { out.set(0, 0, 0); let n = 0; for (const k of ['Index', 'Middle', 'Pinky']) for (let i = 0; i < 3; i++) if (H.f[k][i]) { out.add(H.f[k][i].getWorldPosition(_pk)); n++; } if (H.f.Index[3] && H.f.Pinky[3]) for (const k of ['Index', 'Pinky']) { out.add(H.f[k][3].getWorldPosition(_pk)); n++; } return out.multiplyScalar(1 / n); } }
  const h = B['hand' + s]; h.getWorldPosition(out); let F = h.userData.cwF;
  if (!F) { F = h.userData.cwF = {}; h.traverse(o => { const m = /(Index|Middle|Pinky)_?0?([123])$/i.exec(o.name || ''); if (m) F[m[1].toLowerCase() + m[2]] = o; }); }
  const ix = F.index1, pk = F.pinky1 || F.middle1, m3 = F.middle3 || F.middle2;
  if (ix && pk) { ix.getWorldPosition(_pk).add(pk.getWorldPosition(_pm)).multiplyScalar(.5); if (m3) _pk.lerp(m3.getWorldPosition(_pm), .45); out.lerp(_pk, .88); }
  else if (B['fa' + s]) { B['fa' + s].getWorldPosition(_pk); const L = _pk.distanceTo(out); out.addScaledVector(_pm.copy(out).sub(_pk).normalize(), L * .3); }
  return out;
}
// v1.46.1 (Amber: "Nico's swords are still protruding from his wrist"): turn the hand about the forearm until the line of the knuckles
// runs along the hilt, so the fingers really wrap round it
const _ka = new THREE.Vector3(), _kb = new THREE.Vector3(), _kd = new THREE.Vector3(), _kq = new THREE.Quaternion(), _kp = new THREE.Quaternion();
function rollFist(B, s, w) {
  const h = B['hand' + s], fa = B['fa' + s], F = h.userData.cwF || (h.userData.cwHold && h.userData.cwHold.ok ? { index1: h.userData.cwHold.f.Index[0], pinky1: h.userData.cwHold.f.Pinky[0] } : null); if (!fa || !F || !F.index1 || !F.pinky1) return;
  h.getWorldPosition(_ka).sub(fa.getWorldPosition(_kb)).normalize();
  w.updateWorldMatrix(true, false); _kd.copy(w.userData.tip).normalize().applyQuaternion(w.getWorldQuaternion(_kq)); _kd.addScaledVector(_ka, -_kd.dot(_ka));
  F.index1.getWorldPosition(_kb).sub(F.pinky1.getWorldPosition(_cf)); _kb.addScaledVector(_ka, -_kb.dot(_ka));
  if (_kd.lengthSq() < .02 || _kb.lengthSq() < 1e-8) return; _kd.normalize(); _kb.normalize();
  const a = Math.atan2(_cf.crossVectors(_kb, _kd).dot(_ka), _kb.dot(_kd)), k = Math.max(0, Math.min(1, (2.7 - Math.abs(a)) / .7)), r = Math.max(-1.5, Math.min(1.5, a)) * k; if (Math.abs(r) < .01) return;
  h.getWorldQuaternion(_kq).premultiply(_kp.setFromAxisAngle(_ka, r)); h.parent.getWorldQuaternion(_kp).invert(); h.quaternion.copy(_kp.multiply(_kq)); h.updateMatrixWorld(true);
}
export function followWeapons(rig, B) {
  for (const s of ['L', 'R']) {
    const hb = B['hand' + s], rh = rig['hand' + s]; if (!hb || !rh) continue;
    const holds = rh.children.some(w => w.visible && w.userData.tip && rig.weapons && rig.weapons.includes(w)); { const on = holds && closeHand(B, s); if (hb.userData.cwHold) hb.userData.cwHold.on = on; }
    gripPoint(B, s, _c); rh.updateWorldMatrix(true, false);   // v1.40 parents too: on a fast swing the sword was a frame out of step with the hand
    const local = rh.worldToLocal(_c.clone());
    for (const w of rh.children) if (rig.weapons && rig.weapons.includes(w)) {
      if (!w.userData.basePos) { w.userData.basePos = w.position.clone(); w.userData.baseQ = w.quaternion.clone(); }
      const mode = (rig.grip && rig.grip.mode) || GRIP.mode;
      if (mode === 'legacy') { const inFist = holds && hb.userData.cwHold && hb.userData.cwHold.on; w.position.copy(local); if (!inFist) w.position.add(w.userData.basePos); w.quaternion.copy(w.userData.baseQ); if (w === rig.gun) { if (rig.gunAim) carryBlade(w, rig.gunDir, 1); if (inFist) { w.position.copy(rh.worldToLocal(gripPoint(B, s, _c))); w.position.add(_cf.set(0, -.03, 0).applyQuaternion(w.quaternion)); } continue; } else if (rig.cut) layBlade(w, rig.cut, s, B);
        if (inFist) { rollFist(B, s, w); rh.worldToLocal(gripPoint(B, s, _c)); w.position.copy(_c); if (w.userData.hilt) w.position.addScaledVector(_cf.copy(w.userData.tip).normalize().applyQuaternion(w.quaternion), w.userData.hilt); else w.position.addScaledVector(_cf.copy(w.userData.tip).normalize().applyQuaternion(w.quaternion), .035); }
        continue; }
      // world target: the GLB hand's rotation, then the grip axis; expressed in the procedural hand's frame
      // grip axis: given, or measured from this rig's own knuckles - from the little-finger knuckle to the index knuckle
      // (a fist around a hilt points the blade that way), leaning a little toward the fingers
      let ax = rig.grip && rig.grip.axis && rig.grip.axis[s];
      if (!ax) { const ix = B[s + 'Index1'], pk = B[s + 'Pinky1'];
        if (ix && pk) { const k = (rig.gripAx || (rig.gripAx = {})); if (!k[s]) { const a = ix.position.clone().sub(pk.position).normalize(), f = ix.position.clone().add(pk.position).normalize(); k[s] = a.addScaledVector(f, .25).normalize().toArray(); } ax = k[s]; }
        else ax = GRIP.axis[s]; }
      hb.getWorldQuaternion(_wq); _gv.set(ax[0], ax[1], ax[2]).normalize();
      _wq2.setFromUnitVectors(_down, _gv); _wq.multiply(_wq2);
      rh.getWorldQuaternion(_wq2).invert(); w.quaternion.copy(_wq2.multiply(_wq));
      w.position.copy(local); if (rig.carry) carryBlade(w, B['fa' + s] ? wristAngle(_cn.copy(rig.carry[s]), B['fa' + s], hb) : rig.carry[s], rig.carry.w); if (rig.cut) layBlade(w, rig.cut, s, B);
      if (w.userData.hilt && rig.carry) { rollFist(B, s, w); w.position.copy(rh.worldToLocal(gripPoint(B, s, _c))); }
      // the origin of a sword model is its guard: slide it along the blade until the middle of the hilt is in the fist
      if (w.userData.hilt) w.position.addScaledVector(_cf.copy(w.userData.tip).normalize().applyQuaternion(w.quaternion), w.userData.hilt);
    }
  }
}
const _sp = new THREE.Vector3(), _sq = new THREE.Quaternion(), _ss = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _sm = new THREE.Matrix4(), _sm2 = new THREE.Matrix4();
