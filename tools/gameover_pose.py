# ko.py outdir id... : the game's own fighter lying knocked out, on a transparent background, seen from the side a little above
import json,sys,base64,cv2,numpy as np
from playwright.sync_api import sync_playwright
OUT=sys.argv[1]; IDS=sys.argv[2:]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=b.new_page(viewport=dict(width=640,height=360)); g.set_default_timeout(240000); g.on('pageerror',lambda e:print('E',str(e)[:200]))
    g.add_init_script("sessionStorage.setItem('cw.openingPlayed','1')"); g.goto('http://localhost:8170/index.html',wait_until='domcontentloaded'); g.wait_for_function('!!window.CWGame&&!!window.CW3D'); g.wait_for_timeout(3000)
    for i in IDS:
        g.evaluate("i=>{try{CW3D.stop()}catch(e){};CWGame.start3D({teams:[[i],['kekkushin']],ai:[false,false],stage:{id:'forest',url:CWGame.assets.forest},roundSeconds:90,bestOf3:true,stats:id=>CWGame.characters[id]||{},names:{},specialNames:{},labels:['P1','P2'],helpText:()=>'',onResult(){},onExit(){}})}",i)
        g.wait_for_function("i=>CW3D.ctx&&CW3D.ctx.sim&&CW3D.ctx.sim.phase==='fight'&&CW3D.ctx.sim.f(0).id===i",arg=i); 
        g.wait_for_function("()=>CW3D.ctx.models.flat().every(m=>m.userData.glb)",timeout=120000); g.wait_for_timeout(800)
        g.evaluate("()=>{const s=CW3D.ctx.sim,f=s.f(0);s.f(1).x=8;f.state='down';f.t=0;f.hp=Math.max(1,f.hp);f.y=0;window._hold=setInterval(()=>{f.state='down';f.t=Math.min(f.t,30);f.hitstun=99;f.inv=99},16)}"); g.wait_for_timeout(5000)
        g.evaluate("v=>{window._z=v}",{'miwa':.74,'akira':.62,'michelle':.92,'awar_aries':.85,'mani':1.08,'diego':1.05}.get(i,1)); g.evaluate("v=>{window._bl=v}",{'nico':.82}.get(i,1))
        r=g.evaluate("""async()=>{const T=await import('three');const c=CW3D.ctx,m=c.models[0][0];clearInterval(window._hold);cancelAnimationFrame(c.raf||0);
          m.traverse(o=>{if(o.morphTargetDictionary){for(const k in o.morphTargetDictionary){o.morphTargetInfluences[o.morphTargetDictionary[k]]=/blink/i.test(k)?(window._bl||1):0}}});
          const R=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});R.setSize(1500,900);R.setClearColor(0,0);R.outputColorSpace=T.SRGBColorSpace;R.toneMapping=T.ACESFilmicToneMapping;
          const s=new T.Scene();m.updateMatrixWorld(true);s.add(m);m.updateMatrixWorld(true);
          const k=new T.DirectionalLight('#ffe0c8',2.6);k.position.set(-2,5,4);const r1=new T.DirectionalLight('#ff3a22',3.2);r1.position.set(3,2.5,-5);s.add(k,r1,new T.HemisphereLight('#b89a98','#2a0c0a',1.5));
          const bb=new T.Box3(),v=new T.Vector3();let hd=null,hip=null;m.traverse(o=>{if(o.isBone){if(/Head$/.test(o.name))hd=hd||o;if(/Hips$|Pelvis$/i.test(o.name))hip=hip||o}});
          const ax=new T.Vector3(1,0,0),cam0=new T.Vector3(0,0,1),up=new T.Vector3(0,1,0);const B={};let SK=null,FM=null;const vis=o=>{for(let q=o;q;q=q.parent)if(!q.visible)return false;return true};m.traverse(o=>{if(o.isSkinnedMesh&&vis(o)&&[].concat(o.material).some(t=>t&&t.name==='CW_Face'))FM=o});m.traverse(o=>{if(!SK&&FM&&o===FM)SK=o.skeleton});SK.bones.forEach(o=>B[o.name.replace(/^mixamorig:?/,'').replace(/_\d+$/,(z)=>/^(Left|Right|Spine|Neck|Head|Hips)/.test(o.name.replace(/^mixamorig:?/,''))?'':z)]=o);
          // back to the bind pose, then lay the body down by hand
          const W=new Map();SK.bones.forEach((n,i)=>W.set(n,SK.boneInverses[i].clone().invert()));
          SK.bones.forEach(n=>{const w=W.get(n),pw=W.get(n.parent);if(!pw)return;const l=pw.clone().invert().multiply(w),p=new T.Vector3(),q=new T.Quaternion(),z=new T.Vector3();l.decompose(p,q,z);n.quaternion.copy(q)});
          m.updateMatrixWorld(true);
          const wp=n=>n.getWorldPosition(new T.Vector3());const turn=(n,q)=>{const w=n.getWorldQuaternion(new T.Quaternion()).premultiply(q),pq=n.parent.getWorldQuaternion(new T.Quaternion()).invert();n.quaternion.copy(pq.multiply(w));n.updateMatrixWorld(true)};
          const basis=(L,U,F)=>new T.Matrix4().makeBasis(L,U,F);const frame=(n,L,U,L2,U2)=>{const f=(l,u)=>{u=u.clone().normalize();const z=l.clone().cross(u).normalize(),x=u.clone().cross(z).normalize();return basis(x,u,z)};turn(n,new T.Quaternion().setFromRotationMatrix(f(L2,U2).multiply(f(L,U).invert())))};
          const V=(a,u,c)=>new T.Vector3(a,u,c).normalize();   // along the body to the feet, up, toward the viewer
          const lr=()=>wp(B.LeftUpLeg).sub(wp(B.RightUpLeg)),lrA=()=>wp(B.LeftArm).sub(wp(B.RightArm));
          const U0=V(-1,.03,0),F0=V(0,1,.42);frame(B.Hips,lr(),wp(B.Neck).sub(wp(B.Hips)),U0.clone().cross(F0),U0);
          frame(B.Spine2,lrA(),wp(B.Neck).sub(wp(B.Spine2)),V(-1,.05,.05).cross(V(0,1,.6)),V(-1,.05,.05));
          const aim=(n,c,d)=>{const cur=wp(c).sub(wp(n)).normalize();turn(n,new T.Quaternion().setFromUnitVectors(cur,d))};
          // which side is nearer the viewer
          const nl=wp(B.LeftArm).z>wp(B.RightArm).z,N=nl?'Left':'Right',O=nl?'Right':'Left';
          aim(B[N+'Arm'],B[N+'ForeArm'],V(.35,-.12,.8));aim(B[N+'ForeArm'],B[N+'Hand'],V(.3,-.02,.9));aim(B[O+'Arm'],B[O+'ForeArm'],V(.75,-.02,-.55));aim(B[O+'ForeArm'],B[O+'Hand'],V(.75,.22,.62));
          aim(B[N+'UpLeg'],B[N+'Leg'],V(1,-.02,.04));aim(B[N+'Leg'],B[N+'Foot'],V(1,-.05,.05));aim(B[O+'UpLeg'],B[O+'Leg'],V(1,0,.02));aim(B[O+'Leg'],B[O+'Foot'],V(1,-.05,.02));
          for(const h of ['Left','Right'])for(const f of ['Thumb','Index','Middle','Ring','Pinky'])for(const k of [1,2,3]){const n=B[h+'Hand'+f+k];if(n&&f!=='Thumb'){const e=B[h+'Hand'+f+(k+1)];if(e){const d=wp(e).sub(wp(n)).normalize().lerp(up,k*.12).normalize();aim(n,e,d)}}}
          const hz=()=>wp(B.HeadTop_End||B.Head).sub(wp(B.Neck));{const U=V(-1,.02,.1),F=V(.12,.62,.8);const fwdNow=lrA().cross(wp(B.Neck).sub(wp(B.Spine2)));const Lh=lrA();frame(B.Head,Lh,hz(),U.clone().cross(F),U)}
          // hair fans out over the ground, loose cloth falls toward the feet
          const floor=Math.min(wp(B[N+'Foot']).y,wp(B.Hips).y-.1),hd0=wp(B.Head);const isHead=n=>{for(let q=n.parent;q;q=q.parent)if(q===B.Head)return true;return false};
          SK.bones.forEach(n=>{if(/mixamorig/.test(n.name)||!n.children.length)return;const c=n.children.find(q=>q.isBone);if(!c)return;const h=isHead(n),p0=wp(n),len=p0.distanceTo(wp(c));if(len<1e-4)return;const root=(()=>{let q=n;while(q.parent&&q.parent.isBone&&!/mixamorig/.test(q.parent.name))q=q.parent;return q})();let L=0;for(let q=root;q;){const e=q.children.find(t=>t.isBone);if(!e)break;L+=wp(q).distanceTo(wp(e));q=e}
            if(h&&L<.2)return;const y=Math.max(-.9,Math.min(.2,(floor+.015-p0.y)/len));const side=h?(wp(root).z-hd0.z)*7:0;const d=h?V(-.75,0,side+.25):V(1,0,(p0.z)*.6);d.multiplyScalar(Math.sqrt(1-y*y));d.y=y;aim(n,c,d)});
          m.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh)o.visible=false});m.updateMatrixWorld(true);
          m.traverse(o=>{if(o.isBone){o.getWorldPosition(v);bb.expandByPoint(v)}});const C=bb.getCenter(new T.Vector3()),H=wp(B.Head),P=wp(B.Hips);
          const nrm=cam0;const out=[];
          const keys=[];m.traverse(o=>{if(o.morphTargetDictionary)keys.push(...Object.keys(o.morphTargetDictionary))});
          m.updateMatrixWorld(true);const fb=new T.Box3();{const p=FM.geometry.attributes.position;for(let i=0;i<p.count;i+=3){FM.getVertexPosition(i,v);v.applyMatrix4(FM.matrixWorld);fb.expandByPoint(v)}}const Q=fb.getCenter(new T.Vector3()),fs=fb.getSize(new T.Vector3());Q.copy(C);const ft=wp(B[N+'Foot']),hx=wp(B.Head);const LEN=ft.x-hx.x;Q.set((ft.x+hx.x)/2-LEN*.06,fb.getCenter(new T.Vector3()).y-LEN*.02,hx.z);const sc=LEN*1.5*900/1500/2.35;m.traverse(o=>{if(o.isMesh)for(const t of [].concat(o.material))if(t&&t.roughness!==undefined){t.roughness=1;t.metalness=0;t.envMapIntensity=0}});
          for(const e of [.2]){const cam=new T.PerspectiveCamera(14,1500/900,.1,60),D=sc*2.35/(2*Math.tan(14*Math.PI/360));cam.position.copy(Q).addScaledVector(nrm,D*Math.cos(e));cam.position.y=Q.y+D*Math.sin(e);cam.lookAt(Q);R.render(s,cam);out.push(R.domElement.toDataURL('image/png'));const n2=wp(B.Neck).project(cam),h2=wp(B.Head).project(cam);const hp=wp(B.Hips).project(cam),kn=wp(B[N+'Leg']).project(cam);window._n=[(hp.x+1)*750,(kn.x+1)*750,(n2.x+1)*750,(1-n2.y)*450,(h2.x+1)*750,(1-h2.y)*450]}
          return {keys:[...new Set(keys)],n:window._n,out,size:bb.getSize(new T.Vector3()).toArray(),head:H.toArray(),hip:P.toArray()}}""")
        json.dump(r['n'],open(f'{OUT}/{i}.json','w')); print(i,r['keys'][:8],[round(x,2) for x in r['size']],'head',[round(x,2) for x in r['head']],'hip',[round(x,2) for x in r['hip']])
        for n,u in enumerate(r['out']): open(f'{OUT}/{i}_{n}.png','wb').write(base64.b64decode(u.split(',')[1]))
    b.close()
