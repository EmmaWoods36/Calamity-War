// =====================================================================================================
// 2.5D fighters (v0.83): the characters' own art, standing in the 3D arena.
//
// Every fighter with a sprite set in assets/fighters/ (built from assets/sprites/ by tools/fighters25d/build.py)
// is drawn as a camera-facing card showing the pose that matches its sim state, scaled to its canon height and
// flipped to face its opponent. The procedural rig still runs underneath (hit sparks, aura and camera shots read
// its bones) but is moved to a hidden layer. Fighters without art (generic soldiers, locked characters) keep the
// procedural model; each fighter's source is logged once per fight and exposed as CW3D.assetReport().
// =====================================================================================================
import * as THREE from 'three';

const BASE = new URL('../assets/fighters/', import.meta.url).href;
// dante_aries: the game's Dante id. His art is the bearded greatsword warlord in fighters/dante/ (matches his select card,
// portrait and VS art). The fighters/dante_aries/ folder holds a spear fighter in Awar Aries' design (same spear,
// coat and red flames as fighters/awar/), mislabeled in the source pack, so it is never used for Dante.
const ALIAS = { handler: 'tenganisha', dummy: 'training_dummy_shadow', training_dummy: 'training_dummy_shadow', dante_aries: 'dante' };
export const HIDDEN_LAYER = 5;

let manifest = null;
export const manifestReady = fetch(BASE + 'manifest.json', { cache: 'force-cache' })
  .then(r => (r.ok ? r.json() : null)).then(m => { manifest = m || {}; return manifest; })
  .catch(() => { manifest = {}; return manifest; });

const loader = new THREE.TextureLoader();
const texCache = new Map();
function tex(key, pose) {
  const url = `${BASE}${key}/${pose}.webp`;
  let t = texCache.get(url);
  if (!t) {
    t = loader.load(url, tt => { tt.userData.ready = true; });
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    texCache.set(url, t);
  }
  return t;
}

// v1.19 (Shun's identity audit): a sprite set that depicts somebody else is never used - Miwa's published 2D fighter set
// is Rose (green curls, gold armour). Miwa shows her placeholder 3D figure, labelled pending, until her approved art/model.
export const WRONG_ART = { miwa: 'published fighter sprites depict Rose' };
export function spriteKey(id) { const k = ALIAS[id] || id; if (WRONG_ART[k]) return null; return manifest && manifest[k] ? k : null; }
export function hasSprites(id) { return !!spriteKey(id); }
export function preload(id, withMasks) { const k = spriteKey(id); if (!k) return; const P = manifest[k].poses; const fl = manifest[k].flipFiles ? ['', '.f'] : ['']; Object.keys(P).forEach(p => { if (!P[p].src) fl.forEach(x => { tex(k, p + x); if (withMasks) tex(k, p + x + '.m'); }); }); }

// soft round contact shadow
let shadowTex = null;
function blobTex() {
  if (shadowTex) return shadowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(.6, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  shadowTex = new THREE.CanvasTexture(c); return shadowTex;
}

const GEO = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);
const _c = new THREE.Color();

