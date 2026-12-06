# Optimización 0.3.0

La v0.3.0 es una pasada de rendimiento sobre todo el código, sin cambiar la
interfaz ni la experiencia de juego. El objetivo era reducir el coste de generar,
mallar, iluminar y dibujar el mundo, sobre todo al cargar chunks nuevos.

## Metodología

- Chrome headless con WebGL por GPU (ANGLE/D3D11, AMD Radeon integrada),
  ventana de 1262×704.
- Al terminar la medición, cerrar el Chrome headless y salir del pointer lock
  (`document.exitPointerLock()`): una ventana headless que conserva el pointer
  lock deja `ClipCursor` activo y atrapa el ratón de todo Windows.
- Mundo normal, modo creativo, semilla `perf-030`.
- Para comparar el mallado se cargan 289 chunks (radio 8) de forma síncrona y se
  mide el tiempo de `ensureChunk` + `buildChunkMesh`.
- Para comparar el juego estable se muestrean 5 segundos de `requestAnimationFrame`
  con 289 chunks y se calculan media, p50, p95 y máximo.
- Los FPS están limitados por vsync a 60; por eso también se comparan p95, memoria
  y tiempos de carga, que no están limitados.

## Resultados

| Medida | v0.2.0 | v0.3.0 | Mejora |
| --- | ---: | ---: | ---: |
| Mallar 208 chunks | 9.178 ms | 695 ms | **13,2×** |
| Generar 289 chunks | 1.163 ms | 984 ms | **1,18×** |
| Crear un mundo | 1.348 ms | 547 ms | **2,46×** |
| FPS con 289 chunks | 56 | 60 | **+7 %** |
| p95 de frame con 289 chunks | 33 ms | 16,9 ms | **1,95×** |
| Heap con 289 chunks | 199 MB | 47 MB | **4,2× menos** |
| 74 criaturas + 93 objetos | — | 59,8 FPS, p95 16,8 ms | estable |

## Qué se cambió

### Mallas (`mesher.js`)

- Caché acolchada de 18×98×18 por chunk con bloques, luz de cielo y luz de bloque
  del chunk y sus 8 vecinos. El bucle de caras ya no hace `Math.floor`, claves de
  texto ni `Map.get` por vecino.
- Tablas precalculadas de desplazamientos enteros para luz y AO.
- Luz suave y oclusión ambiental en una sola pasada por esquina.
- Scratch reutilizado para vértices, luces y AO; sin arrays por cara.
- `MeshBuilder.quad` escribe los 4 vértices directamente, sin arrays auxiliares.
- `finish()` devuelve vistas (`subarray`) en vez de copias; la subida a GPU es
  inmediata y el builder se reutiliza.

### Generación (`world.js`)

- IDs de bloque hoistados: `B()` consulta un `Map` y se llamaba miles de veces
  por chunk.
- Escrituras directas en `Uint8Array` en las capas de piedra, agua, cuevas, lava
  y minerales.
- Coordenadas de ruido hoistadas fuera del bucle vertical de cuevas.
- Bucles de minerales sin iteradores `for...of` por celda.

### Luz (`world.js`)

- Tabla `passableById` para saber si un bloque deja pasar la luz sin resolver la
  definición en cada vecino.
- Índices lineales con máscaras y desplazamientos para chunks de 16×16.
- Cola de luz sin asignaciones por celda.

### Criaturas y colisiones (`entities.js`, `renderer.js`, `utils.js`)

- Modelos de criatura preparados una vez por tipo: sin regex, closures ni arrays
  nuevos cada frame.
- Cajas de render y colores reutilizados por criatura.
- `hasSolidCollision` booleana sin asignar cajas; se usa para saber si una
  criatura está atascada y como fast-path antes de resolver colisiones.
- Movimiento por ejes con fast-path: solo recolecta cajas cuando hay colisión.
- Caras y esquinas de criatura hoistadas; colores de cara reutilizados.

### Buffers (`renderer.js`, `utils.js`)

- `bufferSubData` sobre un buffer dinámico con capacidad persistente, en lugar de
  `bufferData` por frame.
- Vistas de malla sin copia y menos presión de GC.

## Pruebas de regresión

- 30 objetos y sus texturas presentes.
- 23/23 recetas de los 30 objetos correctas; cobre bruto y patata funden bien.
- Portal: 6 bloques de portal, viaje Overworld → Nether → Overworld y retorno
  verificado.
- F5: primera persona, tercera detrás y tercera delante.
- Sin errores de consola en las pruebas de mundo, Nether, objetos y criaturas.

## Límites

- Las cifras dependen del hardware y del navegador; sirven para comparar la misma
  máquina antes y después.
- Los FPS están limitados por vsync; la mejora real se ve en p95, carga y memoria.
- La distancia 8 es un caso de estrés; en distancia 4 el juego queda holgado.

---

Cubemundo · v0.3.0 · Código y arte originales: MIT.
