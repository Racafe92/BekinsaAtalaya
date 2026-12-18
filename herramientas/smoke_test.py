"""Prueba de humo de la lógica de la web SIN la librería 3D real (three.js se sustituye por un doble vacío).
Detecta errores de JavaScript al arrancar y al pulsar los botones. No comprueba el aspecto visual.
Uso: python herramientas/smoke_test.py   (requiere: pip install playwright && playwright install chromium)"""
import os, sys, threading, http.server, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
h = open(os.path.join(ROOT, 'web', 'index.html'), encoding='utf-8').read()
h = h.replace('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js', '/herramientas/mock/three.js')
h = h.replace('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/', '/herramientas/mock/addons/').replace('src="app.js"', 'src="/web/app.js"')
open(os.path.join(ROOT, 'herramientas', '_index_test.html'), 'w', encoding='utf-8').write(h)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8765), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1200, 'height': 800}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://127.0.0.1:8765/herramientas/_index_test.html'); pg.wait_for_timeout(1500)
    for s in ['#catalog button[data-t=sofa3]', '#bRot', '#bDup', '#bDel', '#floors [data-f=pa]', '#views [data-v=plan]', '#views [data-v=walk]', '#views button[data-v="3d"]', '#bMeasure', '#bMeasure', '#bCut', '#bLabels', '#bUndo', '#bRedo', '#bMagnet', '#bMagnet', '#tabs [data-p=fin]', '#swKit [data-k=taupe]', '#bUndo', '#bRedo', '#tabs [data-p=sup]', '#tabs [data-p=sav]', '#tabs [data-p=cat]', '#bClear', '#bPreset']:
        try: pg.click(s, timeout=2000); pg.wait_for_timeout(120)
        except Exception as e: errs.append('no se pudo pulsar ' + s)
    print('Muebles en la distribución:', pg.evaluate("JSON.parse(localStorage.getItem('casa19.v1')).items.length"))
    print('\n'.join(errs) or 'Sin errores de JavaScript')
    b.close()
srv.shutdown()
sys.exit(1 if errs else 0)   # para la integración continua
