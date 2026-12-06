# Pruebas del Nether, objetos y perspectivas

Fecha: 2026-12-05 · Versión: 0.3.0 (regresión de 0.2.0)

## Nether

- Marco 4×5 exterior (interior 2×3) de obsidiana.
- Mechero sobre la obsidiana inferior: **6 bloques de portal** creados.
- Viaje Overworld → Nether: posición inicial `[6, 46.02, 9.45]` en el
  Overworld y `[0, 39.02, 3.7]` en el Nether; dimensión `nether`.
- Regreso Nether → Overworld: vuelve al portal original en
  `[6, 46.02, 9.45]`.
- Sala de llegada: 9×7×9 tallada, suelo de netherrack, dos glowstone y marco
  de obsidiana.
- En las 25 columnas de chunks cargadas: **304 730 netherrack**, **84
  glowstone** y **4 puercos zombis** iniciales.
- Guardado con el jugador en el Nether y recarga: se recuperan dimensión,
  posición, portal del Nether y portal del Overworld.
- Enfriamiento tras viajar: 3 s (el jugador puede salir del portal antes de
  volver a entrar).
- Sin errores de consola durante el viaje ni la generación.

## Objetos

- Los 30 objetos existen en `VC.ITEMS` y tienen textura en el atlas.
- Prueba automática de recetas: **23/23 recetas de los 30 objetos** producen
  el objeto correcto; las 7 restantes no son recetas de crafteo (cobre bruto,
  cubos llenos, patata, zanahoria y patata asada de horno).
- Probado:
  - Tijeras sobre oveja: 3 lana blanca, sin matar a la oveja.
  - Cubo sobre vaca: `milk_bucket`.
  - Cubo vacío dentro de agua: `water_bucket`.
  - Brújula: mensaje de distancia/dirección al spawn.
  - Reloj: mensaje con la hora del mundo.
  - Hacha de cobre: patrón corregido a 2×3, coincide y devuelve 1 hacha.
  - Cobre bruto y patata en el horno: lingote de cobre y patata asada.
- Los objetos de comida usan el sistema existente de curación.
- Los bloques de luz (farol, farol de cobre, antorcha de almas, antorcha de
  cobre) usan luz 15/15/10/14 respectivamente.
- En primera persona, los bloques usan un cubo 3D y los objetos su icono
  orientado a la cámara; la mano vacía es el cubo 4×12×4 con manga y piel.
- Probado sin errores de consola: mano vacía, bloque, pico, patata y linterna
  en la mano secundaria.

## Manos y jugador

- Hitbox comprobada: **0.6 × 1.8**, ojos **1.62**.
- Modelo de jugador: 32 px, escala **0.9375**, altura visual **1.875 m**.
- La mano principal se dibuja siempre; la secundaria solo con objeto.
- F intercambia el objeto seleccionado con la mano secundaria.
- La mano es un único cubo de **4×12×4 px** con UV de skin; no hay cajas
  separadas de brazo/mano.
- F5 probado: primera persona, tercera detrás y tercera delante.
- En tercera persona se dibuja el modelo del jugador y la cámara retrocede
  3.5 bloques (se acorta si hay pared).

## Texturas

Con 178 tiles internos:

| Paquete | Texturas |
| --- | ---: |
| Pixel Perfection CE (Java) | 166 / 178 |
| ReUpdated v1.7 (Java parcial) | 27 / 178 |
| Pixel Perfection Legacy (Bedrock) | 169 / 178 |
| Pixel Perfection (Bedrock) | 169 / 178 |
| Faithful 32x (Bedrock) | 149 / 178 |

Las texturas que faltan conservan la versión procedural.

## Regresión 0.3.0

Prueba automática sobre la versión optimizada:

- 30/30 objetos presentes y con textura.
- 23/23 recetas de los 30 objetos correctas; cobre bruto → lingote y patata →
  patata asada en el horno.
- Portal: 6 bloques de portal, viaje Overworld → Nether y retorno verificado
  desde el portal del Nether hasta `[21.7, 6.02, 20.45]`.
- F5: primera persona, tercera detrás y tercera delante.
- Sin errores de consola en mundo, Nether, objetos ni criaturas.
- Rendimiento: 208 chunks mallados en 695 ms (antes 9.178 ms), mundo creado en
  547 ms, 60 FPS con 289 chunks y heap de 47 MB.
- Estrés de entidades: 74 criaturas + 93 objetos a 59,8 FPS, p95 16,8 ms.

## Regresión 0.3.1

- Mano derecha espejada horizontalmente: el frente de la mano mira a la derecha
  y el hombro permanece en el lado derecho.
- Winding y UV del brazo comprobados visualmente para que el espejo no invierta
  caras ni mueva la manga al extremo equivocado.
- Sin cambios de jugabilidad ni de rendimiento.

## Regresión 0.3.2

- La 0.3.1 cambiaba la dirección del brazo al espejarlo; la 0.3.2 vuelve a la
  dirección de Minecraft (hacia el centro) y gira la muñeca 180° sobre el eje
  longitudinal.
- El frente de la mano mira al lado contrario y el hombro sigue en el lado
  derecho.
- Winding y UV originales restaurados; sin cambios de jugabilidad ni rendimiento.

---

Desarrollado por IA (OpenCode) · Publicado por Emilianordz-dev.
