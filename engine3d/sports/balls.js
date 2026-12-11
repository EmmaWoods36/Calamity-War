// Calamity Sports balls, built in code (no model files): each one is a sphere with a texture painted pixel by pixel from
// the real ball's geometry, plus a bump map so it catches the light.
//   soccer     classic 32-panel ball: 12 black pentagons + 20 white hexagons with stitched seams (truncated icosahedron)
//   basketball pebbled orange leather, 8 panels: two great-circle seams + two curved side seams
//   tennis     optic-yellow felt with the white figure-eight seam
//   kickball   red rubber playground ball with a moulded seam ring and pebbling (Ch. 44 Kickball Field)
// makeBallMesh(kind, radius) -> THREE.Mesh. Textures are made once per kind and shared.
import * as THREE from 'three';

const cache = {};
const W = 1024, H = 512;

// pixel (u,v) on an equirectangular map -> unit direction (y up)
function dir(u, v) {
  const lon = (u / W) * Math.PI * 2 - Math.PI, lat = Math.PI / 2 - (v / H) * Math.PI;
  return [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
// cheap value noise for pebbling / felt
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function paint(fn) {   // fn(d, u, v) -> [r, g, b, bump]
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const b = document.createElement('canvas'); b.width = W; b.height = H;
  const g = c.getContext('2d'), gb = b.getContext('2d'), img = g.createImageData(W, H), bim = gb.createImageData(W, H);
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
    const [r, gg, bb, bump] = fn(dir(u + .5, v + .5), u, v), i = (v * W + u) * 4;
    img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = bb; img.data[i + 3] = 255;
    const k = Math.max(0, Math.min(255, bump * 255)); bim.data[i] = bim.data[i + 1] = bim.data[i + 2] = k; bim.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); gb.putImageData(bim, 0, 0);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const bumpMap = new THREE.CanvasTexture(b);
  return { map, bumpMap };
}

// ---------------------------------------------------------------- soccer (truncated icosahedron)
function soccer() {
  const p = (1 + Math.sqrt(5)) / 2;
  const ico = [[-1, p, 0], [1, p, 0], [-1, -p, 0], [1, -p, 0], [0, -1, p], [0, 1, p], [0, -1, -p], [0, 1, -p], [p, 0, -1], [p, 0, 1], [-p, 0, -1], [-p, 0, 1]].map(norm);
  // each pentagon's corners point at its 5 neighbours; the first neighbour fixes the polygon's rotation
  const nb = ico.map((a, i) => ico.filter((b, j) => j !== i && dot(a, b) > .4));
  const faces = [];   // the 20 hexagon centres = icosahedron face centroids
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++)
    if (dot(ico[i], ico[j]) > .4 && dot(ico[j], ico[k]) > .4 && dot(ico[i], ico[k]) > .4) faces.push(norm([ico[i][0] + ico[j][0] + ico[k][0], ico[i][1] + ico[j][1] + ico[k][1], ico[i][2] + ico[j][2] + ico[k][2]]));
  const R = .368, PI5 = Math.PI / 5;
  // polygon "distance": how far inside a regular n-gon of circumradius r the point is (>0 inside), in radians
  function inPent(d, i) {
    const c = ico[i], cd = dot(d, c); if (cd < .8) return -1;
    const t = norm([d[0] - c[0] * cd, d[1] - c[1] * cd, d[2] - c[2] * cd]), ang = Math.acos(Math.min(1, cd));
    const e1 = norm((() => { const n = nb[i][0], k = dot(n, c); return [n[0] - c[0] * k, n[1] - c[1] * k, n[2] - c[2] * k]; })());
    const e2 = [c[1] * e1[2] - c[2] * e1[1], c[2] * e1[0] - c[0] * e1[2], c[0] * e1[1] - c[1] * e1[0]];
    let th = Math.atan2(dot(t, e2), dot(t, e1)); th = ((th % (2 * PI5)) + 2 * PI5) % (2 * PI5);
    const edge = R * Math.cos(PI5) / Math.cos(th - PI5);
    return edge - ang;
  }
  return paint(d => {
    // pentagons
    let best = -9; for (let i = 0; i < 12; i++) { const s = inPent(d, i); if (s > best) best = s; }
    // hexagon seams: boundary between the two nearest panel centres
    const all = ico.concat(faces).map(c => Math.acos(Math.min(1, dot(d, c))));
    // pentagon centres are "closer" by the size difference so the Voronoi edge lands on the real panel edge
    for (let i = 0; i < 12; i++) all[i] -= .028;
    let a = 9, b = 9; for (const x of all) { if (x < a) { b = a; a = x; } else if (x < b) b = x; }
    const seam = Math.max(0, 1 - (b - a) / .012);
    const black = best > 0, edgeSoft = Math.min(1, Math.abs(best) / .01);
    const grain = noise(d[0] * 90 + 3, d[1] * 90 + d[2] * 41) * 10;
    let col = black ? [24 + grain, 24 + grain, 28 + grain] : [236 + grain * .5, 236 + grain * .5, 232 + grain * .5];
    const s = Math.max(seam, best > -.01 && best < .01 ? 1 - edgeSoft : 0);
    col = col.map(x => x * (1 - .55 * s));
    return [...col, .6 - .5 * s + grain / 100];
  });
}

