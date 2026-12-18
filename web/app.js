import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import D from './data.js';

{
// ───────────────────────── basics ─────────────────────────
const $ = id => document.getElementById(id);
const H = D.H, SLAB = D.slab, WH = H - SLAB;              // floor-to-floor 3,00 · slab 0,30 · clear height 2,70
const FZ = { pb: 0, pa: H, cu: 2 * H };
const CUT = 1.2;   // height of the cut in «Paredes bajas»
const fmt = v => (Math.round(v * 100) / 100).toFixed(2).replace('.', ',');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = $('view');
// message over the view; with ms it clears itself, unless another message has replaced it meanwhile
let hintT = null;
const hint = (t, ms) => { clearTimeout(hintT); $('hint').textContent = t || ''; if (ms && t) hintT = setTimeout(() => { $('hint').textContent = ''; }, ms); };
// móvil: pantalla estrecha (o apaisada y baja en táctil) y puntero táctil
const MOB = matchMedia('(max-width:700px), (max-height:500px) and (pointer:coarse)');
const TOUCH = matchMedia('(pointer:coarse)').matches;
const CLIC = TOUCH ? 'toca' : 'haz clic en';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false, logarithmicDepthBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.5 : 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Render on demand: the scene is drawn only when something changed (camera, furniture, floor, finishes...), not
// 60 times a second, and the sun's shadow map (fixed light, so it doesn't depend on the camera) is redrawn only when
// what casts shadows changes: furniture, visible floors or the wall cut.
renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
let redraw = 2;
const invalidate = (frames = 2) => { redraw = Math.max(redraw, frames); };
const invalidateShadows = () => { renderer.shadowMap.needsUpdate = true; invalidate(); };
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.localClippingEnabled = true;
view.prepend(renderer.domElement);
const labelR = new CSS2DRenderer({ element: $('labels') });

const scene = new THREE.Scene();
scene.background = new THREE.Color('#dfe8ee');
scene.fog = new THREE.Fog('#dfe8ee', 70, 160);
const persp = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
const ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
let camera = persp;
const controls = new OrbitControls(persp, renderer.domElement);
controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 2; controls.maxDistance = 90;
const oc = new OrbitControls(ortho, renderer.domElement);
oc.enableRotate = false; oc.screenSpacePanning = true; oc.enabled = false;
oc.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
oc.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };

scene.add(new THREE.HemisphereLight('#eaf2fb', '#8d7b62', 1.15));
const sun = new THREE.DirectionalLight('#fff4e2', 2.3);
sun.position.set(-14, 26, 8); sun.target.position.set(1, 0, 4);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 });
sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

