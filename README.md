# Cubemundo

Un juego original de construcción y supervivencia por bloques, creado desde cero con HTML5, Canvas/WebGL, CSS y JavaScript puro. **v0.3.0** · Sin frameworks, sin dependencias y sin recursos externos.

> **Demo en vivo:** https://emilianordz-dev.github.io/cubemundo/

![Cubemundo: paisaje generado por el motor](docs/captura-juego.jpg)

*Captura tomada con las texturas generadas por defecto. El mundo, la interfaz y el arte son originales del proyecto.*

---

## Características

- **Mundo procedural infinito:** biomas (llanura, bosque, abedulares, taiga, desierto, playa, océano, montañas y nieve), cuevas, minerales, árboles, lagos y costas.
- **Renderizado WebGL:** chunks mallados con caras ocultas, iluminación de cielo y de bloque, oclusión ambiental suave, agua transparente, niebla, nubes, sol, luna y estrellas.
- **Ciclo de día y noche** de 20 minutos, con paleta de cielo, luz ambiental y criaturas que cambian de comportamiento.
- **Nether funcional:** marco de obsidiana, mechero, viaje ida y vuelta, generación propia con mar de lava, netherrack, alma, cuarzo, magma y glowstone, sala segura de llegada y puerco zombi.
- **Manos y perspectivas:** mano principal siempre visible, mano secundaria solo con objeto (F), modelo de jugador de 1.875 m y ciclo de cámara F5 (primera, tercera detrás, tercera delante).
- **Física y colisiones:** caminar, esprintar, agacharse, saltar, nadar, bucear, caer con daño y volar en creativo. Hitbox con subpasos, expulsión antiatascos y salto de emergencia si el jugador queda dentro de un bloque.
- **Minado y construcción:** selección de bloque, grietas progresivas, herramientas con durabilidad y velocidad, colocación con soporte y orientación, gravedad de arena/grava, antorchas y calabazas talladas.
- **Crafteo completo:** cuadrícula 2×2 en el inventario y 3×3 en la mesa de trabajo, recetas con forma, sin forma, reflejadas y por etiquetas.
- **30 objetos funcionales nuevos:** herramientas de cobre, tijeras, cubos de agua/lava/leche, brújula, reloj, patata, zanahoria, azúcar, tarta de calabaza, cuencos, estofados, manzana dorada, faroles y antorchas especiales. Recetas reales de Minecraft 1.21.4/1.21.9.
- **Libro de recetas:** catálogo buscable, filtro de recetas fabricables, detalle de ingredientes y auto-relleno de la cuadrícula.
- **Horno:** fundición de minerales, cocción de comida, combustible con duración, progreso visual y bloque encendido.
- **Inventario:** 36 espacios, barra rápida de 9, pilas, división con clic derecho, movimiento rápido con Shift, cursor flotante, tooltips y barras de durabilidad.
- **Once criaturas:** cerdo, vaca, oveja, gallina, conejo, lobo, zombi, esqueleto, creeper, araña y puerco zombi del Nether. Hitboxes exactas de Java, modelos de cajas medidos, animaciones, IA de paseo/persecución, combate, botín, sonidos y despawn.
- **Conejo y esqueleto cuidados al detalle:** el conejo usa las proporciones del rediseño de Java 26.1 (cuerpo 8×6×10, orejas 2×5×1, cola 4×4×4) y el esqueleto tiene una rejilla real de 4 pares de costillas con columna, esternón y pelvis, en lugar de un torso macizo.
- **Supervivencia:** salud, regeneración lenta, caída, ahogo con burbujas, lava, muerte y reaparición.
- **Objetivos guiados:** una pequeña progresión de primeros pasos (madera, mesa, pico, horno, hierro y diamante).
- **Paquetes de texturas:** importador local compatible con **Java (.zip)** y **Bedrock (.mcpack)** desde **Ajustes → Texturas**, con conversión de nombres y persistencia del atlas en el navegador.
- **Sonido procedural:** pasos por material, golpes, recogida, criaturas, ambiente, música generativa y interfaz mediante Web Audio API.
- **Guardado:** partida, mundo, cambios de bloques, hornos, inventario, salud, tiempo y objetivos en localStorage; autoguardado periódico.
- **Interfaz completa:** menú animado, carga con consejos, pausa, ajustes, ayuda, créditos, chat de comandos, F3, capturas y pantalla de muerte.
- **Sin recursos de terceros incluidos:** la base gráfica y sonora se genera por código. Las capturas del README usan esa base.

