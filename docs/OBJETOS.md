# Objetos funcionales, manos y medidas del jugador

Este documento recoge la investigación usada para los 30 objetos añadidos en
0.2.0. Las recetas y usos son los de Minecraft; no se han inventado.

## Fuentes

- **Minecraft Wiki**:
  - https://minecraft.wiki/w/Player
  - https://minecraft.wiki/w/Hitbox
  - https://minecraft.wiki/w/Dual_wielding
  - https://minecraft.wiki/w/Heads-up_display
  - Páginas de cada objeto (Copper Ingot, Shears, Bucket, Compass, Clock,
    Potato, Carrot, Sugar, Pumpkin Pie, Bowl, Mushroom Stew, Rabbit Stew,
    Golden Apple, Golden Carrot, Lantern, Soul Torch, Copper Torch, etc.).
- **PrismarineJS/minecraft-data** — `data/pc/1.21.4/recipes.json` y
  `items.json` para las recetas exactas de los objetos que ya existían.
- **Minecraft Java 1.21.9 (The Copper Age)** — herramientas de cobre:
  https://www.minecraft.net/en-us/article/minecraft-java-edition-1-21-9
- **Código de Java 26.3 para la mano en primera persona**:
  - `FirstPersonHandsAndItemsRenderer` (transformaciones exactas del brazo).
  - `PlayerModel` / `AvatarRenderer` (cubo de brazo de 4×12×4 px y capa de
    manga).
  - https://mc-packet-reference.netlify.app/26.x/source/net/minecraft/client/renderer/firstpersonhandsanditemsrenderer/

## Medidas reales del jugador

| Dato | Valor |
| --- | ---: |
| Hitbox de pie (ancho × alto) | **0.6 × 1.8** bloques |
| Altura de ojos | **1.62** bloques |
| Hitbox agachado | 0.6 × 1.5 |
| Modelo de jugador | 32 px = 2 bloques |
| Escala del modelo | **0.9375** |
| Altura visual final | **1.875** bloques |
| Anchura visual con brazos | 0.9375 bloques |

El modelo es algo más alto que la hitbox: 1.875 frente a 1.8. Cubemundo usa
`PLAYER_WIDTH = 0.60`, `PLAYER_HEIGHT = 1.80` y `PLAYER_EYE = 1.62`, y aplica
la escala 0.9375 al modelo de tercera persona. La mano en primera persona usa
el mismo cubo de **4×12×4 px**, no varios segmentos.

## Manos

- La mano principal (derecha por defecto) se muestra siempre.
- La mano secundaria **solo se dibuja si contiene un objeto**, como en Java.
- **F** intercambia el objeto seleccionado con la mano secundaria.
- El HUD muestra un slot de mano secundaria solo cuando tiene objeto.
- La mano es **un único cubo rectangular** de 4×12×4 px con la UV clásica de
  la skin: laterales 4×12, arriba/abajo 4×4, manga azul en el hombro y piel en
  la mano. No son cajas separadas.
- La mano derecha usa una rotación final ajustada visualmente: **reposo
  X=69°, Y=0°, Z=-22°**; **ruptura X=-138°, Y=0°, Z=0°**. La rotación de ruptura
  se mezcla con la animación mientras se mina y no afecta a la mano en reposo.
  El hombro permanece en el lado derecho.
- Los bloques se dibujan como un cubo 3D pequeño con la transformación
  `item/block` (giro de 45° y escala 0.4).
- Los objetos no colocables se dibujan con su icono orientado a la cámara,
  inclinado 22° y con un ligero grosor. Así nunca quedan de canto y se
  reconoce la herramienta completa; el bloque conserva el cubo 3D.

## Perspectivas (F5)

F5 cicla, como Java:

1. Primera persona.
2. Tercera persona detrás.
3. Tercera persona delante (segunda persona).

El comando equivalente es `/perspective 1|2|3`. En tercera persona se dibuja
el modelo del jugador con la escala 0.9375 y la cámara retrocede 3.5 bloques,
acortando la distancia si hay una pared.

