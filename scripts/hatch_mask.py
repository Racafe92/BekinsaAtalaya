"""Paso 2: máscara de muros a partir del rayado (hatch) gris diagonal de cada planta -> build/{pb,pa,cu}_hm.png"""
import os as _os, json, cv2, numpy as np
ROOT = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
BUILD = _os.path.join(ROOT, 'build')
L = json.load(open(_os.path.join(BUILD, 'layers.json')))
for f in ['pb', 'pa', 'cu']:
    d = L[f]; H, W = d['H'], d['W']
    h = np.zeros((H, W), np.uint8)
    for k, v in d['layers'].items():
        gray = '(0.5, 0.5, 0.5)' in k and ('line|0.42' in k or 'curve|0.42' in k)
        if not gray: continue
        for P in v:
            for i in range(len(P) - 1):
                a, b = tuple(P[i]), tuple(P[i + 1]); dx = b[0] - a[0]; dy = b[1] - a[1]
                if abs(dx) > 1 and abs(dy) > 1 and 0.5 < abs(dx / dy) < 2: cv2.line(h, a, b, 255, 2)
    m = cv2.morphologyEx(h, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    cv2.imwrite(_os.path.join(BUILD, f + '_hm.png'), m)
print('hatch ok')
