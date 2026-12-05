# Changelog

Todos los cambios importantes de Cubemundo se documentan aquí.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el versionado semántico [SemVer](https://semver.org/lang/es/).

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
- **Diez criaturas** con hitbox exacta de Java y modelos de cajas basados en
  medidas Bedrock: cerdo, vaca, oveja, gallina, conejo, lobo, zombi, esqueleto,
  creeper y araña. IA de paseo, huida, persecución, salto, caída lenta de la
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
