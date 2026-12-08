// =====================================================================================================
// Real 3D fighters rebuilt from four-view turnarounds (v0.86 experiment; tools/mesh3d/build.py).
// The mesh is painted from all four views at once: each vertex blends the front, back and side drawings by which way
// it faces (views that can't see it are switched off), so the character keeps the artwork's look from any angle.
// It is skinned to the engine's own fighter rig, so every pose the combat engine already animates moves it.
// =====================================================================================================
import * as THREE from 'three';

const BASE = new URL('../assets/models3d/', import.meta.url).href;
const cache = new Map();
let index = null;
export const meshIndexReady = fetch(BASE + 'index.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).then(j => (index = j || {})).catch(() => (index = {}));
export function hasMesh(id) { return !!(index && index[id] && index[id].enabled !== false); }

export function loadMesh(id) {
  if (cache.has(id)) return cache.get(id);
  const p = Promise.all([fetch(`${BASE}${id}/mesh.json`).then(r => r.json()), fetch(`${BASE}${id}/mesh.bin`).then(r => r.arrayBuffer()),
    new Promise(res => new THREE.TextureLoader().load(`${BASE}${id}/skin.webp`, res, undefined, () => res(null)))])
    .then(([hdr, buf, tex]) => {
      const g = new THREE.BufferGeometry();
      const A = (name) => { const a = hdr.attrs[name]; const T = a.type === 'f32' ? Float32Array : a.type === 'u16' ? Uint16Array : Uint32Array; return new T(buf, a.offset, a.count); };
      g.setAttribute('position', new THREE.BufferAttribute(A('position'), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(A('normal'), 3));
      g.setAttribute('uvA', new THREE.BufferAttribute(A('uvA'), 4));
      g.setAttribute('uvB', new THREE.BufferAttribute(A('uvB'), 4));
      g.setAttribute('vw', new THREE.BufferAttribute(A('vw'), 4));
      { const ua = A('uvA'), uv = new Float32Array(ua.length / 2); for (let i = 0, j = 0; i < ua.length; i += 4, j += 2) { uv[j] = ua[i]; uv[j + 1] = ua[i + 1]; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(A('skinIndex'), 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(A('skinWeight'), 4));
      g.setIndex(new THREE.BufferAttribute(A('index'), 1));
      g.computeBoundingSphere();
      if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; }
      return { hdr, geometry: g, texture: tex };
    });
  cache.set(id, p); return p;
}

export function viewBlendMaterial(tex, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: opts.roughness ?? .82, metalness: 0, envMapIntensity: .35 });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 uvA; attribute vec4 uvB; attribute vec4 vw; varying vec4 vUvA; varying vec4 vUvB; varying vec4 vVW;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvUvA = uvA; vUvB = uvB; vVW = vw;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vUvA; varying vec4 vUvB; varying vec4 vVW;')
      .replace('#include <map_fragment>', `
        vec4 cF = texture2D(map, vUvA.xy), cB = texture2D(map, vUvA.zw), cR = texture2D(map, vUvB.xy), cL = texture2D(map, vUvB.zw);
        vec4 tcol = cF * vVW.x + cB * vVW.y + cR * vVW.z + cL * vVW.w;
        diffuseColor *= tcol;`)
      // anime look: part of the artwork's own colour is self-lit, so dark outfits keep their design in dim arenas
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += tcol.rgb * selfLit;')
      .replace('#include <common>', '#include <common>\nuniform float selfLit;');
    sh.uniforms.selfLit = m.userData.selfLit;
  };
  m.userData.selfLit = { value: opts.selfLit ?? .42 };
  m.customProgramCacheKey = () => 'cwViewBlend';
  // the shader needs a uv attribute to exist for USE_MAP's default path
  return m;
}

// Fit the procedural rig to the mesh's own joints, then skin the mesh to it.
// The rig keeps driving every pose; only its pivot offsets change (its own procedural meshes are hidden).
export function attachMesh(model, data) {
  const rig = model.userData.rig, L = data.hdr.landmarks;
  const set = (o, x, y, z = 0) => o.position.set(x, y, z);
  // hips at the measured hip height, legs at the measured stance width
  rig.hips.position.y = L.hipY; rig.restHipY = L.hipY;
  set(rig.spine, 0, .04); set(rig.chest, 0, L.chestY - L.hipY - .04); set(rig.neck, 0, L.neckY - L.chestY); set(rig.head, 0, .06);
  set(rig.thL, L.legLX, 0); set(rig.thR, L.legRX, 0);
  set(rig.shL, 0, -(L.hipY - L.kneeY)); set(rig.shR, 0, -(L.hipY - L.kneeY));
  set(rig.ftL, 0, -(L.kneeY - L.ankleY)); set(rig.ftR, 0, -(L.kneeY - L.ankleY));
  const arm = (s) => {
    const sh = L['sh' + s], wr = L['wr' + s]; if (!sh) return 0;
    set(rig['ua' + s], sh[0], sh[1] - L.chestY);
    const dx = wr[0] - sh[0], dy = wr[1] - sh[1], len = Math.hypot(dx, dy);
    set(rig['fa' + s], 0, -len * .5); set(rig['hand' + s], 0, -len * .5);
    return Math.atan2(dx, -dy);   // A-pose angle away from the body
  };
  const aL = arm('L'), aR = arm('R');
  // bind pose: everything neutral, arms out in the turnaround's A-pose
  const saved = {}; for (const k in rig.all) { saved[k] = rig.all[k].rotation.clone(); rig.all[k].rotation.set(0, 0, 0); }
  const rootPos = model.position.clone(), rootRot = model.rotation.clone(), rootScale = model.scale.clone();
  model.position.set(0, 0, 0); model.rotation.set(0, 0, 0); model.scale.set(1, 1, 1);
  rig.uaL.rotation.z = aL; rig.uaR.rotation.z = aR;
  model.updateMatrixWorld(true);
  const bones = data.hdr.bones.map(b => rig.all[b]);
  const skel = new THREE.Skeleton(bones, bones.map(b => new THREE.Matrix4().copy(b.matrixWorld).invert()));
  const mesh = new THREE.SkinnedMesh(data.geometry, viewBlendMaterial(data.texture));
  mesh.name = 'mesh3d'; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  // attached bind: three.js cancels the mesh's own world transform each frame, so only the bones place it
  model.add(mesh); model.updateMatrixWorld(true);
  mesh.bind(skel);
  for (const k in rig.all) rig.all[k].rotation.copy(saved[k]);
  model.position.copy(rootPos); model.rotation.copy(rootRot); model.scale.copy(rootScale);
  // the rig's procedural body parts hide; the rebuilt body takes over (weapons stay: the turnaround has none)
  const keep = new Set(); (rig.weapons || []).forEach(w => w.traverse(o => keep.add(o)));
  // (a hidden layer, not .visible: the engine toggles visibility of face/blade parts every frame)
  model.traverse(o => { if ((o.isMesh || o.isLine || o.isPoints) && o !== mesh && !keep.has(o)) o.layers.set(5); });
  model.userData.mesh3d = mesh;
  return mesh;
}
