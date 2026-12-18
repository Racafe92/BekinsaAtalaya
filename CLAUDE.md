# CasaBekinsa · Modelo 3D de la Casa 19 (La Atalaya)

Modelo 3D interactivo, a escala, de la **Casa 19** de la promoción *La Atalaya* (Bekinsa, manzana UG-25, Entrenúcleos, Dos Hermanas, Sevilla). Sirve para **amueblar** con muebles de medidas reales y **medir** distancias. La siguiente fase prevista es sacar **renders fotorrealistas** exportando el modelo (.glb/.obj) a Blender, Homestyler o una herramienta similar.

El usuario (Rafael) escribe en español: responde y nombra todo lo visible en español de España. Las medidas importan mucho: cualquier cambio de geometría tiene que pasar las comprobaciones de la sección *Medidas*.

## Dónde vive

- **Artefacto publicado** (privado del usuario): https://claude.ai/artifact/JaAeziLyRJudSeEwBuA8oG
  - slug `8e4cda0e-d1a0-4fb5-b969-5658d0631a5f`. Tiene ocho ficheros (`index.html`, `app.js`, `data.js`, `materials.js`, `house.js`, `catalog.js`, `furniture.js` y `logic.js`) y las capacidades `db` (distribuciones guardadas, colección `distribuciones`) y `downloads` (exportaciones).
  - Para actualizarlo, publica con `publish_files` en modo `patch` y el `base_version` vigente (consúltalo con `get_artifact`).
- **Código fuente**: carpeta `web/` de este proyecto. Es la copia de referencia: edita aquí y vuelve a publicar.

## Estructura

```
web/            Página publicada (three.js r160 vía importmap de jsDelivr, módulos ES sin compilar):
                  index.html (UI) · app.js (estado, interacción, panel, exportación, arranque)
                  data.js (geometría generada) · materials.js (texturas y materiales) · house.js (casa, parcela, mobiliario fijo, OBST, fusión)
                  catalog.js (catálogo T y PRESET, datos puros) · furniture.js (modelos 3D de los muebles) · logic.js (lógica pura, probada con Node)
scripts/        Cadena que extrae la geometría del PDF y genera web/data.js  ->  python scripts/build.py
datos/          Copia de los JSON generados (model.json, data.json, walls.json, gaps.json)
docs/           Plano original (plano-casa-19.pdf), memoria de calidades y, en plano-trabajo/, imágenes de control
herramientas/   pruebas/ (pruebas de logic.js con node --test), smoke_test.py + doble vacío de three.js, servidor.py
build/          (se genera, ignorado) intermedios de la cadena
```

## Sistema de coordenadas y convenciones

- **Plano**: x hacia la derecha (medianera derecha), y hacia abajo (desde el jardín trasero hacia la calle), en metros. Origen en la cara exterior de la esquina superior izquierda del pilar trasero izquierdo (PDF x = 335,13 pt, y = 296,69 pt).
- **three.js**: X = x, Z = y, Y hacia arriba.
- **Plantas**: `pb` (baja, z = 0), `pa` (alta, z = 3,00), `cu` (cubierta, z = 6,00). Entre plantas hay 3,00 m, con forjado de 0,30 y altura libre de 2,70. **Son supuestos**: el plano no da alturas.
- En el PDF las plantas están desplazadas en x: pa +192,30 pt y cu +408,0 pt respecto de pb. Se alinearon con los pilares (rectángulos negros de 0,99 pt), que coinciden en y.
- **Giro de los muebles** (`r`, en grados): con r = 0 el frente mira a +y (hacia la calle); r = 90 mira a +x; r = −90 mira a −x.
- Cada mueble es `{id, t, x, y, r, w, d, h, e, c, l}`: tipo, centro, giro, ancho, fondo, alto, elevación, color y planta.

## Medidas (no romperlas)