### Rendimiento (v0.3.0)

La v0.3.0 reescribe las rutas calientes sin cambiar la UX/UI: caché acolchada de chunks, luz y AO en una sola pasada, tablas precalculadas, escrituras directas en arrays tipados, vistas de malla sin copias, buffers dinámicos reutilizados y modelos de criatura cacheados.

| Medida | v0.2.0 | v0.3.0 |
| --- | ---: | ---: |
| Mallar 208 chunks | 9.178 ms | **695 ms** |
| Crear un mundo | 1.348 ms | **547 ms** |
| FPS con 289 chunks | 56 FPS, p95 33 ms | **60 FPS, p95 16,9 ms** |
| Heap con 289 chunks | 199 MB | **47 MB** |
| 74 criaturas + 93 objetos | — | **59,8 FPS, p95 16,8 ms** |

Las cifras son de una prueba automatizada en Chrome headless (1262×704, AMD Radeon integrada, distancia 8). El detalle y la metodología están en **[docs/OPTIMIZACION_0.3.0.md](docs/OPTIMIZACION_0.3.0.md)**.

### Capturas

| Menú principal | Ajustes de texturas |
| --- | --- |
| ![Menú principal](docs/captura-menu.jpg) | ![Ajustes de texturas](docs/captura-texturas.jpg) |

### Criaturas

![Las criaturas en fila](docs/captura-mobs.jpg)

| Conejo (rediseño 26.1) | Esqueleto con costillas 3D |
| --- | --- |
| ![Primer plano del conejo](docs/captura-conejo.jpg) | ![Primer plano del esqueleto](docs/captura-esqueleto.jpg) |

Las medidas, fuentes y decisiones de modelado están en
**[docs/MOBS.md](docs/MOBS.md)**.

### Nether

| Portal del Nether | Paisaje con lava y glowstone |
| --- | --- |
| ![Portal del Nether](docs/captura-portal.jpg) | ![Paisaje del Nether](docs/captura-nether.jpg) |

Cómo se construye, enlaza y genera: **[docs/NETHER.md](docs/NETHER.md)**.
Los 30 objetos, las manos y las medidas reales del jugador:
**[docs/OBJETOS.md](docs/OBJETOS.md)**.

---

## Controles

| Entrada | Acción |
| --- | --- |
| `W` `A` `S` `D` | Caminar |
| Ratón | Mirar |
| Clic izquierdo | Minar, atacar |
| Clic derecho | Colocar bloque, usar mesa/horno, comer |
| `Espacio` | Saltar · nadar hacia arriba · subir volando |
| `Shift` | Agacharse · bajar volando |
| `Ctrl` | Esprintar |
| Doble `Espacio` | Activar/desactivar vuelo (solo creativo) |
| `1`–`9` / rueda | Seleccionar objeto de la barra rápida |
| `E` | Inventario / crafteo 2×2 |
| `Q` | Soltar un objeto (`Ctrl+Q` suelta la pila) |
| `F` | Intercambiar con la mano secundaria |
| `F5` | Primera persona → tercera detrás → tercera delante |
| `T` o `/` | Chat y comandos |
| `F3` | Panel técnico (coordenadas, bioma, luz, FPS) |
| `F2` | Guardar captura PNG |
| `Esc` | Pausa / cerrar pantalla |
| Clic central | Elegir bloque apuntado |

### Comandos incluidos

`/help`, `/time day|night|set 0..1`, `/gamemode survival|creative`, `/give <objeto> [cantidad]`, `/tp <x> <y> <z>`, `/summon <pig|cow|sheep|chicken|rabbit|wolf|zombie|skeleton|creeper|spider|pigman>`, `/dimension overworld|nether`, `/perspective 1|2|3`, `/seed`, `/spawn`, `/clear`, `/kill`, `/daylight`.

---

## Cómo ejecutarlo en local

### Opción simple

Abre `index.html` en un navegador moderno. El juego no usa módulos ni imágenes externas, así que funciona en muchos casos directamente. Si tu navegador restringe WebGL/localStorage en `file://`, usa cualquiera de las opciones con servidor.

### Opción recomendada (servidor local incluido)

Requiere Node.js 18 o superior.

```bash
npm start
```

o, sin npm:

```bash
node tools/serve.mjs --open
```

Abre **http://localhost:8080/**.

### Otras alternativas

