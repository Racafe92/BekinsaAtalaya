// Casa 19 · pure logic (no three.js, no DOM): formatting, layout cleaning, clearances, snapping, overlaps, ZIP.
// Plan coordinates in metres: x towards the right party wall, y towards the street. Rectangles are [x0, y0, x1, y1].
// Everything here is covered by the Node tests in herramientas/pruebas/.

export const fmt = v => (Math.round(v * 100) / 100).toFixed(2).replace('.', ',');
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const snap = v => Math.round(v * 100) / 100;      // 1 cm
export const snap3 = v => Math.round(v * 1000) / 1000;   // 1 mm

// id of a saved layout from its name: «Salón en L» → salon-en-l
export function slugOf(name) {
  return String(name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

// axis-aligned footprint of an item {x, y, w, d, r (degrees)}: the bounding box of the rotated rectangle
export function footprint(it) {
  const a = it.r * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const hw = (it.w * c + it.d * s) / 2, hd = (it.w * s + it.d * c) / 2;
  return [it.x - hw, it.y - hd, it.x + hw, it.y + hd];
}

// free distance from point (px, py) along a direction (dx, dy ∈ {-1, 0, 1}, one of them 0) to the nearest rectangle
// of `rects` that the ray meets; null if none within `max`
export function castRay(rects, px, py, dx, dy, max = 12) {
  let best = max;
  for (const r of rects) {
    if (dx) { if (py <= r[1] || py >= r[3]) continue; const d = dx > 0 ? r[0] - px : px - r[2]; if (d >= -0.005 && d < best) best = d; }
    else { if (px <= r[0] || px >= r[2]) continue; const d = dy > 0 ? r[1] - py : py - r[3]; if (d >= -0.005 && d < best) best = d; }
  }
  return best < max ? Math.max(0, best) : null;
}

// clearances of a footprint in the four directions: {izq, der, arr, aba} (null = nothing within 12 m)
export function clearances(fp, rects) {
  const [x0, y0, x1, y1] = fp, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return { izq: castRay(rects, x0, cy, -1, 0), der: castRay(rects, x1, cy, 1, 0), arr: castRay(rects, cx, y0, 0, -1), aba: castRay(rects, cx, y1, 0, 1) };
}

// overlap area of two rectangles (0 if they only touch)
export function overlap(a, b) {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  return w > 0 && h > 0 ? w * h : 0;
}

// Magnet: if a side of the footprint is within `tol` of a face of a wall or another item (facing it, with some
// overlap along that side), shift the item so they touch. Returns {dx, dy}; each axis snaps on its own.
// Faces are only considered from the outside: an item already overlapping a rectangle is not pushed out of it.
export function magnet(fp, rects, tol = 0.05) {
  const [x0, y0, x1, y1] = fp; let bx = null, by = null;
  const better = (cur, d) => cur == null || Math.abs(d) < Math.abs(cur);
  for (const r of rects) {
    const ovY = Math.min(y1, r[3]) - Math.max(y0, r[1]), ovX = Math.min(x1, r[2]) - Math.max(x0, r[0]);
    if (ovY > 0.02) {
      const toRight = r[0] - x1, toLeft = x0 - r[2];          // gap to a face on the right / on the left
      if (toRight >= -tol && toRight <= tol && ovX < 0.02 + Math.max(0, -toRight) && better(bx, toRight)) bx = toRight;
      if (toLeft >= -tol && toLeft <= tol && ovX < 0.02 + Math.max(0, -toLeft) && better(bx, -toLeft)) bx = -toLeft;
    }
    if (ovX > 0.02) {
      const toDown = r[1] - y1, toUp = y0 - r[3];
      if (toDown >= -tol && toDown <= tol && ovY < 0.02 + Math.max(0, -toDown) && better(by, toDown)) by = toDown;
      if (toUp >= -tol && toUp <= tol && ovY < 0.02 + Math.max(0, -toUp) && better(by, -toUp)) by = -toUp;
    }
  }
  return { dx: bx ?? 0, dy: by ?? 0 };
}

// layouts coming from localStorage, db or a .json file: keep known furniture (T = catalogue) on known levels, with
// sane numbers; drop leftovers from older versions (_dist) and give every item a unique integer id
export function cleanItems(arr, T, levels) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set(), num = (v, def, min = -1e3) => v != null && v !== '' && Number.isFinite(+v) ? Math.max(min, +v) : def;
  let next = Math.max(1, ...arr.map(i => Number.isInteger(i?.id) ? i.id + 1 : 1));
  return arr.filter(i => i && Object.hasOwn(T, i.t)).map(i => {
    const d = T[i.t];
    const id = Number.isInteger(i.id) && !seen.has(i.id) ? i.id : next++; seen.add(id);
    return {
      id, t: i.t, x: num(i.x, 2.8), y: num(i.y, 6), r: num(i.r, 0), w: num(i.w, d[2], 0.05), d: num(i.d, d[3], 0.05), h: num(i.h, d[4], 0.01),
      e: num(i.e, i.t === 'tv' ? 0.52 : 0, 0), c: /^#[0-9a-f]{6}$/i.test(i.c) ? i.c : d[6], l: Object.hasOwn(levels, i.l) ? i.l : 'pb',
    };
  });
}
// layouts saved by older versions: the pool grew to 6 × 3, so the architect's sunbeds (at their old positions,
// x −2,30 or −2,55) move to x −2,95, away from the coping. Changes the items in place.
export function migrateItems(items) {
  for (const i of items) if (i.t === 'tumbona' && i.l === 'pb' && (Math.abs(i.x + 2.30) < 0.01 || Math.abs(i.x + 2.55) < 0.01) && [-8.95, -8.05, -7.15].some(y => Math.abs(i.y - y) < 0.01)) i.x = -2.95;
  return items;
}
export const cleanMeas = (arr, levels) => (Array.isArray(arr) ? arr : [])
  .filter(m => m && [m.a, m.b].every(p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)))
  .map(m => ({ a: m.a, b: m.b, l: Object.hasOwn(levels, m.l) ? m.l : 'pb' }));

