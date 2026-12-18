# Casa 19 · La Atalaya en 3D

Modelo 3D a escala de la Casa 19, construido a partir del plano de Bekinsa, para amueblarla y tomar medidas.

**Abrir el modelo:** https://racafe92.github.io/BekinsaAtalaya/ (también en https://claude.ai/artifact/JaAeziLyRJudSeEwBuA8oG, donde además se pueden guardar distribuciones con nombre y descargar el modelo).

La web de GitHub Pages se publica sola con cada push a `main` que toque `web/` (workflow `.github/workflows/pages.yml`).

## Usarlo en local

```
python herramientas/servidor.py
```

Después abre http://localhost:8000. En local funciona todo salvo guardar distribuciones con nombre y las descargas; los cambios se guardan solos en el navegador.

## Regenerar la geometría desde el plano

```
pip install pdfplumber opencv-python numpy
python scripts/build.py
```

También hace falta `pdftoppm` (Poppler) y el plano original en `docs/plano-casa-19.pdf`, que no está en el repositorio. El resultado sustituye `web/data.js`, y en `build/*_control.png` quedan las imágenes para revisar muros y huecos.

## Probar la página

```
node --test "herramientas/pruebas/*.test.mjs"
pip install playwright && playwright install chromium
python herramientas/smoke_test.py
```

Las dos pruebas se pasan también en GitHub antes de publicar la página.

En `CLAUDE.md` están todos los detalles: coordenadas, supuestos, acabados y cómo se comprobaron las medidas.
