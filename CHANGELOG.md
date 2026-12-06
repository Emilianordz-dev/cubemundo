# Changelog

Todos los cambios importantes de Cubemundo se documentan aquí.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el versionado semántico [SemVer](https://semver.org/lang/es/).

## [0.3.2] - 2026-12-05

### Corregido

- **Mano derecha, giro de muñeca real:** la 0.3.1 espejaba el brazo en
  horizontal y cambiaba su dirección. Ahora el brazo conserva la dirección de
  Minecraft (hacia el centro) y se gira 180° sobre su eje longitudinal para que
  el frente de la mano mire al lado contrario.
- Se restauraron el orden de caras y las UV originales del brazo; el giro no
  necesita invertir el winding.
- **Rotación final ajustada:** reposo **X=69°, Y=0°, Z=-22°**; ruptura
  **X=-138°, Y=0°, Z=0°**. La rotación de ruptura se mezcla con la animación
  mientras se mina.
- El modo debug con deslizables se quedó en local, en la rama `debug-hand`, y no
  se publica. La release 0.3.2 se sobrescribe; no se crea una 0.3.3.
- Parche visual; sin cambios de jugabilidad ni rendimiento.

## [0.3.1] - 2026-12-05

### Corregido

- **Mano derecha espejada:** el frente de la mano ahora mira hacia la derecha
  y el hombro sigue en el lado derecho de la pantalla. Se invirtió el winding y
  el orden UV del brazo para que el espejo no rompa el culling ni la textura.
- Parche visual pequeño; no cambia la jugabilidad ni el rendimiento.

## [0.3.0] - 2026-12-05

### Rendimiento

- **Mallado de chunks 13,2× más rápido:** caché acolchada 18×98×18 con bloques
  y luz del chunk y sus 8 vecinos, luz/AO en una sola pasada, tablas de
  desplazamientos enteros y scratch reutilizado.
- **Creación de mundo 2,46× más rápida** y **heap 4,2× menor** con 289 chunks.
- **60 FPS estables con 289 chunks** y p95 de 16,9 ms (antes 56 FPS y 33 ms).
- **Generación de chunks más rápida:** IDs hoistados, escrituras directas en
  arrays tipados y coordenadas de ruido fuera del bucle vertical.
- **Luz más rápida:** tabla de paso de luz, índices lineales con bits y cola sin
  asignaciones por celda.
- **Criaturas y colisiones:** modelos preparados una vez, cajas y colores
  reutilizados, colisión booleana sin asignar cajas y fast-path por eje.
- **Buffers:** `bufferSubData` con capacidad persistente y vistas de malla sin
  copia.

### Documentación y legal

- Nueva nota legal en `LEGAL.md`, `index.html` y README: Cubemundo implementa de
  forma deliberada mecánicas y características del género popularizadas por
  Minecraft; algunas son equivalentes o funcionalmente idénticas. No copia código,
  texturas, sonidos, modelos, nombres ni marcas de Mojang/Microsoft y no está
  afiliado a ellos.
- Nota legal nueva aplicada también a las versiones publicadas **v0.1.0** y
  **v0.2.0** (tags, ZIP y releases).
- Nuevo `docs/OPTIMIZACION_0.3.0.md` con metodología y cifras.

### Validado

- 30 objetos y texturas presentes; 23/23 recetas correctas.
- Portal O→N y N→O verificado, incluido el retorno desde el portal del Nether.
- F5 y perspectivas sin errores.
- 74 criaturas + 93 objetos: 59,8 FPS, p95 16,8 ms.
- Sin errores de consola en las pruebas de mundo, Nether, objetos y criaturas.

## [0.2.0] - 2026-12-05

### Añadido

- **Nether funcional:** marco de obsidiana, mechero, viaje bidireccional,
  generación propia con mar de lava, netherrack, arena de almas, cuarzo,
  magma y glowstone, sala segura de llegada, enlace por coordenadas 1:8 y
  guardado de ambas dimensiones.
- **30 objetos funcionales reales:** cobre bruto/lingote/pepitas, pico, hacha,
  pala y espada de cobre, tijeras, cubos de agua/lava/leche, brújula, reloj,
  patata, patata asada, zanahoria, zanahoria dorada, azúcar, tarta de calabaza,
  cuenco, estofados, manzana dorada, farol, antorcha/farol de almas y
  antorcha/farol de cobre. Recetas de Minecraft 1.21.4/1.21.9.
- **Manos en primera persona:** mano principal siempre visible y mano
  secundaria solo con objeto. Un cubo 4×12×4 px con UV de skin, no varias
  cajas. Tecla F para intercambiar y slot de mano secundaria en el HUD.
- **Perspectivas F5:** primera persona, tercera detrás y tercera delante, con
  modelo de jugador a escala 0.9375 y cámara con detección de paredes.
- **Puerco zombi** en el Nether, con modelo propio y botín de oro.
- **Comandos** `/dimension` y `/perspective`.
- **Documentación** `NETHER.md`, `OBJETOS.md` y `PRUEBAS_NETHER.md`.

### Corregido

- Hitbox y modelo del jugador verificados: 0.6×1.8 y 1.62 de ojos; modelo
  visual 1.875 m.
- La carga inicial se limita a 25 chunks y el resto se genera en streaming,
  evitando esperas largas con render distance alto.
- La mano vacía es un cubo 3D de 4×12×4; los bloques sostenidos usan un cubo
  3D y los objetos su icono orientado a la cámara, sin quedar de canto.
- Corregida la receta del hacha de cobre (patrón 2×3) y la textura de la
  patata para que se lea como un óvalo y no como un cuadrado.

### Validado

- Portal: 6 bloques de portal, viaje O→N y N→O, persistencia tras recargar.
- Tijeras, cubo de leche, cubo de agua, brújula y reloj.
- 25 chunks del Nether con 304 730 netherrack, 84 glowstone y 4 puercos zombis.
- Texturas: Java 166/178, parcial 27/178, Bedrock 169/178, 32× 149/178.
- Sin errores de consola.

## [0.1.0] - 2026-12-05

### Corregido

- **Colisiones de la hitbox reescritas de raíz:** resolución por ejes contra
  todos los bloques solapados, subpasos para alta velocidad, expulsión de la
  hitbox si queda atrapada, sondeo de suelo por toda la huella y salto de
  emergencia para salir de un bloque. Ya no es posible quedarse atascado al
  bajar de un bloque.

### Añadido

- Mundo procedural con biomas, océanos, playas, montañas, cuevas, minerales,
  árboles, vegetación y nubes.
- Renderizador WebGL con chunks, luz de cielo, luz de bloque, oclusión ambiental,
  agua transparente, niebla, sol, luna, estrellas y ciclo de día/noche.
- Física de jugador, colisiones, salto, sprint, sigilo, natación, vuelo creativo,
  caída, ahogo, lava y regeneración.
- Sistema de minado y colocación de bloques con herramientas, durabilidad,
  orientación, soporte, gravedad y partículas.
- Inventario de 36 espacios, barra rápida, pilas, durabilidad, cursor, tooltips,
  clic derecho, Shift-clic y drogas de objetos.
- Crafteo 2×2 y 3×3, recetas con forma, sin forma y reflejadas, libro de recetas
  y auto-relleno.
- Horno con combustible, fundición, cocción, progreso y bloque encendido.
- **Once criaturas** con hitbox exacta de Java y modelos de cajas basados en
  medidas Bedrock: cerdo, vaca, oveja, gallina, conejo, lobo, zombi, esqueleto,
  creeper, araña y puerco zombi del Nether. IA de paseo, huida, persecución, salto, caída lenta de la
  gallina, salto alto del conejo, combustión solar y despawn.
- **Creeper explosivo:** se detiene, sisea, se hincha durante 1.5 s y explota
  rompiendo bloques y dañando por proximidad; si se mata antes suelta pólvora.
- **Araña articulada:** ocho patas en dos tramos y ojos rojos con hitbox ancha
  de 1.4 bloques.
- **Conejo reconstruido con el modelo de Java 26.1:** cuerpo 8×6×10, cabeza
  5×5×5, orejas 2×5×1, cola 4×4×4, patas delanteras 2×4×2 y pies traseros
  2×1×6, con vientre, lomo, mejillas y frente. Altura visual 1.031, hitbox
  0.4×0.5.
- **Esqueleto con costillas 3D:** 4 pares de costillas, columna, esternón,
  clavícula, hombros y pelvis con los huecos de la textura original
  (costillar de 7 px, cintura de 3 px y pelvis de 2 px), en vez de un torso
  macizo.
- **Botín y objetos nuevos:** pollo crudo/asado, carne de conejo cruda/asada,
  pluma, hueso, pólvora e hilo, con texturas procedurales, definiciones de
  inventario, recetas de horno y 4 hilos → 1 lana.
- **Sonidos nuevos:** ambiente, daño y muerte para las diez especies, además
  del siseo y la explosión del creeper.
- Objetivos de progresión, mensajes, comandos y chat.
- Importador local de paquetes de texturas Java (`.zip`) y Bedrock (`.mcpack`),
  con conversión de nombres, atlas 16×16, entorno, persistencia y restauración.
- Sonidos sintetizados con Web Audio API y música generativa.
- Menú animado, carga con consejos, pausa, ajustes, ayuda, créditos, muerte y
  confirmaciones.
- Guardado automático en localStorage (mundo, cambios, hornos, jugador,
  inventario, tiempo y objetivos).
- Capturas con F2, panel F3 y ajustes de rendimiento.
- Documentación, plan, arquitectura, licencia MIT, changelog y capturas.

### Validado

- Paquete Java **Pixel Perfection CE**: 132/132 texturas adaptadas.
- Paquete Java **ReUpdated v1.7**: 22/132 texturas (pack parcial) desde el
  selector de archivos de la interfaz.
- Paquete Bedrock **Pixel Perfection Legacy Bedrock** (`.mcpack`): 126/132
  texturas adaptadas.
- **Pixel Perfection Bedrock** (`.mcpack`): 126/132 texturas.
- **Faithful 32x Bedrock** (`.zip`): 107/132 texturas tras reducirlas a 16×16.
- Persistencia del atlas importado entre recargas y restauración a las texturas
  generadas.
- Colisiones: caída de 5 bloques, bajada de escalón, salto desde dentro de dos
  bloques, expulsión desde un bloque macizo y 5 criaturas durante 180 pasos,
  todas con **0 frames dentro de bloques**.
- Creeper: explosión a los 1.52 s, 27 bloques destruidos y 12 de daño a 1
  bloque; botín de 30 creepers y 30 arañas verificado.

### Notas

- Los paquetes de prueba no se distribuyen con el repositorio; se descargaron
  únicamente para validar el importador.
- La base gráfica y sonora del repositorio se genera por código.

---

Desarrollado por IA (OpenCode) · Publicado por Emilianordz-dev.
