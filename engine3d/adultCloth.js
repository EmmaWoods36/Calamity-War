/**
 * Optional Calamity QA adapter (Shun, v1.28 review): very light cloth follow on Esther's bodice and Mahje's top (shape keys,
 * 1-2.5 mm). Only for confirmed adult women through the stock age gate (secondary.js), off with Character physics off,
 * and only when physics.json sets reviewClothFollow:true for that character.
 * Call attachAdultClothFollow only for review GLB; call update() after SecondaryRig.update(dt).
 * 0 remains exact geometry. Stock age gate and Off are both honored.
 */
import { chestPhysicsAllowed, physicsConfig, settings } from './secondary.js';
const REVIEW_ONLY = new Set(['esther', 'mahje']);
const LEFT = 'CW_Adult_Cloth_L', RIGHT = 'CW_Adult_Cloth_R';
export function attachAdultClothFollow(id, root) {
  if (!REVIEW_ONLY.has(id) || !chestPhysicsAllowed(id) || !root?.traverse) return null;
  const drivers = [];
  const channels = [];
  const labels = ['SM_Chest_L','SM_Chest_R'];
  root.traverse(n => {
    if (n.isBone && labels.includes(n.name)) {
      drivers[labels.indexOf(n.name)] = { object: n, restQ: n.quaternion.clone() };
    }
    if (n.isSkinnedMesh && n.morphTargetDictionary && n.morphTargetInfluences) {
      const indices = [LEFT, RIGHT].map(k => n.morphTargetDictionary[k]);
      if (indices.every(Number.isInteger)) channels.push({ node: n, indices });
    }
  });
  if (!drivers[0] || !drivers[1] || !channels.length) return null;
  const ref = drivers[0].restQ.clone();
  const reviewMaxRadians = (id === 'esther' ? 2.7 : 3.2) * Math.PI / 180;
  function current(driver) {
    // Bone local X is pitch because its short +Y tail is aimed forward.
    ref.copy(driver.restQ).invert().multiply(driver.object.quaternion).normalize();
    const x = ref.w < 0 ? -ref.x : ref.x;
    return Math.max(-1, Math.min(1, -(2*Math.atan2(x, Math.abs(ref.w)))/reviewMaxRadians));
  }
  function write(m) {
    for (const c of channels) {
      c.node.morphTargetInfluences[c.indices[0]] = m[0];
      c.node.morphTargetInfluences[c.indices[1]] = m[1];
    }
  }
  // Mahje's existing morphs stay local to her top. Her authored bone pitch is
  // effectively flat in the default combat retarget, so use a small inertial
  // response to the fighter's actual movement on that path.
  let last = null, vx = 0, vy = 0, smoothTarget = 0, displacement = 0, speed = 0;
  function clear() {
    last = null; vx = vy = smoothTarget = displacement = speed = 0;
    write([0,0]);
  }
  return {
    reset: clear,
    update(f, dt) {
      // Review consent is opt-in. The default GLB and absent exact review flag do not move.
      const team = physicsConfig()?.characters?.[id];
      if (!chestPhysicsAllowed(id) || !(settings.intensity > 0) || team?.chest === false ||
          team?.reviewClothFollow !== true) { clear(); return; }
      if (id !== 'mahje' || !f || !Number.isFinite(f.x) || !Number.isFinite(f.y)) {
        write(drivers.map(current)); return;
      }
      if (!(dt > 0) || dt > .11 || !last || Math.hypot(f.x-last.x, f.y-last.y) > .85) {
        clear(); last = { x:f.x, y:f.y }; return;
      }
      const h = Math.min(.05,dt);
      const nx=(f.x-last.x)/h, ny=(f.y-last.y)/h;
      const ay=Math.max(-44, Math.min(44,(ny-vy)/h));
      const lateral=Math.max(-20, Math.min(20,(Math.abs(nx)-Math.abs(vx))/h));
      const landing=last.y > .008 && f.y <= .008 ? Math.min(.44,Math.max(0,-vy)*.075) : 0;
      const target=Math.max(-.72,Math.min(.72,-ay*.018 + Math.abs(lateral)*.006 + landing));
      smoothTarget += (target-smoothTarget)*(1-Math.exp(-25*h));
      const k=17;
      speed=(speed + (smoothTarget-displacement)*k*k*h)*Math.exp(-2*.59*k*h);
      displacement += speed*h;
      last={x:f.x,y:f.y}; vx=nx; vy=ny;
      const gain=Math.min(1.25,settings.intensity);
      write(drivers.map(d => gain*Math.max(-.74,Math.min(.74,displacement+.15*current(d)))));

    }
  };
}
