// =====================================================================================================
// Stage detail layer (v0.84): the things that make an arena feel lived-in around the fighters.
//   - ground scatter inside the ring (leaves, twigs, pebbles / rubble, cracks): flat, never blocks a fighter
//   - light shafts from above (moonlight through the canopy / cold light from high windows), slowly breathing
//   - low drifting ground mist
//   - floating motes (fireflies in the night forest, dust in stone halls)
//   - a camera-side foreground frame (out-of-focus foliage / dark columns in the screen corners) for depth
// All of it is visual only: no collision, no change to the arena or the combat.
// =====================================================================================================
import * as THREE from 'three';

const ARENA_R = 9;
const PROFILES = {
  forest:   { scatter: 'leaves', shafts: '#b8c8ff', mist: '#4a5068', mistA: .13, motes: 'fireflies', frame: 'foliage' },
  forestRuins: { scatter: 'leaves', shafts: '#b8c8ff', mist: '#5a6a8a', motes: 'fireflies', frame: 'foliage' },
  redForest: { scatter: 'ash', shafts: '#ff6a4a', mist: '#5a1a14', motes: 'embers', frame: 'foliage' },
  ridge:    { scatter: 'pebbles', shafts: '#9fb4ff', mist: '#2e3a5e', mistA: .16, motes: 'fireflies', frame: null },
  hall:     { scatter: 'rubble', shafts: '#9fb8ff', mist: '#3a3a5a', motes: 'dust', frame: 'columns' },
  corridor: { scatter: 'rubble', shafts: '#9fb8ff', mist: '#3a3a5a', motes: 'dust', frame: 'columns', rain: true },
  courtyard: { scatter: 'rubble', shafts: '#c8d0ff', mist: '#4a4a62', motes: 'dust', frame: 'columns', rain: true },
  arena:    { scatter: null, shafts: '#e0c8ff', mist: '#2a1a4a', mistA: .07, motes: 'dust', frame: null },   // Badge Trials tournament
  village:  { scatter: 'leaves', shafts: null, mist: '#4a3a3a', motes: 'fireflies', frame: 'foliage' },
};

