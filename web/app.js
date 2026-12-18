import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import D from './data.js';
import { M, PAINTS, TILE, tileTex, texBath, texKit, texGrass, clipPlane } from './materials.js';
import { FZ, CUT, G, structure, labelsBy, capG, OBST, buildScene } from './house.js';
import { T, PRESET } from './catalog.js';
import { furnitureGroup, pruneMats as pruneFurnMats, matCache } from './furniture.js';
import { fmt, esc, snap, snap3, slugOf, footprint, clearances, magnet, otherRects, findClashes, cleanItems as cleanItemsOf, cleanMeas as cleanMeasOf, migrateItems, zip, deflateRaw } from './logic.js';

{
// ───────────────────────── basics ─────────────────────────
const $ = id => document.getElementById(id);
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


// ───────────────────────── state ─────────────────────────
let S = { items: [], meas: [], fin: { bath: 'marfil', kit: 'marengo', paint: 'Blanco roto', grass: true } };
let sel = null, uid = 1;
const meshes = new Map();       // item id → Group
const undo = [], redo = [];
const snapState = () => JSON.stringify({ items: S.items, meas: S.meas, fin: S.fin });
// ↶ / ↷ greyed out when there is nothing to undo or redo
const undoBtns = () => { $('bUndo').disabled = !undo.length && keyT == null; $('bRedo').disabled = !redo.length; };
function commit() {
  clearTimeout(keyT); keyT = null;   // this commit already includes any pending arrow-key move
  const now = snapState(); if (now === lastSnap) { persist(); undoBtns(); return; }
  undo.push(lastSnap); if (undo.length > 80) undo.shift(); redo.length = 0; lastSnap = now; persist(); undoBtns(); }
let lastSnap = '';
function persist() {
  try { localStorage.setItem('casa19.v1', JSON.stringify(S)); } catch (e) { }
  window.claude?.hot?.snapshot?.(() => S);
}

function makeItem(t, x, y, lvl, extra = {}) {
  const d = T[t]; return Object.assign({ id: uid++, t, x, y, r: 0, w: d[2], d: d[3], h: d[4], e: t === 'tv' ? 0.52 : 0, c: d[6], l: lvl }, extra);
}
const cleanItems = arr => cleanItemsOf(arr, T, FZ);
const cleanMeas = arr => cleanMeasOf(arr, FZ);
const pruneMats = () => pruneFurnMats();
function buildItem(it) {
  const old = meshes.get(it.id); if (old) dropObj(G.furn, old);
  const g = furnitureGroup(it);
  g.position.set(it.x, FZ[it.l] + 0.024 + it.e, it.y); g.rotation.y = it.r * Math.PI / 180;
  g.name = `${T[it.t][0]} ${it.id}`; g.userData.id = it.id; g.traverse(o => { o.userData.id = it.id; });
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
  applyPlanAids();
  G.meas.children.forEach(o => o.visible = { pb: 0, pa: 1, cu: 2 }[o.userData.l ?? 'pb'] <= lv);
  showClashes();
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
  floor = f; document.querySelectorAll('#floors button').forEach(b => { const on = b.dataset.f === f; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  if (mode === 'walk') walk.z = FZ[f === 'all' ? 'pb' : f];
  const dz = (f === 'all' ? 0 : FZ[f]) - controls.target.y; controls.target.y += dz; persp.position.y += dz; oc.target.y += dz; ortho.position.y += dz;
  applyFloor(); updateDims();
}
function setMode(m) {
  mode = m; document.querySelectorAll('#views button').forEach(b => { const on = b.dataset.v === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  camera = m === 'plan' ? ortho : persp; controls.enabled = m === '3d'; oc.enabled = m === 'plan';
  $('pad').style.display = m === 'walk' ? 'grid' : 'none'; document.body.dataset.mode = m; if (m === 'walk' && measuring) setMeasuring(false);
  if (m === 'walk') { const f = floor === 'all' ? 'pb' : floor; Object.assign(walk, { x: 2.6, y: f === 'cu' ? 9.0 : 10.6, z: FZ[f], yaw: 0, pitch: -0.05 }); hint(TOUCH ? 'Paseo: arrastra para mirar · usa las flechas para moverte' : 'Paseo: arrastra para mirar · W/S o ↑/↓ para avanzar, A/D para el paso lateral y ←/→ para girar', 4000); }
  else hint('');
  applyFloor(); frame();
}

// walking camera
const WALK_R = 0.22;   // body radius
const walkObst = {};
function walkFree(f, x, y) {
  if (!walkObst[f]) { const doors = new Set(D.floors[f].o.filter(o => !(o.s > 0)).map(o => o.b)); walkObst[f] = OBST[f].filter(r => !doors.has(r)); }
  // already inside something (e.g. placed there when switching floors): let them walk out
  const hit = (px, py) => walkObst[f].some(r => px > r[0] - WALK_R && px < r[2] + WALK_R && py > r[1] - WALK_R && py < r[3] + WALK_R);
  return !hit(x, y) || hit(walk.x, walk.y);
}
const walk = { x: 2.6, y: 10.6, z: 0, yaw: 0, pitch: 0, keys: {} };
function walkStep(dt) {
  const k = walk.keys, sp = 1.4 * dt, tr = 1.6 * dt;
  // keyboard and the on-screen pad (pad:*), kept apart so F, B, L or R don't move the camera:
  // arrows ← → and the pad turn, A / D step sideways, W S ↑ ↓ go forward and back
  if (k.ArrowLeft || k['pad:l']) walk.yaw += tr; if (k.ArrowRight || k['pad:r']) walk.yaw -= tr;
  let f = 0; if (k.ArrowUp || k.w || k['pad:f']) f += 1; if (k.ArrowDown || k.s || k['pad:b']) f -= 1;
  let st = 0; if (k.d) st += 1; if (k.a) st -= 1;
  const sn = Math.sin(walk.yaw), cs = Math.cos(walk.yaw);
  const mx = (-sn * f + cs * st) * sp, my = (-cs * f - sn * st) * sp;
  // walls, built-ins and windows stop you (doors and glass doors let you through); each axis on its own, so you slide along walls
  const lvl = floor === 'all' ? 'pb' : floor;
  if (mx && walkFree(lvl, walk.x + mx, walk.y)) walk.x += mx;
  if (my && walkFree(lvl, walk.x, walk.y + my)) walk.y += my;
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
let magnetOn = true;
let drag = null, measuring = false, mA = null, preview = null, down = null;
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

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
    // imán: a side within 5 cm of a wall, a built-in or another piece of furniture sticks to it (Shift or Alt: free)
    if (magnetOn && !ev.shiftKey && !ev.altKey) {
      const m = magnet(footprint(drag.it), OBST[drag.it.l].concat(otherRects(drag.it, S.items, T)));
      drag.it.x = snap3(drag.it.x + m.dx); drag.it.y = snap3(drag.it.y + m.dy);
    }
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
let selFurn = null;   // the same, to the nearest other piece of furniture
// Clashes: furniture cutting into walls, built-ins or other furniture gets a red outline on the floor
let clashes = new Map();
const clashG = new THREE.Group(); scene.add(clashG);
function showClashes() {
  clashes = findClashes(S.items, OBST, T);
  clashG.children.slice().forEach(o => dropObj(clashG, o));
  const lm = lineMat('#dc2626')[0];
  for (const id of clashes.keys()) {
    const it = S.items.find(i => i.id === id), g = meshes.get(id); if (!it || !g?.visible) continue;
    const [x0, y0, x1, y1] = footprint(it), z = FZ[it.l] + 0.03;
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]].map(([x, y]) => new THREE.Vector3(x, z, y))), lm);
    l.renderOrder = 10; clashG.add(l);
  }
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
  showClashes();
  if (selBox && sel) { selBox.setFromObject(meshes.get(sel.id)); selBox.material.color.set(clashes.has(sel.id) ? '#dc2626' : '#0b5d63'); }
  if (!sel || !meshes.get(sel.id)?.visible) { selFurn = null; return; }
  const [x0, y0, x1, y1] = footprint(sel), cx = (x0 + x1) / 2, cy_ = (y0 + y1) / 2, z = FZ[sel.l] + 0.05;
  selDist = clearances([x0, y0, x1, y1], OBST[sel.l]);
  selFurn = clearances([x0, y0, x1, y1], otherRects(sel, S.items, T));
  const from = { izq: [x0, cy_, -1, 0], der: [x1, cy_, 1, 0], arr: [cx, y0, 0, -1], aba: [cx, y1, 0, 1] };
  for (const [k, [px, py, dx, dy]] of Object.entries(from)) {
    const d = selDist[k]; if (d == null || d < 0.005) continue;
    const a = new THREE.Vector3(px, z, py), b = new THREE.Vector3(px + dx * d, z, py + dy * d), g = lineObj(a, b, '#0b5d63');
    g.add(labelObj(fmt(d), a.clone().add(b).multiplyScalar(0.5), 'dim')); G.dims.add(g);
  }
  fillDistances();
}

// ───────────────────────── side panel ─────────────────────────
function showPane(p) { document.querySelectorAll('#tabs button').forEach(b => { const on = b.dataset.p === p; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }); document.querySelectorAll('.pane').forEach(e => e.classList.toggle('on', e.id === 'p-' + p)); }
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
  <h2>Distancia libre</h2><div id="distBox"></div>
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
  const v = d => d == null ? '—' : fmt(d) + ' m';
  const cl = clashes.get(sel.id) || [], names = [...new Set(cl.map(c => c.kind === 'pared' ? 'una pared o un mueble fijo' : T[S.items.find(i => i.id === c.id)?.t]?.[0]?.toLowerCase()).filter(Boolean))];
  b.innerHTML = (names.length ? `<p class="warn">Se mete en ${esc(names.join(', ').replace(/, ([^,]*)$/, ' y $1'))}.</p>` : '') +
    `<table><tr><th></th><th class="n">Paredes</th><th class="n">Muebles</th></tr>${Object.keys(n).map(k => `<tr><td>${n[k]}</td><td class="n">${v(selDist[k])}</td><td class="n">${v(selFurn?.[k])}</td></tr>`).join('')}</table>`;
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
  if (mv) { e.preventDefault(); sel.x = snap(sel.x + mv[0]); sel.y = snap(sel.y + mv[1]); const g = meshes.get(sel.id); g.position.x = sel.x; g.position.z = sel.y; updateDims(); fillSel(true); clearTimeout(keyT); keyT = setTimeout(flushKeyMove, 400); undoBtns(); }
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

function restore(snapStr) {
  const o = JSON.parse(snapStr); S.items = o.items; S.meas = o.meas; lastSnap = snapStr;
  if (o.fin && JSON.stringify(o.fin) !== JSON.stringify(S.fin)) { S.fin = o.fin; applyFin(); }
  rebuildAll(); persist(); undoBtns();
}
function doUndo() { flushKeyMove(); if (!undo.length) return; redo.push(lastSnap); restore(undo.pop()); }
function doRedo() { flushKeyMove(); if (!redo.length) return; undo.push(lastSnap); restore(redo.pop()); }
$('bUndo').onclick = doUndo; $('bRedo').onclick = doRedo;
$('bHome').onclick = () => frame();
$('bMagnet').onclick = () => { magnetOn = !magnetOn; $('bMagnet').setAttribute('aria-pressed', magnetOn); };
$('bCut').onclick = () => { cut = !cut; $('bCut').setAttribute('aria-pressed', cut); applyFloor(); };
$('bLabels').onclick = () => { showLabels = !showLabels; $('bLabels').setAttribute('aria-pressed', showLabels); applyFloor(); };
$('floors').onclick = e => { const f = e.target.dataset?.f; if (f) setFloor(f); };
$('views').onclick = e => { const v = e.target.dataset?.v; if (v) setMode(v); };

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
  el.onclick = e => { const k = e.target.dataset?.k; if (!k || S.fin[key] === k) return; S.fin = Object.assign({}, S.fin, { [key]: k }); apply(); commit(); };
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
$('cGrass').onchange = () => { S.fin = Object.assign({}, S.fin, { grass: $('cGrass').checked }); applyFin(); commit(); };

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
  for (const [g, name] of [[G.ext, 'Exterior'], [G.pb, 'Planta baja'], [G.pa, 'Planta alta'], [G.cu, 'Cubierta'], [G.furn, 'Muebles']]) { const c = g.clone(true); c.name = name; const rm = []; c.traverse(o => { if (o.isCSS2DObject || o.userData.noExport) rm.push(o); }); rm.forEach(o => o.parent?.remove(o)); root.add(c); }
  root.traverse(o => { o.visible = true; });
  return root;
}
// .mtl for the .obj: one entry per material name the OBJ exporter writes (usemtl <name>), with its colour,
// roughness as specular exponent and opacity. Textures stay in the .glb.
function mtlOf(root) {
  const seen = new Map();
  root.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) if (m && !seen.has(m.name)) seen.set(m.name, m); });
  const f = v => v.toFixed(4);
  return [...seen].map(([name, m]) => {
    const c = m.color || { r: 1, g: 1, b: 1 }, op = m.transparent ? m.opacity : 1, ns = Math.round((1 - (m.roughness ?? 0.8)) ** 2 * 900 + 10);
    return `newmtl ${name}\nKd ${f(c.r)} ${f(c.g)} ${f(c.b)}\nKa 0 0 0\nKs 0.04 0.04 0.04\nNs ${ns}\nd ${f(op)}\nillum 2\n`;
  }).join('\n');
}
$('dGlb').onclick = async () => {
  $('dlNote').textContent = 'Preparando el modelo 3D…';
  try {
    const [{ GLTFExporter }, { OBJExporter }] = await Promise.all([import('three/addons/exporters/GLTFExporter.js'), import('three/addons/exporters/OBJExporter.js')]);
    const root = exportRoot();
    const glb = await new GLTFExporter().parseAsync(root, { binary: true });
    const obj = 'mtllib casa19.mtl\n' + new OBJExporter().parse(root);
    const readme = 'Casa 19 · La Atalaya\r\nUnidades: metros. Eje Y hacia arriba. Origen: esquina trasera izquierda de la vivienda en planta baja.\r\n' +
      'casa19.glb incluye colores y texturas. casa19.obj trae la geometría con los objetos y materiales por nombre, y casa19.mtl solo los colores (sin texturas).\r\n' +
      'Los objetos están agrupados en Exterior, Planta baja, Planta alta, Cubierta y Muebles; cada mueble lleva su nombre y número.\r\n';
    const enc = s => new TextEncoder().encode(s);
    save('casa19-modelo-3d.zip', await zip([['casa19.glb', new Uint8Array(glb)], ['casa19.obj', enc(obj)], ['casa19.mtl', enc(mtlOf(root))], ['LEEME.txt', enc(readme)]], deflateRaw));
  } catch (e) { $('dlNote').textContent = 'No se ha podido generar el modelo: ' + e.message; }
};
$('fImport').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const o = JSON.parse(await f.text()); if (!Array.isArray(o.items)) throw 0; select(null); S.items = cleanItems(o.items); S.meas = cleanMeas(o.meas); if (o.fin) Object.assign(S.fin, o.fin); applyFin(); rebuildAll(); commit(); $('savNote').textContent = 'Distribución importada.'; }
  catch (er) { $('savNote').textContent = 'Ese archivo no es una distribución válida.'; }
  e.target.value = '';
};

