// Casa 19 · 3D builders for the furniture catalogue (catalog.js). Each item is built in its own group, centred,
// front towards +z, then merged by material.
import * as THREE from 'three';
import { boxGeo, mergeByMaterial, G } from './house.js';
import { T, WOODC, DARK } from './catalog.js';

// furniture materials are shared by colour, roughness and side: never change one in place
export function pruneMats() {   // drop cached materials no furniture uses any more (e.g. colours tried with the picker)
  const used = new Set(); G.furn.traverse(o => { if (o.material) used.add(o.material); });
  for (const [k, m] of matCache) if (!used.has(m)) { m.dispose(); matCache.delete(k); }
}
export const matCache = new Map();
const mat = (c, r = 0.8, double = false) => {
  const k = c + '|' + r + '|' + double;
  if (!matCache.has(k)) { const m = new THREE.MeshStandardMaterial({ color: c, roughness: r, side: double ? THREE.DoubleSide : THREE.FrontSide }); m.name = 'Mueble_' + c.replace('#', '') + '_r' + Math.round(r * 100) + (double ? '_2c' : ''); matCache.set(k, m); }
  return matCache.get(k);
};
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

// group with the 3D model of an item (not positioned): used by buildItem() in app.js
export function furnitureGroup(it) {
  const g = new THREE.Group(), d = T[it.t] || T.bloque;
  B[d[5]](g, it.w, it.d, it.h, it.c); mergeByMaterial(g);
  return g;
}
