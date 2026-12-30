// Calamity Sports shared pieces (v1.09): rigs on court, hands, props held in hand, input, simple HUD helpers.
// Sports reuse the fighters' approved rigs (same GLB, same height, same proportions); each sport has its own movement,
// poses and rules. Weapons are hidden; sport props (racket, ball) are attached here.
import * as THREE from 'three';
import { pixelRatioFor, applyShadows, sportsTier } from '../perf.js';
import { buildFighterModel, lookFor } from '../characters3d.js';
import { FaceRig } from '../faceRig.js';
import { meshIndexReady, glbEntry, loadGLB, attachGLB, updateGLB } from '../mesh3d.js';
import { applyTeamColor } from '../teamcolor.js';
import { guardArms } from '../armGuard.js';
import { SecondaryRig, physicsReady, settings as secondarySettings } from '../secondary.js';
import { attachAdultClothFollow } from '../adultCloth.js';
import { attachSemudaAdultMotion, updateSemudaAdultMotion } from '../semudaAdultMotion.js';
import { POSES, applyPose, lerpPose } from '../poses.js';
import { AnimGraph, LIB, loadLibrary, loadSource } from '../animlib.js';

export { THREE, POSES, applyPose, lerpPose, meshIndexReady, updateGLB, lookFor };

// v1.57 outfits picked on a select screen: fits[side][fighter] = the model to wear; everyone else keeps the team kit
let FITS = null; export function setFits(f) { FITS = f || null; } export const fitOf = (id, side) => (FITS && FITS[side] && FITS[side][id]) || null;
export function makeAthlete(scene, id, side, glbId = fitOf(id, side)) {
  const L = lookFor(id), model = buildFighterModel(id, 0); model.visible = false; scene.add(model);
  const H = (L.h || 170) / 100;
  return { id, glbId: glbId || id, side, model, L, H, name: (id.startsWith('danpen_') ? id.slice(7) : id.replace(/_.*/, '')).toUpperCase(), p: new THREE.Vector3(), v: new THREE.Vector3(), y: 0, vy: 0, yaw: 0, ready: false,
    pose: lerpPose(POSES.stance, POSES.stance, 0) };
}
export function loadAthlete(a) {
  const gid = a.glbId || a.id, e = glbEntry(gid);   // glbId: an alternate outfit (Semuda's ponytail) on the same character
  if (!e) { a.ready = true; a.noRig = true; a.model.visible = true; return Promise.resolve(); }
  warmLocomotion();
  return loadGLB(gid, e, 10).then(g => {
    attachGLB(a.model, g, e, a.H); hideWeapons(a);
    // v1.28 four-team sports fits: wear the team colour (a.teamColor, or red for side 0 / blue for side 1 like the soccer kits)
    if (e.teamVariants) applyTeamColor(a.model, a.id, a.teamColor || (a.side === 1 ? 'blue' : 'red'));
    a.ready = true; a.model.visible = true; })
    .catch(err => { console.error('[sports] rig failed', a.id, err); a.ready = true; a.noRig = true; a.model.visible = true; });
}
export function hideWeapons(a) {
  const rig = a.model.userData.rig; [...(rig.weapons || []), ...(rig.sheathed || [])].forEach(w => { w.visible = false; w.traverse(o => o.visible = false); });
  a.model.traverse(o => { if (/weapon|blade|club|sword|staff|scythe|gun|bo$/i.test(o.name || '')) o.visible = false; });
}
export function boneOf(a, key) { const G = a.model.userData.glb; return (G && G.B && G.B[key]) || a.model.userData.rig.all[key]; }
export function handWorld(a, side = 'R', out = new THREE.Vector3()) { return boneOf(a, 'hand' + side).getWorldPosition(out); }
export function poseAthlete(a, pose, alpha = .35, free = false) {
  applyPose(a.model.userData.rig, pose, alpha, a.H / 1.78);
  a.model.position.set(a.p.x, a.y, a.p.z); a.model.rotation.y = a.yaw;
  a.model.updateMatrixWorld(true); locomote(a, free);
}
// v1.11 real run/walk cycles (Action Adventure Pack) for athletes moving freely: no ball in hand, not shooting or swinging,
// on the ground and heading where they face. The clip plays at the athlete's actual speed so feet plant; anything else
// (dribbling, shooting, shuffling on defence, swings, whoops) stays on the procedural sport poses, with a crossfade between.
// Clip reference speeds come from the pack's own root travel: running 4.75 m/s, walking 1.8 m/s.
let warm = null;
export function warmLocomotion() {   // load the run/walk takes with the rigs, so the first sprint already has them
  return warm || (warm = loadLibrary().then(() => Promise.all(['adv_running', 'adv_walking'].map(k => LIB.man.clips[k] && loadSource(LIB.man.clips[k].src)))));
}
// v1.46 the same faces as in the fights: they blink, cheer when they win and wince when they miss
function faces(a) {
  const G = a.model.userData.glb; if (a.faceG !== G) { a.faceG = G; const F = new FaceRig(G.g, a.id); a.face = F.active ? F : null; }
  if (a.face) a.face.update(FT, { state: a.whoopsAt != null ? 'hit' : Math.hypot(a.v.x, a.v.z) > 4 ? 'block' : 'stand' }, { win: !!a.celebrating });
}
// v1.47 the real time since the last picture: these takes used to assume 60 pictures a second, so on a phone at 30 every walk and run played at half speed and the feet slid
let FT = 1 / 60; export const frameTime = dt => { FT = Math.min(.1, Math.max(.001, dt || 1 / 60)); }; export const lastFrame = () => FT;
// v1.47 the walk or the run, at the pace this body really covers ground: a twelve-year-old takes more steps than Mammon at the same speed
export function gait(a, spd) {
  const k = Math.max(.72, (a.H || 1.78) / 1.78); a.running = a.running ? spd > 2.3 : spd > 2.9;
  return a.running ? { state: 'run', clip: 'adv_running', rate: Math.min(1.9, Math.max(.62, spd / (4.75 * k))) } : { state: 'walk', clip: 'adv_walking', rate: Math.min(1.9, Math.max(.5, spd / (1.8 * k))) };
}
export function locomote(a, free) {
  if (!a.model.userData.glb) return;
  faces(a);
  // v1.12 the winner dances (the take loads on demand - ~0.5 s of procedural pose first on a cold cache)
  // when the match is decided (hip-hop / b-boy takes - Calamity Sports victories only)
  if (a.celebrating) { (a.cele || (a.cele = new AnimGraph(a.model, 'sports_celebrate', {}))).update({ state: 'stand' }, FT, null, { state: 'victory', curl: 'relaxed' }); return; }
  const spd = Math.hypot(a.v.x, a.v.z), fwd = spd > .01 ? (a.v.x * Math.sin(a.yaw) + a.v.z * Math.cos(a.yaw)) / spd : 0;
  const ok = free && a.y === 0 && a.whoopsAt == null && a.huffAt == null;
  const go = ok && spd > .45 && fwd > (spd > 2.6 ? .1 : .55);   // v1.47 at speed they run, never slide sideways
  // v1.28 (Amber: "they should still walk and run, not just be dragged left and right"): moving sideways while facing the
  // play is a side shuffle (the goalkeeper side-step take, scrubbed forward or backward with the direction of travel);
  // moving away from the way they face is a backpedal (the walk played in reverse)
  const lat = spd > .01 ? (a.v.x * Math.cos(a.yaw) - a.v.z * Math.sin(a.yaw)) : 0;
  const shuffle = ok && !go && spd > .7 && Math.abs(lat) > spd * .6, back = ok && !go && !shuffle && spd > .7 && fwd < -.6;
  if (!go && !shuffle && !back && !a.anim) { updateGLB(a.model); return; }
  const anim = a.anim || (a.anim = new AnimGraph(a.model, 'sports_move', {}));
  if (shuffle || back) {
    const st = shuffle ? 'shuffle' : 'walk', C = LIB.man.clips[(LIB.man.sets.sports_move || {})[st]], dur = (C && C.dur) || (shuffle ? .9 : 1.1);
    a.locoT = (a.locoT || 0) + FT * (shuffle ? Math.sign(lat) * Math.min(1.7, Math.max(.7, Math.abs(lat) / 2.2)) : -Math.min(1.4, Math.max(.6, spd / 1.8)));
    const d = anim.durOf ? anim.durOf(st) : 0, D = d || dur, t = ((a.locoT % D) + D) % D;
    anim.update({ state: 'stand' }, FT, null, { state: st, time: t, curl: 'relaxed' }); return;
  }
  const g = go ? gait(a, spd) : null, st = g ? g.state : 'sport_pose', rate = g ? g.rate : 1;
  anim.update({ state: 'stand' }, FT, null, { state: st, rate, procedural: !go, curl: 'relaxed' });
}