- **Escala**: 25,926 pt/m, sacada de la escala gráfica (de 0 a 5 m entre x = 529,29 y 658,92 pt). El dibujo está a ~1:109 en A3; **no es 1:1**.
- **Comprobación independiente**: en el plano el vaso de la piscina mide 5,000 × 2,999 m, igual que los 5×3 m de la memoria. **Pero el usuario confirmó (dic 2026) que en obra la lámina de agua es de 6 × 3 m**, así que el modelo usa 6 × 3: se alargó 1 m hacia la izquierda (`POOL_I` x −1,10 a 4,90) y las tumbonas del `PRESET` se movieron a x −2,95 (el usuario las veía demasiado pegadas). `start()` también mueve a x −2,95 las tumbonas guardadas en localStorage que sigan en las posiciones antiguas del preset (x −2,30 o −2,55); las distribuciones guardadas con nombre en `db` no se migran.
- **Superficies**: el modelo da un 2–5 % más que la tabla de superficies útiles del plano, porque se mide de tabique a tabique sin revestir. Pasillo + escalera da 12,79 m² frente a 12,76; dormitorio 1 + vestidor, 17,14 frente a 17,04. Las cifras de la tabla del plano están en `datos/data.json -> table`.
- En la tabla del plano el dormitorio 3 (8,14) y el 4 (9,23) **están cruzados** (revisado con el usuario, dic 2026): los dos miden 2,63 m de ancho, pero el 4 (izquierda, junto al baño 2) pierde la esquina de la bañera, así que es el pequeño (modelo: D3 9,46, D4 8,34). Los rótulos 3D (`labels` en `data.py`) y la pestaña de superficies (`fillSurfaces()`) ya usan D3 = 9,23 y D4 = 8,14; `table` conserva la tabla del plano tal cual. El pasillo es 7,19 (no 7,18). La pestaña compara plano y modelo estancia a estancia.

## Cómo se extrajo la geometría (scripts/)

1. `extract.py`: lee los vectores del PDF con pdfplumber y los agrupa por capa (color y grosor) para cada planta. Resultado: `build/layers.json`.
2. `hatch_mask.py`: los muros son el **rayado gris diagonal** (0,5, 0,5, 0,5, grosor 0,42); con cierre morfológico se obtiene una máscara a 1 cm/px.
3. `walls.py`: añade los pilares, quita el ruido (rayados de muebles), descompone en rectángulos y los **ajusta a las líneas negras de contorno** del plano (grosor 0,51). Resultado: `walls.json`.
4. `gaps.py`: busca los huecos entre muros alineados y los etiqueta por el color del símbolo: azul (0, 0,43, 0,87) = ventana o vidrio, naranja = puerta o armario, arco gris = batiente.
5. `overlays.py`: genera `build/*_control.png`, el plano con rejilla de 0,5 m y los huecos **numerados**.
6. `model.py`: **la clasificación de huecos es manual** (`OPEN`: índice de gaps.json, tipo, alféizar y dintel) y también la de los armarios empotrados (`ARM`). Si cambia el orden de gaps.json, revisa los índices con las imágenes de control. También calcula las áreas por estancia (relleno desde semillas) y las compara con la tabla del plano.
7. `data.py`: genera `data.json`, `web/data.js` y la copia en `datos/`.

**Sentido de apertura de las puertas**: `model.py` (`swing()`) lo lee de los arcos grises de batiente del plano para las puertas de paso, la de entrada y las de vidrio. Cada hueco que lo tiene lleva `sw: [lado, bisagra]`: lado +1 abre hacia +y (si el hueco va a lo largo de x) o hacia +x (si va a lo largo de y), y −1 al revés; bisagra 0 en el extremo bajo (x0 o y0) y 1 en el alto. Hay 5 en planta baja, 6 en la alta y 1 en la cubierta. La puerta de vidrio del salón al porche (x −0,07, y 3,29) no tiene arco: será corredera.

La cadena es determinista: `python scripts/build.py` reproduce exactamente el `web/data.js` publicado. Necesita Python 3, pdfplumber, opencv-python, numpy y el programa `pdftoppm` (poppler).

## Supuestos y simplificaciones (díselos al usuario si pregunta)

