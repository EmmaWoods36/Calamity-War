// Calamity Sports powers (v1.28 work order): approved abilities adapted to live play, not the fight system.
// Each power has a TELL (a glyph on the floor that fills during a wind-up, plus a call-out over the target) and a COUNTER
// (step out of the glyph, crossover through a burst, walk around a trap). Powers spend the full Kani meter (chaos.js), so
// the charge is the cooldown. They never score on their own, never lock an opponent out for long, and never replace the
// normal controls: E / pad Y is an extra button. Powers On/Off is a setup option.
// Canon: only abilities on the roster sheet or in Aaron's notes are adapted. Everyone else gets the labelled dev placeholder
// (KANI BURST · DEV) until their sports power is confirmed - nothing here is new canon.
import * as THREE from 'three';
import { KITS } from '../kits.js';

export const POWERS = {
  danpen_tokei: { name: 'TIME SNARE', kind: 'snare', src: 'roster sheet: Danpen Tokei - Clock / Time Snare' },
  danpen_shikake: { name: 'TRAP', kind: 'trap', src: 'roster sheet: Danpen Shikake - Trap / Mechanism' },
  akira: { name: 'UNTOUCHABLE', kind: 'untouchable', src: "Aaron's notes: Akira's untouchable aura" },
  _burst: { name: 'KANI BURST', kind: 'burst', src: 'shared effect' }
};
// v1.32.0 everyone else's power carries the name of their own signature move from the fight game (kits.js); the court effect is shared: a burst
const SIGN = { diego: 'tkPush', mahje: 'qahr' }, named = {};
export function powerFor(id) {
  if (POWERS[id]) return POWERS[id]; if (named[id]) return named[id];
  const k = KITS[id], mv = k && k.moves && k.moves[SIGN[id] || (k.specials && k.specials.neutral)], label = mv && mv.label;
  return named[id] = label ? { name: String(label).toUpperCase(), kind: 'burst', src: 'kits.js' } : POWERS._burst;
}
const WIND = { snare: .6, trap: .5, burst: .5, untouchable: .2 }, RAD = { snare: 2.1, trap: .75, burst: 2.2 };

function glyphTex(kind, col) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128);
  g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 6;
  g.beginPath(); g.arc(0, 0, 118, 0, 6.3); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 100, 0, 6.3); g.stroke();
  if (kind === 'snare') { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.fillRect(Math.cos(a) * 86 - 4, Math.sin(a) * 86 - 4, 8, 8); } g.lineWidth = 8; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -66); g.moveTo(0, 0); g.lineTo(44, 20); g.stroke(); }
  else if (kind === 'trap') { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); g.lineTo(Math.cos(a + .2) * 96, Math.sin(a + .2) * 96); g.stroke(); } g.beginPath(); g.arc(0, 0, 30, 0, 6.3); g.stroke(); }
  else { g.lineWidth = 4; for (let r = 30; r < 100; r += 18) { g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); return t;
}