// a racket that follows the right hand bone every frame (not parented to the skinned bone, so the GLB's scale can't skew it)
export function makeRacket(scene, color = '#e8e2d6') {
  const g = new THREE.Group();
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(.016, .018, .2, 8), new THREE.MeshStandardMaterial({ color: '#222', roughness: .8 })); grip.position.y = .1; g.add(grip);
  const throat = new THREE.Mesh(new THREE.CylinderGeometry(.01, .012, .12, 6), new THREE.MeshStandardMaterial({ color, metalness: .3, roughness: .4 })); throat.position.y = .25; g.add(throat);
  const head = new THREE.Mesh(new THREE.TorusGeometry(.13, .011, 8, 28), new THREE.MeshStandardMaterial({ color, metalness: .3, roughness: .4 })); head.scale.set(.8, 1.05, 1); head.position.y = .44; g.add(head);
  const strings = new THREE.Mesh(new THREE.CircleGeometry(.125, 20), new THREE.MeshBasicMaterial({ color: '#f4f0e6', transparent: true, opacity: .35, side: THREE.DoubleSide, wireframe: true }));
  strings.scale.set(.8, 1.05, 1); strings.position.y = .44; g.add(strings);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(g); return g;
}
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _u = new THREE.Vector3();
export function followHand(a, prop, side = 'R') {
  const hand = boneOf(a, 'hand' + side); hand.updateMatrixWorld(true);
  hand.getWorldPosition(prop.position); hand.getWorldQuaternion(_q);
  // point the racket along the forearm direction, out past the fist
  const fa = boneOf(a, 'fa' + side); fa.getWorldPosition(_u); _v.copy(prop.position).sub(_u).normalize();
  prop.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _v);
  prop.position.addScaledVector(_v, .04);
}

