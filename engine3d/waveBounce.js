// v1.57 hair motion by ChatGPT Astra (hair pack, 2026-12-29): one spring per hair joint, tuned per lock in the model's own bones (userData.cwWave).
// Only runs on a model whose every hair joint carries that data; everyone else keeps their own solver.
// Head-local bend axes come from the authored bind matrices.
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
export function waveState(){return {lift:0,v:0,side:0,s:0,trail:0,u:0}}
export function advanceWave(a,m,d,air,vy,turn,rush,K){
 const w=m.speed, n=Math.ceil(d*120),h=d/n;
 const lift=air ? clamp(.78-.14*vy,.22,1.18) : 0;
 const drag=clamp(rush*.14,-.08,.56), side=clamp(turn*.24,-1,1);
 for(let i=0;i<n;i++){
   a.v+=h*(w*w*(lift-a.lift)-1.04*w*a.v);a.lift+=h*a.v;
   a.s+=h*(w*w*(side-a.side)-1.12*w*a.s);a.side+=h*a.s;
   a.u+=h*(w*w*(drag-a.trail)-1.2*w*a.u);a.trail+=h*a.u;
 }
 const amp=m.gain*Math.min(K,1.25);
 const pitch=amp*clamp(a.lift+a.trail,-.12,1.28);
 const roll=amp*(.55*a.side+m.side*.17*a.lift);
 const yaw=amp*.42*a.side;
 const b=m.axes;
 for(let i=0;i<3;i++)a[i]=pitch*b[i]+yaw*b[3+i]+roll*b[6+i];
 return a;
}
// opts (physics.json characters.<id>.wave, v1.58): spread = each lock hangs at its own angle, lift = how far the locks rest off the back, idle = a slow sway of its own (radians). For hair that read as one sheet at rest (Mammon).
export function makeWaveBounce(joints,THREE,opts={}){
 const spread=opts.spread||0, rest=opts.lift||0, idle=opts.idle||0; let clock=0;
 const hair=joints.filter(j=>j.kind==='hair');
 if(!hair.length || hair.some(j=>!j.bone.userData?.cwWave))return null;
 const list=hair.map(j=>({j,m:j.bone.userData.cwWave,a:waveState(),n:0}));
 let lock=-1; for(const e of hair.length&&(spread||idle)?[...list].sort((p,q)=>p.j.bone.name<q.j.bone.name?-1:1):[]){ if(e.m.root)lock++; e.n=lock; }
 const rot=new THREE.Quaternion(),axis=new THREE.Vector3();
 const head=list.find(e=>e.m.root)?.j.bone.parent;
 const q=new THREE.Quaternion(),old=new THREE.Quaternion();
 let sampled=false;
 let lastY=0,lastYaw=null,lastX=null,lastZ=null,air=false,vy=0,turn=0,rush=0,age=1;
 return {
  drive(f,dt){
   if(!(dt>0))return;
   const y=f.y||0, yaw=f.yaw||0, x=f.x||0,z=f.z||0;
   const dy=y-lastY;
   vy=clamp(dy/dt,-6,6);air=y>.012;
   turn=lastYaw===null?0:Math.atan2(Math.sin(yaw-lastYaw),Math.cos(yaw-lastYaw))/dt;
   rush=lastX===null?0:((x-lastX)*Math.sin(yaw)+(z-lastZ)*Math.cos(yaw))/dt;
   if(/dash|rush/.test(f.state||''))rush=Math.max(rush,3);
   if(f.state==='attack') rush+=1.3;
   lastX=x;lastZ=z;lastYaw=yaw;lastY=y;age=0;
  },
  reset(){sampled=false;for(const e of list){e.a=waveState();e.j.bone.quaternion.copy(e.j.restQ)}lastYaw=lastX=null;lastY=0;age=1},
  step(dt,K){
   age+=dt;if(age>.1){air=false;turn=rush=vy=0}
   let swivel=turn,forward=rush;
   if(head && dt>0){
    head.getWorldQuaternion(q);
    if(sampled){
     old.invert().multiply(q);
     const f=old.w<0?-2:2;
     // Use only a short impulse for abrupt facing changes.
     if(Math.abs(turn)<.2)swivel+=clamp(f*old.y/dt,-3,3);
     forward+=clamp(-f*old.x/dt,-.45,1.4);
    }
    old.copy(q);sampled=true;
   }
   clock+=dt;
   for(const {j,m,a,n} of list){
    advanceWave(a,m,Math.min(.05,dt),air,vy,swivel,forward,K);
    axis.set(a[0],a[1],a[2]);
    if(spread||idle){ const h=Math.sin((n+1)*12.9898)*43758.5453, u=h-Math.floor(h), b=m.axes, roll=(m.root?1:.35)*spread*(u-.5)*1.1+idle*K*.6*Math.sin(clock*1.1+u*6.28), pitch=(m.root?1:-.4)*spread*(.5+.5*(n%2?1:-1)*(.4+.6*u))*.8+idle*K*Math.sin(clock*1.45+u*9)+(m.root?rest:-rest*.3);
     for(let i=0;i<3;i++)axis.setComponent(i,axis.getComponent(i)+pitch*b[i]+roll*b[6+i]); }const r=axis.length();
    j.bone.quaternion.copy(j.restQ);
    if(r>1e-7)j.bone.quaternion.multiply(rot.setFromAxisAngle(axis.multiplyScalar(1/r),r));
   }
   for(const {j,m} of list)if(m.root)j.bone.updateMatrixWorld(true);
  }
 }
}
