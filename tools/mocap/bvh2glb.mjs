// Calamity War mocap converter: BVH -> small GLB animation source the game's AnimGraph can retarget.
//
// The game retargets by joint DIRECTIONS (engine3d/animlib.js poseFromSkeleton), so a source only needs Mixamo-style bone
// names. This tool renames a BVH skeleton to those names (per-source map below), inserts a Spine bone where the source
// has none, drops per-joint position channels except the hips, cuts a time range, resamples it, and writes a GLB with a
// one-triangle skinned mesh (so loaders build real Bones) and one animation clip.
//
//   node tools/mocap/bvh2glb.mjs peaks <in.bvh>                         -> JSON: fast wrist peaks for both hands
//   node tools/mocap/bvh2glb.mjs cut <in.bvh> <out.glb> <name> <t0> <t1> [fps=30] [map=arena] [faceAt s] [hand bone]
//     faceAt: time in the cut where the hand's travel should point forward (the contact frame for a stroke)
//
// Needs three@0.170 under THREE_DIR (default /tmp/mocap/tool/node_modules/three).
import fs from 'node:fs';
import path from 'node:path';
const TD = process.env.THREE_DIR || '/tmp/mocap/tool/node_modules/three';
const THREE = await import(path.join(TD, 'build/three.module.js'));
const { BVHLoader } = await import(path.join(TD, 'examples/jsm/loaders/BVHLoader.js'));
const { FBXLoader } = await import(path.join(TD, 'examples/jsm/loaders/FBXLoader.js'));
const { GLTFExporter } = await import(path.join(TD, 'examples/jsm/exporters/GLTFExporter.js'));

// Node has Blob but no FileReader; GLTFExporter only needs these two reads
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend && this.onloadend(); }); }
  readAsDataURL(b) { b.arrayBuffer().then(r => { this.result = 'data:application/octet-stream;base64,' + Buffer.from(r).toString('base64'); this.onloadend && this.onloadend(); }); } };

// source skeleton -> Mixamo names. "@end:<parent>" is the End Site under that joint.
const MAPS = {
  arena: { Hips: 'Hips', Chest: 'Spine2', Neck: 'Neck', Head: 'Head', '@end:Head': 'HeadTop_End',
    LeftCollar: 'LeftShoulder', LeftShoulder: 'LeftArm', LeftElbow: 'LeftForeArm', LeftWrist: 'LeftHand', '@end:LeftWrist': 'LeftHandMiddle1',
    RightCollar: 'RightShoulder', RightShoulder: 'RightArm', RightElbow: 'RightForeArm', RightWrist: 'RightHand', '@end:RightWrist': 'RightHandMiddle1',
    LeftHip: 'LeftUpLeg', LeftKnee: 'LeftLeg', LeftAnkle: 'LeftFoot', '@end:LeftAnkle': 'LeftToeBase',
    RightHip: 'RightUpLeg', RightKnee: 'RightLeg', RightAnkle: 'RightFoot', '@end:RightAnkle': 'RightToeBase' },
  // CMU Graphics Lab database, B. Hahne's MotionBuilder-friendly BVH release: already Mixamo-style except the chest
  cmu: { Spine1: 'Spine2', '@end:Head': 'HeadTop_End' },
  // Rokoko Default (Anderson Rohr packs): Spine1-4, Thigh/Shin/Toe, Finger1-5 (1 = thumb)
  rokoko: Object.assign({ Spine1: 'Spine', Spine2: 'RkSpine2', Spine3: 'RkSpine3', Spine4: 'Spine2', HeadTip: 'HeadTop_End',
    LeftThigh: 'LeftUpLeg', LeftShin: 'LeftLeg', LeftToe: 'LeftToeBase', RightThigh: 'RightUpLeg', RightShin: 'RightLeg', RightToe: 'RightToeBase' },
    ...['Left', 'Right'].flatMap(sd => [[1, 'Thumb'], [2, 'Index'], [3, 'Middle'], [4, 'Ring'], [5, 'Pinky']].map(([n, f]) => ({ [`${sd}Finger${n}Proximal`]: `${sd}Hand${f}1`, [`${sd}Finger${n}Medial`]: `${sd}Hand${f}2`, [`${sd}Finger${n}Distal`]: `${sd}Hand${f}3` })))),
  mixamo: {}
};