export function readKeys(ctx) {
  const K = ctx.keys, P = ctx.pressed, R = ctx.released;
  let x = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0);
  let z = (K.has('s') || K.has('arrowdown') ? 1 : 0) - (K.has('w') || K.has('arrowup') ? 1 : 0);
  let a = K.has('j') || K.has(' '), aDown = P.has('j') || P.has(' '), aUp = R.has('j') || R.has(' ');
  let b = K.has('k'), bDown = P.has('k'), run = K.has('shift');
  const pad = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
  if (pad) {
    const ax = pad.axes[0] || 0, az = pad.axes[1] || 0; if (Math.hypot(ax, az) > .25) { x = ax; z = az; }
    const bt = i => !!(pad.buttons[i] && pad.buttons[i].pressed), was = ctx.padPrev || {}, now = { a: bt(0), b: bt(2), rb: bt(5) };
    if (now.a) a = true; if (now.a && !was.a) aDown = true; if (!now.a && was.a) aUp = true;
    if (now.b) b = true; if (now.b && !was.b) bDown = true; if (now.rb) run = true; ctx.padPrev = now;
  }
  const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; }
  return { x, z, a, aDown, aUp, b, bDown, run };
}

export function makeRenderer(root) {
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(pixelRatioFor(sportsTier())); applyShadows(r, null, sportsTier());
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  root.innerHTML = ''; root.appendChild(r.domElement); return r;
}
export const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent.appendChild(e); return e; };

