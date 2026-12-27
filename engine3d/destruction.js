// =====================================================================================================
// Environmental destruction (v0.94 foundation).
//
// The arena takes damage and keeps it for the whole match (all rounds); a new match builds a fresh arena.
//   ground     - cracks, craters (dark bowl + a rim of real rubble) and scorch marks painted into a damage layer
//   props      - stage-kit trees, rocks, logs and lanterns have damage states: a fighter knocked into one breaks it
//                (trees fall from the stump, rocks shatter into chunks that stay on the ground, lanterns topple and
//                go dark); big shockwaves break small props nearby
//   states     - INTACT -> LIGHT -> HEAVY from ordinary combat; DEVASTATED only from abilities approved by the creator
//                (CALAMITY_APPROVED below). Each state changes the arena's look, not just a one-off effect.
// Visual only: the sim (positions, damage, the ring) is untouched, so online play and balance stay deterministic.
// Built to grow: collision changes, alternate terrain meshes and secondary areas plug into the same state machine.
// =====================================================================================================
import * as THREE from 'three';
import { PropSet } from './props3d.js';

export const STATES = ['intact', 'light', 'heavy', 'devastated'];
// Abilities allowed to devastate a whole battlefield. Aaron's canon decides who has that scale of power, so this list
// starts EMPTY. Add move ids here once approved, e.g. { overflow2: 'devastated' }.
export const CALAMITY_APPROVED = {};
const LIGHT_AT = 30, HEAVY_AT = 110;
const SIZE = 32;   // metres covered by the ground damage layer (the ring plus its edge)

