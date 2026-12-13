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
  return {
    reset() { write([0,0]); },
    update() {
      // Review consent is opt-in. The default GLB and absent exact review flag do not move.
      const team = physicsConfig()?.characters?.[id];
      if (!chestPhysicsAllowed(id) || !(settings.intensity > 0) || team?.chest === false ||
          team?.reviewClothFollow !== true) { write([0, 0]); return; }
      write(drivers.map(current));
    }
  };
}