function load(file) {
  if (!/\.fbx$/i.test(file)) return new BVHLoader().parse(fs.readFileSync(file, 'utf8'));
  // FBX (Rokoko / Mixamo exports). Rokoko files double every joint (an offset node + a same-named joint under it), so the
  // take is BAKED: sampled in world space through three's own binding, then rebuilt on one clean bone per joint from the
  // Hips down (a Root / reference bone above it is dropped), with local rotations per frame and the hips' world position
  const b = fs.readFileSync(file), o = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
  const strip = n => n.replace(/^mixamorig\d*[:_]?/, '');
  let hips = null; o.traverse(x => { if (!hips && x.isBone && strip(x.name) === 'Hips') hips = x; });
  const src = []; hips.traverse(x => { if (x.isBone && !(x.parent && x.parent.isBone && strip(x.parent.name) === strip(x.name))) src.push(x); });
  const clip0 = o.animations[0], mixer = new THREE.AnimationMixer(o), act = mixer.clipAction(clip0);
  o.updateMatrixWorld(true);
  const W = x => ({ p: x.getWorldPosition(new THREE.Vector3()), q: x.getWorldQuaternion(new THREE.Quaternion()) });
  const anc = x => { let y = x.parent; while (y && !src.includes(y)) y = y.parent; return y; };
  const rest = src.map(W), nb = src.map(x => { const n = new THREE.Bone(); n.name = strip(x.name); return n; });
  src.forEach((x, i) => { const pa = anc(x), j = pa ? src.indexOf(pa) : -1, wq = rest[i].q, wp = rest[i].p;
    if (j < 0) { nb[i].position.copy(wp); nb[i].quaternion.copy(wq); }
    else { const iq = rest[j].q.clone().invert(); nb[j].add(nb[i]); nb[i].position.copy(wp.clone().sub(rest[j].p).applyQuaternion(iq)); nb[i].quaternion.copy(iq.multiply(wq)); } });
  act.play(); const fps = 60, n = Math.max(2, Math.round(clip0.duration * fps) + 1), times = new Float32Array(n);
  const qv = src.map(() => new Float32Array(n * 4)), pv = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) { times[k] = k / fps; act.time = Math.min(clip0.duration, k / fps); mixer.update(0); o.updateMatrixWorld(true);
    const w = src.map(W); src.forEach((x, i) => { const pa = anc(x), j = pa ? src.indexOf(pa) : -1; const q = j < 0 ? w[i].q : w[j].q.clone().invert().multiply(w[i].q); q.toArray(qv[i], k * 4); });
    w[0].p.toArray(pv, k * 3); }
  const tracks = nb.map((x, i) => new THREE.QuaternionKeyframeTrack(x.name + '.quaternion', times, qv[i]));
  tracks.push(new THREE.VectorKeyframeTrack(nb[0].name + '.position', times, pv));
  return { skeleton: { bones: nb }, clip: new THREE.AnimationClip(clip0.name, clip0.duration, tracks) };
}

