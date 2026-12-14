// Calamity Sports v1.17 - venue presentation (Shun: "Crowd On/Off in setup as a presentation choice only").
// Nothing here touches the rules, the score or the players: it draws spectators and plays the room.
//
//   makeCrowd(scene, seats, { on })   seated spectators (instanced, cheap). update(dt), react('cheer'|'gasp'|'ooh', at?)
//   makeVenueAudio({ crowd, volume }) the room: crowd ON = murmur, cheers, a gasp on a break; crowd OFF = a quiet gym
//                                     (air-handler hum, the dribble echoing, sneaker squeaks). Synthesised with WebAudio -
//                                     there are no recorded crowd assets in the project yet (listed as needing assets).
import * as THREE from 'three';


// v1.20 (Amber: the audience looked like "Wii NPCs and Sorry pieces"): seated humanoid spectators - pelvis, tapered
// torso, neck, head with a hair style, upper/lower arms, hands, thighs, shins and shoes, each an instanced part, posed per
// fan (resting forearms on the knees, half-standing to cheer with both arms up, hands to the head for a gasp, leaning in
// for an "ooh"). Clothes, skin and hair vary fan to fan; ~270 fans stay cheap (one draw call per part).
const SHIRTS = ['#c8302c', '#d8443a', '#2a58c8', '#3a6ad8', '#e8e2d6', '#2a2c34', '#5a5e68', '#c8a040', '#7a2a8a', '#2a7a5a', '#f0f0ea', '#1a1a20', '#8a3a2a', '#3a8aa0'];
const PANTS = ['#1e2230', '#2a2a30', '#3a4a6a', '#4a3a2a', '#1a1a1a', '#5a5a62', '#2a3a5a'];
const SKIN = ['#3b2416', '#4a2c1a', '#5a3620', '#7a4a2a', '#9a6a44', '#b07a50', '#c89068', '#e0b090'];
const HAIR = ['#0c0a0a', '#16100c', '#2a1a10', '#3a2416', '#5a3a1a', '#8a5a2a', '#c8a060', '#5a1a1a', '#1a1a2a'];
const SHOES = ['#f0f0ea', '#1a1a1a', '#2a2a30', '#c8c8c0', '#3a2a1a'];
// v1.20b (Amber: "the audience should have faces... same universe... 6-10 generic faces"): ten generic anime faces painted
// once on canvases (features only, transparent, so they sit on every skin tone): big glossy eyes with lashes and a light
// catch, simple brows, a nose tick, a mouth. Fans reuse them; no face belongs to a named character.
const FACE_EYE = ['#3a2416', '#1a1410', '#5a3a1a', '#2a3a2a', '#3a2a4a', '#4a2a1a', '#1a1a2a', '#6a4a20', '#2a2016', '#3a3a44'];
function faceTex(i) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round';
  const ink = '#1a1012', iris = FACE_EYE[i % FACE_EYE.length], fem = [1, 6, 8].includes(i), ey = 126, ex = 44;
  const eye = (side, kind) => { const x = 128 + side * ex;
    if (kind === 'happy') { g.strokeStyle = ink; g.lineWidth = 7; g.beginPath(); g.arc(x, ey + 8, 15, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); return; }
    const h = kind === 'narrow' ? 14 : kind === 'wide' ? 34 : 28, w = 25;
    g.fillStyle = '#f6f2ec'; g.beginPath(); g.ellipse(x, ey, w, h, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = iris; g.beginPath(); g.ellipse(x + side * -2, ey + 2, w * .62, h * .82, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0a0606'; g.beginPath(); g.ellipse(x + side * -2, ey + 3, w * .3, h * .42, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + side * -2 - 6, ey - h * .35, 4.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = ink; g.lineWidth = fem ? 8 : 6; g.beginPath(); g.ellipse(x, ey, w + 2, h + 1, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
    if (fem) { g.lineWidth = 4; g.beginPath(); g.moveTo(x + side * (w + 1), ey - h * .5); g.lineTo(x + side * (w + 9), ey - h * .8); g.stroke(); }
    g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, ey, w, h, 0, Math.PI * .2, Math.PI * .8); g.stroke(); };
  const brow = (side, tilt, thick = 6, lift = 0) => { const x = 128 + side * ex; g.strokeStyle = ink; g.lineWidth = thick; g.beginPath(); g.moveTo(x - side * 18, ey - 38 - lift + tilt); g.lineTo(x + side * 18, ey - 42 - lift - tilt); g.stroke(); };
  const nose = () => { g.strokeStyle = 'rgba(40,20,16,.55)'; g.lineWidth = 4; g.beginPath(); g.moveTo(130, 156); g.lineTo(124, 168); g.stroke(); };
  const mouth = kind => { g.strokeStyle = ink; g.fillStyle = '#5a1a1e'; g.lineWidth = 5; g.beginPath();
    if (kind === 'smile') { g.arc(128, 178, 18, Math.PI * .15, Math.PI * .85); g.stroke(); }
    else if (kind === 'open') { g.ellipse(128, 192, 14, 11, 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
    else if (kind === 'grin') { g.moveTo(106, 184); g.quadraticCurveTo(128, 206, 150, 184); g.closePath(); g.fillStyle = '#f6f2ec'; g.fill(); g.stroke(); }
    else if (kind === 'smirk') { g.moveTo(112, 190); g.quadraticCurveTo(132, 192, 146, 182); g.stroke(); }
    else { g.moveTo(114, 190); g.lineTo(142, 190); g.stroke(); } };
  const F = [
    () => { brow(-1, 0); brow(1, 0); eye(-1); eye(1); nose(); mouth('flat'); },                                   // calm
    () => { brow(-1, -2, 4, 4); brow(1, -2, 4, 4); eye(-1, 'wide'); eye(1, 'wide'); nose(); mouth('smile'); },       // bright smile
    () => { brow(-1, -4, 6, 8); brow(1, -4, 6, 8); eye(-1, 'wide'); eye(1, 'wide'); nose(); mouth('open'); },        // excited
    () => { brow(-1, 3); brow(1, 3); eye(-1, 'narrow'); eye(1, 'narrow'); nose(); mouth('smirk'); },                 // cool
    () => { brow(-1, 0); brow(1, 0); eye(-1); eye(1); g.strokeStyle = '#2a2a30'; g.lineWidth = 5; [-1, 1].forEach(sd => { g.beginPath(); g.arc(128 + sd * ex, ey, 30, 0, Math.PI * 2); g.stroke(); }); g.beginPath(); g.moveTo(112, ey - 4); g.lineTo(144, ey - 4); g.stroke(); nose(); mouth('smile'); },   // glasses
    () => { brow(-1, 2, 11); brow(1, 2, 11); eye(-1, 'narrow'); eye(1, 'narrow'); nose(); g.fillStyle = '#2a1c16'; g.beginPath(); g.ellipse(128, 178, 30, 9, 0, 0, Math.PI * 2); g.fill(); mouth('flat'); },   // older, moustache
    () => { brow(-1, -2, 4, 6); brow(1, -2, 4, 6); eye(-1, 'happy'); eye(1, 'happy'); nose(); mouth('open'); g.fillStyle = 'rgba(230,90,100,.35)'; [-1, 1].forEach(sd => { g.beginPath(); g.ellipse(128 + sd * 58, 160, 18, 9, 0, 0, Math.PI * 2); g.fill(); }); },   // cheering, blush
    () => { brow(-1, 6, 7); brow(1, 6, 7); eye(-1); eye(1); nose(); mouth('grin'); },                                 // fired up
    () => { brow(-1, -1, 4, 4); brow(1, -1, 4, 4); eye(-1, 'wide'); eye(1, 'wide'); nose(); mouth('smile'); g.fillStyle = 'rgba(120,60,30,.5)'; for (let k = 0; k < 10; k++) { const sd = k % 2 ? 1 : -1; g.beginPath(); g.arc(128 + sd * (40 + (k * 7) % 26), 150 + (k * 5) % 14, 2.6, 0, 7); g.fill(); } },   // freckles
    () => { brow(-1, 1, 8); brow(1, 1, 8); eye(-1); eye(1); nose(); mouth('smirk'); g.fillStyle = 'rgba(30,20,16,.28)'; g.beginPath(); g.ellipse(128, 200, 52, 34, 0, 0, Math.PI); g.fill(); }   // stubble
  ];
  F[i % F.length]();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const NFACES = 10;
let _crowdMocap = null;
function loadCrowdMocap() {   // one shared fetch for every venue
  return _crowdMocap || (_crowdMocap = fetch(new URL('../../assets/sports/crowd_mocap.json', import.meta.url)).then(r => r.ok ? r.json() : null).catch(() => null));
}
export function makeCrowd(scene, seats, opts = {}) {
  const on = opts.on !== false, lite = opts.quality === 'low', n = on ? (lite ? Math.ceil(seats.length / 2) : seats.length) : 0;
  const group = new THREE.Group(); group.name = 'crowd'; scene.add(group);
  if (!n) return { on: false, update() {}, react() {}, bonk() { return 0; }, nearFan() { return null; }, fans: [], group };
  const fansSeats = lite ? seats.filter((_, i) => i % 2 === 0) : seats;
  // unit parts: segments are built along +Y from the origin (scaled to length), so a part is placed by its start point and direction
  const seg = (r, sides = 7) => { const g = new THREE.CylinderGeometry(r * .9, r, 1, sides, 1); g.translate(0, .5, 0); return g; };
  const torsoG = new THREE.CylinderGeometry(.15, .12, 1, 8, 1); torsoG.translate(0, .5, 0); torsoG.scale(1, 1, .62);
  const pelvisG = new THREE.BoxGeometry(.3, .16, .2), headG = new THREE.SphereGeometry(.118, 14, 12); headG.scale(1, 1.12, 1.05);
  const hairCapG = new THREE.SphereGeometry(.126, 14, 8, 0, Math.PI * 2, 0, Math.PI * .5); hairCapG.scale(1, 1.08, 1.08);
  const longG = new THREE.BoxGeometry(.23, .28, .06); longG.translate(0, -.08, -.095);                       // long hair falling behind
  const ponyG = new THREE.SphereGeometry(.05, 8, 6); ponyG.scale(1, 1.6, 1); ponyG.translate(0, -.03, -.155);   // ponytail
  const earG = new THREE.SphereGeometry(.022, 6, 5); earG.scale(.6, 1, .8);
  // a face plane bent around the front of the head (features only; the head's skin shows through)
  const faceG = new THREE.PlaneGeometry(.2, .2, 10, 10); { const fp = faceG.attributes.position; for (let k = 0; k < fp.count; k++) { const x = fp.getX(k), y = fp.getY(k) / 1.12; fp.setZ(k, Math.sqrt(Math.max(0, .121 * .121 - x * x - y * y * .35)) * 1.05 + .004); } faceG.computeVertexNormals(); }
  const afroG = new THREE.SphereGeometry(.16, 12, 10), handG = new THREE.SphereGeometry(.038, 8, 6), shoeG = new THREE.BoxGeometry(.1, .07, .22); shoeG.translate(0, .035, .04);
  const mat = r => new THREE.MeshStandardMaterial({ roughness: r });
  const P = {   // part meshes
    pelvis: [pelvisG, 1, .85], torso: [torsoG, 1, .85], neck: [seg(.045), 1, .7], head: [headG, 1, .6], hair: [hairCapG, 1, .8], afro: [afroG, 1, .9],
    long: [longG, 1, .8], pony: [ponyG, 1, .8], ear: [earG, 2, .7],
    ua: [seg(.052), 2, .85], fa: [seg(.044), 2, .8], hand: [handG, 2, .7], th: [seg(.075), 2, .85], sh: [seg(.058), 2, .85], shoe: [shoeG, 2, .7]
  };
  const M = {}; for (const k in P) { const [g, per, r] = P[k]; const m = new THREE.InstancedMesh(g, mat(r), n * per); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; group.add(m); M[k] = m; }
  const c = new THREE.Color(), pick = (a, i, k) => a[(i * k + (i >> 3)) % a.length];
  const fans = fansSeats.map((s, i) => {
    const shirt = pick(SHIRTS, i, 7), pants = pick(PANTS, i, 5), skin = pick(SKIN, i, 3), hair = pick(opts.hair || HAIR, i, 11), shoes = pick(SHOES, i, 13);
    const r10 = (i * 17 + 3) % 20, style = r10 < 3 ? 'afro' : r10 < 5 ? 'bald' : r10 < 9 ? 'long' : r10 < 12 ? 'pony' : 'cap', face = (i * 7 + (i >> 2)) % NFACES, longSleeve = (i * 7) % 10 < 4, size = .92 + ((i * 29) % 17) / 100;
    const set = (k, j, col) => M[k].setColorAt(j, c.set(col));
    set('pelvis', i, pants); set('torso', i, shirt); set('neck', i, skin); set('head', i, skin); set('hair', i, hair); set('afro', i, hair); set('long', i, hair); set('pony', i, hair); set('ear', i * 2, skin); set('ear', i * 2 + 1, skin);
    for (const sd of [0, 1]) { set('ua', i * 2 + sd, shirt); set('fa', i * 2 + sd, longSleeve ? shirt : skin); set('hand', i * 2 + sd, skin); set('th', i * 2 + sd, pants); set('sh', i * 2 + sd, pants); set('shoe', i * 2 + sd, shoes); }
    return { x: s.x, y: s.y, z: s.z, yaw: s.yaw || 0, ph: Math.random() * 6.28, rate: .6 + Math.random() * .8, size, style, face, fi: 0, lift: 0, arms: 0, lean: 0, want: 0, delay: 0, kind: '', kindNow: '', hold: 0 };
  });
  for (const k in M) if (M[k].instanceColor) M[k].instanceColor.needsUpdate = true;
  const FM = []; for (let k = 0; k < NFACES; k++) { const who = fans.filter(f => f.face === k); who.forEach((f, j) => f.fi = j);
    const fm = new THREE.InstancedMesh(faceG, new THREE.MeshLambertMaterial({ map: faceTex(k), transparent: true, alphaTest: .35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), Math.max(1, who.length));
    fm.count = who.length; fm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); fm.frustumCulled = false; fm.renderOrder = 2; group.add(fm); FM.push(fm); }
  const mtx = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S1 = new THREE.Vector3(1, 1, 1), S0 = new THREE.Vector3(), sc = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), E = new THREE.Euler();
  let t = 0;
  // world point from fan-local (x right, y up, z forward toward the court)
  // v1.28 bonk: a fan hit by a ball tips straight back in the seat (f.kd = tilt in radians) and sits back up a few seconds later
  const W = (f, lx, ly, lz, out) => { if (f.kd) { const cs = Math.cos(f.kd), sn = Math.sin(f.kd), y2 = ly * cs + lz * sn; lz = -ly * sn + lz * cs; ly = y2; } const s = Math.sin(f.yaw), co = Math.cos(f.yaw); return out.set(f.x + (co * lx + s * lz) * f.size, f.y + ly * f.size, f.z + (-s * lx + co * lz) * f.size); };
  const putSeg = (k, j, from, to, thick = 1) => { d.subVectors(to, from); const L = d.length(); if (L < 1e-4) { mtx.compose(from, Q.identity(), S0); M[k].setMatrixAt(j, mtx); return; } Q.setFromUnitVectors(Y, d.multiplyScalar(1 / L)); mtx.compose(from, Q, sc.set(thick, L, thick)); M[k].setMatrixAt(j, mtx); };
  const putAt = (k, j, p, yaw = 0, pitch = 0, s = 1) => { E.set(pitch, yaw, 0, 'YXZ'); Q.setFromEuler(E); mtx.compose(p, Q, sc.set(s, s, s)); if (k) M[k].setMatrixAt(j, mtx); };
  const hip = new THREE.Vector3(), neck = new THREE.Vector3(), headP = new THREE.Vector3(), sh = new THREE.Vector3(), el = new THREE.Vector3(), hd = new THREE.Vector3(), kn = new THREE.Vector3(), an = new THREE.Vector3(), hp = new THREE.Vector3();
  function updateProc(dt) {
    t += dt;
    fans.forEach((f, i) => {
      if (f.delay > 0) f.delay -= dt; else if (f.want) { f.kindNow = f.kind; f.hold = f.want; f.want = 0; }
      if (f.hold > 0) f.hold -= dt; const act = f.hold > 0 ? f.kindNow : '';
      const goLift = act === 'cheer' ? 1 : act === 'gasp' ? .25 : 0, goArms = act === 'cheer' ? 1 : act === 'gasp' ? 1 : act === 'ooh' ? .35 : 0, goLean = act === 'ooh' ? .25 : act === 'gasp' ? -.15 : 0;
      f.lift += (goLift - f.lift) * Math.min(1, dt * (goLift > f.lift ? 7 : 3)); f.arms += (goArms - f.arms) * Math.min(1, dt * 8); f.lean += (goLean - f.lean) * Math.min(1, dt * 6);
      const bob = Math.sin(t * f.rate * 2 + f.ph) * .008 + (act === 'cheer' ? Math.abs(Math.sin(t * 8 + f.ph)) * .05 : 0);
      // legs: seated (thighs forward, shins down) blending to standing (legs straight under the hips) as they rise
      const L = f.lift, hy = .2 + L * .5 + bob;
      W(f, 0, hy, -.02 + L * .1, hip);
      for (const sd of [-1, 1]) { const j = i * 2 + (sd > 0 ? 1 : 0);
        W(f, sd * .1, hy, -.02 + L * .1, hp); W(f, sd * .11, .22 + L * .25, .38 - L * .2, kn); W(f, sd * .12, -.36 + L * .05, .42 - L * .22, an);
        putSeg('th', j, hp, kn); putSeg('sh', j, kn, an); putAt('shoe', j, an, f.yaw); }
      putAt('pelvis', i, hip, f.yaw);
      // torso leans (ooh forward, gasp back), shoulders, neck, head
      const lean = f.lean + Math.sin(t * .7 + f.ph) * .02, tl = .5;
      W(f, 0, hy + tl * Math.cos(lean), -.02 + L * .1 + tl * Math.sin(lean), neck);
      putSeg('torso', i, hip, neck);
      W(f, 0, hy + (tl + .07) * Math.cos(lean), -.02 + L * .1 + (tl + .07) * Math.sin(lean), headP); putSeg('neck', i, neck, headP, 1);
      W(f, 0, hy + (tl + .19) * Math.cos(lean), -.02 + L * .1 + (tl + .19) * Math.sin(lean) + .01, headP);
      const hyaw = f.yaw + Math.sin(t * .4 + f.ph) * .25 + (act === 'gasp' ? 0 : 0), hpit = -lean * .5 + (act === 'cheer' ? -.25 : 0);
      putAt('head', i, headP, hyaw, hpit);
      const HQ = Q.setFromEuler(E.set(hpit, hyaw, 0, 'YXZ')).clone(), off = (x, y, z) => a.set(x, y, z).applyQuaternion(HQ).add(headP);
      if (f.style === 'afro') { putAt('afro', i, off(0, .06, -.05), hyaw, hpit); putAt('hair', i, headP, 0, 0, 0); }
      else { putAt('hair', i, off(0, .022, -.016), hyaw, hpit - .32, f.style === 'bald' ? 0 : 1); putAt('afro', i, headP, 0, 0, 0); }
      putAt('long', i, headP, hyaw, hpit, f.style === 'long' ? 1 : 0); putAt('pony', i, headP, hyaw, hpit, f.style === 'pony' ? 1 : 0);
      for (const sd of [-1, 1]) putAt('ear', i * 2 + (sd > 0 ? 1 : 0), off(sd * .115, -.008, -.008), hyaw, hpit);
      mtx.compose(headP, HQ, sc.set(1, 1, 1)); FM[f.face].setMatrixAt(f.fi, mtx);
      // arms: rest (forearms on the knees) -> cheer (both up) / gasp (hands to the head) / ooh (half raised)
      const A = f.arms, gasp = act === 'gasp' || (f.kindNow === 'gasp' && f.arms > .05);
      for (const sd of [-1, 1]) { const j = i * 2 + (sd > 0 ? 1 : 0);
        W(f, sd * .17, hy + (tl - .04) * Math.cos(lean), -.02 + L * .1 + (tl - .04) * Math.sin(lean), sh);
        // rest pose
        const rx = sd * .2, ry = hy + .18, rz = .14, hx = sd * .13, hyy = .26, hz = .36;
        // raised pose
        const wave = Math.sin(t * 7 + f.ph + sd) * .05;
        const ux = gasp ? sd * .2 : sd * .24, uy = gasp ? hy + tl + .08 : hy + tl + .26, uz = gasp ? .02 : .02;
        const vx = gasp ? sd * .09 : sd * (.27 + wave), vy = gasp ? hy + tl + .2 : hy + tl + .52, vz = gasp ? .05 : .04;
        W(f, rx + (ux - rx) * A, ry + (uy - ry) * A, rz + (uz - rz) * A, el); W(f, hx + (vx - hx) * A, hyy + (vy - hyy) * A, hz + (vz - hz) * A, hd);
        putSeg('ua', j, sh, el); putSeg('fa', j, el, hd); putAt('hand', j, hd, f.yaw); }
    });
    for (const k in M) M[k].instanceMatrix.needsUpdate = true;
    FM.forEach(fm => fm.instanceMatrix.needsUpdate = true);
  }
  // a reaction ripples out from where it happened (nearest fans first)
  // v1.24 mocap audience (Anderson Rohr Crowd Reactions + CMU): each fan plays a seated idle take with its own phase and
  // speed; a reaction (cheer / gasp / ooh / miss / laugh) swaps in a standing take for a few seconds, crossfading in and
  // back out. The body parts are placed from the take's joint positions, so arms, hands, legs and heads really move.
  const MC = { data: null }, J = {};
  loadCrowdMocap().then(d => { if (!d) return; MC.data = d; d.joints.forEach((n, i) => J[n] = i);
    const idle = ['sit_text', 'sit_phone', 'sit_clap', 'sit_text', 'sit_phone'];
    fans.forEach((f, i) => { f.mc = { clip: idle[(i * 7 + (i >> 1)) % idle.length], t: Math.random() * 5, rate: .8 + ((i * 13) % 7) / 20, from: null, w: 1, react: null, cur: new Float32Array(d.joints.length * 3) }; f.mc.idle = f.mc.clip; }); });
  const POOL = { cheer: ['fist_cheer', 'clap_up', 'point_cheer', 'hands_sway', 'clap_twice', 'stand_clap'], gasp: ['shock_up', 'shock_up', 'laugh', 'shock_up', 'laugh'],
    ooh: ['scratch', 'upset', 'shock_up', 'sit_clap'], miss: ['upset', 'sad', 'scratch', 'shrug'], laugh: ['laugh', 'laugh', 'point_cheer'], idle: null };
  function samplePose(clip, t, out) {
    const fr = MC.data.clips[clip].frames, x = t * MC.data.fps, n = fr.length, k = Math.floor(x), u = x - k, a = fr[((k % n) + n) % n], b = fr[(((k + 1) % n) + n) % n];
    for (let i = 0; i < a.length; i++) out[i] = a[i] + (b[i] - a[i]) * u; return out;
  }
  const tmpA = new Float32Array(64), tmpB = new Float32Array(64), jp = [], wp = () => new THREE.Vector3();
  for (let i = 0; i < 19; i++) jp.push(wp());
  const HY = new THREE.Quaternion(), dirL = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function updateMocap(dt) {
    t += dt;
    fans.forEach((f, i) => {
      const m = f.mc; if (!m) return;
      if (f.delay > 0) f.delay -= dt; else if (f.want) { const pool = POOL[f.kind] || POOL.cheer; m.from = m.cur.slice(); m.w = 0; m.clip = pool[(i * 5 + Math.floor(t * 3)) % pool.length]; m.t = Math.random() * .4; m.react = f.want + 1.2; f.want = 0; }
      if (m.react != null) { m.react -= dt; if (m.react <= 0) { m.react = null; m.from = m.cur.slice(); m.w = 0; m.clip = m.idle; m.t = Math.random() * 4; } }
      m.t += dt * (m.react != null ? 1 : m.rate);
      const P = samplePose(m.clip, m.t, tmpA), seated = MC.data.clips[m.clip].seated;
      if (m.from && m.w < 1) { m.w = Math.min(1, m.w + dt / .35); const e = m.w * m.w * (3 - 2 * m.w); for (let k = 0; k < P.length; k++) P[k] = m.from[k] + (P[k] - m.from[k]) * e; }
      m.cur.set(P.subarray(0, m.cur.length));
      // fan-local: hips over the seat (standing takes step a little forward of it), feet on the step below the seat
      const hh = .9, floorY = -.4 / f.size, fwd = seated ? 0 : .28;
      for (let k = 0; k < 19; k++) W(f, P[k * 3] * hh, floorY + P[k * 3 + 1] * hh, P[k * 3 + 2] * hh + fwd, jp[k]);
      const g = n => jp[J[n]];
      putAt('pelvis', i, g('Hips'), f.yaw); putSeg('torso', i, g('Hips'), g('Neck')); putSeg('neck', i, g('Neck'), g('Head'));
      // head: centred between the head joint and its top, tilted along the take, turned with the fan
      dirL.set(P[J.HeadTop_End * 3] - P[J.Head * 3], P[J.HeadTop_End * 3 + 1] - P[J.Head * 3 + 1], P[J.HeadTop_End * 3 + 2] - P[J.Head * 3 + 2]).normalize();
      HY.setFromAxisAngle(up, f.yaw); const HQ = new THREE.Quaternion().setFromUnitVectors(up, dirL).premultiply(HY);
      headP.copy(g('Head')).lerp(g('HeadTop_End'), .42);
      mtx.compose(headP, HQ, sc.set(1, 1, 1)); M.head.setMatrixAt(i, mtx);
      const off = (x, y, z) => a.set(x, y, z).applyQuaternion(HQ).add(headP);
      if (f.style === 'afro') { mtx.compose(off(0, .06, -.05), HQ, sc.set(1, 1, 1)); M.afro.setMatrixAt(i, mtx); putAt('hair', i, headP, 0, 0, 0); }
      else { E.setFromQuaternion(HQ, 'YXZ'); putAt('hair', i, off(0, .022, -.016), E.y, E.x - .32, f.style === 'bald' ? 0 : 1); putAt('afro', i, headP, 0, 0, 0); }
      E.setFromQuaternion(HQ, 'YXZ'); putAt('long', i, headP, E.y, E.x, f.style === 'long' ? 1 : 0); putAt('pony', i, headP, E.y, E.x, f.style === 'pony' ? 1 : 0);
      for (const sd of [-1, 1]) putAt('ear', i * 2 + (sd > 0 ? 1 : 0), off(sd * .115, -.008, -.008), E.y, E.x);
      mtx.compose(headP, HQ, sc.set(1, 1, 1)); FM[f.face].setMatrixAt(f.fi, mtx);
      for (const [sd, j] of [['Left', 0], ['Right', 1]]) { const jj = i * 2 + j;
        putSeg('ua', jj, g(sd + 'Arm'), g(sd + 'ForeArm')); putSeg('fa', jj, g(sd + 'ForeArm'), g(sd + 'Hand')); putAt('hand', jj, g(sd + 'Hand'), f.yaw);
        putSeg('th', jj, g(sd + 'UpLeg'), g(sd + 'Leg')); putSeg('sh', jj, g(sd + 'Leg'), g(sd + 'Foot'));
        const ft = g(sd + 'Foot'), toe = g(sd + 'ToeBase'); putAt('shoe', jj, hp.set(ft.x, Math.max(ft.y - .03, toe.y - .03), ft.z), Math.atan2(toe.x - ft.x, toe.z - ft.z)); }
    });
    for (const k in M) M[k].instanceMatrix.needsUpdate = true;
    FM.forEach(fm => fm.instanceMatrix.needsUpdate = true);
  }
  function knockTick(dt) { for (const f of fans) { if (f.knT > 0) { f.knT -= dt; f.kd = (f.kd || 0) + (1.25 - (f.kd || 0)) * Math.min(1, dt * 14); } else if (f.kd) { f.kd = Math.max(0, f.kd - dt * .9); } } }
  // opts.stride: a big stadium crowd (Badge Trials) poses every Nth frame with the time it missed, so ~400 fans stay cheap
  const ST = Math.max(1, opts.stride | 0 || 1); let stF = 0, stAcc = 0;
  function update(dt) { knockTick(dt); if (ST > 1) { stAcc += dt; if (++stF % ST) return; dt = stAcc; stAcc = 0; } if (MC.data) updateMocap(dt); else updateProc(dt); }
  // fans within r of a point (world) are knocked back; returns how many went down. The rest of the section gasps.
  function bonk(at, r = 1.1, len = 3.2) {
    let n = 0; for (const f of fans) { const d = Math.hypot(f.x - at.x, f.y + .55 - at.y, f.z - at.z); if (d < r) { if (!(f.knT > 0)) n++; f.knT = len * (.8 + Math.random() * .5); f.hold = 0; } }
    if (n) fans.forEach(f => { if (!(f.knT > 0) && Math.hypot(f.x - at.x, f.z - at.z) < 7) { f.kind = 'gasp'; f.want = 1.6; f.delay = Math.random() * .15; } });
    return n;
  }
  // is there a seated fan near this point? (stray balls fly until they reach someone or the seating deck)
  function nearFan(at, r = .7) { for (const f of fans) if (Math.hypot(f.x - at.x, f.y + .55 - at.y, f.z - at.z) < r) return f; return null; }
  function react(kind, at, len = kind === 'cheer' ? 1.8 : 1.4) {
    fans.forEach(f => { const dd = at ? Math.hypot(f.x - at.x, f.z - at.z) : Math.random() * 8; f.kind = kind; f.want = len * (.8 + Math.random() * .4); f.delay = dd * .025 + Math.random() * .12; });
  }
  update(0);
  return { on: true, update, react, bonk, nearFan, fans, group, count: n };
}

// ------------------------------------------------------------------ the room's sound
export function makeVenueAudio(opts = {}) {
  // opts.ctx: render into a given (e.g. Offline) AudioContext - used by the QA capture to put the real venue sound on a
  // clock-stepped proof clip; api.at schedules the next call at that context time instead of "now"
  const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx && !opts.ctx) return null;
  let ac = opts.ctx; if (!ac) { try { ac = new Ctx(); } catch (e) { return null; } }
  const vol = Math.max(0, Math.min(1, opts.volume ?? .7)), crowd = opts.crowd !== false;
  const master = ac.createGain(); master.gain.value = opts.mute ? 0 : vol * .9; master.connect(ac.destination);
  // the gym's echo: a short slap-back on everything that goes through room
  const room = ac.createGain(), dly = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain();
  dly.delayTime.value = .13; fb.gain.value = crowd ? .22 : .38; wet.gain.value = crowd ? .25 : .5;
  room.connect(master); room.connect(dly); dly.connect(fb); fb.connect(dly); dly.connect(wet); wet.connect(master);
  const noiseBuf = (() => { const len = ac.sampleRate * 2, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0526; d[i] = (b0 + b1 + b2 + w * .1848) * .25; } return b; })();
  const noise = () => { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = .9 + Math.random() * .2; return s; };
  const bp = (f, q) => { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; return b; };
  const lp = f => { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; return b; };
  const loops = []; const now = () => (api.at != null ? api.at : ac.currentTime);
  function bed() {
    if (crowd) {
      // murmur: two bands of pink noise, breathing slowly
      [[420, .8, .05], [1150, 1.1, .03]].forEach(([f, q, g], i) => { const s = noise(), b = bp(f, q), gn = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
        gn.gain.value = g; lfo.frequency.value = .17 + i * .11; lg.gain.value = g * .45; lfo.connect(lg); lg.connect(gn.gain); s.connect(b); b.connect(gn); gn.connect(master); s.start(); lfo.start(); loops.push(s, lfo); });
    } else {
      // a quiet gym: the air handler's low hum and a faint fluorescent buzz
      const s = noise(), b = lp(140), g = ac.createGain(); g.gain.value = .055; s.connect(b); b.connect(g); g.connect(master); s.start(); loops.push(s);
      const o = ac.createOscillator(), og = ac.createGain(); o.frequency.value = 120; o.type = 'sine'; og.gain.value = .006; o.connect(og); og.connect(master); o.start(); loops.push(o);
    }
  }
  function env(g, t0, a, hold, rel, peak) { g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(peak, t0 + a); g.gain.setValueAtTime(peak, t0 + a + hold); g.gain.exponentialRampToValueAtTime(.0001, t0 + a + hold + rel); }
  const api = {
    ctx: ac, crowd, at: null,
    resume() { if (ac.state === 'suspended') ac.resume().catch(() => {}); },
    cheer(k = 1) {   // a swell of voices and a whistle
      if (!crowd) return; const t0 = now(), s = noise(), b = bp(700, .9), g = ac.createGain();
      b.frequency.setValueAtTime(600, t0); b.frequency.linearRampToValueAtTime(1300, t0 + .35); b.frequency.linearRampToValueAtTime(900, t0 + 2);
      s.connect(b); b.connect(g); g.connect(room); env(g, t0, .18, .6 * k, 1.3, .32 * k); s.start(t0); s.stop(t0 + 2.6);
      if (k > .9) { const o = ac.createOscillator(), og = ac.createGain(), v = ac.createOscillator(), vg = ac.createGain(); o.frequency.value = 2350; v.frequency.value = 7; vg.gain.value = 60; v.connect(vg); vg.connect(o.frequency); o.connect(og); og.connect(room); env(og, t0 + .25, .03, .35, .2, .025); o.start(t0 + .25); v.start(t0 + .25); o.stop(t0 + 1); v.stop(t0 + 1); }
    },
    gasp() {   // a sharp intake, then a falling "ohh" from many voices
      if (!crowd) return; const t0 = now();
      const s = noise(), h = ac.createBiquadFilter(), g = ac.createGain(); h.type = 'highpass'; h.frequency.setValueAtTime(1200, t0); h.frequency.linearRampToValueAtTime(3200, t0 + .22);
      s.connect(h); h.connect(g); g.connect(room); env(g, t0, .08, .06, .18, .22); s.start(t0); s.stop(t0 + .5);
      const f = lp(620), fg = ac.createGain(); f.connect(fg); fg.connect(room); env(fg, t0 + .2, .1, .35, .9, .07);
      for (let i = 0; i < 7; i++) { const o = ac.createOscillator(); o.type = 'sawtooth'; const p = 150 + Math.random() * 140; o.frequency.setValueAtTime(p * 1.12, t0 + .2); o.frequency.exponentialRampToValueAtTime(p * .82, t0 + 1.5); o.connect(f); o.start(t0 + .2); o.stop(t0 + 1.7); }
    },
    ooh() { if (!crowd) return; const t0 = now(), f = lp(560), fg = ac.createGain(); f.connect(fg); fg.connect(room); env(fg, t0, .12, .2, .6, .045);
      for (let i = 0; i < 5; i++) { const o = ac.createOscillator(); o.type = 'sawtooth'; const p = 170 + Math.random() * 110; o.frequency.setValueAtTime(p, t0); o.frequency.linearRampToValueAtTime(p * 1.08, t0 + .3); o.frequency.linearRampToValueAtTime(p * .9, t0 + .9); o.connect(f); o.start(t0); o.stop(t0 + 1); } },
    bounce(k = 1) {   // the ball on the maple: a low thump that rings round an empty gym
      const t0 = now(), o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(140, t0); o.frequency.exponentialRampToValueAtTime(70, t0 + .09);
      o.connect(g); g.connect(room); env(g, t0, .004, 0, .12, .22 * Math.min(1, k)); o.start(t0); o.stop(t0 + .2);
      const s = noise(), b = bp(900, 1.5), ng = ac.createGain(); s.connect(b); b.connect(ng); ng.connect(room); env(ng, t0, .002, 0, .05, .05 * Math.min(1, k)); s.start(t0); s.stop(t0 + .08);
    },
    squeak() { const t0 = now(), o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; const f = 1900 + Math.random() * 900; o.frequency.setValueAtTime(f, t0); o.frequency.linearRampToValueAtTime(f * 1.25, t0 + .07);
      o.connect(g); g.connect(room); env(g, t0, .006, .03, .05, .03); o.start(t0); o.stop(t0 + .12); },
    crash() { const t0 = now(), s = noise(), h = ac.createBiquadFilter(), g = ac.createGain(); h.type = 'highpass'; h.frequency.value = 2500; s.connect(h); h.connect(g); g.connect(room); env(g, t0, .003, .05, .5, .3); s.start(t0); s.stop(t0 + .7);
      for (let i = 0; i < 5; i++) { const o = ac.createOscillator(), og = ac.createGain(), tt = t0 + .03 + Math.random() * .35; o.frequency.value = 3000 + Math.random() * 3000; o.connect(og); og.connect(room); env(og, tt, .002, 0, .08, .03); o.start(tt); o.stop(tt + .12); } },
    setVolume(v, mute) { master.gain.value = mute ? 0 : Math.max(0, Math.min(1, v)) * .9; },
    stop() { loops.forEach(s => { try { s.stop(); } catch (e) {} }); if (!opts.ctx) try { ac.close(); } catch (e) {} }
  };
  bed();
  return api;
}

