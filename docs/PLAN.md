# Plan de trabajo

## Objetivo

Publicar un juego de construcción y supervivencia por bloques, original y
autocontenido, con calidad suficiente para jugar en el navegador, una interfaz
clara y documentación profesional en GitHub.

## Fases completadas

1. **Motor y mundo**
   - Chunks 16×16×96, generación procedural, biomas, cuevas, minerales y árboles.
   - Iluminación de cielo/bloque, AO y malla con caras ocultas.
   - WebGL con niebla, agua, nubes, sol, luna y partículas.
2. **Jugador**
   - Cámara, física, colisiones por ejes, salto, sprint, sigilo, natación y vuelo.
   - Minado con grietas, herramientas, durabilidad, colocación y soporte.
3. **Interacción y progresión**
   - Inventario, barra rápida, crafteo 2×2/3×3, recetas, horno y comida.
   - Objetivos, salud, ahogo, caída, lava, muerte y reaparición.
4. **Criaturas**
   - Diez especies con hitboxes exactas, modelos de cajas medidos, paseo,
     persecución, combate, botín, sonidos y despawn.
   - Conejo con el rediseño de Java 26.1 y esqueleto con rejilla de costillas.
5. **Presentación**
   - Menú animado, HUD, pausa, ajustes, ayuda, créditos, chat y F3.
   - Sonido sintetizado y música generativa.
6. **Paquetes de texturas**
   - Lector ZIP propio.
   - Importador Java: moderno y legado, rutas `assets/minecraft`.
   - Importador Bedrock: `.mcpack`, rutas `textures/blocks|items`, alias.
   - Persistencia del atlas y restauración.
   - Validación con paquetes locales descargados.
7. **Publicación**
   - Repositorio público, README, licencia MIT, changelog, docs y capturas.
   - GitHub Pages, tag y release `v0.1.0`.
8. **Nether, objetos y manos (0.2.0)**
   - Nether funcional con portal, generación propia, lava, glowstone, alma,
     cuarzo, magma, sala segura y puerco zombi.
   - 30 objetos funcionales con recetas reales.
   - Manos de primera persona, mano secundaria con F y perspectivas F5.
   - Modelo del jugador a escala 0.9375 (1.875 m) e hitbox 0.6×1.8.
9. **Optimización total (0.3.0)**
   - Caché acolchada de chunks, luz/AO en una pasada y tablas precalculadas.
   - Generación y luz con escrituras directas y lookups lineales.
   - Criaturas, colisiones, batches y buffers reutilizables.
   - Nota legal nueva aplicada a todas las versiones.

## Próximos pasos

- Greedy meshing y generación de chunks en workers para render distance alto.
- Más biomas y estructuras; cuevas más variadas.
- Farming, hambre, camas y refugio.
- Redstone y mecanismos.
- Multijugador y sincronización.
- Soporte táctil y mandos.
- Editor/previsualizador de paquetes de texturas.
- Pruebas automatizadas de generación, crafting y persistencia.

## Criterios de aceptación de v0.1.0

- [x] `index.html` carga el juego sin errores de consola.
- [x] Mundo, crafteo, horno, inventario, criaturas y guardado funcionan.
- [x] Colisiones de hitbox probadas al bajar escalones, caer y salir de bloques.
- [x] Importador Java y Bedrock probado con paquetes reales.
- [x] Sin recursos de terceros en el repositorio.
- [x] README, LICENSE, CHANGELOG y docs.
- [x] Demo en GitHub Pages: https://emilianordz-dev.github.io/cubemundo/
- [x] Tag y release `v0.1.0`: https://github.com/Emilianordz-dev/cubemundo/releases/tag/v0.1.0

## Criterios de aceptación de v0.2.0

- [x] Nether: encendido, viaje ida/vuelta, generación, guardado y puerco zombi.
- [x] 30 objetos con recetas reales, texturas y usos comprobados.
- [x] Mano principal siempre, mano secundaria solo con objeto y F para cambiar.
- [x] Perspectivas F5 y modelo de jugador 1.875 m / hitbox 1.8×0.6.
- [x] Importador de texturas revalidado con 178 tiles.
- [x] Tag y release `v0.2.0`: https://github.com/Emilianordz-dev/cubemundo/releases/tag/v0.2.0

## Criterios de aceptación de v0.3.0

- [x] Mallado de 208 chunks: 9.178 ms → 695 ms (13,2×).
- [x] Creación de mundo: 1.348 ms → 547 ms (2,46×).
- [x] 289 chunks: 60 FPS, p95 16,9 ms y heap 47 MB (antes 56 FPS, 33 ms y 199 MB).
- [x] Criaturas, colisiones, batches y buffers optimizados sin cambiar la UX/UI.
- [x] Nota legal nueva en la versión actual, v0.1.0 y v0.2.0 (tags, ZIP y releases).
- [x] 30 objetos, 23/23 recetas y portal O→N→O sin errores de consola.
- [x] Tag y release `v0.3.0`: https://github.com/Emilianordz-dev/cubemundo/releases/tag/v0.3.0

## Criterios de aceptación de v0.3.1

- [x] Mano derecha espejada: el frente mira a la derecha y el hombro sigue a la derecha.
- [x] Winding/UV del brazo corregidos tras el espejo.
- [x] Cambio visual pequeño sin tocar jugabilidad ni rendimiento.
- [x] Tag y release `v0.3.1`: https://github.com/Emilianordz-dev/cubemundo/releases/tag/v0.3.1

## Criterios de aceptación de v0.3.2

- [x] Giro de muñeca 180° sobre el eje longitudinal del brazo.
- [x] Dirección del brazo restaurada (hacia el centro), hombro a la derecha.
- [x] Winding/UV originales restaurados.
- [x] Rotación final: reposo X=69°, Y=0°, Z=-22°; ruptura X=-138°, Y=0°, Z=0°.
- [x] Modo debug con deslizables solo en la rama local `debug-hand`.
- [x] Tag y release `v0.3.2` (se sobrescribe con el ajuste; no se crea 0.3.3).

---

Desarrollado por IA (OpenCode) · Publicado por Emilianordz-dev.
