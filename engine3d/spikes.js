// v1.43.0 Roger's spikes, from Aaron's "Nico vs Roger" video: glossy black-purple spikes grow out of his back like spider legs, burst out
// of him in every direction, run an opponent through like a lance and come stabbing down from above. In his Overflow they turn into a
// mass of waving tendrils. Looks only: reach, damage and timing stay in the sim, and everything here is worked out from the sim's state,
// so the online guest sees the same spikes as the host. One draw call per shape for each fighter.
import * as THREE from 'three';
export const SPIKES_FOR = new Set(['roger']);
const RHO = .8, CAP = 420, UP = new THREE.Vector3(0, 1, 0);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const ease = x => 1 - (1 - clamp(x)) ** 3;
// evenly spread directions (golden spiral)
const BALL = Array.from({ length: 54 }, (_, i) => { const y = 1 - 2 * (i + .5) / 54, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _d = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _o = new THREE.Vector3();

export class SpikeRig {
  constructor(scene) {
    const mat = new THREE.MeshPhysicalMaterial({ color: '#0d0812', roughness: .22, metalness: .25, clearcoat: 1, clearcoatRoughness: .18, emissive: '#2a0d45', emissiveIntensity: .35 }); this.mat = mat;
    const cone = new THREE.ConeGeometry(1, 1, 7).translate(0, .5, 0), seg = new THREE.CylinderGeometry(RHO, 1, 1, 7, 1, true).translate(0, .5, 0);
    this.cone = new THREE.InstancedMesh(cone, mat, CAP); this.seg = new THREE.InstancedMesh(seg, mat, CAP);
    for (const x of [this.cone, this.seg]) { x.frustumCulled = false; x.castShadow = true; x.count = 0; x.visible = false; x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(x); }
    this.scene = scene; this.w = 0; this.rain = []; this.t = 0;
  }
  put(mesh, from, to, r) {
    if (mesh.count >= CAP) return; _d.subVectors(to, from); const L = _d.length(); if (L < .01 || r < .001) return;
    mesh.setMatrixAt(mesh.count++, _m.compose(from, _q.setFromUnitVectors(UP, _d.divideScalar(L)), _s.set(r, L, r)));
  }
  spike(from, dir, len, r) { if (len > .03) this.put(this.cone, from, _c.copy(from).addScaledVector(dir, len), r); }
  // a bent spike: root, knee, tip
  leg(p0, p1, p2, r, n = 7) {
    _a.copy(p0); for (let i = 1; i <= n; i++) { const u = i / n, v = 1 - u; _b.set(0, 0, 0).addScaledVector(p0, v * v).addScaledVector(p1, 2 * u * v).addScaledVector(p2, u * u);
      this.put(i === n ? this.cone : this.seg, _a, _b, r * RHO ** (i - 1) * 1.02); _a.copy(_b); }
  }
  drop(x, z) { this.rain.push({ x, z, t: 0 }); }   // the sim says the spikes land now
  update(f, chest, foe, traps, dt) {
    this.t += dt; this.cone.count = this.seg.count = 0;
    const t = this.t, H = f.H || 1.9, mv = f.move && f.moves[f.move], at = (f.state === 'attack' && mv && mv.spikes) ? mv : null, rush = f.state === 'rushing' && mv && mv.spikes, over = f._tfSpike > .02 || (f.buffs || []).some(b => b.id === 'transform'), alive = f.hp > 0 && f.state !== 'out' && f.state !== 'ko';
    // Amber: not always out. They come out for a spike move or while he charges Kani, in every form
    const want = alive && (f._tfSpike > .02 || at || rush || f.state === 'charge' || f.charging) ? 1 : 0; this.w += (want - this.w) * Math.min(1, dt * (want ? 16 : 11)); const w = this.w;
    const fs = at ? f.fs || [mv.s, mv.a, mv.r] : [1, 1, 1], mf = f.mf || 0;
    // out in about three frames around the hit, held while it is live, then drawn back in
    const k = at ? (mf < fs[0] - 2 ? .1 * clamp(mf / Math.max(1, fs[0] - 2)) : mf <= fs[0] + fs[1] + 3 ? .1 + .9 * ease((mf - fs[0] + 2) / 3) : 1 - ease((mf - fs[0] - fs[1] - 3) / Math.max(5, fs[2] * .55))) : 0;
    _f.set(Math.sin(f.yaw), 0, Math.cos(f.yaw)); _r.set(_f.z, 0, -_f.x); if (foe) { _o.set(foe.x - f.x, 0, foe.z - f.z); if (_o.lengthSq() > .04) { _f.copy(_o).normalize(); _r.set(_f.z, 0, -_f.x); } }
    const c = chest, name = f.move;
    if (w > .02) {
      const root = new THREE.Vector3(), knee = new THREE.Vector3(), tip = new THREE.Vector3(), n = over ? 7 : 3, lunge = rush || (at && /Charge|Rampage|Impaler/i.test(name)) ? 1 : 0;
      for (const sx of [-1, 1]) for (let i = 0; i < n; i++) {   // out of the back, up and over the shoulders
        const u = n > 1 ? i / (n - 1) : 0, wob = Math.sin(t * (over ? 2.6 : 1.5) + i * 1.9 + sx) * (over ? .16 : .05), len = H * (.62 + .16 * rnd(i, sx + 3)) * w;
        root.copy(c).addScaledVector(_f, -.1 * H).addScaledVector(_r, sx * .05 * H); root.y += (.06 - .09 * u) * H;
        knee.copy(root).addScaledVector(_r, sx * len * (.5 + .35 * u)).addScaledVector(_f, -len * (.42 - .1 * u)); knee.y += len * (1.05 - .75 * u + wob);
        tip.copy(root).addScaledVector(_r, sx * len * (.95 + .3 * u + wob)).addScaledVector(_f, len * (lunge ? 1.15 : over ? -.15 + wob * 2 : .12)); tip.y += len * (over ? .75 - .95 * u + wob * 2 : lunge ? .1 - .25 * u : .28 - .6 * u);
        if (over) {   // Overflow: a crown of tendrils, fanned so it reads from the side camera too
          const A = Math.PI * (.02 + .98 * ((i + (sx > 0 ? .5 : 0)) / n)) + wob, R = len * (1.05 + .35 * rnd(i, sx + 9)), ca = Math.cos(A), sa = Math.sin(A);
          tip.copy(root).addScaledVector(_f, ca * R).addScaledVector(_r, sx * len * .45); tip.y += sa * R * .95 - .12 * len;
          knee.copy(root).addScaledVector(_f, ca * R * .45 - len * .28).addScaledVector(_r, sx * len * .4); knee.y += sa * R * .35 + len * .5;
        }
        this.leg(root, knee, tip, .021 * H * (over ? .8 : 1) * Math.min(1, w * 1.4));
      }
    }
    if (at && k > .01) {
      const core = _o.copy(c).addScaledVector(_f, .02).clone();
      if (name === 'spikeBurst') BALL.forEach((d, i) => { if (d.y * 2.3 * k + core.y < .02) return; this.spike(core, d, (1.75 + .75 * rnd(i, 1)) * k, .034 * (1 - .3 * rnd(i, 2))); });
      else if (name === 'spikeShot') {   // one long lance straight through, thinner ones round it
        const L = Math.min(6, foe ? Math.hypot(foe.x - f.x, foe.z - f.z) + .35 : 4); core.y -= .1 * H;
        for (let i = 0; i < 6; i++) { const d = _r.clone().multiplyScalar(i ? (rnd(i, 4) - .5) * .5 : 0).add(_f); d.y = i ? (rnd(i, 5) - .4) * .4 : .02; this.spike(core, d.normalize(), L * k * (i ? .3 + .35 * rnd(i, 6) : 1), i ? .026 : .06); }
      } else if (name === 'thousandSpikes') for (let i = 0; i < 60; i++) {   // a wall of them, stabbing in and out
        const yaw = (rnd(i, 1) - .5) * 1.7, p = (rnd(i, 2) - .42) * 1.3, d = _f.clone().applyAxisAngle(UP, yaw); d.y = Math.tan(p * .7); d.normalize();
        const beat = .45 + .55 * Math.abs(Math.sin(t * 11 + i * 2.4)); if (d.y * 3 + core.y < 0) d.y = -core.y / 3.4; this.spike(core, d, (2.2 + 1.6 * rnd(i, 3)) * k * beat, .032);
      } else if (name === 'savageLeap' || name === 'spikeCharge') BALL.forEach((d, i) => { if (i % 2 || d.dot(_f) < -.15) return; this.spike(core, d, (.55 + .35 * rnd(i, 1)) * k, .03); });
    }
    if (rush && f.rushScript) { const e = .5 + .5 * Math.sin((f.rushT || 0) * .9); BALL.forEach((d, i) => { if (d.dot(_f) < .1) return; this.spike(c, d, (.5 + .9 * rnd(i, Math.floor((f.rushT || 0) / 6))) * e, .032); }); }
    // Spike Rain: a row of them comes down out of nowhere, quivers in the ground and pulls back up
    const row = (x, z, y, a) => { for (let i = 0; i < 9; i++) { const g = i * 2.4, q = .16 + .2 * Math.sqrt(i), lean = _d.set(-.32, 1, (rnd(i, 7) - .5) * .25).normalize().clone(), top = new THREE.Vector3(x + Math.cos(g) * q, y - .22, z + Math.sin(g) * q); const from = top.clone().addScaledVector(lean, 3.2 + rnd(i, 8)); this.put(this.cone, from, top, .05 * a); } };
    if (traps) for (const tr of traps) if (tr.style === 'spikes' && tr.side === f.side && tr.delay > 0 && tr.delay < 9) row(tr.x, tr.z, 5.5 * (tr.delay / 9) ** 1.4, 1);
    for (let i = this.rain.length - 1; i >= 0; i--) { const q = this.rain[i]; q.t += dt; if (q.t > .85) { this.rain.splice(i, 1); continue; } row(q.x, q.z, q.t < .5 ? -.12 + Math.sin(q.t * 70) * .02 * (1 - q.t * 2) : 6 * ((q.t - .5) / .35) ** 2, 1); }
    this.mat.color.set(over ? '#060507' : '#0d0812'); this.mat.emissiveIntensity = over ? .15 : .4;
    for (const x of [this.cone, this.seg]) { x.visible = x.count > 0; if (x.visible) x.instanceMatrix.needsUpdate = true; }
  }
  hide() { this.cone.visible = this.seg.visible = false; this.w = 0; }
  dispose() { for (const x of [this.cone, this.seg]) { this.scene.remove(x); x.geometry.dispose(); x.dispose && x.dispose(); } this.mat.dispose(); }
}