// sport adapter: { opponentsOf(a) -> [athletes], onSnare(target), onTrap(target), onBurst(target, caster, at), onUntouchable(a),
//                  canDodge(target) -> bool, call(text, target, col) (HUD call-out over someone), floorY }
export function makePowers(scene, chaos, adapter, opts = {}) {
  const on = opts.on !== false, casts = [], zones = [];
  const mk = (kind, col, r) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * r, 2 * r), new THREE.MeshBasicMaterial({ map: glyphTex(kind), color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = 3; scene.add(m); return m; };
  function canUse(a) { return on && !!a && chaos.ready(a) && !a.casting; }
  function use(a, target) {
    if (!canUse(a)) return false; const def = powerFor(a.id); chaos.spend(a); a.casting = true;
    const at = def.kind === 'snare' && target ? target.p.clone() : def.kind === 'trap' ? a.p.clone().add(new THREE.Vector3(Math.sin(a.yaw) * 1.7, 0, Math.cos(a.yaw) * 1.7)) : a.p.clone();
    const r = RAD[def.kind] || 1.5, glyph = def.kind === 'untouchable' ? null : mk(def.kind, a.auraCol, r);
    if (glyph) glyph.position.set(at.x, (adapter.floorY || 0) + .03, at.z);
    casts.push({ a, def, t: 0, at, r, glyph, target });
    adapter.call && adapter.call(def.name, a, a.auraCol);
    if (target && def.kind !== 'trap' && def.kind !== 'untouchable') adapter.call && adapter.call(def.kind === 'snare' ? 'GET OUT!' : 'DODGE!', target, '#ffffff', true);
    opts.onUse && opts.onUse(a, def);
    return true;
  }
  function inside(p, at, r) { return Math.hypot(p.x - at.x, p.z - at.z) < r; }
  function step(dt) {
    for (const c of casts) {
      c.t += dt; const w = WIND[c.def.kind];
      if (c.t < w || c.fired) continue; c.fired = true; c.a.casting = false;
      const foes = adapter.opponentsOf(c.a);
      if (c.def.kind === 'snare') { for (const f of foes) { if (inside(f.p, c.at, c.r) && !(f.untouchT > 0)) { f.slowT = 1.6; adapter.onSnare && adapter.onSnare(f, c.a); } else { adapter.call && adapter.call('ESCAPED', f, '#9effa8'); adapter.onDodge && adapter.onDodge(f, c.a); } } c.hold = 1.6; }
      else if (c.def.kind === 'trap') { zones.push({ a: c.a, at: c.at, r: c.r, t: 0, life: 8, glyph: c.glyph }); c.glyph = null; c.hold = 0; }
      else if (c.def.kind === 'burst') { let hit = false; for (const f of foes) if (inside(f.p, c.at, c.r)) { if (f.untouchT > 0 || (adapter.canDodge && adapter.canDodge(f))) { adapter.call && adapter.call('DODGED', f, '#9effa8'); adapter.onDodge && adapter.onDodge(f, c.a); continue; } hit = true; adapter.onBurst && adapter.onBurst(f, c.a, c.at); }
        chaos.impact(new THREE.Vector3(c.at.x, (adapter.floorY || 0) + .1, c.at.z), .75, c.a.auraCol, { owner: c.a, noKnock: true }); adapter.afterBurst && adapter.afterBurst(c.a, c.at, hit); c.hold = .3; }
      else if (c.def.kind === 'untouchable') { c.a.untouchT = 2.5; adapter.onUntouchable && adapter.onUntouchable(c.a); c.hold = 0; }
    }
    for (let i = casts.length - 1; i >= 0; i--) { const c = casts[i]; if (c.fired && c.t > WIND[c.def.kind] + (c.hold || 0)) { if (c.glyph) { scene.remove(c.glyph); c.glyph.material.dispose(); } casts.splice(i, 1); } }
    for (const z of zones) {
      z.t += dt; if (z.t > z.life) continue;
      for (const f of adapter.opponentsOf(z.a)) if (!(f.untouchT > 0) && inside(f.p, z.at, z.r)) { z.t = z.life + 1; f.snapT = .9; adapter.onTrap && adapter.onTrap(f, z.a); chaos.impact(new THREE.Vector3(z.at.x, .1, z.at.z), .45, z.a.auraCol, { owner: z.a, noKnock: true }); adapter.call && adapter.call('SNAP!', f, z.a.auraCol); break; }
    }
    for (let i = zones.length - 1; i >= 0; i--) if (zones[i].t > zones[i].life) { scene.remove(zones[i].glyph); zones[i].glyph.material.dispose(); zones.splice(i, 1); }
    for (const a of adapter.all()) { if (a.slowT > 0) a.slowT -= dt; if (a.snapT > 0) a.snapT -= dt; if (a.untouchT > 0) a.untouchT -= dt; }
  }
  function draw() {
    const now = performance.now() / 1000;
    for (const c of casts) if (c.glyph) { const w = WIND[c.def.kind], k = Math.min(1, c.t / w); c.glyph.material.opacity = c.fired ? Math.max(0, .9 - (c.t - w) * .6) : .25 + k * .6; c.glyph.rotation.z = c.def.kind === 'snare' ? -c.t * 2 : c.t; c.glyph.scale.setScalar(c.fired ? 1 : .4 + k * .6); }
    for (const z of zones) if (z.glyph) { const left = z.life - z.t; z.glyph.material.opacity = z.t < .5 ? z.t : left < 1.5 ? (Math.sin(now * 14) > 0 ? .7 : .2) : .55 + Math.sin(now * 3) * .15; z.glyph.rotation.z = now * .6; z.glyph.scale.setScalar(1); }
    for (const a of adapter.all()) { if (!a.auraSpr) continue; if (a.untouchT > 0) { a.auraSpr.material.opacity = Math.max(a.auraSpr.material.opacity, .55); a.auraSpr.material.color.set('#e8f4ff'); } else a.auraSpr.material.color.set(a.auraCol); }
  }
  // what the CPU sees: an active tell aimed at / around this athlete (so it can step out or crossover)
  function threatTo(f) { for (const c of casts) { if (c.fired || c.a === f || c.def.kind === 'trap' || c.def.kind === 'untouchable') continue; if (inside(f.p, c.at, c.r + .3)) return c; } for (const z of zones) if (z.a !== f && inside(f.p, z.at, z.r + 1.2)) return z; return null; }
  function reset() { casts.forEach(c => c.glyph && scene.remove(c.glyph)); zones.forEach(z => scene.remove(z.glyph)); casts.length = 0; zones.length = 0; adapter.all().forEach(a => { a.slowT = a.snapT = a.untouchT = 0; a.casting = false; }); }
  return { on, canUse, use, step, draw, threatTo, reset, casts, zones };
}
