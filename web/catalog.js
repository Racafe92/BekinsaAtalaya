// Casa 19 · furniture catalogue and the architect's layout (pure data: no three.js, so the Node tests can use it)
export const WOODC = '#b58b5e', DARK = '#3c3f43';
// type → [name, category, w, d, h, builder, default colour]
export const T = {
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

// architect's furniture from the plan
// as drawn on the plan, except the TV cabinet, the TV and the desk, moved 6–8 cm off the pilasters they cut into
export const PRESET = [
  ['sofa3', 3.70, 0.62, 0, 'pb', { w: 1.78, d: 0.88 }], ['sofa3', 5.04, 2.54, -90, 'pb', { w: 2.45, d: 0.90 }], ['sillon', 2.44, 1.98, 90, 'pb'], ['sillon', 2.44, 3.08, 90, 'pb'],
  ['centro', 3.68, 2.55, 90, 'pb', { w: 1.95, d: 1.05 }], ['alfombra', 3.66, 2.38, 90, 'pb', { w: 3.24, d: 2.50 }], ['muebletv', 0.48, 1.64, 90, 'pb', { w: 2.0, d: 0.45 }], ['tv', 0.37, 1.64, 90, 'pb'],
  ['mesacom', 4.48, 5.92, 90, 'pb', { w: 1.90, d: 1.05 }], ['silla', 3.80, 5.30, 90, 'pb'], ['silla', 3.80, 5.92, 90, 'pb'], ['silla', 3.80, 6.54, 90, 'pb'], ['silla', 5.16, 5.30, -90, 'pb'], ['silla', 5.16, 5.92, -90, 'pb'], ['silla', 5.16, 6.54, -90, 'pb'],
  ['taburete', 2.95, 5.35, 0, 'pb'], ['taburete', 2.95, 5.87, 0, 'pb'], ['taburete', 2.95, 6.39, 0, 'pb'],
  ['cama90', 4.54, 12.98, -90, 'pb', { w: 0.90, d: 1.97 }], ['cama90', 4.54, 14.48, -90, 'pb', { w: 0.90, d: 1.97 }], ['mesita', 5.34, 13.72, -90, 'pb', { w: 0.43, d: 0.37 }], ['comoda', 4.45, 11.91, 180, 'pb', { w: 1.27, d: 0.50 }],
  ['cama150', 4.53, 3.32, -90, 'pa', { w: 1.60, d: 1.95 }], ['mesita', 5.31, 2.27, -90, 'pa'], ['mesita', 5.31, 4.36, -90, 'pa'], ['comoda', 4.69, 5.08, 180, 'pa', { w: 1.41, d: 0.52 }],
  ['cama90', 2.11, 6.93, 180, 'pa', { w: 0.90, d: 1.90 }], ['escritorio', 0.58, 6.85, 90, 'pa', { w: 1.30, d: 0.60 }], ['sillaof', 0.95, 6.70, 90, 'pa'],
  ['cama90', 4.55, 14.41, -90, 'pa', { w: 0.90, d: 1.95 }], ['mesita', 5.33, 13.64, -90, 'pa', { w: 0.40, d: 0.40 }],
  ['cama90', 1.18, 14.41, 90, 'pa', { w: 0.90, d: 1.95 }], ['mesita', 0.42, 13.64, 90, 'pa', { w: 0.40, d: 0.40 }],
  ['sillonext', 0.62, 0.75, 20, 'pa', { h: 0.7 }], ['mesaext', 1.62, 0.70, 0, 'pa', { w: 0.75, d: 0.75 }], ['sillonext', 2.62, 0.75, -20, 'pa'],
  ['sofaext', 0.30, -1.30, 0, 'pb', { w: 1.6, d: 0.8 }], ['mesaext', 3.45, -1.10, 0, 'pb', { w: 0.75, d: 0.75, h: 0.45 }], ['sillonext', 2.55, -1.10, 70, 'pb'], ['sillonext', 4.35, -1.10, -70, 'pb'],
  ['mesaext', -2.25, 1.75, 90, 'pb', { w: 1.9, d: 0.85 }], ['silla', -2.80, 1.30, 90, 'pb', { c: '#cdbfa8' }], ['silla', -2.80, 2.20, 90, 'pb', { c: '#cdbfa8' }], ['silla', -1.70, 1.30, -90, 'pb', { c: '#cdbfa8' }], ['silla', -1.70, 2.20, -90, 'pb', { c: '#cdbfa8' }],
  ['tumbona', -2.95, -8.95, 90, 'pb'], ['tumbona', -2.95, -8.05, 90, 'pb'], ['tumbona', -2.95, -7.15, 90, 'pb'],
  ['coche', -2.50, 12.15, 0, 'pb'], ['coche', -2.50, 16.95, 0, 'pb', { c: '#b9bcc0' }],
];
