import {Vector3 as V,Quaternion as Q} from 'three';
// Accept only explicitly authored full-length chains, never the legacy tip or fan rigs.
const PAT=/^SM_Hair_(?:TrueLoc_|SemudaLoose_Loc_)(\d{2,3})_(\d{2})$/i;
const TIP=/^SM_LocTip_(\d{2,3})$/i;
const v=()=>new V();
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const distSeg=(p,a,b,tmp)=>{tmp.copy(b).sub(a);const l=tmp.lengthSq();const s=l?clamp(((p.x-a.x)*tmp.x+(p.y-a.y)*tmp.y+(p.z-a.z)*tmp.z)/l,0,1):0;return tmp.multiplyScalar(s).add(a);};
// v1.28.26 (Claude, Amber: "is it like that for everyone with dreads now?"): open to ANY fighter. The switch is the model, not
// the name: the first joint of every loc chain carries a rig tag and the number of chains (cwLocRig / cwLocChains as custom
// properties; Semuda's own semudaStageRig / semudaExpectedChains still count). No tag, no solver - older files keep their
// behaviour. A model that has full-length loc joints but breaks the contract says why (lastLocReject, docs/LOC_SPEC.md).
let lastReject=null;
export const lastLocReject=()=>lastReject;
const two=k=>String(k).padStart(2,'0');
const tagOf=b=>b.userData.cwLocRig??b.userData.semudaStageRig;
const chainsOf=b=>b.userData.cwLocChains??b.userData.semudaExpectedChains;
export function createSemudaDanglingLocs(id,B,original,H,model){
 lastReject=null;
 if(!B?.head||!model||!Number.isFinite(H)||H<=0)return null;
 if(!original.some(j=>PAT.test(j.bone.name)))return null;   // not a full-length loc model: nothing to say
 const no=why=>{lastReject={id,why};return null;};
 const raw=new Map(), used=new Set();
 const number=new Map();
 // Older production assets must keep their existing behavior. This layer
 // only boots on version-tagged candidates with the weighted chains expected.
 const tagged=original.filter(j=>tagOf(j.bone)&&PAT.test(j.bone.name));
 const rigId=tagged[0]?tagOf(tagged[0].bone):null;
 if(!rigId)return no('the loc joints carry no cwLocRig tag');
 if(!tagged.every(j=>tagOf(j.bone)===rigId))return no('the loc joints carry different rig tags');
 const expected=chainsOf(tagged[0].bone), semudaTag=tagged[0].bone.userData.cwLocRig==null;
 if(!Number.isInteger(expected)||expected<(semudaTag?14:1)||expected>80)return no('cwLocChains must be a whole number from 1 to 80 (got '+expected+')');
 for(const j of original){
  const m=PAT.exec(j.bone.name);if(!m)continue;
  const k=+m[1];if(!raw.has(k))raw.set(k,[]);
  const node=j.bone, end=node.children.find(c=>c.isBone&&+(TIP.exec(c.name)?.[1])===k);
  const tail=node.userData.cwLocTail??node.userData.trueLocTail??node.userData.locTailLocal??node.userData.locTipLocal;
  const tailLocal=Array.isArray(tail)&&tail.length===3&&tail.every(Number.isFinite)?new V(...tail):(end?.position||j.tailLocal).clone();
  const rec={b:node,seg:+m[2],q:j.restQ.clone(),out:j.restQ.clone(),goal:j.restQ.clone(),tail:tailLocal};
  raw.get(k).push(rec);number.set(node,k);
 }
 if(raw.size!==expected)return no('found '+raw.size+' loc chains, the tag says '+expected);
 model.traverse(o=>{if(!o.isSkinnedMesh)return;
  const ids=o.geometry.attributes.skinIndex, ws=o.geometry.attributes.skinWeight, map=o.skeleton.bones.map(b=>number.get(b));
  if(!ids||!ws||!map.some(i=>i!=null))return;
  for(let i=0;i<ws.count;i++)for(let c=0;c<4;c++){const k=map[ids.getComponent(i,c)];if(k!=null&&ws.getComponent(i,c)>.001)used.add(k);}
 });
 if(used.size!==raw.size)return no('no mesh is weighted to loc '+[...raw.keys()].filter(k=>!used.has(k)).sort((a,b)=>a-b).map(two).join(', '));
 for(const [k,arr] of raw){
  arr.sort((a,b)=>a.seg-b.seg);
  if(arr.length<2||arr.length>9)return no('loc '+two(k)+' has '+arr.length+' joints (2 to 9 allowed)');
  if(arr.at(-1).tail.lengthSq()<1e-10)return no('loc '+two(k)+' has no tip offset on its last joint');
  let p=arr[0].b.parent;for(;p&&p!==B.head;p=p.parent){if(number.has(p))return no('loc '+two(k)+' hangs under another loc');}
  if(!p)return no('loc '+two(k)+' is not under the head joint');
  for(let i=1;i<arr.length;i++)if(arr[i].seg!==arr[i-1].seg+1||arr[i].b.parent!==arr[i-1].b||arr[i].b.position.lengthSq()<1e-12)return no('loc '+two(k)+': joints must be numbered in order, each the child of the one before, none at zero length');
 }
 // body colliders are Semuda's proportions scaled to the fighter's height; a model may widen or narrow them (cwLocBodyScale, default 1)
 const bs0=tagged[0].bone.userData.cwLocBodyScale, body=Number.isFinite(bs0)?clamp(bs0,.6,1.6):1;
 const free=Number.isFinite(tagged[0].bone.userData.cwWholeHair);   // v1.59.3 (Claude): these strands also bend right from the root (hairBounce.js)
 const s=H/1.57;const limbs=[];
 for(const [a,b,r] of [['hips','spine',.113],['spine','chest',.118],['chest','neck',.113],['neck','head',.060],['uaL','uaR',.066],['uaL','faL',.049],['uaR','faR',.049],['faL','handL',.037],['faR','handR',.037]])if(B[a]&&B[b])limbs.push({a:B[a],b:B[b],r:r*s*body,p:v(),q:v(),m:v(),h:0});
 const roots=[...raw].sort((a,b)=>a[0]-b[0]).map(([id,arr])=>{
  arr.sort((a,b)=>a.seg-b.seg);const n=arr.length;
  const front=(arr[0].b.userData.cwLocFront===true||arr[0].b.userData.trueLocFront===true||arr[0].b.userData.frontLoc===true), shape=(Math.sin(id*2.39+.44)+1)*.5, bulk=(Math.cos(id*3.7+.73)+1)*.5;
  const x=Array.from({length:n+1},()=>({p:v(),old:v(),ref:v(),pre:v(),guide:v(),vel:v(),back:v(),inv:0}));
  x.forEach((a,k)=>{a.inv=k?(.71+.23*shape)/(1+.35*k/n):0;});
  // optional per-loc tune, as the older full-loc controller read it (cwLocProfile: {gain, arc}); without one both are exactly 1
  const profile=arr[0].b.userData?.cwLocProfile;
  const gain=clamp(Number.isFinite(profile?.gain)?profile.gain:1,.9,1.18),arcGain=clamp(Number.isFinite(profile?.arc)?profile.arc:1,.72,1);
  return {id,arr,x,n,front,shape,bulk,gain,arcGain,len:new Float64Array(n),bs:new Float64Array(n-1),rp:new Float64Array((n+1)*limbs.length),radius:(front?.0045:.006+.0035*bulk)*s};
 });
 const delta=v(),a=v(),b=v(),dir=v(),near=v(),guideNear=v(),vel=v(),tor=v(),rz=v(),refD=v(),restA=v(),restB=v();
 const q=new Q(),pQ=new Q(),rot=new Q(),ident=new Q();
 let ready=false,sw=0,pairs=[];
 function reset(){ready=false;sw=0;for(const c of roots)for(const r of c.arr){r.b.quaternion.copy(r.q);r.out.copy(r.q);}}
 // v1.28.25 (Claude): same numbers, far less matrix work. The head's parents are brought up to date once, then the head
 // and every loc joint under it in one pass; after that a joint's world position / rotation is read straight from its
 // matrix. Before, each read re-walked the whole chain of parents (about 1,700 walks a frame for 332 joints).
 const _wp=v(),_ws=v();
 const wpos=(o,out)=>out.setFromMatrixPosition(o.matrixWorld);
 const wquat=(o,out)=>{o.matrixWorld.decompose(_wp,out,_ws);return out;};
 // v1.31.0 (Claude): hair HANGS. The reference shape is the model's bind pose carried by the head, so a fighter who looks down (Pierre's
 // stance) used to hold his long hair out behind him like a board. For the fighters listed here the head's tilt is taken back out of the
 // strands, more towards the tips, so they fall to the ground instead; hair that stands up or sweeps back at rest stays with the head.
 // Faded out past 50 degrees: lying down or thrown, the strands follow the body as before
 const HANG=id==='miwa'||tagged[0].bone.userData.cwGravityHang===true;let skin=null,bindQ=null;
 if(HANG)model.traverse(o=>{if(skin||!o.isSkinnedMesh)return;const i=o.skeleton.bones.indexOf(B.head);if(i>=0){skin=o;bindQ=new Q();o.skeleton.boneInverses[i].clone().invert().decompose(v(),bindQ,v());}});
 // v1.59.3 hair may swing off the back and sideways, never into the back: which way is "off the back", in the chest's own space
 let backL=null;const backW=v();
 if(free&&B.chest)model.traverse(o=>{if(backL||!o.isSkinnedMesh)return;const h=o.skeleton.bones.indexOf(B.head),ch=o.skeleton.bones.indexOf(B.chest);if(h<0||ch<0)return;
  const sum=v(),hQ=new Q(),cQ=new Q();for(const c of roots){const R=c.arr[0].b.userData.cwAir12?.radial;if(R&&c.n>4)sum.add(new V(...R));}
  if(sum.lengthSq()<1e-6)return;o.skeleton.boneInverses[h].clone().invert().decompose(v(),hQ,v());o.skeleton.boneInverses[ch].clone().invert().decompose(v(),cQ,v());
  sum.applyQuaternion(hQ);const u=v().set(0,1,0).applyQuaternion(hQ);sum.addScaledVector(u,-sum.dot(u)).normalize();
  const at=(b,out)=>{const i=o.skeleton.bones.indexOf(b);return i<0?null:out.setFromMatrixPosition(o.skeleton.boneInverses[i].clone().invert());},c0=at(B.chest,v()),p0=v(),p1=v();
  for(const c of roots){c.off=null;if(c.n<5)continue;const f=c.arr.map(x=>at(x.b,p0)?p0.clone().sub(c0).dot(sum):null);if(f.includes(null))continue;at(c.arr[0].b,p0);at(c.arr[1].b,p1);
   c.off=[...f,f.at(-1)];c.unit=1/p0.distanceTo(p1);}                              // how far off the back each point of the strand lies in the model's own pose
  backL=sum.applyQuaternion(cQ.invert());});
 const chestP=v(),neckP=v(),carry=v();
 const room=+tagged[0].bone.userData.cwBackRoom||0;   // metres more, for a broad back
 const wall=(c,i,P)=>{const deep=clamp((neckP.y+(room?.07:.01)*s-P.y)/(.06*s),0,1);if(!deep)return 0;return clamp(chestP.dot(backW)+c.off[i]*c.scale+room*s-P.dot(backW),0,.14*s)*deep;};
 const UP=new V(0,1,0),tilt=new Q(),part=new Q(),hp=v(),hq=v(),hd=v(),hd2=v();
 function hang(){
  if(!skin)return;
  wquat(skin,q).multiply(bindQ).invert();wquat(B.head,rot).multiply(q);          // how far the head has turned from its bind pose
  hd.copy(UP).applyQuaternion(rot);const ang=hd.angleTo(UP),fade=1-clamp((ang-.87)/.5,0,1);if(ang<.02||fade<=0)return;
  tilt.setFromUnitVectors(hd.normalize(),UP);
  for(const c of roots){
   hp.copy(c.x[0].ref);let run=0,total=0;for(let i=0;i<c.n;i++)total+=c.x[i].ref.distanceTo(c.x[i+1].ref);
   hq.copy(hp);                                                                   // hp walks the old strand, hq the new one
   for(let i=0;i<c.n;i++){
    hd.copy(c.x[i+1].ref).sub(hp);hp.copy(c.x[i+1].ref);const L=hd.length();run+=L;if(L<1e-8){c.x[i+1].ref.copy(hq);continue;}
    const down=clamp(-hd2.copy(hd).applyQuaternion(tilt).y/L*2-.5,0,1),t=clamp(run/(.16*s),0,1);
    part.identity().slerp(tilt,.92*fade*down*t*t*(3-2*t));hq.add(hd.applyQuaternion(part));c.x[i+1].ref.copy(hq);
   }
  }
 }
 function references(){
  for(const c of roots)for(const r of c.arr)r.b.quaternion.copy(r.q);
  B.head.updateWorldMatrix(true,true);
  for(const c of roots){
   for(let i=0;i<c.n;i++)wpos(c.arr[i].b,c.x[i].ref);
   const z=c.arr[c.n-1];c.x[c.n].ref.copy(z.tail).applyMatrix4(z.b.matrixWorld);
  }
  hang();
  if(backL){
   backW.copy(backL).applyQuaternion(wquat(B.chest,q));wpos(B.chest,chestP);wpos(B.neck||B.head,neckP);
   for(const c of roots)if(c.off){c.scale=c.x[0].ref.distanceTo(c.x[1].ref)*c.unit;for(let i=1;i<=c.n;i++)c.x[i].ref.addScaledVector(backW,wall(c,i,c.x[i].ref));}
  }
  for(const l of limbs){l.a.getWorldPosition(l.p);l.b.getWorldPosition(l.q);l.m.copy(l.p).add(l.q).multiplyScalar(.5);l.h=l.p.distanceTo(l.q)*.5;}
 }
 function distance(u,w,goal,amount){
  delta.copy(w.p).sub(u.p);const len=delta.length();if(len<1.e-8||u.inv+w.inv===0)return;
  const factor=(len-goal)/len*amount/(u.inv+w.inv);
  u.p.addScaledVector(delta,factor*u.inv);w.p.addScaledVector(delta,-factor*w.inv);
 }
 function collision(c,i,t){
  const point=c.x[i],P=point.p;
  for(let z=0;z<limbs.length;z++){
   const l=limbs[z];
   // A point clearly out of this limb's reach cannot be pushed by it: skip the two nearest-point searches (no change to the result).
   const reach=(l.h+l.r+c.radius)*1.001+1.e-6;if(P.distanceToSquared(l.m)>=reach*reach)continue;
   const base=point.guide.distanceTo(distSeg(point.guide,l.p,l.q,guideNear));
   // A tied or draped loc cannot be forced off its reference just because the
   // capsule is wider than a tailored contour. It cannot move deeper either.
   const threshold=Math.min(l.r+c.radius,Math.max(.0,base-.002*s));
   delta.copy(P).sub(distSeg(P,l.p,l.q,near));
   const gap=delta.length();
   if(gap<threshold && gap>1.e-7)P.addScaledVector(delta,(threshold-gap)/gap*.89);
  }
 }
 function step(dt,level){
  if(!Number.isFinite(dt)||dt<=0||level<=0){reset();return;}
  references();
  // v1.59.5 (Claude, Amber: "a little glitchy"): a lunge can carry the head half a metre in one step. The hair goes along and keeps its swing; it used to start over from rest, a visible snap.
  if(free&&ready&&dt<=.11){
   carry.set(0,0,0);for(const c of roots)carry.add(delta.copy(c.x[0].ref).sub(c.x[0].pre));carry.multiplyScalar(1/roots.length);const far=carry.length();
   if(far>.22*s&&far<2.6*s){carry.multiplyScalar(1-.10*s/far);for(const c of roots)for(const z of c.x){z.p.add(carry);z.old.add(carry);z.pre.add(carry);z.guide.add(carry);}}
  }
  if(dt>.11||roots.some(c=>ready&&c.x[0].ref.distanceTo(c.x[0].pre)>.39*s))ready=false;
  if(!ready){
   for(const c of roots){
    for(const r of c.arr)r.out.copy(r.q);
    for(const z of c.x){z.p.copy(z.ref);z.old.copy(z.ref);z.guide.copy(z.ref);z.pre.copy(z.ref);z.vel.set(0,0,0);}
    for(let i=0;i<c.n;i++)c.len[i]=c.x[i].ref.distanceTo(c.x[i+1].ref);
    for(let i=0;i<c.n-1;i++)c.bs[i]=c.x[i].ref.distanceTo(c.x[i+2].ref);
    c.travelLen=c.len.reduce((sum,v)=>sum+v,0);
   }
   // Cache neighboring bind guides, not all O(strands²) contacts every substep.
   pairs=[];
   for(let i=0;i<roots.length;i++)for(let u=i+1;u<roots.length;u++){
    const A=roots[i],C=roots[u];
    for(let ai=1;ai<=A.n;ai++){const bi0=Math.max(1,Math.round(ai/A.n*C.n)-1),bi1=Math.min(C.n,bi0+2);
     for(let bi=bi0;bi<=bi1;bi++){const x=A.x[ai],y=C.x[bi],gap=x.ref.distanceTo(y.ref);
      if(gap<.039*s)pairs.push({x,y,r:Math.min((A.radius+C.radius)*.91,gap*.87)});
     }
    }
   }
   pairs.sort((a,b)=>b.r-a.r);pairs=pairs.slice(0,12*roots.length);
   ready=true;sw=0;return;
  }
  const d=Math.min(dt,.05);const nStep=Math.max(1,Math.min(12,Math.ceil(d*(roots.length>24?120:240)-1.e-7))),h=d/nStep,K=Math.min(level,1.22);
  sw=Math.min(1,sw+d*7);
  for(let k=0;k<nStep;k++){
   const alpha=(k+1)/nStep;
   for(const c of roots){
    for(let i=0;i<=c.n;i++){
     const z=c.x[i],t=i/c.n;
     z.guide.copy(z.pre).lerp(z.ref,alpha);
     z.old.copy(z.p);if(i===0){z.p.copy(z.guide);z.vel.set(0,0,0);continue;}
     // The shaft retains its own world velocity as the scalp accelerates.
     // Length, taper and local bend stiffness determine each response, not a shared swing.
     const k0=((1-t)*(free?185:233)+t*69)*(c.front?1.36:(.83+.36*c.shape))/(Math.max(.50,K)*c.gain);
     delta.copy(z.guide).sub(z.p);
     const sway=clamp(delta.length()/(.07*s),0,1);
     const drag=(c.front?6.0:4.50+1.10*c.bulk)+1.1*(1-t);
     z.vel.multiplyScalar(Math.exp(-drag*h)).addScaledVector(delta,k0*h);
     z.vel.y-=(.46+.38*c.bulk)*s*h*sway;
     if(z.vel.lengthSq()>15*s*s)z.vel.setLength(3.87*s);
     z.p.addScaledVector(z.vel,h);
     // Keep a finite travel envelope relative to each authored centerline,
     // while leaving the distal links free to lag, overshoot and then settle.
     refD.copy(z.p).sub(z.guide);
     const max=Math.min((c.front?.047:(free?.046:.037)+.160*t)*s,c.travelLen*((free?.24:.19)+.54*t))*Math.sqrt(c.gain)*clamp(.72+.32*K,.65,1.12);
     if(refD.lengthSq()>max*max)z.p.copy(z.guide).add(refD.setLength(max));
     if(backL&&!c.front&&c.n>4){const into=delta.copy(z.p).sub(z.guide).dot(backW)+.006*s;if(into<0){z.p.addScaledVector(backW,-into);const vi=z.vel.dot(backW);if(vi<0)z.vel.addScaledVector(backW,-vi);}}
    }
   }
   for(let j=0;j<6;j++){
    for(const c of roots){
     // Two-hop support carries bends through the length, so the tips do not trail
     // on rigid broomsticks and original curves do not straighten into strings.
     for(let i=0;i<c.n-1;i++)distance(c.x[i],c.x[i+2],c.bs[i],c.front?.14:.085);
     for(let i=0;i<c.n;i++)distance(c.x[i],c.x[i+1],c.len[i],1);
     if(j%2===1)for(let i=1;i<=c.n;i++)collision(c,i,j);
    }
    if(j===2||j===4)for(const {x,y,r} of pairs)if(r>.002*s && x.p.distanceToSquared(y.p)<r*r)distance(x,y,r,.36);
   }
   for(const c of roots){
    // Exact length and fixed root in the emitted FK solution.
    for(let i=0;i<c.n;i++){
     const P=c.x[i].p,S=c.x[i+1].p;
     delta.copy(S).sub(P);if(delta.lengthSq()>1.e-9){
      dir.copy(delta).normalize();refD.copy(c.x[i+1].guide).sub(c.x[i].guide).normalize();
      const cap=(i===0?(free?(c.front?12:17):10):Math.min(c.front?23:43,(free?16:13)+(c.front?10:free?27:30)*i/(c.n-1)))*Math.PI/180*clamp(K,.55,1.22)*c.arcGain;
      const arc=refD.angleTo(dir);if(arc>cap){q.setFromUnitVectors(refD,dir);q.slerp(ident,1-cap/arc);dir.copy(refD).applyQuaternion(q).normalize();}
      S.copy(P).addScaledVector(dir,c.len[i]);
     }
    }
    for(let i=1;i<=c.n;i++){
     const z=c.x[i];
     vel.copy(z.p).sub(z.old).multiplyScalar(1/h);
     // Positional constraints should not become full-strength next-step kicks.
     z.vel.lerp(vel,.39);
     if(z.vel.lengthSq()>13*s*s)z.vel.setLength(3.606*s);
    }
   }
  }
  for(const c of roots){
   for(let i=0;i<c.n;i++){
    const z=c.arr[i],bone=z.b;
    bone.updateWorldMatrix(false,false);   // its parent is already up to date (references(), or the previous link of this loc)
    wpos(bone,a);
    if(i<c.n-1){const ch=c.arr[i+1].b;ch.updateWorldMatrix(false,false);wpos(ch,b);}
    else b.copy(z.tail).applyMatrix4(bone.matrixWorld);
    // Use the simulated segment direction of THIS loc; never animate the crown.
    const target=tor.copy(c.x[i+1].p).sub(c.x[i].p).normalize();
    const source=dir.copy(b).sub(a).normalize();
    if(target.lengthSq()>.1&&source.lengthSq()>.1){
     q.setFromUnitVectors(source,target);
     if(sw<1)q.slerp(ident,1-sw);
     wquat(bone,rot).premultiply(q);
     wquat(bone.parent,pQ).invert();z.goal.copy(pQ.multiply(rot)).normalize();
     const arc=z.out.angleTo(z.goal),cap=(i===0?(free?170:116):i===1?(free?210:185):248)*Math.PI/180*d;
     z.out.slerp(z.goal,Math.min(1,cap/Math.max(arc,1.e-8))).normalize();
     bone.quaternion.copy(z.out);
     bone.updateWorldMatrix(false,false);
    }
   }
   for(const z of c.x)z.pre.copy(z.ref);
  }
 }
 return guardTail(layeredHair(airLift({step,reset,count:roots.length,rig:rigId},roots,B.head,B.hips),B.head),B.head,B.chest);
}
export const createFreeLocs=createSemudaDanglingLocs;   // the general name


