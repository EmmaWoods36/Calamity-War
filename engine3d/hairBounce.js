// v1.59.3 (Claude, Amber: "Like middle to bottom, but not top ... give that natural bouncing hair look"). The WHOLE head of hair bounces.
// The strand solvers only turn strands about fixed roots, so the hair near the scalp could never move. This layer runs after them and
// carries the hair itself on a spring: it keeps going when the head stops and lags when the head starts. The cap of hair on the skull
// (joint CW_HairVolume) rises and settles, strand roots ride with it, and the lengths stretch and recoil, each lock on its own beat.
// Only for models whose strand roots carry cwWholeHair (how springy; tools/mesh3d/whole_hair.py). Nobody else is touched.
const lim = (x, m) => x / Math.sqrt(1 + (x / m) ** 2);   // soft stop: never past m, no corner
export function wholeHair(base, joints, head, THREE, H) {
  const roots = joints.filter(j => j.kind === 'hair' && Number.isFinite(j.bone.userData.cwWholeHair)).map(j => j.bone);
  if (!base || !roots.length || !head) return base;
  const V = () => new THREE.Vector3(), a0 = V(), s = H / 1.7, all = new Set(roots), hair = new Set(joints.filter(j => j.kind === 'hair').map(j => j.bone));
  const locks = roots.map((b, n) => {
    const links = [b]; for (let c; (c = links.at(-1).children.find(x => x.isBone && hair.has(x) && !all.has(x)));) links.push(c);
    const u = Math.sin((n + 1) * 12.9898) * 43758.5453, r = u - Math.floor(u);
    return { links, rest: links.map(x => x.position.clone()), give: b.userData.cwWholeHair, own: b.userData.cwLock || null, w: (13.2 + 3.6 * r) * (b.userData.cwLock ? b.userData.cwLock[1] : 1), out: V().fromArray(b.userData.cwAir12?.radial || [0, 0, 0]), fan: 0, fv: 0, side: 0, sv: 0, x: V(), v: V(), past: V() };
  });
  const back = V(); for (const b of roots) { const R = b.userData.cwAir12?.radial; if (R) back.add(a0.fromArray(R)); } back.lengthSq() > 1e-6 ? back.normalize() : back.set(0, 0, -1);   // off the back of the head, in its own space
  const vol = head.children.find(b => b.name === 'CW_HairVolume'), volRest = vol && vol.position.clone(), cap = { x: V(), v: V() };
  const p = V(), last = V(), speed = V(), was = V(), a = V(), d = V(), off = V(), capOff = V(), _ride = V(), _back = V(), _out = V(), _ax = V(), _v = V(), _pq = new THREE.Quaternion(), _tq = new THREE.Quaternion(), m = new THREE.Matrix4(); let ready = false;
  const restore = () => { for (const l of locks) l.links.forEach((b, i) => b.position.copy(l.rest[i])); if (vol) { vol.position.copy(volRest); vol.scale.set(1, 1, 1); } };
  const clear = () => { ready = false; for (const l of locks) { l.x.set(0, 0, 0); l.v.set(0, 0, 0); l.past.set(0, 0, 0); l.fan = l.fv = l.side = l.sv = 0; } cap.x.set(0, 0, 0); cap.v.set(0, 0, 0); };
  const spring = (o, w, z, dt) => {   // o.x: how far the hair is from where the head would hold it
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let i = 0; i < n; i++) { o.v.addScaledVector(o.x, -w * w * h).multiplyScalar(Math.exp(-2 * z * w * h)); o.x.addScaledVector(o.v, h); }
    if (o.x.lengthSq() > .04 * s * s) o.x.setLength(.2 * s);
  };
  const put = (b, rest, o) => { m.copy(b.parent.matrixWorld).invert(); d.copy(o).applyMatrix4(m).sub(off.setFromMatrixPosition(m)); b.position.copy(rest).add(d); };
  return {
    ...base,
    reset() { restore(); clear(); base.reset?.(); },
    step(dt, K) {
      restore(); base.step(dt, K);
      if (!(dt > 0 && dt <= .11 && K > 0)) { clear(); return; }
      head.updateWorldMatrix(true, true); p.setFromMatrixPosition(head.matrixWorld);
      const far = ready ? p.distanceTo(last) : 0; if (far > .22 * s && far < 2.6 * s) last.copy(p).addScaledVector(speed, -dt);   // v1.59.5 a lunge: go along with it, keep swinging
      if (!ready || p.distanceTo(last) > .6 * s) { clear(); last.copy(p); speed.set(0, 0, 0); ready = true; return; }
      was.copy(speed); speed.lerp(a.copy(p).sub(last).multiplyScalar(1 / dt), 1 - Math.exp(-dt * 38)); last.copy(p);
      a.copy(was).sub(speed); a.x *= .55; a.z *= .55;   // the head's change of speed, felt the other way round by the hair (sideways the strands already swing)
      const k = Math.min(K, 1.2); if (a.lengthSq() > 9 * s * s) a.setLength(3 * s);
      cap.v.addScaledVector(a, .5); spring(cap, 17, .24, dt);
      if (vol) {   // lifts freely, sinks only a little: the scalp is under it
        const y = lim(cap.x.y * k, .020 * s); a.copy(cap.x).multiplyScalar(k * .5); off.set(lim(a.x, .008 * s), y > 0 ? y : y * .3, lim(a.z, .008 * s)); capOff.copy(off); put(vol, volRest, capOff);
        const up = 1 + (y > 0 ? 1.6 : .5) * y / s; vol.scale.setScalar(up);
      }
      const ride = _ride.copy(off.set(0, 0, 0)); if (vol) ride.copy(capOff);   // strand roots go exactly where the crown goes, so nothing tears between them
      _back.copy(back).transformDirection(head.matrixWorld);
      for (const l of locks) {
        a.copy(was).sub(speed); a.x *= .55; a.z *= .55; if (a.lengthSq() > 9 * s * s) a.setLength(3 * s);
        l.v.add(a); spring(l, l.w, .17, dt);
        // v1.59.4 (Amber: "hair that separates when it goes up and down"): each lock also swings out and to its own side as the head rises and falls, on its own beat
        if (l.own) {
          const [amp, beat, lean] = l.own, up = lim(l.x.y / (.075 * s), 1) * k, goal = amp * .11 * Math.abs(up) + amp * .07 * Math.max(0, up), sway = lean * .09 * up, f = 15 * beat, N = Math.max(1, Math.ceil(dt * 200)), h = dt / N;
          for (let i = 0; i < N; i++) { l.fv += ((goal - l.fan) * f * f - .62 * f * l.fv) * h; l.fan += l.fv * h; l.sv += ((sway - l.side) * f * f - .5 * f * l.sv) * h; l.side += l.sv * h; }
          _out.copy(l.out).transformDirection(head.matrixWorld); _out.y = 0;
          if (_out.lengthSq() > .01) {
            _out.normalize(); _ax.set(_out.z, 0, -_out.x).negate();   // tips outwards about this, sideways about _out
            for (let i = 0; i < l.links.length; i++) {
              const g = i ? 1 / l.links.length * (i === 1 ? 1.5 : .8) : .55, b = l.links[i]; b.parent.getWorldQuaternion(_pq).invert();
              _tq.setFromAxisAngle(_v.copy(_ax).applyQuaternion(_pq), l.fan * g); b.quaternion.premultiply(_tq); _tq.setFromAxisAngle(_v.copy(_out).applyQuaternion(_pq), l.side * g); b.quaternion.premultiply(_tq).normalize(); b.updateWorldMatrix(false, false);
            }
          }
        }
        const n = l.links.length, max = l.give * .5 * s; l.past.set(0, 0, 0);
        for (let i = 0; i < n; i++) {
          const t = i / Math.max(1, n - 1); p.copy(l.x).multiplyScalar(k * t);
          p.set(lim(p.x, max * .5 * t + 1e-5), lim(p.y, max * t + 1e-5), lim(p.z, max * .5 * t + 1e-5));
          const into = p.dot(_back); if (into < 0) p.addScaledVector(_back, -into * .9);
          p.add(ride); a.copy(p).sub(l.past); l.past.copy(p); put(l.links[i], l.rest[i], a); l.links[i].updateWorldMatrix(false, false);
        }
      }
      last.setFromMatrixPosition(head.matrixWorld);
    }
  };
}
