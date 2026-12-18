// Casa 19 · procedural textures (canvas, sized in metres) and the materials of the house
import * as THREE from 'three';

export function canvasTex(size, draw, rw = 1, rh = 1) {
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
export function tileTex(base, grout, n, var_ = 6) {
  return canvasTex(512, (g, s) => {
    const t = s / n; g.fillStyle = grout; g.fillRect(0, 0, s, s);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const c = new THREE.Color(base); const d = rnd(-var_, var_) / 255; c.r += d; c.g += d; c.b += d;
      g.fillStyle = '#' + c.getHexString(); g.fillRect(i * t + 1.5, j * t + 1.5, t - 3, t - 3);
    }
  });
}
export const TILE = { marfil: '#e8dfcc', ceniza: '#b9b6b0', marengo: '#5d6064', taupe: '#9c8d7f' };
export const texBath = tileTex(TILE.marfil, '#d9d2c4', 2); texBath.repeat.set(1 / 0.9, 1 / 0.9);
export const texKit = tileTex(TILE.marengo, '#4a4c50', 2); texKit.repeat.set(1 / 0.9, 1 / 0.9);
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
export const texGrass = canvasTex(256, (g, s) => {
  g.fillStyle = '#6f9a4a'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd(60, 120)},${rnd(130, 175)},${rnd(50, 80)},.5)`; g.fillRect(rnd(0, s), rnd(0, s), 1.5, rnd(2, 5)); }
}, 2, 2);
const texConc = canvasTex(256, (g, s) => {
  g.fillStyle = '#a9a59f'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${rnd(0, 60)},${rnd(0, 60)},${rnd(0, 60)},.06)`; g.fillRect(rnd(0, s), rnd(0, s), 2, 2); }
  g.strokeStyle = 'rgba(80,75,70,.35)'; g.lineWidth = 2; for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * s / 4, 0); g.lineTo(k * s / 4, s); g.moveTo(0, k * s / 4); g.lineTo(s, k * s / 4); g.stroke(); }
}, 1.6, 1.6);

export const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1000);
const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85 }, o));
export const M = {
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
export const PAINTS = { 'Blanco roto': '#f1efea', 'Gris perla': '#dcdcd8', 'Arena': '#e6dccb', 'Salvia': '#d4dccd' };

// names for the exported .glb / .obj / .mtl (Blender shows them as material and object names)
const NAMES = {
  paint: 'Pintura paredes', brick: 'Ladrillo caravista', wallTile: 'Alicatado bano', cap: 'Seccion muro', capLight: 'Seccion tabique', render: 'Enfoscado blanco',
  renderClip: 'Enfoscado blanco interior', ceiling: 'Techo', wood: 'Laminado roble', bath: 'Gres bano', kit: 'Gres cocina', gres: 'Gres exterior',
  grass: 'Cesped', slab: 'Losa crema', paver: 'Adoquin', soil: 'Tierra', conc: 'Hormigon', ground: 'Terreno', frame: 'Carpinteria antracita',
  glass: 'Vidrio', rail: 'Barandilla vidrio', railClip: 'Barandilla vidrio interior', steel: 'Acero', door: 'Puerta lacada', casing: 'Marco puerta',
  lacq: 'Lacado blanco', groove: 'Junta', counter: 'Encimera', cab: 'Mueble cocina', porcelain: 'Porcelana', chrome: 'Cromo', inox: 'Acero inoxidable',
  black: 'Negro', stone: 'Piedra', water: 'Agua', poolIn: 'Gres piscina', fence: 'Valla', slat: 'Lamas', mesh: 'Malla', stoneClip: 'Piedra interior',
  trim: 'Recercado blanco', stair: 'Escalera', tread: 'Peldano roble',
};
for (const [k, m] of Object.entries(M)) m.name = (NAMES[k] || k).replace(/ /g, '_');   // no spaces: OBJ writes «usemtl <name>»
