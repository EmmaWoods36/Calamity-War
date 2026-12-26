// v1.10 phones and controllers.
// 1) Touch controls: on a touch screen, fights and sports get an on-screen stick and buttons. They press the same keys the
//    keyboard does (synthetic key events on window), so every mode works without its own touch code.
// 2) Controller glyphs: when a PlayStation pad (DualSense / DualShock) is connected, button prompts show ✕ ○ □ △ / R1 /
//    OPTIONS instead of A B X Y / RB / Start. window.CWPadKind() -> 'ps' | 'xbox' | null.
(function () {
  'use strict';
  // ---------------------------------------------------------------- controller kind + glyphs
  function padKind() {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    if (!pads.length) return null;
    return /054c|dualsense|dualshock|wireless controller|playstation/i.test(pads[0].id) ? 'ps' : 'xbox';
  }
  window.CWPadKind = padKind;
  const PS = { a: '✕', b: '○', x: '□', y: '△', rb: 'R1', lb: 'L1', m: 'OPTIONS' }, XB = { a: 'A', b: 'B', x: 'X', y: 'Y', rb: 'RB', lb: 'LB', m: '☰' };
  window.CWGlyph = k => (padKind() === 'ps' ? PS : XB)[k] || k;
  function applyGlyphs() {
    const G = padKind() === 'ps' ? PS : XB;
    document.body.classList.toggle('cw-pad-ps', padKind() === 'ps');
    document.querySelectorAll('i.pad, kbd.pad').forEach(e => { const k = ['a', 'b', 'x', 'y', 'm'].find(c => e.classList.contains(c)); if (k) e.textContent = G[k]; });
  }
  addEventListener('gamepadconnected', applyGlyphs); addEventListener('gamepaddisconnected', applyGlyphs);
  document.addEventListener('cwPadChange', applyGlyphs);
  setInterval(applyGlyphs, 3000);

  // ---------------------------------------------------------------- touch controls
  const coarse = () => matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const LAYOUTS = {
    fight: [['J', 'j', 'PUNCH'], ['K', 'k', 'KICK'], ['L', 'l', 'KANI'], ['U', 'u', 'THROW'], ['G', ' ', 'GUARD'], ['O', 'o', 'CHARGE'], ['I', 'i', 'ULT'], ['E', 'e', 'TAG']],
    sport: [['J', 'j', 'ACTION'], ['K', 'k', 'SKILL'], ['⇧', 'Shift', 'SPRINT'], ['Q', 'q', 'SWITCH'], ['E', 'e', 'POWER'], ['R', 'r', 'TRANSFORM']]   // v1.16 SWITCH: soccer's change-player (unused elsewhere)
  };
  let root = null, mode = null, held = new Set();
  const key = (type, k) => { const ev = new KeyboardEvent(type, { key: k, code: k, bubbles: true, cancelable: true }); ev.cwTouch = true; window.dispatchEvent(ev); };   // cwTouch: the buttons keep working when the player changes their keyboard keys
  const down = k => { if (held.has(k)) return; held.add(k); key('keydown', k); };
  const up = k => { if (!held.has(k)) return; held.delete(k); key('keyup', k); };
  function releaseAll() { [...held].forEach(up); }
  function build(kind) {
    if (root) root.remove(); mode = kind;
    root = document.createElement('div'); root.className = 'cw-touch ' + kind; root.setAttribute('aria-hidden', 'true');
    // stick: drives WASD with an 8-way dead-zoned direction
    const stick = document.createElement('div'); stick.className = 'cw-stick'; const nub = document.createElement('i'); stick.appendChild(nub); root.appendChild(stick);
    let sid = null, cx = 0, cy = 0;
    const setDir = (dx, dy) => {
      const m = Math.hypot(dx, dy), r = 46, k = m > r ? r / m : 1; nub.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      const dead = 14, want = new Set();
      if (m > dead) { const a = Math.atan2(dy, dx); if (Math.cos(a) > .38) want.add('d'); if (Math.cos(a) < -.38) want.add('a'); if (Math.sin(a) > .5) want.add('s'); if (Math.sin(a) < -.68) want.add('w'); }   // up needs a real push up (43 degrees): walking forward with a sloppy thumb used to jump
      ['w', 'a', 's', 'd'].forEach(k => want.has(k) ? down(k) : up(k));
    };
    stick.addEventListener('pointerdown', e => { sid = e.pointerId; try { stick.setPointerCapture(sid); } catch (err) {} const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; setDir(e.clientX - cx, e.clientY - cy); e.preventDefault(); });
    stick.addEventListener('pointermove', e => { if (e.pointerId === sid) setDir(e.clientX - cx, e.clientY - cy); });
    const endStick = e => { if (e.pointerId !== sid) return; sid = null; setDir(0, 0); };
    stick.addEventListener('pointerup', endStick); stick.addEventListener('pointercancel', endStick);
    const pad = document.createElement('div'); pad.className = 'cw-btns'; root.appendChild(pad);
    // v1.44 (Aaron: "unclear what the side step mechanic is for mobile"): phones had no side step at all. Two buttons over the stick: up = away from you, down = toward you
    const steps = document.createElement('div'); steps.className = 'cw-steps'; if (kind === 'fight') { root.appendChild(steps); steps.innerHTML = '<span>SIDE STEP</span>'; }
    (kind === 'fight' ? [['▲', 'x', 'step', steps], ['▼', 'z', 'step', steps]] : []).concat(LAYOUTS[kind].map(q => kind === 'sport' && q[1] === 'q' && window.CWSport === 'basketball' ? ['Q', 'q', 'PASS'] : q)).forEach(([label, k, name, into]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cw-tbtn k-' + (k === ' ' ? 'space' : k.toLowerCase()); b.innerHTML = `<b>${label}</b><small>${name}</small>`;
      const on = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (err) {} b.classList.add('on'); down(k); };
      const off = e => { b.classList.remove('on'); up(k); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
      if (into) { b.setAttribute('aria-label', k === 'x' ? 'Side step away' : 'Side step closer'); b.querySelector('small').remove(); }
      (into || pad).appendChild(b);
    });
    const pause = document.createElement('button'); pause.type = 'button'; pause.className = 'cw-tpause'; pause.textContent = 'II'; pause.setAttribute('aria-label', 'Pause');
    // holding a button is not a long press: no text selection, no magnifier, no menu (iPhones showed blue boxes while guarding)
    root.addEventListener('touchstart', e => { if (e.cancelable && !e.target.closest('.cw-tpause, .cw-tip')) e.preventDefault(); }, { passive: false });
    pause.addEventListener('click', () => { key('keydown', 'Escape'); key('keyup', 'Escape'); }); root.appendChild(pause);
    document.body.appendChild(root); try { getSelection().removeAllRanges(); } catch (e) {}
    if (kind === 'fight') setTimeout(tip, 1500);
  }
  // first fight on a phone (outside the lessons): what the three energy buttons are for
  function tip() {
    if (mode !== 'fight' || !root || document.body.dataset.tut || root.querySelector('.cw-tip')) return; try { if (localStorage.getItem('cw.touchTip')) return; localStorage.setItem('cw.touchTip', '1'); } catch (e) { return; }
    const d = document.createElement('div'); d.className = 'cw-tip'; [['CHARGE', 'Hold it to fill your Kani, the bar under your health.'], ['KANI', 'Spends some Kani on your special move.'], ['ULT', 'Your super move. Needs half a bar or more.']].forEach(([a, b]) => { const p = document.createElement('p'), k = document.createElement('b'), s = document.createElement('span'); k.textContent = a; s.textContent = b; p.append(k, ' ', s); d.appendChild(p); });
    root.appendChild(d); const off = () => d.remove(); d.addEventListener('pointerdown', off); setTimeout(off, 11000);
  }
  // v1.47.3 phones: transforming was stick down + ULT at the same instant. When a form is ready it gets a button of its own.
  let tf = null;
  function xform() {
    const say = mode === 'fight' && document.querySelector('.cw3d-xform.ready'); if (!say) { if (tf) { tf.remove(); tf = null; } return; }
    if (!tf || !tf.isConnected) {
      tf = document.createElement('button'); tf.type = 'button'; tf.className = 'cw-txform'; tf.innerHTML = '<b>TRANSFORM</b><small></small>';
      const press = e => { e.preventDefault(); tf.classList.add('on'); ['a', 'd', 'w'].forEach(up); down('s'); down('i'); setTimeout(() => { up('i'); up('s'); if (tf) tf.classList.remove('on'); }, 220); };
      tf.addEventListener('pointerdown', press); root.appendChild(tf);
    }
    const name = (say.querySelector('span') || {}).textContent || '', el = tf.querySelector('small'); if (el.textContent !== name) el.textContent = name;
    tf.style.setProperty('--xc', say.style.getPropertyValue('--xc') || '#c08aff');
  }
  function tick() {
    const active = document.querySelector('.screen.active'), id = active && active.id;
    const sportLive = id === 'basketballScreen' && document.querySelector('#basketballSetup.hidden') && !document.querySelector('.cwb-results:not(.hidden), .cwb-pause:not(.hidden)');
    const fightLive = id === 'fightScreen' && window.CW3D && window.CW3D.running && !document.querySelector('#matchOverOverlay:not(.hidden)');
    const want = !coarse() ? null : fightLive ? 'fight' : sportLive ? 'sport' : null;
    if (want !== mode) { releaseAll(); if (root) { root.remove(); root = null; } mode = null; if (want) build(want); document.body.classList.toggle('cw-touch-on', !!want); }
    xform();
  }
  setInterval(tick, 400);
  // v1.46.6 (Amber: "I tried to go to Stage Select from Battle Mode and I can't"): Safari drops the click of a tap when that same tap changes
  // something on the page first (leaving a fighter card repaints the preview). A clean tap on a button always counts now.
  { let st = null, clickAt = -1e9; const B = 'button, a[href], [role=button]';
    document.addEventListener('click', () => { clickAt = performance.now(); }, true);
    document.addEventListener('touchstart', e => { const c = e.changedTouches[0], b = e.target.closest && e.target.closest(B); st = b && e.touches.length === 1 && !b.closest('.cw-touch') ? { b, x: c.clientX, y: c.clientY, t: performance.now(), sc: document.querySelector('.screen.active') } : null; }, { capture: true, passive: true });
    document.addEventListener('touchend', e => { const s = st; st = null; if (!s) return; const c = e.changedTouches[0], at = performance.now(); if (Math.hypot(c.clientX - s.x, c.clientY - s.y) > 12 || at - s.t > 700) return;
      const top = s.b.closest('.screen'), y0 = top ? s.b.getBoundingClientRect().top : 0;
      setTimeout(() => { if (clickAt >= at - 5 || !s.b.isConnected || s.b.disabled || !s.b.offsetParent || document.querySelector('.screen.active') !== s.sc || Math.abs(s.b.getBoundingClientRect().top - y0) > 6) return; s.b.click(); }, 380); }, { capture: true, passive: true }); }
  // v1.46.5 iPhones can still zoom on two quick taps (or a pinch) in the middle of a match: not while the touch controls are up
  let tapAt = 0, tapN = 0; const live = () => document.body.classList.contains('cw-touch-on');
  document.addEventListener('touchend', e => { const now = performance.now(), quick = now - tapAt < 400; tapAt = now; tapN = quick ? tapN + 1 : 0; if (quick && live() && e.cancelable && !(e.target.closest && e.target.closest('button, a, input, select, textarea, label, [role=button]'))) e.preventDefault(); }, { passive: false });
  ['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => { if (live()) e.preventDefault(); }, { passive: false }));
  document.addEventListener('dblclick', e => { if (live()) e.preventDefault(); });
  ['selectstart', 'contextmenu'].forEach(t => document.addEventListener(t, e => { const n = e.target.nodeType === 1 ? e.target : e.target.parentElement; if (live() && !(n && n.closest('input, textarea, .cwbeta-box'))) e.preventDefault(); }));
  window.CWTouch = { force: k => { build(k); }, mode: () => mode };
})();