- **Alturas**: las de arriba. Dinteles a 2,03 m en puertas de paso, 2,10 m en ventanas y puertas exteriores y 2,20 m en ventanales. Alféizares de 0,90 m en dormitorios, 1,00 m en la cocina y 1,40 m en baños.
- **Escaleras**: peldaños volados de roble de 7 cm, sin tabica, con barandilla de vidrio sin perfiles en el lado abierto de cada tramo solo en la de planta baja (renders de bekinsa.es y confirmación del usuario). **La de planta alta a cubierta no es volada** (confirmado): peldaños macizos y sin vidrio, `buildStair(..., floating=false)`. En U, 3 + 2 compensados + 7 + 2 compensados + 3 = 17 huellas, 18 contrahuellas de 16,7 cm, en la caja x 3,67–5,55 e y 7,51–11,53. La de la planta alta tiene la banda superior de 0,83 m para que no choque con el forjado de cubierta.
- **Puertas interiores**: solo el marco blanco, sin hoja, para que no estorben al amueblar. Las exteriores y los ventanales llevan carpintería antracita y vidrio.
- **Techo del porche**: losa de y −2,55 a −0,12 al nivel de la planta alta, sin apoyos visibles. La terraza de la planta alta tiene barandilla de vidrio en y ≈ −0,14 y x ≈ −0,10.
- **Cubierta**: casetón de escalera con interior en dos zonas (`CASETON` en house.js), pretiles de 1,00 m, termo de aerotermia y condensadoras. Las chimeneas son los dos bloques de x < 1.
- **Exterior**: zonas de la parcela leídas a ojo del plano general (césped, gres, aparcamiento, tendedero, jardín delantero con jardineras) y vallas de 2,00 m. Parcela de x −4,0 a 5,7 e y −10,75 a 19,3 (292,5 m²).
- **Mobiliario fijo**: cocina amueblada con isla, sanitarios y lavadero, según el plano. **No se puede mover**: está en `buildFixtures()` y cuenta como obstáculo para las cotas.

## Acabados (memoria de calidades)

- **Suelo**: laminado Pergo AC4 *Wildwood Oak*, con rodapié blanco.
- **Baños**: gres Pamesa Atalpha 45×45, en marfil o ceniza.
- **Cocina y lavadero**: Atalpha 45×45, en marengo o taupé.
- **Exterior y solárium**: según la memoria, STN Elementi Beige 30×60. Se mantiene en la terraza y la cubierta. **En planta baja se ha cambiado por lo que se ve en obra**: losas claras color crema de 60×30 (`M.slab`) en el porche, la terraza lateral, el tendedero, el acceso y la zona delantera, y adoquín de hormigón gris oscuro de 20×10 (`M.paver`) en el aparcamiento.
- **Fachada**: ladrillo caravista **color salmón** con llaga clara (confirmado por el usuario y por las fotos de obra). Los cantos de forjado se ven de ladrillo, no blancos. Recercados blancos de ~10 cm en las ventanas y albardilla blanca en los pretiles.
- **Carpintería**: PVC con persianas de aluminio, en antracita.
- **Puertas**: lacadas en blanco; la de la cocina con vidrio traslúcido. Armarios lacados en blanco.
- **Opciones**: césped artificial.
- **Piscina**: 6 × 3 m de lámina de agua (confirmado por el usuario; la memoria dice 5×3).

Las texturas son procedurales (canvas) y miden en metros: las UV de las cajas se escalan con `boxGeo()` y las de Shape/Extrude con las coordenadas del mundo.

## Detalles técnicos de la web que conviene saber