function rename(res, mapName) {
  const map = MAPS[mapName], ren = new Map();
  for (const b of res.skeleton.bones) {
    let to = map[b.name];
    if (b.name === 'ENDSITE' && b.parent) to = map['@end:' + b.parent.name] || null;
    if (to) ren.set(b, to);
  }
  const old = new Map(res.skeleton.bones.map(b => [b, b.name]));
  for (const [b, n] of ren) b.name = n;
  // tracks: keep hips position + every mapped joint's rotation
  // every joint keeps its rotation (unmapped in-between joints like CMU's LowerBack still carry the chain); only the
  // hips keep a position track
  res.clip.tracks = res.clip.tracks.filter(t => {
    const [bn, prop] = t.name.split('.'); const b = res.skeleton.bones.find(x => old.get(x) === bn);
    if (!b) return false;
    if (prop === 'position' && b !== res.skeleton.bones[0]) return false;
    t.name = b.name + '.' + prop; return true;
  });
  // a Spine between Hips and Spine2 (the game reads spine->chest)
  const hips = res.skeleton.bones.find(b => b.name === 'Hips'), chest = res.skeleton.bones.find(b => b.name === 'Spine2');
  if (hips && chest && chest.parent === hips && !res.skeleton.bones.some(b => b.name === 'Spine')) {
    const sp = new THREE.Bone(); sp.name = 'Spine'; sp.position.copy(chest.position).multiplyScalar(.5);
    hips.remove(chest); hips.add(sp); sp.add(chest); chest.position.multiplyScalar(.5);
    res.skeleton.bones.splice(res.skeleton.bones.indexOf(chest), 0, sp);
  }
  // unmapped end sites stay as plain bones named after their parent
  res.skeleton.bones.forEach((b, i) => { if (b.name === 'ENDSITE') b.name = (b.parent ? b.parent.name : 'x') + '_End' + i; });
  return res;
}

function worldSampler(res) {
  const root = res.skeleton.bones[0], holder = new THREE.Group(); holder.add(root);
  const mixer = new THREE.AnimationMixer(holder), act = mixer.clipAction(res.clip); act.play();
  return { at(t) { act.time = t; mixer.update(0); holder.updateMatrixWorld(true); }, holder, root };
}

function peaks(file) {
  const res = load(file), S = worldSampler(res), dt = 1 / 100, n = Math.floor(res.clip.duration / dt);
  const w = { L: res.skeleton.bones.find(b => b.name === 'LeftWrist' || b.name === 'LeftHand'), R: res.skeleton.bones.find(b => b.name === 'RightWrist' || b.name === 'RightHand') };
  const sp = { L: [], R: [] }, prev = {}, v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { S.at(i * dt); for (const s of ['L', 'R']) { w[s].getWorldPosition(v); sp[s].push(prev[s] ? v.distanceTo(prev[s]) / dt : 0); prev[s] = v.clone(); } }
  const out = {};
  for (const s of ['L', 'R']) {
    const a = sp[s], mx = Math.max(...a), pk = [];
    for (let i = 5; i < a.length - 5; i++) if (a[i] > mx * .55 && a[i] === Math.max(...a.slice(i - 60 < 0 ? 0 : i - 60, i + 60))) pk.push([+(i * dt).toFixed(2), +a[i].toFixed(0)]);
    out[s] = { max: +mx.toFixed(0), peaks: pk };
  }
  out.duration = +res.clip.duration.toFixed(2);
  return out;
}

