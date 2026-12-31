// =====================================================================================================================
// Modular 3D stage props (v1.01): authored GLB trees, rocks, pillars, walls, buildings, crates, lanterns...
//
// assets/props/index.json
//   "props":  { "<propId>": { "glb": "assets/props/x.glb",      // the intact model (Tripo / Blender / any GLB)
//                             "broken": "assets/props/x_broken.glb",   // optional authored broken state (stump, rubble)
//                             "kind": "tree|rock|pillar|wall|building|crate|lantern|fence|statue|other",
//                             "material": "wood|stone|metal|glass|earth|ice",   // debris colour, sound, spark type
//                             "height": 4.2,                     // metres, top of the model (the model is scaled to it)
//                             "hp": 2,                           // hits to break (a fighter knocked into it = 1 + power)
//                             "break": "topple|shatter|crumble", // optional; default from kind
//                             "pieces": 12 } },                  // optional fracture pieces (quality caps it)
//   "stages": { "<stageId>": [ { "prop": "<propId>", "x": 11, "z": -3, "ry": 1.2, "s": 1 } ] }
//
// Everything here is visual: the deterministic sim (positions, damage, the ring of radius ARENA_R) never sees props, so
// online play stays in sync and a prop can never block a combo. Props sit outside the ring; they break when a fighter is
// knocked into the ring edge facing them, from shockwaves and craters, and from approved calamity moves.
//
// Collision proxies: each prop gets a cylinder (trees, pillars, lanterns, rocks) or box (walls, buildings, crates) fitted
// to its bounds. Proxies decide what a knockback or shockwave reaches, keep placements from overlapping the ring, and stop
// debris passing through props that are still standing.
//
// Damage states: intact -> damaged (chips + darker, cracked surface) -> broken. Breaking:
//   topple   trees, pillars, lanterns, statues: falls from the base away from the hit, then cracks on landing
//   shatter  rocks, crates, glass, ice: the mesh is split into chunks that fly off and settle
//   crumble  walls and buildings: chunks drop from the top down in a short cascade, leaving the base standing
// Chunks are cut from the prop's own triangles (seeded clusters), precomputed when the stage is idle, so a break never
// hitches. A prop with an authored "broken" model swaps to it underneath the debris.
// =====================================================================================================================
import { perfTier } from './perf.js';   // v1.30.3 light props everywhere on Low and Lowest
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ARENA_R } from './sim.js';

const DEFAULT_BREAK = { tree: 'topple', pillar: 'topple', lantern: 'topple', statue: 'topple', fence: 'topple', rock: 'shatter', crate: 'shatter', wall: 'crumble', building: 'crumble' };
const MAT = {
  wood: { debris: '#5a3f2a', dust: .9 }, stone: { debris: '#6a625a', dust: 1.4 }, metal: { debris: '#5c6066', dust: .5, sparks: '#ffcf7a' },
  glass: { debris: '#a8c8d8', dust: .3 }, earth: { debris: '#4a3a2c', dust: 1.6 }, ice: { debris: '#bfe6ff', dust: .5 }
};
const BOX_KINDS = /wall|building|crate|fence/;

let indexP = null; const gltfCache = new Map(); const loader = new GLTFLoader();
export function propIndex() {
  const dev = typeof location !== 'undefined' && new URLSearchParams(location.search).get('props');   // QA: ?props=<index url>
  if (!indexP) indexP = fetch(dev ? new URL(dev, location.href) : new URL('../assets/props/index.json', import.meta.url)).then(r => r.ok ? r.json() : null).catch(() => null).then(j => j || { props: {}, stages: {} });
  return indexP;
}
function loadProp(path) {
  if (!gltfCache.has(path)) gltfCache.set(path, loader.loadAsync(new URL('../' + path, import.meta.url).href).catch(e => { console.error('[CW3D props] failed', path, e); gltfCache.delete(path); return null; }));
  return gltfCache.get(path);
}
// load every prop a stage places (called while the versus screen counts down, like fighter models)
export async function preloadStageProps(stageId) {
  const I = await propIndex(); const list = (I.stages || {})[stageId] || [];
  const paths = new Set(); for (const p of list) { const d = I.props[p.prop]; if (d) { if (!(d.lo && perfTier() >= 3)) paths.add(d.glb); if (d.broken) paths.add(d.broken); } }
  for (const rp of Object.values(((I.stageRules || {})[stageId] || {}).replace || {})) { const d = I.props[rp]; if (d) paths.add(d.lo || d.glb); }   // v1.28 in-place replacements (light versions)
  for (const p of list) { const d = I.props[p.prop]; if (d && d.lo && (perfTier() >= 3 || Math.hypot(p.x, p.z) > 12)) paths.add(d.lo); }
  return Promise.all([...paths].map(loadProp));
}

