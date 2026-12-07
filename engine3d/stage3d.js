// Calamity War — 3D arena built from a stage's 2D background art.
// The painted background wraps a panoramic cylinder; colours for fog, floor and lights are sampled from it.
import * as THREE from 'three';

export const ARENA_R = 9;

function sampleColors(img) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 36;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, 64, 36);
  const d = g.getImageData(0, 0, 64, 36).data;
  const band = (y0, y1) => { let r = 0, gg = 0, b = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < 64; x++) { const i = (y * 64 + x) * 4; r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; } return new THREE.Color(r / n / 255, gg / n / 255, b / n / 255); };
  // brightest saturated pixel = accent
  let best = null, bs = -1;
  for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2]; const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); const s = (mx - mn) * mx; if (s > bs) { bs = s; best = [r, gg, b]; } }
  return { sky: band(0, 10), mid: band(12, 22), ground: band(27, 36), accent: new THREE.Color(best[0] / 255, best[1] / 255, best[2] / 255) };
}

function groundTexture(base) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#' + base.getHexString(); g.fillRect(0, 0, 512, 512);
  // stones / cracks / noise
  for (let i = 0; i < 2600; i++) {
    const v = Math.random();
    g.fillStyle = v < .5 ? `rgba(0,0,0,${Math.random() * .16})` : `rgba(255,255,255,${Math.random() * .07})`;
    const s = 2 + Math.random() * 18; g.beginPath(); g.ellipse(Math.random() * 512, Math.random() * 512, s, s * (.4 + Math.random() * .6), Math.random() * 3, 0, 6.28); g.fill();
  }
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.5;
  for (let i = 0; i < 40; i++) { g.beginPath(); let x = Math.random() * 512, y = Math.random() * 512; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - .5) * 60; y += (Math.random() - .5) * 60; g.lineTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 10); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function buildStage(scene, bgUrl, onReady) {
  const group = new THREE.Group(); group.name = 'stage'; scene.add(group);
  const state = { group, colors: null, ambientColor: new THREE.Color('#ffaa66') };

  // Lights (tinted once the art loads)
  const hemi = new THREE.HemisphereLight('#a8b8ff', '#2a2018', 1.1); group.add(hemi);
  const key = new THREE.DirectionalLight('#fff0dc', 2.3); key.position.set(6, 12, 8); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
  group.add(key); group.add(key.target);
  const rimA = new THREE.DirectionalLight('#7aa8ff', 1.6); rimA.position.set(-8, 5, -6); group.add(rimA);
  const rimB = new THREE.DirectionalLight('#ff7a5a', 1.0); rimB.position.set(8, 4, -8); group.add(rimB);
  state.key = key; state.hemi = hemi;

  // Floor
  const floorMat = new THREE.MeshStandardMaterial({ color: '#4a4038', roughness: .85, metalness: .05 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(70, 64), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; group.add(floor);
  // Arena energy ring (boundary marker)
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb060').multiplyScalar(1.8), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(ARENA_R - .06, ARENA_R + .06, 128), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = .02; group.add(ring);
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(ARENA_R + .3, ARENA_R + .34, 128), ringMat); ring2.rotation.x = -Math.PI / 2; ring2.position.y = .02; group.add(ring2);
  state.ring = ringMat;
  // Soft dark falloff toward the backdrop so the floor blends into the painting
  const fc = document.createElement('canvas'); fc.width = fc.height = 256; const fg = fc.getContext('2d'); const gr = fg.createRadialGradient(128, 128, 30, 128, 128, 128); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.55, 'rgba(0,0,0,.05)'); gr.addColorStop(1, 'rgba(0,0,0,.75)'); fg.fillStyle = gr; fg.fillRect(0, 0, 256, 256);
  const shade = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(fc), transparent: true, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.y = .01; group.add(shade);
  // Engraved inner circle
  const sigil = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.28, 96), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .35, depthWrite: false })); sigil.rotation.x = -Math.PI / 2; sigil.position.y = .015; group.add(sigil);

  // Panoramic backdrop
  const skyMat = new THREE.MeshBasicMaterial({ color: '#888', side: THREE.BackSide, fog: false });
  const sky = new THREE.Mesh(new THREE.CylinderGeometry(62, 62, 74, 64, 1, true), skyMat); sky.position.y = 10; group.add(sky);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(61, 32, 12, 0, Math.PI * 2, 0, Math.PI * .32), new THREE.MeshBasicMaterial({ color: '#111', side: THREE.BackSide, fog: false })); dome.position.y = 20; group.add(dome);

  // Props for depth: rocks + broken pillars around the ring
  const rockMat = new THREE.MeshStandardMaterial({ color: '#3a342e', roughness: .95, flatShading: true });
  const pillarMat = new THREE.MeshStandardMaterial({ color: '#4a443c', roughness: .85 });
  const rng = mulberry(hash(bgUrl));
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2, r = ARENA_R + 3 + rng() * 22;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(.4 + rng() * 1.6, 0), rockMat);
    rock.position.set(Math.cos(a) * r, .1, Math.sin(a) * r); rock.rotation.set(rng() * 3, rng() * 3, rng() * 3); rock.scale.y = .5 + rng() * .6;
    rock.castShadow = true; rock.receiveShadow = true; group.add(rock);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rng() * .3, r = ARENA_R + 6 + rng() * 6;
    const h = 2 + rng() * 6;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.55, .65, h, 10), pillarMat);
    p.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); p.rotation.z = (rng() - .5) * .25; p.castShadow = true; p.receiveShadow = true; group.add(p);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.6, .35, 1.6), pillarMat); cap.position.set(p.position.x, h + .1, p.position.z); cap.rotation.y = rng() * 3; if (rng() > .4) group.add(cap);
  }

  scene.fog = new THREE.Fog('#1a1520', 18, 58);

  const loader = new THREE.TextureLoader();
  loader.load(bgUrl, tex => {
    tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.MirroredRepeatWrapping; tex.repeat.set(3, 1);
    skyMat.map = tex; skyMat.color.set('#ffffff'); skyMat.needsUpdate = true;
    const col = sampleColors(tex.image); state.colors = col;
    const groundCol = col.ground.clone().lerp(col.mid, .25).multiplyScalar(.55);
    floorMat.map = groundTexture(groundCol); floorMat.color.set('#ffffff'); floorMat.needsUpdate = true;
    rockMat.color.copy(groundCol).multiplyScalar(.9); pillarMat.color.copy(col.mid).lerp(new THREE.Color('#5a5048'), .5);
    scene.fog.color.copy(col.mid).lerp(col.ground, .4).multiplyScalar(.85);
    hemi.color.copy(col.sky).lerp(new THREE.Color('#ffffff'), .45); hemi.groundColor.copy(col.ground).multiplyScalar(.6);
    dome.material.color.copy(col.sky).multiplyScalar(.8);
    rimB.color.copy(col.accent).lerp(new THREE.Color('#ffffff'), .2);
    state.ring.color.copy(col.accent).lerp(new THREE.Color('#ffd08a'), .3).multiplyScalar(1.8);
    state.ambientColor = col.accent.clone();
    onReady && onReady(state);
  }, undefined, () => onReady && onReady(state));

  state.dispose = () => { scene.remove(group); group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); };
  return state;
}

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
