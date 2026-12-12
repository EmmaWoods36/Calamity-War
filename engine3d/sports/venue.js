// Calamity Sports v1.20 - venue dressing shared by the courts (Amber: "make the sports courts more detailed").
// Pure set dressing: nothing here touches the rules, the ball or the players. Everything is procedural (canvas textures
// and simple meshes), so there are no new assets to approve; text on signage stays generic (CALAMITY SPORTS / BADGE
// TRIALS, which is the Ch. 44 event) - no invented sponsors or teams.
import * as THREE from 'three';

const _tex = new Map();
// a canvas texture with lines of text: { w, h, bg, fg, font, border, stripe }
export function textTex(lines, o = {}) {
  const key = JSON.stringify([lines, o]); if (_tex.has(key)) return _tex.get(key);
  const w = o.w || 512, h = o.h || 128, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = o.bg || '#12141c'; g.fillRect(0, 0, w, h);
  if (o.stripe) { g.fillStyle = o.stripe; g.fillRect(0, h * .78, w, h * .1); g.fillRect(0, h * .08, w, h * .06); }
  if (o.border) { g.strokeStyle = o.border; g.lineWidth = Math.max(4, h * .05); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth); }
  const L = Array.isArray(lines) ? lines : [lines]; g.fillStyle = o.fg || '#f2ebe0'; g.textAlign = 'center'; g.textBaseline = 'middle';
  L.forEach((t, i) => { const fs = (o.size || .5) * h / L.length; g.font = `${o.weight || 800} ${fs}px ${o.font || 'system-ui, sans-serif'}`; g.fillText(t, w / 2, h * (i + .5) / L.length + (o.dy || 0)); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; _tex.set(key, t); return t;
}
// painted concrete block wall (mortar lines, slight per-block tone, a dado band) - tiles across a wall
export function blockTex(base = '#8c8e94', mortar = '#6e7076') {
  const key = 'block' + base; if (_tex.has(key)) return _tex.get(key);
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d'); g.fillStyle = mortar; g.fillRect(0, 0, 512, 512);
  const col = new THREE.Color(base);
  for (let r = 0; r < 8; r++) for (let k = 0; k < 5; k++) {
    const off = r % 2 ? 51 : 0, x = k * 102 - off, y = r * 64; const v = (Math.sin(r * 13.7 + k * 7.3) * .5 + .5) * .08 - .04;
    g.fillStyle = '#' + col.clone().offsetHSL(0, 0, v).getHexString(); g.fillRect(x + 2, y + 2, 98, 60); if (x < 0) g.fillRect(x + 512 + 2, y + 2, 98, 60);
  }
  g.globalAlpha = .05; for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? '#fff' : '#000'; g.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5); } g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; _tex.set(key, t); return t;
}
const M = (o) => new THREE.MeshStandardMaterial(o);
export function sign(scene, text, pos, ry, w, h, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M({ map: textTex(text, Object.assign({ w: Math.round(512 * Math.min(4, w / h) / 2) * 2, h: 256 }, o)), roughness: .6, emissive: o.glow ? '#ffffff' : '#000000', emissiveMap: o.glow ? textTex(text, Object.assign({ w: Math.round(512 * Math.min(4, w / h) / 2) * 2, h: 256 }, o)) : null, emissiveIntensity: o.glow || 0, side: THREE.DoubleSide }));
  m.position.copy(pos); m.rotation.y = ry; scene.add(m); return m;
}
// a hanging championship-style banner (a pennant with a point at the bottom)
export function pennant(scene, text, pos, ry, color = '#1a2a6a', trim = '#c9a24a') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = color; g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 0); g.lineTo(256, 420); g.lineTo(128, 512); g.lineTo(0, 420); g.closePath(); g.fill();
  g.strokeStyle = trim; g.lineWidth = 12; g.stroke(); g.fillStyle = trim; g.textAlign = 'center';
  const L = Array.isArray(text) ? text : [text]; L.forEach((t, i) => { g.font = `800 ${i ? 34 : 44}px system-ui, sans-serif`; g.fillText(t, 128, 130 + i * 70); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.6), M({ map: t, transparent: true, alphaTest: .5, side: THREE.DoubleSide, roughness: .8 })); m.position.copy(pos); m.rotation.y = ry; scene.add(m); return m;
}
export function bottle(scene, pos, color = '#3a8ae0') {
  const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .2, 10), M({ color, roughness: .3, metalness: .1, transparent: true, opacity: .9 }));
  body.position.y = .1; const cap = new THREE.Mesh(new THREE.CylinderGeometry(.02, .025, .04, 8), M({ color: '#f2f2ee' })); cap.position.y = .22; g.add(body, cap); g.position.copy(pos); scene.add(g); return g;
}
export function towel(scene, pos, ry = 0, color = '#f2f2ee') {
  const m = new THREE.Mesh(new THREE.BoxGeometry(.5, .03, .32), M({ color, roughness: 1 })); m.position.copy(pos); m.rotation.y = ry; scene.add(m);
  const fold = new THREE.Mesh(new THREE.BoxGeometry(.5, .2, .025), M({ color, roughness: 1 })); fold.position.copy(pos).add(new THREE.Vector3(Math.sin(ry) * .16, -.1, Math.cos(ry) * .16)); fold.rotation.y = ry; scene.add(fold); return m;
}
export function wallClock(scene, pos, ry) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#f4f2ea'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.lineWidth = 10; g.strokeStyle = '#1a1a20'; g.stroke();
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.fillStyle = '#1a1a20'; g.fillRect(128 + Math.sin(a) * 100 - 4, 128 - Math.cos(a) * 100 - 10, 8, 20); }
  g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 50, 128 - 40); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 - 20, 128 - 88); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.CircleGeometry(.4, 32), M({ map: t, roughness: .5 })); m.position.copy(pos); m.rotation.y = ry; scene.add(m); return m;
}
export function exitSign(scene, pos, ry) { return sign(scene, 'EXIT', pos, ry, .7, .28, { bg: '#0a3a1a', fg: '#7aff9a', glow: .9, size: .7 }); }
export function door(scene, pos, ry) {
  const g = new THREE.Group(); const frame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.4, .1), M({ color: '#2a2c32', roughness: .5, metalness: .4 })); frame.position.y = 1.2;
  [-1, 1].forEach(s => { const d = new THREE.Mesh(new THREE.BoxGeometry(.85, 2.25, .06), M({ color: '#5a6a7a', roughness: .4, metalness: .5 })); d.position.set(s * .44, 1.15, .05); g.add(d);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(.6, .05, .05), M({ color: '#c8c8cc', metalness: .8, roughness: .3 })); bar.position.set(s * .44, 1.05, .1); g.add(bar);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(.3, .5), M({ color: '#9ab8d8', emissive: '#3a5a7a', emissiveIntensity: .4, roughness: .1 })); win.position.set(s * .44, 1.7, .085); g.add(win); });
  g.add(frame); g.position.copy(pos); g.rotation.y = ry; scene.add(g); return g;
}
export function plant(scene, pos) {
  const g = new THREE.Group(); const pot = new THREE.Mesh(new THREE.CylinderGeometry(.28, .2, .45, 12), M({ color: '#3a2a22', roughness: .9 })); pot.position.y = .22; g.add(pot);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; const l = new THREE.Mesh(new THREE.ConeGeometry(.09, .9 + (i % 3) * .2, 5), M({ color: i % 2 ? '#2a6a2a' : '#3a7a32', roughness: .8 })); l.position.set(Math.cos(a) * .1, .85, Math.sin(a) * .1); l.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); g.add(l); }
  g.position.copy(pos); scene.add(g); return g;
}
// a cloth flag on a pole that waves (call .update(t))
export function flag(scene, pos, color = '#c9a24a', h = 1.5, w = .5, cloth = .35) {
  const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, h, 6), M({ color: '#f2f2ee', roughness: .4 })); pole.position.y = h / 2; g.add(pole);
  const geo = new THREE.PlaneGeometry(w, cloth, 8, 2); geo.translate(w / 2, 0, 0); const cl = new THREE.Mesh(geo, M({ color, side: THREE.DoubleSide, roughness: .8 })); cl.position.y = h - cloth / 2; g.add(cl);
  g.position.copy(pos); scene.add(g); const p0 = geo.attributes.position.array.slice();
  g.update = t => { const a = geo.attributes.position.array; for (let i = 0; i < a.length; i += 3) { const x = p0[i]; a[i + 2] = Math.sin(t * 6 + x * 9) * .06 * (x / w); } geo.attributes.position.needsUpdate = true; };
  return g;
}
export function bench(scene, pos, ry, len = 2.4, color = '#1a2a6a') {
  const g = new THREE.Group(); const seat = new THREE.Mesh(new THREE.BoxGeometry(len, .08, .45), M({ color, roughness: .5 })); seat.position.y = .45; g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(len, .5, .06), M({ color, roughness: .5 })); back.position.set(0, .75, -.2); g.add(back);
  const legM = M({ color: '#2a2c32', metalness: .6, roughness: .4 }); [-len / 2 + .15, len / 2 - .15].forEach(x => { const l = new THREE.Mesh(new THREE.BoxGeometry(.06, .45, .4), legM); l.position.set(x, .22, 0); g.add(l); });
  g.position.copy(pos); g.rotation.y = ry; scene.add(g); return g;
}
// a big electronic scoreboard; returns { canvas, tex } so the sport can draw its score on it
export function bigBoard(scene, pos, ry, w = 6, h = 2.6, legs = true) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group(); const box = new THREE.Mesh(new THREE.BoxGeometry(w + .3, h + .3, .4), M({ color: '#16171c', metalness: .4, roughness: .5 })); g.add(box);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); face.position.z = .21; g.add(face);
  const leg = M({ color: '#2a2c32', metalness: .5, roughness: .5 }); if (legs) [-w / 3, w / 3].forEach(x => { const l = new THREE.Mesh(new THREE.BoxGeometry(.3, pos.y, .3), leg); l.position.set(x, -pos.y / 2, 0); g.add(l); });
  g.position.copy(pos); g.rotation.y = ry; scene.add(g); return { canvas: c, tex };
}
export function drawBoard(b, title, a, bName, sa, sb, sub) {
  const g = b.canvas.getContext('2d'), W = b.canvas.width, H = b.canvas.height;
  g.fillStyle = '#05060a'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#c9a24a'; g.font = '700 38px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(title, W / 2, 52);
  g.font = '800 54px system-ui, sans-serif'; g.fillStyle = '#ff5a4a'; g.textAlign = 'left'; g.fillText(a, 40, H * .5);
  g.fillStyle = '#5a9aff'; g.textAlign = 'right'; g.fillText(bName, W - 40, H * .5);
  g.fillStyle = '#ffd24a'; g.font = '900 120px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(`${sa}  –  ${sb}`, W / 2, H * .78);
  if (sub) { g.fillStyle = '#f2ebe0'; g.font = '600 30px system-ui, sans-serif'; g.fillText(sub, W / 2, H * .95); }
  b.tex.needsUpdate = true;
}