// PvP palettes: outfit-only recolour from the set's mask textures (R = top garment, G = bottom garment).
// Done in sRGB space to match tools/fighters25d/sheet.py, which measured each garment's shading range in the canon art.
const PAL_GLSL = `
#if defined(USE_PAL) && defined(USE_MAP)
  {
    vec3 pm = texture2D(palMask, vMapUv).rgb;
    vec3 sc = pow(max(sampledDiffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
    float lum = dot(sc, vec3(.299, .587, .114));
    float sT = clamp((lum - palRefT.x) / max(palRefT.y - palRefT.x, .02), 0., 1.);
    float sB = clamp((lum - palRefB.x) / max(palRefB.y - palRefB.x, .02), 0., 1.);
    vec3 nT = clamp(palTop * (.42 + .95 * sT) + max(sT - .85, 0.) * .6, 0., 1.);
    vec3 nB = clamp(palBot * (.42 + .95 * sB) + max(sB - .85, 0.) * .6, 0., 1.);
    sc = mix(sc, nT, pm.r * palOn.x);
    sc = mix(sc, nB, pm.g * palOn.y);
    diffuseColor.rgb = diffuse * pow(sc, vec3(2.2));
  }
#endif
#ifdef USE_MAP
  {
    // v0.85 lighting so the art sits in the scene: a rim of the stage's back light on the edge facing it,
    // and a little contact darkening at the feet
    float aHere = sampledDiffuseColor.a;
    float aNext = texture2D(map, vMapUv + rimDir * texel * 5.0).a;
    float rim = clamp(aHere - aNext, 0., 1.) * rimOn;
    diffuseColor.rgb += rimCol * rim * .6;
    diffuseColor.rgb *= mix(.7, 1., smoothstep(0., .13, vMapUv.y));
    // v0.94 battle damage: grime, scuffs and bruise-darkening build up as the fighter loses health (inside the art only),
    // plus a few small cuts when blood is on. Restrained on purpose: the drawing must stay readable.
    if (dmgK > .02) {
      vec2 q = vMapUv * vec2(7., 13.);
      vec2 qi = floor(q), qf = fract(q); qf = qf * qf * (3. - 2. * qf);
      float h00 = fract(sin(dot(qi, vec2(127.1, 311.7))) * 43758.5), h10 = fract(sin(dot(qi + vec2(1, 0), vec2(127.1, 311.7))) * 43758.5);
      float h01 = fract(sin(dot(qi + vec2(0, 1), vec2(127.1, 311.7))) * 43758.5), h11 = fract(sin(dot(qi + vec2(1, 1), vec2(127.1, 311.7))) * 43758.5);
      float nz = mix(mix(h00, h10, qf.x), mix(h01, h11, qf.x), qf.y);
      float fine = fract(sin(dot(floor(vMapUv * 240.), vec2(12.99, 78.23))) * 43758.5);
      float grime = smoothstep(1. - dmgK * .85, 1.05 - dmgK * .85, nz + fine * .12) * aHere;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.6, .54, .5), grime * .7);
      // scuffs: short pale scratches in random cells
      vec2 cq = vMapUv * vec2(16., 30.), ci = floor(cq), cf = fract(cq);
      float cr = fract(sin(dot(ci, vec2(41.3, 289.1))) * 43758.5);
      if (cr > 1. - dmgK * .18) {
        float ang = cr * 31.4; vec2 dir2 = vec2(cos(ang), sin(ang));
        float dl = abs(dot(cf - .5, vec2(-dir2.y, dir2.x))), along = abs(dot(cf - .5, dir2));
        float line = (1. - smoothstep(.02, .07, dl)) * (1. - smoothstep(.25, .38, along)) * aHere;
        vec3 cutC = dmgBlood > .5 && cr > 1. - dmgK * .07 ? vec3(.42, .03, .04) : diffuseColor.rgb * 1.35 + .04;
        diffuseColor.rgb = mix(diffuseColor.rgb, cutC, line * .8);
      }
    }
  }
#endif
`;
function palMaterial(u, extra) {
  const m = new THREE.MeshBasicMaterial(extra);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D palMask; uniform vec3 palTop; uniform vec3 palBot; uniform vec2 palRefT; uniform vec2 palRefB; uniform vec2 palOn; uniform vec3 rimCol; uniform vec2 rimDir; uniform vec2 texel; uniform float rimOn; uniform float dmgK; uniform float dmgBlood;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + PAL_GLSL);
  };
  m.customProgramCacheKey = () => 'cwpal' + (m.defines && m.defines.USE_PAL ? 1 : 0);
  return m;
}
const _srgb = h => { const c = new THREE.Color(); c.setStyle(h, THREE.SRGBColorSpace); return new THREE.Vector3(...c.convertLinearToSRGB().toArray()); };

export function paletteCount(id) { const k = spriteKey(id); return k && manifest[k].palettes ? manifest[k].palettes.list.length : 0; }
export function paletteNames(id) { const k = spriteKey(id); return k && manifest[k].palettes ? manifest[k].palettes.list.map(p => p.name) : []; }

