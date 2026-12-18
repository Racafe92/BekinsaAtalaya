"""Build model.json (walls, openings, built-ins, stairs, slabs, rooms) and check areas."""
import os as _os
ROOT = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
BUILD = _os.path.join(ROOT, 'build')   # intermediate files
_os.makedirs(BUILD, exist_ok=True)

import json, cv2, numpy as np
W = json.load(open(_os.path.join(BUILD, 'walls.json')))
G = json.load(open(_os.path.join(BUILD, 'gaps.json')))
H = 3.0  # floor-to-floor (18 risers x 0.1667)

def jambs(f, box, horiz):
    """Expand opening box across the wall thickness using adjacent wall rects."""
    x0, y0, x1, y1 = box
    R = W[f]['rects']; t = 0.03
    if horiz:
        ys = [(r[1], r[3]) for r in R if (abs(r[2] - x0) < t or abs(r[0] - x1) < t) and r[1] < y1 + 0.02 and r[3] > y0 - 0.02]
    else:
        ys = [(r[0], r[2]) for r in R if (abs(r[3] - y0) < t or abs(r[1] - y1) < t) and r[0] < x1 + 0.02 and r[2] > x0 - 0.02]
    if not ys: return box
    lo = min(a for a, _ in ys); hi = max(b for _, b in ys)
    return [x0, lo, x1, hi] if horiz else [lo, y0, hi, y1]

# type: ventanal (glass door to 2.20), puerta_vidrio (glazed ext door 2.10), entrada, puerta (interior 2.03),
#       ventana (sill/head), paso (open with lintel 2.10)
OPEN = {
 'pb': [(5, 'ventanal', 0, 2.2), (18, 'puerta_vidrio', 0, 2.1), (11, 'ventana', 1.0, 2.1), (19, 'puerta_vidrio', 0, 2.1),
        (23, 'puerta', 0, 2.03), (17, 'entrada', 0, 2.1), (26, 'paso', 0, 2.1), (24, 'puerta', 0, 2.03), (27, 'puerta', 0, 2.03),
        (21, 'ventana', 1.4, 2.1), (16, 'ventana', 0.9, 2.1)],
 'pa': [(43, 'ventana', 1.4, 2.1), (36, 'ventanal', 0, 2.2), (50, 'puerta', 0, 2.03), (53, 'paso', 0, 2.1), (57, 'puerta', 0, 2.03),
        (48, 'puerta', 0, 2.03), (23, 'ventana', 0.9, 2.1), (44, 'ventana', 1.4, 2.1), (59, 'puerta', 0, 2.03),
        (56, 'puerta', 0, 2.03), (55, 'puerta', 0, 2.03), (16, 'ventana', 0.9, 2.1), (37, 'ventana', 0.9, 2.1)],
 'cu': [(3, 'ventana', 0.9, 2.1)],
}
# built-in wardrobes: [x0,y0,x1,y1], front side
ARM = {
 'pb': [([0.20, 11.68, 0.78, 12.56], 'x+'), ([2.18, 13.06, 2.73, 15.03], 'x+')],
 'pa': [([2.07, 1.98, 2.62, 3.13], 'x+'), ([2.07, 4.47, 2.62, 5.51], 'x+'), ([0.17, 8.78, 2.67, 9.40], 'y-'),
        ([2.17, 9.60, 2.73, 10.33], 'x+'), ([0.17, 12.30, 1.71, 12.90], 'y+'), ([3.96, 11.63, 5.55, 12.26], 'y+'),
        ([3.91, 5.51, 5.55, 6.05], 'y+', 'abierto'), ([3.91, 6.93, 5.55, 7.41], 'y-', 'abierto')],
}
L = json.load(open(_os.path.join(BUILD, 'layers.json')))

def swing(f, box, axis):
    """Door swing from the plan's grey arc (0.5 grey, 0.42 pt): [side, hinge].
    side: +1 if the leaf opens towards +y (axis x) / +x (axis y), -1 otherwise.
    hinge: 0 if the hinge is at the low end of the opening (x0 or y0), 1 at the high end.
    None unless exactly one arc fits the opening."""
    d = L[f]; xmin, ymin = d['xmin'], d['ymin']
    x0, y0, x1, y1 = box
    A0, A1 = (x0, x1) if axis == 'x' else (y0, y1)
    cm = (y0 + y1) / 2 if axis == 'x' else (x0 + x1) / 2
    w = A1 - A0; hits = []
    for k, v in d['layers'].items():
        if not k.startswith('curve|0.42|(0.5, 0.5, 0.5)'): continue
        for P in v:
            Q = [(q[0] / 100 + xmin, q[1] / 100 + ymin) for q in P]
            al = [p[0] if axis == 'x' else p[1] for p in Q]; ac = [p[1] if axis == 'x' else p[0] for p in Q]
            if min(al) < A0 - 0.08 or max(al) > A1 + 0.08: continue
            reach = max(abs(c - cm) for c in ac)
            if not (0.5 * w < reach < w + 0.25): continue
            side = 1 if sum(ac) / len(ac) > cm else -1
            tip = min([(al[0], ac[0]), (al[-1], ac[-1])], key=lambda p: abs(p[1] - cm))   # leaf tip when closed
            hits.append([side, 1 if abs(tip[0] - A0) < abs(tip[0] - A1) else 0])
    return hits[0] if len(hits) == 1 else None