// ------------------------------------------------------------------------------------------------- fracture (chunks)
// Split a prop's meshes (in prop space) into `n` chunks by nearest seed point. Returns [{geo, mat, centre, radius, minY}].
export function fracture(root, n, rng = Math.random) {
  // typed arrays throughout: dense Tripo props (20k-100k triangles) cut in a few tens of ms, during the countdown
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const parts = [];   // one per mesh: transformed positions / normals / uvs (non-indexed), triangle centres
  let total = 0; const v = new THREE.Vector3();
  root.traverse(o => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, M = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), nm = new THREE.Matrix3().getNormalMatrix(M);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, cnt = P.count - P.count % 3;
    const pos = new Float32Array(cnt * 3), nor = N ? new Float32Array(cnt * 3) : null, uv = U ? new Float32Array(cnt * 2) : null, ctr = new Float32Array(cnt);
    for (let k = 0; k < cnt; k++) {
      v.fromBufferAttribute(P, k).applyMatrix4(M); pos[k * 3] = v.x; pos[k * 3 + 1] = v.y; pos[k * 3 + 2] = v.z;
      if (nor) { v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); nor[k * 3] = v.x; nor[k * 3 + 1] = v.y; nor[k * 3 + 2] = v.z; }
      if (uv) { uv[k * 2] = U.getX(k); uv[k * 2 + 1] = U.getY(k); }
    }
    for (let t = 0; t < cnt / 3; t++) for (let a = 0; a < 3; a++) ctr[t * 3 + a] = (pos[t * 9 + a] + pos[t * 9 + 3 + a] + pos[t * 9 + 6 + a]) / 3;
    parts.push({ mat: Array.isArray(o.material) ? o.material[0] : o.material, pos, nor, uv, ctr, tris: cnt / 3 }); total += cnt / 3;
  });
  if (!total) return [];
  // seeds spread out over the surface: farthest of a few random candidates each time
  const pick = () => { let r = Math.floor(rng() * total); for (const q of parts) { if (r < q.tris) return [q.ctr[r * 3], q.ctr[r * 3 + 1], q.ctr[r * 3 + 2]]; r -= q.tris; } return [0, 0, 0]; };
  const S = [pick()];
  while (S.length < n) { let best = null, bd = -1; for (let k = 0; k < 8; k++) { const c = pick(); let d = 1e18; for (const s of S) d = Math.min(d, (s[0] - c[0]) ** 2 + (s[1] - c[1]) ** 2 + (s[2] - c[2]) ** 2); if (d > bd) { bd = d; best = c; } } S.push(best); }
  const out = [];
  for (const q of parts) {
    const own = new Int16Array(q.tris), count = new Int32Array(S.length);
    for (let t = 0; t < q.tris; t++) { const x = q.ctr[t * 3], y = q.ctr[t * 3 + 1], z = q.ctr[t * 3 + 2]; let bi = 0, bd = 1e18; for (let i = 0; i < S.length; i++) { const d = (S[i][0] - x) ** 2 + (S[i][1] - y) ** 2 + (S[i][2] - z) ** 2; if (d < bd) { bd = d; bi = i; } } own[t] = bi; count[bi]++; }
    for (let c = 0; c < S.length; c++) {
      if (count[c] < 2) continue;
      const m = count[c], pos = new Float32Array(m * 9), nor = q.nor ? new Float32Array(m * 9) : null, uv = q.uv ? new Float32Array(m * 6) : null;
      let w = 0, minY = 1e9; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (let t = 0; t < q.tris; t++) { if (own[t] !== c) continue;
        pos.set(q.pos.subarray(t * 9, t * 9 + 9), w * 9); if (nor) nor.set(q.nor.subarray(t * 9, t * 9 + 9), w * 9); if (uv) uv.set(q.uv.subarray(t * 6, t * 6 + 6), w * 6); w++; }
      for (let k = 0; k < pos.length; k += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], pos[k + a]); hi[a] = Math.max(hi[a], pos[k + a]); }
      const centre = new THREE.Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2); minY = lo[1];
      for (let k = 0; k < pos.length; k += 3) { pos[k] -= centre.x; pos[k + 1] -= centre.y; pos[k + 2] -= centre.z; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      if (nor) geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); else geo.computeVertexNormals();
      if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.computeBoundingSphere();
      // a chunk's open side would show the inside of the shell: both faces render so chunks read as solid
      const m2 = q.ds || (q.ds = Object.assign(q.mat.clone(), { side: THREE.DoubleSide }));   // shared per source material
      out.push({ geo, mat: m2, centre, radius: geo.boundingSphere.radius, minY });
    }
  }
  return out;
}

