// Performance tiers (v1.27.10/11, Aaron: "the game lags on my computer").
// One tier for the whole game, remembered on this device (localStorage cw.perfTier), so a slow machine starts the next
// fight, sports match or dance already light instead of stuttering for the first seconds again.
//   0 ultra   pixel ratio up to 1.75, soft shadows 2048, bloom
//   1 high    pixel ratio 1.25, soft shadows 2048, bloom
//   2 medium  pixel ratio 1, hard shadows 1024, bloom
//   3 low     pixel ratio .85, hard shadows 512, no bloom, lighter stage kit
//   4 lowest  pixel ratio .7, no shadows, no bloom, lightest stage kit
// First run: integrated / software GPUs start at medium or low (WebGL renderer string). During play the governor watches
// real frame times and steps the tier down (never up mid-match, so it can't oscillate). Settings > Graphics can reset it.
import * as THREE from 'three';

// v1.27.11 Aaron: "the quality can be lower for sports, but battles I need that GOOD" - two tiers:
//   fight   starts at high whatever the GPU, and the governor never goes below medium (shadows and bloom always on)
//   sports  starts at medium or lower (pixel ratio 1, hard shadows) and may go all the way down
// (the Dance Studio uses the sports tier)
const PHONE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
// v1.46 phones that were stepped down by Low Power Mode start fresh. v1.47 (Aaron: "the lag is back"): computers keep the level they had
// already settled on - v1.46 made them forget it, so his Mac went back to drawing everything
const KEY = PHONE ? 'cw.perfTier46' : 'cw.perfTier';
if (!PHONE) try { for (const m of ['fight', 'sports']) { const a = localStorage.getItem('cw.perfTier46.' + m), b = localStorage.getItem('cw.perfTier.' + m); if (a != null && (b == null || +a > +b)) localStorage.setItem('cw.perfTier.' + m, a); localStorage.removeItem('cw.perfTier46.' + m); } } catch (e) {}
export const TIERS = ['ultra', 'high', 'medium', 'low', 'lowest'];
// v1.29.0 (Aaron's battle notes, 2026-12-18): fights may go down to 'low' when a machine can't hold medium (his 2015 MacBook
// Pro). Settings > Graphics 'Low' was clamped to medium in fights before, and it switched the automatic step-down off.
// v1.30.3 (Aaron's Mac, Dec 20: 11 fps on Low, nearly all of it drawing): fights may go to the last tier, 'Lowest'. Auto only uses it
// when a machine is under 30 fps on Low, so phones and ordinary laptops never see it
const RANGE = { fight: [0, 4], sports: [2, 4] };
export const PRESET = { lowest: 4, low: 3, medium: 2, high: 0 };
const tiers = {}; let gpu = '', sniffed = null;

