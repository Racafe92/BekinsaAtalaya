import os as _os
ROOT = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
BUILD = _os.path.join(ROOT, 'build')   # intermediate files
_os.makedirs(BUILD, exist_ok=True)
import json, cv2, numpy as np, pdfplumber
S = 25.926; X0 = 335.13; Y0 = 296.69
OFF = {'pb': 0.0, 'pa': 192.30, 'cu': 408.0}
BB = {'pb': (320, 280, 500, 740), 'pa': (515, 230, 700, 700), 'cu': (735, 230, 900, 700)}
L = json.load(open(_os.path.join(BUILD, 'layers.json')))
pdf = pdfplumber.open(_os.path.join(ROOT, 'docs', 'plano-casa-19.pdf')); p = pdf.pages[0]

def m(x, off): return (x - X0 - off) / S

res = {}
for f in ['pb', 'pa', 'cu']:
    d = L[f]; H, W = d['H'], d['W']; xmin, ymin = d['xmin'], d['ymin']
    mask = cv2.imread(f'{BUILD}/{f}_hm.png', 0)
    mask = (mask > 0).astype(np.uint8) * 255
    b = BB[f]
    pillars = []
    for r in p.rects:
        if r['linewidth'] > 0.9 and r['x0'] >= b[0] and r['x1'] <= b[2] and r['top'] >= b[1] and r['bottom'] <= b[3]:
            x0, x1 = m(r['x0'], OFF[f]), m(r['x1'], OFF[f]); y0, y1 = (r['top'] - Y0) / S, (r['bottom'] - Y0) / S
            pillars.append([x0, y0, x1, y1])
            cv2.rectangle(mask, (int(round((x0 - xmin) * 100)), int(round((y0 - ymin) * 100))), (int(round((x1 - xmin) * 100)) - 1, int(round((y1 - ymin) * 100)) - 1), 255, -1)
    # fill small holes (pillar outlines etc.) except big hollow shafts
    n, lab, st, _ = cv2.connectedComponentsWithStats(mask, connectivity=4)
    keep = np.zeros_like(mask)
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a < 500: continue
        if w < 70 and h < 70 and a / (w * h) < 0.75: continue
        keep[lab == i] = 255
    # fill internal holes smaller than 0.05 m2 (outline gaps)
    inv = cv2.bitwise_not(keep)
    n2, lab2, st2, _ = cv2.connectedComponentsWithStats(inv, connectivity=4)
    for i in range(1, n2):
        if st2[i][4] < 300: keep[lab2 == i] = 255
    # rect decomposition (row runs merged vertically)
    rects = []; openr = {}
    for yy in range(H + 1):
        runs = set()
        if yy < H:
            row = keep[yy] > 0
            dd = np.diff(np.concatenate([[0], row.astype(np.int8), [0]]))
            st_ = np.where(dd == 1)[0]; en = np.where(dd == -1)[0]
            runs = set(zip(st_.tolist(), en.tolist()))
        nopen = {}
        for r in runs:
            if r in openr: nopen[r] = openr[r]
            else: nopen[r] = yy
        for r, y0 in openr.items():
            if r not in runs: rects.append((r[0], y0, r[1], yy))
        openr = nopen
    # merge small slivers: drop rects thinner than 2 cm in both? keep all; convert to metres
    R = [[round(xmin + a / 100, 3), round(ymin + b_ / 100, 3), round(xmin + c / 100, 3), round(ymin + e / 100, 3)] for a, b_, c, e in rects]
    cv2.imwrite(f'{BUILD}/{f}_final.png', keep)
    res[f] = {'rects': R, 'pillars': pillars, 'xmin': xmin, 'ymin': ymin, 'W': W, 'H': H}
    print(f, len(R))
json.dump(res, open(_os.path.join(BUILD, 'walls.json'), 'w'))

# ---- snap to outline grid ----
def snap(f):
    d = L[f]; xmin, ymin = d['xmin'], d['ymin']
    keep = cv2.imread(f'{BUILD}/{f}_final.png', 0)
    xs = set(); ys = set()
    for k, v in d['layers'].items():
        if '(0.0, 0.0, 0.0)' in k and ('|0.51|' in k or '|0.99|' in k):
            for P in v:
                for i in range(len(P) - 1):
                    a, b_ = P[i], P[i + 1]
                    if a[0] == b_[0] and abs(a[1] - b_[1]) > 3: xs.add(a[0])
                    if a[1] == b_[1] and abs(a[0] - b_[0]) > 3: ys.add(a[1])
    # also edges from mask itself where no outline is near (fallback): use mask transitions histogram
    colt = np.abs(np.diff((keep > 0).astype(np.int16), axis=1)).sum(0)
    rowt = np.abs(np.diff((keep > 0).astype(np.int16), axis=0)).sum(1)
    for i in np.where(colt > 40)[0]:
        if min([abs(i + 1 - x) for x in xs] + [99]) > 3: xs.add(int(i + 1))
    for i in np.where(rowt > 40)[0]:
        if min([abs(i + 1 - y) for y in ys] + [99]) > 3: ys.add(int(i + 1))
    xs = sorted(set([0, keep.shape[1]] + list(xs))); ys = sorted(set([0, keep.shape[0]] + list(ys)))
    # dedupe close coordinates (<=1px)
    def dd(a):
        o = [a[0]]
        for v in a[1:]:
            if v - o[-1] > 1: o.append(v)
        return o
    xs = dd(xs); ys = dd(ys)
    G = np.zeros((len(ys) - 1, len(xs) - 1), bool)
    for j in range(len(ys) - 1):
        for i in range(len(xs) - 1):
            c = keep[ys[j]:ys[j + 1], xs[i]:xs[i + 1]]
            if c.size and (c > 0).mean() > 0.5: G[j, i] = True
    # merge
    rects = []; openr = {}
    for j in range(len(ys)):
        runs = set()
        if j < len(ys) - 1:
            i = 0
            while i < len(xs) - 1:
                if G[j, i]:
                    k = i
                    while k < len(xs) - 1 and G[j, k]: k += 1
                    runs.add((i, k)); i = k
                else: i += 1
        nopen = {}
        for r in runs: nopen[r] = openr.get(r, j)
        for r, j0 in openr.items():
            if r not in runs: rects.append((xs[r[0]], ys[j0], xs[r[1]], ys[j]))
        openr = nopen
    out = np.zeros_like(keep)
    for a, b_, c, e in rects: out[b_:e, a:c] = 255
    cv2.imwrite(f'{BUILD}/{f}_snap.png', out)
    return [[round(xmin + a / 100, 3), round(ymin + b_ / 100, 3), round(xmin + c / 100, 3), round(ymin + e / 100, 3)] for a, b_, c, e in rects]

for f in ['pb', 'pa', 'cu']:
    res[f]['rects'] = snap(f); print('snapped', f, len(res[f]['rects']))
json.dump(res, open(_os.path.join(BUILD, 'walls.json'), 'w'))
