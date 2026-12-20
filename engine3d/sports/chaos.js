// Calamity Sports chaos layer (v1.28, Aaron 2026-12-12: "they should be able to use their powers in the sports games too";
// Amber: you can wreck the whole field, it stays wrecked for the game, and a ball hit too hard can smack someone in the
// audience). Shared by every sport:
//   Kani meter   - every athlete fills it by playing (and slowly over time). Full: their aura flares and E (pad Y) spends it.
//                  What a power does is up to each sport (a power kick, shot, smash, peg...); this layer supplies the look,
//                  the impact and the knockdowns. Powers use each fighter's own aura colour from the fight game; no new
//                  named moves are invented here.
//   Destruction  - craters, scorch and cracks painted into the field; chunks that fly and stay where they land; anything
//                  registered as breakable (boards, posts, signs, benches, fences) breaks into pieces that stay broken.
//                  Damage only adds up: a new match is a fresh venue. The HUD shows ARENA DAMAGE up to TOTAL DESTRUCTION.
//   Crowd        - a stray ball that leaves the field flies into the stands and knocks fans flat (they sit back up).
//                  Deliberately blasting the audience is not a thing (Amber: "maybe that's too much").
//   Knockdowns   - a power hit knocks athletes on their backs for a moment; the sport reads chaos.isDown(a).
// Rules are untouched: goals, points, runs and outs are still decided by each sport.
import * as THREE from 'three';
import { lookFor } from '../characters3d.js';

const FULL = 100, PASSIVE = 4.5;           // passive gain per second (a full meter in ~22 s of doing nothing)
const MAX_DEBRIS = 260;
let cssDone = false;
function css() {
  if (cssDone) return; cssDone = true;
  const s = document.createElement('style'); s.textContent = `
.cwc-kani{position:absolute;bottom:40px;width:min(230px,30vw);font:700 11px/1.2 system-ui,sans-serif;letter-spacing:.12em;color:#fff;text-shadow:0 1px 2px #000;pointer-events:none;z-index:6}
.cwc-kani.s0{left:14px}.cwc-kani.s1{right:14px;text-align:right}
.cwc-kani .bar{height:9px;margin-top:4px;border-radius:5px;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.25);overflow:hidden}
.cwc-kani .bar i{display:block;height:100%;width:0;background:var(--c,#3fa9ff);box-shadow:0 0 10px var(--c,#3fa9ff)}
.cwc-kani.ready .bar{animation:cwcPulse .6s infinite alternate}.cwc-kani .rd{opacity:0;display:block;margin-top:2px;color:var(--c);filter:brightness(1.35)}.cwc-kani.ready .rd,.cwc-kani.form .rd{opacity:1}
@keyframes cwcPulse{to{box-shadow:0 0 16px var(--c,#3fa9ff);border-color:#fff}}
.cwc-dmg{position:absolute;top:64px;left:50%;transform:translateX(-50%);font:800 11px/1 system-ui,sans-serif;letter-spacing:.16em;color:#ffd7a8;text-shadow:0 1px 3px #000;pointer-events:none;text-align:center;z-index:6;opacity:0;transition:opacity .3s}
.cwc-dmg.on{opacity:1}.cwc-dmg .bar{width:170px;height:6px;margin:4px auto 0;background:rgba(0,0,0,.5);border-radius:3px;overflow:hidden}.cwc-dmg .bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#ffb347,#ff3a2a)}
.cwc-dmg small{display:block;margin-top:3px;font-size:10px;color:#fff;opacity:.85}
.cwc-pop{position:absolute;left:50%;top:34%;transform:translate(-50%,-50%) scale(.6);font:900 clamp(22px,4.4vw,54px)/1 system-ui,sans-serif;letter-spacing:.04em;color:#fff;-webkit-text-stroke:2px #000;text-shadow:0 0 18px var(--c,#ff5a2a);opacity:0;pointer-events:none;z-index:7;white-space:nowrap}
.cwc-pop.on{animation:cwcPop 1.5s ease-out forwards}
@keyframes cwcPop{0%{opacity:0;transform:translate(-50%,-50%) scale(.5)}12%{opacity:1;transform:translate(-50%,-50%) scale(1.12)}22%{transform:translate(-50%,-50%) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-62%) scale(1)}}
.cwc-call{position:absolute;transform:translate(-50%,-100%);font:900 15px/1 system-ui,sans-serif;letter-spacing:.08em;-webkit-text-stroke:1px #000;text-shadow:0 0 10px currentColor;opacity:0;pointer-events:none;white-space:nowrap;z-index:7}
.cwc-call.on{animation:cwcCall 1.3s ease-out forwards}.cwc-call.warn{font-size:13px;background:rgba(0,0,0,.55);padding:3px 7px;border-radius:4px;-webkit-text-stroke:0}
@keyframes cwcCall{0%{opacity:0;margin-top:8px}12%{opacity:1;margin-top:0}75%{opacity:1}100%{opacity:0;margin-top:-14px}}
.cwc-ann{position:absolute;left:50%;bottom:52px;transform:translateX(-50%);max-width:80vw;padding:7px 14px;border-radius:6px;background:rgba(8,8,14,.78);border:1px solid rgba(255,210,90,.5);color:#ffe7a8;font:700 14px/1.3 system-ui,sans-serif;opacity:0;pointer-events:none;z-index:7;text-align:center}
.cwc-ann.on{animation:cwcAnn 4s ease-out forwards}@keyframes cwcAnn{0%{opacity:0}8%{opacity:1}85%{opacity:1}100%{opacity:0}}
.cws-hud .cwc-kani{bottom:62px}.cw-no-powers .cwc-kani{display:none}
@media (max-width:600px),(max-height:480px){.cwc-kani,.cws-hud .cwc-kani{width:38vw;bottom:auto;top:58px;font-size:10px;letter-spacing:.06em}.cwc-dmg{top:104px}}`;
  document.head.appendChild(s);
}