- **«Paredes bajas»**: un `clipPlane` global a `FZ + 1,20` sobre los materiales de muro. Las **tapas de sección** (`CAPS`, `capG`) se dibujan a esa altura para que el corte se vea macizo. Todo muro que cruce el corte tiene que pasar por `addWall()` para que se registre su tapa.
- **Z-fighting** (el usuario lo detectó): se usa `logarithmicDepthBuffer`, near de 0,1 y capas separadas por niveles. Suelo de estancias +0,012, gres de cocina +0,022, losa de planta baja −0,004, techos −0,012, césped −0,01, aparcamiento −0,02, terreno −0,06 y muebles a +0,024. **No juntes superficies a menos de ~1 cm.** Los muros usan FrontSide.
- **Cotas de un mueble**: rayos en 2D contra `OBST[planta]` (muros, armarios, huecos con alféizar, mobiliario fijo, pretiles).
- **Estado**: `S = {items, meas, fin}`. Se guarda solo en localStorage (`casa19.v1`) y en `claude.hot`. Las distribuciones con nombre van a `db` (`distribuciones/<id>`).
- **Exportación**: GLB + OBJ + MTL dentro de un .zip comprimido (`zip()` de logic.js, deflate con `CompressionStream`; si no existe, sin comprimir). `downloads` no admite .glb suelto. Los grupos se llaman «Exterior», «Planta baja», «Planta alta», «Cubierta» y «Muebles»; cada mueble, «<nombre> <id>», y las mallas fusionadas, como su material (`NAMES` en materials.js, sin espacios porque el OBJ escribe `usemtl <nombre>`). Lo que lleva `userData.noExport` (tapas de sección, batientes) no se exporta; la rejilla y los contornos de choque cuelgan de la escena y tampoco.
- **Móvil**: la clase `.mob` en `<html>` (consulta `MOB` en app.js: ancho ≤ 700 px, o alto ≤ 500 px con puntero táctil) convierte el panel en una hoja inferior (`aside[data-sheet=closed|half|full]`, función `sheet()`), lleva el selector de plantas a la vista y muestra `#selbar` con el mueble seleccionado. La clase `.touch` cambia los textos de ayuda. En táctil un mueble se toca primero para seleccionarlo y solo entonces se arrastra.
- **Distribución del arquitecto**: es `PRESET` (los muebles dibujados en el plano). Se carga la primera vez, y el botón «Muebles del plano del arquitecto» la pone en lugar de los muebles que haya (se puede deshacer).
- **Rendimiento** (dic 2026): `mergeByMaterial()` fusiona al arrancar toda la geometría fija de cada planta y del exterior en una malla por material (de ~1.700 llamadas de dibujo a ~130). Los muebles se fusionan uno a uno en `buildItem()`. Las tapas de sección (`capG`, `userData.keepApart`) se fusionan aparte porque se encienden y apagan juntas. Con `?sinfusion` en la URL se salta la fusión, para comparar. Si añades geometría fija, créala antes de la fusión (al final del arranque); si algo tiene que poder moverse o esconderse por separado, ponle `userData.noMerge` o mételo en un grupo con `keepApart`.
- **Dibujo bajo demanda**: el bucle solo dibuja si `redraw > 0`. Cualquier interacción con la página (clic, tecla, rueda, arrastre) llama a `invalidate()`, igual que `applyFloor`, `updateDims`, `frame`, `resize` y `applyFin`. Las sombras no se recalculan en cada fotograma (`shadowMap.autoUpdate = false`): las pide `invalidateShadows()` al cambiar muebles, plantas visibles o el corte. Si añades algo que cambie la imagen sin pasar por esas funciones (un temporizador, una carga asíncrona), llama a `invalidate()`.
- **Materiales de muebles**: `mat()` los comparte por color, rugosidad y cara; no los modifiques en sitio. Las líneas de cotas y medidas comparten esfera y materiales, y `dropObj()` libera lo demás.
- **Deshacer**: cada instantánea guarda `items`, `meas` y `fin` (los acabados también se deshacen). Al cambiar un acabado se crea un objeto `S.fin` nuevo y se llama a `commit()`. ↶ y ↷ se desactivan cuando no hay nada (`undoBtns()`).
- **Imán**: al arrastrar, `magnet()` (logic.js) pega el mueble a una cara de `OBST` o de otro mueble (`otherRects()`) si está a menos de 5 cm y enfrentado. Con Mayús o Alt se arrastra libre; el botón «Imán» lo apaga. Con las flechas no actúa (si no, un mueble pegado no se podría separar 1 cm).
- **Choques**: `findClashes()` marca con un contorno rojo en el suelo los muebles que se meten más de 1 cm en una pared, en un mueble fijo o en otro mueble. No cuentan alfombras ni sombrillas, lo que está encima de otra cosa (la tele sobre su mueble) ni las sillas, taburetes y sillones bajo mesas y escritorios (`mayOverlap()`). El panel de selección avisa y da la distancia libre a paredes y a muebles. En `PRESET` el mueble de TV, la tele y el escritorio se separaron 6–8 cm de las pilastras en las que se metían.
- **Vista 2D**: batientes de puertas (`swingG`, hoja y arco discontinuo a partir de `sw`), rejilla de 0,5 m (más marcada cada metro) a la altura de la planta activa y barra de escala (`#scale`, `updateScale()`). Solo se ven en «Planta 2D» (`applyPlanAids()`).
- **Paseo**: W/S o ↑/↓ avanzan, A/D dan el paso lateral y ←/→ giran. Choca con `OBST` (radio de 0,22 m) menos las puertas y puertas de vidrio, que se cruzan; cada eje se prueba por separado para deslizar por la pared.
- **Carga de distribuciones**: todo lo que entra (localStorage, `db`, .json importado) pasa por `cleanItems()`/`cleanMeas()`. Las holguras del mueble seleccionado van en `selDist`, fuera del mueble. Guardar con un nombre que ya existe pide confirmación (`slugOf()` quita las tildes).