// ---------------------------------------------------------------------------------------------------------------- v1.10
// Living venues (Amber: "realistic movement and reaction ... like breaking a light or window if you hit too hard and it
// stays broken"). A small world-physics layer every sport can use:
//   env.glass(mesh)  - cracks on a hard hit, shatters on the next one (shards fall and stay on the floor)
//   env.light(mesh)  - a light fixture: pops, sparks, goes dark and stays dark
//   env.prop(mesh)   - loose furniture (chairs, coolers, ball racks): knocked by a fast ball or a body, tumbles, stays put
//   env.hitBall(pos, vel, r) -> true if the ball struck something (and bounced); env.push(pos, radius, vel) for bodies
//   env.update(dt)   - shards, tumbling props
// Everything broken stays broken for the rest of the match (until env.reset()).
export function makeEnv(scene) {
  const items = [], shards = [], box = new THREE.Box3(), v = new THREE.Vector3(), G2 = 9.8;
  const shardM = new THREE.MeshStandardMaterial({ color: '#d8ecff', transparent: true, opacity: .75, roughness: .05, metalness: .1, side: THREE.DoubleSide });
  const shardG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(.07, .02, 0), new THREE.Vector3(.02, .09, 0)]); shardG.computeVertexNormals();
  function crackTex() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.4;
    const cx = 128 + (Math.random() - .5) * 60, cy = 128 + (Math.random() - .5) * 60;
    for (let i = 0; i < 14; i++) { let x = cx, y = cy, a = Math.random() * Math.PI * 2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { a += (Math.random() - .5) * .7; x += Math.cos(a) * 22; y += Math.sin(a) * 22; g.lineTo(x, y); } g.stroke(); }
    for (let r = 18; r < 90; r += 24) { g.beginPath(); for (let k = 0; k <= 20; k++) { const a = k / 20 * Math.PI * 2, rr = r * (.8 + Math.random() * .4); g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.stroke(); }
    const t = new THREE.CanvasTexture(c); return t;
  }
  function burst(at, n, color, speed = 3) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(shardG, color ? new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide }) : shardM);
      m.position.copy(at); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); scene.add(m);
      shards.push({ m, v: new THREE.Vector3((Math.random() - .5) * speed, Math.random() * speed * .6, (Math.random() - .5) * speed), w: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9), rest: false });
    }
    if (shards.length > 400) shards.splice(0, shards.length - 400).forEach(s => scene.remove(s.m));
  }
  function add(mesh, kind, o = {}) { const it = { mesh, kind, hp: o.hp ?? 2, min: o.min ?? 8, state: 'ok', v: new THREE.Vector3(), w: new THREE.Vector3(), onBreak: o.onBreak, mass: o.mass ?? 1, h0: null,
    o0: { hp: o.hp ?? 2, pos: mesh.position.clone(), rot: mesh.rotation.clone(), mat: mesh.material, lamp: null } }; items.push(it); return it; }
  // v1.28 rematch: everything goes back as it was (glass whole, lights on, furniture where it stood, no shards)
  function reset() {
    shards.forEach(s => scene.remove(s.m)); shards.length = 0;
    for (const it of items) {
      it.state = 'ok'; it.hp = it.o0.hp; it.v.set(0, 0, 0); it.w.set(0, 0, 0); it.mesh.visible = true; it.mesh.position.copy(it.o0.pos); it.mesh.rotation.copy(it.o0.rot);
      if (it.mesh.material !== it.o0.mat) it.mesh.material = it.o0.mat;
      if (it.crack) { scene.remove(it.crack); it.crack = null; }
      if (it.lamp && it.lampI != null) it.lamp.intensity = it.lampI;
    }
  }
  function damage(it, speed, at, dir) {
    if (it.kind === 'prop') {
      // knocked: velocity from the hit, spin, and it tumbles until it settles where it lands
      it.v.addScaledVector(dir, Math.min(6, speed * .45 / it.mass)); it.v.y += Math.min(2.5, speed * .12 / it.mass); it.w.set((Math.random() - .5) * 8, (Math.random() - .5) * 4, (Math.random() - .5) * 8); it.state = 'moving'; return;
    }
    if (speed < it.min || it.state === 'broken') return;
    it.hp -= speed >= it.min * 1.6 ? 2 : 1;
    if (it.kind === 'glass') {
      if (it.hp > 0 && it.state === 'ok') { it.state = 'cracked'; const ct = crackTex(); const ov = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false, side: THREE.DoubleSide })); it.mesh.updateMatrixWorld(); box.setFromObject(it.mesh); box.getSize(v); ov.scale.set(Math.max(v.x, v.z, .4), Math.max(v.y, .4), 1); ov.position.copy(at); ov.quaternion.copy(it.mesh.getWorldQuaternion(new THREE.Quaternion())); ov.translateZ(.02); scene.add(ov); it.crack = ov; }
      else if (it.hp <= 0) { it.state = 'broken'; it.mesh.visible = false; if (it.crack) it.crack.visible = false; burst(at, 36); }
    } else if (it.kind === 'light') {
      if (it.hp <= 0) { it.state = 'broken'; if (it.mesh.material) { it.mesh.material = it.mesh.material.clone(); it.mesh.material.color && it.mesh.material.color.set('#2a2a2e'); } if (it.lamp) it.lamp.intensity = 0; burst(at, 18, '#f4f0e0', 2.4); burst(at, 8, '#ffcf6a', 4); }
    }
    it.onBreak && it.state === 'broken' && it.onBreak(it);
    if (api.onBreak && (it.state === 'broken' || it.state === 'cracked')) api.onBreak(it, at);
  }
  function hitBall(p, vel, r) {
    const speed = vel.length(); let hit = false;
    for (const it of items) {
      if (it.state === 'broken' && it.kind !== 'prop') continue;
      it.mesh.updateMatrixWorld(); box.setFromObject(it.mesh).expandByScalar(r);
      if (!box.containsPoint(p)) continue;
      // bounce off the face we came through (largest penetration axis), then damage / knock
      const c = box.getCenter(v), sz = box.getSize(new THREE.Vector3()), d = p.clone().sub(c);
      const ax = ['x', 'y', 'z'].reduce((best, a) => (Math.abs(d[a]) / sz[a] > Math.abs(d[best]) / sz[best] ? a : best), 'x');
      if (it.kind === 'prop') { damage(it, speed, p, vel.clone().normalize()); vel.multiplyScalar(.55); hit = true; continue; }
      if (Math.sign(vel[ax]) !== Math.sign(d[ax])) vel[ax] *= -.45;
      p[ax] = c[ax] + Math.sign(d[ax]) * (sz[ax] / 2 + .001);
      damage(it, speed, p.clone(), vel.clone().normalize()); hit = true;
    }
    return hit;
  }
  function push(p, radius, vel) {
    for (const it of items) { if (it.kind !== 'prop') continue; it.mesh.updateMatrixWorld(); box.setFromObject(it.mesh).expandByScalar(radius); if (box.containsPoint(v.set(p.x, Math.min(p.y + .5, box.max.y - .01), p.z)) && vel.length() > 1.2) damage(it, vel.length() * 1.4, p, vel.clone().setY(0).normalize()); }
  }
  function update(dt) {
    for (const s of shards) { if (s.rest) continue; s.v.y -= G2 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.w.x * dt; s.m.rotation.y += s.w.y * dt; if (s.m.position.y < .01) { s.m.position.y = .005; s.m.rotation.set(-Math.PI / 2, 0, Math.random() * 6); s.rest = true; } }
    for (const it of items) {
      if (it.kind !== 'prop' || it.state !== 'moving') continue;
      const m = it.mesh; if (it.h0 == null) { box.setFromObject(m); it.h0 = m.position.y - box.min.y; }
      it.v.y -= G2 * dt; m.position.addScaledVector(it.v, dt); m.rotation.x += it.w.x * dt; m.rotation.z += it.w.z * dt; m.rotation.y += it.w.y * dt;
      const floorY = it.h0 * .55;
      if (m.position.y < floorY) { m.position.y = floorY; it.v.y *= -.25; it.v.x *= .6; it.v.z *= .6; it.w.multiplyScalar(.6); if (it.v.length() < .3 && it.w.length() < .6) { it.state = 'down'; it.v.set(0, 0, 0); } }
    }
  }
  const api = { glass: (m, o) => add(m, 'glass', o), light: (m, o) => add(m, 'light', o), prop: (m, o) => add(m, 'prop', o), hitBall, push, update, burst, reset, items, onBreak: null };
  return api;
}