async function cut(file, outFile, name, t0, t1, fps = 30, mapName = 'arena', faceAt = null, handName = 'RightHand') {
  const res = rename(load(file), mapName);
  const src = res.clip, dur = t1 - t0, n = Math.max(2, Math.round(dur * fps) + 1), times = new Float32Array(n);
  for (let i = 0; i < n; i++) times[i] = i / fps;
  const tracks = src.tracks.map(t => {
    const interp = t.createInterpolant(), size = t.getValueSize(), vals = new Float32Array(n * size);
    for (let i = 0; i < n; i++) { const r = interp.evaluate(Math.min(src.duration, t0 + times[i])); vals.set(r.slice(0, size), i * size); }
    // hips travel starts at the origin of the cut (the game strips horizontal root travel anyway)
    return new (t.constructor)(t.name, times, vals);
  });
  const hp = tracks.find(t => t.name === 'Hips.position');
  if (hp) { const x0 = hp.values[0], z0 = hp.values[2]; for (let i = 0; i < hp.values.length; i += 3) { hp.values[i] -= x0; hp.values[i + 2] -= z0; } }
  const clip = new THREE.AnimationClip(name, dur, tracks);
  // face the stroke forward: turn the whole take about Y so the racket hand's travel at contact points along the rest
  // pose's forward (toes), which is the way the game faces the athlete (at the net / along the shot)
  if (faceAt != null) {
    const rest = res.skeleton.bones.map(b => [b.position.clone(), b.quaternion.clone()]);
    const S = worldSampler({ skeleton: res.skeleton, clip }), J = n => res.skeleton.bones.find(b => b.name === n);
    const hand = J(handName), a = new THREE.Vector3(), b = new THREE.Vector3();
    let shot;
    if (faceAt === 'hips') {   // the way the body faces on average over the cut (dribbles, idles, reactions)
      const hipsB = res.skeleton.bones[0], acc = new THREE.Vector3(), q0 = new THREE.Quaternion(), f0 = new THREE.Vector3();
      for (const sd of ['Left', 'Right']) { const t = J(sd + 'ToeBase'); if (t) f0.add(t.position.clone().setY(0)); } if (f0.lengthSq() < 1e-8) f0.set(0, 0, 1);
      for (let k = 0; k <= 10; k++) { S.at(dur * k / 10); hipsB.getWorldQuaternion(q0); acc.add(f0.clone().normalize().applyQuaternion(q0).setY(0)); }
      shot = acc.normalize();
    } else { S.at(Math.max(0, faceAt - .03)); hand.getWorldPosition(a); S.at(Math.min(dur, faceAt + .03)); hand.getWorldPosition(b); shot = b.sub(a).setY(0).normalize(); }
    const fwd = new THREE.Vector3(); for (const sd of ['Left', 'Right']) { const t = J(sd + 'ToeBase'), f = J(sd + 'Foot'); if (t && f) fwd.add(t.position.clone().applyQuaternion(new THREE.Quaternion())); }
    fwd.setY(0); if (fwd.lengthSq() < 1e-8) fwd.set(0, 0, 1); fwd.normalize();
    const ang = Math.atan2(fwd.x, fwd.z) - Math.atan2(shot.x, shot.z), qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang), q = new THREE.Quaternion(), v = new THREE.Vector3();
    for (const t of tracks) {
      if (t.name === 'Hips.quaternion') for (let i = 0; i < t.values.length; i += 4) { q.fromArray(t.values, i).premultiply(qy).toArray(t.values, i); }
      if (t.name === 'Hips.position') for (let i = 0; i < t.values.length; i += 3) { v.fromArray(t.values, i).applyQuaternion(qy).toArray(t.values, i); }
    }
    S.holder.remove(S.root); res.skeleton.bones.forEach((b, i) => { b.position.copy(rest[i][0]); b.quaternion.copy(rest[i][1]); });
  }
  // a one-triangle skinned mesh bound to the skeleton so GLTFLoader rebuilds real Bones
  // rest pose stands the hips where the take stands (median height, at the cut's start x/z): the game reads hip motion
  // relative to the rest pose, so a source rest at the origin would float the athlete by the whole hip height
  if (hp) { const ys = []; for (let i = 1; i < hp.values.length; i += 3) ys.push(hp.values[i]); ys.sort((x, y) => x - y); res.skeleton.bones[0].position.set(0, ys[ys.length >> 1], 0); }
  const root = res.skeleton.bones[0], scene = new THREE.Scene(), arm = new THREE.Group(); arm.name = 'Armature'; arm.add(root); scene.add(arm);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, .01, 0, 0, 0, .01, 0], 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()); mesh.name = 'proxy'; arm.add(mesh);
  arm.updateMatrixWorld(true); const sk = new THREE.Skeleton(res.skeleton.bones); mesh.bind(sk);
  const glb = await new Promise((ok, no) => new GLTFExporter().parse(scene, ok, no, { binary: true, animations: [clip], onlyVisible: false }));
  fs.mkdirSync(path.dirname(outFile), { recursive: true }); fs.writeFileSync(outFile, Buffer.from(glb));
  return { out: outFile, bytes: fs.statSync(outFile).size, frames: n, bones: res.skeleton.bones.map(b => b.name) };
}

