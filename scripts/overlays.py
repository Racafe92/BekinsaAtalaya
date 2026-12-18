"""Paso 5: imágenes de control. Renderiza cada planta a 100 px/m con rejilla de 0,5 m, muros en rojo
y huecos candidatos numerados (índices de gaps.json, que son los que usa model.py en OPEN)."""
import os as _os, json, subprocess, cv2, numpy as np
ROOT = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
BUILD = _os.path.join(ROOT, 'build'); PDF = _os.path.join(ROOT, 'docs', 'plano-casa-19.pdf')
S = 25.926; X0 = 335.13; dpi = 100 / S * 72; k = dpi / 72
BB = {'pb': (320, 280, 500, 740), 'pa': (515, 230, 700, 700), 'cu': (735, 230, 900, 700)}; OFF = {'pb': 0, 'pa': 192.3, 'cu': 408}
W = json.load(open(_os.path.join(BUILD, 'walls.json'))); G = json.load(open(_os.path.join(BUILD, 'gaps.json')))
for f, b in BB.items():
    x, y, w, h = [int(round(v * k)) for v in (b[0], b[1], b[2] - b[0], b[3] - b[1])]
    base = _os.path.join(BUILD, f + '_m')
    subprocess.run(['pdftoppm', '-r', str(dpi), '-png', '-singlefile', '-x', str(x), '-y', str(y), '-W', str(w), '-H', str(h), PDF, base], check=True)
    im = cv2.imread(base + '.png'); xmin = (x / k - X0 - OFF[f]) / S; ymin = (y / k - 296.69) / S
    P = lambda px, py: (int(round((px - xmin) * 100)), int(round((py - ymin) * 100)))
    ov = im.copy()
    for r in W[f]['rects']: cv2.rectangle(ov, P(r[0], r[1]), P(r[2], r[3]), (60, 60, 230), -1)
    im = cv2.addWeighted(im, 0.6, ov, 0.4, 0)
    for gx in np.arange(-1, 7, 0.5):
        px = P(gx, 0)[0]; cv2.line(im, (px, 0), (px, im.shape[0]), (0, 160, 0) if gx % 1 == 0 else (180, 220, 180), 1)
    for gy in np.arange(-3, 18, 0.5):
        py = P(0, gy)[1]; cv2.line(im, (0, py), (im.shape[1], py), (0, 160, 0) if gy % 1 == 0 else (180, 220, 180), 1)
        if gy % 1 == 0: cv2.putText(im, str(int(gy)), (2, py - 2), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 120, 0), 1)
    for i, g in enumerate(G[f]):
        bx = g['box']
        if g['len'] > 1.9 and not g['tags']: continue
        p0, p1 = P(bx[0], bx[1]), P(bx[2], bx[3]); cv2.rectangle(im, p0, p1, (0, 200, 0), 2)
        cv2.putText(im, str(i), ((p0[0] + p1[0]) // 2 - 6, (p0[1] + p1[1]) // 2 + 5), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 0, 200), 2)
    cv2.imwrite(_os.path.join(BUILD, f + '_control.png'), im)
print('overlays ok')