// ───────────────────────── 2D plan aids ─────────────────────────
// Only in «Planta 2D»: door swings (leaf and 90° arc, read from the plan's grey arcs: o.sw = [side, hinge]),
// a 0,5 m grid (darker every metre) at the active level and a scale bar. None of it is exported.
const swingG = {}, gridG = new THREE.Group();
function swingPts(o, z) {
  const [x0, y0, x1, y1] = o.b, [side, hinge] = o.sw, alongX = x1 - x0 >= y1 - y0, pts = [];
  // hinge jamb on the face the leaf opens towards; the closed leaf spans the opening, the open one is square to the wall
  const w = alongX ? x1 - x0 : y1 - y0;
  const hx = alongX ? (hinge ? x1 : x0) : (side > 0 ? x1 : x0), hy = alongX ? (side > 0 ? y1 : y0) : (hinge ? y1 : y0);
  const a0 = alongX ? (hinge ? Math.PI : 0) : (hinge ? -Math.PI / 2 : Math.PI / 2);      // direction of the closed leaf (atan2 of y, x)
  const a1 = alongX ? (side > 0 ? Math.PI / 2 : -Math.PI / 2) : (side > 0 ? 0 : Math.PI); // direction of the open leaf
  let d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  for (let i = 0; i <= 16; i++) { const a = a0 + d * i / 16; pts.push(new THREE.Vector3(hx + w * Math.cos(a), z, hy + w * Math.sin(a))); }
  return { arc: pts, leaf: [new THREE.Vector3(hx, z, hy), pts[16]] };
}
function buildPlanAids() {
  const arcM = new THREE.LineDashedMaterial({ color: '#5b6470', dashSize: 0.06, gapSize: 0.04 }), leafM = new THREE.LineBasicMaterial({ color: '#3f4650' });
  for (const f of ['pb', 'pa', 'cu']) {
    swingG[f] = new THREE.Group(); swingG[f].userData.noExport = true; swingG[f].visible = false;
    for (const o of D.floors[f].o) {
      if (!o.sw) continue;
      const { arc, leaf } = swingPts(o, FZ[f] + 0.03);
      const a = new THREE.Line(new THREE.BufferGeometry().setFromPoints(arc), arcM); a.computeLineDistances();
      swingG[f].add(a, new THREE.Line(new THREE.BufferGeometry().setFromPoints(leaf), leafM));
    }
    G[f].add(swingG[f]);
  }
  const minor = [], major = [], X0 = -4, X1 = 6, Y0 = -11, Y1 = 19.5;
  for (let x = X0; x <= X1 + 1e-6; x += 0.5) (Math.abs(x % 1) < 1e-6 ? major : minor).push(x, 0, Y0, x, 0, Y1);
  for (let y = Y0; y <= Y1 + 1e-6; y += 0.5) (Math.abs(y % 1) < 1e-6 ? major : minor).push(X0, 0, y, X1, 0, y);
  for (const [v, c, op] of [[minor, '#2b3036', 0.2], [major, '#2b3036', 0.42]]) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    gridG.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false })));
  }
  gridG.visible = false; scene.add(gridG);
}
function applyPlanAids() {
  const on = mode === 'plan', top = floor === 'all' ? 'cu' : floor;
  for (const f in swingG) swingG[f].visible = on;
  gridG.visible = on; gridG.position.y = FZ[top] + 0.035;
  $('scale').hidden = !on; if (on) updateScale();
}
// scale bar: the longest of 0,5 / 1 / 2 / 5 / 10 m that fits in ~140 px at the current zoom
function updateScale() {
  const ppm = view.clientHeight * ortho.zoom / (ortho.top - ortho.bottom);
  const m = [10, 5, 2, 1, 0.5, 0.25].find(v => v * ppm <= 140) ?? 0.25;
  const el = $('scale'); el.firstElementChild.style.width = Math.round(m * ppm) + 'px'; el.lastElementChild.textContent = String(m).replace('.', ',') + ' m';
}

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
  if (mode === 'plan') updateScale();
  renderer.render(scene, camera); labelR.render(scene, camera);
});

