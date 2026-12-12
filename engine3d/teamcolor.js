// Team colours (v1.28, sports work order): one rig per athlete, recoloured at runtime through a palette slot.
// A model's team-colour area is a greyscale mask over its base-colour texture (white = team fabric), named in
// assets/models3d/index.json as  "team": { "mask": "<id>/<id>_team_mask.png", "gain": 2 }.
// Inside the mask the fabric takes the team colour and keeps its own shading (folds, wear); everything outside the mask
// (skin, trim, glyphs, metal) is untouched. An athlete without a mask yet keeps their look and shows the team colour on the
// ring and the HUD only, so no rig is duplicated per colour.
import * as THREE from 'three';
import { glbEntry } from './mesh3d.js';

export const TEAM_COLORS = { red: '#d8262a', blue: '#2a5fe0', green: '#1fa84a', purple: '#8a3ad8' };
export const TEAM_ORDER = ['red', 'blue', 'green', 'purple'];
const BASE = new URL('../assets/models3d/', import.meta.url).href;
const masks = {};
function maskTex(url) { if (!masks[url]) { const t = new THREE.TextureLoader().load(url); t.flipY = false; t.colorSpace = THREE.NoColorSpace; masks[url] = t; } return masks[url]; }   // glTF UVs: no flip

export function hasTeamMask(id) { const e = glbEntry(id); return !!(e && e.team && e.team.mask); }
// recolour a loaded athlete model; colour: a TEAM_COLORS key or a css colour. Returns true when a mask was applied.
export function applyTeamColor(model, id, colour) {
  const e = glbEntry(id), col = new THREE.Color(TEAM_COLORS[colour] || colour || '#ffffff');
  if (!e || !e.team || !e.team.mask) return false;
  const tex = maskTex(BASE + e.team.mask), gain = e.team.gain ?? 2;
  let done = false;
  model.traverse(o => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || !o.material.map) return;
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