// --------------------------------------------------------------------------------------------------------- PropSet
// Places a stage's authored props and registers them with the arena's Destruction (engine3d/destruction.js).
export class PropSet {
  constructor(scene, destruction, quality = 'high') {
    this.scene = scene; this.D = destruction; this.q = quality; this.items = []; this.group = new THREE.Group(); this.group.name = 'stageProps';
    this.maxPieces = quality === 'low' ? 6 : quality === 'medium' ? 10 : 16; scene.add(this.group);
  }
  async build(stageId, heightAt = () => 0, stage = null) {
    const I = await propIndex(); const list = [...((I.stages || {})[stageId] || [])];
    // v1.28 (Amber: "they shouldn't just be sporadically thrown in places ... whatever props you're using should match the
    // setting and stage"): no global swapping. Each stage's rule in the index decides, per kind of generic piece, to keep
    // all of them, hide all of them (the stage's own placed props take over) or replace every one of them in place with an
    // authored prop - never a nearest-few mix of detailed and generic. Replacements are fitted to the stand-in's footprint.
    const R = (I.stageRules || {})[stageId] || {};
    if (stage && stage.autoProps) for (const g of stage.autoProps) {
      if ((R.hide || []).includes(g.type)) { if (g.obj) g.obj.visible = false; continue; }
      const rp = (R.replace || {})[g.type]; if (!rp || !I.props[rp]) continue;
      // v1.28.17 walls / blocks / planks fit their stand-in's width too, so a replaced wall keeps the same gap in the scenery
      const fitW = g.type === 'pillar' ? 2.2 * (g.r || .6) : g.type === 'rock' ? 1.9 * g.s : g.type === 'wall' ? (g.w || 2.5) : g.type === 'block' ? 1.9 : g.type === 'plank' ? 2.2 : g.type === 'slab' ? 2 : 0;
      const h = g.type === 'rock' ? g.s * 1.7 : g.type === 'plank' ? .6 : g.h;
      list.push({ prop: rp, x: g.x, z: g.z, ry: g.ry || 0, h, fitW, hide: g.obj, fade: true });
    }
    // v1.28 perf: the light version for generic replacements and anything away from the ring; full detail only up close
    const pick = pl => { const d = I.props[pl.prop]; if (!d) return null; return d.lo && (perfTier() >= 3 || pl.fade || Math.hypot(pl.x, pl.z) > 12) ? d.lo : d.glb; };
    await Promise.all([...new Set(list.map(pick).filter(Boolean))].map(loadProp));   // every model at once, not one after another
    for (const pl of list) {
      const def = I.props[pl.prop]; if (!def) { console.warn('[CW3D props] unknown prop', pl.prop); continue; }
      const dist = Math.hypot(pl.x, pl.z), g = await loadProp(pick(pl)); if (!g) continue;
      const root = new THREE.Group(), model = g.scene.clone(true);
      // scale to the listed height, stand it on the ground, centre it on its footprint
      const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
      let k = (pl.h || def.height || size.y || 1) / Math.max(1e-3, size.y) * (pl.s || 1), ky = k;
      if (pl.fitW) {   // footprint first, then the height follows within a natural-looking stretch
        k = pl.fitW / Math.max(1e-3, Math.max(size.x, size.z));
        ky = k * Math.min(1.6, Math.max(.65, (pl.h || size.y * k) / Math.max(1e-3, size.y * k)));
      }
      model.scale.set(k, ky, k); model.position.set(-(box.min.x + size.x / 2) * k, -box.min.y * ky, -(box.min.z + size.z / 2) * k);
      model.traverse(o => { if (o.isMesh) { o.castShadow = dist < 13; o.receiveShadow = true; o.material = o.material.clone(); } });   // v1.28 perf: only props near the ring cast shadows
      root.add(model); root.position.set(pl.x, heightAt(pl.x, pl.z), pl.z); root.rotation.y = pl.ry || 0; this.group.add(root);
      // v1.28 (Amber: "put leaves on the trees"): a tree prop with a crown gets clusters of the leaf-branch prop round the top
      // of its branches. They are part of the tree, so they fall with it when it breaks.
      if (def.crown && I.props[def.crown.prop]) {
        const cd = I.props[def.crown.prop], cg = await loadProp(cd.lo && (perfTier() >= 3 || pl.fade || dist > 12) ? cd.lo : cd.glb);
        if (cg) {
          const cb = new THREE.Box3().setFromObject(cg.scene || cg), cs = cb.getSize(new THREE.Vector3()), H = size.y * ky, W = Math.max(size.x, size.z) * k;
          // each leaf cluster is ~13k triangles (separate leaves don't simplify), so crowns stay to a few big clusters, fewer far away
          const n = Math.max(2, (def.crown.n || 4) - (pl.fade || dist > 12 ? 1 : 0)), kk = (def.crown.size || 2.4) / Math.max(1e-3, cs.y);
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + i * .7, r = def.crown.rad ? def.crown.rad * (.35 + ((i * 37) % 10) / 15) : W * (.16 + ((i * 37) % 10) / 40), h = H * ((def.crown.low ?? .72) + ((i * 53) % 10) / 45);
            const leaf = (cg.scene || cg).clone(true); leaf.traverse(o => { if (o.isMesh) { o.castShadow = dist < 13; o.receiveShadow = true; o.material = o.material.clone(); } });
            const s2 = kk * (.85 + ((i * 29) % 10) / 25);
            leaf.scale.setScalar(s2); leaf.position.set(Math.cos(a) * r - (cb.min.x + cs.x / 2) * s2, h - (cb.min.y + cs.y * .35) * s2, Math.sin(a) * r - (cb.min.z + cs.z / 2) * s2);
            leaf.rotation.set((i % 3 - 1) * .35, a + Math.PI / 2, (i % 2 ? .25 : -.25));
            model.add(leaf.parent ? leaf : leaf);
            // the model is scaled (k, ky): undo it so the crown keeps the leaf prop's own proportions
            leaf.scale.set(s2 / k, s2 / ky, s2 / k); leaf.position.set(leaf.position.x / k, leaf.position.y / ky, leaf.position.z / k);
            leaf.position.x -= model.position.x / k; leaf.position.y -= model.position.y / ky; leaf.position.z -= model.position.z / k;
          }
        }
      }
      if (pl.hide) pl.hide.visible = false;   // the generic stand-in it replaces
      if (pl.fade && stage && stage.occluders) { model.traverse(o => { if (o.isMesh) o.material.transparent = true; }); stage.occluders.push({ obj: root, rad: Math.max(.8, (pl.fitW || 0) * .6, (pl.h || 1) * .3), fade: 1 }); }
      root.updateMatrixWorld(true);
      const wb = new THREE.Box3().setFromObject(model), ws = wb.getSize(new THREE.Vector3());
      const kind = def.kind || 'other', box3 = BOX_KINDS.test(kind);
      const collider = box3 ? { type: 'box', hx: size.x * k / 2, hz: size.z * k / 2, h: ws.y, ry: pl.ry || 0 } : { type: 'cylinder', r: Math.max(ws.x, ws.z) / 2 * .8, h: ws.y };
      const radius = box3 ? Math.hypot(collider.hx, collider.hz) : collider.r;
      const d = Math.hypot(pl.x, pl.z); if (d - radius < ARENA_R + .4) console.warn(`[CW3D props] ${pl.prop} at (${pl.x}, ${pl.z}) overlaps the fighting ring (radius ${ARENA_R}); move it out`);
      const it = { kind: 'glb', propKind: kind, def, root, model, collider, pos: root.position.clone(), radius, hp: def.hp || (box3 ? 3 : kind === 'rock' ? 2 : 2), dmg: 0, broken: false,
        brk: def.break || DEFAULT_BREAK[kind] || 'shatter', mat: MAT[def.material] || MAT.stone, chunks: null, set: this };
      this.items.push(it); if (this.D && this.D.props) this.D.props.push(it);
    }
    // cut the chunks while the stage is idle (the countdown), not at the moment of impact
    const idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 1500 }) : f => setTimeout(f, 30);
    this.items.forEach(it => idle(() => { if (it.chunks) return; const t0 = performance.now(); it.chunks = fracture(it.model, Math.min(this.maxPieces, it.def.pieces || (it.brk === 'crumble' ? 14 : 9))); it.cutMs = performance.now() - t0; }));
    return this.items.length;
  }
  // does point (x, z) with radius r touch a standing prop's proxy?
  hit(x, z, r = 0) {
    for (const it of this.items) {
      if (it.broken) continue; const c = it.collider, dx = x - it.pos.x, dz = z - it.pos.z;
      if (c.type === 'cylinder') { if (Math.hypot(dx, dz) < c.r + r) return it; }
      else { const cs = Math.cos(-c.ry), sn = Math.sin(-c.ry), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; if (Math.abs(lx) < c.hx + r && Math.abs(lz) < c.hz + r) return it; }
    }
    return null;
  }
  chip(it) {
    // damaged state: darker, dustier surface and a few flakes off the side facing the fight
    it.model.traverse(o => { if (o.isMesh && o.material.color) { o.material.color.multiplyScalar(.82); if ('roughness' in o.material) o.material.roughness = Math.min(1, o.material.roughness + .1); } });
    const D = this.D; if (!D) return; const toward = it.pos.clone().setY(0).normalize().multiplyScalar(-it.radius);
    const mat = new THREE.MeshStandardMaterial({ color: it.mat.debris, roughness: .95, flatShading: true });
    for (let i = 0; i < 6; i++) D.chunk(it.pos.clone().add(toward).setY(it.pos.y + .4 + Math.random() * Math.min(2, it.collider.h * .6)), new THREE.Vector3((Math.random() - .5) * 3 + toward.x, 2 + Math.random() * 2, (Math.random() - .5) * 3 + toward.z), .05 + Math.random() * .07, D.rubbleGeo, mat);
    D.fx && D.fx.dust(it.pos.clone().add(toward).setY(it.pos.y + .3), .6 * it.mat.dust);
  }
  break(it, dir) {
    const D = this.D; it.broken = true;
    const chunks = it.chunks || (it.chunks = fracture(it.model, Math.min(this.maxPieces, it.def.pieces || 9)));
    if (it.def.broken) loadProp(it.def.broken).then(g => { if (!g) return; const b = g.scene.clone(true); b.scale.copy(it.model.scale); b.position.copy(it.model.position); b.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); it.root.add(b); });
    if (it.brk === 'topple') {
      // falls from its base away from the hit; Destruction animates it and raises dust where it lands
      const grp = it.root; const axis = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
      D.falling.push({ grp, axis, a: 0, w: .25, land: false, pos: grp.position.clone(), h: it.collider.h, dir, small: it.collider.h < 2, onLand: () => this.shatterPart(it, chunks.filter(c => c.centre.y > it.collider.h * .55 / it.model.scale.y), dir, .5) });
      D.add(it.collider.h > 3 ? 10 : 5); D.fx && D.fx.dust(it.pos.clone().setY(it.pos.y + .2), it.mat.dust);
      return;
    }
    it.model.visible = false;
    if (it.brk === 'crumble') { this.shatterPart(it, chunks, dir, 1, true); D.add(14); }
    else { this.shatterPart(it, chunks, dir, 1); D.add(6); }
    D.fx && D.fx.dust(it.pos.clone().setY(it.pos.y + .3), 1.4 * it.mat.dust);
  }
  // throw chunks (in prop space) out into the arena; crumble drops them top-first with a short stagger
  shatterPart(it, chunks, dir, power = 1, crumble = false) {
    const D = this.D; if (!D || !chunks.length) return;
    it.root.updateMatrixWorld(true); const M = it.model.matrixWorld, q = it.model.getWorldQuaternion(new THREE.Quaternion()), sc = it.model.getWorldScale(new THREE.Vector3()).x;
    const order = crumble ? [...chunks].sort((a, b) => b.centre.y - a.centre.y) : chunks;
    order.forEach((c, i) => {
      const go = () => {
        const m = new THREE.Mesh(c.geo, c.mat); m.quaternion.copy(q); m.scale.setScalar(sc); m.position.copy(c.centre).applyMatrix4(M);
        m.castShadow = c.radius * sc > .25; m.receiveShadow = true; D.scene.add(m);
        const out = m.position.clone().sub(it.pos).setY(0).normalize();
        const v = new THREE.Vector3(dir.x * 3 * power + out.x * (1.5 + Math.random() * 2), (crumble ? .5 : 2 + Math.random() * 3) * power, dir.z * 3 * power + out.z * (1.5 + Math.random() * 2));
        const w = new THREE.Vector3((Math.random() - .5) * 6, (Math.random() - .5) * 6, (Math.random() - .5) * 6).multiplyScalar(1 / Math.max(.4, c.radius * sc));
        D.debris.push({ m, v, w, size: c.radius * sc * .9, sleep: false, keep: true });
        if (it.mat.sparks && D.fx) for (let s = 0; s < 4; s++) D.fx.add.spawn(m.position.clone(), new THREE.Vector3((Math.random() - .5) * 5, Math.random() * 4, (Math.random() - .5) * 5), new THREE.Color(it.mat.sparks).multiplyScalar(2), .03, .35);
      };
      if (crumble) setTimeout(go, i * 45); else go();
    });
    if (D.onLand) D.onLand(Math.min(.6, .15 + chunks.length * .02));
  }
  dispose() { this.scene.remove(this.group); this.items = []; }
}
