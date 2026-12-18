// Pruebas de la lógica pura de la web (web/logic.js y web/catalog.js), sin navegador ni three.js.
// Uso: node --test herramientas/pruebas/      (Node 20 o posterior)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../../web/logic.js';
import { T, PRESET } from '../../web/catalog.js';
import D from '../../web/data.js';

const LEVELS = { pb: 0, pa: 3, cu: 6 };
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≠ ${b}`);
const item = (t, x, y, r = 0, l = 'pb', ex = {}) => Object.assign({ id: Math.random(), t, x, y, r, w: T[t][2], d: T[t][3], h: T[t][4], e: t === 'tv' ? 0.52 : 0, c: T[t][6], l }, ex);
// obstacles as the page collects them (without the fixed fittings, which are built with three.js)
const OBST = {};
for (const f of ['pb', 'pa', 'cu']) {
  OBST[f] = [...D.floors[f].w, ...D.floors[f].arm.map(a => a.b), ...D.floors[f].o.filter(o => o.s > 0 || o.t !== 'paso' && o.t !== 'puerta').map(o => o.b)];
}

test('formato de medidas y nombres', () => {
  assert.equal(L.fmt(2.345), '2,35'); assert.equal(L.fmt(0), '0,00'); assert.equal(L.fmt(-1.004), '-1,00');
  assert.equal(L.slugOf('Salón en L'), 'salon-en-l');
  assert.equal(L.slugOf('  Distribución ñandú!! '), 'distribucion-nandu');
  assert.equal(L.slugOf('Áticos'), 'aticos');
  assert.equal(L.esc('<a href="x">'), '&lt;a href=&quot;x&quot;&gt;');
});

test('huella de un mueble girado', () => {
  assert.deepEqual(L.footprint({ x: 1, y: 2, w: 2, d: 1, r: 0 }), [0, 1.5, 2, 2.5]);
  const f = L.footprint({ x: 1, y: 2, w: 2, d: 1, r: 90 });
  [0.5, 1, 1.5, 3].forEach((v, i) => near(f[i], v));
  const g = L.footprint({ x: 0, y: 0, w: 1, d: 1, r: 45 });
  near(g[2] - g[0], Math.SQRT2);
});

test('distancias libres (rayos) y solapes', () => {
  const R = [[2, -1, 3, 1], [-5, -1, -4, 1]];
  assert.equal(L.castRay(R, 0, 0, 1, 0), 2);
  assert.equal(L.castRay(R, 0, 0, -1, 0), 4);
  assert.equal(L.castRay(R, 0, 0, 0, 1), null);
  assert.equal(L.castRay(R, 0, 5, 1, 0), null);            // the ray passes above the rectangle
  assert.equal(L.castRay([[1.997, -1, 3, 1]], 2, 0, 1, 0), 0); // touching (−3 mm) counts as 0
  const c = L.clearances([-0.5, -0.5, 0.5, 0.5], R);
  assert.deepEqual([c.izq, c.der, c.arr, c.aba], [3.5, 1.5, null, null]);
  near(L.overlap([0, 0, 2, 2], [1, 1, 3, 3]), 1);
  assert.equal(L.overlap([0, 0, 1, 1], [1, 0, 2, 1]), 0);   // only touching
});

test('imán: pega a menos de 5 cm, nunca más lejos ni empujando hacia dentro', () => {
  const wall = [[2, -5, 2.2, 5]];
  assert.deepEqual(L.magnet([0, 0, 1.97, 1], wall), { dx: 0.030000000000000027, dy: 0 });
  assert.deepEqual(L.magnet([0, 0, 1.9, 1], wall), { dx: 0, dy: 0 });       // 10 cm: free
  const back = L.magnet([0, 0, 2.03, 1], wall); near(back.dx, -0.03);        // 3 cm into the wall: pulled back to its face
  const left = L.magnet([2.24, 0, 3, 1], wall); near(left.dx, -0.04);        // face on the other side
  assert.deepEqual(L.magnet([0, 10, 1.98, 11], wall), { dx: 0, dy: 0 });    // not facing the wall (no overlap along y)
  const two = L.magnet([0, 0, 1.98, 1], [...wall, [-1, 1.03, 3, 2]]);         // both axes at once
  near(two.dx, 0.02); near(two.dy, 0.03);
  const best = L.magnet([0, 0, 1.97, 1], [...wall, [1.99, -5, 2.1, 5]]); near(best.dx, 0.02);   // nearest face wins
});

test('limpieza de distribuciones cargadas', () => {
  const out = L.cleanItems([
    { id: 3, t: 'sofa3', x: '1.5', y: 2, r: 'x', w: -1, c: '#ABCDEF', l: 'pa', _dist: { a: 1 } },
    { id: 3, t: 'silla', x: 0, y: 0, c: 'red; background:url(x)', l: 'sotano' },
    { t: 'nave', x: 0, y: 0 }, null, { t: '__proto__' }, { t: 'toString' },
    { id: 1.5, t: 'tv', x: Infinity, y: NaN },
  ], T, LEVELS);
  assert.equal(out.length, 3);
  assert.deepEqual(out.map(i => i.id), [3, 4, 5]);                          // duplicated and non-integer ids renumbered
  const [a, b, c] = out;
  assert.equal(a.x, 1.5); assert.equal(a.r, 0); assert.equal(a.w, 0.05); assert.equal(a.d, T.sofa3[3]); assert.equal(a.c, '#ABCDEF'); assert.equal(a.l, 'pa');
  assert.ok(!('_dist' in a));
  assert.equal(b.c, T.silla[6]); assert.equal(b.l, 'pb');
  assert.equal(c.x, 2.8); assert.equal(c.y, 6); assert.equal(c.e, 0.52);
  assert.deepEqual(L.cleanItems('nada', T, LEVELS), []);
  const m = L.cleanMeas([{ a: [0, 0, 0], b: [1, 2, 3], l: 'cu' }, { a: [0, 0], b: [1, 1, 1] }, { a: [0, 0, NaN], b: [1, 1, 1] }, { a: [0, 0, 0], b: [1, 1, 1], l: 'x' }], LEVELS);
  assert.deepEqual(m.map(x => x.l), ['cu', 'pb']);
});

test('migración de las tumbonas a la piscina de 6 × 3', () => {
  const items = [item('tumbona', -2.30, -8.95, 90), item('tumbona', -2.55, -7.15, 90), item('tumbona', -2.30, -6.00, 90), item('tumbona', -1.00, -8.95, 90), item('tumbona', -2.30, -8.95, 90, 'pa')];
  L.migrateItems(items);
  assert.deepEqual(items.map(i => i.x), [-2.95, -2.95, -2.30, -1.00, -2.30]);
});

test('choques entre muebles y con las paredes', () => {
  const sofa = item('sofa3', 3, 10, 0, 'pb', { id: 1 }), chair = item('silla', 3.2, 10.3, 0, 'pb', { id: 2 });
  const rug = item('alfombra', 3, 10, 0, 'pb', { id: 3 }), table = item('mesacom', 6, 0, 0, 'pb', { id: 4 }), seat = item('silla', 6, 0.4, 0, 'pb', { id: 5 });
  const tv = item('tv', 9, 0, 0, 'pb', { id: 6 }), stand = item('muebletv', 9, 0, 0, 'pb', { id: 7 }), up = item('silla', 3.2, 10.3, 0, 'pa', { id: 8 });
  const c = L.findClashes([sofa, chair, rug, table, seat, tv, stand, up], { pb: [], pa: [], cu: [] }, T);
  assert.deepEqual([...c.keys()].sort(), [1, 2]);          // rug under the sofa, chair under the table, TV on its stand and another floor are fine
  const w = L.findClashes([item('cama150', 0.5, 5, 0, 'pa', { id: 9 })], OBST, T);
  assert.deepEqual(w.get(9), [{ kind: 'pared' }]);
});

test('la distribución del arquitecto no choca con nada', () => {
  const items = PRESET.map(([t, x, y, r, l, ex], i) => Object.assign(item(t, x, y, (r + 360) % 360, l), { id: i + 1 }, ex || {}));
  const c = L.findClashes(items, OBST, T);
  assert.deepEqual([...c.entries()].map(([id, v]) => [items[id - 1].t, v]), []);
});

test('sentido de apertura de las puertas leído del plano', () => {
  const sw = f => D.floors[f].o.filter(o => o.sw);
  assert.equal(sw('pb').length, 5); assert.equal(sw('pa').length, 6); assert.equal(sw('cu').length, 1);
  for (const f of ['pb', 'pa', 'cu']) for (const o of sw(f)) {
    assert.ok([1, -1].includes(o.sw[0]) && [0, 1].includes(o.sw[1]), JSON.stringify(o));
    const w = Math.max(o.b[2] - o.b[0], o.b[3] - o.b[1]); assert.ok(w > 0.6 && w < 1.0, 'hoja de ' + w);
  }
});

test('ZIP: CRC, compresión y lectura de vuelta', async () => {
  assert.equal(L.crc32(new TextEncoder().encode('123456789')), 0xCBF43926);
  const big = new TextEncoder().encode('v 1.000 2.000 3.000\n'.repeat(5000)), small = new Uint8Array([1, 2, 3]);
  const blob = await L.zip([['casa19.obj', big], ['á.bin', small]], L.deflateRaw);
  const buf = new Uint8Array(await blob.arrayBuffer()), dv = new DataView(buf.buffer);
  assert.ok(buf.length < big.length / 20, 'comprimido: ' + buf.length);
  // walk the central directory
  const end = buf.length - 22; assert.equal(dv.getUint32(end, true), 0x06054b50); assert.equal(dv.getUint16(end + 10, true), 2);
  let p = dv.getUint32(end + 16, true); const got = [];
  for (let k = 0; k < 2; k++) {
    assert.equal(dv.getUint32(p, true), 0x02014b50);
    const method = dv.getUint16(p + 10, true), crc = dv.getUint32(p + 16, true), csz = dv.getUint32(p + 20, true), usz = dv.getUint32(p + 24, true), nl = dv.getUint16(p + 28, true), off = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nl));
    assert.equal(dv.getUint32(off, true), 0x04034b50); assert.equal(dv.getUint16(off + 6, true) & 0x800, 0x800);   // UTF-8 names
    const raw = buf.subarray(off + 30 + nl, off + 30 + nl + csz);
    const data = method === 8 ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : raw;
    assert.equal(data.length, usz); assert.equal(L.crc32(data), crc);
    got.push([name, method]); p += 46 + nl;
  }
  assert.deepEqual(got, [['casa19.obj', 8], ['á.bin', 0]]);     // tiny file: stored, not deflated
  const plain = new Uint8Array(await (await L.zip([['a.txt', big]])).arrayBuffer());
  assert.equal(new DataView(plain.buffer).getUint16(8, true), 0);      // without deflate: stored
});
