// Casa 19 · the house, the plot and the fixed fittings, built from data.js (plan coordinates: x right, y towards
// the street, metres; three.js: X = x, Z = y, Y up). buildScene() builds everything once and merges it.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import D from './data.js';
import { M } from './materials.js';
import { fmt, esc } from './logic.js';

export const H = D.H, SLAB = D.slab, WH = H - SLAB;              // floor-to-floor 3,00 · slab 0,30 · clear height 2,70
export const FZ = { pb: 0, pa: H, cu: 2 * H };
export const CUT = 1.2;   // height of the cut in «Paredes bajas»

// geometry helpers — plan (x, y) → three (x, z = y), up = Y
export function boxGeo(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]); }
  return g;
}
export function addBox(parent, x0, y0, x1, y1, z0, z1, mat, shadow = true) {
  const w = x1 - x0, d = y1 - y0, h = z1 - z0;
  if (w <= 0.001 || d <= 0.001 || h <= 0.001) return null;
  const m = new THREE.Mesh(boxGeo(w, h, d), mat);
  m.position.set((x0 + x1) / 2, (z0 + z1) / 2, (y0 + y1) / 2);
  m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
function shapeOf(pts) { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1])); return s; }
export const rectPts = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export function addFlat(parent, pts, z, mat, holes = []) {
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
export function mergeByMaterial(root) {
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
    const mesh = new THREE.Mesh(geo, b.mt); mesh.name = b.mt.name || ''; mesh.castShadow = b.cast; mesh.receiveShadow = b.recv; mesh.renderOrder = b.order;
    root.add(mesh);
  }
  for (const b of buckets.values()) for (const [g] of b.pieces) g.dispose();
  return root;
}

// ───────────────────────── groups ─────────────────────────
export const G = { pb: new THREE.Group(), pa: new THREE.Group(), cu: new THREE.Group(), ext: new THREE.Group(), furn: new THREE.Group(), meas: new THREE.Group(), dims: new THREE.Group() };
export const structure = new THREE.Group(); structure.add(G.pb, G.pa, G.cu, G.ext);
export const labelsBy = { pb: [], pa: [], cu: [] };
export const capG = {};   // solid section caps shown at the cut height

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
export const CAPS = { pb: [], pa: [], cu: [] };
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
export const OBST = { pb: [], pa: [], cu: [] };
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

// build the whole static scene once: plot, house, fittings, obstacles for clearances, section caps; then merge it
export function buildScene() {
  buildExterior(); buildHouse(); buildFixtures(); collectObstacles();
  for (const f of ['pb', 'pa', 'cu']) {
    capG[f] = new THREE.Group(); Object.assign(capG[f].userData, { noExport: true, keepApart: true }); G[f].add(capG[f]);
    for (const [x0, y0, x1, y1, m] of CAPS[f]) addFlat(capG[f], rectPts(x0, y0, x1, y1), FZ[f] + CUT, M[m]).receiveShadow = false;
    mergeByMaterial(G[f]); mergeByMaterial(capG[f]);
  }
  mergeByMaterial(G.ext);
}