## Los 30 objetos

| # | Objeto | Tipo / uso real |
| ---: | --- | --- |
| 1 | Cobre bruto | Se funde en lingote de cobre |
| 2 | Lingote de cobre | Material de herramientas y objetos |
| 3 | Pepita de cobre | 9 → lingote; recetas de antorcha/farol |
| 4 | Pepita de hierro | 9 → lingote; receta de farol |
| 5 | Pepita de oro | 9 → lingote; receta de zanahoria dorada |
| 6 | Pico de cobre | Mina como la piedra (tier 2), 190 usos |
| 7 | Hacha de cobre | Tala y combate, 190 usos |
| 8 | Pala de cobre | Excava, 190 usos |
| 9 | Espada de cobre | Combate, 190 usos |
| 10 | Tijeras | Esquilan ovejas sin matarlas; 238 usos |
| 11 | Cubo | Recoge agua, lava o leche |
| 12 | Cubo de agua | Coloca una fuente de agua |
| 13 | Cubo de lava | Coloca una fuente de lava |
| 14 | Cubo de leche | Se bebe y devuelve el cubo |
| 15 | Brújula | Indica dirección/distancia al spawn |
| 16 | Reloj | Muestra la hora del mundo |
| 17 | Patata | Comida; cae raramente de zombis |
| 18 | Patata asada | Patata en el horno; cura 1.5 corazones |
| 19 | Zanahoria | Comida; cae raramente de zombis |
| 20 | Zanahoria dorada | 8 pepitas de oro + zanahoria |
| 21 | Azúcar | Caña de azúcar → azúcar |
| 22 | Tarta de calabaza | Calabaza + azúcar + huevo |
| 23 | Cuenco | 3 tablones → 4 cuencos |
| 24 | Estofado de champiñones | Champiñón rojo + marrón + cuenco |
| 25 | Estofado de conejo | Conejo asado + patata asada + zanahoria + cuenco + champiñón |
| 26 | Manzana dorada | 8 lingotes de oro + manzana |
| 27 | Farol | 8 pepitas de hierro + antorcha; luz 15 |
| 28 | Antorcha de almas | Carbón + palo + arena de almas; luz 10 |
| 29 | Antorcha de cobre | Pepita de cobre + carbón + palo; luz 14 |
| 30 | Farol de cobre | 8 pepitas de cobre + antorcha de cobre; luz 15 |

### Objetos de origen añadidos (no cuentan en los 30)

- **Huevo**: las gallinas lo ponen cada 5–10 minutos; ingrediente de la tarta.
- **Caña de azúcar**: crece junto al agua; se convierte en azúcar.
- **Champiñón rojo / marrón**: aparecen en bosques húmedos y en cuevas.
- **Mena de cobre**: genera cobre bruto (2–5 por bloque).

## Recetas comprobadas

- Cobre: lingote ↔ 9 pepitas; hierro ↔ 9 pepitas; oro ↔ 9 pepitas.
- Herramientas de cobre: los patrones normales de pico/hacha/pala/espada.
- Tijeras: 2 lingotes de hierro en diagonal.
- Cubo: 3 lingotes de hierro en V.
- Brújula: 4 hierro + redstone; reloj: 4 oro + redstone.
- Cuenco: 3 tablones.
- Estofados y tarta: recetas sin forma.
- Manzana dorada: 8 oro + manzana.
- Zanahoria dorada: 8 pepitas de oro + zanahoria.
- Faroles y antorchas: recetas de Java.

## Límites de esta versión

- La leche no cura efectos porque el juego no tiene efectos de estado.
- Los faroles no tienen colisión de caja pequeña; son bloques de luz.
- No se añadieron arcos, flechas ni armaduras: no forman parte de estos 30.
- Las herramientas de cobre no superan la capacidad de minería de la piedra,
  solo mejoran velocidad y durabilidad, como en 1.21.9.

---

Desarrollado por IA (OpenCode) · Publicado por Emilianordz-dev.
