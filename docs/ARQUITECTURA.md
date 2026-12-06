# Arquitectura de Cubemundo

## Visión general

Cubemundo es una aplicación web estática sin build. `index.html` carga una serie
de scripts clásicos en orden estricto; todos comparten el espacio global `VC`.
Esto permite abrir el juego con un servidor estático simple, sin bundler, sin
módulos y sin dependencias.

```text
Entrada y menús (index.html + ui.js)
        │
        ├── Game (main.js): bucle, streaming, guardado, entrada
        │     ├── World (world.js): chunks, biomas, luz, hornos
        │     ├── ChunkMesher (mesher.js): geometría y AO
        │     ├── Renderer (renderer.js): WebGL, cielo, agua, entidades
        │     ├── Player (player.js): cámara, física, interacción
        │     ├── EntityManager (entities.js): criaturas y objetos
        │     ├── ParticleSystem (particles.js)
        │     ├── SoundEngine (sound.js)
        │     └── UI (ui.js): HUD, inventario, crafteo, menús, chat
        └── TextureManager (textures.js)
              ├── ZipArchive (zip.js)
              └── TexturePack (texturepack.js)
```

## Orden de carga

1. `config.js`: constantes, ajustes por defecto y límites.
2. `utils.js`: matemáticas, matrices, ruido Simplex, AABB, frustum y `MeshBuilder`.
3. `blocks.js`: registro de bloques, objetos y herramientas.
4. `recipes.js`: recetas, fundición y combustibles.
5. `inventory.js`: pilas, inventario, cuadrícula y horno.
6. `textures.js`: generador procedural y atlas.
7. `zip.js` y `texturepack.js`: importación de paquetes.
8. `world.js`, `mesher.js` y `renderer.js`.
9. `particles.js`, `entities.js`, `sound.js` y `menu-bg.js`.
10. `player.js`, `ui.js` y `main.js`.

`main.js` crea la instancia `Game` en `DOMContentLoaded`.

## Bucle principal

`Game.loop()` usa `requestAnimationFrame` y limita el delta a 50 ms:

1. Calcula FPS.
2. Si la partida está activa (pantalla de juego, puntero bloqueado y sin chat),
   actualiza mundo, jugador, entidades, partículas, sonido y streaming.
3. Si hay una pantalla de inventario/horno, mantiene el mundo (tiempo/hornos)
   pero no la simulación de jugador/criaturas.
4. Renderiza el mundo cuando hay una partida detrás de la interfaz.
5. Actualiza el HUD y la pantalla abierta.

El puntero bloqueado es parte del estado de simulación: al perderlo aparece el
overlay "Haz clic para jugar" y el mundo se congela, igual que al abrir un menú.

## Mundo y chunks

- Dimensiones: 16×96×16 bloques por chunk, altura útil 96.
- `Chunk` guarda `blocks`, `meta`, `skyLight`, `blockLight`, `heightMap` y estado
  de malla.
- Los bloques son IDs numéricos `Uint8Array`; el registro vive en `blocks.js`.
- La generación calcula primero el terreno base y el agua, después cuevas,
  minerales, vegetación y árboles.
- Las estructuras y árboles se evalúan con un margen de 3 bloques para que las
  copas crucen chunks de forma determinista.
- `World.raycast()` implementa un DDA de vóxeles para apuntar y colocar.
- `World.setBlock()` registra cambios por chunk, actualiza la altura de la
  columna, marca luz y malla sucias y encadena la gravedad de arena/grava.

### Iluminación

Cada chunk calcula:

- **Luz de cielo:** BFS desde la capa superior; la propagación vertical hacia
  abajo no pierde nivel y el resto de direcciones pierde 1.
- **Luz de bloque:** BFS desde antorchas, lava, glowstone, linternas y hornos
  encendidos.

La luz se empaqueta por vértice (`sky * 16 + block`) y el shader mezcla luz fría
de cielo con luz cálida de bloque. El AO se calcula en CPU con las tres celdas
vecinas de cada esquina y se multiplica en el tinte del vértice.

Al generar un chunk nuevo se marcan los vecinos ya mallados para que recalculen
sus bordes; la carga inicial genera primero todos los chunks y después los
malla, evitando luces de borde incorrectas.

## Malla y renderizado

