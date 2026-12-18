import os as _os
ROOT = _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__)))
BUILD = _os.path.join(ROOT, 'build')   # intermediate files
_os.makedirs(BUILD, exist_ok=True)
import json
m = json.load(open(_os.path.join(BUILD, 'model.json'), encoding='utf-8'))
R = lambda a: [round(v, 3) for v in a]
FIN = {'Salón-cocina + vestíbulo + escalera': 'madera', 'Lavadero': 'cocina', 'Distribuidor': 'madera', 'Baño PB': 'bano',
       'Dormitorio PB': 'madera', 'Baño 1': 'bano', 'Dormitorio 1': 'madera', 'Vestidor': 'madera', 'Dormitorio 2': 'madera',
       'Baño 2': 'bano', 'Dormitorio 3': 'madera', 'Dormitorio 4': 'madera', 'Pasillo + escalera': 'madera'}
D = {
  'H': 3.0, 'slab': 0.3,
  'floors': {},
  'rooms': {f: [{'n': r['name'], 'a': r['area'], 'fin': FIN[r['name']], 'p': r['poly']} for r in m['rooms'][f]] for f in ['pb', 'pa']},
  # labels: name, area from the plan's table (m2 útiles), position.
  # Dormitorios 3 y 4 llevan las cifras intercambiadas respecto de la tabla del plano (8,14 / 9,23),
  # que las tiene cruzadas: el 4 (izquierda) pierde la esquina de la bañera del baño 2 y es el pequeño.
  'labels': {
    'pb': [['Salón-cocina', 46.12, 3.9, 3.2], ['Vestíbulo', 5.15, 2.6, 10.7], ['Escalera', 3.64, 4.9, 9.6], ['Lavadero', 3.06, 1.4, 8.9],
           ['Distribuidor', 2.17, 1.55, 12.2], ['Baño', 4.00, 1.15, 14.2], ['Dormitorio', 11.81, 4.2, 14.0]],
    'pa': [['Terraza', 8.76, 2.7, 0.75], ['Baño 1', 6.98, 1.2, 4.2], ['Dormitorio 1', 17.04, 3.9, 3.6], ['Vestidor', None, 4.7, 6.45],
           ['Dormitorio 2', 9.02, 1.3, 7.3], ['Pasillo', 7.19, 3.25, 9.6], ['Escalera', 5.57, 5.0, 9.6], ['Baño 2', 4.34, 1.0, 10.9],
           ['Dormitorio 4', 8.14, 1.3, 14.0], ['Dormitorio 3', 9.23, 4.5, 13.6]],
    'cu': [['Solárium', 61.22, 2.0, 4.8]],
  },
  'table': m['table'],
}
for f in ['pb', 'pa', 'cu']:
    F = m['floors'][f]
    D['floors'][f] = {'w': [R(r) for r in F['walls']], 'o': [dict({'b': R(o['box']), 'ax': o['axis'], 't': o['type'], 's': o['sill'], 'h': o['head']}, **({'sw': o['swing']} if 'swing' in o else {})) for o in F['openings']],
                      'arm': [{'b': R(a['box']), 'fr': a['front'], 'k': a['kind']} for a in F['wardrobes']]}
# UTF-8 y saltos LF explícitos: en Windows Python usa cp1252 y CRLF por defecto y rompería los acentos de la web
_txt = json.dumps(D, separators=(',', ':'), ensure_ascii=False)
with open(_os.path.join(BUILD, 'data.json'), 'w', encoding='utf-8', newline='\n') as _f: _f.write(_txt)
print(len(_txt))
# publicar en la web y en datos/
with open(_os.path.join(ROOT, 'web', 'data.js'), 'w', encoding='utf-8', newline='\n') as _f: _f.write('export default ' + _txt + ';\n')
import shutil
for _n in ['model.json', 'data.json', 'walls.json', 'gaps.json']: shutil.copy(_os.path.join(BUILD, _n), _os.path.join(ROOT, 'datos', _n))
print('web/data.js actualizado')