// ───────────────────────── textures & materials ─────────────────────────
function canvasTex(size, draw, rw = 1, rh = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / rw, 1 / rh);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);
// oak planks: texture = 1,2 m × 1,2 m, planks 0,20 wide
const texWood = canvasTex(512, (g, s) => {
  const pw = s / 6;
  for (let i = 0; i < 6; i++) {
    let y = 0, off = rnd(0, s);
    for (let k = 0; k < 3; k++) {
      const l = rnd(s * 0.45, s * 0.8), L = Math.round(rnd(150, 186)), a = Math.round(rnd(112, 140)), b = Math.round(rnd(72, 96));
      g.fillStyle = `rgb(${L},${a},${b})`; g.fillRect(i * pw, (off + y) % s, pw, l); g.fillRect(i * pw, (off + y) % s - s, pw, l);
      y += l;
    }
    for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(90,60,30,${rnd(.04, .12)})`; g.lineWidth = rnd(.5, 1.5); const x = i * pw + rnd(2, pw - 2); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + rnd(-3, 3), s); g.stroke(); }
    g.fillStyle = 'rgba(70,45,25,.35)'; g.fillRect(i * pw, 0, 1.2, s);
  }
}, 1.2, 1.2);
function tileTex(base, grout, n, var_ = 6) {
  return canvasTex(512, (g, s) => {
    const t = s / n; g.fillStyle = grout; g.fillRect(0, 0, s, s);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const c = new THREE.Color(base); const d = rnd(-var_, var_) / 255; c.r += d; c.g += d; c.b += d;
      g.fillStyle = '#' + c.getHexString(); g.fillRect(i * t + 1.5, j * t + 1.5, t - 3, t - 3);
    }
  });
}
const TILE = { marfil: '#e8dfcc', ceniza: '#b9b6b0', marengo: '#5d6064', taupe: '#9c8d7f' };
const texBath = tileTex(TILE.marfil, '#d9d2c4', 2); texBath.repeat.set(1 / 0.9, 1 / 0.9);
const texKit = tileTex(TILE.marengo, '#4a4c50', 2); texKit.repeat.set(1 / 0.9, 1 / 0.9);
// exterior gres 30×60, texture = 1,2 × 1,2 m
const texGres = canvasTex(512, (g, s) => {
  g.fillStyle = '#cdbfa8'; g.fillRect(0, 0, s, s); const w = s / 2, h = s / 4;
  for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) {
    const x = i * w + (j % 2) * w / 2, c = Math.round(rnd(-8, 8));
    g.fillStyle = `rgb(${222 + c},${208 + c},${184 + c})`; g.fillRect(x + 1.5, j * h + 1.5, w - 3, h - 3);
  }
}, 1.2, 1.2);
// salmon face brick with light mortar (colour sampled from the site photos, Nov 2026)
const texBrick = canvasTex(512, (g, s) => {
  g.fillStyle = '#e3d9cc'; g.fillRect(0, 0, s, s);
  const bw = s / 4, bh = s / 14;             // 0,25 × 0,0714 m bricks on a 1 m tile
  for (let j = 0; j < 14; j++) for (let i = -1; i < 5; i++) {
    const x = i * bw + (j % 2) * bw / 2, c = rnd(-12, 12);
    g.fillStyle = `rgb(${228 + c},${152 + c * 0.8},${124 + c * 0.7})`; g.fillRect(x + 2, j * bh + 2, bw - 4, bh - 3);
  }
});
// pool lining: light grey stone-look porcelain 30×60, texture = 1,2 × 1,2 m
const texPool = canvasTex(512, (g, s) => {
  g.fillStyle = '#9fa5aa'; g.fillRect(0, 0, s, s); const w = s / 2, h = s / 4;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) {
    const c = Math.round(rnd(-7, 7)); g.fillStyle = `rgb(${186 + c},${192 + c},${197 + c})`; g.fillRect(i * w + 1, j * h + 1, w - 2, h - 2);
  }
  for (let k = 0; k < 60; k++) { g.strokeStyle = `rgba(245,247,250,${rnd(.15, .4)})`; g.lineWidth = rnd(.4, 1.2); g.beginPath(); let x = rnd(0, s), y = rnd(0, s); g.moveTo(x, y); for (let q = 0; q < 5; q++) { x += rnd(-30, 30); y += rnd(-30, 30); g.lineTo(x, y); } g.stroke(); }
}, 1.2, 1.2);
// welded-mesh fence panel (white), 5 × 20 cm grid with alpha
const texMesh = canvasTex(256, (g, s) => {
  g.clearRect(0, 0, s, s); g.fillStyle = '#ffffff';
  for (let i = 0; i < 20; i++) g.fillRect(i * s / 20, 0, 2, s);
  for (let j = 0; j < 5; j++) g.fillRect(0, j * s / 5, s, 2);
}, 1, 1);
// ground-level paving as built (site photos, Nov 2026): light cream slabs 60×30 and dark grey concrete pavers 20×10
const texSlab = canvasTex(512, (g, s) => {
  g.fillStyle = '#c9c4b9'; g.fillRect(0, 0, s, s); const w = s / 2, h = s / 4;
  for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) {
    const x = i * w + (j % 2) * w / 2, c = Math.round(rnd(-6, 6));
    g.fillStyle = `rgb(${234 + c},${230 + c},${220 + c})`; g.fillRect(x + 1.5, j * h + 1.5, w - 3, h - 3);
  }
}, 1.2, 1.2);
const texPaver = canvasTex(512, (g, s) => {
  g.fillStyle = '#8d8d8a'; g.fillRect(0, 0, s, s); const w = s / 6, h = s / 12;
  for (let j = 0; j < 12; j++) for (let i = -1; i < 7; i++) {
    const x = i * w + (j % 2) * w / 2, c = Math.round(rnd(-10, 10));
    g.fillStyle = `rgb(${104 + c},${105 + c},${104 + c})`; g.fillRect(x + 1.5, j * h + 1.5, w - 3, h - 3);
  }
}, 1.2, 1.2);
const texGrass = canvasTex(256, (g, s) => {
  g.fillStyle = '#6f9a4a'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd(60, 120)},${rnd(130, 175)},${rnd(50, 80)},.5)`; g.fillRect(rnd(0, s), rnd(0, s), 1.5, rnd(2, 5)); }
}, 2, 2);
const texConc = canvasTex(256, (g, s) => {
  g.fillStyle = '#a9a59f'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${rnd(0, 60)},${rnd(0, 60)},${rnd(0, 60)},.06)`; g.fillRect(rnd(0, s), rnd(0, s), 2, 2); }
  g.strokeStyle = 'rgba(80,75,70,.35)'; g.lineWidth = 2; for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * s / 4, 0); g.lineTo(k * s / 4, s); g.moveTo(0, k * s / 4); g.lineTo(s, k * s / 4); g.stroke(); }
}, 1.6, 1.6);

const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1000);
const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85 }, o));
const M = {
  paint: std({ color: '#f1efea', clippingPlanes: [clipPlane] }),
  brick: std({ map: texBrick, clippingPlanes: [clipPlane] }),
  wallTile: std({ map: texBath, roughness: 0.5, clippingPlanes: [clipPlane] }),
  cap: std({ color: '#55595f', roughness: 0.9 }),
  capLight: std({ color: '#d9d8d3', roughness: 0.9 }),
  render: std({ color: '#f7f6f2' }),
  renderClip: std({ color: '#f7f6f2', clippingPlanes: [clipPlane] }),
  ceiling: std({ color: '#fbfbf9', side: THREE.BackSide }),
  wood: std({ map: texWood, roughness: 0.6 }),
  bath: std({ map: texBath, roughness: 0.45 }),
  kit: std({ map: texKit, roughness: 0.45 }),
  gres: std({ map: texGres, roughness: 0.8 }),
  grass: std({ map: texGrass, roughness: 1 }),
  slab: std({ map: texSlab, roughness: 0.8 }),
  paver: std({ map: texPaver, roughness: 0.95 }),
  soil: std({ color: '#b7a98f', roughness: 1 }),
  conc: std({ map: texConc }),
  ground: std({ color: '#d8d3c8', roughness: 1 }),
  frame: std({ color: '#3a3e43', roughness: 0.5, metalness: 0.2, clippingPlanes: [clipPlane] }),
  glass: new THREE.MeshPhysicalMaterial({ color: '#b9d3dd', transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0, clippingPlanes: [clipPlane], side: THREE.DoubleSide, depthWrite: false }),
  rail: new THREE.MeshPhysicalMaterial({ color: '#cfe2e8', transparent: true, opacity: 0.3, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }),
  railClip: new THREE.MeshPhysicalMaterial({ color: '#cfe2e8', transparent: true, opacity: 0.3, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false, clippingPlanes: [clipPlane] }),
  steel: std({ color: '#26292c', roughness: 0.4, metalness: 0.6 }),
  door: std({ color: '#3f4347', roughness: 0.45, metalness: 0.35, clippingPlanes: [clipPlane] }),
  casing: std({ color: '#fbfbfa', roughness: 0.4, clippingPlanes: [clipPlane] }),
  lacq: std({ color: '#f7f7f4', roughness: 0.35, clippingPlanes: [clipPlane] }),
  groove: std({ color: '#c9c9c4', clippingPlanes: [clipPlane] }),
  counter: std({ color: '#4c4f53', roughness: 0.35 }),
  cab: std({ color: '#f4f3ef', roughness: 0.4, clippingPlanes: [clipPlane] }),
  porcelain: std({ color: '#fdfdfd', roughness: 0.2 }),
  chrome: std({ color: '#cfd3d6', roughness: 0.15, metalness: 1 }),
  inox: std({ color: '#b9bec2', roughness: 0.35, metalness: 0.3 }),   // satin stainless steel (outdoor shower)
  black: std({ color: '#18191b', roughness: 0.25 }),
  stone: std({ color: '#d9d4cb', roughness: 0.7 }),
  water: new THREE.MeshPhysicalMaterial({ color: '#4fb4cc', transparent: true, opacity: 0.62, roughness: 0.05 }),
  poolIn: std({ map: texPool, roughness: 0.35 }),
  fence: new THREE.MeshStandardMaterial({ color: '#3b3f42', transparent: true, opacity: 0.55, roughness: 0.6 }),
  slat: std({ color: '#858a8f', roughness: 0.5 }),          // grey lacquered steel slats (street fence, gates)
  mesh: new THREE.MeshStandardMaterial({ map: texMesh, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5 }),
  stoneClip: std({ color: '#e4ddd0', roughness: 0.6, clippingPlanes: [clipPlane] }),   // light stone cladding at the entrance
  trim: std({ color: '#f6f5f1', roughness: 0.7, clippingPlanes: [clipPlane] }),        // white window surrounds
  stair: std({ color: '#efece6', roughness: 0.6 }),
  tread: std({ map: texWood, roughness: 0.55 }),
};
const PAINTS = { 'Blanco roto': '#f1efea', 'Gris perla': '#dcdcd8', 'Arena': '#e6dccb', 'Salvia': '#d4dccd' };

// geometry helpers — plan (x, y) → three (x, z = y), up = Y
function boxGeo(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]); }
  return g;
}
function addBox(parent, x0, y0, x1, y1, z0, z1, mat, shadow = true) {
  const w = x1 - x0, d = y1 - y0, h = z1 - z0;
  if (w <= 0.001 || d <= 0.001 || h <= 0.001) return null;
  const m = new THREE.Mesh(boxGeo(w, h, d), mat);
  m.position.set((x0 + x1) / 2, (z0 + z1) / 2, (y0 + y1) / 2);
  m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
function shapeOf(pts) { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1])); return s; }
const rectPts = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
function addFlat(parent, pts, z, mat, holes = []) {
  const s = shapeOf(pts); holes.forEach(h => s.holes.push(shapeOf(h)));
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s), mat);
  m.rotation.x = -Math.PI / 2; m.position.y = z; m.receiveShadow = true; parent.add(m); return m;
}
function addSlab(parent, pts, top, depth, mat, holes = []) {
  const s = shapeOf(pts); holes.forEach(h => s.holes.push(shapeOf(h)));
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }), mat);
  m.rotation.x = -Math.PI / 2; m.position.y = top - depth; m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
function inPoly(x, y, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  }
  return c;
}
const inRect = (x, y, r) => x > r[0] && x < r[2] && y > r[1] && y < r[3];

// Performance: the model is built from ~1.700 small boxes (each slat, tread and frame is a mesh), one draw call each.
// mergeByMaterial() bakes every mesh under `root` into one mesh per material (and shadow settings), keeping the
// material groups of multi-material boxes (walls). Meshes inside a group marked userData.keepApart are left alone
// (they are merged on their own, e.g. the section caps, which are shown or hidden as a whole).
const _rel = new THREE.Matrix4();
const NO_MERGE = new URLSearchParams(location.search).has('sinfusion');   // ?sinfusion: compare with the unmerged scene
function mergeByMaterial(root) {
  if (NO_MERGE) return root;
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), buckets = new Map(), done = [];
  const visit = o => {
    for (const c of o.children) {
      if (c.userData.keepApart || c.isCSS2DObject) continue;
      if (c.isMesh && !c.userData.noMerge) done.push(c); else if (c.children.length) visit(c);
    }
  };
  visit(root);
  for (const m of done) {
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(_rel.multiplyMatrices(inv, m.matrixWorld));
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    const parts = Array.isArray(m.material)
      ? g.groups.map(gr => [m.material[gr.materialIndex], gr.start, Math.min(gr.count, n - gr.start)])
      : [[m.material, 0, n]];
    for (const [mt, start, count] of parts) {
      if (!mt || count <= 0) continue;
      const k = mt.uuid + '|' + m.castShadow + '|' + m.receiveShadow + '|' + m.renderOrder;
      if (!buckets.has(k)) buckets.set(k, { mt, cast: m.castShadow, recv: m.receiveShadow, order: m.renderOrder, pieces: [], n: 0 });
      const b = buckets.get(k); b.pieces.push([g, start, count]); b.n += count;
    }
  }
  for (const m of done) { m.parent.remove(m); m.geometry.dispose(); }
  for (const b of buckets.values()) {
    const pos = new Float32Array(b.n * 3), nor = new Float32Array(b.n * 3), uv = new Float32Array(b.n * 2);
    let o = 0;
    for (const [g, start, count] of b.pieces) {
      const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv?.array;
      pos.set(P.subarray(start * 3, (start + count) * 3), o * 3); nor.set(N.subarray(start * 3, (start + count) * 3), o * 3);
      if (U) uv.set(U.subarray(start * 2, (start + count) * 2), o * 2);
      o += count;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, b.mt); mesh.castShadow = b.cast; mesh.receiveShadow = b.recv; mesh.renderOrder = b.order;
    root.add(mesh);
  }
  for (const b of buckets.values()) for (const [g] of b.pieces) g.dispose();
  return root;
}

// ───────────────────────── groups ─────────────────────────
const G = { pb: new THREE.Group(), pa: new THREE.Group(), cu: new THREE.Group(), ext: new THREE.Group(), furn: new THREE.Group(), meas: new THREE.Group(), dims: new THREE.Group() };
const structure = new THREE.Group(); structure.add(G.pb, G.pa, G.cu, G.ext); scene.add(structure, G.furn, G.meas, G.dims);
const labelsBy = { pb: [], pa: [], cu: [] };
const capG = {};   // solid section caps shown at the cut height

// interior detection, used to pick paint / tile / brick for each wall face
const CASETON = [[3.35, 6.99, 5.55, 8.34], [4.45, 8.09, 5.55, 11.53]];
function faceKind(f, x, y) {
  if (f === 'cu') return CASETON.some(r => inRect(x, y, r)) ? 'paint' : 'brick';
  for (const r of D.rooms[f]) if (inPoly(x, y, r.p)) return r.fin === 'bano' ? 'wallTile' : 'paint';
  return 'brick';
}
function wallMats(f, x0, y0, x1, y1) {
  const s = 0.06, vote = (pts) => { const c = {}; pts.forEach(([x, y]) => { const k = faceKind(f, x, y); c[k] = (c[k] || 0) + 1; }); return M[Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]]; };
  const ys = [0.2, 0.5, 0.8].map(t => y0 + (y1 - y0) * t), xs = [0.2, 0.5, 0.8].map(t => x0 + (x1 - x0) * t);
  return [vote(ys.map(y => [x1 + s, y])), vote(ys.map(y => [x0 - s, y])), M.renderClip, M.renderClip, vote(xs.map(x => [x, y1 + s])), vote(xs.map(x => [x, y0 - s]))];
}
const CAPS = { pb: [], pa: [], cu: [] };
function addWall(parent, f, x0, y0, x1, y1, z0, z1) {
  if (z0 < FZ[f] + CUT && z1 > FZ[f] + CUT) CAPS[f].push([x0, y0, x1, y1, 'cap']);
  const m = addBox(parent, x0, y0, x1, y1, z0, z1, M.paint); if (m) m.material = wallMats(f, x0, y0, x1, y1); return m;
}

// ───────────────────────── build the house ─────────────────────────
const SITE = { x0: -4.0, y0: -10.75, x1: 5.7, y1: 19.3 };
// water surface 6,00 × 3,00 m (confirmed by the owner; the plan draws 5 × 3), grown towards the left side
const POOL_O = [-1.4, -9.794, 5.199, -6.194], POOL_I = [-1.101, -9.494, 4.899, -6.495];
function buildExterior() {
  const g = G.ext;
  addFlat(g, rectPts(-40, -40, 46, 50), -0.06, M.ground, [rectPts(...POOL_O)]);
  const grass = (r) => addFlat(g, rectPts(...r), -0.01, M.grass);
  // rear garden with pool hole
  addFlat(g, rectPts(SITE.x0, SITE.y0, SITE.x1, -2.55), -0.01, M.grass, [rectPts(...POOL_O)]);
  // side garden by the kitchen: paved path along the facade under the kitchen window (as built), lawn beyond
  grass([-4.0, -2.55, -3.6, 6.9]); grass([-3.6, 4.4, -1.08, 6.9]); grass([-0.08, 15.38, 5.7, 16.9]);
  addFlat(g, rectPts(-1.08, 4.4, -0.08, 6.9), 0, M.slab);        // kitchen-side path (1,00 m, assumed)
  addFlat(g, rectPts(-3.6, -2.55, 5.7, -0.12), 0, M.slab);       // porch
  addFlat(g, rectPts(-3.6, -0.12, -0.08, 4.4), 0, M.slab);       // side terrace
  addFlat(g, rectPts(-4.0, 6.9, -0.08, 9.6), 0, M.slab);         // drying yard
  addFlat(g, rectPts(-4.0, 9.6, -1.0, 19.3), -0.02, M.paver);    // parking: dark grey concrete pavers
  addFlat(g, rectPts(-1.0, 9.6, -0.08, 16.9), 0, M.slab);        // access path along the facade
  addFlat(g, rectPts(-0.08, 9.7, 0.95, 11.6), 0.012, M.slab);    // covered entry
  addFlat(g, rectPts(-1.0, 16.9, 5.7, 19.3), 0, M.slab);         // front access zone
  // pool 6 × 3 m, 1,50 m deep
  const [a, b, c, d] = POOL_O, [e, f, h, k] = POOL_I;
  // lining and coping in the same grey stone-look porcelain (site video, Nov 2026)
  for (const r of [[a, b, c, f], [a, k, c, d], [a, f, e, k], [h, f, c, k]]) addBox(g, ...r, -0.03, 0.04, M.poolIn, false);
  addBox(g, e, f, h, k, -1.52, -1.5, M.poolIn, false);
  for (const r of [[e, f, h, f + 0.02], [e, k - 0.02, h, k], [e, f, e + 0.02, k], [h - 0.02, f, h, k]]) addBox(g, ...r, -1.5, -0.03, M.poolIn, false);
  // right-hand end, as in the site video (Nov 2026; sizes estimated): a wide shelf against the back wall and,
  // on the house side, a Roman staircase: 4 full-width steps of 30 cm rise × 35 cm run going down towards the middle
  const X = h - 0.02, F = f + 0.02, K = k - 0.02, SW = 1.2;
  addBox(g, X - 1.5, F, X, K - SW, -1.5, -0.42, M.poolIn, false);                // shelf (≈30 cm of water)
  for (let i = 0; i < 4; i++) addBox(g, X - 0.35 * (i + 1), K - SW, X - 0.35 * i, K, -1.5, -0.30 - 0.30 * i, M.poolIn, false);
  const w = addFlat(g, rectPts(e, f, h, k), -0.12, M.water); w.receiveShadow = false;
  // pool shower, as drawn on the plan: 0,80 × 0,80 tray against the coping at the house-side right corner,
  // stainless column on the tap side (towards the boundary)
  addBox(g, c - 0.8, d, c, d + 0.8, -0.03, 0.04, M.poolIn, false);
  addBox(g, c - 0.45, d + 0.35, c - 0.35, d + 0.45, 0.04, 0.05, M.black, false);   // drain
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.16, 16), M.inox); post.position.set(c - 0.08, 0.04 + 1.08, d + 0.4); post.castShadow = true; g.add(post);
  addBox(g, c - 0.4, d + 0.38, c - 0.08, d + 0.42, 2.14, 2.17, M.inox, false);  // arm
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 24), M.inox); head.position.set(c - 0.4, 2.12, d + 0.4); g.add(head);
  addBox(g, c - 0.11, d + 0.37, c - 0.05, d + 0.43, 1.0, 1.08, M.inox, false);   // tap
  // front planters
  for (const x of [0.55, 2.45, 4.35]) addBox(g, x, 15.75, x + 0.9, 16.6, 0, 0.45, M.renderClip);
  buildBoundary(g);
}

// plot boundary, as built (site photos Sep–Nov 2026)
function slats(g, x0, x1, y, z0, z1) {          // grey steel slats 8 cm at 10,5 cm, with top and bottom rails
  const n = Math.max(1, Math.round((x1 - x0) / 0.105)), p = (x1 - x0) / n;
  for (let i = 0; i < n; i++) { const xa = x0 + i * p + (p - 0.08) / 2; addBox(g, xa, y - 0.01, xa + 0.08, y + 0.01, z0 + 0.04, z1 - 0.04, M.slat, false); }
  addBox(g, x0, y - 0.02, x1, y + 0.02, z0, z0 + 0.04, M.slat, false); addBox(g, x0, y - 0.02, x1, y + 0.02, z1 - 0.04, z1, M.slat, false);
  addBox(g, x0, y - 0.025, x0 + 0.04, y + 0.025, z0, z1, M.slat, false); addBox(g, x1 - 0.04, y - 0.025, x1, y + 0.025, z0, z1, M.slat, false);
}
function pillar(g, x0, x1, y0, y1, top) {       // white rendered pillar with coping
  addBox(g, x0, y0, x1, y1, 0, top, M.render); addBox(g, x0 - 0.03, y0 - 0.03, x1 + 0.03, y1 + 0.03, top, top + 0.05, M.render);
}
function buildBoundary(g) {
  const Y = SITE.y1;                             // street line
  // street front: sliding car gate, low wall + slats, pedestrian gate, meter box
  slats(g, -3.85, -1.0, Y + 0.06, 0.03, 2.0);    // sliding gate (runs on a ground rail)
  addBox(g, -3.85, Y + 0.04, -1.0, Y + 0.08, 0, 0.03, M.steel, false);
  pillar(g, -4.0, -3.85, Y - 0.15, Y + 0.15, 2.1); pillar(g, -1.0, -0.7, Y - 0.15, Y + 0.15, 2.1);
  addBox(g, -0.7, Y - 0.1, 3.5, Y + 0.1, 0, 0.8, M.render); addBox(g, -0.73, Y - 0.12, 3.5, Y + 0.12, 0.8, 0.84, M.render);
  slats(g, -0.7, 3.5, Y, 0.84, 2.0);
  addBox(g, 2.9, Y + 0.1, 3.25, Y + 0.105, 0.35, 0.6, M.steel, false);    // letterbox
  pillar(g, 3.5, 3.75, Y - 0.15, Y + 0.15, 2.1);
  slats(g, 3.77, 4.63, Y, 0.03, 2.0);            // pedestrian gate
  pillar(g, 4.65, 4.85, Y - 0.15, Y + 0.15, 2.1);
  addBox(g, 4.85, Y - 0.45, 5.7, Y + 0.15, 0, 2.0, M.render); addBox(g, 4.82, Y - 0.48, 5.73, Y + 0.18, 2.0, 2.05, M.render);
  for (const x of [4.93, 5.33]) addBox(g, x, Y + 0.15, x + 0.32, Y + 0.165, 0.25, 1.75, M.slat, false);   // meter cabinet doors
  // sides: low wall + white welded-mesh panels; rear: concrete retaining wall
  const side = (x, y0, y1) => {
    addBox(g, x - 0.08, y0, x + 0.08, y1, 0, 0.5, M.conc);
    addBox(g, x - 0.005, y0, x + 0.005, y1, 0.5, 2.0, M.mesh, false);
    for (let y = y0; y < y1 - 0.1; y += 2.5) addBox(g, x - 0.03, y, x + 0.03, y + 0.06, 0.5, 2.0, M.cab, false);
  };
  side(SITE.x0 - 0.08, SITE.y0, Y - 0.15); side(SITE.x1 + 0.08, SITE.y0, -0.12); side(5.88, 15.38, Y - 0.45);
  addBox(g, SITE.x0 - 0.16, SITE.y0 - 0.2, SITE.x1 + 0.16, SITE.y0, 0, 2.0, M.conc);
}

function buildOpening(parent, f, o, top) {
  const [x0, y0, x1, y1] = o.b, z = FZ[f], ax = o.ax;
  addWall(parent, f, x0, y0, x1, y1, z + o.h, z + top);                    // lintel
  if (o.s > 0) addWall(parent, f, x0, y0, x1, y1, z, z + o.s);             // sill
  const c = ax === 'x' ? (y0 + y1) / 2 : (x0 + x1) / 2, fw = 0.06, t = 0.07;
  // frame + pane in local terms: along = axis of opening
  const seg = (a0, a1, b0, b1, z0, z1, m) => ax === 'x' ? addBox(parent, a0, b0, a1, b1, z0, z1, m, false) : addBox(parent, b0, a0, b1, a1, z0, z1, m, false);
  const A0 = ax === 'x' ? x0 : y0, A1 = ax === 'x' ? x1 : y1, zb = z + o.s, zt = z + o.h;
  if (o.t === 'paso') return;
  // white surround on the facade side of exterior openings (as built)
  if (o.t !== 'puerta' && o.t !== 'entrada') {
    const lo = ax === 'x' ? y0 : x0, hi = ax === 'x' ? y1 : x1, mA = (A0 + A1) / 2, probe = (v) => ax === 'x' ? faceKind(f, mA, v) : faceKind(f, v, mA);
    const outHi = probe(hi + 0.06) === 'brick', outLo = probe(lo - 0.06) === 'brick';
    if (outHi !== outLo) {
      const F0 = outHi ? hi : lo - 0.03, F1 = outHi ? hi + 0.03 : lo, tw = 0.10;
      seg(A0 - tw, A0, F0, F1, zb, zt + tw, M.trim); seg(A1, A1 + tw, F0, F1, zb, zt + tw, M.trim);
      seg(A0, A1, F0, F1, zt, zt + tw, M.trim);
      if (o.s > 0) seg(A0 - tw, A1 + tw, outHi ? hi : lo - 0.05, outHi ? hi + 0.05 : lo, zb - 0.06, zb, M.trim);   // sill
    }
  }
  if (o.t === 'puerta') {   // white lacquered casing, leaf shown open
    seg(A0, A0 + 0.04, c - 0.06, c + 0.06, zb, zt, M.casing); seg(A1 - 0.04, A1, c - 0.06, c + 0.06, zb, zt, M.casing); seg(A0, A1, c - 0.06, c + 0.06, zt - 0.04, zt, M.casing);
    return;
  }
  const fm = o.t === 'entrada' ? M.door : M.frame;
  seg(A0, A0 + fw, c - t / 2, c + t / 2, zb, zt, fm); seg(A1 - fw, A1, c - t / 2, c + t / 2, zb, zt, fm);
  seg(A0, A1, c - t / 2, c + t / 2, zt - fw, zt, fm); seg(A0, A1, c - t / 2, c + t / 2, zb, zb + (o.s > 0 ? fw : 0.03), fm);
  if (o.t === 'entrada') { seg(A0 + fw, A1 - fw, c - 0.025, c + 0.025, zb, zt - fw, M.door); return; }
  const n = o.t === 'ventanal' ? 3 : (A1 - A0 > 1.0 ? 2 : 1);
  for (let i = 1; i < n; i++) { const a = A0 + (A1 - A0) * i / n; seg(a - 0.03, a + 0.03, c - t / 2, c + t / 2, zb, zt, fm); }
  seg(A0 + fw, A1 - fw, c - 0.006, c + 0.006, zb + 0.03, zt - fw, M.glass);
}

function buildWardrobe(parent, f, a) {
  const [x0, y0, x1, y1] = a.b, z = FZ[f];
  if (a.k === 'abierto') {          // dressing-room shelving
    const fr = a.fr, depth = 0.5;
    const b = fr === 'y+' ? [x0, y0, x1, y0 + depth] : [x0, y1 - depth, x1, y1];
    addBox(parent, b[0], b[1], b[0] + 0.02, b[3], z, z + 2.3, M.lacq); addBox(parent, b[2] - 0.02, b[1], b[2], b[3], z, z + 2.3, M.lacq); CAPS[f].push([b[0], b[1], b[0] + 0.02, b[3], 'capLight'], [b[2] - 0.02, b[1], b[2], b[3], 'capLight']);
    for (const hh of [0.05, 1.75, 2.28]) addBox(parent, b[0], b[1], b[2], b[3], z + hh, z + hh + 0.02, M.lacq);
    const rodY = (b[1] + b[3]) / 2; addBox(parent, b[0], rodY - 0.01, b[2], rodY + 0.01, z + 1.65, z + 1.67, M.chrome, false);
    return;
  }
  addBox(parent, x0, y0, x1, y1, z, z + WH, M.lacq); CAPS[f].push([x0, y0, x1, y1, 'capLight']);
  const along = a.fr[0] === 'x' ? y1 - y0 : x1 - x0, n = Math.max(1, Math.round(along / 0.5)), s = a.fr[1] === '+' ? 1 : -1;
  for (let i = 1; i < n; i++) {
    const p = (a.fr[0] === 'x' ? y0 : x0) + along * i / n;
    if (a.fr[0] === 'x') { const xf = s > 0 ? x1 : x0; addBox(parent, xf - 0.004, p - 0.004, xf + 0.004, p + 0.004, z + 0.05, z + WH - 0.05, M.groove, false); }
    else { const yf = s > 0 ? y1 : y0; addBox(parent, p - 0.004, yf - 0.004, p + 0.004, yf + 0.004, z + 0.05, z + WH - 0.05, M.groove, false); }
  }
  if (a.fr[0] === 'x') { const xf = s > 0 ? x1 : x0; addBox(parent, xf - 0.004, y0, xf + 0.004, y1, z + 2.1, z + 2.108, M.groove, false); }
  else { const yf = s > 0 ? y1 : y0; addBox(parent, x0, yf - 0.004, x1, yf + 0.004, z + 2.1, z + 2.108, M.groove, false); }
}

// U-shaped stair with winders: 17 treads + arrival = 18 risers of 16,7 cm
function buildStair(parent, z0, topBand, floating) {
  const x0 = 3.67, x1 = 5.55, y0 = 7.51, y1 = 11.53, bw = 1.10, rw = 1.10, tw = topBand;
  const xr = x1 - rw, yb = y1 - bw, yt = y0 + tw, rise = H / 18, polys = [];
  const nb = 3, nr = 7, nt = 3, sb = (xr - x0) / nb, sr = (yb - yt) / nr, st = (xr - x0) / nt;
  for (let i = 0; i < nb; i++) polys.push(rectPts(x0 + i * sb, yb, x0 + (i + 1) * sb, y1));
  polys.push([[xr, yb], [xr, y1], [x1, y1]]); polys.push([[xr, yb], [x1, y1], [x1, yb]]);
  for (let i = 0; i < nr; i++) polys.push(rectPts(xr, yb - (i + 1) * sr, x1, yb - i * sr));
  polys.push([[xr, yt], [x1, yt], [x1, y0]]); polys.push([[xr, yt], [x1, y0], [xr, y0]]);
  for (let i = 0; i < nt; i++) polys.push(rectPts(xr - (i + 1) * st, y0, xr - i * st, yt));
  // ground floor → first floor: floating oak treads (7 cm, open risers) as in the developer's renders;
  // first floor → roof: solid stair (confirmed by the owner)
  polys.forEach((p, i) => { const top = z0 + (i + 1) * rise; addSlab(parent, p, top, Math.min(floating ? 0.07 : 0.22, top - z0 + 0.001), M.tread); });
  if (!floating) return { x0, x1, y0, y1, xr, yb, yt };
  // frameless glass balustrade on the open (inner) edge of each flight, 0,90 m above the nosings
  const pane = (ax, ay, az, bx, by, bz) => {
    const lo = -0.12, hi = 0.9, v = [ax, az + lo, ay, bx, bz + lo, by, bx, bz + hi, by, ax, az + hi, ay];
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.computeVertexNormals();
    parent.add(new THREE.Mesh(geo, M.railClip));
  };
  pane(x0, yb, z0 + rise, xr, yb, z0 + (nb + 1) * rise);
  pane(xr, yb, z0 + (nb + 3) * rise, xr, yt, z0 + (nb + 2 + nr) * rise);
  pane(xr, yt, z0 + (nb + nr + 5) * rise, x0, yt, z0 + 18 * rise);
  return { x0, x1, y0, y1, xr, yb, yt };
}

function buildFloor(f) {
  const g = G[f], F = D.floors[f], z = FZ[f];
  const top = f === 'cu' ? 2.6 : WH;
  for (const r of F.w) {
    let hgt = top;
    if (f === 'cu' && r[2] < 1.2) hgt = 1.3;                       // chimneys
    addWall(g, f, r[0], r[1], r[2], r[3], z, z + hgt);
  }
  F.o.forEach(o => buildOpening(g, f, o, top));
  F.arm.forEach(a => buildWardrobe(g, f, a));
  if (f !== 'cu') D.rooms[f].forEach(r => addFlat(g, r.p, z + 0.012, M[r.fin === 'madera' ? 'wood' : r.fin === 'bano' ? 'bath' : 'kit']));
}

function buildHouse() {
  const FP = [-0.08, -0.12, 5.8, 15.38];
  // ground floor base slab + kitchen tiles
  addSlab(G.pb, rectPts(...FP), -0.004, 0.25, M.render);
  addFlat(G.pb, rectPts(0.20, 4.50, 2.72, 8.13), 0.022, M.kit);
  buildFloor('pb');
  const s1 = buildStair(G.pb, 0, 1.10, true);
  // first-floor slab with stair hole, porch roof, terrace
  const hole = rectPts(3.67, 7.51, 5.55, 11.53);
  // slab edges are faced with brick (the photos show no white bands between floors)
  addSlab(G.pa, rectPts(FP[0] + 0.02, FP[1], FP[2], FP[3] - 0.02), H, SLAB, M.render, [hole]);
  addBox(G.pa, FP[0], FP[1], FP[0] + 0.02, FP[3], H - SLAB, H, M.brick); addBox(G.pa, FP[0] + 0.02, FP[3] - 0.02, FP[2], FP[3], H - SLAB, H, M.brick);
  // entrance: white cantilevered canopy over the recess, stone-clad recess and plinth (site photos)
  addBox(G.pa, -1.05, 9.35, -0.08, 12.05, H - SLAB - 0.05, H - 0.08, M.render);
  addBox(G.pb, 0.906, 9.796, 0.926, 9.996, 0, WH, M.stoneClip); addBox(G.pb, 0.926, 9.996, 0.946, 10.176, 0, WH, M.stoneClip); addBox(G.pb, 0.926, 11.076, 0.946, 11.356, 0, WH, M.stoneClip);
  addBox(G.pb, -0.074, 9.776, 0.926, 9.796, 0, WH, M.stoneClip); addBox(G.pb, -0.074, 11.356, 0.946, 11.376, 0, WH, M.stoneClip);
  addBox(G.pb, -0.1, 11.376, -0.074, 15.376, 0, 0.9, M.stoneClip); addBox(G.pb, -0.1, 9.4, -0.074, 9.776, 0, 0.9, M.stoneClip);
  // same stone plinth along the street facade (owner); it stops 6 cm lower under the bedroom window so it doesn't clash with the sill
  addBox(G.pb, -0.1, 15.376, 3.066, 15.402, 0, 0.9, M.stoneClip); addBox(G.pb, 3.066, 15.376, 5.246, 15.402, 0, 0.84, M.stoneClip);
  addBox(G.pb, 5.246, 15.376, 5.8, 15.402, 0, 0.9, M.stoneClip);
  addFlat(G.pa, rectPts(FP[0], FP[1], FP[2], FP[3]), H - SLAB - 0.012, M.ceiling);
  addSlab(G.pa, rectPts(-0.08, -2.55, 5.8, -0.12), H, SLAB, M.render);
  addFlat(G.pa, rectPts(-0.08, -0.12, 5.55, 1.63), H + 0.012, M.gres);
  addBox(G.pa, -0.08, -0.16, 5.55, -0.12, H, H + 1.0, M.rail, false); addBox(G.pa, -0.08, -0.16, 5.55, -0.12, H + 1.0, H + 1.04, M.steel, false);
  addBox(G.pa, -0.12, -0.16, -0.08, 1.63, H, H + 1.0, M.rail, false); addBox(G.pa, -0.12, -0.16, -0.08, 1.63, H + 1.0, H + 1.04, M.steel, false);
  addBox(G.pa, 3.65, 8.61, 3.67, 10.43, H, H + 0.95, M.rail, false); addBox(G.pa, 3.64, 8.61, 3.68, 10.43, H + 0.95, H + 0.98, M.steel, false);
  buildFloor('pa');
  buildStair(G.pa, H, 0.83, false);
  // roof slab (hole = stair housing), parapets, stair housing roof
  const roofHole = [[3.35, 6.99], [5.55, 6.99], [5.55, 11.53], [4.45, 11.53], [4.45, 8.34], [3.35, 8.34]];
  addSlab(G.cu, rectPts(-0.06, 1.65, 5.8, 15.36), 2 * H, SLAB, M.render, [roofHole]);
  addBox(G.cu, -0.08, 1.63, -0.06, 15.38, 2 * H - SLAB, 2 * H, M.brick); addBox(G.cu, -0.06, 15.36, 5.8, 15.38, 2 * H - SLAB, 2 * H, M.brick);
  addBox(G.cu, -0.06, 1.63, 5.8, 1.65, 2 * H - SLAB, 2 * H, M.brick);
  addFlat(G.cu, rectPts(-0.08, 1.63, 5.8, 15.38), 2 * H - SLAB - 0.012, M.ceiling);
  addFlat(G.cu, rectPts(0.17, 1.88, 5.55, 15.13), 2 * H + 0.012, M.gres, [roofHole]);
  const z = 2 * H;
  addWall(G.cu, 'cu', -0.08, 1.63, 0.17, 15.38, z, z + 1.0);
  addWall(G.cu, 'cu', 0.17, 15.13, 5.55, 15.38, z, z + 1.0);
  addWall(G.cu, 'cu', 5.55, 1.63, 5.8, 6.59, z, z + 1.0); addWall(G.cu, 'cu', 5.55, 11.93, 5.8, 15.38, z, z + 1.0);
  addWall(G.cu, 'cu', 0.17, 1.63, 5.55, 1.88, z, z + 0.3);
  addBox(G.cu, 0.17, 1.72, 5.55, 1.76, z + 0.3, z + 1.0, M.rail, false); addBox(G.cu, 0.17, 1.71, 5.55, 1.77, z + 1.0, z + 1.04, M.steel, false);
  buildFloor('cu');                                  // stair housing walls, chimneys, housing window and door
  // white coping on the parapets
  for (const r of [[-0.1, 1.63, 0.19, 15.4], [0.19, 15.11, 5.8, 15.4], [5.53, 1.63, 5.8, 6.59], [5.53, 11.93, 5.8, 15.11]]) addBox(G.cu, ...r, z + 1.0, z + 1.04, M.render);
  // stair housing: thick white roof slab with eaves (site photos)
  addSlab(G.cu, rectPts(2.95, 6.44, 5.8, 12.23), z + 2.9, 0.3, M.render);
  for (const [cx, cy] of [[0.4, 5.9], [0.45, 12.8]]) addBox(G.cu, cx - 0.42, cy - 0.32, cx + 0.42, cy + 0.32, z + 1.3, z + 1.45, M.black);
  // aerothermal tank and A/C condensers on the roof
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.6, 24), M.cab); tank.position.set(3.75, z + 0.8, 10.9); tank.castShadow = true; G.cu.add(tank);
  addBox(G.cu, 1.0, 13.9, 1.9, 14.25, z, z + 0.7, M.cab); addBox(G.cu, 2.2, 13.9, 3.1, 14.25, z, z + 0.7, M.cab);
  // room labels
  for (const f of ['pb', 'pa', 'cu']) for (const [n, a, x, y] of D.labels[f]) {
    const el = document.createElement('div'); el.className = 'lbl';
    el.innerHTML = `<b>${esc(n)}</b>${a ? fmt(a) + ' m²' : ''}`;
    const o = new CSS2DObject(el); o.position.set(x, FZ[f] + 0.2, y); G[f].add(o); labelsBy[f].push(o);
  }
  return s1;
}

// fixed fittings: kitchen (delivered furnished), bathrooms, laundry
function buildFixtures() {
  const g = G.pb, z = 0;
  // kitchen run, tall column, wall units, island
  addBox(g, 0.20, 4.50, 0.80, 7.45, z + 0.1, z + 0.87, M.cab); addBox(g, 0.20, 4.50, 0.82, 7.45, z + 0.87, z + 0.9, M.counter);
  addBox(g, 0.25, 4.98, 0.70, 5.80, z + 0.86, z + 0.905, M.chrome, false);
  addBox(g, 0.25, 6.25, 0.75, 6.85, z + 0.9, z + 0.906, M.black, false);
  addBox(g, 0.20, 7.45, 0.80, 8.10, z, z + 2.2, M.cab); CAPS.pb.push([0.20, 7.45, 0.80, 8.10, 'capLight']);
  addBox(g, 0.20, 6.20, 0.55, 7.45, z + 1.45, z + 2.15, M.cab);
  addBox(g, 1.69, 4.97, 2.40, 6.77, z + 0.1, z + 0.87, M.cab); addBox(g, 1.69, 4.97, 2.69, 6.77, z + 0.87, z + 0.9, M.counter);
  // laundry
  addBox(g, 2.00, 8.33, 2.60, 8.93, z, z + 0.85, M.porcelain); addBox(g, 2.00, 8.93, 2.60, 9.45, z, z + 0.9, M.cab);
  const sani = (fl, t, b, front) => {
    const gz = FZ[fl], [x0, y0, x1, y1] = b, G_ = G[fl];
    if (t === 'ducha') { addBox(G_, x0, y0, x1, y1, gz, gz + 0.04, M.stone); return; }
    if (t === 'banera') { addBox(G_, x0, y0, x1, y1, gz, gz + 0.55, M.porcelain); addBox(G_, x0 + 0.08, y0 + 0.08, x1 - 0.08, y1 - 0.08, gz + 0.5, gz + 0.56, M.water, false); return; }
    if (t === 'lavabo') { addBox(G_, x0, y0, x1, y1, gz + 0.68, gz + 0.86, M.porcelain); return; }
    // toilet / bidet: base + bowl, tank against the wall
    const ax = front[0], s = front[1] === '+' ? 1 : -1;
    addBox(G_, x0, y0, x1, y1, gz, gz + 0.40, M.porcelain);
    if (t === 'inodoro') { if (ax === 'x') { const xw = s > 0 ? x0 : x1; addBox(G_, Math.min(xw, xw + 0.18 * s), y0 + 0.02, Math.max(xw, xw + 0.18 * s), y1 - 0.02, gz + 0.4, gz + 0.8, M.porcelain); } else { const yw = s > 0 ? y0 : y1; addBox(G_, x0 + 0.02, Math.min(yw, yw + 0.18 * s), x1 - 0.02, Math.max(yw, yw + 0.18 * s), gz + 0.4, gz + 0.8, M.porcelain); } }
  };
  [['pb', 'ducha', [0.21, 12.98, 1.06, 13.73]], ['pb', 'inodoro', [0.21, 14.48, 0.86, 14.84], 'x+'], ['pb', 'bidet', [0.21, 13.86, 0.76, 14.22], 'x+'], ['pb', 'lavabo', [1.59, 14.01, 2.06, 14.74]],
   ['pa', 'ducha', [0.29, 1.92, 1.91, 2.87]], ['pa', 'lavabo', [0.20, 3.05, 0.69, 4.66]], ['pa', 'inodoro', [0.20, 4.95, 0.86, 5.34], 'x+'], ['pa', 'bidet', [1.44, 4.95, 2.01, 5.34], 'x-'],
   ['pa', 'bidet', [0.20, 9.73, 0.71, 10.15], 'x+'], ['pa', 'inodoro', [1.36, 9.75, 2.06, 10.15], 'x-'], ['pa', 'lavabo', [0.20, 10.48, 0.67, 11.27]], ['pa', 'banera', [0.20, 11.42, 1.68, 12.19]]
  ].forEach(a => sani(...a));
  // shower screens
  addBox(G.pb, 1.06, 12.98, 1.07, 13.73, 0.04, 2.0, M.rail, false);
  addBox(G.pa, 0.29, 2.87, 1.91, 2.88, FZ.pa + 0.04, FZ.pa + 2.0, M.rail, false);
}

// collision rectangles per level (walls, wardrobes, fixed fittings) for distances
const OBST = { pb: [], pa: [], cu: [] };
function collectObstacles() {
  for (const f of ['pb', 'pa', 'cu']) {
    OBST[f].push(...D.floors[f].w);
    D.floors[f].arm.forEach(a => OBST[f].push(a.b));
    D.floors[f].o.forEach(o => { if (o.s > 0 || o.t !== 'paso' && o.t !== 'puerta') OBST[f].push(o.b); });
  }
  OBST.pb.push([0.20, 4.50, 0.82, 8.10], [1.69, 4.97, 2.69, 6.77], [2.00, 8.33, 2.60, 9.45]);
  OBST.pa.push([-0.12, -0.16, 5.55, -0.12], [-0.12, -0.16, -0.08, 1.63]);
  OBST.cu.push([-0.08, 1.63, 0.17, 15.38], [0.17, 15.13, 5.55, 15.38], [5.55, 1.63, 5.8, 15.38], [0.17, 1.63, 5.55, 1.88]);
}

// ───────────────────────── furniture catalogue ─────────────────────────
// furniture materials are shared by colour, roughness and side: never change one in place
function pruneMats() {   // drop cached materials no furniture uses any more (e.g. colours tried with the picker)
  const used = new Set(); G.furn.traverse(o => { if (o.material) used.add(o.material); });
  for (const [k, m] of matCache) if (!used.has(m)) { m.dispose(); matCache.delete(k); }
}
const matCache = new Map();
const mat = (c, r = 0.8, double = false) => {
  const k = c + '|' + r + '|' + double;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, side: double ? THREE.DoubleSide : THREE.FrontSide }));
  return matCache.get(k);
};
const WOODC = '#b58b5e', DARK = '#3c3f43';
function bx(g, w, h, d, x, y, z, m) { const b = new THREE.Mesh(boxGeo(w, h, d), m); b.position.set(x, y + h / 2, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; }
function cy(g, r, h, x, y, z, m, seg = 20) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); c.position.set(x, y + h / 2, z); c.castShadow = c.receiveShadow = true; g.add(c); return c; }
const legs = (g, w, d, h, m, r = 0.025, ins = 0.06) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) cy(g, r, h, sx * (w / 2 - ins), 0, sz * (d / 2 - ins), m, 8); };
const B = {
  sofa(g, w, d, h, c) { const m = mat(c, 0.95); bx(g, w, 0.42, d, 0, 0.05, 0, m); bx(g, w, h - 0.05, 0.2, 0, 0.05, -d / 2 + 0.1, m); bx(g, 0.18, 0.62 - 0.05, d, -w / 2 + 0.09, 0.05, 0, m); bx(g, 0.18, 0.57, d, w / 2 - 0.09, 0.05, 0, m); const n = w > 1.8 ? 3 : 2; for (let i = 0; i < n; i++) { const cw = (w - 0.36) / n; bx(g, cw - 0.02, 0.1, d - 0.24, -w / 2 + 0.18 + cw * (i + 0.5), 0.47, 0.1, m); } legs(g, w, d, 0.05, mat(DARK)); },
  sofaL(g, w, d, h, c) { const m = mat(c, 0.95); const sd = 0.92; bx(g, w, 0.42, sd, 0, 0.05, -d / 2 + sd / 2, m); bx(g, 0.9, 0.42, d - sd, w / 2 - 0.45, 0.05, sd / 2, m); bx(g, w, h - 0.05, 0.2, 0, 0.05, -d / 2 + 0.1, m); bx(g, 0.18, 0.57, sd, -w / 2 + 0.09, 0.05, -d / 2 + sd / 2, m); bx(g, w - 0.36, 0.1, sd - 0.24, -0.0, 0.47, -d / 2 + sd / 2 + 0.1, m); bx(g, 0.86, 0.1, d - sd, w / 2 - 0.45, 0.47, sd / 2, m); },
  chair(g, w, d, h, c) { const m = mat(c, 0.9); bx(g, w, 0.4, d, 0, 0.05, 0, m); bx(g, w, h - 0.05, 0.16, 0, 0.05, -d / 2 + 0.08, m); bx(g, 0.14, 0.6 - 0.05, d, -w / 2 + 0.07, 0.05, 0, m); bx(g, 0.14, 0.55, d, w / 2 - 0.07, 0.05, 0, m); legs(g, w, d, 0.05, mat(DARK)); },
  pouf(g, w, d, h, c) { const m = mat(c, 0.95); if (Math.abs(w - d) < 0.01) cy(g, w / 2, h, 0, 0, 0, m, 24); else bx(g, w, h, d, 0, 0, 0, m); },
  table(g, w, d, h, c) { const m = mat(c, 0.6); bx(g, w, 0.04, d, 0, h - 0.04, 0, m); legs(g, w, d, h - 0.04, m, 0.025, 0.07); },
  roundTable(g, w, d, h, c) { const m = mat(c, 0.6); cy(g, w / 2, 0.04, 0, h - 0.04, 0, m, 40); cy(g, 0.05, h - 0.04, 0, 0, 0, mat(DARK)); cy(g, 0.25, 0.03, 0, 0, 0, mat(DARK)); },
  coffee(g, w, d, h, c) { const m = mat(c, 0.6); bx(g, w, 0.05, d, 0, h - 0.05, 0, m); bx(g, w - 0.1, 0.03, d - 0.1, 0, 0.12, 0, m); legs(g, w, d, h - 0.05, mat(DARK), 0.015, 0.04); },
  cabinet(g, w, d, h, c) { const m = mat(c, 0.55); bx(g, w, h - 0.08, d, 0, 0.08, 0, m); legs(g, w, d, 0.08, mat(DARK), 0.015, 0.05); const n = Math.max(1, Math.round(w / 0.5)); for (let i = 1; i < n; i++) bx(g, 0.006, h - 0.12, 0.004, -w / 2 + w * i / n, 0.1, d / 2 + 0.002, mat('#9a978f')); },
  wardrobe(g, w, d, h, c) { const m = mat(c, 0.45); bx(g, w, h, d, 0, 0, 0, m); const n = Math.max(1, Math.round(w / 0.5)); for (let i = 1; i < n; i++) bx(g, 0.008, h - 0.04, 0.004, -w / 2 + w * i / n, 0.02, d / 2 + 0.002, mat('#888')); },
  shelf(g, w, d, h, c) { const m = mat(c, 0.6); bx(g, 0.02, h, d, -w / 2 + 0.01, 0, 0, m); bx(g, 0.02, h, d, w / 2 - 0.01, 0, 0, m); bx(g, w, h, 0.01, 0, 0, -d / 2 + 0.005, m); const n = Math.max(2, Math.round(h / 0.36)); for (let i = 0; i <= n; i++) bx(g, w, 0.02, d, 0, (h - 0.02) * i / n, 0, m); },
  bed(g, w, d, h, c) { bx(g, w, 0.28, d, 0, 0.05, 0, mat(WOODC, 0.6)); bx(g, w - 0.04, 0.2, d - 0.06, 0, 0.33, 0.02, mat('#f5f3ee', 0.95)); bx(g, w - 0.02, 0.06, d * 0.62, 0, 0.53, d * 0.18, mat(c, 0.95)); const pw = w > 1.2 ? (w - 0.2) / 2 : w - 0.2; for (const px of w > 1.2 ? [-pw / 2 - 0.03, pw / 2 + 0.03] : [0]) bx(g, pw, 0.12, 0.38, px, 0.53, -d / 2 + 0.28, mat('#ffffff', 0.95)); bx(g, w + 0.04, h, 0.06, 0, 0.05, -d / 2 - 0.03, mat(c, 0.9)); legs(g, w, d, 0.05, mat(DARK), 0.02, 0.05); },
  crib(g, w, d, h, c) { const m = mat(c, 0.6); bx(g, w, 0.04, d, 0, 0.35, 0, m); for (const sx of [-1, 1]) bx(g, 0.03, h, d, sx * (w / 2 - 0.015), 0, 0, m); for (const sz of [-1, 1]) for (let i = 0; i < 9; i++) cy(g, 0.01, h - 0.35, -w / 2 + 0.06 + (w - 0.12) * i / 8, 0.35, sz * (d / 2 - 0.015), m, 6); bx(g, w - 0.06, 0.1, d - 0.06, 0, 0.39, 0, mat('#ffffff')); },
  desk(g, w, d, h, c) { const m = mat(c, 0.6); bx(g, w, 0.03, d, 0, h - 0.03, 0, m); bx(g, 0.03, h - 0.03, d, -w / 2 + 0.015, 0, 0, m); bx(g, 0.03, h - 0.03, d, w / 2 - 0.015, 0, 0, m); },
  officeChair(g, w, d, h, c) { const m = mat(c, 0.8); cy(g, 0.3, 0.05, 0, 0.02, 0, mat(DARK)); cy(g, 0.03, 0.42, 0, 0.05, 0, mat(DARK)); bx(g, 0.48, 0.08, 0.46, 0, 0.45, 0, m); bx(g, 0.44, 0.5, 0.05, 0, 0.55, -0.22, m); },
  stool(g, w, d, h, c) { cy(g, w / 2, 0.05, 0, h - 0.05, 0, mat(c, 0.8)); cy(g, 0.025, h - 0.05, 0, 0, 0, mat(DARK)); cy(g, w / 2 - 0.03, 0.02, 0, 0, 0, mat(DARK)); },
  fridge(g, w, d, h, c) { const m = mat(c, 0.3); bx(g, w, h, d, 0, 0, 0, m); bx(g, w - 0.02, 0.006, 0.004, 0, h * 0.62, d / 2 + 0.002, mat('#999')); bx(g, 0.02, 0.4, 0.04, w / 2 - 0.06, h * 0.68, d / 2 + 0.02, mat('#999')); },
  appliance(g, w, d, h, c) { bx(g, w, h, d, 0, 0, 0, mat(c, 0.35)); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 28), mat('#2a2d31', 0.2)); r.rotation.x = Math.PI / 2; r.position.set(0, h * 0.48, d / 2 + 0.01); g.add(r); },
  tv(g, w, d, h, c) { bx(g, w, h - 0.06, 0.04, 0, 0.06, 0, mat('#111214', 0.2)); bx(g, w * 0.3, 0.02, 0.22, 0, 0, 0, mat(DARK)); bx(g, 0.04, 0.08, 0.04, 0, 0.02, 0, mat(DARK)); },
  rug(g, w, d, h, c) { bx(g, w, Math.max(h, 0.008), d, 0, 0, 0, mat(c, 1)); },
  lamp(g, w, d, h, c) { cy(g, 0.14, 0.03, 0, 0, 0, mat(DARK)); cy(g, 0.012, h - 0.3, 0, 0.03, 0, mat(DARK)); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.15, w / 2, 0.3, 24, 1, true), mat(c, 0.9, true)); s.position.y = h - 0.15; g.add(s); },
  plant(g, w, d, h, c) { cy(g, w * 0.38, 0.4, 0, 0, 0, mat('#d8d2c8')); const s = new THREE.Mesh(new THREE.SphereGeometry(w / 2, 14, 10), mat(c, 1)); s.scale.y = (h - 0.4) / w; s.position.y = 0.4 + (h - 0.4) / 2; s.castShadow = true; g.add(s); },
  lounger(g, w, d, h, c) { const m = mat(c, 0.9); bx(g, w, 0.08, d * 0.7, 0, 0.25, d * 0.15, m); const b = bx(g, w, 0.08, d * 0.32, 0, 0.3, -d / 2 + d * 0.16, m); b.rotation.x = -0.6; b.position.y += 0.15; legs(g, w, d, 0.25, mat(DARK), 0.015, 0.05); },
  umbrella(g, w, d, h, c) { cy(g, 0.25, 0.05, 0, 0, 0, mat(DARK)); cy(g, 0.02, h, 0, 0, 0, mat('#ddd')); const cn = new THREE.Mesh(new THREE.ConeGeometry(w / 2, 0.45, 8, 1, true), mat(c, 0.9, true)); cn.position.y = h - 0.2; cn.castShadow = true; g.add(cn); },
  bbq(g, w, d, h, c) { bx(g, w, 0.85, d, 0, 0, 0, mat(c, 0.5)); bx(g, w * 0.6, 0.3, d * 0.8, 0, 0.85, 0, mat(DARK, 0.4)); },
  car(g, w, d, h, c) { const m = mat(c, 0.35); bx(g, w, h * 0.45, d, 0, 0.18, 0, m); const top = bx(g, w * 0.86, h * 0.4, d * 0.5, 0, 0.18 + h * 0.45, -d * 0.04, mat('#25303a', 0.15)); top.castShadow = true; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 20), mat('#111')); wh.rotation.z = Math.PI / 2; wh.position.set(sx * (w / 2 - 0.1), 0.32, sz * (d / 2 - 0.75)); g.add(wh); } },
  dchair(g, w, d, h, c) { const m = mat(c, 0.7); bx(g, w, 0.04, d, 0, 0.44, 0, m); bx(g, w, h - 0.48, 0.03, 0, 0.48, -d / 2 + 0.015, m); legs(g, w, d, 0.44, mat(DARK), 0.015, 0.03); },
  block(g, w, d, h, c) { bx(g, w, h, d, 0, 0, 0, mat(c, 0.7)); },
};
// type → [name, category, w, d, h, builder, default colour]
const T = {
  sofa3: ['Sofá 3 plazas', 'Salón', 2.10, 0.92, 0.85, 'sofa', '#8e949a'], sofa2: ['Sofá 2 plazas', 'Salón', 1.60, 0.92, 0.85, 'sofa', '#8e949a'],
  chaise: ['Sofá con chaise longue', 'Salón', 2.70, 1.60, 0.85, 'sofaL', '#a59d92'], sillon: ['Sillón', 'Salón', 0.82, 0.85, 0.80, 'chair', '#c9b79c'],
  puf: ['Puf', 'Salón', 0.55, 0.55, 0.42, 'pouf', '#c97f5c'], centro: ['Mesa de centro', 'Salón', 1.10, 0.60, 0.40, 'coffee', WOODC],
  muebletv: ['Mueble de TV', 'Salón', 1.80, 0.42, 0.50, 'cabinet', '#e9e6df'], tv: ['Televisor 55"', 'Salón', 1.23, 0.22, 0.78, 'tv', '#111111'],
  estanteria: ['Estantería', 'Salón', 0.80, 0.35, 1.90, 'shelf', WOODC], alfombra: ['Alfombra', 'Salón', 2.00, 3.00, 0.01, 'rug', '#d8cbb5'],
  lampara: ['Lámpara de pie', 'Salón', 0.40, 0.40, 1.60, 'lamp', '#f2ead8'], planta: ['Planta', 'Salón', 0.50, 0.50, 1.30, 'plant', '#4f7d3a'],
  mesacom: ['Mesa de comedor', 'Comedor', 1.80, 0.90, 0.75, 'table', WOODC], mesared: ['Mesa redonda Ø120', 'Comedor', 1.20, 1.20, 0.75, 'roundTable', WOODC],
  silla: ['Silla', 'Comedor', 0.45, 0.52, 0.85, 'dchair', '#7d7468'], aparador: ['Aparador', 'Comedor', 1.60, 0.45, 0.80, 'cabinet', WOODC],
  cama150: ['Cama 150 × 190', 'Dormitorio', 1.60, 2.05, 1.00, 'bed', '#9aa7b3'], cama135: ['Cama 135 × 190', 'Dormitorio', 1.45, 2.00, 1.00, 'bed', '#9aa7b3'],
  cama90: ['Cama 90 × 190', 'Dormitorio', 1.00, 2.00, 0.90, 'bed', '#b9c4a8'], cuna: ['Cuna', 'Dormitorio', 0.66, 1.26, 0.90, 'crib', '#f0ede6'],
  mesita: ['Mesita de noche', 'Dormitorio', 0.50, 0.40, 0.50, 'cabinet', WOODC], comoda: ['Cómoda', 'Dormitorio', 1.00, 0.50, 0.80, 'cabinet', '#ece9e2'],
  armario: ['Armario exento', 'Dormitorio', 1.00, 0.60, 2.20, 'wardrobe', '#ece9e2'], escritorio: ['Escritorio', 'Dormitorio', 1.20, 0.60, 0.75, 'desk', WOODC],
  sillaof: ['Silla de escritorio', 'Dormitorio', 0.60, 0.60, 1.05, 'officeChair', '#3c3f43'],
  taburete: ['Taburete alto', 'Cocina', 0.40, 0.40, 0.75, 'stool', '#c9b79c'], frigo: ['Frigorífico americano', 'Cocina', 0.91, 0.72, 1.78, 'fridge', '#c9ccd0'],
  mesacoc: ['Mesa de cocina', 'Cocina', 1.20, 0.80, 0.75, 'table', '#f0eee8'], lavadora: ['Lavadora / secadora', 'Cocina', 0.60, 0.60, 0.85, 'appliance', '#f4f4f2'],
  tumbona: ['Tumbona', 'Exterior', 0.70, 1.95, 0.40, 'lounger', '#e8e3d8'], mesaext: ['Mesa exterior', 'Exterior', 1.60, 0.90, 0.75, 'table', '#c8b89c'],
  sofaext: ['Sofá exterior', 'Exterior', 2.00, 0.85, 0.70, 'sofa', '#dcd7cc'], sillonext: ['Sillón exterior', 'Exterior', 0.75, 0.80, 0.70, 'chair', '#dcd7cc'],
  sombrilla: ['Sombrilla', 'Exterior', 2.50, 2.50, 2.40, 'umbrella', '#efe9dc'], barbacoa: ['Barbacoa', 'Exterior', 1.20, 0.60, 1.10, 'bbq', '#5c5f63'],
  coche: ['Coche', 'Exterior', 1.80, 4.50, 1.50, 'car', '#6d7f92'],
  bloque: ['Bloque a medida', 'Otros', 1.00, 1.00, 1.00, 'block', '#c9b79c'],
};

// ───────────────────────── state ─────────────────────────
let S = { items: [], meas: [], fin: { bath: 'marfil', kit: 'marengo', paint: 'Blanco roto', grass: true } };
let sel = null, uid = 1;
const meshes = new Map();       // item id → Group
const undo = [], redo = [];
const snapState = () => JSON.stringify({ items: S.items, meas: S.meas });
function commit() {
  clearTimeout(keyT); keyT = null;   // this commit already includes any pending arrow-key move
  const now = snapState(); if (now === lastSnap) { persist(); return; }
  undo.push(lastSnap); if (undo.length > 80) undo.shift(); redo.length = 0; lastSnap = now; persist(); }
let lastSnap = '';
function persist() {
  try { localStorage.setItem('casa19.v1', JSON.stringify(S)); } catch (e) { }
  window.claude?.hot?.snapshot?.(() => S);
}

function makeItem(t, x, y, lvl, extra = {}) {
  const d = T[t]; return Object.assign({ id: uid++, t, x, y, r: 0, w: d[2], d: d[3], h: d[4], e: t === 'tv' ? 0.52 : 0, c: d[6], l: lvl }, extra);
}
// layouts coming from localStorage, db or a .json file: keep known furniture with sane numbers,
// drop leftovers from older versions (_dist) and give every item a unique id
function cleanItems(arr) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set(), num = (v, def, min = -1e3) => v != null && v !== '' && Number.isFinite(+v) ? Math.max(min, +v) : def;
  let next = Math.max(1, ...arr.map(i => Number.isInteger(i?.id) ? i.id + 1 : 1));
  return arr.filter(i => i && T[i.t]).map(i => {
    const d = T[i.t], it = makeItem(i.t, num(i.x, 2.8), num(i.y, 6), Object.hasOwn(FZ, i.l) ? i.l : 'pb', {
      r: num(i.r, 0), w: num(i.w, d[2], 0.05), d: num(i.d, d[3], 0.05), h: num(i.h, d[4], 0.01), e: num(i.e, 0, 0),
      c: /^#[0-9a-f]{6}$/i.test(i.c) ? i.c : d[6] });
    it.id = Number.isInteger(i.id) && !seen.has(i.id) ? i.id : next++; seen.add(it.id); return it;
  });
}
const cleanMeas = arr => (Array.isArray(arr) ? arr : []).filter(m => m && [m.a, m.b].every(p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))).map(m => ({ a: m.a, b: m.b, l: Object.hasOwn(FZ, m.l) ? m.l : 'pb' }));
function buildItem(it) {
  const old = meshes.get(it.id); if (old) dropObj(G.furn, old);
  const g = new THREE.Group(); const d = T[it.t] || T.bloque;
  B[d[5]](g, it.w, it.d, it.h, it.c); mergeByMaterial(g);
  g.position.set(it.x, FZ[it.l] + 0.024 + it.e, it.y); g.rotation.y = it.r * Math.PI / 180;
  g.userData.id = it.id; g.traverse(o => { o.userData.id = it.id; });
  G.furn.add(g); meshes.set(it.id, g); return g;
}
function rebuildAll() {
  queueMicrotask(pruneMats);
  for (const g of meshes.values()) dropObj(G.furn, g); meshes.clear();
  uid = Math.max(1, ...S.items.map(i => i.id + 1));
  S.items.forEach(buildItem); applyFloor(); select(sel && S.items.find(i => i.id === sel.id) ? sel.id : null); renderMeas();
}

// ───────────────────────── floors / views ─────────────────────────
let floor = 'pb', mode = '3d', cut = true;
function applyFloor() {
  invalidateShadows();
  const lv = { pb: 0, pa: 1, cu: 2, all: 3 }[floor];
  G.pa.visible = lv >= 1; G.cu.visible = lv >= 2;
  for (const g of meshes.values()) { const it = S.items.find(i => i.id === g.userData.id); g.visible = !!it && ({ pb: 0, pa: 1, cu: 2 }[it.l] <= lv); }
  const top = floor === 'all' ? 'cu' : floor;
  const cutOn = cut && floor !== 'all' && mode !== 'walk';
  clipPlane.constant = cutOn ? FZ[top] + CUT : 1000;
  for (const f in capG) capG[f].visible = cutOn && f === top;
  for (const f of ['pb', 'pa', 'cu']) labelsBy[f].forEach(o => o.visible = showLabels && f === top);
  G.meas.children.forEach(o => o.visible = { pb: 0, pa: 1, cu: 2 }[o.userData.l ?? 'pb'] <= lv);
}
let showLabels = true;
function frame(animate = true) {
  invalidate();
  const z = floor === 'all' ? 0 : FZ[floor];
  if (mode === 'plan') {
    ortho.position.set(2.9, z + 40, 7.6); ortho.up.set(0, 0, -1); ortho.lookAt(2.9, z, 7.6); oc.target.set(2.9, z, 7.6); ortho.zoom = 1; resize(); oc.update(); return;
  }
  if (mode === 'walk') return;
  const k = Math.min(1.5, Math.max(1, 1.2 / (persp.aspect || 1)));
  persp.position.set(2.9 - 12.4 * k, z + 17 * k, 7.2 + 15.8 * k); controls.target.set(2.9, z, 7.2); controls.update();
}
function setFloor(f) {
  floor = f; document.querySelectorAll('#floors button').forEach(b => b.classList.toggle('on', b.dataset.f === f));
  if (mode === 'walk') walk.z = FZ[f === 'all' ? 'pb' : f];
  const dz = (f === 'all' ? 0 : FZ[f]) - controls.target.y; controls.target.y += dz; persp.position.y += dz; oc.target.y += dz; ortho.position.y += dz;
  applyFloor(); updateDims();
}
function setMode(m) {
  mode = m; document.querySelectorAll('#views button').forEach(b => b.classList.toggle('on', b.dataset.v === m));
  camera = m === 'plan' ? ortho : persp; controls.enabled = m === '3d'; oc.enabled = m === 'plan';
  $('pad').style.display = m === 'walk' ? 'grid' : 'none'; document.body.dataset.mode = m; if (m === 'walk' && measuring) setMeasuring(false);
  if (m === 'walk') { const f = floor === 'all' ? 'pb' : floor; Object.assign(walk, { x: 2.6, y: f === 'cu' ? 9.0 : 10.6, z: FZ[f], yaw: 0, pitch: -0.05 }); hint(TOUCH ? 'Paseo: arrastra para mirar · usa las flechas para moverte' : 'Paseo: arrastra para mirar · W A S D o flechas para moverte', 4000); }
  else hint('');
  applyFloor(); frame();
}

// walking camera
const walk = { x: 2.6, y: 10.6, z: 0, yaw: 0, pitch: 0, keys: {} };
function walkStep(dt) {
  const k = walk.keys, sp = 1.4 * dt, tr = 1.6 * dt;
  // keyboard (arrows, W A S D) and the on-screen pad (pad:*), kept apart so F, B, L or R don't move the camera
  if (k.ArrowLeft || k.a || k['pad:l']) walk.yaw += tr; if (k.ArrowRight || k.d || k['pad:r']) walk.yaw -= tr;
  let f = 0; if (k.ArrowUp || k.w || k['pad:f']) f += 1; if (k.ArrowDown || k.s || k['pad:b']) f -= 1;
  walk.x += -Math.sin(walk.yaw) * f * sp; walk.y += -Math.cos(walk.yaw) * f * sp;
  persp.position.set(walk.x, walk.z + 1.6, walk.y);
  persp.rotation.set(walk.pitch, walk.yaw, 0, 'YXZ');
}

// ───────────────────────── picking, dragging, measuring ─────────────────────────
const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
function setRay(ev) { const r = renderer.domElement.getBoundingClientRect(); ndc.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); }
function visibleHits(objs) {
  return ray.intersectObjects(objs, true).filter(h => {
    let o = h.object; while (o) { if (!o.visible) return false; o = o.parent; }
    // ignore what the clipping plane hides
    return h.point.y <= clipPlane.constant + 1e-3 || !(Array.isArray(h.object.material) ? h.object.material[0] : h.object.material)?.clippingPlanes?.length;
  });
}
let drag = null, measuring = false, mA = null, preview = null, down = null;
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const snap = v => Math.round(v * 100) / 100;

const ptrs = new Set();
renderer.domElement.addEventListener('pointerdown', ev => {
  ptrs.add(ev.pointerId);
  if (ptrs.size > 1) { if (down) down.multi = true; return; }   // pellizco o dos dedos: no es un toque
  down = { x: ev.clientX, y: ev.clientY, t: performance.now() };
  if (mode === 'walk') { walk.drag = { x: ev.clientX, y: ev.clientY, yaw: walk.yaw, pitch: walk.pitch }; renderer.domElement.setPointerCapture(ev.pointerId); return; }
  if (measuring) return;
  setRay(ev);
  const hit = visibleHits([G.furn])[0];
  if (hit) {
    const id = hit.object.userData.id, it = S.items.find(i => i.id === id); if (!it) return;
    // en táctil, primero se toca para seleccionar y luego se arrastra: así girar la vista no mueve muebles sin querer
    if (ev.pointerType !== 'mouse' && sel?.id !== id) return;
    select(id);
    dragPlane.constant = -(FZ[it.l] + it.e);
    const p = new THREE.Vector3(); ray.ray.intersectPlane(dragPlane, p);
    drag = { it, dx: it.x - p.x, dy: it.y - p.z, moved: false };
    controls.enabled = false; oc.enabled = false; renderer.domElement.setPointerCapture(ev.pointerId);
  }
});
renderer.domElement.addEventListener('pointermove', ev => {
  if (mode === 'walk' && walk.drag) { walk.yaw = walk.drag.yaw - (ev.clientX - walk.drag.x) * 0.005; walk.pitch = Math.max(-1.2, Math.min(1.2, walk.drag.pitch - (ev.clientY - walk.drag.y) * 0.005)); return; }
  if (drag) {
    setRay(ev); const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(dragPlane, p)) return;
    const s = ev.shiftKey ? (v => Math.round(v * 10) / 10) : snap;
    drag.it.x = s(p.x + drag.dx); drag.it.y = s(p.z + drag.dy); drag.moved = true;
    const g = meshes.get(drag.it.id); g.position.x = drag.it.x; g.position.z = drag.it.y; updateDims(); fillSel(true);
    return;
  }
  if (measuring && mA) { setRay(ev); const p = measPoint(ev); if (p) drawPreview(mA, p); }
});
renderer.domElement.addEventListener('pointercancel', ev => { ptrs.delete(ev.pointerId); walk.drag = null; if (down) down.multi = true; });
renderer.domElement.addEventListener('pointerup', ev => {
  ptrs.delete(ev.pointerId);
  if (mode === 'walk') { walk.drag = null; return; }
  const click = down && !down.multi && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) < (ev.pointerType === 'mouse' ? 5 : 12);
  if (drag) { if (drag.moved) commit(); drag = null; invalidateShadows(); controls.enabled = mode === '3d'; oc.enabled = mode === 'plan'; return; }
  if (!click) return;
  if (measuring) {
    setRay(ev); const p = measPoint(ev); if (!p) return;
    if (!mA) { mA = p; drawPreview(p, p); hint(TOUCH ? 'Toca el segundo punto' : 'Haz clic en el segundo punto · Esc para cancelar'); }
    else { S.meas.push({ a: mA.toArray().map(snap3), b: p.toArray().map(snap3), l: floor === 'all' ? 'pb' : floor }); mA = null; clearPreview(); commit(); renderMeas(); hint('Medida guardada · ' + CLIC + ' otro punto para seguir'); }
    return;
  }
  setRay(ev); const h = visibleHits([G.furn])[0];
  if (!h) select(null); else if (ev.pointerType !== 'mouse') select(h.object.userData.id);
});
const snap3 = v => Math.round(v * 1000) / 1000;
function measPoint(ev) {
  const h = visibleHits([structure, G.furn])[0]; if (!h) return null;
  const p = h.point.clone();
  if ((ev.shiftKey || ortho90) && mA) { const d = p.clone().sub(mA), a = [Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)], m = a.indexOf(Math.max(...a)); ['x', 'y', 'z'].forEach((k, i) => { if (i !== m) p[k] = mA[k]; }); }
  return p;
}
// measurement and clearance lines are rebuilt on every drag step: they share the end-point sphere and
// the materials, and dropObj() frees the rest (line geometry, CSS labels)
const DOT = new THREE.SphereGeometry(0.035, 10, 8), lineMats = new Map();
function lineMat(color) {
  if (!lineMats.has(color)) lineMats.set(color, [new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true }), new THREE.MeshBasicMaterial({ color, depthTest: false })]);
  return lineMats.get(color);
}
function lineObj(a, b, color) {
  const g = new THREE.Group(), [lm, dm] = lineMat(color);
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), lm); l.renderOrder = 10; g.add(l);
  for (const p of [a, b]) { const s = new THREE.Mesh(DOT, dm); s.position.copy(p); s.renderOrder = 11; g.add(s); }
  return g;
}
// remove an object built at run time and free what is only its own: geometries (not the shared ones) and CSS labels
function dropObj(parent, o) {
  if (!o) return;
  parent.remove(o);
  o.traverse(c => { if (c.element) c.element.remove(); if (c.geometry && c.geometry !== DOT) c.geometry.dispose(); });
}
function labelObj(text, pos, cls) { const el = document.createElement('div'); el.className = cls; el.textContent = text; const o = new CSS2DObject(el); o.position.copy(pos); return o; }
function drawPreview(a, b) {
  invalidate();
  clearPreview(); preview = lineObj(a, b, '#c2410c');
  preview.add(labelObj(fmt(a.distanceTo(b)) + ' m', a.clone().add(b).multiplyScalar(0.5), 'dim m')); scene.add(preview);
}
function clearPreview() { invalidate(); if (preview) { dropObj(scene, preview); preview = null; } }
function renderMeas() {
  G.meas.children.slice().forEach(o => dropObj(G.meas, o));
  S.meas.forEach((m, i) => {
    const a = new THREE.Vector3(...m.a), b = new THREE.Vector3(...m.b), g = lineObj(a, b, '#c2410c'); g.userData.l = m.l;
    g.add(labelObj(fmt(a.distanceTo(b)) + ' m', a.clone().add(b).multiplyScalar(0.5), 'dim m')); G.meas.add(g);
  });
  $('meaList').innerHTML = S.meas.length ? S.meas.map((m, i) => {
    const a = new THREE.Vector3(...m.a), b = new THREE.Vector3(...m.b), d = b.clone().sub(a);
    return `<div><span><b>${fmt(a.distanceTo(b))} m</b> · ${{ pb: 'P. baja', pa: 'P. alta', cu: 'Cubierta' }[m.l]}<br><small class="note">Δx ${fmt(Math.abs(d.x))} · Δy ${fmt(Math.abs(d.z))} · Δz ${fmt(Math.abs(d.y))}</small></span><button data-i="${i}">Borrar</button></div>`;
  }).join('') : '<p class="note">Aún no hay medidas.</p>';
  applyFloor();
}
$('meaList').addEventListener('click', e => { const i = e.target.dataset?.i; if (i != null) { S.meas.splice(+i, 1); commit(); renderMeas(); } });
$('bMeaClear').onclick = () => { if (S.meas.length) { S.meas = []; commit(); renderMeas(); } };
function setMeasuring(on) {
  measuring = on; mA = null; clearPreview(); $('bMeasure').setAttribute('aria-pressed', on);
  hint(on ? (TOUCH ? 'Medir: toca el primer punto' : 'Medir: haz clic en el primer punto (Mayús = medida recta)') : '');
  $('bOrtho').hidden = !on;
  if (on) { select(null); sheet('closed'); }
}
let ortho90 = false;
$('bMeasure').onclick = () => setMeasuring(!measuring);
$('bOrtho').onclick = () => { ortho90 = !ortho90; $('bOrtho').setAttribute('aria-pressed', ortho90); };

// ───────────────────────── selection, distances ─────────────────────────
let selBox = null;
let selDist = null;   // free distance from the selected item to walls in each direction (not saved)
function footprint(it) {
  const a = it.r * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const hw = (it.w * c + it.d * s) / 2, hd = (it.w * s + it.d * c) / 2; return [it.x - hw, it.y - hd, it.x + hw, it.y + hd];
}
function select(id) {
  sel = id ? S.items.find(i => i.id === id) : null;
  if (selBox) { scene.remove(selBox); selBox.geometry.dispose(); selBox.material.dispose(); selBox = null; }
  if (sel) { selBox = new THREE.BoxHelper(meshes.get(sel.id), '#0b5d63'); scene.add(selBox); showPane('sel'); }
  $('selbar').hidden = !sel;
  if (sel) { $('selName').textContent = T[sel.t][0]; $('selDim').textContent = `${fmt(sel.w)} × ${fmt(sel.d)} m`; }
  fillSel(); updateDims();
}
function updateDims() {
  // called whenever the selected item moves or the selection changes; while dragging, the (costly) shadow map
  // waits for the drop instead of being redrawn on every pointer move
  if (drag) invalidate(); else invalidateShadows();
  G.dims.children.slice().forEach(o => dropObj(G.dims, o));
  if (selBox && sel) selBox.setFromObject(meshes.get(sel.id));
  if (!sel || !meshes.get(sel.id)?.visible) return;
  const [x0, y0, x1, y1] = footprint(sel), cx = (x0 + x1) / 2, cy_ = (y0 + y1) / 2, z = FZ[sel.l] + 0.05, R = OBST[sel.l];
  const cast = (px, py, dx, dy) => {
    let best = 12;
    for (const r of R) {
      if (dx) { if (py <= r[1] || py >= r[3]) continue; const d = dx > 0 ? r[0] - px : px - r[2]; if (d >= -0.005 && d < best) best = d; }
      else { if (px <= r[0] || px >= r[2]) continue; const d = dy > 0 ? r[1] - py : py - r[3]; if (d >= -0.005 && d < best) best = d; }
    }
    return best < 12 ? Math.max(0, best) : null;
  };
  const out = { izq: [x0, cy_, -1, 0], der: [x1, cy_, 1, 0], arr: [cx, y0, 0, -1], aba: [cx, y1, 0, 1] };
  selDist = {};
  for (const [k, [px, py, dx, dy]] of Object.entries(out)) {
    const d = cast(px, py, dx, dy); selDist[k] = d; if (d == null || d < 0.005) continue;
    const a = new THREE.Vector3(px, z, py), b = new THREE.Vector3(px + dx * d, z, py + dy * d), g = lineObj(a, b, '#0b5d63');
    g.add(labelObj(fmt(d), a.clone().add(b).multiplyScalar(0.5), 'dim')); G.dims.add(g);
  }
  fillDistances();
}

// ───────────────────────── side panel ─────────────────────────
function showPane(p) { document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.p === p)); document.querySelectorAll('.pane').forEach(e => e.classList.toggle('on', e.id === 'p-' + p)); }
const aside = document.querySelector('aside');
function sheet(s) { if (MOB.matches) aside.dataset.sheet = s; }
const sheetNow = () => aside.dataset.sheet || 'closed';
$('tabs').onclick = e => {
  const p = e.target.dataset?.p; if (!p) return;
  if (MOB.matches) { const on = e.target.classList.contains('on'); if (sheetNow() === 'closed') sheet('half'); else if (on) { sheet('closed'); return; } }
  showPane(p);
};
$('grip').onclick = () => sheet(sheetNow() === 'closed' ? 'half' : 'closed');
{ // deslizar el asa o las pestañas hacia arriba o abajo cambia el tamaño del panel
  let sy = null;
  for (const el of [$('grip'), $('tabs')]) {
    el.addEventListener('pointerdown', e => { sy = [e.clientX, e.clientY]; });
    el.addEventListener('pointerup', e => {
      if (!sy) return; const dx = e.clientX - sy[0], dy = e.clientY - sy[1]; sy = null;
      if (Math.abs(dy) < 30 || Math.abs(dy) < Math.abs(dx)) return;
      const order = ['closed', 'half', 'full'], i = order.indexOf(sheetNow());
      sheet(order[Math.max(0, Math.min(2, i + (dy < 0 ? 1 : -1)))]);
      el.dataset.swiped = '1'; setTimeout(() => delete el.dataset.swiped, 0);
    });
    el.addEventListener('click', e => { if (el.dataset.swiped) e.stopImmediatePropagation(); }, true);
  }
}
function applyMob() {
  const m = MOB.matches; document.documentElement.classList.toggle('mob', m);
  if (m) { view.append($('floors')); if (!aside.dataset.sheet) aside.dataset.sheet = 'closed'; }
  else { $('views').before($('floors')); delete aside.dataset.sheet; }
}
MOB.addEventListener('change', applyMob); applyMob();
$('selbar').onclick = e => {
  const a = e.target.closest('button')?.dataset.a; if (!a) return;
  ({ l15: () => rotateSel(-15), r15: () => rotateSel(15), r90: () => rotateSel(90), dup: dupSel, del: delSel, x: () => select(null), info: () => { showPane('sel'); sheet('half'); } })[a]();
};
const cats = [...new Set(Object.values(T).map(t => t[1]))];
$('catalog').innerHTML = cats.map(c => `<h2>${c}</h2><div class="cat">${Object.entries(T).filter(([, t]) => t[1] === c).map(([k, t]) => `<button data-t="${k}">${t[0]}<span>${fmt(t[2])} × ${fmt(t[3])} × ${fmt(t[4])} m</span></button>`).join('')}</div>`).join('');
$('catalog').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const t = b.dataset.t;
  const lvl = floor === 'all' ? 'pb' : floor;
  // place at the point of the floor under the centre of the view
  ray.setFromCamera(new THREE.Vector2(0, 0), camera); dragPlane.constant = -FZ[lvl]; const p = new THREE.Vector3();
  let x = 2.8, y = 6; if (ray.ray.intersectPlane(dragPlane, p) && p.x > -4 && p.x < 6 && p.z > -10 && p.z < 19) { x = snap(p.x); y = snap(p.z); }
  if (mode === 'walk') { x = snap(walk.x - Math.sin(walk.yaw) * 1.6); y = snap(walk.y - Math.cos(walk.yaw) * 1.6); }
  const it = makeItem(t, x, y, lvl); S.items.push(it); buildItem(it); applyFloor(); commit(); select(it.id);
  sheet('closed');   // en el móvil, ocultar el panel para ver el mueble recién puesto
};
function fillSel(light) {
  const box = $('selBox');
  if (!sel) { box.innerHTML = '<p class="note">Selecciona un mueble en la vista para ver sus medidas, su posición y la distancia a las paredes.</p>'; return; }
  if (light && box.dataset.id == sel.id) { $('sx').value = fmt(sel.x).replace(',', '.'); $('sy').value = fmt(sel.y).replace(',', '.'); return; }
  box.dataset.id = sel.id;
  const t = T[sel.t];
  box.innerHTML = `<h2>${esc(t[0])}</h2>
  <div class="grid3"><label>Ancho (m)<input id="sw" type="number" step="0.01" min="0.05" value="${sel.w}"></label><label>Fondo (m)<input id="sd" type="number" step="0.01" min="0.05" value="${sel.d}"></label><label>Alto (m)<input id="sh" type="number" step="0.01" min="0.01" value="${sel.h}"></label>
  <label>Posición X (m)<input id="sx" type="number" step="0.01" value="${sel.x}"></label><label>Posición Y (m)<input id="sy" type="number" step="0.01" value="${sel.y}"></label><label>Elevación (m)<input id="se" type="number" step="0.01" min="0" value="${sel.e}"></label>
  <label>Giro (°)<input id="sr" type="number" step="1" value="${sel.r}"></label><label>Color<input id="sc" type="color" value="${sel.c.slice(0, 7)}"></label><label>Planta<select id="sl"><option value="pb">Baja</option><option value="pa">Alta</option><option value="cu">Cubierta</option></select></label></div>
  <div class="row"><button id="bRot">Girar 90°</button><button id="bDup">Duplicar</button><button id="bDel">Borrar</button></div>
  <h2>Distancia libre hasta paredes y armarios</h2><div id="distBox"></div>
  <p class="note">X crece hacia la medianera derecha y Y hacia la calle, con origen en la esquina trasera izquierda de la vivienda.</p>`;
  $('sl').value = sel.l;
  const num = (id, k, min = -99) => { $(id).onchange = () => { const v = parseFloat($(id).value); if (!isFinite(v)) return; sel[k] = Math.max(min, v); buildItem(sel); applyFloor(); select(sel.id); commit(); }; };
  num('sw', 'w', 0.05); num('sd', 'd', 0.05); num('sh', 'h', 0.01); num('sx', 'x'); num('sy', 'y'); num('se', 'e', 0); num('sr', 'r');
  // live colour preview: rebuild only the item, not the panel (that would close the colour picker while dragging)
  $('sc').oninput = () => { sel.c = $('sc').value; buildItem(sel); applyFloor(); updateDims(); };
  $('sc').onchange = () => { commit(); pruneMats(); };
  $('sl').onchange = () => { sel.l = $('sl').value; buildItem(sel); setFloor(sel.l); select(sel.id); commit(); };
  $('bRot').onclick = () => rotateSel(90); $('bDup').onclick = dupSel; $('bDel').onclick = delSel;
  fillDistances();
}
function fillDistances() {
  const b = $('distBox'); if (!b || !sel || !selDist) return;
  const n = { izq: '← Izquierda (−X)', der: '→ Derecha (+X)', arr: '↑ Hacia el jardín (−Y)', aba: '↓ Hacia la calle (+Y)' };
  b.innerHTML = `<table>${Object.entries(selDist).map(([k, v]) => `<tr><td>${n[k]}</td><td class="n">${v == null ? '—' : fmt(v) + ' m'}</td></tr>`).join('')}</table>`;
}
function rotateSel(a) { if (!sel) return; sel.r = ((sel.r + a) % 360 + 360) % 360; buildItem(sel); applyFloor(); select(sel.id); commit(); }
function dupSel() { if (!sel) return; const it = Object.assign({}, sel, { id: uid++, x: snap(sel.x + 0.3), y: snap(sel.y + 0.3) }); S.items.push(it); buildItem(it); applyFloor(); commit(); select(it.id); }
function delSel() { if (!sel) return; dropObj(G.furn, meshes.get(sel.id)); meshes.delete(sel.id); S.items = S.items.filter(i => i !== sel); select(null); commit(); }

addEventListener('keydown', e => {
  if (e.target.closest?.('input,select,textarea')) return;
  if (mode === 'walk') { walk.keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = true; if (e.key.startsWith('Arrow')) e.preventDefault(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); doRedo(); return; }
  if (e.key === 'Escape') { if (measuring) setMeasuring(false); else select(null); return; }
  if (e.key.toLowerCase() === 'm') { setMeasuring(!measuring); return; }
  if (!sel) return;
  const st = e.shiftKey ? 0.1 : 0.01, mv = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
  if (mv) { e.preventDefault(); sel.x = snap(sel.x + mv[0]); sel.y = snap(sel.y + mv[1]); const g = meshes.get(sel.id); g.position.x = sel.x; g.position.z = sel.y; updateDims(); fillSel(true); clearTimeout(keyT); keyT = setTimeout(flushKeyMove, 400); }
  else if (e.key.toLowerCase() === 'r') rotateSel(90);
  else if (e.key.toLowerCase() === 'q') rotateSel(-15);
  else if (e.key.toLowerCase() === 'e') rotateSel(15);
  else if (e.key === 'Delete' || e.key === 'Backspace') delSel();
});
// arrow-key moves are committed as one undo step 0,4 s after the last key, or right before undo/redo
let keyT = null;
function flushKeyMove() { if (keyT == null) return; clearTimeout(keyT); keyT = null; commit(); }
addEventListener('keyup', e => { walk.keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false; });
$('pad').addEventListener('pointerdown', e => { const k = e.target.dataset?.k; if (k) { walk.keys['pad:' + k] = true; e.preventDefault(); } });
for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) $('pad').addEventListener(ev, e => { const k = e.target.dataset?.k; if (k) walk.keys['pad:' + k] = false; });
// a key held while the window loses focus never sends keyup: forget every key so the walk doesn't keep going
const releaseKeys = () => { for (const k in walk.keys) walk.keys[k] = false; walk.drag = null; };
addEventListener('blur', releaseKeys);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseKeys(); });

function restore(snapStr) { const o = JSON.parse(snapStr); S.items = o.items; S.meas = o.meas; lastSnap = snapStr; rebuildAll(); persist(); }
function doUndo() { flushKeyMove(); if (!undo.length) return; redo.push(lastSnap); restore(undo.pop()); }
function doRedo() { flushKeyMove(); if (!redo.length) return; undo.push(lastSnap); restore(redo.pop()); }
$('bUndo').onclick = doUndo; $('bRedo').onclick = doRedo;
$('bHome').onclick = () => frame();
$('bCut').onclick = () => { cut = !cut; $('bCut').setAttribute('aria-pressed', cut); applyFloor(); };
$('bLabels').onclick = () => { showLabels = !showLabels; $('bLabels').setAttribute('aria-pressed', showLabels); applyFloor(); };
$('floors').onclick = e => { const f = e.target.dataset?.f; if (f) setFloor(f); };
$('views').onclick = e => { const v = e.target.dataset?.v; if (v) setMode(v); };

// architect's furniture from the plan
const PRESET = [
  ['sofa3', 3.70, 0.62, 0, 'pb', { w: 1.78, d: 0.88 }], ['sofa3', 5.04, 2.54, -90, 'pb', { w: 2.45, d: 0.90 }], ['sillon', 2.44, 1.98, 90, 'pb'], ['sillon', 2.44, 3.08, 90, 'pb'],
  ['centro', 3.68, 2.55, 90, 'pb', { w: 1.95, d: 1.05 }], ['alfombra', 3.66, 2.38, 90, 'pb', { w: 3.24, d: 2.50 }], ['muebletv', 0.42, 1.64, 90, 'pb', { w: 2.0, d: 0.45 }], ['tv', 0.30, 1.64, 90, 'pb'],
  ['mesacom', 4.48, 5.92, 90, 'pb', { w: 1.90, d: 1.05 }], ['silla', 3.80, 5.30, 90, 'pb'], ['silla', 3.80, 5.92, 90, 'pb'], ['silla', 3.80, 6.54, 90, 'pb'], ['silla', 5.16, 5.30, -90, 'pb'], ['silla', 5.16, 5.92, -90, 'pb'], ['silla', 5.16, 6.54, -90, 'pb'],
  ['taburete', 2.95, 5.35, 0, 'pb'], ['taburete', 2.95, 5.87, 0, 'pb'], ['taburete', 2.95, 6.39, 0, 'pb'],
  ['cama90', 4.54, 12.98, -90, 'pb', { w: 0.90, d: 1.97 }], ['cama90', 4.54, 14.48, -90, 'pb', { w: 0.90, d: 1.97 }], ['mesita', 5.34, 13.72, -90, 'pb', { w: 0.43, d: 0.37 }], ['comoda', 4.45, 11.91, 180, 'pb', { w: 1.27, d: 0.50 }],
  ['cama150', 4.53, 3.32, -90, 'pa', { w: 1.60, d: 1.95 }], ['mesita', 5.31, 2.27, -90, 'pa'], ['mesita', 5.31, 4.36, -90, 'pa'], ['comoda', 4.69, 5.08, 180, 'pa', { w: 1.41, d: 0.52 }],
  ['cama90', 2.11, 6.93, 180, 'pa', { w: 0.90, d: 1.90 }], ['escritorio', 0.50, 6.85, 90, 'pa', { w: 1.30, d: 0.60 }], ['sillaof', 0.95, 6.70, 90, 'pa'],
  ['cama90', 4.55, 14.41, -90, 'pa', { w: 0.90, d: 1.95 }], ['mesita', 5.33, 13.64, -90, 'pa', { w: 0.40, d: 0.40 }],
  ['cama90', 1.18, 14.41, 90, 'pa', { w: 0.90, d: 1.95 }], ['mesita', 0.42, 13.64, 90, 'pa', { w: 0.40, d: 0.40 }],
  ['sillonext', 0.62, 0.75, 20, 'pa', { h: 0.7 }], ['mesaext', 1.62, 0.70, 0, 'pa', { w: 0.75, d: 0.75 }], ['sillonext', 2.62, 0.75, -20, 'pa'],
  ['sofaext', 0.30, -1.30, 0, 'pb', { w: 1.6, d: 0.8 }], ['mesaext', 3.45, -1.10, 0, 'pb', { w: 0.75, d: 0.75, h: 0.45 }], ['sillonext', 2.55, -1.10, 70, 'pb'], ['sillonext', 4.35, -1.10, -70, 'pb'],
  ['mesaext', -2.25, 1.75, 90, 'pb', { w: 1.9, d: 0.85 }], ['silla', -2.80, 1.30, 90, 'pb', { c: '#cdbfa8' }], ['silla', -2.80, 2.20, 90, 'pb', { c: '#cdbfa8' }], ['silla', -1.70, 1.30, -90, 'pb', { c: '#cdbfa8' }], ['silla', -1.70, 2.20, -90, 'pb', { c: '#cdbfa8' }],
  ['tumbona', -2.95, -8.95, 90, 'pb'], ['tumbona', -2.95, -8.05, 90, 'pb'], ['tumbona', -2.95, -7.15, 90, 'pb'],
  ['coche', -2.50, 12.15, 0, 'pb'], ['coche', -2.50, 16.95, 0, 'pb', { c: '#b9bcc0' }],
];
const presetItems = () => PRESET.map(([t, x, y, r, l, ex]) => makeItem(t, x, y, l, Object.assign({ r: (r + 360) % 360 }, ex || {})));
// replaces the current furniture (pressing it twice used to stack two copies); undo brings the old layout back
$('bPreset').onclick = () => { select(null); S.items = presetItems(); rebuildAll(); commit(); hint('Muebles del plano del arquitecto · puedes deshacer con ↶', 3000); };
$('bClear').onclick = () => { if (!S.items.length) return; select(null); S.items = []; rebuildAll(); commit(); hint('Casa vacía · puedes deshacer con ↶', 2500); };

// finishes
const swUpd = [];   // refresh the swatch highlights whenever S.fin changes (load, import, saved layouts)
function swatches(id, opts, key, apply) {
  const el = $(id);
  el.innerHTML = Object.entries(opts).map(([k, c]) => `<button title="${k}" aria-label="${k}" aria-pressed="false" data-k="${k}" style="background:${c}"></button>`).join('') + `<span class="note" style="align-self:center"></span>`;
  const upd = () => {
    if (!Object.hasOwn(opts, S.fin[key])) S.fin[key] = Object.keys(opts)[0];
    el.querySelectorAll('button').forEach(b => { const on = b.dataset.k === S.fin[key]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    el.querySelector('span').textContent = S.fin[key][0].toUpperCase() + S.fin[key].slice(1);
  };
  el.onclick = e => { const k = e.target.dataset?.k; if (!k) return; S.fin[key] = k; apply(); persist(); };
  swUpd.push(upd); upd();
}
function applyFin() {
  invalidate();
  swUpd.forEach(u => u());
  const tex = (t, c, gr) => { const n = tileTex(c, gr, 2); t.image = n.image; t.needsUpdate = true; n.dispose(); };
  tex(texBath, TILE[S.fin.bath], S.fin.bath === 'marfil' ? '#d9d2c4' : '#a5a29d');
  tex(texKit, TILE[S.fin.kit], S.fin.kit === 'marengo' ? '#4a4c50' : '#8a7c70');
  M.paint.color.set(PAINTS[S.fin.paint]);
  M.grass.map = S.fin.grass ? texGrass : null; M.grass.color.set(S.fin.grass ? '#ffffff' : '#b7a98f'); M.grass.needsUpdate = true;
  $('cGrass').checked = S.fin.grass;
}
$('cGrass').onchange = () => { S.fin.grass = $('cGrass').checked; applyFin(); persist(); };

// surfaces table
function fillSurfaces() {
  // [estancia, superficie útil del plano, estancias del modelo que la forman, nota]
  // Dormitorios 3 y 4: la tabla del plano da 8,14 al 3 y 9,23 al 4, pero en el dibujo el 4 (izquierda)
  // es el que pierde la esquina de la bañera del baño 2: tiene el mismo ancho que el 3 y menos fondo útil.
  // Las dos cifras están cruzadas en la tabla, así que aquí se muestran ya intercambiadas.
  const m = {}; for (const f of ['pb', 'pa']) D.rooms[f].forEach(r => m[r.n] = r.a);
  const X = '*';
  const rows = [
    ['Planta baja', [['Salón-cocina', 46.12], ['Vestíbulo', 5.15], ['Escalera', 3.64], ['Salón-cocina + vestíbulo + escalera', 54.91, ['Salón-cocina + vestíbulo + escalera'], 'sum'],
      ['Lavadero', 3.06, ['Lavadero']], ['Distribuidor', 2.17, ['Distribuidor']], ['Dormitorio', 11.81, ['Dormitorio PB']], ['Baño', 4.00, ['Baño PB']]], 75.95],
    ['Planta alta', [['Dormitorio 1 + vestidor', 17.04, ['Dormitorio 1', 'Vestidor']], ['Baño 1', 6.98, ['Baño 1']], ['Dormitorio 2', 9.02, ['Dormitorio 2']],
      ['Dormitorio 3' + X, 9.23, ['Dormitorio 3']], ['Dormitorio 4' + X, 8.14, ['Dormitorio 4']], ['Baño 2', 4.34, ['Baño 2']],
      ['Pasillo', 7.19], ['Escalera', 5.57], ['Pasillo + escalera', 12.76, ['Pasillo + escalera'], 'sum']], 67.51],
    ['Cubierta', [['Escalera (casetón)', 6.20]], 6.20]];
  const pct = (a, b) => { const p = (a / b - 1) * 100; return (p > 0 ? '+' : '') + p.toFixed(1).replace('.', ',') + ' %'; };
  const tbl = rs => `<table><tr><th>Estancia</th><th class="n">Plano</th><th class="n">Modelo</th><th class="n">Dif.</th></tr>${rs.map(([a, v, ks, kind]) => {
    const mv = ks ? ks.reduce((s, k) => s + (m[k] || 0), 0) : null;
    const st = kind === 'sum' ? ' style="font-style:italic"' : '';
    return `<tr${st}><td>${a}</td><td class="n">${fmt(v)}</td><td class="n">${mv == null ? '' : fmt(mv)}</td><td class="n">${mv == null ? '' : pct(mv, v)}</td></tr>`;
  }).join('')}</table>`;
  const tot = f => D.rooms[f].reduce((s, r) => s + r.a, 0);
  $('supBox').innerHTML = `<p class="big">149,66 m²</p><p class="note">Superficie útil total según el plano (construida: 173,78 m²). Parcela de 292,50 m², solárium de 61,22 m², jardín trasero de 124,52 m² y delantero de 60,90 m².</p>` +
    rows.map(([n, rs, t]) => `<h2>${n} · ${fmt(t)} m²</h2>${tbl(rs)}`).join('') +
    `<p class="note">Valores en m². «Modelo» es el suelo medido en el modelo entre caras de tabique, con los armarios empotrados incluidos (planta baja ${fmt(tot('pb'))} m², planta alta ${fmt(tot('pa'))} m²). Sale un 0–6 % mayor que en el plano porque las superficies útiles se miden con el yeso y el alicatado puestos. El modelo no separa el vestíbulo y la escalera del salón ni el pasillo de la escalera, así que se comparan sumados (en cursiva).</p>` +
    `<p class="note">* En la tabla del plano las cifras de los dormitorios 3 y 4 están cruzadas: pone 8,14 m² al 3 y 9,23 m² al 4. Los dos miden 2,63 m de ancho, pero el 4 (el de la izquierda, junto al baño 2) pierde la esquina de la bañera, así que es el pequeño. Aquí se muestran ya intercambiadas; con ellas los dos quedan un 2,5 % por encima, como el resto.</p>`;
}

// ───────────────────────── saving & downloads ─────────────────────────
let db = null, dl = null;
async function listSaved() {
  if (!db) return;
  try {
    const snap = await db.collection('distribuciones').get();
    const docs = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.updated || 0) - (a.updated || 0));
    $('savList').innerHTML = docs.length ? docs.map(d => `<div><span><b></b><br><small class="note"></small></span><span class="row" style="margin:0"><button data-load="${esc(d.id)}">Abrir</button><button data-del="${esc(d.id)}">Borrar</button></span></div>`).join('') : '<p class="note">Todavía no hay distribuciones guardadas.</p>';
    [...$('savList').children].forEach((el, i) => { if (!docs[i]) return; el.querySelector('b').textContent = docs[i].name || docs[i].id; el.querySelector('small').textContent = `${(docs[i].items || []).length} muebles · ${new Date(docs[i].updated || 0).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}`; });
    listSaved.docs = docs;
  } catch (e) { $('savNote').textContent = 'No se ha podido leer la lista de distribuciones guardadas.'; }
}
$('bSave').onclick = async () => {
  const name = $('iName').value.trim() || 'Distribución ' + new Date().toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
  if (!db) { $('savNote').textContent = 'Guardar con nombre no está disponible aquí; los cambios siguen guardándose en este navegador y puedes descargar la distribución (.json).'; return; }
  const slug = slugOf(name) || 'd' + Date.now();
  // same name as a saved layout: ask with the button itself before replacing it
  const prev = (listSaved.docs || []).find(x => x.name === name) || (listSaved.docs || []).find(x => x.id === slug);
  const id = prev ? prev.id : slug;   // replacing keeps the old id, so no duplicate entry
  if (prev && $('bSave').dataset.confirm !== id) {
    $('bSave').dataset.confirm = id; $('bSave').textContent = '¿Sustituir?';
    $('savNote').textContent = `Ya hay una distribución guardada como «${prev.name || id}». Pulsa «¿Sustituir?» para cambiarla por la actual.`; return;
  }
  resetSaveBtn();
  try { await db.doc('distribuciones/' + id).set({ name, items: S.items, meas: S.meas, fin: S.fin, updated: Date.now() }); $('iName').value = ''; $('savNote').textContent = `Guardada «${name}».`; listSaved(); }
  catch (e) { $('savNote').textContent = 'No se ha podido guardar: ' + (e.message || e.code || 'error'); }
};
function slugOf(name) {   // «Salón en L» → salon-en-l
  return name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}
function resetSaveBtn() { delete $('bSave').dataset.confirm; $('bSave').textContent = 'Guardar'; }
$('iName').addEventListener('input', resetSaveBtn);
$('savList').onclick = async e => {
  const l = e.target.dataset?.load, d = e.target.dataset?.del;
  if (l) { const doc = (listSaved.docs || []).find(x => x.id === l); if (doc) { select(null); S.items = cleanItems(JSON.parse(JSON.stringify(doc.items || []))); S.meas = cleanMeas(JSON.parse(JSON.stringify(doc.meas || []))); if (doc.fin) { S.fin = Object.assign(S.fin, doc.fin); applyFin(); } rebuildAll(); commit(); $('savNote').textContent = `Abierta «${doc.name}».`; } }
  if (d) {
    const b = e.target;
    if (b.textContent !== '¿Seguro?') { b.textContent = '¿Seguro?'; setTimeout(() => { if (b.isConnected) b.textContent = 'Borrar'; }, 4000); return; }
    try { await db.doc('distribuciones/' + d).delete(); listSaved(); } catch (er) { $('savNote').textContent = 'No se ha podido borrar: ' + (er.message || er.code || 'error'); }
  }
};
async function save(filename, data) {
  if (!dl) { $('dlNote').textContent = 'Las descargas no están disponibles en esta vista. Abre el modelo en claude.ai para descargar.'; return; }
  try { await dl.save({ filename, data }); $('dlNote').textContent = ''; }
  catch (e) { $('dlNote').textContent = e.code === 'declined' ? 'Descarga cancelada.' : 'No se ha podido descargar (' + (e.code || 'error') + ').'; }
}
$('dJson').onclick = () => save('casa19-distribucion.json', JSON.stringify({ items: S.items, meas: S.meas, fin: S.fin }, null, 1));
$('dCsv').onclick = () => {
  const rows = [['Mueble', 'Planta', 'Ancho (m)', 'Fondo (m)', 'Alto (m)', 'X (m)', 'Y (m)', 'Giro (°)']].concat(S.items.map(i => [T[i.t][0], { pb: 'Baja', pa: 'Alta', cu: 'Cubierta' }[i.l], i.w, i.d, i.h, i.x, i.y, i.r]));
  save('casa19-muebles.csv', '\ufeff' + rows.map(r => r.map(v => typeof v === 'number' ? String(v).replace('.', ',') : '"' + String(v).replace(/"/g, '""') + '"').join(';')).join('\r\n'));
};
$('dPng').onclick = () => { renderer.render(scene, camera); renderer.domElement.toBlob(b => b && save('casa19-vista.png', b), 'image/png'); };
// what goes into the .glb/.obj: every level and the furniture, all visible, without labels or section caps
// (the caps only make sense with «Paredes bajas» on screen)
function exportRoot() {
  const root = new THREE.Group(); root.name = 'Casa19';
  for (const g of [G.ext, G.pb, G.pa, G.cu, G.furn]) { const c = g.clone(true); const rm = []; c.traverse(o => { if (o.isCSS2DObject || o.userData.noExport) rm.push(o); }); rm.forEach(o => o.parent?.remove(o)); root.add(c); }
  root.traverse(o => { o.visible = true; });
  return root;
}
$('dGlb').onclick = async () => {
  $('dlNote').textContent = 'Preparando el modelo 3D…';
  try {
    const [{ GLTFExporter }, { OBJExporter }] = await Promise.all([import('three/addons/exporters/GLTFExporter.js'), import('three/addons/exporters/OBJExporter.js')]);
    const root = exportRoot();
    const glb = await new GLTFExporter().parseAsync(root, { binary: true });
    const obj = new OBJExporter().parse(root);
    const readme = 'Casa 19 · La Atalaya\r\nUnidades: metros. Eje Y hacia arriba. Origen: esquina trasera izquierda de la vivienda en planta baja.\r\ncasa19.glb incluye colores y texturas; casa19.obj solo la geometría.\r\n';
    save('casa19-modelo-3d.zip', zip([['casa19.glb', new Uint8Array(glb)], ['casa19.obj', new TextEncoder().encode(obj)], ['LEEME.txt', new TextEncoder().encode(readme)]]));
  } catch (e) { $('dlNote').textContent = 'No se ha podido generar el modelo: ' + e.message; }
};
// minimal ZIP writer (stored, no compression)
function zip(files) {
  const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const parts = [], cen = []; let off = 0;
  for (const [name, data] of files) {
    const nb = new TextEncoder().encode(name), c = crc(data), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, c, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
    parts.push(new Uint8Array(h.buffer), nb, data);
    const e = new DataView(new ArrayBuffer(46)); e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint32(16, c, true); e.setUint32(20, data.length, true); e.setUint32(24, data.length, true); e.setUint16(28, nb.length, true); e.setUint32(42, off, true);
    cen.push(new Uint8Array(e.buffer), nb); off += 30 + nb.length + data.length;
  }
  const cs = cen.reduce((s, a) => s + a.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cs, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...cen, new Uint8Array(end.buffer)]);
}
$('fImport').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const o = JSON.parse(await f.text()); if (!Array.isArray(o.items)) throw 0; select(null); S.items = cleanItems(o.items); S.meas = cleanMeas(o.meas); if (o.fin) Object.assign(S.fin, o.fin); applyFin(); rebuildAll(); commit(); $('savNote').textContent = 'Distribución importada.'; }
  catch (er) { $('savNote').textContent = 'Ese archivo no es una distribución válida.'; }
  e.target.value = '';
};

// ───────────────────────── render loop ─────────────────────────
function resize() {
  invalidate();
  const w = view.clientWidth, h = view.clientHeight; renderer.setSize(w, h); labelR.setSize(w, h);
  persp.aspect = w / h; persp.updateProjectionMatrix();
  const span = 19; const a = w / h; ortho.left = -span * a / 2; ortho.right = span * a / 2; ortho.top = span / 2; ortho.bottom = -span / 2; ortho.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(view);
let last = performance.now();
// any interaction with the page may change what is on screen: draw a couple of frames after it
for (const ev of ['pointerdown', 'pointerup', 'wheel', 'keydown', 'keyup', 'click', 'input', 'change']) addEventListener(ev, () => invalidate(), { capture: true, passive: true });
addEventListener('pointermove', e => { if (e.buttons || measuring) invalidate(); }, { capture: true, passive: true });
renderer.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (mode === 'walk') { walkStep(dt); if (Object.values(walk.keys).some(Boolean) || walk.drag) invalidate(1); }
  else if ((mode === '3d' ? controls : oc).update()) invalidate(1);   // true while the camera moves (also while damping)
  if (redraw <= 0) return;
  redraw--;
  renderer.render(scene, camera); labelR.render(scene, camera);
});

// ───────────────────────── boot ─────────────────────────
buildExterior(); buildHouse(); buildFixtures(); collectObstacles(); fillSurfaces();
for (const f of ['pb', 'pa', 'cu']) {
  capG[f] = new THREE.Group(); Object.assign(capG[f].userData, { noExport: true, keepApart: true }); G[f].add(capG[f]);
  for (const [x0, y0, x1, y1, m] of CAPS[f]) addFlat(capG[f], rectPts(x0, y0, x1, y1), FZ[f] + CUT, M[m]).receiveShadow = false;
  mergeByMaterial(G[f]); mergeByMaterial(capG[f]);
}
mergeByMaterial(G.ext);
swatches('swBath', { marfil: TILE.marfil, ceniza: TILE.ceniza }, 'bath', applyFin);
swatches('swKit', { marengo: TILE.marengo, taupe: TILE.taupe }, 'kit', applyFin);
swatches('swPaint', PAINTS, 'paint', applyFin);
$('loading').remove();
function start(hot) {
  let saved = hot && hot.items ? hot : null;
  if (!saved) { try { saved = JSON.parse(localStorage.getItem('casa19.v1') || 'null'); } catch (e) { } }
  if (saved && Array.isArray(saved.items)) { S.items = cleanItems(saved.items); S.meas = cleanMeas(saved.meas); Object.assign(S.fin, saved.fin || {}); }
  // the pool grew to 6 × 3: move the architect's sunbeds (old positions) away from the coping
  if (saved) S.items.forEach(i => { if (i.t === 'tumbona' && i.l === 'pb' && (Math.abs(i.x + 2.30) < 0.01 || Math.abs(i.x + 2.55) < 0.01) && [-8.95, -8.05, -7.15].some(y => Math.abs(i.y - y) < 0.01)) i.x = -2.95; });
  if (!(saved && Array.isArray(saved.items))) S.items = presetItems();
  applyFin(); rebuildAll(); lastSnap = snapState(); persist(); resize(); frame();
}
// only when served locally: hooks for checking the page from the browser console (python -m http.server)
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__c19 = { renderer, scene, G, M, meshes, exportRoot, walk, slugOf, cleanItems, matCache, get S() { return S; } };
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? null);
(async () => {
  try { db = await window.claude?.use?.('db'); } catch (e) { db = null; }
  try { dl = await window.claude?.use?.('downloads'); } catch (e) { dl = null; }
  if (db) listSaved(); else $('savNote').textContent = 'Los cambios se guardan solos en este navegador. Descarga la distribución (.json) para llevarla a otro dispositivo.';
  if (!dl) $('dlNote').textContent = 'Las descargas solo están disponibles al abrir el modelo en claude.ai.';
})();
}