// break inset (Shun: make the stray-ball -> break -> "!!" readable): a small framed second view of whatever just broke,
// rendered into a corner of the same canvas for ~2 s, so the main camera never has to swing away during live play.
export function makeBreakInset(root) {
  const frame = document.createElement('div'); frame.className = 'cws-inset'; frame.innerHTML = '<b>!!</b>'; root.appendChild(frame);
  const cam = new THREE.PerspectiveCamera(38, 16 / 10, .05, 60);
  let cur = null;
  return {
    show(at, from, t) { cur = { at: at.clone(), from: from.clone(), t0: t }; frame.classList.remove('on'); void frame.offsetWidth; frame.classList.add('on'); },
    active(t) { return cur && t - cur.t0 < 2.2; },
    // call after the main render
    render(renderer, scene, t) {
      if (!cur) return; const u = t - cur.t0; if (u > 2.2) { cur = null; frame.classList.remove('on'); return; }
      const W = renderer.domElement.clientWidth, H = renderer.domElement.clientHeight, w = Math.round(Math.min(W * .3, 360)), h = Math.round(w * .62), x = W - w - 14, y = H - h - Math.round(H * .2);
      frame.style.cssText = `left:${x}px;top:${H - y - h}px;width:${w}px;height:${h}px`;
      const push = Math.min(1, u / 1.6) * .6;   // a slow push-in
      cam.position.copy(cur.from).lerp(cur.at, push * .35); cam.lookAt(cur.at); cam.aspect = w / h; cam.updateProjectionMatrix();
      const ac = renderer.autoClear; renderer.autoClear = false; renderer.setScissorTest(true); renderer.setScissor(x, y, w, h); renderer.setViewport(x, y, w, h);
      renderer.clearDepth(); renderer.render(scene, cam);
      renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.autoClear = ac;
    },
    clear() { cur = null; frame.classList.remove('on'); },
    remove() { frame.remove(); }
  };
}

