import os as _os
ROOT = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
BUILD = _os.path.join(ROOT, 'build')   # intermediate files
_os.makedirs(BUILD, exist_ok=True)
import json, cv2, numpy as np
W = json.load(open(_os.path.join(BUILD, 'walls.json')))
L = json.load(open(_os.path.join(BUILD, 'layers.json')))

def inter(a, b):
    return a[0] < b[2] - 1e-3 and b[0] < a[2] - 1e-3 and a[1] < b[3] - 1e-3 and b[1] < a[3] - 1e-3

def colors_in(f, box):
    d = L[f]; xmin, ymin = d['xmin'], d['ymin']
    bx = [(box[0] - xmin) * 100 - 6, (box[1] - ymin) * 100 - 6, (box[2] - xmin) * 100 + 6, (box[3] - ymin) * 100 + 6]
    found = set()
    for k, v in d['layers'].items():
        tag = None
        if '(0.0, 0.43, 0.87)' in k: tag = 'blue'
        elif '(0.87, 0.43, 0.0)' in k: tag = 'orange'
        elif '(0.5, 0.5, 0.5)' in k and 'curve' in k: tag = 'arc'
        if not tag: continue
        for P in v:
            for q in P:
                if bx[0] <= q[0] <= bx[2] and bx[1] <= q[1] <= bx[3]:
                    found.add(tag); break
    return sorted(found)

out = {}
for f in ['pb', 'pa', 'cu']:
    R = W[f]['rects']
    gaps = []
    for horiz in (True, False):
        for A in R:
            best = None
            for B in R:
                if horiz:
                    if B[0] < A[2] - 1e-3: continue
                    lo, hi = max(A[1], B[1]), min(A[3], B[3])
                    th = min(A[3] - A[1], B[3] - B[1])
                    if hi - lo < max(0.06, 0.6 * th): continue
                    g = [A[2], lo, B[0], hi]
                    L_ = B[0] - A[2]
                else:
                    if B[1] < A[3] - 1e-3: continue
                    lo, hi = max(A[0], B[0]), min(A[2], B[2])
                    th = min(A[2] - A[0], B[2] - B[0])
                    if hi - lo < max(0.06, 0.6 * th): continue
                    g = [lo, A[3], hi, B[1]]
                    L_ = B[1] - A[3]
                if not (0.45 <= L_ <= 3.8): continue
                if any(inter(g, C) for C in R): continue
                if best is None or L_ < best[0]: best = (L_, g)
            if best:
                g = [round(v, 3) for v in best[1]]
                if g not in [x['box'] for x in gaps]:
                    gaps.append({'box': g, 'horiz': horiz, 'len': round(best[0], 3), 'tags': colors_in(f, g)})
    # merge gaps that overlap (same opening found via sub-rects): keep largest thickness span
    merged = []
    for gp in sorted(gaps, key=lambda x: -((x['box'][2] - x['box'][0]) * (x['box'][3] - x['box'][1]))):
        if any(inter(gp['box'], m['box']) for m in merged): continue
        merged.append(gp)
    out[f] = merged
    print(f, len(merged))
    for i, g in enumerate(merged): print(' ', i, g)
json.dump(out, open(_os.path.join(BUILD, 'gaps.json'), 'w'))
