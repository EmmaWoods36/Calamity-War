import { MathUtils, Quaternion, Vector3 } from 'three';
import { chestPhysicsAllowed, settings } from './secondary.js';

// Exact author-approved adult character + exact feature markers. This does not
// enable the feature on any other outfit, another fighter, or unconfirmed age.
const FEATURE = 'CW_Semuda_Adult_Chest_Secondary_v1';
const BONE = /^SM_Chest_[LR]$/;
const tmpQ = new Quaternion(), tmpV = new Vector3(), bodyPoint = new Vector3();
const maxPitch = Math.sin(MathUtils.degToRad(3.6));

export function attachSemudaAdultMotion(id, G, sec) {
  if (!/^semuda(?:$|[_:-])/.test(id || '') || !chestPhysicsAllowed('semuda')) return null;
  const authored = sec.joints.filter(j => j.kind === 'chest' && BONE.test(j.bone.name));
  if (authored.length !== 2 || !authored.every(j => j.bone.userData.CW_Secondary_Driver === 'adult_clothing_pivot_v1')) return null;
  const d = [];
  G.g.traverse(o => {
    if (o.isSkinnedMesh && (o.userData?.[FEATURE] === 1 || o.geometry?.userData?.[FEATURE] === 1)
        && o.morphTargetInfluences && o.morphTargetDictionary) d.push(o);
  });
  if (d.length !== 1) return null;
  const o = d[0];
  const all = authored.map(j => ({ j, i:o.morphTargetDictionary['CW_Semuda_Chest_' + j.bone.name.slice(-1)] }));
  if (!all.every(x => Number.isInteger(x.i)) || all[0].i === all[1].i) return null;

  for (const {j} of all) {
    // No static sag, sideways flaring, or physics collisions. Only acceleration-
    // driven local vertical follow-through on the original closed silhouette.
    Object.assign(j.p, { stiffness:.87, damping:.80, gravity:0, inertia:.13, radius:0, maxAngle:3.6 });
  }
  return {o, all, torso:G.B?.chest ?? null, lift:0, speed:0, accel:0, lastY:null, lastV:0};
}

export function updateSemudaAdultMotion(entry, f, dt) {
  if (!entry) return;
  const {o, all} = entry;
  const gain = Math.min(1, Math.max(0, settings.intensity));
  // Dance has a fixed actor root; its mocap moves the body through the model holder.
  // Sample that posed torso, not the always-grounded sport state, when requested by Dance.
  const y = f?.poseDriven && entry.torso ? entry.torso.getWorldPosition(bodyPoint).y
    : Number.isFinite(f?.y) ? f.y : 0;
  const h = MathUtils.clamp(dt || 0, 0, .05);
  if (!gain || !h || dt > .11 || entry.lastY === null || Math.abs(y - entry.lastY) > .65) {
    entry.lift = entry.speed = entry.accel = entry.lastV = 0;
  } else {
    // The stock rotational solver catches the landing and the torso motion.
    // Add a small inertial lag from actual root acceleration while airborne;
    // this does not apply a constant gravity offset to the neutral outfit.
    const vel = (y - entry.lastY) / h;
    const a = MathUtils.clamp((vel - entry.lastV) / h, -26, 26);
    entry.accel += (a - entry.accel) * (1 - Math.exp(-19 * h));
    const cap = f?.poseDriven ? .58 : .32;
    const goal = MathUtils.clamp(-entry.accel * (f?.poseDriven ? .047 : .020), -cap, cap);
    entry.speed = (entry.speed + (goal - entry.lift) * h * 125) * Math.exp(-14 * h);
    entry.lift += entry.speed * h;
    entry.lastV = vel;
  }
  entry.lastY = y;
  for (const {j,i} of all) {
    // One signed vertical blend. Other solver axes do not cause lateral/depth
    // scale changes. The authored +Y bone axis points forward; +Z points down.
    const q = tmpQ.copy(j.restQ).invert().multiply(j.bone.quaternion).normalize();
    const pitch = -tmpV.set(0,1,0).applyQuaternion(q).z;
    const response = f?.poseDriven ? .24 * pitch / maxPitch + 1.52 * entry.lift : pitch / maxPitch + entry.lift;
    o.morphTargetInfluences[i] = gain ? gain * MathUtils.clamp(response, -.86, .86) : 0;
  }
}