export function auraOf(a) { const L = a.L || lookFor(a.id) || {}; return L.aura || L.color || '#3fa9ff'; }

// opts: { root, crowd, field: { x0, x1, z0, z1 }, floorY, ground: '#4a3a28', athletes, user (athlete or null), volume, mute, rate }
export function makeChaos(scene, opts = {}) {
  css();
  const field = opts.field || { x0: -20, x1: 20, z0: -12, z1: 12 }, fy = opts.floorY || 0;
  const A = opts.athletes || [];
  const rate = opts.rate || 1;                      // meter fill multiplier (demo videos fill faster)
  A.forEach(a => { a.kani = a.kani || 0; a.auraCol = auraOf(a); });
  // ---------------------------------------------------------------- floor damage layer
  const fw = field.x1 - field.x0, fd = field.z1 - field.z0, CW = 1536, CH = Math.round(CW * fd / fw);
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(fw, fd), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set((field.x0 + field.x1) / 2, fy + .006, (field.z0 + field.z1) / 2); floor.receiveShadow = true; floor.renderOrder = 1; scene.add(floor);
  const PX = x => (x - field.x0) / fw * CW, PZ = z => (z - field.z0) / fd * CH, PM = m => m / fw * CW;
  function paintCrater(x, z, r, col) {
    const cx = PX(x), cz = PZ(z), R = PM(r);
    let gr = g.createRadialGradient(cx, cz, 0, cx, cz, R * 2.2); gr.addColorStop(0, hexA(col, .22)); gr.addColorStop(1, hexA(col, 0));   // scorch in the aura colour
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cz, R * 2.2, 0, 6.3); g.fill();
    gr = g.createRadialGradient(cx, cz, 0, cx, cz, R); gr.addColorStop(0, 'rgba(8,6,6,.92)'); gr.addColorStop(.6, 'rgba(30,22,18,.85)'); gr.addColorStop(.85, 'rgba(120,100,80,.6)'); gr.addColorStop(1, 'rgba(60,50,40,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cz, R, 0, 6.3); g.fill();
    g.strokeStyle = 'rgba(10,8,8,.8)'; g.lineWidth = Math.max(1.5, R * .05);
    const n = 6 + Math.floor(Math.random() * 5);
    for (let i = 0; i < n; i++) { let px = cx, pz = cz, ang = Math.random() * 6.3; g.beginPath(); g.moveTo(px, pz); const L = R * (1.4 + Math.random() * 1.8);
      for (let k = 0; k < 6; k++) { ang += (Math.random() - .5) * .9; px += Math.cos(ang) * L / 6; pz += Math.sin(ang) * L / 6; g.lineTo(px, pz); } g.stroke(); }
    tex.needsUpdate = true;
  }
  function paintScuff(x, z, r) { const cx = PX(x), cz = PZ(z), R = PM(r); const gr = g.createRadialGradient(cx, cz, 0, cx, cz, R); gr.addColorStop(0, 'rgba(40,30,20,.5)'); gr.addColorStop(1, 'rgba(40,30,20,0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cz, R, 0, 6.3); g.fill(); tex.needsUpdate = true; }

  // ---------------------------------------------------------------- debris that flies and stays
  const deb = [], debG = new THREE.BoxGeometry(1, 1, 1), dirtM = new THREE.MeshStandardMaterial({ color: opts.ground || '#4a3b2c', roughness: 1 }), rockM = new THREE.MeshStandardMaterial({ color: '#7a7470', roughness: .95 });
  function chunk(at, size, vel, mat, w = 8) {
    const m = new THREE.Mesh(debG, mat || (Math.random() < .5 ? dirtM : rockM)); m.scale.set(size * (.6 + Math.random() * .8), size * (.5 + Math.random() * .6), size * (.6 + Math.random() * .8));
    m.position.copy(at); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); m.castShadow = true; scene.add(m);
    deb.push({ m, v: vel.clone(), w: new THREE.Vector3((Math.random() - .5) * w, (Math.random() - .5) * w, (Math.random() - .5) * w), rest: false });
    if (deb.length > MAX_DEBRIS) { const old = deb.shift(); scene.remove(old.m); }
  }
  // ---------------------------------------------------------------- breakables
  const brk = [], box = new THREE.Box3(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Vector3();
  function breakable(mesh, o = {}) { const it = { mesh, hp: o.hp ?? 2, pieces: o.pieces ?? 4, broken: false, pts: o.pts ?? 4, onBreak: o.onBreak, solid: o.solid !== false }; brk.push(it); return it; }
  function breakIt(it, from) {
    if (it.broken) return; it.broken = true; it.mesh.updateMatrixWorld(true); box.setFromObject(it.mesh); box.getCenter(_c); box.getSize(_s);
    const mat = findMat(it.mesh) || rockM, ax = _s.x >= _s.y && _s.x >= _s.z ? 'x' : _s.y >= _s.z ? 'y' : 'z', n = it.pieces;
    for (let i = 0; i < n; i++) {
      const p = _c.clone(); p[ax] += ((i + .5) / n - .5) * _s[ax];
      const dir = p.clone().sub(from || _c).setY(0); if (dir.lengthSq() < 1e-4) dir.set(Math.random() - .5, 0, Math.random() - .5); dir.normalize();
      const m = new THREE.Mesh(debG, mat); const sz = _s.clone(); sz[ax] /= n; m.scale.copy(sz.multiplyScalar(.92)); m.position.copy(p); m.castShadow = true; scene.add(m);
      deb.push({ m, v: dir.multiplyScalar(2 + Math.random() * 4).setY(2 + Math.random() * 3), w: new THREE.Vector3((Math.random() - .5) * 7, (Math.random() - .5) * 5, (Math.random() - .5) * 7), rest: false, big: true });
    }
    it.mesh.visible = false; it.mesh.traverse(o => o.visible = false);
    addPts(it.pts); it.onBreak && it.onBreak(it);
  }
  function findMat(o) { let m = null; o.traverse(x => { if (!m && x.material && !Array.isArray(x.material)) m = x.material; }); return m; }

  // ---------------------------------------------------------------- shockwaves, flashes, aura
  const rings = [], ringG = new THREE.RingGeometry(.8, 1, 48);
  function ring(at, col, r) { const m = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(at.x, fy + .05, at.z); scene.add(m); rings.push({ m, t: 0, r }); }
  const flash = new THREE.PointLight('#ffffff', 0, 14, 1.6); scene.add(flash);
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const sparks = [];
  function spark(at, col, v, life = .6, size = .35) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.position.copy(at); s.scale.setScalar(size); scene.add(s); sparks.push({ s, v: v.clone(), t: 0, life, size });
    if (sparks.length > 500) { const o = sparks.shift(); scene.remove(o.s); o.s.material.dispose(); }
  }
  A.forEach(a => {   // per-athlete aura: a soft column of light that swells as the meter fills and blazes when full
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: a.auraCol, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(m); a.auraSpr = m;
  });

  // ---------------------------------------------------------------- HUD
  const root = opts.root, hud = { k: [], dmg: null, pop: null };
  if (root) {
    const side = [A.find(a => (a.team ?? a.side) === 0), A.find(a => (a.team ?? a.side) === 1)];
    side.forEach((a, i) => { if (!a) return; const e = el('div', 'cwc-kani s' + i, root); e.style.setProperty('--c', a.auraCol);
      const t = el('div', '', e); el('span', 'nm', t, 'KANI'); const rd = el('span', 'rd', t, 'READY');
      const b = el('div', 'bar', e), f = el('i', '', b); hud.k.push({ e, f, side: i, rd }); });
    hud.dmg = el('div', 'cwc-dmg', root); hud.dmgT = el('span', '', hud.dmg, 'ARENA DAMAGE 0%'); const bb = el('div', 'bar', hud.dmg); hud.dmgF = el('i', '', bb); hud.fans = el('small', '', hud.dmg, '');
    hud.pop = el('div', 'cwc-pop', root);
  }
  function pop(text, col = '#ff5a2a') { if (!hud.pop) return; hud.pop.textContent = text; hud.pop.style.setProperty('--c', col); hud.pop.classList.remove('on'); void hud.pop.offsetWidth; hud.pop.classList.add('on'); }

  // ---------------------------------------------------------------- sound (synth thumps; follows the game's mute / volume)
  let ac = null; const vol = opts.mute ? 0 : (opts.volume ?? .7);
  function boom(power = 1) {
    if (!vol) return; try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const t = ac.currentTime, len = .35 + power * .5;
      const nb = ac.createBuffer(1, Math.floor(ac.sampleRate * len), ac.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.5);
      const n = ac.createBufferSource(); n.buffer = nb; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900 + power * 600;
      const o = ac.createOscillator(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(32, t + len);
      const gn = ac.createGain(); gn.gain.setValueAtTime(vol * .5 * Math.min(1.3, .5 + power), t); gn.gain.exponentialRampToValueAtTime(.001, t + len);
      n.connect(lp); lp.connect(gn); o.connect(gn); gn.connect(ac.destination); n.start(t); o.start(t); o.stop(t + len);
    } catch (e) { /* audio is optional */ }
  }

  // ---------------------------------------------------------------- state
  const S = { pts: 0, level: 0, shake: 0, fans: 0, announced: 0, ball: null, strays: [] };
  const LEVELS = [[12, 'SCUFFED'], [30, 'DAMAGED'], [55, 'WRECKED'], [80, 'DEMOLISHED'], [100, 'TOTAL DESTRUCTION']];
  function addPts(n) {
    S.pts += n; S.level = Math.min(100, Math.round(S.pts));
    const hit = LEVELS.filter(([v]) => S.level >= v).pop();
    if (hit && hit[0] > S.announced) { S.announced = hit[0]; if (hit[0] >= 55) pop(hit[1], '#ff3a2a'); }
    if (hud.dmg) { hud.dmg.classList.add('on'); hud.dmgT.textContent = `ARENA DAMAGE ${S.level}%${hit ? ' · ' + hit[1] : ''}`; hud.dmgF.style.width = S.level + '%'; }
    if (S.level >= 100 && !S.dark && opts.onTotal) { S.dark = true; opts.onTotal(); }
  }

  // ---------------------------------------------------------------- the API
  function gain(a, n) { if (a && a.kani != null && !a.powerLock) a.kani = Math.min(FULL, a.kani + n * rate); }
  function ready(a) { return !!a && a.kani >= FULL && !isDown(a); }
  function spend(a) { if (!ready(a)) return false; a.kani = 0; a.flareT = .9; const p = _v.set(a.p.x, fy + a.H * .55, a.p.z);
    for (let i = 0; i < 26; i++) spark(p, a.auraCol, new THREE.Vector3((Math.random() - .5) * 6, Math.random() * 5, (Math.random() - .5) * 6), .7, .5);
    ring(a.p, a.auraCol, 2.4); flash.color.set(a.auraCol); flash.position.set(a.p.x, a.H, a.p.z); flash.intensity = 30; boom(.4); return true; }
  function isDown(a) { return !!(a && a.down && a.down.t < a.down.len); }
  function knock(a, dir, power = 1) {
    if (!a || isDown(a)) return; const len = .9 + power * .9;
    a.down = { t: 0, len, dir: Math.atan2(dir.x, dir.z) };
    if (a.v) { a.v.x = dir.x * (3 + power * 4); a.v.z = dir.z * (3 + power * 4); }
    if (a.stun != null) a.stun = Math.max(a.stun, len);
    gain(a, 12);   // getting flattened builds a little Kani back
  }
  // a power impact at a point: crater, chunks, ring, breaks, knockdowns, fans
  function impact(at, power = 1, col = '#ff8a3a', o = {}) {
    const r = .55 + power * 1.25, onGround = at.y < fy + 1.4 && inField(at.x, at.z, .5);
    if (onGround) { paintCrater(at.x, at.z, r * .55, col); const p = new THREE.Vector3(at.x, fy + .05, at.z);
      for (let i = 0; i < 6 + power * 14; i++) chunk(p, .07 + Math.random() * .12 * power, new THREE.Vector3((Math.random() - .5) * 7, 3 + Math.random() * 5 * power, (Math.random() - .5) * 7)); }
    for (let i = 0; i < 10 + power * 22; i++) spark(at, i % 3 ? col : '#ffffff', new THREE.Vector3((Math.random() - .5) * 9, Math.random() * 7, (Math.random() - .5) * 9), .5 + Math.random() * .4, .3 + power * .25);
    ring(at, col, r * 2.4); flash.color.set(col); flash.position.copy(at).setY(Math.max(at.y, 1)); flash.intensity = 40 * power;
    S.shake = Math.min(.6, S.shake + .12 + power * .2); boom(power);
    for (const it of brk) { if (it.broken) continue; it.mesh.updateMatrixWorld(true); box.setFromObject(it.mesh).expandByScalar(r * .8); if (box.containsPoint(at)) { it.hp -= power * 2; if (it.hp <= 0) breakIt(it, at); } }
    if (!o.noKnock) for (const a of A) { if (a === o.owner || a === o.spare) continue; const dx = a.p.x - at.x, dz = a.p.z - at.z, d = Math.hypot(dx, dz); if (d < r * 1.3 && Math.abs(at.y - fy) < (a.H || 1.7) + .6) knock(a, _v.set(dx / (d || 1), 0, dz / (d || 1)).clone(), power); }
    if (opts.crowd && opts.crowd.bonk) { const n = opts.crowd.bonk(at, r * .9); if (n) fanHit(n, at); }
    addPts(onGround ? 2 + power * 4 : 1 + power * 2);
  }
  function fanHit(n, at) { S.fans += n; if (hud.fans) { hud.fans.textContent = `FANS BONKED: ${S.fans}`; hud.dmg.classList.add('on'); } pop(n > 1 ? 'OOF! FANS DOWN' : 'OOF! FAN DOWN', '#ffd14a'); opts.onFan && opts.onFan(n, at); }
  function inField(x, z, pad = 0) { return x > field.x0 - pad && x < field.x1 + pad && z > field.z0 - pad && z < field.z1 + pad; }
  // a powered ball: aura trail; ground bounces crater, solid things break, athletes in the way go flying
  function powerBall(ball, a, o = {}) { S.ball = { ball, a, col: a.auraCol, t: 0, life: o.life ?? 2.6, hits: 0, maxHits: o.hits ?? 4, lastY: ball.p.y, lastVy: ball.v.y, cool: 0, power: o.power ?? 1 }; ball.powered = true; pop(o.label || 'KANI ' + (o.what || 'SHOT') + '!', a.auraCol); }
  function endPower() { if (S.ball) S.ball.ball.powered = false; S.ball = null; }
  function ballTick(dt) {
    const B = S.ball; if (!B) return; const bl = B.ball; B.t += dt; B.cool -= dt;
    for (let i = 0; i < 2; i++) spark(bl.p, B.col, new THREE.Vector3((Math.random() - .5) * 1.2, (Math.random() - .5) * 1.2, (Math.random() - .5) * 1.2), .35, .45);
    // a hard landing: the ball punches a crater where it bounces
    const vy = bl.v.y; if (B.cool <= 0 && B.lastVy < -3.5 && vy > B.lastVy + 2 && bl.p.y < fy + .6) { impact(bl.p.clone().setY(fy + .1), B.power * .8, B.col, { owner: B.t < .25 ? B.a : null }); B.hits++; B.cool = .15; }
    B.lastVy = vy;
    // athletes in the path (not the striker for the first moment)
    if (B.cool <= 0) for (const a of A) { if (a === B.a && B.t < .35) continue; if (isDown(a)) continue; const d = Math.hypot(bl.p.x - a.p.x, bl.p.z - a.p.z); if (d < .55 && bl.p.y < (a.H || 1.7) + .2) { knock(a, _v.set(bl.v.x, 0, bl.v.z).normalize().clone(), B.power); impact(bl.p.clone(), .5 * B.power, B.col, { owner: a }); B.hits++; B.cool = .2; if (o_onBody) o_onBody(a, bl); } }
    // solid breakables the ball passes through
    for (const it of brk) { if (it.broken || !it.solid) continue; it.mesh.updateMatrixWorld(true); box.setFromObject(it.mesh).expandByScalar(.25); if (box.containsPoint(bl.p)) { it.hp -= 3; breakIt(it, bl.p); impact(bl.p.clone(), .6 * B.power, B.col); B.hits++; } }
    if (B.t > B.life || B.hits >= B.maxHits) endPower();
  }
  let o_onBody = opts.onBody || null;
  // a ball that left the field (fast, over the boards): a copy keeps flying into the stands and knocks whoever it reaches
  function stray(mesh, p, v, col) {
    const m = mesh.clone(); m.position.copy(p); scene.add(m); S.strays.push({ m, p: p.clone(), v: v.clone(), t: 0, col, done: false });
  }
  function strayTick(dt) {
    for (const s of S.strays) {
      if (s.done) continue; s.t += dt; s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); s.m.position.copy(s.p); s.m.rotation.x += dt * 12;
      if (s.col) spark(s.p, s.col, new THREE.Vector3(), .25, .3);
      const f = opts.crowd && opts.crowd.nearFan && opts.crowd.nearFan(s.p, .75);
      if (f) { const n = opts.crowd.bonk(s.p, s.col ? 1.6 : 1); if (n) fanHit(n, s.p.clone()); if (s.col) impact(s.p.clone(), .7, s.col); s.v.multiplyScalar(-.25); s.v.y = 2; s.hitT = s.t; }
      if (s.t > 3.5 || s.p.y < fy - 3 || (s.hitT && s.t - s.hitT > 1.2)) { s.done = true; scene.remove(s.m); }
    }
    S.strays = S.strays.filter(s => !s.done);
  }

  // an ordinary fast ball against a breakable (a side table, a sign): two good hits and it goes
  function ballHit(p, v) { const sp = v.length(); if (sp < 7) return false; for (const it of brk) { if (it.broken || !it.solid) continue; it.mesh.updateMatrixWorld(true); box.setFromObject(it.mesh).expandByScalar(.15); if (box.containsPoint(p)) { if ((it.lastHit || 0) > performance.now() - 300) return true; it.lastHit = performance.now(); it.hp -= sp > 12 ? 2 : 1; if (it.hp <= 0) breakIt(it, p); else ring(p, '#ffffff', .8); v.multiplyScalar(-.4); addPts(1); return true; } } return false; }
  function step(dt) {   // fixed-rate sim side: meters
    for (const a of A) { if (a.down) { a.down.t += dt; if (a.down.t >= a.down.len) a.down = null; } gain(a, PASSIVE * dt); if (a.flareT) a.flareT = Math.max(0, a.flareT - dt); }
    ballTick(dt);
  }
  const shakeV = new THREE.Vector3();
  function draw(dt, camera) {
    // debris / pieces: fall, bounce, settle and stay
    for (const d of deb) { if (d.rest) continue; d.v.y -= 9.8 * dt; d.m.position.addScaledVector(d.v, dt); d.m.rotation.x += d.w.x * dt; d.m.rotation.y += d.w.y * dt; d.m.rotation.z += d.w.z * dt;
      const h = Math.min(d.m.scale.x, d.m.scale.y, d.m.scale.z) * .5 + fy;
      if (d.m.position.y < h) { d.m.position.y = h; d.v.y *= -.3; d.v.x *= .55; d.v.z *= .55; d.w.multiplyScalar(.5); if (Math.abs(d.v.y) < .5 && Math.hypot(d.v.x, d.v.z) < .4) { d.rest = true; if (!d.big && Math.random() < .5) paintScuff(d.m.position.x, d.m.position.z, .2); } } }
    for (const s of sparks) { s.t += dt; s.v.y -= 4 * dt; s.s.position.addScaledVector(s.v, dt); const k = 1 - s.t / s.life; s.s.material.opacity = Math.max(0, k); s.s.scale.setScalar(s.size * (.5 + k * .5)); }
    for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].t >= sparks[i].life) { scene.remove(sparks[i].s); sparks[i].s.material.dispose(); sparks.splice(i, 1); }
    for (const r of rings) { r.t += dt; const k = r.t / .55; r.m.scale.setScalar(.3 + k * r.r); r.m.material.opacity = Math.max(0, .9 * (1 - k)); }
    for (let i = rings.length - 1; i >= 0; i--) if (rings[i].t > .55) { scene.remove(rings[i].m); rings[i].m.material.dispose(); rings.splice(i, 1); }
    flash.intensity *= Math.max(0, 1 - dt * 7);
    strayTick(dt);
    // auras + knockdown poses (after the sport has posed the rig: the whole body tips back from the feet)
    for (const a of A) {
      const k = a.kani / FULL, full = a.kani >= FULL, fl = a.flareT || 0, spr = a.auraSpr;
      if (spr) { spr.material.color.set(a.auraCol); spr.position.set(a.p.x, (a.y || 0) + a.H * .55, a.p.z); spr.scale.set(a.H * (.9 + (full ? .35 : 0) + fl), a.H * (1.4 + fl), 1); spr.material.opacity = a.form ? .3 + Math.sin(performance.now() / 120) * .06 : full ? .38 + Math.sin(performance.now() / 90) * .1 : fl ? fl * .6 : k > .5 ? (k - .5) * .2 : 0; }
      if (full && Math.random() < .35) spark(_v.set(a.p.x + (Math.random() - .5) * .5, (a.y || 0) + Math.random() * a.H, a.p.z + (Math.random() - .5) * .5), a.auraCol, new THREE.Vector3(0, 1.6 + Math.random(), 0), .5, .18);
      if (a.model) { a.model.rotation.order = 'YXZ';
        if (a.down) { const u = a.down.t, L = a.down.len, fall = Math.min(1, u / .22), up = Math.min(1, Math.max(0, (L - u) / .35)), tilt = 1.45 * Math.min(fall, up);
          a.model.rotation.y = a.down.dir + Math.PI; a.model.rotation.x = -tilt; a.model.position.y = Math.max(a.model.position.y, .05 * tilt); a.model.updateMatrixWorld(true); }
        else if (a.model.rotation.x) { a.model.rotation.x = 0; } }
    }
    if (S.shake > .001 && camera) { S.shake *= Math.max(0, 1 - dt * 5); shakeV.set((Math.random() - .5), (Math.random() - .5), (Math.random() - .5)).multiplyScalar(S.shake); camera.position.add(shakeV); }
    for (const h of hud.k) { const mine = A.filter(x => (x.team ?? x.side) === h.side), a = (h.side === 0 && opts.user && mine.find(x => x === opts.user())) || mine.reduce((m, x) => !m || (x.form ? 101 : x.kani) > (m.form ? 101 : m.kani) ? x : m, null); if (!a) continue;
      const you = h.side === 0 && !opts.demo, say = a.form ? a.formDef.label : you ? 'READY · E POWER' + (a.formDef ? ' · R TRANSFORM' : '') : 'READY'; if (h.say !== say) { h.say = say; h.rd.textContent = say; } h.e.classList.toggle('form', !!a.form); h.f.style.width = (a.kani / FULL * 100) + '%'; h.e.classList.toggle('ready', a.kani >= FULL); h.e.style.setProperty('--c', a.auraCol); h.e.firstChild.firstChild.textContent = 'KANI · ' + (a.name || '').split(' ')[0]; }
  }
  function reset() {   // a new match is a fresh venue
    deb.forEach(d => scene.remove(d.m)); deb.length = 0; sparks.forEach(s => scene.remove(s.s)); sparks.length = 0;
    brk.forEach(it => { it.broken = false; it.mesh.visible = true; it.mesh.traverse(o => o.visible = true); it.hp = it.hp0 ?? 2; });
    g.clearRect(0, 0, CW, CH); tex.needsUpdate = true; S.pts = 0; S.level = 0; S.fans = 0; S.announced = 0; S.dark = false; endPower();
    A.forEach(a => { a.kani = 0; a.down = null; }); if (hud.dmg) { hud.dmg.classList.remove('on'); hud.dmgF.style.width = '0%'; hud.fans.textContent = ''; }
  }
  brk.forEach(it => it.hp0 = it.hp);
  return { ballHit, gain, ready, spend, isDown, knock, impact, powerBall, endPower, breakable: (m, o) => { const it = breakable(m, o); it.hp0 = it.hp; return it; }, stray, step, draw, reset, pop, fanHit, state: S,
    set onBody(f) { o_onBody = f; }, get powered() { return S.ball ? S.ball.ball : null } };
}
function el(tag, cls, parent, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent.appendChild(e); return e; }
function hexA(hex, a) { const c = new THREE.Color(hex); return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`; }