// a coarse look at a take: every `step` s, hips height and both hands' heights (source units)
function track(file, step = .1) {
  const res = load(file), S = worldSampler(res), J = n => res.skeleton.bones.find(b => b.name === n), v = new THREE.Vector3(), rows = [];
  const hips = res.skeleton.bones[0], L = J('LeftWrist') || J('LeftHand'), R = J('RightWrist') || J('RightHand'), fL = J('LeftAnkle') || J('LeftFoot');
  for (let t = 0; t <= res.clip.duration; t += step) { S.at(t); rows.push([+t.toFixed(2), +hips.getWorldPosition(v).y.toFixed(1), +L.getWorldPosition(v).y.toFixed(1), +R.getWorldPosition(v).y.toFixed(1), +fL.getWorldPosition(v).y.toFixed(1)]); }
  return { duration: +res.clip.duration.toFixed(2), cols: 't hips handL handR footL', rows };
}
// crowd poses: joint positions (not rotations) per frame, normalised to the standing hip height, facing +Z, hips at
// x/z 0 on the first frame - the audience builds its low-poly bodies straight from these points (engine3d/sports/crowd.js)
const CROWD_J = ['Hips', 'Spine2', 'Neck', 'Head', 'HeadTop_End', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
function joints(file, mapName, t0 = 1, t1 = 0, fps = 15) {
  const res = rename(load(file), mapName), dur = res.clip.duration; if (!t1 || t1 > dur - .05) t1 = Math.min(dur - .05, t0 + 6);
  const S = worldSampler(res), J = n => res.skeleton.bones.find(b => b.name === n), js = CROWD_J.map(J);
  // rest standing hip height (bind pose, before any frame is sampled): from the hips down to the lower ankle
  const hipsB = res.skeleton.bones[0]; res.skeleton.bones[0].parent.updateMatrixWorld(true);
  const restH = hipsB.getWorldPosition(new THREE.Vector3()).y - Math.min(J('LeftFoot').getWorldPosition(new THREE.Vector3()).y, J('RightFoot').getWorldPosition(new THREE.Vector3()).y);
  // facing: the average way the hips face over the take -> +Z
  const f0 = new THREE.Vector3(); for (const sd of ['Left', 'Right']) { const t = J(sd + 'ToeBase'); if (t) f0.add(t.position.clone().setY(0)); } if (f0.lengthSq() < 1e-8) f0.set(0, 0, 1); f0.normalize();
  const acc = new THREE.Vector3(), q = new THREE.Quaternion(); for (let k = 0; k <= 8; k++) { S.at(t0 + (t1 - t0) * k / 8); hipsB.getWorldQuaternion(q); acc.add(f0.clone().applyQuaternion(q).setY(0)); }
  const yaw = -Math.atan2(acc.x, acc.z), rq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const n = Math.max(2, Math.round((t1 - t0) * fps)), frames = [], v = new THREE.Vector3(); let o = null, floor = 1e9;
  for (let k = 0; k < n; k++) { S.at(t0 + k / fps); const row = js.map(b => b ? b.getWorldPosition(new THREE.Vector3()).applyQuaternion(rq) : null);
    if (!o) o = row[0].clone(); for (const p of row) if (p) floor = Math.min(floor, p.y); frames.push(row); }
  const out = frames.map(row => row.map(p => p ? [+((p.x - o.x) / restH).toFixed(3), +((p.y - floor) / restH).toFixed(3), +((p.z - o.z) / restH).toFixed(3)] : null));
  return { joints: CROWD_J, fps, len: +(n / fps).toFixed(2), frames: out };
}
const [cmd, ...a] = process.argv.slice(2);
if (cmd === 'joints') { fs.writeFileSync(a[1], JSON.stringify(joints(a[0], a[2] || 'rokoko', +(a[3] || 1), +(a[4] || 0)))); console.log('ok', a[1]); }
else if (cmd === 'track') console.log(JSON.stringify(track(a[0], +(a[1] || .1))));
else if (cmd === 'peaks') console.log(JSON.stringify(peaks(a[0])));
else if (cmd === 'cut') console.log(JSON.stringify(await cut(a[0], a[1], a[2], +a[3], +a[4], +(a[5] || 30), a[6] || 'arena', a[7] == null ? null : a[7] === 'hips' ? 'hips' : +a[7], a[8] || 'RightHand')));
else console.log('usage: peaks <in.bvh> | cut <in.bvh> <out.glb> <name> <t0> <t1> [fps] [map]');