// V12. Follow vertical travel only. The existing solver retains the rest pose,
// contacts, swing and independent strand timing. Never change bone lengths.
function airLift(base, roots, head, hips){
 if(!hips||!roots.some(r=>r.arr[0].b.userData.cwAir12))return base;
 const vec=()=>head.position.clone().set(0,0,0),quat=()=>head.quaternion.clone().identity();
 const p=vec(),u=vec(),axis=vec(),inv=quat(),turn=quat(),tmp=quat(),up=vec().set(0,1,0);
 const span=Math.max(.001,head.getWorldPosition(p).distanceTo(hips.getWorldPosition(u)));
 const groups=roots.map(r=>{
  const b=r.arr[0].b, cfg=b.userData.cwAir12;
  if(!cfg)return null;
  const radial=vec().fromArray(cfg.radial);
  return {r,cfg,radial,layers:r.arr.map((z,j)=>({bone:z.b,t:(j+1)/r.arr.length,x:0,w:0}))};
 }).filter(Boolean);
 let last=null,launch=0,speed=0;
 function clear(){
  last=null;speed=launch=0;
  for(const c of groups)for(const l of c.layers)l.x=l.w=0;
 }
 function step(dt,level){
  base.step(dt,level);
  const y=hips.getWorldPosition(p).y;
  if(!(dt>0&&dt<=.11&&level>0)||last===null||Math.abs(y-last)>.65*span){
   clear();if(level>0)last=y;return;
  }
  const vy=(y-last)/(dt*span);last=y;
  speed+=(vy-speed)*(1-Math.exp(-dt*30));
  launch=Math.max(launch*Math.exp(-dt*1.45),Math.min(1,Math.max(0,(speed-1.25)/1.65)));
  // Air drag and deceleration lift the free lengths as the jump crests.
  const fall=Math.max(0,-speed),drive=Math.min(1,launch*Math.min(1,Math.max(0,1-speed*.43))*.85+Math.min(1,launch*3)*Math.min(1,fall*.45)*.85);
  if(speed<-.65)launch*=Math.exp(-dt*1.45);else if(Math.abs(speed)<.4)launch*=Math.exp(-dt*4);
  const steps=Math.ceil(dt*180),h=dt/steps;
  head.getWorldQuaternion(inv);
  for(const {r,cfg,radial,layers} of groups){
   u.copy(radial).applyQuaternion(inv);u.y=0;
   if(u.lengthSq()<.01)continue;
   axis.crossVectors(u.normalize(),up).normalize();
   let previous=0;
   for(const l of layers){
    const t=l.t,freq=(25-10*t)*cfg.rate;
    const goal=drive*cfg.angle*(layers.length>5?Math.sin(2.25*t)**1.09:Math.sin(Math.PI*(.06+.77*t)))*Math.min(level,1);
    for(let k=0;k<steps;k++){
     l.w+=((goal-l.x)*freq*freq-1.54*freq*l.w)*h;l.x+=l.w*h;
    }
    const angle=l.x-previous;previous=l.x;
    if(Math.abs(angle)<1e-6)continue;
    l.bone.parent.getWorldQuaternion(tmp).invert();
    turn.setFromAxisAngle(p.copy(axis).applyQuaternion(tmp),angle);
    l.bone.quaternion.premultiply(turn).normalize();l.bone.updateWorldMatrix(false,false);
   }
  }
 }
 return {...base,step,reset(){clear();base.reset()}};
}