```bash
npx serve .
# o
python -m http.server 8000
```

En Windows también puedes hacer doble clic en **`iniciar.bat`**: arranca el
servidor incluido y abre el navegador automáticamente.

> **Importante:** el importador de paquetes de texturas y algunas funciones del
> navegador pueden necesitar `http://` o `https://`. El servidor local incluido
> evita problemas de CORS.

---

## Paquetes de texturas Java y Bedrock

La experiencia base usa un atlas 16×16 generado por código. Desde **Ajustes →
Texturas** puedes importar un paquete propio:

- **Java** (`.zip`): detecta `assets/minecraft/textures/block` y
  `assets/minecraft/textures/item`, traduce nombres modernos y antiguos al
  atlas interno y adapta las imágenes a 16×16.
- **Bedrock** (`.mcpack` o `.zip`): detecta `textures/blocks` y
  `textures/items`, usa sus nombres directamente mediante una tabla de alias
  (`log_oak` → `oak_log`, `grass_top`, `planks_oak`, etc.) y adapta las
  imágenes al mismo atlas.
- Las texturas que falten se quedan con la versión generada, así que el juego
  nunca se queda sin recursos.
- El resultado se guarda como atlas comprimido en localStorage para conservarlo
  entre sesiones. Puedes volver a las texturas generadas con un botón.
- Los archivos del paquete **no se suben a ningún sitio**: se procesan en el
  navegador. El repositorio no distribuye paquetes de terceros.

Resultados de validación con paquetes descargados para pruebas (no incluidos en
el repositorio): consulta **[docs/PRUEBAS_TEXTURAS.md](docs/PRUEBAS_TEXTURAS.md)**.
Incluye pruebas con un pack Java (166/178 texturas), un pack Java parcial
importado desde el selector de archivos (27/178), dos packs Bedrock `.mcpack`
(169/178) y un pack 32× reducido a 16× (149/178). Los objetos sin coincidencia
conservan la textura procedural.

---

## Tecnologías

- **HTML5 Canvas + WebGL 1** para el mundo 3D, el cielo y las entidades.
- **Canvas 2D** para generar el atlas de texturas, iconos, corazones, burbujas y
  el fondo animado del menú.
- **JavaScript ES2020**, sin frameworks ni bundler; scripts clásicos cargados en
  orden.
- **CSS pixel-art** propio, con tipografías del sistema (sin fuentes externas).
- **Web Audio API** para todos los sonidos y la música generativa.
- **localStorage** para partida, ajustes y atlas texturizado.
- **`DecompressionStream('deflate-raw')`** para leer ZIP de paquetes de texturas
  sin librerías externas.
- **Node.js** (opcional) solo para el servidor estático de desarrollo.

---

## Estructura del proyecto

```text
cubemundo/
├─ index.html                 # Punto de entrada: menús, pantallas y canvas
├─ README.md
├─ LICENSE                    # MIT, Emilianordz-dev
├─ LEGAL.md                   # Identidad, mecánicas y licencia
├─ CHANGELOG.md
├─ package.json               # Scripts de servidor local, sin dependencias
├─ iniciar.bat                # Lanzador de Windows
├─ .gitignore
├─ .gitattributes
├─ .nojekyll                  # Para GitHub Pages
├─ src/
│  ├─ css/
│  │  └─ style.css            # Interfaz pixel-art completa
│  ├─ js/
│  │  ├─ config.js            # Constantes y ajustes por defecto
│  │  ├─ utils.js             # Matemáticas, matrices, ruido, colisiones, mallas
│  │  ├─ blocks.js            # Registro de bloques, objetos, herramientas, botín
│  │  ├─ recipes.js           # Recetas de crafteo, fundición y combustible
│  │  ├─ inventory.js         # Pilas, inventario, cuadrícula y datos del horno
│  │  ├─ textures.js          # Generador procedural de texturas y atlas
│  │  ├─ zip.js               # Lector ZIP mínimo (stored + deflate)
│  │  ├─ texturepack.js       # Importador Java/Bedrock y persistencia
│  │  ├─ world.js             # Chunks, biomas, cuevas, luz, hornos y guardado
│  │  ├─ mesher.js            # Mallas, caras ocultas, AO y luz suave
│  │  ├─ renderer.js          # WebGL, cielo, entidades, agua y partículas
│  │  ├─ particles.js         # Partículas de bloques, agua, comida y brillos
│  │  ├─ entities.js          # Criaturas, IA, combate, objetos en el suelo
│  │  ├─ sound.js             # Síntesis de audio y música
│  │  ├─ menu-bg.js           # Fondo animado del menú
│  │  ├─ player.js            # Cámara, física, minado, colocación y salud
│  │  ├─ portals.js           # Marcos, mechero y viaje Overworld ↔ Nether
│  │  ├─ ui.js                # HUD, menús, inventario, crafteo, recetas y chat
│  │  └─ main.js              # Arranque, bucle, streaming, entrada y guardado
│  └─ assets/
│     └─ README.md            # Explica que todo el arte se genera por código
├─ tools/
│  └─ serve.mjs               # Servidor estático sin dependencias
├─ docs/
│  ├─ PLAN.md
│  ├─ ARQUITECTURA.md
│  ├─ CAMBIOS_v0.1.0.md
│  ├─ MOBS.md
│  ├─ NETHER.md
│  ├─ OBJETOS.md
│  ├─ PRUEBAS_TEXTURAS.md
│  ├─ PRUEBAS_COLISIONES.md
│  ├─ PRUEBAS_ENTIDADES.md
│  ├─ PRUEBAS_NETHER.md
│  ├─ OPTIMIZACION_0.3.0.md
│  ├─ captura-juego.jpg
│  ├─ captura-menu.jpg
│  ├─ captura-texturas.jpg
│  ├─ captura-mobs.jpg
│  ├─ captura-conejo.jpg
│  ├─ captura-esqueleto.jpg
│  ├─ captura-nether.jpg
│  └─ captura-portal.jpg
```