export class SpriteFighter {
  constructor(scene, id, H, tint, palette = 0) {
    this.key = spriteKey(id); this.set = manifest[this.key]; this.H = H;
    this.k = H / this.set.idleH;                 // metres per sprite pixel
    this.base = new THREE.Color(tint || '#ffffff');
    const P = this.set.palettes, pal = P && palette > 0 ? P.list[palette % P.list.length] : null;
    this.pal = pal;
    this.u = { palMask: { value: null }, palTop: { value: _srgb(pal?.top || '#000') }, palBot: { value: _srgb(pal?.bot || '#000') },
      palRefT: { value: new THREE.Vector2(...(P?.ref.top || [0, 1])) }, palRefB: { value: new THREE.Vector2(...(P?.ref.bot || [0, 1])) },
      palOn: { value: new THREE.Vector2(pal?.top ? 1 : 0, pal?.bot ? 1 : 0) },
      rimCol: { value: new THREE.Color(0, 0, 0) }, rimDir: { value: new THREE.Vector2(1, 0) }, texel: { value: new THREE.Vector2(.002, .002) }, rimOn: { value: 0 }, dmgK: { value: 0 }, dmgBlood: { value: 1 } };
    this.ug = { ...this.u, palMask: { value: null }, rimOn: { value: 0 } };   // the cross-fade ghost keeps the old pose's mask
    const mk = (u = this.u) => { const m = palMaterial(u, { transparent: true, alphaTest: .3, side: THREE.DoubleSide, depthWrite: true, color: this.base.clone(), fog: true }); if (pal) m.defines = { USE_PAL: '' }; return m; };
    this.mesh = new THREE.Mesh(GEO, mk()); this.mesh.rotation.order = 'YXZ'; this.mesh.renderOrder = 2;
    this.ghost = new THREE.Mesh(GEO, mk(this.ug)); this.ghost.rotation.order = 'YXZ'; this.ghost.material.depthWrite = false; this.ghost.material.alphaTest = .05; this.ghost.visible = false;
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(.5, 24), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, color: '#000' }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.renderOrder = 1;
    // a flat silhouette cast away from the key light: the strongest cue that the fighter stands on this floor
    this.cast = new THREE.Mesh(GEO, new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .38, depthWrite: false, alphaTest: .25, fog: true }));
    this.cast.rotation.order = 'YXZ'; this.cast.renderOrder = 1;
    // wet floors mirror the fighter (fading with distance from the feet), like the reference's rain-soaked stone
    this.refl = new THREE.Mesh(GEO, (() => { const m = palMaterial(this.u, { transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, color: this.base.clone(), fog: true });
      if (pal) m.defines = { USE_PAL: '' };
      const ob = m.onBeforeCompile; m.onBeforeCompile = sh => { ob(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= pow(clamp(1.0 - vMapUv.y * 1.6, 0.0, 1.0), 1.6) * reflK;\n#include <opaque_fragment>').replace('#include <common>', '#include <common>\nuniform float reflK;'); sh.uniforms.reflK = this.reflK; };
      m.customProgramCacheKey = () => 'cwrefl' + (pal ? 1 : 0); return m; })());
    this.reflK = { value: 0 };
    this.refl.rotation.order = 'YXZ'; this.refl.renderOrder = 1; this.refl.visible = false;
    scene.add(this.mesh, this.ghost, this.shadow, this.cast, this.refl);
    this.pose = null; this.pop = 0; this.ghostT = 0; this.flipS = 1; this.t = 0;
    preload(id, !!pal);
    this.idleTex = tex(this.key, this.set.poses.idle.src || 'idle');
    this.idleMask = pal ? tex(this.key, (this.set.poses.idle.src || 'idle') + '.m') : null;
  }
  get ready() { return !!(this.idleTex.userData.ready && (!this.idleMask || this.idleMask.userData.ready)); }
  setPose(p, mirrored = false) {
    if (!this.set.poses[p]) p = 'idle';
    const want = p + (mirrored ? '<' : '');
    if (want === this.poseKey) return;
    // a pose the sheet lacks borrows its closest one; sets with symbols (Rai's 闇) have pre-mirrored files
    const file = (this.set.poses[p].src || p) + (mirrored ? '.f' : '');
    const t = tex(this.key, file);
    if (!t.userData.ready && this.pose) return;   // keep the last pose until the new one has loaded
    if (this.pal) { const mt = tex(this.key, file + '.m'); if (!mt.userData.ready && this.pose) return; this.ug.palMask.value = this.u.palMask.value; this.u.palMask.value = mt; }
    if (this.pose) { // cross-fade: the old pose lingers as a fading ghost
      this.ghost.material.map = this.mesh.material.map; this.ghost.material.needsUpdate = true;
      this.ghost.position.copy(this.mesh.position); this.ghost.rotation.copy(this.mesh.rotation); this.ghost.scale.copy(this.mesh.scale);
      this.ghostT = .11; this.ghost.visible = true;
    }
    this.pose = p; this.poseKey = want; this.mesh.material.map = t; this.mesh.material.needsUpdate = true; this.pop = 1;
    this.cast.material.map = tex(this.key, this.set.poses[p].src || p); this.cast.material.needsUpdate = true;
    this.u.texel.value.set(1 / this.set.poses[p].w, 1 / this.set.poses[p].h);
  }
  // o: { pose, x, y, z, yaw, camera, dt, visible, lunge (m, +forward), tilt (rad), squash, flash, shake, scale, opacity, tint }
  update(o) {
    const vis = o.visible && this.ready;
    if (o.damage !== undefined) { this.u.dmgK.value += (Math.max(0, Math.min(1, o.damage)) - this.u.dmgK.value) * .2; this.u.dmgBlood.value = o.blood === false ? 0 : 1; }
    this.mesh.visible = vis; this.shadow.visible = vis && o.y < 6; this.cast.visible = vis && !!o.light && o.y < 4;
    if (!vis) { this.ghost.visible = false; return; }
    this.t += o.dt;
    const cam = o.camera.position;
    const ang = Math.atan2(cam.x - o.x, cam.z - o.z);
    const rx = Math.cos(ang), rz = -Math.sin(ang);               // camera-right on the ground plane
    // face the opponent: their side of the screen decides the flip (the sim's yaw can lag during sidesteps)
    const fwd = o.ox !== undefined && Math.hypot(o.ox - o.x, o.oz - o.z) > .05 ? (o.ox - o.x) * rx + (o.oz - o.z) * rz : Math.sin(o.yaw) * rx + Math.cos(o.yaw) * rz;
    if (Math.abs(fwd) > .04) this.flipS = Math.sign(fwd);
    let flip = this.flipS * this.set.facing;
    const pre = !!this.set.flipFiles && flip < 0;       // use the pre-mirrored art instead of a negative scale
    this.setPose(o.pose, pre);
    const P = this.set.poses[this.pose] || this.set.poses.idle;
    const usingPre = this.poseKey && this.poseKey.endsWith('<');
    const ax = usingPre ? P.w - P.ax : P.ax;
    if (usingPre) flip = 1;
    const sc = (o.scale || 1) * this.k;
    this.pop = Math.max(0, this.pop - o.dt * 12);
    const popK = 1 + this.pop * .035;
    const breathe = this.pose === 'idle' || this.pose === 'guard' ? Math.sin(this.t * 3.1) * .012 : 0;
    const sq = o.squash || 0;
    const w = P.w * sc * popK * (1 - breathe * .5 - sq * .5), h = P.h * sc * popK * (1 + breathe + sq);
    // the body centre (ax) sits on the fighter's position; lunge pushes the card toward the opponent
    const off = (ax - P.w / 2) * sc * -flip + (o.lunge || 0) * this.flipS + (o.shake ? (Math.random() - .5) * o.shake : 0);
    // whoever is acting draws in front: nudge the card toward the camera so overlapping fighters don't slice through each other
    const fz = o.front || 0, fx = Math.sin(ang) * fz, fzz = Math.cos(ang) * fz;
    this.mesh.position.set(o.x + rx * off + fx, o.y, o.z + rz * off + fzz);
    this.mesh.rotation.set(0, ang, (o.tilt || 0) * this.flipS);
    this.mesh.scale.set(w * flip, h, 1);
    // tint: stage light + hit flash
    const m = this.mesh.material;
    m.color.copy(o.tint || this.base);
    if (o.flash) { _c.setRGB(2.2, 2.0, 2.0); m.color.lerp(_c, Math.min(1, o.flash)); }
    m.opacity = o.opacity ?? 1; m.transparent = true;
    // rim light from the stage's back light, on whichever edge faces it on screen
    if (o.rim) {
      const lx = o.rim.pos.x - o.x, lz = o.rim.pos.z - o.z, side = Math.sign(lx * rx + lz * rz) || 1;
      this.u.rimCol.value.copy(o.rim.color).multiplyScalar(o.rim.k ?? .8); this.u.rimOn.value = 1;
      this.u.rimDir.value.set(side * (usingPre ? 1 : Math.sign(flip)), .35);
    }
    // cast silhouette: lies on the floor, pointing away from the key light, shortened by the light's height
    if (o.light && this.cast.visible) {
      const dx = o.x - o.light.x, dz = o.z - o.light.z, dl = Math.hypot(dx, dz) || 1;
      const len = Math.min(1.1, Math.max(.35, (o.light.y > 0 ? dl / o.light.y : 1))) * .75;
      this.cast.material.map = this.cast.material.map || m.map;
      this.cast.rotation.set(-Math.PI / 2, Math.atan2(-dx / dl, -dz / dl), 0);
      this.cast.position.set(o.x, .03, o.z);
      this.cast.scale.set(P.w * sc * (usingPre ? -1 : flip) * .95, P.h * sc * len, 1);
      this.cast.material.opacity = .36 / (1 + Math.max(0, o.y) * .8);
    }
    // floor reflection
    this.refl.visible = !!o.reflect && vis;
    if (this.refl.visible) {
      this.refl.material.map = m.map; this.refl.material.color.copy(m.color);
      this.refl.position.set(this.mesh.position.x, -Math.max(0, o.y) - .01, this.mesh.position.z);
      this.refl.rotation.copy(this.mesh.rotation); this.refl.rotation.z = -this.mesh.rotation.z;
      this.refl.scale.set(this.mesh.scale.x, -this.mesh.scale.y, 1);
      this.reflK.value = o.reflect / (1 + Math.max(0, o.y) * 1.2);
    }
    // ghost fade
    if (this.ghostT > 0) { this.ghostT -= o.dt; this.ghost.material.opacity = Math.max(0, this.ghostT / .11) * .55 * (o.opacity ?? 1); this.ghost.material.color.copy(m.color); if (this.ghostT <= 0) this.ghost.visible = false; }
    // contact shadow shrinks as the fighter rises
    const lift = Math.max(0, o.y);
    const sw = Math.max(.5, Math.min(1.6, P.w * sc * .55)) * (1 / (1 + lift * .35));
    this.shadow.position.set(o.x, .025, o.z); this.shadow.scale.set(sw * 1.4, sw * .9, 1);
    this.shadow.material.opacity = .55 / (1 + lift * .5);
  }
  dispose(scene) {
    scene.remove(this.mesh, this.ghost, this.shadow, this.cast, this.refl);
    this.mesh.material.dispose(); this.ghost.material.dispose(); this.shadow.material.dispose(); this.shadow.geometry.dispose();
  }
}

// Move the procedural rig to a layer the camera never draws (its bones keep working for FX positions).
export function hideRig(model) { model.traverse(o => { if (o.isMesh || o.isLine || o.isPoints || o.isSprite) o.layers.set(HIDDEN_LAYER); }); }
export function showRig(model) { model.traverse(o => { if (o.isMesh || o.isLine || o.isPoints || o.isSprite) o.layers.set(0); }); }