// ---------------------------------------------------------------- basketball
function basketball() {
  return paint(d => {
    const [x, y, z] = d;
    // seams: equator (y=0), one meridian (x=0), and two curved side seams (small circles |z| = .6)
    const s = Math.min(Math.abs(y), Math.abs(x), Math.abs(Math.abs(z) - .62) * 1.4);
    const seam = Math.max(0, 1 - s / .03);
    const peb = noise(x * 160 + 7, y * 160 + z * 53) * .6 + noise(x * 330, z * 330 + y * 17) * .4;
    const shade = .92 + peb * .12;
    let col = [208 * shade, 96 * shade, 38 * shade];
    col = col.map((c, i) => c * (1 - seam) + [28, 16, 10][i] * seam);
    return [...col, .5 + (peb - .5) * .5 - seam * .45];
  });
}

// ---------------------------------------------------------------- tennis
function tennis() {
  // the figure-eight seam: a closed curve on the sphere (a = .75, b = .25)
  const pts = []; for (let i = 0; i < 240; i++) { const t = i / 240 * Math.PI * 2, a = .78, b = .22;
    pts.push(norm([a * Math.cos(t) + b * Math.cos(3 * t), a * Math.sin(t) - b * Math.sin(3 * t), 2 * Math.sqrt(a * b) * Math.sin(2 * t)])); }
  return paint(d => {
    let m = 9; for (const p of pts) { const k = (d[0] - p[0]) ** 2 + (d[1] - p[1]) ** 2 + (d[2] - p[2]) ** 2; if (k < m) m = k; }
    const dist = Math.sqrt(m), seam = Math.max(0, 1 - Math.max(0, dist - .018) / .012);
    const fuzz = noise(d[0] * 260, d[1] * 260 + d[2] * 31) * .5 + noise(d[0] * 600 + 5, d[2] * 600) * .5;
    const felt = [212 + fuzz * 26, 232 + fuzz * 18, 52 + fuzz * 30];
    const col = felt.map((c, i) => c * (1 - seam) + [246, 248, 240][i] * seam);
    return [...col, .45 + fuzz * .35 - seam * .25];
  });
}

// ---------------------------------------------------------------- kickball
function kickball() {
  return paint(d => {
    const [x, y, z] = d;
    const ring = Math.max(0, 1 - Math.abs(y) / .02);
    const peb = noise(x * 120, y * 120 + z * 40) * .5 + noise(x * 300 + 9, z * 300) * .5;
    const tri = (Math.floor(Math.atan2(z, x) / (Math.PI / 6) + 12) % 2) ? 1 : .95;   // faint moulded panels
    const shade = (.9 + peb * .14) * tri;
    let col = [196 * shade, 34 * shade, 38 * shade];
    col = col.map(c => c * (1 - .35 * ring));
    return [...col, .55 + (peb - .5) * .7 - ring * .4];
  });
}

const MAKERS = { soccer, basketball, tennis, kickball };
const LOOK = {   // material feel per ball
  soccer: { roughness: .42, bumpScale: 1.2 },
  basketball: { roughness: .62, bumpScale: 2.2 },
  tennis: { roughness: .95, bumpScale: 1.6 },
  kickball: { roughness: .5, bumpScale: 1.6 }
};

export function ballMaterial(kind) {
  if (!cache[kind]) { const t = MAKERS[kind](); cache[kind] = new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bumpMap, ...LOOK[kind] }); }
  return cache[kind];
}
export function makeBallMesh(kind, radius, seg = 32) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, seg, Math.round(seg * .75)), ballMaterial(kind));
  m.castShadow = true; return m;
}
// real sizes (metres) for when a sport needs them
export const BALL_RADIUS = { soccer: .11, basketball: .12, tennis: .0335, kickball: .127 };