`test-packs/` es una carpeta local ignorada por Git; no forma parte del
repositorio publicado.

---

## Rendimiento y compatibilidad

- Ajuste **Distancia de render** de 2 a 8 chunks (por defecto 4). Súbelo si tu
  equipo puede; bájalo para más FPS.
- **Calidad de pixel** permite renderizar a menos resolución y escalar.
- F3 muestra FPS, chunks mallados, triángulos, draw calls, memoria y GPU.
- Recomendado: Chrome, Edge o Firefox actualizados con WebGL habilitado.
- La importación de paquetes requiere un navegador con `DecompressionStream`;
  Chrome/Edge/Firefox modernos lo incluyen.
- El juego usa `localStorage`; si está bloqueado, se puede jugar, pero no se
  guardará la partida ni el atlas importado.

---

## Roadmap

- [ ] Más biomas, estructuras, cuevas y variantes de árboles.
- [ ] Farming, animales adicionales y sistema de hambre opcional.
- [ ] Más recetas, decoraciones y bloques de construcción.
- [ ] Redstone y mecanismos simples.
- [ ] Multijugador local/online.
- [ ] Soporte táctil y mandos.
- [ ] Editor de paquetes de texturas y previsualización antes de aplicar.
- [ ] Optimización con greedy meshing y chunk workers.

Consulta **[docs/PLAN.md](docs/PLAN.md)** para el plan detallado y
**[docs/ARQUITECTURA.md](docs/ARQUITECTURA.md)** para la explicación técnica.

---

## Autoría y repositorio

**Desarrollado íntegramente por una IA (OpenCode).**

**Publicado en GitHub por [Emilianordz-dev](https://github.com/Emilianordz-dev).**

Repositorio: **https://github.com/Emilianordz-dev/cubemundo**

Cubemundo es un juego de voxels independiente, con código y arte originales, que
implementa de forma deliberada mecánicas y características del género popularizadas
por Minecraft; algunas de ellas son equivalentes o funcionalmente idénticas. No
copia ni incluye código, texturas, sonidos, modelos, nombres, marcas ni otros assets
de Mojang o Microsoft, y no está afiliado, patrocinado ni respaldado por ellos.
«Minecraft» es una marca de Mojang/Microsoft y se menciona solo a título descriptivo
y comparativo. El texto completo está en **[LEGAL.md](LEGAL.md)**. Los paquetes de
texturas que el usuario importe pertenecen a sus respectivos autores y no forman
parte de este repositorio.

---

## Licencia

Este proyecto se distribuye bajo la licencia **MIT**. Consulta
[LICENSE](LICENSE).

El código y el arte generado por código son obra original del proyecto. Los
paquetes de texturas importados por el usuario conservan su propia licencia y no
se incluyen en el repositorio.

---

Desarrollado por IA (OpenCode) · Publicado por Emilianordz-dev.
