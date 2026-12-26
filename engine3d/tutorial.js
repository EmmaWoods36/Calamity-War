// v1.28 MISSION 00 tutorial (Amber): the very first story fight, Rai vs one Kekkushin, teaches how to play.
// One lesson at a time with its keyboard key and controller button. The Kekkushin stands still while you learn the basics,
// fights back when it is time to guard, and fights for real once the lessons are done. Neither side can be knocked out
// before that, so nobody loses (or wins) the first fight by accident halfway through a lesson.
// Used by fight3d.js when cfg.tutorial is set: createTutorial(ctx) once, then tut.step(dt, input, events) every sim step.

import { label } from './fightKeys.js';
const LESSONS = [
  { id: 'move',    title: 'Move',            how: 'Walk toward and away from the Kekkushin.', keys: () => `${label('left')} / ${label('right')}`, pad: 'Left stick', hold: .6, test: i => i.fwd || i.back },
  { id: 'jump',    title: 'Jump',            how: 'Jump. Press it again in the air to glide.', keys: () => label('up'), pad: 'A', presses: 1, test: i => i.up },
  { id: 'duck',    title: 'Duck',            how: 'Crouch under high attacks.', keys: () => label('down'), pad: 'Stick down', hold: .4, test: i => i.down },
  { id: 'side',    title: 'Sidestep',        how: 'Step around your opponent. The fight is 3D.', keys: () => `${label('sideIn')} / ${label('sideOut')}`, pad: 'Right stick up / down', presses: 2, test: i => i.side },
  { id: 'light',   title: 'Punch',           how: 'Fast, short attacks. Land a few hits.', keys: () => label('light'), pad: 'X', hits: 3, test: i => i.light },
  { id: 'heavy',   title: 'Kick',            how: 'Slower and stronger. Land a couple.', keys: () => label('heavy'), pad: 'Y', hits: 2, test: i => i.heavy },
  { id: 'guard',   title: 'Guard',           how: 'The Kekkushin attacks now. Hold guard to block it.', keys: () => label('guard'), pad: 'LB', blocks: 2, enemy: 'fight' },
  { id: 'throw',   title: 'Throw',           how: 'Get up close and grab.', keys: () => label('throw'), pad: 'RB', presses: 1, test: i => i.throw },
  { id: 'charge',  title: 'Charge Kani',     how: 'Kani is your energy. Hold to fill the meter.', keys: () => label('charge') + ' (hold)', pad: 'LT (hold)', hold: 1.2, test: i => i.charge },
  { id: 'special', title: 'Kani attack',     how: 'Spend some Kani on your special move.', keys: () => label('special'), pad: 'B', presses: 1, test: i => i.special },
  { id: 'ult',     title: 'Ultimate',        how: 'Your super move. It takes half a bar of Kani or more.', keys: () => label('ult'), pad: 'RT', presses: 1, test: i => i.ult },
  { id: 'fight',   title: 'Finish it',       how: 'Lessons done. Defeat the Kekkushin.', keys: '', pad: '', final: true, enemy: 'fight' },
];

