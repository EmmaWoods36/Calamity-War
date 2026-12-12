// Calamity Sports v1.17 - venue presentation (Shun: "Crowd On/Off in setup as a presentation choice only").
// Nothing here touches the rules, the score or the players: it draws spectators and plays the room.
//
//   makeCrowd(scene, seats, { on })   seated spectators (instanced, cheap). update(dt), react('cheer'|'gasp'|'ooh', at?)
//   makeVenueAudio({ crowd, volume }) the room: crowd ON = murmur, cheers, a gasp on a break; crowd OFF = a quiet gym
//                                     (air-handler hum, the dribble echoing, sneaker squeaks). Synthesised with WebAudio -
//                                     there are no recorded crowd assets in the project yet (listed as needing assets).
import * as THREE from 'three';

const SHIRTS = ['#c8302c', '#d8443a', '#2a58c8', '#3a6ad8', '#e8e2d6', '#2a2c34', '#5a5e68', '#c8a040', '#7a2a8a', '#2a7a5a'];
const SKIN = ['#3b2416', '#5a3620', '#7a4a2a', '#9a6a44', '#c89068', '#e0b090'];

export function makeCrowd(scene, seats, opts = {}) {
  const on = opts.on !== false, n = on ? seats.length : 0;
  const group = new THREE.Group(); group.name = 'crowd'; scene.add(group);
  if (!n) return { on: false, update() {}, react() {}, group };
  const bodyG = new THREE.CapsuleGeometry(.17, .38, 3, 8), headG = new THREE.SphereGeometry(.105, 10, 8), armG = new THREE.CapsuleGeometry(.045, .34, 2, 6);
  armG.translate(0, .19, 0);   // pivot at the shoulder
  const bodyM = new THREE.MeshStandardMaterial({ roughness: .85 }), headM = new THREE.MeshStandardMaterial({ roughness: .7 }), armM = new THREE.MeshStandardMaterial({ roughness: .8 });
  const bodies = new THREE.InstancedMesh(bodyG, bodyM, n), heads = new THREE.InstancedMesh(headG, headM, n), arms = new THREE.InstancedMesh(armG, armM, n * 2);
  [bodies, heads, arms].forEach(m => { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; group.add(m); });
  const c = new THREE.Color(), fans = seats.map((s, i) => {
    const shirt = SHIRTS[(i * 7 + (i >> 2)) % SHIRTS.length], skin = SKIN[(i * 5 + 3) % SKIN.length];
    bodies.setColorAt(i, c.set(shirt)); heads.setColorAt(i, c.set(skin)); arms.setColorAt(i * 2, c.set(shirt)); arms.setColorAt(i * 2 + 1, c.set(shirt));
    return { x: s.x, y: s.y, z: s.z, yaw: s.yaw || 0, ph: Math.random() * 6.28, rate: .6 + Math.random() * .8, lift: 0, arms: 0, lean: 0, want: 0, delay: 0, kind: '' };
  });
  [bodies, heads, arms].forEach(m => m.instanceColor && (m.instanceColor.needsUpdate = true));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), S0 = new THREE.Vector3(0, 0, 0);
  let t = 0;
  function update(dt) {
    t += dt;
    fans.forEach((f, i) => {
      if (f.delay > 0) f.delay -= dt; else if (f.want) { f.kindNow = f.kind; f.hold = f.want; f.want = 0; }
      if (f.hold > 0) f.hold -= dt;
      const up = f.hold > 0 ? (f.kindNow === 'cheer' ? 1 : f.kindNow === 'gasp' ? .55 : .3) : 0;
      f.lift += (up - f.lift) * Math.min(1, dt * (up > f.lift ? 9 : 3));
      const armT = f.hold > 0 ? (f.kindNow === 'cheer' ? 1 : f.kindNow === 'gasp' ? .75 : .2) : 0;
      f.arms += (armT - f.arms) * Math.min(1, dt * 8);
      const leanT = f.hold > 0 && f.kindNow === 'gasp' ? -.22 : 0; f.lean += (leanT - f.lean) * Math.min(1, dt * 7);
      const bob = Math.sin(t * f.rate * 2 + f.ph) * .012 + (f.kindNow === 'cheer' && f.hold > 0 ? Math.abs(Math.sin(t * 9 + f.ph)) * .09 : 0);
      const by = f.y + .36 + f.lift * .32 + bob;
      E.set(f.lean, f.yaw, 0); Q.setFromEuler(E);
      M.compose(P.set(f.x, by, f.z), Q, S1); bodies.setMatrixAt(i, M);
      M.compose(P.set(f.x - Math.sin(f.yaw) * f.lean * .3, by + .42, f.z - Math.cos(f.yaw) * f.lean * .3), Q, S1); heads.setMatrixAt(i, M);
      // arms: hidden at rest (folded into the body), raised for a cheer, hands to the head for a gasp
      for (const sd of [-1, 1]) {
        const k = f.arms; if (k < .03) { M.compose(P.set(f.x, by, f.z), Q, S0); arms.setMatrixAt(i * 2 + (sd > 0), M); continue; }
        const ox = Math.cos(f.yaw) * .2 * sd, oz = -Math.sin(f.yaw) * .2 * sd;
        E.set(0, f.yaw, sd * (Math.PI - (f.kindNow === 'gasp' ? 1.0 : .35 + Math.sin(t * 8 + f.ph) * .15)) * k, 'YXZ'); Q.setFromEuler(E);
        M.compose(P.set(f.x + ox, by + .2, f.z + oz), Q, S1); arms.setMatrixAt(i * 2 + (sd > 0), M);
      }
    });
    bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = arms.instanceMatrix.needsUpdate = true;
  }
  // a reaction ripples out from where it happened (nearest fans first)
  function react(kind, at, len = kind === 'cheer' ? 1.8 : 1.4) {
    fans.forEach(f => { const d = at ? Math.hypot(f.x - at.x, f.z - at.z) : Math.random() * 8; f.kind = kind; f.want = len * (.8 + Math.random() * .4); f.delay = d * .025 + Math.random() * .12; });
  }
  update(0);
  return { on: true, update, react, group, count: n };
}

