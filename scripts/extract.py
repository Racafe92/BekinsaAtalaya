import os as _os
ROOT = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
BUILD = _os.path.join(ROOT, 'build')   # intermediate files
_os.makedirs(BUILD, exist_ok=True)
import pdfplumber, json, sys, math
import numpy as np, cv2

PDF = _os.path.join(ROOT, 'docs', 'plano-casa-19.pdf')
S = 25.926  # pt per metre (graphic scale bar: 0..5 m = 529.29..658.92)
PX = 100    # raster px per metre (1 cm)
X0 = 335.13; Y0 = 296.69
FLOORS = {'pb': (0.0, (320, 280, 500, 740)), 'pa': (192.30, (515, 230, 700, 700)), 'cu': (408.0, (735, 230, 900, 700))}

pdf = pdfplumber.open(PDF)
p = pdf.pages[0]
objs = p.lines + p.rects + p.curves

def inb(o, b):
    return o['x0'] >= b[0] and o['x1'] <= b[2] and o['top'] >= b[1] and o['bottom'] <= b[3]

def col(o):
    c = o.get('stroking_color')
    return tuple(round(v, 2) for v in c) if isinstance(c, (tuple, list)) else c

def pts(o, off):
    if 'pts' in o and o['pts']:
        return [((x - X0 - off) / S, (y - Y0) / S) for x, y in o['pts']]
    return [((o['x0'] - X0 - off) / S, (o['top'] - Y0) / S), ((o['x1'] - X0 - off) / S, (o['bottom'] - Y0) / S)]

out = {}
for name, (off, b) in FLOORS.items():
    xmin, ymin = (b[0] - X0 - off) / S, (b[1] - Y0) / S
    W = int((b[2] - b[0]) / S * PX) + 1; H = int((b[3] - b[1]) / S * PX) + 1
    def tp(q):
        return (int(round((q[0] - xmin) * PX)), int(round((q[1] - ymin) * PX)))
    hatch = np.zeros((H, W), np.uint8)
    outline = np.zeros((H, W), np.uint8)
    layers = {}
    for o in objs:
        if not inb(o, b):
            continue
        c = col(o); lw = round(o.get('linewidth', 0), 2)
        P = [tp(q) for q in pts(o, off)]
        key = f"{o['object_type']}|{lw}|{c}|{o.get('fill')}"
        layers.setdefault(key, []).append(P)
        if c == (0.5, 0.5, 0.5) and o['object_type'] == 'line' and lw == 0.42:
            (a, bb) = P[0], P[-1]
            dx, dy = bb[0] - a[0], bb[1] - a[1]
            if abs(dx) > 1 and abs(dy) > 1 and 0.5 < abs(dx / dy) < 2:  # diagonal hatch
                cv2.line(hatch, a, bb, 255, 1)
        if c == (0.0, 0.0, 0.0) and lw in (0.51, 0.99):
            for i in range(len(P) - 1):
                cv2.line(outline, P[i], P[i + 1], 255, 1)
    # regions between outlines
    free = cv2.bitwise_not(cv2.dilate(outline, np.ones((2, 2), np.uint8)))
    n, lab = cv2.connectedComponents(free, connectivity=4)
    hd = cv2.dilate(hatch, np.ones((3, 3), np.uint8))
    cnt = np.bincount(lab.ravel(), minlength=n)
    hc = np.bincount(lab.ravel(), weights=(hd > 0).ravel(), minlength=n)
    wall = np.zeros_like(free)
    for i in range(1, n):
        if cnt[i] < 4000000 and hc[i] / cnt[i] > 0.25:
            wall[lab == i] = 255
    wall = cv2.morphologyEx(cv2.bitwise_or(wall, cv2.bitwise_and(outline, cv2.dilate(wall, np.ones((5, 5), np.uint8)))), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    cv2.imwrite(f'{BUILD}/{name}_wall.png', wall)
    cv2.imwrite(f'{BUILD}/{name}_outline.png', outline)
    out[name] = {'xmin': xmin, 'ymin': ymin, 'W': W, 'H': H, 'layers': {k: v for k, v in layers.items()}}
json.dump(out, open(_os.path.join(BUILD, 'layers.json'), 'w'))
print('ok')