out = {'H': H, 'floors': {}}
for f in ['pb', 'pa', 'cu']:
    ops = []
    for idx, typ, sill, head in OPEN.get(f, []):
        g = G[f][idx]
        box = jambs(f, g['box'], g['horiz'])
        ops.append({'box': [round(v, 3) for v in box], 'axis': 'x' if g['horiz'] else 'y', 'type': typ, 'sill': sill, 'head': head})
    out['floors'][f] = {'walls': W[f]['rects'], 'openings': ops,
                        'wardrobes': [{'box': a[0], 'front': a[1], 'kind': a[2] if len(a) > 2 else 'cerrado'} for a in ARM.get(f, [])]}
# casetón door (manual, from drawing)
out['floors']['cu']['openings'].append({'box': [3.35, 8.09, 4.20, 8.34], 'axis': 'x', 'type': 'puerta_vidrio', 'sill': 0, 'head': 2.1})
# swing of every hinged door, read from the plan (interior doors are drawn without a leaf in 3D)
for f in ['pb', 'pa', 'cu']:
    for o in out['floors'][f]['openings']:
        if o['type'] in ('puerta', 'entrada', 'puerta_vidrio'):
            sw = swing(f, o['box'], o['axis'])
            if sw: o['swing'] = sw

# ---- room areas check ----
SEEDS = {
 'pb': {'Salón-cocina + vestíbulo + escalera': (4.0, 4.6), 'Lavadero': (1.5, 9.0), 'Distribuidor': (1.57, 12.26),
        'Baño PB': (1.2, 13.8), 'Dormitorio PB': (4.0, 13.8)},
 'pa': {'Baño 1': (1.4, 3.85), 'Dormitorio 1': (3.7, 4.4), 'Vestidor': (4.46, 6.48), 'Dormitorio 2': (1.2, 7.8), 'Baño 2': (1.1, 10.28),
        'Dormitorio 3': (4.5, 13.6), 'Dormitorio 4': (1.2, 13.6), 'Pasillo + escalera': (3.3, 9.3)},
}
TABLE = {'pb': {'Vestíbulo': 5.15, 'Escalera': 3.64, 'Salón-Cocina': 46.12, 'Lavadero': 3.06, 'Distribuidor': 2.17, 'Dormitorio': 11.81, 'Baño': 4.00},
         'pa': {'Escalera': 5.57, 'Pasillo': 7.19, 'Dormitorio 1': 17.04, 'Baño 1': 6.98, 'Dormitorio 2': 9.02, 'Dormitorio 3': 8.14, 'Dormitorio 4': 9.23, 'Baño 2': 4.34}}
rooms = {}
for f in ['pb', 'pa']:
    x0, y0 = -1.0, -1.0; Wd, Hd = 800, 1800
    m = np.zeros((Hd, Wd), np.uint8)
    P = lambda x, y: (int(round((x - x0) * 100)), int(round((y - y0) * 100)))
    for r in out['floors'][f]['walls']:
        cv2.rectangle(m, P(r[0], r[1]), tuple(np.subtract(P(r[2], r[3]), 1)), 255, -1)
    for o in out['floors'][f]['openings']:
        b = o['box']
        if o['axis'] == 'x': cv2.line(m, P(b[0], (b[1] + b[3]) / 2), P(b[2], (b[1] + b[3]) / 2), 255, 1)
        else: cv2.line(m, P((b[0] + b[2]) / 2, b[1]), P((b[0] + b[2]) / 2, b[3]), 255, 1)
    # pa: terrace side open -> close stair? keep
    rooms[f] = []
    for name, (sx, sy) in SEEDS[f].items():
        mm = m.copy(); ff = np.zeros((Hd + 2, Wd + 2), np.uint8)
        cv2.floodFill(mm, ff, P(sx, sy), 128)
        reg = (mm == 128)
        area = reg.sum() / 10000
        ys, xs = np.where(reg)
        cnts, _ = cv2.findContours(reg.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        c = max(cnts, key=cv2.contourArea)
        c = cv2.approxPolyDP(c, 1.5, True)
        poly = [[round(x0 + p[0][0] / 100, 3), round(y0 + p[0][1] / 100, 3)] for p in c]
        rooms[f].append({'name': name, 'area': round(area, 2), 'label': [sx, sy], 'poly': poly})
        print(f, name, round(area, 2))
out['rooms'] = rooms
out['table'] = TABLE
json.dump(out, open(_os.path.join(BUILD, 'model.json'), 'w'))