export function createTutorial(ctx) {
  const root = ctx.cfg.root || document.body;
  const el = document.createElement('div'); el.className = 'cw-tut';
  el.innerHTML = `<style>
    .cw-tut{position:absolute;left:50%;top:19%;transform:translateX(-50%);z-index:30;pointer-events:none;text-align:center;font-family:inherit;
      min-width:min(520px,86vw);padding:12px 20px 14px;border-radius:14px;background:linear-gradient(180deg,rgba(10,8,22,.82),rgba(10,8,22,.66));
      border:1px solid rgba(232,194,90,.55);box-shadow:0 8px 28px rgba(0,0,0,.45);color:#f4ecff;transition:opacity .25s}
    .cw-tut .k{font-size:11px;letter-spacing:.22em;color:#e8c25a;text-transform:uppercase}
    .cw-tut h3{margin:4px 0 2px;font-size:24px;letter-spacing:.04em}
    .cw-tut p{margin:0 0 8px;font-size:14px;opacity:.86}
    .cw-tut .b{display:inline-flex;gap:10px;align-items:center;font-size:14px}
    .cw-tut kbd{display:inline-block;min-width:22px;padding:3px 9px;border-radius:7px;background:#f4ecff;color:#140f24;font-weight:700;font-family:inherit;box-shadow:0 2px 0 #9a8fb8}
    .cw-tut .or{opacity:.6;font-size:12px}
    .cw-tut .bar{height:4px;margin-top:10px;border-radius:2px;background:rgba(255,255,255,.14);overflow:hidden}
    .cw-tut .bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#7e43ff,#e8c25a);transition:width .15s}
    .cw-tut.ok{border-color:#6cf2a0}
    @keyframes cwTutHere{50%{box-shadow:0 0 0 7px rgba(255,213,106,.35),0 0 26px 8px rgba(255,213,106,.75)}}
    body[data-tut] .cw-touch.fight .cw-tbtn,body[data-tut] .cw-touch.fight .cw-stick{opacity:.38}
    body[data-tut] .cw-touch.fight .cw-here{opacity:1!important;border-color:#ffd56a!important;animation:cwTutHere 1s ease-in-out infinite}
@media (max-height:480px){.cw-tut{top:22%;padding:6px 14px 7px;min-width:0;width:min(330px,42vw);display:grid;grid-template-columns:1fr auto;align-items:center;column-gap:10px;text-align:left}.cw-tut .k{display:none}.cw-tut h3{font-size:16px;margin:0}.cw-tut .b{font-size:12px}.cw-tut kbd{padding:1px 8px}.cw-tut p{grid-column:1/-1;font-size:12px;line-height:1.25;margin:2px 0 0}.cw-tut .bar{grid-column:1/-1;margin-top:5px}.cw-tut h3{grid-row:1;grid-column:1}.cw-tut .b{grid-row:1;grid-column:2}.cw-tut p{grid-row:2}.cw-tut .bar{grid-row:3}}
  </style><div class="k"></div><h3></h3><p></p><div class="b"></div><div class="bar"><i></i></div>`;
  root.appendChild(el);
  const $ = s => el.querySelector(s);
  let n = -1, held = 0, count = 0, pressed = 0, wasDown = false, okT = 0, lastBtn = null, lastL = 0, lastH = 0;
  const brain = ctx.brains && ctx.brains[1];

  function show(i) {
    n = i; held = 0; count = 0; pressed = 0; wasDown = true; el.classList.remove('ok');
    const L = LESSONS[n];
    $('.k').textContent = L.final ? 'Mission 00 · Final lesson' : `Mission 00 · Lesson ${n + 1} of ${LESSONS.length - 1}`;
    $('h3').textContent = L.title; $('p').textContent = L.how;
    hint(); point();
    $('.bar').style.display = L.final ? 'none' : '';
    if (brain) brain.mode = L.enemy || 'idle';
    if (L.final) setTimeout(() => { if (n === LESSONS.length - 1) el.style.opacity = '0'; }, 3500);
  }
  // v1.44 on a phone the hint names the button on the screen, not a keyboard key
  const TOUCH = { move: 'STICK left / right', jump: 'STICK up', duck: 'STICK down', side: 'SIDE STEP ▲ / ▼', light: 'PUNCH', heavy: 'KICK', guard: 'GUARD', throw: 'THROW', charge: 'CHARGE (hold)', special: 'KANI', ult: 'ULT' };
  function hint() { const L = LESSONS[n]; if (L.keys && document.body.classList.contains('cw-touch-on')) { $('.b').innerHTML = `<kbd>${TOUCH[L.id] || ''}</kbd>`; return; } $('.b').innerHTML = L.keys ? `<kbd></kbd><span class="or">keyboard · controller</span><kbd>${L.pad}</kbd>` : ''; if (L.keys) $('.b kbd').textContent = L.keys(); }
  // v1.47.3 on a phone the control this lesson is about lights up and the rest step back, so nobody hunts for it
  const HERE = { move: '.cw-stick', jump: '.cw-stick', duck: '.cw-stick', side: '.cw-steps .cw-tbtn', light: '.k-j', heavy: '.k-k', guard: '.k-space', throw: '.k-u', charge: '.k-o', special: '.k-l', ult: '.k-i' };
  function point() {
    document.querySelectorAll('.cw-touch .cw-here').forEach(e => e.classList.remove('cw-here'));
    const q = n >= 0 && HERE[LESSONS[n].id]; if (!q) { delete document.body.dataset.tut; return; }
    document.body.dataset.tut = LESSONS[n].id; document.querySelectorAll('.cw-touch.fight ' + q).forEach(e => e.classList.add('cw-here'));
  }
  const seen = setInterval(() => { if (document.body.classList.contains('cw-touch-on') && document.body.dataset.tut && !document.querySelector('.cw-touch .cw-here')) { hint(); point(); } }, 300);   // the buttons arrive a moment after the first lesson does
  function progress() {
    const L = LESSONS[n];
    if (L.hold) return held / L.hold;
    if (L.hits) return count / L.hits;
    if (L.blocks) return count / L.blocks;
    if (L.presses) return count / L.presses;
    return 0;
  }
  function done() {
    el.classList.add('ok'); $('.bar i').style.width = '100%';
    if (ctx.hud && ctx.hud.say) ctx.hud.say('NICE!', false, 40);
    okT = .7;   // a short beat so the success reads before the next lesson
  }

  show(0);
  return {
    step(dt, inp, events) {
      const sim = ctx.sim; if (!sim || sim.phase !== 'fight' || n < 0) return;
      const me = sim.f(0), foe = sim.f(1), L = LESSONS[n];
      if (!L.final) {   // nobody goes down before the lessons are over
        foe.hp = Math.max(foe.hp, foe.maxHp * .35); if (foe.redHp != null) foe.redHp = Math.max(foe.redHp, foe.hp);
        me.hp = Math.max(me.hp, me.maxHp * .5); if (me.redHp != null) me.redHp = Math.max(me.redHp, me.hp);
      }
      if (!L.final) foe.ki = Math.min(foe.ki, 20);   // no supers from the enemy before you have been shown yours
      if (L.id === 'ult' && count < 1) me.ki = Math.max(me.ki, 60);   // enough in the bar for this one
      if (okT > 0) { okT -= dt; if (okT <= 0) show(n + 1); return; }
      if (L.final) return;
      const down = !!(L.test && L.test(inp));
      if (L.hold && down) held += dt;
      if (L.presses && down && !wasDown) count++;
      // a landed hit counts for the lesson's button (the last attack button pressed); after enough presses a miss or two is forgiven
      if (inp.light && !lastL) lastBtn = 'light'; if (inp.heavy && !lastH) lastBtn = 'heavy'; lastL = inp.light; lastH = inp.heavy;
      if (L.hits) { for (const e of events) if (e.t === 'hit' && e.a === 0 && !e.blocked && lastBtn === L.id) count++; if (down && !wasDown) pressed++; }
      if (L.blocks) for (const e of events) if (e.t === 'hit' && e.d === 0 && e.blocked) count++;
      wasDown = down;
      $('.bar i').style.width = Math.min(100, progress() * 100) + '%';
      // hits count while that button is the one being used; a miss or two still gets through after enough presses
      if ((L.hold && held >= L.hold) || (L.presses && count >= L.presses) || (L.blocks && count >= L.blocks) ||
          (L.hits && (count >= L.hits || pressed >= L.hits * 3))) done();
    },
    refresh: hint,
    dispose() { clearInterval(seen); n = -1; point(); el.remove(); }
  };
}