// v1.28 (Amber: "the stadium should be filled to the brim"): the far stands. Thousands of flat spectators (one draw call)
// painted once into an atlas of 32 anime fans - shirts, skin tones, hair from black to purple, teal, pink, white and blonde,
// afros, spikes, locs, ponytails, buns - facing the ring and bobbing on the GPU (no per-frame work on the CPU at all).
// seats: [{ x, y, z, yaw }], opts.hair: palette. Returns { mesh, update(dt), count }.
export function makeFarCrowd(parent, seats, opts = {}) {
  const COLS = 8, ROWS = 4, CW = 96, CH = 128, cv = document.createElement('canvas'); cv.width = COLS * CW; cv.height = ROWS * CH;
  const g = cv.getContext('2d'), hairs = opts.hair || HAIR;
  let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < COLS * ROWS; k++) {
    const ox = (k % COLS) * CW, oy = Math.floor(k / COLS) * CH, cx = ox + CW / 2;
    const shirt = SHIRTS[Math.floor(rnd() * SHIRTS.length)], skin = SKIN[Math.floor(rnd() * SKIN.length)], hair = hairs[Math.floor(rnd() * hairs.length)];
    const style = ['short', 'afro', 'spiky', 'locs', 'long', 'pony', 'bun', 'bald'][k % 8], arms = rnd() < .45 ? 'up' : rnd() < .5 ? 'clap' : 'down';
    g.lineJoin = g.lineCap = 'round';
    // arms behind the body when raised
    g.strokeStyle = shirt; g.lineWidth = 13;
    if (arms === 'up') { g.beginPath(); g.moveTo(cx - 20, oy + 74); g.lineTo(cx - 30, oy + 30); g.moveTo(cx + 20, oy + 74); g.lineTo(cx + 30, oy + 30); g.stroke();
      g.fillStyle = skin; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * 31, oy + 26, 7, 0, 7); g.fill(); } }
    // torso (shoulders to the seat line)
    g.fillStyle = shirt; g.beginPath(); g.moveTo(cx - 27, oy + 128); g.lineTo(cx - 27, oy + 82); g.quadraticCurveTo(cx - 26, oy + 68, cx, oy + 68); g.quadraticCurveTo(cx + 26, oy + 68, cx + 27, oy + 82); g.lineTo(cx + 27, oy + 128); g.fill();
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(cx - 27, oy + 112, 54, 16);
    if (arms === 'clap') { g.fillStyle = skin; g.beginPath(); g.arc(cx, oy + 90, 8, 0, 7); g.fill(); }
    // neck and head
    g.fillStyle = skin; g.fillRect(cx - 6, oy + 58, 12, 12); g.beginPath(); g.ellipse(cx, oy + 46, 16, 19, 0, 0, 7); g.fill();
    // hair
    g.fillStyle = hair; g.strokeStyle = hair;
    if (style === 'afro') { g.beginPath(); g.arc(cx, oy + 36, 25, 0, 7); g.fill(); g.fillStyle = skin; g.beginPath(); g.ellipse(cx, oy + 50, 13, 14, 0, 0, 7); g.fill(); }
    else if (style === 'spiky') { g.beginPath(); g.moveTo(cx - 19, oy + 44); for (let s = 0; s <= 6; s++) { const x = cx - 19 + s * 6.3; g.lineTo(x, oy + (s % 2 ? 14 : 30)); } g.lineTo(cx + 19, oy + 44); g.closePath(); g.fill(); }
    else if (style === 'locs') { g.lineWidth = 5; for (let s = -3; s <= 3; s++) { g.beginPath(); g.moveTo(cx + s * 5, oy + 30); g.lineTo(cx + s * 7.5, oy + 70 + Math.abs(s) * 2); g.stroke(); } g.beginPath(); g.ellipse(cx, oy + 34, 18, 11, 0, Math.PI, 0); g.fill(); }
    else if (style === 'long') { g.beginPath(); g.ellipse(cx, oy + 36, 19, 13, 0, Math.PI, 0); g.fill(); g.fillRect(cx - 19, oy + 36, 7, 34); g.fillRect(cx + 12, oy + 36, 7, 34); }
    else if (style === 'pony') { g.beginPath(); g.ellipse(cx, oy + 36, 18, 12, 0, Math.PI, 0); g.fill(); g.lineWidth = 8; g.beginPath(); g.moveTo(cx + 14, oy + 32); g.quadraticCurveTo(cx + 30, oy + 40, cx + 24, oy + 64); g.stroke(); }
    else if (style === 'bun') { g.beginPath(); g.ellipse(cx, oy + 36, 18, 12, 0, Math.PI, 0); g.fill(); g.beginPath(); g.arc(cx, oy + 20, 9, 0, 7); g.fill(); }
    else if (style === 'short') { g.beginPath(); g.ellipse(cx, oy + 37, 18, 12, 0, Math.PI, 0); g.fill(); }
    // a simple anime face: two eyes and a mouth (no named character)
    g.fillStyle = '#1a1012'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 6.5, oy + 47, 2.6, 3.6, 0, 0, 7); g.fill(); }
    g.strokeStyle = '#5a1a1e'; g.lineWidth = 2; g.beginPath(); g.arc(cx, oy + 53, 4, .2, Math.PI - .2); g.stroke();
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const n = seats.length, geo = new THREE.PlaneGeometry(.62, .83); geo.translate(0, .41, 0);
  const cell = new Float32Array(n), ph = new Float32Array(n);
  seats.forEach((s, i) => { cell[i] = (i * 13 + (i >> 3) * 5) % (COLS * ROWS); ph[i] = Math.random() * 6.283; });
  geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 1)); geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1));
  const uT = { value: 0 };
  const mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: .5, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = uT;
    sh.vertexShader = 'attribute float aCell; attribute float aPh; uniform float uT;\n' + sh.vertexShader
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n  vMapUv = vMapUv / vec2(${COLS}.0, ${ROWS}.0) + vec2(mod(aCell, ${COLS}.0), ${ROWS - 1}.0 - floor(aCell / ${COLS}.0)) / vec2(${COLS}.0, ${ROWS}.0);`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed.y += abs(sin(uT * (2.6 + fract(aPh) * 2.2) + aPh)) * .09 * step(0.35, fract(aPh * 3.7));');
  };
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; mesh.name = 'farCrowd';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  seats.forEach((s, i) => { const k = .9 + ((i * 31) % 23) / 100; m4.compose(v.set(s.x, s.y, s.z), q.setFromAxisAngle(Y, s.yaw), sc.set(k, k, k)); mesh.setMatrixAt(i, m4); });
  parent.add(mesh);
  return { mesh, count: n, update(dt) { uT.value += dt; } };
}