export class Destruction {
  constructor(scene, fx, quality = 'high') {
    this.scene = scene; this.fx = fx; this.quality = quality; this.points = 0; this.state = 0; this.kit = null; this.stage = null;
    this.debris = []; this.falling = []; this.cap = quality === 'low' ? 50 : quality === 'medium' ? 100 : 160;
    const W = quality === 'low' ? 1024 : 2048;
    this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = W; this.g = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.layer = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshStandardMaterial({ map: this.tex, transparent: true, depthWrite: false, roughness: .95, polygonOffset: true, polygonOffsetFactor: -4 }));
    this.layer.rotation.x = -Math.PI / 2; this.layer.position.y = .03; this.layer.renderOrder = 2; this.layer.receiveShadow = true; scene.add(this.layer);
    // v1.28 (review: "you'd still have those ugly polygonal rocks appearing as debris"): broken-floor shards instead of one
    // round faceted blob - flat, angular slabs of varied proportions, so the rubble reads as cracked stone and tile
    this.shardGeos = [0, 1, 2, 3, 4, 5].map(k => {
      const g = new THREE.BoxGeometry(1, .28 + (k % 3) * .14, .6 + (k % 2) * .35, 1, 1, 1).toNonIndexed(), p = g.attributes.position;
      let sd = 17 + k * 31; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647) - .5;
      const off = new Map();   // the same corner moves the same way on every face it belongs to, so the shard stays closed
      for (let i = 0; i < p.count; i++) { const key = `${Math.sign(p.getX(i))},${Math.sign(p.getY(i))},${Math.sign(p.getZ(i))}`; if (!off.has(key)) off.set(key, [r() * .38, r() * .16, r() * .3]);
        const o = off.get(key); p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]); }
      g.computeVertexNormals(); return g; });
    this.shardN = 0;
    this.rubbleMat = new THREE.MeshStandardMaterial({ color: '#4a4038', roughness: .9, flatShading: true });
    this.dirty = false;
  }
  attach(stage, ready = null) {   // ready: this arena's props, already built (a stage break prepares them in advance)
     // called when the arena (and its kit) is ready
    this.stage = stage; this.kit = stage.kit || null;
    if (stage.colors) this.rubbleMat.color.copy(stage.colors.ground).lerp(new THREE.Color('#3a332c'), .6).multiplyScalar(.75);   // dark, earthy: rubble shouldn't out-shine the fighters
    this.props = [];
    if (this.kit) this.kit.destructibles.forEach(d => this.props.push(Object.assign({ broken: false, dmg: 0 }, d)));
    (stage.lanterns || []).forEach(l => this.props.push({ kind: 'lantern', pos: l.pos, radius: .6, hp: 1, broken: false, dmg: 0, l }));
    // v1.01: authored GLB props placed for this stage (assets/props/index.json) join the same damage system
    if (this.propSet) this.propSet.dispose();
    if (ready) { this.propSet = ready; ready.scene = this.scene; ready.D = this; this.props.push(...ready.items); return; }
    this.propSet = new PropSet(this.scene, this, this.quality);
    this.propSet.build(stage.id, this.kit ? this.kit.heightAt : undefined, stage);
  }
  // ------------------------------------------------------------------ ground marks
  px(x) { return (x / SIZE + .5) * this.canvas.width; }
  pz(z) { return (z / SIZE + .5) * this.canvas.height; }
  crack(x, z, size = 1, ang = Math.random() * 6.28) {
    if (Math.hypot(x, z) > SIZE / 2 - 1) return;
    const g = this.g, k = this.canvas.width / SIZE, cx = this.px(x), cz = this.pz(z);
    const arms = 3 + Math.floor(size * 3);
    for (let a = 0; a < arms; a++) {
      let px = cx, pz = cz, dir = ang + a / arms * 6.28 + (Math.random() - .5) * .6; const len = (.6 + Math.random() * .9) * size * k * 1.2;
      const M = 11, pts = [[px, pz]]; for (let s = 0; s < M; s++) { dir += (Math.random() - .5) * 1.15; px += Math.cos(dir) * len / M * 1.15; pz += Math.sin(dir) * len / M * 1.15; pts.push([px, pz]); }
      // v1.30.1 jagged, widest at the break and running out to nothing (they used to be even tubes with a pale outline)
      const W = Math.min(3.4, 1.4 * size + .9); g.lineCap = 'round'; g.lineJoin = 'round';
      for (let i = 1; i < pts.length; i++) { const u = 1 - (i - 1) / M; for (const [w, c, o] of [[W * u + .6, `rgba(200,180,150,${.1 * u})`, .8], [W * u + .25, 'rgba(12,8,6,.82)', 0]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(pts[i - 1][0] + o, pts[i - 1][1] + o); g.lineTo(pts[i][0] + o, pts[i][1] + o); g.stroke(); } }
      if (Math.random() < .6) { const [bu, bv] = pts[3]; g.lineWidth = Math.min(1.6, .7 + size * .4); g.strokeStyle = 'rgba(12,8,6,.7)'; g.beginPath(); g.moveTo(bu, bv); g.lineTo(bu + Math.cos(dir + 1) * len * .3, bv + Math.sin(dir + 1) * len * .3); g.stroke(); }
    }
    this.dirty = true; this.add(4 * size);
  }
  scorch(x, z, size = 1.4, tint = null) {
    if (Math.hypot(x, z) > SIZE / 2 - 1) return;
    const g = this.g, k = this.canvas.width / SIZE, cx = this.px(x), cz = this.pz(z), R = size * k;
    for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, d = Math.random() * R * .5, r = R * (.35 + Math.random() * .5); const gr = g.createRadialGradient(cx + Math.cos(a) * d, cz + Math.sin(a) * d, 0, cx + Math.cos(a) * d, cz + Math.sin(a) * d, r);
      gr.addColorStop(0, 'rgba(8,6,6,.42)'); gr.addColorStop(1, 'rgba(8,6,6,0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx + Math.cos(a) * d, cz + Math.sin(a) * d, r, 0, 6.28); g.fill(); }
    if (tint) { const gr = g.createRadialGradient(cx, cz, 0, cx, cz, R * .9); const c = new THREE.Color(tint); gr.addColorStop(0, `rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},.14)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cz, R, 0, 6.28); g.fill(); }
    this.dirty = true; this.add(8 * size / 1.4);
  }
  crater(x, z, size = 1.2) {
    if (Math.hypot(x, z) > SIZE / 2 - 1.5) return;
    const g = this.g, k = this.canvas.width / SIZE, cx = this.px(x), cz = this.pz(z), R = size * k;
    let gr = g.createRadialGradient(cx, cz, 0, cx, cz, R); gr.addColorStop(0, 'rgba(10,7,5,.82)'); gr.addColorStop(.55, 'rgba(25,18,12,.6)'); gr.addColorStop(.85, 'rgba(150,130,105,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cz, R, 0, 6.28); g.fill();
    // lit lip on the camera-facing side, shadowed far lip: reads as a bowl from the fight camera
    for (let k = 0; k < 9; k++) { const a0 = .25 + Math.random() * 2.4, rr = R * (.7 + Math.random() * .16); g.strokeStyle = `rgba(190,170,140,${.08 + Math.random() * .1})`; g.lineWidth = R * (.04 + Math.random() * .07); g.beginPath(); g.arc(cx, cz, rr, a0, a0 + .3 + Math.random() * .5); g.stroke(); }   // broken, uneven lip
    this.crack(x, z, size * 1.3);
    // a rim of real rubble (persistent geometry, not just paint)
    const n = Math.round(8 + size * 8);
    for (let i = 0; i < n; i++) { const a = i / n * 6.28 + Math.random() * .3, r = size * (.75 + Math.random() * .35); this.chunk(new THREE.Vector3(x + Math.cos(a) * r, .05, z + Math.sin(a) * r), new THREE.Vector3(Math.cos(a) * 1.6, 1.5 + Math.random() * 1.5, Math.sin(a) * 1.6), .035 + Math.random() * .06 * size, this.rubbleGeo, this.rubbleMat); }
    this.add(14 * size);
  }
  // ------------------------------------------------------------------ props
  // a fighter slammed into the arena edge at (x,z) moving outward: break what is behind them
  knockInto(x, z, power = 1) {
    if (!this.props) return false;
    const out = new THREE.Vector2(x, z).normalize(); let best = null, bd = 1e9;
    for (const p of this.props) { if (p.broken) continue; const dx = p.pos.x - x, dz = p.pos.z - z, d = Math.hypot(dx, dz); if (d > 6.5 + p.radius) continue; if ((dx * out.x + dz * out.y) / (d || 1) < .35) continue; if (d < bd) { bd = d; best = p; } }
    if (!best) return false;
    best.dmg += 1 + power; if (best.dmg >= best.hp) this.breakProp(best, new THREE.Vector3(out.x, 0, out.y)); else this.chipProp(best);
    return true;
  }
  shockwave(x, z, radius, power = 1) {
    if (!this.props) return;
    for (const p of this.props) { if (p.broken || p.kind === 'tree') continue; const d = Math.hypot(p.pos.x - x, p.pos.z - z); if (d < radius + p.radius && p.radius < 1.3) { p.dmg += power; if (p.dmg >= p.hp) this.breakProp(p, new THREE.Vector3(p.pos.x - x, 0, p.pos.z - z).normalize()); } }
  }
  // v1.02: energy and heavy impacts reach any prop (trees and big authored props included), scaled by power
  blastAt(x, y, z, power = 1, radius = 2) {
    if (!this.props) return;
    for (const p of this.props) {
      if (p.broken) continue; const d = Math.hypot(p.pos.x - x, p.pos.z - z); if (d > radius + p.radius) continue;
      const h = p.collider ? p.collider.h : p.kind === 'tree' ? 6 : 3; if (y > (p.pos.y || 0) + h + .5) continue;
      p.dmg += power * (1 - Math.min(.7, Math.max(0, d - p.radius) / Math.max(.5, radius)));
      if (p.dmg >= p.hp) this.breakProp(p, new THREE.Vector3(p.pos.x - x, 0, p.pos.z - z).normalize()); else this.chipProp(p);
    }
  }
  // v1.02: a shot or beam flying through scenery hits it (once per projectile per prop)
  projectileTouch(id, x, y, z, size = .3, power = 1) {
    if (!this.props) return;
    for (const p of this.props) {
      if (p.broken || (p.shotBy && p.shotBy.has(id))) continue;
      const h = p.collider ? p.collider.h : p.kind === 'tree' ? 6 : 3; if (y > (p.pos.y || 0) + h) continue;
      if (Math.hypot(p.pos.x - x, p.pos.z - z) > p.radius + size) continue;
      (p.shotBy || (p.shotBy = new Set())).add(id);
      p.dmg += power >= 1.15 || size >= .34 ? 1.5 * power : .5;   // a full Kani Blast breaks a pillar or a rock; small shots chip
      if (p.dmg >= p.hp) this.breakProp(p, new THREE.Vector3(p.pos.x, 0, p.pos.z).normalize()); else this.chipProp(p);
    }
  }
  // v1.03 material sound for a prop: wood cracks (trees also shed leaves), stone crumbles; volume by impact
  propSound(p, vol) {
    if (!this.onSound) return;
    const m = p.kind === 'glb' ? (p.def && p.def.material) || 'stone' : /tree|log|stump|crate|barrel|fence/.test(p.kind) ? 'wood' : 'stone';
    const leafy = p.kind === 'tree' || (p.kind === 'glb' && p.propKind === 'tree');
    if (m === 'wood') this.onSound('breakWood', vol, .9 + Math.random() * .2); else this.onSound('breakStone', vol, m === 'metal' || m === 'glass' ? 1.5 : m === 'ice' ? 1.3 : .9 + Math.random() * .15);
    if (leafy) this.onSound('breakLeaves', vol * .8, .95 + Math.random() * .15);
  }
  chipProp(p) { this.propSound(p, .35); if (p.kind === 'glb') return p.set.chip(p); this.fx && this.fx.dust(p.pos.clone().setY(.2), .8); for (let i = 0; i < 6; i++) this.chunk(p.pos.clone().setY(.6 + Math.random()), new THREE.Vector3((Math.random() - .5) * 4, 3 + Math.random() * 2, (Math.random() - .5) * 4), .05 + Math.random() * .06, this.rubbleGeo, this.rubbleMat); }
  breakProp(p, dir) {
    this.propSound(p, .85);
    if (p.kind === 'glb') return p.set.break(p, dir);
    p.broken = true; const kit = this.kit;
    if (p.kind === 'tree' && kit) {
      const tr = kit.trees[p.tpl]; if (!tr) return;
      if (p.t.trunkMesh) kit.hideInstance(p.t.trunkMesh, p.t.trunkIdx);
      const [c0, c1] = p.t.cardRange; const M = new THREE.Matrix4(), inv = new THREE.Matrix4();
      const treeM = new THREE.Matrix4().compose(new THREE.Vector3(p.t.x, p.t.y, p.t.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.t.ry, p.t.rz)), new THREE.Vector3(p.t.s, p.t.s, p.t.s)); inv.copy(treeM).invert();
      // the falling tree: its own trunk + its own leaf cards, pivoting on the stump
      const grp = new THREE.Group(); grp.position.set(p.t.x, p.t.y + .9 * p.t.s, p.t.z);
      const inner = new THREE.Group(); inner.position.y = -.9 * p.t.s; grp.add(inner);
      const trunk = new THREE.Mesh(tr.T.geo, (p.t.trunkMesh || tr.trunk).material); trunk.rotation.set(0, p.t.ry, p.t.rz); trunk.scale.setScalar(p.t.s); trunk.castShadow = true; inner.add(trunk);
      const leaves = new THREE.InstancedMesh(tr.leaves.geometry, tr.leaves.material, c1 - c0);
      for (let i = c0; i < c1; i++) { tr.leaves.getMatrixAt(i, M); const local = inv.clone().multiply(M); leaves.setMatrixAt(i - c0, new THREE.Matrix4().compose(new THREE.Vector3(), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.t.ry, p.t.rz)), new THREE.Vector3(p.t.s, p.t.s, p.t.s)).multiply(local)); }
      for (let i = c0; i < c1; i++) kit.hideInstance(tr.leaves, i);
      leaves.frustumCulled = false; inner.add(leaves);
      // stump left behind
      const stump = new THREE.Mesh(new THREE.CylinderGeometry(.3 * p.t.s * (tr.T.r / .35), .4 * p.t.s * (tr.T.r / .35), .9 * p.t.s, 10), (p.t.trunkMesh || tr.trunk).material); stump.position.set(p.t.x, p.t.y + .45 * p.t.s, p.t.z); stump.castShadow = true; this.scene.add(stump); this.debris.push({ m: stump, sleep: true, keep: true });
      const axis = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
      this.scene.add(grp); this.falling.push({ grp, axis, a: 0, w: .2, land: false, pos: grp.position.clone(), h: tr.T.h * p.t.s, dir });
      for (let i = 0; i < 14; i++) this.chunk(grp.position.clone(), new THREE.Vector3(dir.x * 4 + (Math.random() - .5) * 3, 2 + Math.random() * 3, dir.z * 4 + (Math.random() - .5) * 3), .05 + Math.random() * .06, this.rubbleGeo, (p.t.trunkMesh || tr.trunk).material);
      this.add(10);
    } else if ((p.kind === 'rock' || p.kind === 'log') && kit) {
      const mesh = p.kind === 'rock' ? kit.rockMeshes[p.geo] : p.mesh; if (!mesh) return;
      kit.hideInstance(mesh, p.idx);
      const s = Math.min(1.6, p.radius * .55), n = Math.round(7 + p.radius * 4);
      for (let i = 0; i < n; i++) { const v = new THREE.Vector3(dir.x * (3 + Math.random() * 4) + (Math.random() - .5) * 4, 2 + Math.random() * 4, dir.z * (3 + Math.random() * 4) + (Math.random() - .5) * 4);
        this.chunk(p.pos.clone().add(new THREE.Vector3((Math.random() - .5) * s, .3 + Math.random() * s, (Math.random() - .5) * s)), v, s * (.18 + Math.random() * .3), p.kind === 'rock' ? mesh.geometry : this.rubbleGeo, mesh.material); }
      this.fx && this.fx.dust(p.pos.clone().setY(.2), 1.4); this.add(6);
    } else if (p.kind === 'lantern') {
      const l = p.l; if (l.light) l.light.intensity = 0;
      const axis = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
      this.falling.push({ grp: l.group, axis, a: 0, w: .5, land: false, pos: l.group.position.clone(), h: 1.2, dir, small: true });
      l.group.traverse(o => { if (o.isMesh && o.material.emissive) { o.material = o.material.clone(); o.material.emissiveIntensity = .2; } });
      if (this.fx) for (let i = 0; i < 12; i++) this.fx.add.spawn(p.pos.clone().setY(.8), new THREE.Vector3((Math.random() - .5) * 3, 1 + Math.random() * 3, (Math.random() - .5) * 3), new THREE.Color('#ffb04a').multiplyScalar(1.8), .05, .6 + Math.random() * .5, 6, .5);
      this.add(3);
    }
  }
  get rubbleGeo() { return this.shardGeos[(this.shardN++) % this.shardGeos.length]; }
  chunk(pos, vel, size, geo, mat) {
    const m = new THREE.Mesh(geo, mat); m.position.copy(pos); m.scale.setScalar(size); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); m.castShadow = size > .12;
    this.scene.add(m); this.debris.push({ m, v: vel.clone(), w: new THREE.Vector3((Math.random() - .5) * 8, (Math.random() - .5) * 8, (Math.random() - .5) * 8), size, sleep: false });
    let live = this.debris.filter(d => !d.keep); while (live.length > this.cap) { const d = live.shift(); this.scene.remove(d.m); this.debris.splice(this.debris.indexOf(d), 1); }
  }
  // ------------------------------------------------------------------ damage state
  add(p) {
    this.points += p;
    const want = this.points >= HEAVY_AT ? 2 : this.points >= LIGHT_AT ? 1 : 0;
    if (want > this.state && this.state < 3) this.setState(want);
  }
  setState(s) {
    const prev = this.state; this.state = s;
    const floor = this.stage && this.stage.group && this.stage.group.children.find(o => o.isMesh && o.geometry && o.geometry.type === 'CircleGeometry' && o.material && o.material.map);
    if (s >= 2 && prev < 2 && floor) floor.material.color.multiplyScalar(.9);   // churned, darker ground
    if (s >= 2 && prev < 2) for (let i = 0; i < 5; i++) { const a = Math.random() * 6.28, r = Math.random() * 7; this.crack(Math.cos(a) * r, Math.sin(a) * r, .8 + Math.random() * .6); }
    if (s === 3) {
      if (floor) floor.material.color.multiplyScalar(.75);
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, r = 2 + Math.random() * 6; this.crater(Math.cos(a) * r, Math.sin(a) * r, 1 + Math.random() * 1.2); this.scorch(Math.cos(a + .4) * r, Math.sin(a + .4) * r, 2 + Math.random() * 1.5, '#ff5a1a'); }
      (this.props || []).forEach(p => { if (!p.broken && p.pos.length() < 22) this.breakProp(p, p.pos.clone().setY(0).normalize()); });
    }
    if (this.onState) this.onState(STATES[s]);
  }
  // an approved calamity-level ability was used
  calamity(moveId) { if (CALAMITY_APPROVED[moveId] === 'devastated' || this.forceCalamity) { this.setState(3); return true; } return false; }
  // ------------------------------------------------------------------ per frame
  update(dt) {
    if (this.dirty) { this.tex.needsUpdate = true; this.dirty = false; }
    const hAt = (x, z) => (this.kit ? this.kit.heightAt(x, z) : 0);
    for (const d of this.debris) {
      if (d.sleep) continue;
      d.v.y -= 22 * dt; d.m.position.addScaledVector(d.v, dt); d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt; d.m.rotation.z += d.w.z * dt;
      const gy = hAt(d.m.position.x, d.m.position.z) + d.size * .5;
      if (this.propSet && this.propSet.items.length && d.m.position.y < 6) {   // debris bounces off props still standing
        const it = this.propSet.hit(d.m.position.x, d.m.position.z, d.size * .5);
        if (it && d.m.position.y < it.pos.y + it.collider.h) { const n = d.m.position.clone().sub(it.pos).setY(0).normalize(); const vn = d.v.x * n.x + d.v.z * n.z; if (vn < 0) { d.v.x -= 1.6 * vn * n.x; d.v.z -= 1.6 * vn * n.z; } d.m.position.addScaledVector(n, .05); }
      }
      if (d.m.position.y < gy) { d.m.position.y = gy; d.v.y *= -.32; d.v.x *= .55; d.v.z *= .55; d.w.multiplyScalar(.5); if (Math.abs(d.v.y) < .6 && Math.hypot(d.v.x, d.v.z) < .4) d.sleep = true; }
    }
    for (const f of this.falling) {
      if (f.land) continue;
      f.w += dt * (f.small ? 6 : 2.4) * (.3 + Math.sin(f.a) * 1.5); f.a = Math.min(f.small ? 1.45 : 1.48, f.a + f.w * dt);
      f.grp.quaternion.setFromAxisAngle(f.axis, f.a);
      if (f.a >= (f.small ? 1.45 : 1.48)) { f.land = true; if (f.onLand) f.onLand(); const tip = f.pos.clone().addScaledVector(f.dir, f.h * .6); if (this.fx) { this.fx.dust(tip.setY(.2), f.small ? .6 : 2.2); this.fx.dust(f.pos.clone().addScaledVector(f.dir, f.h * .3).setY(.2), f.small ? .4 : 1.5); } if (this.onLand) this.onLand(f.small ? .05 : .16); }
    }
  }
  dispose() {
    this.scene.remove(this.layer); this.tex.dispose(); this.layer.geometry.dispose(); this.layer.material.dispose();
    for (const d of this.debris) this.scene.remove(d.m); for (const f of this.falling) if (!f.small) this.scene.remove(f.grp);
    this.debris = []; this.falling = []; if (this.propSet) { this.propSet.dispose(); this.propSet = null; }
  }
}