## Cómo probar

- **Lógica pura**: `node --test "herramientas/pruebas/*.test.mjs"` (Node 22 o posterior). Prueba logic.js y catalog.js con data.js: huellas, rayos, imán, choques (la distribución del arquitecto no debe chocar), limpieza de datos, migración de tumbonas, batientes y el ZIP.
- **Prueba de humo**: `python herramientas/smoke_test.py`. Necesita playwright. Sustituye three.js por un doble vacío: detecta errores de JavaScript, **no** el aspecto. Si hay errores, sale con código 1.
- **Integración continua**: `.github/workflows/pages.yml` pasa las dos pruebas antes de publicar en GitHub Pages; si fallan, no se publica.
- **Aspecto real**: `python herramientas/servidor.py` (sirve `web/` en http://localhost:8000 sin caché; es la configuración `web` de `.claude/launch.json`, en el puerto 8010). En localhost la página expone `window.__c19` (renderer, escena, estado, cámara activa, selección, `exportRoot`…) para comprobar cosas desde la consola. Hace falta servidor, porque los módulos ES no cargan con `file://`. En local no hay `db` ni `downloads`; la página lo detecta y lo oculta.
- Desde la sesión de Claude en la nube no se pudo ver el 3D, porque jsDelivr no era accesible. El usuario lo revisa en claude.ai.

## Fotos de obra (recursos/Fotos Construcción, sep–nov 2026)

Aplicado en el modelo (dic 2026):
- Voladizo blanco sobre el retranqueo de la entrada (fachada izquierda), retranqueo chapado en piedra clara y zócalo de piedra de 0,90 m en esa fachada (extensión supuesta) y en toda la fachada de la calle. Lo confirmó el usuario y lo respalda una foto de septiembre (IMG-20260927-WA0011): el ladrillo de la fachada de la calle acaba a la misma altura que en el lateral y debajo queda una banda gris aún sin chapar. Las fotos no muestran si el zócalo sigue por el lateral más allá de la entrada, hacia el fondo, ni si hay zócalo en la fachada trasera. Bajo la ventana del dormitorio de planta baja baja a 0,84 m para no chocar con el alféizar.
- La fachada de la calle tiene **2 ventanas en planta alta** (confirmado). Las fotos con más ventanas muestran también la casa pareada del vecino.
- Valla a la calle: puerta corredera de coche y cancela peatonal de lamas grises verticales, murete blanco de 0,80 m con lamas encima, pilares blancos y caja de contadores blanca. Laterales: murete y malla electrosoldada blanca. Fondo: muro de hormigón de 2,00 m. El usuario confirma que la valla es gris (las lamas rojo óxido de algunas fotos son de otras casas).
- Piscina: gres gris efecto piedra en vaso y coronación. Según el vídeo de obra (VID-20261106), el lado largo va paralelo al muro del fondo. En el extremo derecho (+x, mirando desde la casa) hay una repisa ancha de unos 1,5 m pegada al muro del fondo, con unos 30 cm de agua; en el lado de la casa hay una **escalera romana** (confirmada por el usuario): 4 peldaños de 30 cm de contrahuella y 35 de huella, de 1,20 m de ancho, que bajan hacia el centro. Las medidas son estimadas.
- Casetón con losa blanca gruesa y aleros.
- Ducha de la piscina, según el plano: plato de 0,80 × 0,80 pegado a la coronación en la esquina derecha del lado de la casa (x 4,40 a 5,20, y −6,19 a −5,39). Columna de acero inoxidable en el lado del grifo, hacia la medianera.
- Pasillo pavimentado sin césped bajo la ventana de la cocina (confirmado por el usuario): x −1,08 a −0,08 e y 4,40 a 6,90. El ancho de 1,00 m es un supuesto.
- Corregido: `buildFloor('cu')` no se llamaba, así que el casetón y las chimeneas no existían. Además el terreno tapaba el vaso de la piscina.

## Pendiente / ideas

- Que el usuario confirme las alturas reales (suelo a suelo, techos, alféizares) y alguna cota de obra para validar.
- Renders fotorrealistas: exportar el .glb, montar materiales PBR en Blender (o Homestyler) y preparar la iluminación.
- Posibles mejoras: hojas de puerta con sentido de apertura, persianas, rodapiés, enchufes y puntos de luz, sótano opcional (+70 m² según la web), vecinos adosados como volumen de contexto.