function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rnd(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---- textures (drawn once, cached)
const cache = {};
function leafAtlas() {
  if (cache.leaf) return cache.leaf;
  const c = canvas(256, 256), g = c.getContext('2d');
  const cols = ['#6b4a22', '#8a5a24', '#4e5a24', '#3e4a1e', '#7a3a1a', '#5a4020', '#9a6a2a', '#3a3a1a'];
  for (let i = 0; i < 16; i++) {
    const x = (i % 4) * 64 + 32, y = Math.floor(i / 4) * 64 + 32;
    g.save(); g.translate(x, y); g.rotate(i * .7);
    if (i >= 12) { // twigs
      g.strokeStyle = '#3a2a1a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-26, 4); g.lineTo(24, -4); g.moveTo(4, 0); g.lineTo(14, 12); g.stroke();
    } else {
      g.fillStyle = cols[i % cols.length];
      g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(18, -6, 0, 24); g.quadraticCurveTo(-18, -6, 0, -24); g.fill();
      g.strokeStyle = 'rgba(30,20,10,.55)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -22); g.lineTo(0, 22); g.stroke();
    }
    g.restore();
  }
  return (cache.leaf = new THREE.CanvasTexture(c));
}
function rubbleAtlas() {
  if (cache.rubble) return cache.rubble;
  const c = canvas(256, 256), g = c.getContext('2d');
  for (let i = 0; i < 16; i++) {
    const x = (i % 4) * 64 + 32, y = Math.floor(i / 4) * 64 + 32;
    g.save(); g.translate(x, y); g.rotate(i * 1.3);
    if (i >= 12) { // cracks
      g.strokeStyle = 'rgba(10,8,14,.85)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-28, -10);
      for (let k = 0; k < 6; k++) g.lineTo(-28 + k * 11, -10 + Math.sin(k * 2.1 + i) * 9); g.stroke();
      g.lineWidth = 1; g.beginPath(); g.moveTo(-4, -4); g.lineTo(6, 14); g.stroke();
    } else {
      const v = 70 + (i * 13) % 50; g.fillStyle = `rgb(${v},${v},${v + 10})`;
      g.beginPath(); const n = 6 + (i % 3); for (let k = 0; k < n; k++) { const a = k / n * 6.28, r = 10 + ((i * 7 + k * 5) % 9); g.lineTo(Math.cos(a) * r, Math.sin(a) * r * .8); } g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(-3, -3, 4, 0, 6.28); g.fill();
    }
    g.restore();
  }
  return (cache.rubble = new THREE.CanvasTexture(c));
}
function softTex(key, draw, w = 256, h = 256) {
  if (cache[key]) return cache[key];
  const c = canvas(w, h); draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (cache[key] = t);
}
const shaftTex = () => softTex('shaft', (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, 0);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(.25, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,.2)');
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = v; g.fillRect(0, 0, w, h);
}, 64, 256);
const mistTex = () => softTex('mist', (g, w, h) => {
  const r = rnd(7);
  for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, s = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
});
const foliageTex = () => softTex('foliage', (g, w, h) => {
  // dark, slightly blurred leaf clusters filling the lower-left corner; mirrored for the right corner
  g.filter = 'blur(3px)';
  const r = rnd(11);
  for (let i = 0; i < 70; i++) {
    const x = r() * w * .7, y = h - r() * h * .75 * (1 - x / w * .6);
    g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = `rgba(${8 + r() * 14},${14 + r() * 18},${10 + r() * 10},${.85 + r() * .15})`;
    g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(22, -6, 0, 30); g.quadraticCurveTo(-22, -6, 0, -30); g.fill(); g.restore();
  }
  g.fillStyle = 'rgba(6,10,8,.95)'; g.beginPath(); g.moveTo(0, h); g.quadraticCurveTo(w * .15, h * .55, w * .05, 0); g.lineTo(0, 0); g.fill();
}, 512, 512);
const columnTex = () => softTex('column', (g, w, h) => {
  // a soft dark column edge right at the screen side, with a faint cold rim: depth, not a black bar
  const gr = g.createLinearGradient(0, 0, w * .24, 0); gr.addColorStop(0, 'rgba(5,4,10,.82)'); gr.addColorStop(.7, 'rgba(12,10,20,.5)'); gr.addColorStop(1, 'rgba(12,10,20,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w * .24, h);
  g.strokeStyle = 'rgba(150,165,230,.10)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w * .15, 0); g.lineTo(w * .15, h); g.stroke();
}, 512, 512);

export function buildDetail(scene, stageState, opts = {}) {
  const kind = stageState?.biome?.props;
  const P = PROFILES[kind];
  const group = new THREE.Group(); group.name = 'stageDetail'; scene.add(group);
  const det = { group, update() {}, attachCamera() {}, dispose() { scene.remove(group); if (det.frame) det.frame.parent?.remove(det.frame); } };
  if (!P || opts.off) return det;
  const r = rnd(hashStr(stageState.id || kind));
  const anim = [];

  // ---- ground scatter (instanced flat quads, just above the floor)
  const atlas = P.scatter === 'rubble' || P.scatter === 'pebbles' ? rubbleAtlas() : leafAtlas();
  if (P.scatter) {
    const n = P.scatter === 'leaves' ? 520 : P.scatter === 'ash' ? 300 : 260;
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    const uv = geo.attributes.uv; // per-instance atlas cell via a custom attribute
    const cell = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
    const mat = new THREE.MeshStandardMaterial({ map: atlas, transparent: true, alphaTest: .4, roughness: .95, depthWrite: false,
      color: P.scatter === 'ash' ? '#3a3030' : '#ffffff', polygonOffset: true, polygonOffsetFactor: -2 });
    mat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = (vMapUv + cell) * .25;\n#endif');
    };
    const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.receiveShadow = true;
    geo.setAttribute('cell', cell);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28, rad = Math.sqrt(r()) * (ARENA_R + 6);
      const big = P.scatter === 'rubble' ? (r() < .18 ? 1.6 : .45 + r() * .5) : .28 + r() * .32;
      p.set(Math.cos(a) * rad, .012 + i * .00002, Math.sin(a) * rad); e.set(0, r() * 6.28, 0); q.setFromEuler(e); s.set(big, 1, big);
      m4.compose(p, q, s); mesh.setMatrixAt(i, m4);
      let c = Math.floor(r() * 16); if (P.scatter === 'rubble' && big > 1) c = 12 + (c % 4); else if (P.scatter === 'rubble') c = c % 12;
      cell.setXY(i, c % 4, 3 - Math.floor(c / 4));
    }
    group.add(mesh);
  }

  // ---- light shafts (additive tall planes, camera-facing around Y)
  if (P.shafts) {
    const mat = new THREE.MeshBasicMaterial({ map: shaftTex(), color: P.shafts, transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const a = r() * 6.28, rad = 3 + r() * (ARENA_R + 6), w = 1.6 + r() * 2.4, h = 16;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat.clone());
      m.position.set(Math.cos(a) * rad, h / 2 - .5, Math.sin(a) * rad); m.rotation.z = (r() - .5) * .35;
      m.userData.ph = r() * 6; m.userData.base = .05 + r() * .08;
      group.add(m); anim.push(m);
    }
  }

  // ---- low mist (two slow layers)
  if (P.mist) {
    for (let i = 0; i < 2; i++) {
      const t = mistTex().clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3);
      const m = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 14, 40), new THREE.MeshBasicMaterial({ map: t, color: P.mist, transparent: true, opacity: P.mistA ?? .35, depthWrite: false, fog: false }));
      m.rotation.x = -Math.PI / 2; m.position.y = .18 + i * .32; m.userData.mist = i ? -1 : 1;
      group.add(m); anim.push(m);
    }
  }

  // ---- floating motes (points that drift on their own)
  if (P.motes) {
    const N = P.motes === 'fireflies' ? 60 : 140;
    const pos = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { const a = r() * 6.28, rad = 2 + r() * (ARENA_R + 8); pos.set([Math.cos(a) * rad, .3 + r() * (P.motes === 'fireflies' ? 2.6 : 6), Math.sin(a) * rad], i * 3); seed[i] = r() * 100; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const col = P.motes === 'fireflies' ? '#d8ff7a' : P.motes === 'embers' ? '#ff7a3a' : '#c8cce8';
    const sprite = softTex('mote', (gg, w, h) => { const gr = gg.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gg.fillStyle = gr; gg.fillRect(0, 0, w, h); }, 32, 32);
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: sprite, color: col, size: P.motes === 'fireflies' ? .16 : .06, transparent: true, opacity: P.motes === 'dust' ? .45 : .9, blending: THREE.AdditiveBlending, depthWrite: false }));
    pts.userData.base = pos.slice(); pts.userData.seed = seed; pts.userData.kind = P.motes;
    group.add(pts); anim.push(pts);
  }

  // ---- rain (v1.27.15, Amber: "make the rain look more realistic"). All animated on the GPU (no per-frame CPU work):
  //   streaks   ~4-5k drops as thin camera-facing quads, slanted by the wind, motion-blurred (bright head, fading tail),
  //             varied size / speed / brightness; near drops read bigger and softer, far ones thin, so the rain has depth
  //   splashes  each drop's landing spot on the arena floor: a tiny bright pop plus an expanding ripple ring
  //   sheets    distant curtains of rain on a cylinder around the arena, scrolling at two speeds for parallax
  //   the existing mist and wet-floor reflections do the rest
  if (P.rain) {
    const lite = (opts.tier ?? 1) >= 2, N = lite ? 2600 : 4800, H = 13, TOP = 12.5, WIND = new THREE.Vector3(.16, -1, .05).normalize();
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const st = new Float32Array(N * 3), pr = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const a = r() * 6.28, rad = Math.sqrt(r()) * (ARENA_R + 9);
      st.set([Math.cos(a) * rad - WIND.x * 6, r() * 40, Math.sin(a) * rad - WIND.z * 6], i * 3);
      const big = r() < .08;                       // a few heavy drops
      pr.set([9 + r() * 4 + (big ? 2 : 0), .75 + r() * .55 + (big ? .3 : 0), (big ? .024 : .013) + r() * .007, .3 + r() * .3 + (big ? .15 : 0)], i * 4);
    }
    geo.setAttribute('aStart', new THREE.InstancedBufferAttribute(st, 3));
    geo.setAttribute('aP', new THREE.InstancedBufferAttribute(pr, 4));
    geo.instanceCount = N;
    const U = { uTime: { value: 0 }, uTop: { value: TOP }, uLen: { value: H / -WIND.y }, uDir: { value: WIND }, uCol: { value: new THREE.Color('#c9d6e6') }, uFloor: { value: 0 } };
    const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
      vertexShader: `uniform float uTime, uTop, uLen, uFloor; uniform vec3 uDir; attribute vec3 aStart; attribute vec4 aP; varying vec2 vUv; varying float vA;
        void main() {
          float s = mod(aStart.y + uTime * aP.x, uLen);
          vec3 head = vec3(aStart.x, uTop, aStart.z) + uDir * s;
          float L = aP.y * clamp((head.y - uFloor) / .4, 0., 1.);          // the streak shortens as it reaches the floor (no clipping through)
          vec3 p = head - uDir * L * position.y;
          vec3 toCam = normalize(cameraPosition - head), side = normalize(cross(uDir, toCam));
          float dist = length(cameraPosition - head);
          float w = max(aP.z * (1. + clamp(4. - dist, 0., 4.) * .6), dist * .0021);   // at least ~1.5 px wide at any distance; drops near the lens read wider
          p += side * position.x * w;
          vUv = vec2(position.x + .5, position.y);
          vA = aP.w * (1. - smoothstep(16., 70., dist)) * smoothstep(.0, 1.2, dist) * clamp(aP.z / w * 1.6, .35, 1.);   // thin far drops spread their light, so dimmer
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `uniform vec3 uCol; varying vec2 vUv; varying float vA;
        void main() {
          float across = 1. - abs(vUv.x * 2. - 1.); across = across * across;
          float along = pow(1. - vUv.y, 1.6) * smoothstep(0., .08, vUv.y + .02);   // bright head (y=0) fading up the tail
          float a = vA * across * along; if (a < .004) discard;
          gl_FragColor = vec4(uCol * (1.25 + .6 * along), min(1., a * 1.3));
        }` });
    const streaks = new THREE.Mesh(geo, mat); streaks.frustumCulled = false; streaks.renderOrder = 4; streaks.userData.rainU = U; group.add(streaks); anim.push(streaks);

    // splashes + ripples on the arena floor (each one lives a short cycle at a fresh hashed spot)
    const NS = lite ? 260 : 520, sg = new THREE.InstancedBufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); sg.setIndex([0, 2, 1, 0, 3, 2]);
    const sp = new Float32Array(NS * 3); for (let i = 0; i < NS; i++) sp.set([r() * 100, .45 + r() * .5, r()], i * 3);
    sg.setAttribute('aS', new THREE.InstancedBufferAttribute(sp, 3)); sg.instanceCount = NS;
    const SU = { uTime: U.uTime, uR: { value: ARENA_R + 4 }, uFloor: { value: .012 } };
    const smat = new THREE.ShaderMaterial({ uniforms: SU, transparent: true, depthWrite: false,
      vertexShader: `uniform float uTime, uR, uFloor; attribute vec3 aS; varying vec2 vQ; varying float vK;
        float h(float n) { return fract(sin(n) * 43758.5453); }
        void main() {
          float t = uTime / aS.y + aS.z, cyc = floor(t); vK = fract(t);
          float a = h(aS.x + cyc * 7.13) * 6.2832, rad = sqrt(h(aS.x * 1.7 + cyc * 3.1)) * uR;
          vec3 c = vec3(cos(a) * rad, uFloor, sin(a) * rad);
          float sz = .015 + vK * (.1 + .06 * h(aS.x));                   // real ripples: a hand's width at most
          vQ = position.xz;
          gl_Position = projectionMatrix * viewMatrix * vec4(c + vec3(position.x * sz, 0., position.z * sz), 1.);
        }`,
      fragmentShader: `varying vec2 vQ; varying float vK;
        void main() {
          float d = length(vQ);
          float ring = (1. - smoothstep(0., .12, abs(d - .82))) * (1. - vK) * .4;           // expanding ripple
          float pop = (1. - smoothstep(0., .45, d)) * (1. - smoothstep(0., .2, vK)) * .8;           // the impact itself
          float a = ring + pop; if (a < .01) discard;
          gl_FragColor = vec4(vec3(.85, .9, 1.), a * .45);
        }` });
    const splashes = new THREE.Mesh(sg, smat); splashes.frustumCulled = false; splashes.renderOrder = 3; group.add(splashes);

    // distant rain curtains: two open cylinders of streak texture, scrolling at different speeds (parallax)
    const sheetTex = softTex('rainSheet', (gg, w, h) => { gg.clearRect(0, 0, w, h); for (let i = 0; i < 520; i++) { const x = Math.random() * w, y = Math.random() * h, L = 14 + Math.random() * 34, a = .05 + Math.random() * .16;
      const gr = gg.createLinearGradient(x, y, x - L * .16, y - L); gr.addColorStop(0, `rgba(225,235,255,${a})`); gr.addColorStop(1, 'rgba(225,235,255,0)'); gg.strokeStyle = gr; gg.lineWidth = 1; gg.beginPath(); gg.moveTo(x, y); gg.lineTo(x - L * .16, y - L); gg.stroke(); } }, 256, 512);
    [[ARENA_R + 14, 4.5, .55], [ARENA_R + 26, 2.6, .4]].forEach(([R, spd, op]) => {
      const t = sheetTex.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(Math.round(R * 1.1), 2); t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 22, 48, 1, true), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: op, depthWrite: false, side: THREE.BackSide, fog: true }));
      m.position.y = 9; m.userData.sheet = spd; group.add(m); anim.push(m);
    });
  }
  det.update = (dt, time) => {
    for (const o of anim) {
      if (o.userData.rainU) { o.userData.rainU.uTime.value = time; continue; }
      if (o.userData.sheet) { o.material.map.offset.y += dt * o.userData.sheet * .12; o.material.map.offset.x -= dt * .02; continue; }
      if (o.isPoints) {
        const p = o.geometry.attributes.position, b = o.userData.base, sd = o.userData.seed, fl = o.userData.kind === 'fireflies';
        for (let i = 0; i < sd.length; i++) {
          const t = time * (fl ? .5 : .2) + sd[i];
          p.array[i * 3] = b[i * 3] + Math.sin(t * 1.3) * (fl ? .8 : .4);
          p.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(t * .9 + 1) * (fl ? .35 : .5) + (o.userData.kind === 'embers' ? (t * .6 % 5) : 0);
          p.array[i * 3 + 2] = b[i * 3 + 2] + Math.cos(t * 1.1) * (fl ? .8 : .4);
        }
        p.needsUpdate = true;
        if (fl) o.material.opacity = .65 + Math.sin(time * 3) * .25;
      } else if (o.userData.mist) { o.material.map.offset.x += dt * .006 * o.userData.mist; o.material.map.offset.y += dt * .003; }
      else { o.material.opacity = o.userData.base * (.75 + Math.sin(time * .4 + o.userData.ph) * .25); if (det.cam) o.rotation.y = Math.atan2(det.cam.position.x - o.position.x, det.cam.position.z - o.position.z); }
    }
    if (det.frame) { det.frame.visible = det.cam.aspect > 1.45 && !matchMedia('(pointer: coarse)').matches; const s = Math.sin(time * .8) * .012; det.frame.children.forEach((c, i) => { c.position.x = c.userData.x + s * (i ? -1 : 1); }); }
  };

  // ---- foreground frame: two soft silhouettes glued to the screen corners
  det.attachCamera = cam => {
    det.cam = cam;
    if (!P.frame || det.frame) return;
    const tex = P.frame === 'foliage' ? foliageTex() : columnTex();
    const d = .6, fr = new THREE.Group(); fr.name = 'fgFrame';
    const mk = (mirror) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
      m.renderOrder = 999; if (mirror) m.scale.x = -1; return m;
    };
    const L = mk(false), R = mk(true); fr.add(L, R);
    const fit = () => {
      const h = 2 * d * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), w = h * cam.aspect;
      const sz = h * (P.frame === 'foliage' ? .42 : .9);
      L.scale.set(sz, sz, 1); R.scale.set(-sz, sz, 1);
      L.userData.x = -w / 2 + sz * .42; R.userData.x = w / 2 - sz * .42;
      const y = P.frame === 'foliage' ? -h / 2 + sz * .42 : 0;
      L.position.set(L.userData.x, y, -d); R.position.set(R.userData.x, y, -d);
    };
    fit(); det.fit = fit; cam.add(fr); det.frame = fr;
    if (!cam.parent) scene.add(cam);
  };
  return det;
}
function hashStr(s) { s = String(s || ''); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