- `ChunkMesher` recorre el chunk y emite:
  - cubos con caras ocultas y caras cruzadas para plantas/antorchas;
  - fluidos con altura de superficie ligeramente rebajada.
- Las posiciones son coordenadas de mundo; el offset de chunk en el shader es 0.
- Formato de vértice de chunk: `pos3 + uv2 + light1 + tint3` (9 floats).
- Hay dos mallas por chunk: opacos/cutout y agua transparente.
- `Renderer` usa WebGL 1:
  - programa de chunks (textura atlas, niebla, luz, alpha test);
  - programa de cielo a pantalla completa (degradado, estrellas, halo solar);
  - programa simple (sol, luna, nubes, entidades, partículas, contorno y grietas).
- El agua se dibuja de lejos a cerca con blending y sin escritura de profundidad.
- Frustum culling con planos extraídos de `viewProj` y orden por distancia.
- Las nubes son un plano POT repetido con desplazamiento lento; se mantienen
  procedurales incluso con paquetes importados para evitar texturas de nubes
  pensadas para otro tamaño de plano.

## Jugador y física

- AABB de 0.6×1.8, ojos a 1.62.
- `moveWithCollisions()` resuelve X, Z e Y por separado contra **todos** los
  bloques solapados, no solo contra la columna central.
- Los desplazamientos grandes se dividen en subpasos de 0.18 bloques para que
  una caída rápida no atraviese el suelo.
- Si la hitbox ya está dentro de un bloque (carga antigua, teletransporte,
  cambio externo), `ensureEntityFree()` la expulsa por la salida más corta.
  Como red de seguridad busca un hueco libre vertical/horizontal.
- El sondeo de suelo usa toda la huella de la hitbox y tolera 9 cm de separación,
  evitando que un escalón deje al jugador en el aire o dentro del bloque.
- Al pulsar salto estando atrapado se aplica un impulso de emergencia, además de
  la expulsión normal.
- Modos: caminar, esprintar, agacharse, saltar, nadar, volar y comer.
- El minado acumula progreso según dureza, herramienta y tier; las grietas usan
  `destroy_stage_0..9`.
- Las herramientas pierden durabilidad y se rompen.
- El jugador suelta objetos como entidades con física, imán y recogida.

## Inventario y crafteo

- `Inventory`: 36 slots, hotbar 0–8, selección y serialización.
- `CraftingGrid`: 2×2 o 3×3, resultado dinámico y consumo de una unidad por slot.
- `recipes.js` soporta:
  - recetas con forma y desplazamiento;
  - reflejadas;
  - sin forma con etiquetas (`tablones`, `carbón`, etc.);
  - libro de recetas, ingredientes y auto-relleno.
- `FurnaceData`: entrada/combustible/salida, tiempos, progreso, estado encendido
  y serialización.
- La interfaz manipula pilas directas y un cursor flotante con reglas de
  izquierda/derecha/Shift.

## Criaturas

Hay diez tipos: cerdo, vaca, oveja, gallina, conejo, lobo, zombi, esqueleto,
creeper y araña. La implementación se divide en tres capas:

1. **`MOB_STATS`** — datos de juego: salud, velocidad, daño, si es pasiva,
   si se quema al sol, si cae despacio, si explota y su tabla de botín.
2. **`MOB_MODELS`** — paleta y lista de cajas `[x, y, z, ancho, alto, fondo]`
   en bloques, más detalles (ojos, hocico, cuernos, orejas, pico, colmillos,
   patas articuladas). El renderer dibuja cajas de colores con la misma
   geometría para todas las criaturas.
3. **`Mob`** — física, IA, animación, daño, muerte, despawn y sonido.

Las **hitboxes** son las de Java Edition (`0.9×0.9` para el cerdo, `0.6×1.99`
para el esqueleto, `1.4×0.9` para la araña, etc.). La **geometría** toma las
proporciones publicadas de los modelos Bedrock, convierte píxeles a bloques
(1 px = 1/16) y resuelve las rotaciones de bind pose para que el cuerpo quede
horizontal y las patas en el suelo. No se copian modelos ni texturas: solo se
usan las medidas como referencia para cajas originales. El detalle está en
[`MOBS.md`](MOBS.md).

Dos modelos se revisaron a fondo:

- **Conejo:** se adoptó el rediseño de Java 26.1 (`AdultRabbitModel`): cuerpo
  `8×6×10`, cabeza `5×5×5`, orejas `2×5×1`, cola `4×4×4`, patas delanteras
  `2×4×2` y pies traseros `2×1×6` px. Las rotaciones pequeñas de patas se
  aproximan con cajas alineadas; el resto de medidas es exacto.
- **Esqueleto:** el torso es un cubo `8×12×4` px con UV `(16,16)`. La cara
  frontal `(20,20)-(28,32)` tiene 7 px de costillar, 3 px de cintura y 2 px de
  pelvis. En vez de un cuerpo macizo se construyen 4 pares de costillas con
  huecos, columna, esternón, clavícula, hombros y pelvis.

IA y comportamientos:

- Pasivos: paseo aleatorio, huida al recibir daño y salto ante obstáculos.
- La gallina cae más despacio; el conejo salta más alto.
- Hostiles: detectan al jugador a 16–20 bloques y lo persiguen.
- Zombis y esqueletos se queman de día con luz de cielo alta.
- El creeper se detiene a 3.1 bloques, sisea, se hincha 1.5 s y explota:
  rompe bloques, daña al jugador y no suelta botín si llega a explotar.
- La araña es la más rápida y usa la hitbox ancha; sus patas se animan en dos
  tramos.
- Todos comparten `moveWithCollisions()` y `ensureEntityFree()`, así que no
  atraviesan bloques ni se quedan atascados.

Botín e integración:

- Cerdo, vaca, oveja, gallina, conejo, esqueleto, creeper y araña sueltan
  objetos; el zombi tiene una probabilidad baja de hierro.
- Los objetos nuevos (pollo, carne de conejo, pluma, hueso, pólvora e hilo)
  tienen textura procedural, definición de inventario y recetas de horno.
- El botín se crea como entidad de objeto con física, magnetismo y recogida.
- Cada especie tiene sonidos sintetizados de ambiente, daño y muerte; el
  creeper añade siseo y explosión.

## Dimensiones y portales

- `World` tiene `dimension: 'overworld' | 'nether'` y una semilla derivada para
  el Nether.
- `Game.worlds` mantiene dos mundos y `Game.entityManagers` dos gestores de
  entidades; `Game.world` y `Game.entities` apuntan a la dimensión activa.
- `PortalSystem` valida marcos de obsidiana de 2×3 a 21×21 por dentro, enciende
  los bloques de portal y enlaza coordenadas 1:8 (Overworld ↔ Nether).
- La generación del Nether crea netherrack, cuevas 3D, mar de lava, alma,
  cuarzo, magma y glowstone; la llegada se hace en una sala segura tallada.
- La luz del Nether usa ambiente 5 y fuentes de bloque; el cielo es rojo, sin
  sol, luna, estrellas ni nubes.
- El guardado incluye `world` (Overworld), `nether`, `dimension` y la lista de
  portales de cada mundo.

## Manos, cámara y modelo

- La mano principal se dibuja siempre; la secundaria solo si `player.offhand`
  tiene objeto. `F` intercambia la mano principal con la secundaria.
- La mano es un único cubo de 4×12×4 px con UV de skin (manga azul en el
  hombro y piel en la mano), transformado con el orden de
  `FirstPersonHandsAndItemsRenderer`.
- El modelo de tercera persona mide 32 px y se escala 0.9375: 1.875 m visuales.
  La hitbox sigue siendo 0.6×1.8 y los ojos 1.62.
- `player.perspective` cicla con F5: primera, tercera detrás y tercera delante;
  la cámara retrocede 3.5 bloques y se acorta si hay pared.

## Objetos funcionales

- 30 objetos reales de Minecraft: cobre, herramientas, tijeras, cubos, brújula,
  reloj, patata/zanahoria, azúcar, tarta, cuencos, estofados, manzana dorada y
  faroles/antorchas.
- Las recetas están en `recipes.js` y siguen las recetas de Java 1.21.4 y las
  herramientas de cobre de 1.21.9.
- Las fuentes nuevas son mena de cobre, caña de azúcar, champiñones, huevos de
  gallina y drops raros de zombi.
- Los faroles y antorchas son bloques de luz; las antorchas usan render de
  antorcha y los faroles un cubo pequeño.

## UI

