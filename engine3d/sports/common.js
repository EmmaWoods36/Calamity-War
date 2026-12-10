// Calamity Sports shared pieces (v1.09): rigs on court, hands, props held in hand, input, simple HUD helpers.
// Sports reuse the fighters' approved rigs (same GLB, same height, same proportions); each sport has its own movement,
// poses and rules. Weapons are hidden; sport props (racket, ball) are attached here.
import * as THREE from 'three';
import { buildFighterModel, lookFor } from '../characters3d.js';
import { meshIndexReady, glbEntry, loadGLB, attachGLB, updateGLB } from '../mesh3d.js';
import { POSES, applyPose, lerpPose } from '../poses.js';

export { THREE, POSES, applyPose, lerpPose, meshIndexReady, updateGLB, lookFor };

export function makeAthlete(scene, id, side) {
  const L = lookFor(id), model = buildFighterModel(id, 0); model.visible = false; scene.add(model);
  const H = (L.h || 170) / 100;
  return { id, side, model, L, H, name: id.replace(/_.*/, '').toUpperCase(), p: new THREE.Vector3(), v: new THREE.Vector3(), y: 0, vy: 0, yaw: 0, ready: false,
    pose: lerpPose(POSES.stance, POSES.stance, 0) };
}
export function loadAthlete(a) {
  const e = glbEntry(a.id);
  if (!e) { a.ready = true; a.noRig = true; a.model.visible = true; return Promise.resolve(); }
  return loadGLB(a.id, e, 10).then(g => { attachGLB(a.model, g, e, a.H); hideWeapons(a); a.ready = true; a.model.visible = true; })
    .catch(err => { console.error('[sports] rig failed', a.id, err); a.ready = true; a.noRig = true; a.model.visible = true; });
}
export function hideWeapons(a) {
  const rig = a.model.userData.rig; (rig.weapons || []).forEach(w => { w.visible = false; w.traverse(o => o.visible = false); });
  a.model.traverse(o => { if (/weapon|blade|club|sword|staff|scythe|gun|bo$/i.test(o.name || '')) o.visible = false; });
}
export function boneOf(a, key) { const G = a.model.userData.glb; return (G && G.B && G.B[key]) || a.model.userData.rig.all[key]; }
export function handWorld(a, side = 'R', out = new THREE.Vector3()) { return boneOf(a, 'hand' + side).getWorldPosition(out); }
export function poseAthlete(a, pose, alpha = .35) {
  applyPose(a.model.userData.rig, pose, alpha, a.H / 1.78);
  a.model.position.set(a.p.x, a.y, a.p.z); a.model.rotation.y = a.yaw;
  a.model.updateMatrixWorld(true); if (a.model.userData.glb) updateGLB(a.model);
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
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  root.innerHTML = ''; root.appendChild(r.domElement); return r;
}
export const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent.appendChild(e); return e; };
