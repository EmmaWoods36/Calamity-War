import { MathUtils, Quaternion, Vector3 } from 'three';
import { chestPhysicsAllowed, settings } from './secondary.js';

// Exact author-approved adult character + exact feature markers. This does not
// enable the feature on any other outfit, another fighter, or unconfirmed age.
const FEATURE = 'CW_Semuda_Loose_Adult_Cloth_v1';
const BONE = /^SM_Chest_[LR]$/;
const tmpQ = new Quaternion(), tmpV = new Vector3();
const maxPitch = Math.sin(MathUtils.degToRad(3.6));

export function attachSemudaLooseAdultCloth(id, G, sec) {
  if (id !== 'semuda' || !chestPhysicsAllowed(id)) return null;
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
  // Only sample the originally marked fabric; no arm or hair vertices are driven.
  const samples=all.map(({i})=>{
    const m=o.geometry.morphAttributes.position[i], q=[];
    for(let j=0;j<m.count;j++)if(Math.abs(m.getY(j))>.00045)q.push(j);
    const stride=Math.max(1,Math.floor(q.length/13));
    return q.filter((_,j)=>j%stride===0);
  });
  const armSegs=[];
  for(const side of ['L','R']){
    for(const [k,l,r] of [['ua','fa',.051],['fa','hand',.046],['hand',null,.042]]){
      const a=G.B[k+side],b=l?G.B[l+side]:null;
      if(a) armSegs.push({a,b,r:r*(sec.H/1.7),pa:new Vector3(),pb:new Vector3()});
    }
  }
  return {o, all, samples, armSegs, clearance:[1,1], lift:0, speed:0, accel:0, lastY:null, lastV:0};
}

export function updateSemudaLooseAdultCloth(entry, f, dt) {
  if (!entry) return;
  const {o, all} = entry;
  const gain = Math.min(1, Math.max(0, settings.intensity));
  const y = Number.isFinite(f?.y) ? f.y : 0;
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
    const goal = MathUtils.clamp(-entry.accel * .020, -.32, .32);
    entry.speed = (entry.speed + (goal - entry.lift) * h * 125) * Math.exp(-14 * h);
    entry.lift += entry.speed * h;
    entry.lastV = vel;
  }
  entry.lastY = y;
  for(const {i} of all)o.morphTargetInfluences[i]=0;
  if(!gain || !h){entry.clearance.fill(1);return;}
  for(const c of entry.armSegs){c.a.getWorldPosition(c.pa); c.b?c.b.getWorldPosition(c.pb):c.pb.copy(c.pa);}
  const point=new Vector3(),edge=new Vector3(),delta=new Vector3();
  all.forEach(({j,i},side) => {
    let min=Infinity;
    for(const vi of entry.samples[side]){
     o.getVertexPosition(vi,point).applyMatrix4(o.matrixWorld);
     for(const c of entry.armSegs){
       edge.copy(c.pb).sub(c.pa);delta.copy(point).sub(c.pa);
       const a=MathUtils.clamp(delta.dot(edge)/(edge.lengthSq()||1),0,1);
       min=Math.min(min,delta.addScaledVector(edge,-a).length()-c.r);
     }
    }
    // The helper never moves an arm. Damp the private cloth offset near a folded limb.
    const gate=MathUtils.smoothstep(min,.004,.022);
    entry.clearance[side]=Math.min(gate,entry.clearance[side]+3*h);
    const q = tmpQ.copy(j.restQ).invert().multiply(j.bone.quaternion).normalize();
    const pitch = -tmpV.set(0,1,0).applyQuaternion(q).z;
    o.morphTargetInfluences[i] = gain*entry.clearance[side]*MathUtils.clamp(pitch/maxPitch+entry.lift,-.86,.86);
  });
}
