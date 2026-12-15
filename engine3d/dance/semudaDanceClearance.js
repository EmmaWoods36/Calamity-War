// Hip-Hop 3 correction, only on the tested loose-loc Semuda staging form.
// This is a sampled animation-space offset; it does not do live raycasts, move her torso,
// touch any hand/finger tracks, or change the actor's skeleton and original hair.
// Verified against the exact staged weights and source hip_hop_dancing_2 FBX.
import * as THREE from 'three';

const stageTag = 'loose_motion_review_v1';
const clipId = 'hip_hop_dancing_2';
const tags = new WeakMap();
const axis = new THREE.Vector3(), parentQ = new THREE.Quaternion(), dq = new THREE.Quaternion();
const RAD = Math.PI / 18000;

// 30 Hz samples; (upper arm, forearm), hundredths of a degree in chest space.
// Real source time, not clock elapsed, so Studio playback speed doesn't shift the fix.
const curve = new Int16Array([
0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,1,9,3,34,12,101,36,244,90,488,187,815,323,1168,477,1474,613,1698,710,1847,763,1944,785,2006,786,2032,771,2019,744,1965,711,1886,689,1811,689,1774,711,1790,743,1850,767,1920,773,1960,753,1927,698,1779,603,1500,472,1121,328,723,197,393,101,178,43,66,15,20,4,5,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,8,2,28,8,84,24,203,62,406,131,677,235,964,365,1205,500,1361,614,1433,686,1443,706,1411,678,1361,615,1318,542,1306,478,1326,434,1353,406,1342,382,1249,347,1057,292,791,219,509,143,276,78,124,36,46,13,14,4,3,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0
]);

function hasTarget(g) {
  if (!tags.has(g)) {
    let marked = false;
    g.traverse(node => { if (node.isBone && node.userData?.semudaStageRig === stageTag) marked = true; });
    tags.set(g, marked);
  }
  return tags.get(g);
}

function addWorldTurn(bone, radians) {
  if (Math.abs(radians) < 1e-6) return;
  bone.parent.getWorldQuaternion(parentQ);
  axis.applyQuaternion(parentQ.invert());
  dq.setFromAxisAngle(axis, radians);
  bone.quaternion.premultiply(dq);
  bone.updateMatrixWorld(true);
}

export function fixLooseSemudaDanceCross(model, id, requestedClip, anim) {
  if (id !== 'semuda' || requestedClip !== clipId || anim?.lastId !== clipId || !Number.isFinite(anim.clock)) return false;
  const G = model.userData.glb, B = G?.B;
  if (!G?.g || !B?.chest || !B.uaR || !B.faR || !hasTarget(G.g)) return false;
  const which = (anim.clock - 1/60) * 30;
  if (which < 0 || which >= curve.length / 2 - 1) return false;
  const i = Math.floor(which), a = which - i;
  const blend = anim.fade ?? 1, envelope = blend * blend * (3 - 2 * blend);
  const shoulder = -(curve[2*i] * (1-a) + curve[2*i+2] * a) * envelope * RAD;
  const elbow = -(curve[2*i+1] * (1-a) + curve[2*i+3] * a) * envelope * RAD;
  if (Math.max(Math.abs(shoulder), Math.abs(elbow)) < 1e-6) return false;
  model.updateMatrixWorld(true);
  axis.set(0, 1, 0).transformDirection(B.chest.matrixWorld);
  addWorldTurn(B.uaR, shoulder);
  axis.set(0, 1, 0).transformDirection(B.chest.matrixWorld);
  addWorldTurn(B.faR, elbow);
  return true;
}