- DOM + CSS pixel-art, sin imágenes externas.
- Pantallas: menú, nuevo mundo, carga, pausa, ajustes, ayuda, créditos,
  inventario, mesa, horno, muerte y confirmación.
- HUD: corazones generados, burbujas, hotbar, mano, objetivos, toasts, chat,
  depuración, FPS y overlays de agua/daño.
- El libro de recetas se dibuja a partir de `VC.RECIPES`.

## Paquetes de texturas

Flujo de importación:

1. `Game.importTexturePack(file)` valida `.zip`/`.mcpack` y tamaño.
2. `ZipArchive` lee el directorio central y extrae entradas con `DecompressionStream`.
3. `TexturePack.analyseArchive()` detecta Java o Bedrock y clasifica bloque/objeto.
4. `findEntryForTile()` prueba nombres internos y alias.
5. Cada PNG se adapta a 16×16; las tiras verticales se convierten en animaciones.
6. Se actualiza el atlas y canvas de tiles; el renderer sube la textura.
7. Se guarda el atlas y el entorno en localStorage.
8. "Restaurar texturas generadas" reconstruye todo con el generador.

La persistencia guarda el atlas comprimido, no los archivos originales. Si
cambia el layout de tiles, el hash invalida el guardado.

## Guardado

`localStorage`:

- `cubemundo.save.v1`: seed, tipo, tiempo, cambios por chunk, hornos, jugador,
  inventario, estadísticas y objetivos.
- `cubemundo.settings.v1`: ajustes.
- `cubemundo.texturepack.v1`: atlas importado y entorno.
- `cubemundo.tutorial.v1` / `cubemundo.stats.v1`: reservados.

Solo se guardan los cambios de bloques respecto al terreno generado, no los
chunks completos. Al cargar, los chunks se regeneran de forma determinista y se
aplican los cambios.

## Rendimiento

- Presupuestos por frame para generación y mallado en `Game.streamChunks()`.
- Streaming de chunks cercanos y descarga de chunks lejanos.
- Footprint por defecto: 4 chunks (81 columnas de chunks aproximadamente).
- La UI permite bajar resolución interna, distancia y nubes.
- F3 expone draw calls, triángulos, chunks, entidades, memoria y GPU.

### Optimización 0.3.0

- **Caché de malla:** cada chunk se malla contra una caché acolchada de
  18×98×18 con bloques y luz del propio chunk y de sus 8 vecinos. Se eliminan
  `Math.floor`, claves de texto y `Map.get` del bucle de caras.
- **Luz y AO:** tabla de desplazamientos enteros y una sola pasada por esquina;
  sin arrays temporales.
- **MeshBuilder:** escritura directa de los 4 vértices, `subarray` en `finish()`
  y buffers dinámicos con `bufferSubData`.
- **Generación:** IDs hoistados, escrituras directas en `Uint8Array`, ruido con
  coordenadas precalculadas y minerales sin iteradores por celda.
- **Luz:** `passableById`, índices lineales con bits y cola sin asignaciones.
- **Criaturas:** modelos preparados una vez, cajas/colores reutilizados,
  `hasSolidCollision` booleana y fast-path por eje en el movimiento.

Resultados medidos (Chrome headless, 1262×704, AMD Radeon integrada):

| Medida | v0.2.0 | v0.3.0 |
| --- | ---: | ---: |
| Mallar 208 chunks | 9.178 ms | 695 ms |
| Crear un mundo | 1.348 ms | 547 ms |
| 289 chunks | 56 FPS, p95 33 ms | 60 FPS, p95 16,9 ms |
| Heap | 199 MB | 47 MB |

Detalle completo: **[OPTIMIZACION_0.3.0.md](OPTIMIZACION_0.3.0.md)**.

## Decisiones de limpieza

- Código y arte originales. Se implementan de forma deliberada mecánicas del
  género popularizadas por Minecraft; algunas son equivalentes o funcionalmente
  idénticas, pero no se copian código, texturas, sonidos, modelos ni marcas.
  Texto completo: **[LEGAL.md](../LEGAL.md)**.
- No se incluyen texturas, sonidos, fuentes ni modelos de terceros.
- El importador es una herramienta para que el usuario use sus propios archivos;
  esos archivos no se versionan.
- La licencia del proyecto es MIT; los packs importados conservan su licencia.

---

Desarrollado por IA (OpenCode) · Publicado por Emilianordz-dev.
