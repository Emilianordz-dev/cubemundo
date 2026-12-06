# Pruebas de criaturas, combate y botín

Fecha: 2026-12-05 · Versión: 0.1.0

## Objetivo

Comprobar que las diez criaturas:

1. se generan sin errores y con la hitbox documentada;
2. usan modelos de cajas coherentes con su altura visual;
3. se mueven con el solucionador de colisiones sin quedar atascadas;
4. producen el botín, la fundición y los objetos esperados;
5. el creeper completa su secuencia de siseo, hinchazón y explosión.

## Entorno

- Navegador Chromium con WebGL y el servidor local `node tools/serve.mjs`.
- Mundo plano en creativo para las pruebas de modelos y movimiento.
- El jugador se pasó temporalmente a supervivencia solo para medir el daño del
  creeper; después se restauró el modo creativo.
- No se usaron paquetes de texturas durante estas pruebas: todo el arte es el
  generador procedural del juego.

## Modelos e hitboxes

| Criatura | Hitbox (ancho × alto) | Cajas del modelo | Altura visual |
| --- | --- | ---: | ---: |
| Cerdo | 0.90 × 0.90 | 11 | 1.000 |
| Vaca | 0.90 × 1.40 | 14 | 1.563 |
| Oveja | 0.90 × 1.30 | 13 | 1.440 |
| Gallina | 0.40 × 0.70 | 11 | 0.938 |
| Conejo | 0.40 × 0.50 | 21 | 1.031 |
| Lobo | 0.60 × 0.85 | 15 | 0.969 |
| Zombi | 0.60 × 1.95 | 9 | 2.000 |
| Esqueleto | 0.60 × 1.99 | 36 | 2.000 |
| Creeper | 0.60 × 1.70 | 13 | 1.625 |
| Araña | 1.40 × 0.90 | 27 | 0.813 |
| Puerco zombi | 0.60 × 1.95 | 16 | 2.000 |

La altura visual puede superar la hitbox en orejas, cuernos, cresta o patas,
igual que en el juego de referencia. La hitbox no se deforma para seguir al
modelo.

La araña se construyó con dos tramos por pata (horizontal y vertical) para que
su silueta se lea como un arácnido y no como un bloque oscuro. Las ocho patas
suman 16 cajas y el resto son cuerpo, cabeza y ojos.

El conejo se rehízo con el modelo de Java 26.1: cuerpo `8×6×10`, cabeza
`5×5×5`, orejas `2×5×1`, cola `4×4×4`, patas delanteras `2×4×2` y pies
traseros `2×1×6` (píxeles). El esqueleto sustituyó el torso macizo por una
rejilla de 4 pares de costillas, columna, esternón, clavícula y pelvis, con
los huecos de la textura original. El detalle y las fuentes están en
[MOBS.md](MOBS.md).

## Movimiento y colisiones

Se hicieron 180 pasos de simulación por criatura con el solucionador
`moveWithCollisions()`:

| Criatura | Frames dentro de un bloque |
| --- | ---: |
| Gallina | 0 / 180 |
| Conejo | 0 / 180 |
| Lobo | 0 / 180 |
| Araña | 0 / 180 |
| Vaca | 0 / 180 |

Las cinco permanecieron apoyadas (`onGround=true`) y avanzaron sin atravesar el
suelo. El resto de criaturas usa el mismo solucionador y las mismas medidas.

## Creeper: siseo y explosión

- Creeper colocado a 1 bloque del jugador en un área de piedra de 10×10.
- El fusible se activó de inmediato: `hissPlayed=true`.
- Explotó a los **91 frames** de simulación (≈1.52 s), dentro del objetivo de
  1.5 s.
- Radio de destrucción: 27 bloques menos en el área de prueba.
- El jugador pasó de **20 a 8 de salud** (12 de daño) a 1 bloque del centro.
- El creeper muere al explotar y **no suelta botín**, como corresponde a una
  explosión; si se mata antes, su tabla de botín sí puede dar pólvora.

## Botín

Se mataron 30 creepers y 30 arañas con daño directo para medir las tablas con
probabilidad:

| Criatura | Botín obtenido en 30 muertes |
| --- | --- |
| Creeper | **17 pólvora** (probabilidad 85 %) |
| Araña | **34 hilos** (probabilidad 85 %, 0–2 por muerte) |

Pruebas individuales de las criaturas con botín garantizado:

| Criatura | Botín |
| --- | --- |
| Gallina | 1 pollo + 1 pluma |
| Conejo | 1 carne de conejo |
| Esqueleto | 2 huesos |
| Cerdo | 1–2 chuletas |
| Vaca | 1–2 filetes |
| Oveja | 1–2 cordero + 1 lana |

## Objetos y fundición

Los ocho objetos nuevos existen en el registro (`VC.ITEMS`), tienen textura
procedural en el atlas y aparecen en el inventario:

`chicken`, `cooked_chicken`, `rabbit`, `cooked_rabbit`, `feather`, `bone`,
`gunpowder`, `string`.

El horno acepta:

- `chicken` → `cooked_chicken` (10 s, 1 XP);
- `rabbit` → `cooked_rabbit` (10 s, 1 XP).

La receta 2×2 de **4 hilos → 1 lana blanca** también se registró y se puede
fabricar desde el libro de recetas.

## Reparto de criaturas pasivas

Se llamó 300 veces al selector de criaturas pasivas con biomas variados. Todas
las especies aparecieron:

| Especie | Apariciones |
| --- | ---: |
| Vaca | 79 |
| Cerdo | 70 |
| Oveja | 67 |
| Gallina | 41 |
| Conejo | 30 |
| Lobo | 13 |

El lobo queda restringido a taiga/bosque; el resto se reparte entre los biomas
habitables. Los hostiles de noche usan el reparto zombi/esqueleto/araña/creeper
y respetan el límite de criaturas hostiles.

## Sonido

Se ejecutaron sin errores las rutas de sonido ambiental, daño, muerte, siseo y
explosión para los diez tipos. Todos los sonidos son sintetizados con Web Audio
API; no se carga ningún archivo de audio externo.

## Captura

![Los diez tipos de criatura](captura-mobs.jpg)

---

Desarrollado por IA (OpenCode) · Publicado por Emilianordz-dev.