// ------------------------------------------------------------------ the room's sound
export function makeVenueAudio(opts = {}) {
  // opts.ctx: render into a given (e.g. Offline) AudioContext - used by the QA capture to put the real venue sound on a
  // clock-stepped proof clip; api.at schedules the next call at that context time instead of "now"
  const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx && !opts.ctx) return null;
  let ac = opts.ctx; if (!ac) { try { ac = new Ctx(); } catch (e) { return null; } }
  const vol = Math.max(0, Math.min(1, opts.volume ?? .7)), crowd = opts.crowd !== false;
  const master = ac.createGain(); master.gain.value = opts.mute ? 0 : vol * .9; master.connect(ac.destination);
  // the gym's echo: a short slap-back on everything that goes through room
  const room = ac.createGain(), dly = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain();
  dly.delayTime.value = .13; fb.gain.value = crowd ? .22 : .38; wet.gain.value = crowd ? .25 : .5;
  room.connect(master); room.connect(dly); dly.connect(fb); fb.connect(dly); dly.connect(wet); wet.connect(master);
  const noiseBuf = (() => { const len = ac.sampleRate * 2, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0526; d[i] = (b0 + b1 + b2 + w * .1848) * .25; } return b; })();
  const noise = () => { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.playbackRate.value = .9 + Math.random() * .2; return s; };
  const bp = (f, q) => { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; return b; };
  const lp = f => { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; return b; };
  const loops = []; const now = () => (api.at != null ? api.at : ac.currentTime);
  function bed() {
    if (crowd) {
      // murmur: two bands of pink noise, breathing slowly
      [[420, .8, .05], [1150, 1.1, .03]].forEach(([f, q, g], i) => { const s = noise(), b = bp(f, q), gn = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
        gn.gain.value = g; lfo.frequency.value = .17 + i * .11; lg.gain.value = g * .45; lfo.connect(lg); lg.connect(gn.gain); s.connect(b); b.connect(gn); gn.connect(master); s.start(); lfo.start(); loops.push(s, lfo); });
    } else {
      // a quiet gym: the air handler's low hum and a faint fluorescent buzz
      const s = noise(), b = lp(140), g = ac.createGain(); g.gain.value = .055; s.connect(b); b.connect(g); g.connect(master); s.start(); loops.push(s);
      const o = ac.createOscillator(), og = ac.createGain(); o.frequency.value = 120; o.type = 'sine'; og.gain.value = .006; o.connect(og); og.connect(master); o.start(); loops.push(o);
    }
  }
  function env(g, t0, a, hold, rel, peak) { g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(peak, t0 + a); g.gain.setValueAtTime(peak, t0 + a + hold); g.gain.exponentialRampToValueAtTime(.0001, t0 + a + hold + rel); }
  const api = {
    ctx: ac, crowd, at: null,
    resume() { if (ac.state === 'suspended') ac.resume().catch(() => {}); },
    cheer(k = 1) {   // a swell of voices and a whistle
      if (!crowd) return; const t0 = now(), s = noise(), b = bp(700, .9), g = ac.createGain();
      b.frequency.setValueAtTime(600, t0); b.frequency.linearRampToValueAtTime(1300, t0 + .35); b.frequency.linearRampToValueAtTime(900, t0 + 2);
      s.connect(b); b.connect(g); g.connect(room); env(g, t0, .18, .6 * k, 1.3, .32 * k); s.start(t0); s.stop(t0 + 2.6);
      if (k > .9) { const o = ac.createOscillator(), og = ac.createGain(), v = ac.createOscillator(), vg = ac.createGain(); o.frequency.value = 2350; v.frequency.value = 7; vg.gain.value = 60; v.connect(vg); vg.connect(o.frequency); o.connect(og); og.connect(room); env(og, t0 + .25, .03, .35, .2, .025); o.start(t0 + .25); v.start(t0 + .25); o.stop(t0 + 1); v.stop(t0 + 1); }
    },
    gasp() {   // a sharp intake, then a falling "ohh" from many voices
      if (!crowd) return; const t0 = now();
      const s = noise(), h = ac.createBiquadFilter(), g = ac.createGain(); h.type = 'highpass'; h.frequency.setValueAtTime(1200, t0); h.frequency.linearRampToValueAtTime(3200, t0 + .22);
      s.connect(h); h.connect(g); g.connect(room); env(g, t0, .08, .06, .18, .22); s.start(t0); s.stop(t0 + .5);
      const f = lp(620), fg = ac.createGain(); f.connect(fg); fg.connect(room); env(fg, t0 + .2, .1, .35, .9, .07);
      for (let i = 0; i < 7; i++) { const o = ac.createOscillator(); o.type = 'sawtooth'; const p = 150 + Math.random() * 140; o.frequency.setValueAtTime(p * 1.12, t0 + .2); o.frequency.exponentialRampToValueAtTime(p * .82, t0 + 1.5); o.connect(f); o.start(t0 + .2); o.stop(t0 + 1.7); }
    },
    ooh() { if (!crowd) return; const t0 = now(), f = lp(560), fg = ac.createGain(); f.connect(fg); fg.connect(room); env(fg, t0, .12, .2, .6, .045);
      for (let i = 0; i < 5; i++) { const o = ac.createOscillator(); o.type = 'sawtooth'; const p = 170 + Math.random() * 110; o.frequency.setValueAtTime(p, t0); o.frequency.linearRampToValueAtTime(p * 1.08, t0 + .3); o.frequency.linearRampToValueAtTime(p * .9, t0 + .9); o.connect(f); o.start(t0); o.stop(t0 + 1); } },
    bounce(k = 1) {   // the ball on the maple: a low thump that rings round an empty gym
      const t0 = now(), o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(140, t0); o.frequency.exponentialRampToValueAtTime(70, t0 + .09);
      o.connect(g); g.connect(room); env(g, t0, .004, 0, .12, .22 * Math.min(1, k)); o.start(t0); o.stop(t0 + .2);
      const s = noise(), b = bp(900, 1.5), ng = ac.createGain(); s.connect(b); b.connect(ng); ng.connect(room); env(ng, t0, .002, 0, .05, .05 * Math.min(1, k)); s.start(t0); s.stop(t0 + .08);
    },
    squeak() { const t0 = now(), o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; const f = 1900 + Math.random() * 900; o.frequency.setValueAtTime(f, t0); o.frequency.linearRampToValueAtTime(f * 1.25, t0 + .07);
      o.connect(g); g.connect(room); env(g, t0, .006, .03, .05, .03); o.start(t0); o.stop(t0 + .12); },
    crash() { const t0 = now(), s = noise(), h = ac.createBiquadFilter(), g = ac.createGain(); h.type = 'highpass'; h.frequency.value = 2500; s.connect(h); h.connect(g); g.connect(room); env(g, t0, .003, .05, .5, .3); s.start(t0); s.stop(t0 + .7);
      for (let i = 0; i < 5; i++) { const o = ac.createOscillator(), og = ac.createGain(), tt = t0 + .03 + Math.random() * .35; o.frequency.value = 3000 + Math.random() * 3000; o.connect(og); og.connect(room); env(og, tt, .002, 0, .08, .03); o.start(tt); o.stop(tt + .12); } },
    setVolume(v, mute) { master.gain.value = mute ? 0 : Math.max(0, Math.min(1, v)) * .9; },
    stop() { loops.forEach(s => { try { s.stop(); } catch (e) {} }); if (!opts.ctx) try { ac.close(); } catch (e) {} }
  };
  bed();
  return api;
}