// Follow each existing guide in local space. Inner sections trail with
// less angular travel. All original guide chains still run their own solver.
function layeredHair(base,head){
 const layers=[];
 head.traverse(n=>{
  let id=n.userData.cwInnerSource;if(!id)return;
  let src=head.getObjectByName(id);if(!src)throw new Error('Missing guide '+id);
  const rest=n.quaternion.clone();
  layers.push({src,n,rest,goal:rest.clone(),state:rest.clone(),amount:n.userData.cwResponse});
 });
 if(!layers.length)return base;
 function clear(){for(const x of layers){x.state.copy(x.rest);x.n.quaternion.copy(x.rest)}}
 function step(dt,level){
  base.step(dt,level);
  if(!(dt>0&&dt<=.11&&level>0)){clear();return}
  for(const x of layers){
   x.goal.copy(x.rest).slerp(x.src.quaternion,x.amount);
   x.state.slerp(x.goal,1-Math.exp(-dt*(15+8*x.amount)));
   x.n.quaternion.copy(x.state);x.n.updateWorldMatrix(false,false);
  }
 }
 return {...base,step,reset(){base.reset();clear()}};
}

// Project the animated ponytail cross sections outside the back in chest space.
function guardTail(base,head,chest){
 const first=head.children.find(c=>c.userData.cwPonyGuard);
 if(!first||!chest)return base;
 const cfg=first.userData.cwPonyGuard,links=[first];
 while(links.length<8)links.push(links.at(-1).children.find(c=>c.name.startsWith('SM_Hair_TrueLoc_')));
 const rest=links.map(c=>c.position.clone()),M=()=>head.matrixWorld.clone(),V=()=>head.position.clone();
 const inv=cfg.inv.map(a=>M().fromArray(a)),bind=M().fromArray(cfg.chest),frame=M(),back=M(),temp=M(),toChest=inv.map(M);
 const samples=cfg.samples.map(([p,r,w])=>({p:V().fromArray(p),rad:r/cfg.unit,w}));
 const zero=V().fromArray(cfg.origin),p=V(),v=V(),d=V(),shift=new Float64Array(8),prev=new Float64Array(8);
 function restore(){links.forEach((l,i)=>l.position.copy(rest[i]))}
 function reset(){restore();prev.fill(0);base.reset()}
 function step(dt,level){
  restore();base.step(dt,level);
  if(!(dt>0&&level>0)){prev.fill(0);return}
  if(dt>.11)prev.fill(0);
  head.updateWorldMatrix(true,true);chest.updateWorldMatrix(true,false);
  frame.copy(chest.matrixWorld).invert().premultiply(bind);back.copy(frame).invert();
  toChest.forEach((m,i)=>m.multiplyMatrices(frame,(links[i]||head).matrixWorld).multiply(inv[i]));
  shift.fill(0);
  for(const {p:point,rad,w} of samples){
   p.set(0,0,0);let total=0;
   for(const [k,a] of w){p.addScaledVector(v.copy(point).applyMatrix4(toChest[k<0?8:k]),a);if(k>0)total+=a}
   p.sub(zero).multiplyScalar(1/cfg.unit);
   if(total<.13||p.y>-.018)continue;
   const t=Math.min(1,Math.max(0,(-p.y+rad*.38-.045)/.138));
   const need=(p.z+rad*.88+.068+.139*t+.004)/total;
   for(const [k,a] of w)if(k>0&&a>.001)shift[k]=Math.max(shift[k],need);
  }
  for(let k=7;k>1;k--)shift[k-1]=Math.max(shift[k-1],shift[k]-.069);
  for(let k=1;k<8;k++){
   shift[k]=Math.max(0,shift[k],shift[k-1]-.054,prev[k]*Math.exp(-dt*13));
   shift[k]=Math.min(shift[k],.37,k*.077);
   prev[k]=shift[k];
   temp.copy(links[k].parent.matrixWorld).invert().multiply(back);
   d.set(0,0,-cfg.unit*(shift[k]-shift[k-1])).applyMatrix4(temp).sub(v.setFromMatrixPosition(temp));
   links[k].position.add(d);links[k].updateWorldMatrix(false,false);
  }
 }
 return {...base,step,reset};
}