// ZIP writer. Files are [name, Uint8Array]. With `deflate` (an async (bytes) => raw-deflated bytes, e.g. from
// CompressionStream('deflate-raw')) each file is stored compressed when that makes it smaller.
const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
export async function zip(files, deflate = null) {
  const parts = [], cen = []; let off = 0;
  for (const [name, data] of files) {
    const nb = new TextEncoder().encode(name), c = crc32(data);
    let body = data, method = 0;
    if (deflate) { const z = await deflate(data); if (z.length < data.length) { body = z; method = 8; } }
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, method, true);
    h.setUint32(14, c, true); h.setUint32(18, body.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
    parts.push(new Uint8Array(h.buffer), nb, body);
    const e = new DataView(new ArrayBuffer(46));
    e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x0800, true); e.setUint16(10, method, true);
    e.setUint32(16, c, true); e.setUint32(20, body.length, true); e.setUint32(24, data.length, true); e.setUint16(28, nb.length, true); e.setUint32(42, off, true);
    cen.push(new Uint8Array(e.buffer), nb); off += 30 + nb.length + body.length;
  }
  const cs = cen.reduce((s, a) => s + a.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cs, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...cen, new Uint8Array(end.buffer)]);
}
// raw DEFLATE with the browser's (or Node's) CompressionStream; null where it isn't available
export const deflateRaw = typeof CompressionStream === 'function'
  ? async bytes => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
  : null;

// ── furniture against furniture: what counts as solid and what may overlap ──
// rugs lie under everything and a parasol's canopy is above the table it shades; seats tuck under tables and desks
const FLAT = new Set(['rug', 'umbrella']), SEATS = new Set(['dchair', 'stool', 'officeChair', 'chair']), TABLES = new Set(['table', 'roundTable', 'desk', 'coffee']);
const kindOf = (it, T) => (T[it.t] || [])[5];
export const isSolid = (it, T) => !FLAT.has(kindOf(it, T));
// can a and b legitimately share floor space? (one above the other, or a chair under a table)
export function mayOverlap(a, b, T) {
  if (!isSolid(a, T) || !isSolid(b, T)) return true;
  if (a.e >= b.e + b.h - 0.005 || b.e >= a.e + a.h - 0.005) return true;          // stacked: TV on its cabinet
  const ka = kindOf(a, T), kb = kindOf(b, T);
  return SEATS.has(ka) && TABLES.has(kb) || SEATS.has(kb) && TABLES.has(ka);
}
// footprints of the other solid items on the same level as `it`, for clearances and the magnet
export const otherRects = (it, items, T) => items.filter(o => o !== it && o.id !== it.id && o.l === it.l && isSolid(o, T)).map(footprint);

// Clashes: items that cut into a wall, a built-in or another item (more than 1 cm each way).
// Returns Map(id → [{kind: 'pared' | 'mueble', id?}]).
export function findClashes(items, obst, T, tol = 0.01) {
  const out = new Map(), add = (id, c) => { if (!out.has(id)) out.set(id, []); out.get(id).push(c); };
  const fps = items.map(it => { const f = footprint(it); return [f[0] + tol, f[1] + tol, f[2] - tol, f[3] - tol]; });
  items.forEach((it, i) => {
    if (!isSolid(it, T)) return;
    if ((obst[it.l] || []).some(r => overlap(fps[i], r) > 0)) add(it.id, { kind: 'pared' });
    for (let j = i + 1; j < items.length; j++) {
      const o = items[j]; if (o.l !== it.l || mayOverlap(it, o, T) || !(overlap(fps[i], fps[j]) > 0)) continue;
      add(it.id, { kind: 'mueble', id: o.id }); add(o.id, { kind: 'mueble', id: it.id });
    }
  });
  return out;
}