// "Whoops!" reaction (Amber: a giant !! by the player and a shocked whoopsie face). The fighters' 3D models have no face
// rig, so the shock is told the anime way: a big !! over the head, manga shock lines, a sweat drop, and the body does it -
// hands fly to the head, shoulders up, a little lean back. Timed on the sport's sim clock (t), so it lasts 1.6 s at any fps.
const WHOOPS_LEN = 1.6;
export function whoops(a, root, t) {
  a.whoopsAt = t;
  if (!a.whoopsEl) {
    const e = el('div', 'cw-whoops', root); el('b', '', e, '!!'); el('i', 'lines', e); el('i', 'drop', e); a.whoopsEl = e;
  }
  const e = a.whoopsEl; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on');
}
function whoopsK(a, t) {
  if (a.whoopsAt == null) return 0; const u = t - a.whoopsAt;
  if (u < 0 || u > WHOOPS_LEN) { a.whoopsAt = null; if (a.whoopsEl) a.whoopsEl.classList.remove('on'); return 0; }
  return Math.min(1, u / .12) * Math.min(1, (WHOOPS_LEN - u) / .35);
}
export function whoopsPose(a, p, t) {
  const k = whoopsK(a, t); if (!k) return p;
  const mix = (j, v) => { p[j] = p[j].map((x, i) => x + (v[i] - x) * k); };
  mix('uaL', [-2.2, 0, .05]); mix('faL', [-2.25, 0, 0]); mix('uaR', [-2.2, 0, -.05]); mix('faR', [-2.25, 0, 0]);   // hands to the head
  mix('spine', [-.18, 0, 0]); mix('head', [-.2, 0, 0]); p.hy += .04 * k;
  return p;
}
// v1.28 the huff (Amber: "they clearly get mad - cross their arms and stomp"; Shun: a planted step, a weight shift, the
// shoulders rise and drop with the exhale, a flick of the racket, no long pose hold). 1.3 s on the sport's clock:
//   0-.3  one planted stamp of the right foot, weight drops onto it
//   .2-.85 arms fold below the chest; shoulders come up (.35-.55) and drop with the exhale (.55-.85), head shakes
//   .85-1.3 the arms let go - the racket arm flicks down and out - and the sulky look away fades back into play
const HUFF_LEN = 1.3;
export function huff(a, root, t) {
  if (!a || a.celebrating) return; a.huffAt = t; a.whoopsAt = null;
  if (!a.huffEl) { const e = el('div', 'cw-huff', root); el('b', '', e, '\u{1F4A2}'); a.huffEl = e; }
  const e = a.huffEl; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on');
}
export function huffPose(a, p, t) {
  if (a.huffAt == null) return p; const u = t - a.huffAt;
  if (u < 0 || u > HUFF_LEN) { a.huffAt = null; if (a.huffEl) a.huffEl.classList.remove('on'); return p; }
  const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x), win = (a0, a1, b0, b1) => ease((u - a0) / (a1 - a0)) * (1 - ease((u - b0) / (b1 - b0)));
  const mixW = (j, v, w) => { if (p[j]) p[j] = p[j].map((x, i) => x + (v[i] - x) * w); };
  const O = (typeof window !== 'undefined' && window.__huff) || {};   // (QA hook for tuning)
  // the stamp: knee up, slam down, weight onto it
  const st = u < .3 ? Math.sin(Math.min(1, u / .3) * Math.PI) : 0, wt = win(.12, .3, .9, 1.25);
  mixW('thR', [-.15 - .7 * st, 0, -.1], Math.max(st, wt * .6)); mixW('shR', [.15 + .95 * st, 0, 0], Math.max(st, wt * .6));
  if (p.hips) p.hips[2] = (p.hips[2] || 0) - .1 * wt; p.hy -= .03 * wt;
  // arms folded below the chest
  const fold = win(.18, .36, .82, 1.0);
  mixW('uaL', O.uaL || [-.3, -1.2, -.2], fold); mixW('faL', O.faL || [-1.75, 0, 0], fold); mixW('uaR', O.uaR || [-.3, 1.2, .2], fold); mixW('faR', O.faR || [-1.75, 0, 0], fold);
  // shoulders up, then down with the exhale
  const rise = win(.35, .5, .55, .85), drop = win(.55, .75, .95, 1.25);
  mixW('chest', [-.18 * rise + .16 * drop, 0, 0], Math.max(rise, drop)); if (p.uaL) p.uaL[2] -= .12 * rise; if (p.uaR) p.uaR[2] += .12 * rise;
  // the head: a shake through the stamp, then a look away
  const shake = u < .7 ? Math.sin(u * 24) * .22 * ease(u / .15) : 0, away = win(.7, .9, 1.05, 1.3);
  mixW('head', [-.1 + .12 * drop, shake + .4 * away, 0], Math.max(.6 * ease(u / .15), away));
  // racket flick as the arms let go
  const flick = win(.85, .98, 1.05, 1.3); mixW('uaR', [-.6, 0, -.35], flick); mixW('faR', [-.2, 0, 0], flick);
  return p;
}
const _wv = new THREE.Vector3();
export function placeWhoops(a, camera, root) {
  if (a.huffEl && a.huffAt != null) { const v = _wv.set(a.p.x, (a.y || 0) + a.H * 1.05, a.p.z).project(camera);
    a.huffEl.style.left = ((v.x * .5 + .5) * root.clientWidth) + 'px'; a.huffEl.style.top = ((-v.y * .5 + .5) * root.clientHeight) + 'px'; }
  if (!a.whoopsEl || a.whoopsAt == null) return;
  const v = _wv.set(a.p.x, (a.y || 0) + a.H * 1.02, a.p.z).project(camera);
  a.whoopsEl.style.left = ((v.x * .5 + .5) * root.clientWidth) + 'px'; a.whoopsEl.style.top = ((-v.y * .5 + .5) * root.clientHeight) + 'px';
}