function sniffGPU() {
  if (sniffed) return sniffed;
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl'); if (!gl) return (sniffed = { name: 'none', start: 4 });
    const ext = gl.getExtension('WEBGL_debug_renderer_info'), name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
    const cores = navigator.hardwareConcurrency || 4, mobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
    let start = 1;
    if (/SwiftShader|llvmpipe|Software|Basic Render/i.test(name)) start = 4;
    else if (/Intel|UHD|Iris|HD Graphics|Mali|Adreno|PowerVR|Apple GPU/i.test(name) || mobile) start = 2;
    if (cores <= 4 && start < 3) start++;
    return (sniffed = { name, start });
  } catch (e) { return (sniffed = { name: '?', start: 2 }); }
}
const clampTo = (mode, t) => { const [lo, hi] = RANGE[mode] || RANGE.fight; return Math.max(lo, Math.min(hi, t)); };
export function perfTier(mode = 'fight') {
  if (tiers[mode] != null) return tiers[mode];
  let saved = null; try { saved = localStorage.getItem(KEY + '.' + mode); } catch (e) {}
  const g = sniffGPU(); gpu = g.name;
  const start = mode === 'fight' ? Math.min(g.start, 2) : g.start;   // integrated graphics and phones start at medium instead of high
  return (tiers[mode] = clampTo(mode, saved != null && saved !== '' && !isNaN(+saved) ? +saved : start));
}
export function setPerfTier(t, save = true, mode = 'fight') { tiers[mode] = clampTo(mode, t | 0); if (save) try { localStorage.setItem(KEY + '.' + mode, String(tiers[mode])); } catch (e) {} return tiers[mode]; }
// a picked preset holds for the match and is never saved over the automatic tier; null goes back to automatic
export function pinPerfTier(quality, mode = 'fight') { if (PRESET[quality] != null) { tiers[mode] = PRESET[quality]; return true; } delete tiers[mode]; perfTier(mode); return false; }
export function resetPerfTier() { try { Object.keys(RANGE).forEach(m => localStorage.removeItem(KEY + '.' + m)); localStorage.removeItem(KEY); } catch (e) {} Object.keys(tiers).forEach(k => delete tiers[k]); return perfTier(); }
export function gpuName() { sniffGPU(); return sniffed.name; }
// w, h (CSS pixels) are optional: with them the drawn pixel count is capped too, so a big or 4K window can't quadruple the work,
// and a phone (few CSS pixels, dense screen) isn't drawn blurrier than it needs to be
const BUDGET = [3.2e6, 2.1e6, 1.3e6, .9e6, .55e6];
export function pixelRatioFor(t = perfTier(), w = 0, h = 0) {
  if (!(w * h) && typeof innerWidth === 'number' && innerWidth * innerHeight < 5e5) { w = innerWidth; h = innerHeight; }   // v1.46 dance and sports on a phone too
  const area = w * h, small = area > 0 && area < 5e5;
  let pr = Math.min(window.devicePixelRatio || 1, (small ? [2.5, 2.2, 1.9, 1.6, 1.25] : area > 0 ? [1.75, 1.25, 1, .75, .6] : [1.75, 1.25, 1, .85, .7])[t]);
  if (area > 0) pr = Math.min(pr, Math.sqrt(BUDGET[t] / area));
  return pr;
}
// effects budget: looks only. density thins loose sparks / dust / motes (never the shot, beam, slash or blast itself);
// flash / follow are how many moving lights every surface has to be lit by; bloomHalf draws the glow at half size
export const fxFor = (t = perfTier()) => ({ density: [1, 1, .75, .45, .35][t], flash: [4, 4, 3, 1, 1][t], follow: [4, 4, 2, 1, 1][t], bloomHalf: t >= 2, dark: t >= 4 });
export function shadowsFor(t = perfTier()) { return { on: t < 4, soft: t < 2, size: [2048, 2048, 1024, 512, 512][t] }; }
export const bloomFor = (t = perfTier()) => t < 3;
export const kitQualityFor = (t = perfTier()) => t >= 4 ? 'low' : t >= 3 ? 'medium' : 'high';
export const sportsTier = () => perfTier('sports');

// apply the tier's shadow settings to a renderer and every shadow-casting light in a scene
export function applyShadows(renderer, scene, t = perfTier()) {
  const s = shadowsFor(t);
  renderer.shadowMap.enabled = s.on; renderer.shadowMap.type = s.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  if (scene) scene.traverse(o => { if (o.isLight && o.shadow && o.castShadow) { if (o.shadow.mapSize.x !== s.size) { o.shadow.mapSize.set(s.size, s.size); if (o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } } } });
  if (scene) scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); });   // shadow on/off changes the shader
}
// governor: call tick(dt) every rendered frame; onChange(newTier) applies it. Waits out the first 3 s (loading hitches).
export function makeGovernor(onChange, o = {}) {
  let t = 0, n = 0, warm = o.warm ?? 3, slow = 0; const mode = o.mode || 'fight';
  const target = o.target || 50;
  // v1.46 (Amber's iPhone at 15% battery): Low Power Mode holds every page at 30 fps. The game took that for a slow phone and went
  // blurry. On a phone stuck near 30, a step down that doesn't raise the frame rate is taken back, and no more are tried this match.
  // Everywhere else it keeps stepping down until the fight is smooth
  let from = null, fps0 = 0, done = false;
  return function tick(dt) {
    if (warm > 0) { warm -= dt; return; }
    t += dt; n++; if (t < 2) return;
    const fps = n / t; t = 0; n = 0;
    if (done) return;
    if (from != null) { const back = from; from = null; if (PHONE && fps0 > 26 && fps0 < 33 && fps < fps0 * 1.12) { done = true; setPerfTier(back, true, mode); onChange(back, fps); return; } }
    if (fps < target) slow++; else slow = 0;
    // two slow windows in a row (4 s) before stepping down: a single explosion of effects isn't a slow computer
    if (slow >= 2 && perfTier(mode) < RANGE[mode][1]) { slow = 0; let want = perfTier(mode) + (fps < target * .6 ? 2 : 1); if (mode === 'fight' && fps >= 30) want = Math.min(3, want); if (want === perfTier(mode)) return; from = perfTier(mode); fps0 = fps; warm = 1; const nt = setPerfTier(want, true, mode); onChange(nt, fps); }
  };
}
