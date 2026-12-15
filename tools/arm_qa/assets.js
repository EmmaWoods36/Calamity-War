async () => {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const M = await import('./engine3d/mesh3d.js');
  const T = await import('three');
  const verify = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  await M.meshIndexReady;
  const skinned = (root) => {
    const parts = [];
    root.traverse((o) => {
      if (o.isSkinnedMesh) parts.push(o);
    });
    return parts;
  };
  const path = M.glbEntry('dammo').forms.dammoOverflow;
  const src = skinned((await new GLTFLoader().loadAsync('./assets/models3d/' + path)).scene);
  const loaded = skinned((await M.loadGLB('dammo:dammoOverflow', { glb: path })).scene);
  verify(src.length === 2 && loaded.length === 1, 'Expected body plus coat tails, merged once');
  const dst = loaded[0],
    geom = dst.geometry;
  let verts = 0,
    indices = 0;
  for (const o of src) {
    const g = o.geometry;
    verify(
      o.skeleton.bones.every(
        (b, i) =>
          b.name === dst.skeleton.bones[i].name &&
          o.skeleton.boneInverses[i].equals(dst.skeleton.boneInverses[i]),
      ),
      'Skeleton or bind pose changed',
    );
    for (const [k, attr] of Object.entries(g.attributes)) {
      const a = geom.attributes[k];
      verify(a.itemSize === attr.itemSize && a.normalized === attr.normalized, k + ' layout changed');
      for (let i = 0; i < attr.count; i++)
        for (let j = 0; j < attr.itemSize; j++) {
          if (a.getComponent(i + verts, j) !== attr.getComponent(i, j))
            throw Error(k + ' changed at vertex ' + i);
        }
    }
    for (let i = 0; i < g.index.count; i++)
      if (geom.index.getX(indices + i) !== g.index.getX(i) + verts) throw Error('Triangle order changed');
    verts += g.attributes.position.count;
    indices += g.index.count;
  }
  verify(verts === geom.attributes.position.count && indices === geom.index.count, 'Geometry count changed');
  const coat = dst.skeleton.bones.filter((b) => /SM_Cloth_DammoCoat/i.test(b.name)).length;
  verify(coat === 16, 'Expected 16 coat joints');
  const results = {
    dammo: {
      verts,
      triangles: indices / 3,
      coat,
      types: src.map((o) => o.geometry.attributes.skinIndex.array.constructor.name),
      dst: geom.attributes.skinIndex.array.constructor.name,
    },
  };
  const nico = skinned((await M.loadGLB('nico')).scene);
  results.nico = nico.map((o) => o.userData.mergedParts || 1);
  verify(
    nico.some((o) => o.userData.mergedParts > 1),
    'Nico batching lost',
  );
  for (const sports of [false, true]) {
    const e = M.glbEntry('mammon'),
      file = (sports ? e.sportsForms : e.forms).chimeraForm;
    const data = await M.loadGLB('mammon:chimeraForm', { glb: file });
    const model = new T.Group();
    model.userData.rig = {};
    const g = M.attachGLB(model, data, {}, 1.9);
    const parts = skinned(g),
      hair = parts.filter((o) => o.material.name.startsWith('CW_HairOverWings'));
    const others = parts.filter((o) => !hair.includes(o));
    verify(hair.length === 2 && others.length > 0, 'Missing Horned Beast hair or body');
    for (const o of hair) {
      verify(
        o.geometry.attributes._cwpull?.count === o.geometry.attributes.position.count,
        'Hair mask missing',
      );
      verify(
        others.every((p) => p.material.customProgramCacheKey() !== o.material.customProgramCacheKey()),
        'Body and hair share a shader key',
      );
      const sh = {
        uniforms: {},
        vertexShader: '#include <common>\n#include <project_vertex>',
        fragmentShader: '',
      };
      o.material.onBeforeCompile(sh);
      verify(
        sh.vertexShader.includes('_cwpull') && sh.vertexShader.includes('cwNear'),
        'No depth adjustment',
      );
    }
    const hairs = new Set(parts.flatMap((o) => o.skeleton.bones.filter((b) => /^SM_Hair_L\d/.test(b.name))));
    results[sports ? 'mammonSports' : 'mammon'] = { hairParts: hair.length, lockBones: hairs.size };
    verify(hairs.size > 0, 'Missing hair bones');
  }
  return results;
};
