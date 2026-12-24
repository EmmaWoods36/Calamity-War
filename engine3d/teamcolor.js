// Team colours (v1.28, sports work order): one rig per athlete, recoloured at runtime through a palette slot.
// A model's team-colour area is a greyscale mask over its base-colour texture (white = team fabric), named in
// assets/models3d/index.json as  "team": { "mask": "<id>/<id>_team_mask.png", "gain": 2 }.
// Inside the mask the fabric takes the team colour and keeps its own shading (folds, wear); everything outside the mask
// (skin, trim, glyphs, metal) is untouched. An athlete without a mask yet keeps their look and shows the team colour on the
// ring and the HUD only, so no rig is duplicated per colour.
import * as THREE from 'three';
import { glbEntry, glbNow } from './mesh3d.js';

export const TEAM_COLORS = { red: '#d8262a', blue: '#2a5fe0', green: '#1fa84a', purple: '#8a3ad8' };
export const TEAM_ORDER = ['red', 'blue', 'green', 'purple'];
const BASE = new URL('../assets/models3d/', import.meta.url).href;
const masks = {};
function maskTex(url) { if (!masks[url]) { const t = new THREE.TextureLoader().load(url); t.flipY = false; t.colorSpace = THREE.NoColorSpace; masks[url] = t; } return masks[url]; }   // glTF UVs: no flip

export function hasTeamMask(id) { const e = glbEntry(id); return !!(e && ((e.team && e.team.mask) || e.teamVariants)); }
// v1.28 (Shun's four-team pack): sports models carry Blue / Red / Purple / Green as glTF material variants
// (KHR_materials_variants) that differ only in the base-colour atlas, so a team colour is a texture swap on the same rig.
function applyVariant(model, id, e, colour) {
  const root = (model.userData.glbBase && model.userData.glbBase.g) || model, done = paintVariant(root, glbNow(id, e), colour); if (done) model.userData.teamVariant = done; return !!done;
}
// v1.32.0 any body with colour variants (a transformed sports model too), given the scene to paint and its loaded file
export function paintVariant(root, g, colour) {
  const json = g && g.parser && g.parser.json; if (!json) return false;
  const names = (json.extensions?.KHR_materials_variants?.variants || []).map(v => v.name.toLowerCase());
  const vi = names.indexOf(String(colour).toLowerCase()); if (vi < 0) return false;
  const prim = json.meshes?.[0]?.primitives?.[0], map = prim?.extensions?.KHR_materials_variants?.mappings?.find(m => m.variants.includes(vi));
  const ti = map && json.materials[map.material]?.pbrMetallicRoughness?.baseColorTexture?.index; if (ti == null) return false;
  root.userData.teamVariant = names[vi];
  g.parser.getDependency('texture', ti).then(tex => {
    if (root.userData.teamVariant !== names[vi]) return;   // a later call won
    tex.colorSpace = THREE.SRGBColorSpace;
    root.traverse(o => {
      if (!o.isMesh || !o.material || Array.isArray(o.material) || !o.material.map || /^CW_/.test(o.material.name)) return;   // v1.46 the painted face has its own picture
      if (!o.userData.teamVarMat) {   // per athlete (a mirror match can wear two colours); keep mesh3d's fighter look
        const prev = o.material, m = prev.clone(); m.onBeforeCompile = prev.onBeforeCompile; m.customProgramCacheKey = prev.customProgramCacheKey;
        o.material = m; o.userData.teamVarMat = true;
      }
      const m = o.material, wasEm = m.emissiveMap === m.map;
      m.map = tex; if (wasEm || m.emissiveMap) m.emissiveMap = tex; m.needsUpdate = true;
    });
  });
  return names[vi];
}
// recolour a loaded athlete model; colour: a TEAM_COLORS key or a css colour. Returns true when a mask was applied.
export function applyTeamColor(model, id, colour) {
  const e = glbEntry(id), col = new THREE.Color(TEAM_COLORS[colour] || colour || '#ffffff');
  if (e && e.teamVariants && TEAM_COLORS[colour] && applyVariant(model, id, e, colour)) return true;
  if (!e || !e.team || !e.team.mask) return false;
  const tex = maskTex(BASE + e.team.mask), gain = e.team.gain ?? 2;
  let done = false;
  model.traverse(o => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || !o.material.map || /^CW_/.test(o.material.name)) return;   // v1.46 the painted face has its own picture
    if (o.userData.teamU) { o.userData.teamU.teamCol.value.copy(col); done = true; return; }
    const prev = o.material.onBeforeCompile, prevKey = o.material.customProgramCacheKey ? o.material.customProgramCacheKey() : '';
    const m = o.material.clone(); o.material = m;               // per athlete: a mirror match can wear two colours
    const U = { teamCol: { value: col.clone() }, teamMask: { value: tex }, teamGain: { value: gain } }; o.userData.teamU = U;
    m.onBeforeCompile = (sh, r) => {
      if (prev) prev.call(m, sh, r);                             // keep the fighter look (rim, fill) from mesh3d
      Object.assign(sh.uniforms, U);
      const fx = uv => `{ float tm = texture2D(teamMask, ${uv}).r; vec3 c0 = COL; float lum = dot(c0, vec3(.299, .587, .114)); COL = mix(c0, teamCol * clamp(lum * teamGain, 0., 1.4), tm); }`;
      sh.fragmentShader = 'uniform vec3 teamCol; uniform sampler2D teamMask; uniform float teamGain;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\n' + fx('vMapUv').replace(/COL/g, 'diffuseColor.rgb'))
        // the self-lit part of the artwork (mesh3d uses the map as emissive) takes the team colour too
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_EMISSIVEMAP\n' + fx('vEmissiveMapUv').replace(/COL/g, 'totalEmissiveRadiance') + '\n#endif');
    };
    m.customProgramCacheKey = () => prevKey + '|team-mask-v2';
    m.needsUpdate = true; done = true;
  });
  return done;
}
