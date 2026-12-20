// v1.32.0 (Amber: "Make them able to use powers and transform in sports"): transformations and the shared "super" rules for every sport.
// A full Kani meter is spent one of two ways: E (pad Y) uses the fighter's power, R (pad B) transforms. A transformation lasts FORM_LEN
// seconds - the meter drains as the timer - and makes them faster and stronger; the body swaps to the transformed model, in team colours
// where the model has them. Only fighters who transform in the fight game transform here (kits.js): nothing here is new canon. Everyone has a power.
import * as THREE from 'three';
import { KITS } from '../kits.js';
import { glbEntry, loadGLB, attachGLB, setGLBForm, hideRigBody } from '../mesh3d.js';
import { paintVariant } from '../teamcolor.js';
import { hideWeapons, el } from './common.js';

export const FORM_LEN = 15;
const UP = { speed: 1.2, drive: 1.2, jumpV: 1.08, kickPow: 1.2, power: 1.18 };
export function formOf(id) {
  const k = KITS[id], t = k && ((k.transformStages && k.transformStages[0]) || k.transform); if (!t) return null;
  return { id: t.id, label: t.label || 'TRANSFORMED', aura: (t.visual && t.visual.aura) || null };
}
// opts: { colourOf(a) -> 'red' | 'blue' | ..., onUse(a, form), on }
export function makeForms(scene, chaos, athletes, opts = {}) {
  const on = opts.on !== false;
  athletes.forEach(a => { a.formDef = on ? formOf(a.id) : null; a.form = null; });
  let dead = false;
  // the transformed bodies load after the match has its players, so they never hold up the start
  function load() {
    if (!on) return Promise.resolve();
    return Promise.all(athletes.filter(a => a.formDef && !a.noRig).map(a => {
      const e = glbEntry(a.glbId || a.id), path = e && e.forms && e.forms[a.formDef.id]; if (!path) return null;
      return loadGLB((a.glbId || a.id) + ':' + a.formDef.id, { glb: path, yaw: e.yaw }, 2).then(g => {
        if (dead || !a.model.userData.glbBase) return;
        attachGLB(a.model, g, { yaw: e.yaw, height: e.height, headScale: e.headScale }, a.H, { form: a.formDef.id }); hideWeapons(a);
        const G = a.model.userData.glbForms[a.formDef.id]; if (G && opts.colourOf) paintVariant(G.g, g, opts.colourOf(a));
        if (a.form) { setGLBForm(a.model, a.formDef.id); hideRigBody(a.model); }
      }).catch(err => console.warn('[sports] transformed model', a.id, err));
    }));
  }
  function can(a) { return on && !!a && !!a.formDef && !a.form && !a.casting && chaos.ready(a); }
  function go(a) {
    if (!can(a)) return false;
    chaos.spend(a); a.form = { t: 0, len: FORM_LEN, col: a.auraCol, was: {} }; a.powerLock = true; a.kani = 99;
    for (const k in UP) if (typeof a[k] === 'number') { a.form.was[k] = a[k]; a[k] *= UP[k]; }
    const c = a.formDef.aura && new THREE.Color(a.formDef.aura); if (c && Math.max(c.r, c.g, c.b) > .1) a.auraCol = a.formDef.aura;   // a near-black aura would hide the glow and the meter: those keep their own colour
    setGLBForm(a.model, a.formDef.id); hideRigBody(a.model);
    chaos.impact(new THREE.Vector3(a.p.x, .1, a.p.z), .8, a.auraCol, { owner: a, noKnock: true }); chaos.pop(a.formDef.label, a.auraCol);
    opts.onUse && opts.onUse(a, a.formDef); return true;
  }
  function end(a) {
    if (!a.form) return; for (const k in a.form.was) a[k] = a.form.was[k];
    a.auraCol = a.form.col; a.form = null; a.powerLock = false; a.kani = 0; a.flareT = .5; setGLBForm(a.model, null); hideRigBody(a.model);
  }
  function step(dt) { for (const a of athletes) if (a.form) { a.form.t += dt; a.kani = 99 * Math.max(0, 1 - a.form.t / a.form.len); if (a.form.t >= a.form.len) end(a); } }
  // what a CPU does with a full meter: it decides once per fill, so it neither always transforms nor never does
  function plan(a) { if (!chaos.ready(a)) { a.superPlan = null; return null; } if (!a.superPlan) { a.superPlan = can(a) && Math.random() < .55 ? 'form' : 'power'; a.superWait = .4 + Math.random() * 1.6; } return a.superPlan; }
  function cpu(a, dt) { if (plan(a) !== 'form') return false; a.superWait -= dt; return a.superWait <= 0 && go(a); }
  function reset() { athletes.forEach(a => { end(a); a.kani = 0; a.superPlan = null; }); }
  return { on, load, can, go, end, step, plan, cpu, reset, stop() { dead = true; } };
}
// a call-out over an athlete's head ("BAKUHATSU", "DODGE!"); place(a) -> [x, y] on screen
export function makeCaller(root, place) {
  const pool = [];
  return (text, a, col = '#fff', warn = false) => {
    let e = pool.find(x => !x.classList.contains('on')); if (!e) { if (pool.length > 7) e = pool.shift(); else e = el('div', 'cwc-call', root); pool.push(e); }
    e.className = 'cwc-call' + (warn ? ' warn' : ''); e.textContent = text; e.style.color = col; const p = place(a); e.style.left = p[0] + 'px'; e.style.top = p[1] + (warn ? 34 : 0) + 'px'; void e.offsetWidth; e.classList.add('on');
    clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 1300);
  };
}
let padWas = {};
export function superKeys(ctx) {   // E / pad Y = power, R / pad B = transform
  const pad = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null, now = { y: !!(pad && pad.buttons[3] && pad.buttons[3].pressed), b: !!(pad && pad.buttons[1] && pad.buttons[1].pressed) };
  const r = { power: ctx.pressed.has('e') || (now.y && !padWas.y), form: ctx.pressed.has('r') || (now.b && !padWas.b) }; padWas = now; return r;
}