// v1.28 hair / cloth physics outside fights (Dance Studio, Dance Battles): the same SecondaryRig and age-gated adapters the
// fight renderer runs, built once per loaded model. Call after the body pose each frame.
const _secF = { y: 0, state: 'stand', poseDriven: true };
export function stepSecondary(a, dt) {
  const G = a.model.userData.glb; if (!G || !G.g) return;
  if (!a.sec) { if (a.secPending) return; a.secPending = true;
    physicsReady.then(() => { a.sec = new SecondaryRig(a.id, G.g, G.B, a.H); a.cloth = attachAdultClothFollow(a.id, G.g); a.semCloth = a.sec.active ? attachSemudaAdultMotion(a.id, G, a.sec) : null; });
    return; }
  if (a.sec.active) a.sec.update(dt);
  if (a.cloth) a.cloth.update();
  if (a.semCloth) { _secF.y = a.y || 0; updateSemudaAdultMotion(a.semCloth, _secF, dt); }
}

// Ball sports did not tick SecondaryRig. Run only authored full-loc motion here:
// keep unrelated cloth/body/legacy-hair behavior unchanged on the courts.
export function stepCourtLocs(a, dt) {
  const G=a.model.userData.glb;
  // v1.58 the four confirmed adult women keep the chest spring they have in fights (engine3d/bounce.js); the age gate is in SecondaryRig
  if (G?.g && dt>0) {
    if (a._bounceModel!==G) { a._bounceModel=G; a._bounce=null; let has=false; G.g.traverse(b=>{ if(b.isBone && b.userData.CW_Bounce) has=true; });
      if (has) physicsReady.then(()=>{ if(a._bounceModel===G) a._bounce=new SecondaryRig(a.id,G.g,G.B,a.H).bounce; }); }
    guardArms(a.model, a.id);
    if (a._bounce) a._bounce.update(dt,secondarySettings.intensity);
  }
  if (!G?.g || dt<=0 || !['rikku','shanti','nico','mani','rai'].includes(a.id)) return;   // v1.28.11 scoped like Shun's rebased runtime
  if (a._courtLocModel!==G) {
    a._courtLocModel=G; a._courtLocRig=null;
    let found=false; G.g.traverse(b=>{ if(b.isBone && /^SM_(?:Hair_(?:TrueLoc_|MichelleStrand_)|Band_Tail)/i.test(b.name)) found=true; });
    if (!found) return;
    physicsReady.then(()=>{
      if(a._courtLocModel!==G) return;
      const rig=new SecondaryRig(a.id,G.g,G.B,a.H);
      if(rig.fullReviewedLocs||rig.band) a._courtLocRig=rig;   // v1.51 Rai's headband too
    });
  }
  if(a._courtLocRig&&a._courtLocRig.band) a._courtLocRig.stepBand(dt);
  else if(a._courtLocRig){
    if(secondarySettings.intensity<=0) a._courtLocRig.locMotion.reset();
    else a._courtLocRig.locMotion.step(dt,secondarySettings.intensity);
  }
}
