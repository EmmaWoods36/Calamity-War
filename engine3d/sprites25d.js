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
const ALIAS = { handler: 'tenganisha', dummy: 'training_dummy_shadow', training_dummy: 'training_dummy_shadow' };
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

export function spriteKey(id) { const k = ALIAS[id] || id; return manifest && manifest[k] ? k : null; }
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
`;
function palMaterial(u, extra) {
  const m = new THREE.MeshBasicMaterial(extra);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D palMask; uniform vec3 palTop; uniform vec3 palBot; uniform vec2 palRefT; uniform vec2 palRefB; uniform vec2 palOn;')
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
      palOn: { value: new THREE.Vector2(pal?.top ? 1 : 0, pal?.bot ? 1 : 0) } };
    this.ug = { ...this.u, palMask: { value: null } };   // the cross-fade ghost keeps the old pose's mask
    const mk = (u = this.u) => { const m = palMaterial(u, { transparent: true, alphaTest: .3, side: THREE.DoubleSide, depthWrite: true, color: this.base.clone(), fog: true }); if (pal) m.defines = { USE_PAL: '' }; return m; };
    this.mesh = new THREE.Mesh(GEO, mk()); this.mesh.rotation.order = 'YXZ'; this.mesh.renderOrder = 2;
    this.ghost = new THREE.Mesh(GEO, mk(this.ug)); this.ghost.rotation.order = 'YXZ'; this.ghost.material.depthWrite = false; this.ghost.material.alphaTest = .05; this.ghost.visible = false;
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(.5, 24), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, color: '#000' }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.renderOrder = 1;
    scene.add(this.mesh, this.ghost, this.shadow);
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
  }
  // o: { pose, x, y, z, yaw, camera, dt, visible, lunge (m, +forward), tilt (rad), squash, flash, shake, scale, opacity, tint }
  update(o) {
    const vis = o.visible && this.ready;
    this.mesh.visible = vis; this.shadow.visible = vis && o.y < 6;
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
    // ghost fade
    if (this.ghostT > 0) { this.ghostT -= o.dt; this.ghost.material.opacity = Math.max(0, this.ghostT / .11) * .55 * (o.opacity ?? 1); this.ghost.material.color.copy(m.color); if (this.ghostT <= 0) this.ghost.visible = false; }
    // contact shadow shrinks as the fighter rises
    const lift = Math.max(0, o.y);
    const sw = Math.max(.5, Math.min(1.6, P.w * sc * .55)) * (1 / (1 + lift * .35));
    this.shadow.position.set(o.x, .025, o.z); this.shadow.scale.set(sw * 1.4, sw * .9, 1);
    this.shadow.material.opacity = .55 / (1 + lift * .5);
  }
  dispose(scene) {
    scene.remove(this.mesh, this.ghost, this.shadow);
    this.mesh.material.dispose(); this.ghost.material.dispose(); this.shadow.material.dispose(); this.shadow.geometry.dispose();
  }
}

// Move the procedural rig to a layer the camera never draws (its bones keep working for FX positions).
export function hideRig(model) { model.traverse(o => { if (o.isMesh || o.isLine || o.isPoints || o.isSprite) o.layers.set(HIDDEN_LAYER); }); }
export function showRig(model) { model.traverse(o => { if (o.isMesh || o.isLine || o.isPoints || o.isSprite) o.layers.set(0); }); }