// ───────────────────────── boot ─────────────────────────
buildScene(); scene.add(structure, G.furn, G.meas, G.dims); buildPlanAids(); fillSurfaces();
swatches('swBath', { marfil: TILE.marfil, ceniza: TILE.ceniza }, 'bath', applyFin);
swatches('swKit', { marengo: TILE.marengo, taupe: TILE.taupe }, 'kit', applyFin);
swatches('swPaint', PAINTS, 'paint', applyFin);
$('loading').remove();
function start(hot) {
  let saved = hot && hot.items ? hot : null;
  if (!saved) { try { saved = JSON.parse(localStorage.getItem('casa19.v1') || 'null'); } catch (e) { } }
  if (saved && Array.isArray(saved.items)) { S.items = cleanItems(saved.items); S.meas = cleanMeas(saved.meas); Object.assign(S.fin, saved.fin || {}); }
  if (saved) migrateItems(S.items);
  if (!(saved && Array.isArray(saved.items))) S.items = presetItems();
  applyFin(); rebuildAll(); lastSnap = snapState(); persist(); undoBtns(); resize(); frame();
}
// only when served locally: hooks for checking the page from the browser console (python -m http.server)
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__c19 = { renderer, scene, G, M, meshes, exportRoot, walk, slugOf, cleanItems, matCache, get S() { return S; }, get camera() { return camera; }, get sel() { return sel; } };
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? null);
(async () => {
  try { db = await window.claude?.use?.('db'); } catch (e) { db = null; }
  try { dl = await window.claude?.use?.('downloads'); } catch (e) { dl = null; }
  if (db) listSaved(); else $('savNote').textContent = 'Los cambios se guardan solos en este navegador. Descarga la distribución (.json) para llevarla a otro dispositivo.';
  if (!dl) $('dlNote').textContent = 'Las descargas solo están disponibles al abrir el modelo en claude.ai.';
})();
}