// break inset (Shun: make the stray-ball -> break -> "!!" readable): a small framed second view of whatever just broke,
// rendered into a corner of the same canvas for ~2 s, so the main camera never has to swing away during live play.
export function makeBreakInset(root) {
  const frame = document.createElement('div'); frame.className = 'cws-inset'; frame.innerHTML = '<b>!!</b>'; root.appendChild(frame);
  const cam = new THREE.PerspectiveCamera(38, 16 / 10, .05, 60);
  let cur = null;
  return {
    show(at, from, t) { cur = { at: at.clone(), from: from.clone(), t0: t }; frame.classList.remove('on'); void frame.offsetWidth; frame.classList.add('on'); },
    active(t) { return cur && t - cur.t0 < 2.2; },
    // call after the main render
    render(renderer, scene, t) {
      if (!cur) return; const u = t - cur.t0; if (u > 2.2) { cur = null; frame.classList.remove('on'); return; }
      const W = renderer.domElement.clientWidth, H = renderer.domElement.clientHeight, w = Math.round(Math.min(W * .3, 360)), h = Math.round(w * .62), x = W - w - 14, y = H - h - Math.round(H * .2);
      frame.style.cssText = `left:${x}px;top:${H - y - h}px;width:${w}px;height:${h}px`;
      const push = Math.min(1, u / 1.6) * .6;   // a slow push-in
      cam.position.copy(cur.from).lerp(cur.at, push * .35); cam.lookAt(cur.at); cam.aspect = w / h; cam.updateProjectionMatrix();
      const ac = renderer.autoClear; renderer.autoClear = false; renderer.setScissorTest(true); renderer.setScissor(x, y, w, h); renderer.setViewport(x, y, w, h);
      renderer.clearDepth(); renderer.render(scene, cam);
      renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); renderer.autoClear = ac;
    },
    clear() { cur = null; frame.classList.remove('on'); },
    remove() { frame.remove(); }
  };
}
