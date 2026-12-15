(measure) => {
  const C = window.CW3D,
    c = C.ctx;
  const T = window.__T;
  const vis = (q) => {
    let p = q;
    while (p) {
      if (p.visible === false) return false;
      p = p.parent;
    }
    return true;
  };
  const all = [];
  for (const m of c.models[0] || [])
    if (m)
      m.traverse((q) => {
        if (q.isSkinnedMesh && vis(q)) all.push(q);
      });
  if (!all.length) return { err: 'no visible mesh' };
  let mesh = all[0];
  for (const m of all)
    if (m.geometry.attributes.position.count > mesh.geometry.attributes.position.count) mesh = m;
  c.scene.updateMatrixWorld(true);
  const B = mesh.skeleton.bones,
    bone = (re) => B.find((b) => re.test(b.name)),
    wp = (b) => b.getWorldPosition(new T.Vector3());
  const J = {
    hips: bone(/Hips$/),
    neck: bone(/Neck$/),
    head: bone(/Head$/),
    top: bone(/HeadTop_End$/),
    sL: bone(/LeftArm$/),
    sR: bone(/RightArm$/),
    eL: bone(/LeftForeArm$/),
    eR: bone(/RightForeArm$/),
    hL: bone(/LeftHand$/),
    hR: bone(/RightHand$/),
    kL: bone(/LeftLeg$/),
    kR: bone(/RightLeg$/),
    fL: bone(/LeftFoot$/),
    fR: bone(/RightFoot$/),
    s2: bone(/Spine2$/),
  };
  for (const k in J) if (!J[k]) return { err: 'missing joint ' + k };
  const pos = mesh.geometry.attributes.position,
    si = mesh.geometry.attributes.skinIndex,
    sw = mesh.geometry.attributes.skinWeight,
    idx = mesh.geometry.index,
    n = pos.count;
  const S =
    window.__limb ||
    (window.__limb = (() => {
      // once: rest edge lengths (bind), torso ellipse from the fighter's own chest / waist points
      const P = new Float32Array(n * 3),
        v = new T.Vector3();
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(mesh.bindMatrix);
        P[i * 3] = v.x;
        P[i * 3 + 1] = v.y;
        P[i * 3 + 2] = v.z;
      }
      const tri = [];
      const nt = idx ? idx.count / 3 : n / 3;
      for (let t = 0; t < nt; t++) {
        const a = idx ? idx.getX(t * 3) : t * 3,
          b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1,
          cc = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
        tri.push(a, b, cc);
      }
      const d = (a, b) =>
        Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
      const rest = new Float32Array(nt);
      for (let t = 0; t < nt; t++)
        rest[t] = Math.max(
          d(tri[t * 3], tri[t * 3 + 1]),
          d(tri[t * 3 + 1], tri[t * 3 + 2]),
          d(tri[t * 3 + 2], tri[t * 3]),
        );
      const bp = (b) =>
        new T.Vector3().setFromMatrixPosition(
          new T.Matrix4().copy(mesh.skeleton.boneInverses[B.indexOf(b)]).invert(),
        );
      const h = bp(J.hips),
        nk = bp(J.neck),
        up = nk.clone().sub(h),
        L = up.length();
      up.normalize();
      const lat = bp(J.sL).sub(bp(J.sR));
      lat.addScaledVector(up, -lat.dot(up)).normalize();
      const fw = new T.Vector3().crossVectors(lat, up);
      const spine = new Set(B.map((b, i) => (/Spine|Hips$/.test(b.name) ? i : -1)).filter((i) => i >= 0));
      const la = [],
        de = [];
      for (let i = 0; i < n; i += 3) {
        let w = 0;
        for (let k = 0; k < 4; k++) if (spine.has(si.getComponent(i, k))) w += sw.getComponent(i, k);
        if (w < 0.6) continue;
        v.set(P[i * 3] - h.x, P[i * 3 + 1] - h.y, P[i * 3 + 2] - h.z);
        const hh = v.dot(up) / L;
        if (hh < 0.1 || hh > 0.9) continue;
        la.push(Math.abs(v.dot(lat)));
        de.push(Math.abs(v.dot(fw)));
      }
      la.sort((x, y) => x - y);
      de.sort((x, y) => x - y);
      const q = (arr, p) => (arr.length ? arr[Math.floor(arr.length * p)] : 0.1);
      const hr = bp(J.top).distanceTo(bp(J.head)) * 0.55;
      return { tri, rest, nt, a: q(la, 0.8), b: q(de, 0.8), L, hr, P: new Float32Array(n * 3) };
    })());
  // posed positions in the mesh's own (bind) units
  const v = new T.Vector3(),
    inv = new T.Matrix4().copy(mesh.bindMatrix).multiply(new T.Matrix4().copy(mesh.matrixWorld).invert());
  const P = S.P;
  let o3 = 0,
    o5 = 0;
  if (measure) {
    for (let i = 0; i < n; i++) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.bindMatrix);
      P[i * 3] = v.x;
      P[i * 3 + 1] = v.y;
      P[i * 3 + 2] = v.z;
    }
    const d = (a, b) =>
      Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
    const r = [];
    for (let t = 0; t < S.nt; t++) {
      if (S.rest[t] < 1e-6) continue;
      r.push(
        Math.max(
          d(S.tri[t * 3], S.tri[t * 3 + 1]),
          d(S.tri[t * 3 + 1], S.tri[t * 3 + 2]),
          d(S.tri[t * 3 + 2], S.tri[t * 3]),
        ) / S.rest[t],
      );
    }
    const srt = Float32Array.from(r).sort();
    const med = srt[Math.floor(srt.length / 2)] || 1;
    for (const x of r) {
      if (x > 3 * med) o3++;
      if (x > 5 * med) o5++;
    }
  } // limbs against the torso and head, in a frame carried by the body (same units as the fit: convert world -> mesh-local)
  const lp = (b) => wp(b).applyMatrix4(inv);
  const h = lp(J.hips),
    nk = lp(J.neck),
    up = nk.clone().sub(h),
    L = up.length();
  up.normalize();
  const lat = lp(J.sL).sub(lp(J.sR));
  lat.addScaledVector(up, -lat.dot(up)).normalize();
  const fw = new T.Vector3().crossVectors(lat, up);
  const mid = (a, b) => lp(a).add(lp(b)).multiplyScalar(0.5);
  const hd = lp(J.head).add(lp(J.top)).multiplyScalar(0.5);
  const pts = {
    handL: lp(J.hL),
    handR: lp(J.hR),
    forearmL: mid(J.eL, J.hL),
    forearmR: mid(J.eR, J.hR),
    elbowL: lp(J.eL),
    elbowR: lp(J.eR),
    kneeL: lp(J.kL),
    kneeR: lp(J.kR),
    footL: lp(J.fL),
    footR: lp(J.fR),
  };
  const thr = {};
  for (const k in pts) {
    const q = pts[k].clone().sub(h),
      hh = q.dot(up) / L;
    let dep = 0;
    if (hh > 0.05 && hh < 0.97) {
      const e = Math.hypot(q.dot(lat) / S.a, q.dot(fw) / S.b);
      if (e < 0.8) dep = 1 - e;
    }
    const dh = pts[k].distanceTo(hd);
    if (dh < S.hr * 0.8 && /hand|forearm|foot|knee/.test(k)) dep = Math.max(dep, 1 - dh / S.hr);
    if (dep > 0) thr[k] = +dep.toFixed(2);
  }
  const A = c.models[0][0].userData.anim,
    F = c.sim.f(0);
  const xyz = (b) => {
    const p = lp(b).sub(h);
    return [p.dot(lat) / S.a, p.dot(fw) / S.b, p.dot(up) / L];
  };
  return {
    o3,
    o5,
    tris: S.nt,
    thr,
    axis: [S.a, S.b, L],
    pose: [J.sR, J.eR, J.hR, J.sL, J.eL, J.hL].map(xyz),
    key: A?.key,
    state: F.state,
    mf: F.mf,
    action: F.move,
    form: F.tf?.form,
    phase: c.sim.phase,
  };
};
