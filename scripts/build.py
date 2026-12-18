"""Ejecuta toda la cadena: plano PDF -> datos del modelo -> web/data.js. Uso: python scripts/build.py"""
import os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
for s in ['extract.py', 'hatch_mask.py', 'walls.py', 'gaps.py', 'overlays.py', 'model.py', 'data.py']:
    print('==>', s); subprocess.run([sys.executable, os.path.join(HERE, s)], check=True)
