# Investigación de criaturas: medidas y proporciones

Este documento recoge la investigación usada para construir las diez
criaturas del Overworld y el puerco zombi del Nether. **No se ha copiado ningún modelo, textura o código de
Minecraft**: se usaron las medidas publicadas como referencia y después se
construyeron cajas originales para el renderer de Cubemundo.

## Fuentes consultadas

1. **Minecraft Wiki — Hitbox / Hitbox/Entities' hitboxes**
   - https://minecraft.wiki/w/Hitbox
   - https://minecraft.wiki/w/Hitbox/Entities%27_hitboxes
   - Tabla de altura, anchura y altura de ojos de las entidades de Java.
2. **PrismarineJS/minecraft-data** — `data/pc/1.21.4/entities.json`
   - https://github.com/PrismarineJS/minecraft-data
   - Datos de entidades y hitboxes de Java Edition (licencia MIT).
3. **Mojang/bedrock-samples** — `resource_pack/models/entity/*.geo.json`
   - https://github.com/Mojang/bedrock-samples
   - Geometría de referencia de los modelos Bedrock v1.8. Solo se usaron los
     valores numéricos de huesos y cubos (tamaños, orígenes y pivotes); no se
     incluye ningún archivo del repositorio ni ninguna textura.
4. **Java Edition 26.1 — `AdultRabbitModel`** (referencia del rediseño del
   conejo). El modelo se consultó en la fuente decompilada de 26.3:
   - https://mc-packet-reference.netlify.app/26.x/source/net/minecraft/client/model/animal/rabbit/adultrabbitmodel/
   - Cubos: cuerpo `8×6×10`, cabeza `5×5×5`, orejas `2×5×1`, cola `4×4×4`,
     patas delanteras `2×4×2`, pies traseros `2×1×6`, en píxeles.
   - También se comparó con el modelo CEM de referencia del paquete
     **Baby Backport + Rabbits (26.1) V1** (Modrinth `3YAECtXr`, LGPLv3),
     descargado solo para investigación local. No se copió ni se distribuye
     ningún archivo del paquete: solo se usaron las dimensiones y la pose.
5. **Mojang/bedrock-samples — textura `textures/entity/skeleton/skeleton.png`**
   - Textura de 64×32 usada para medir la rejilla del torso del esqueleto.
   - La caja del cuerpo es `8×12×4` px y su UV base es `(16,16)`. La cara
     frontal ocupa `(20,20)-(28,32)`: costillar en las 7 filas superiores,
     cintura vacía de 3 px y pelvis en las 2 filas inferiores.
   - Solo se usaron las medidas de la rejilla; no se incluye la textura.
6. Páginas individuales de la wiki (`/w/Pig`, `/w/Cow`, `/w/Sheep`, `/w/Chicken`,
   `/w/Rabbit`, `/w/Wolf`, `/w/Zombie`, `/w/Skeleton`, `/w/Creeper`,
   `/w/Spider`) para comportamiento, salud y nombres.

## Hitboxes exactas (Java Edition)

| Criatura | Anchura | Altura | Altura de ojos | Tipo |
| --- | ---: | ---: | ---: | --- |
| Cerdo (pig) | 0.90 | 0.90 | 0.765 | Pasivo |
| Vaca (cow) | 0.90 | 1.40 | 1.30 | Pasivo |
| Oveja (sheep) | 0.90 | 1.30 | 1.235 | Pasivo |
| Gallina (chicken) | 0.40 | 0.70 | 0.644 | Pasivo |
| Conejo (rabbit) | 0.40 | 0.50 | 0.425 | Pasivo |
| Lobo (wolf) | 0.60 | 0.85 | 0.68 | Pasivo |
| Zombi (zombie) | 0.60 | 1.95 | 1.74 | Hostil |
| Esqueleto (skeleton) | 0.60 | 1.99 | 1.74 | Hostil |
| Creeper | 0.60 | 1.70 | 1.445 | Hostil |
| Araña (spider) | 1.40 | 0.90 | 0.65 | Hostil |
| Puerco zombi (pigman) | 0.60 | 1.95 | 1.74 | Neutro/hostil |

Los valores de la tabla se aplican directamente a `width`/`height` en
`MOB_STATS`; son los que usan las colisiones, el apuntado y el combate.

## Modelos: cómo se convirtieron las medidas

La geometría Bedrock usa **píxeles de modelo**, donde 16 píxeles = 1 bloque.
Cada cubo define `origin` y `size`; los huesos pueden tener
`bind_pose_rotation` (por ejemplo, el cuerpo del cerdo tiene 90° en X para
quedar horizontal). Para cada cubo:

1. Se toman los 8 vértices a partir de `origin` y `size`.
2. Se aplica la rotación del cubo, si existe, alrededor de su pivote.
3. Se aplica `bind_pose_rotation` del hueso alrededor de su pivote.
4. Se calcula la caja envolvente AABB y se divide por 16 para obtener bloques.
5. El modelo de Cubemundo usa cajas de colores con esas dimensiones; los ojos,
   orejas, cuernos, pico, cola y otros detalles son cajas adicionales.

Esto evita modelos rotos: las patas quedan en el suelo, el cuerpo horizontal,
la cabeza en la parte delantera (-Z) y las proporciones coinciden con el modelo
de referencia.

## Medidas principales de las partes (en bloques)

| Criatura | Cuerpo | Cabeza | Patas / extremidades | Altura visual |
| --- | --- | --- | --- | ---: |
| Cerdo | 0.625 × 0.500 × 1.000 | 0.500 × 0.500 × 0.500; hocico 0.250 × 0.188 × 0.063 | 4 patas 0.250 × 0.375 × 0.250 | 1.000 |
| Vaca | 0.750 × 0.625 × 1.125 | 0.500 × 0.500 × 0.375; cuernos 0.063 × 0.188 × 0.063 | 4 patas 0.250 × 0.750 × 0.250 | 1.563 |
| Oveja | 0.500 × 0.375 × 1.000; lana 0.680 × 0.510 × 1.060 | 0.375 × 0.375 × 0.500; orejas y flequillo | 4 patas 0.250 × 0.750 × 0.250 | 1.440 |
| Gallina | 0.375 × 0.375 × 0.500 | 0.250 × 0.375 × 0.188; pico 0.250 × 0.125 × 0.125 | 2 patas 0.188 × 0.313 × 0.188 | 0.938 |
| Conejo (26.1) | 0.500 × 0.375 × 0.625; cola 0.180³ | 0.313³; orejas 0.125 × 0.313 × 0.063 | delanteras 0.125 × 0.250 × 0.125; pies traseros 0.125 × 0.063 × 0.375; muslos 0.110 × 0.200 × 0.220 | 1.031 |
| Lobo | 0.375 × 0.563 × 0.375; pecho 0.500 × 0.375 × 0.438 | 0.375 × 0.375 × 0.250; hocico 0.188 × 0.188 × 0.250 | 4 patas 0.125 × 0.500 × 0.125 | 0.969 |
| Zombi | 0.500 × 0.750 × 0.250 | 0.500 × 0.500 × 0.500 | brazos y piernas 0.250 × 0.750 × 0.250 | 2.000 |
| Esqueleto | rejilla 0.500 × 0.750 × 0.250; 4 pares de costillas + columna + esternón + pelvis | 0.500 × 0.500 × 0.500 | brazos y piernas 0.125 × 0.750 × 0.125 | 2.000 |
| Creeper | 0.500 × 0.750 × 0.250 | 0.500 × 0.500 × 0.500 | 4 patas 0.250 × 0.375 × 0.250 | 1.625 |
| Araña | cuerpo 0.375³; tórax 0.625 × 0.500 × 0.750 | 0.500 × 0.500 × 0.500 | 8 patas de 1.000 de largo, en dos tramos | 0.813 |
| Puerco zombi | 0.500 × 0.750 × 0.250; bandas doradas | 0.500³; hocico 0.200 × 0.120 × 0.080 | brazos y piernas 0.250 × 0.750 × 0.250 | 2.000 |

La altura visual puede superar la hitbox (orejas del conejo, cuernos de la vaca,
patas de la araña), igual que en el juego de referencia. La hitbox nunca se
deforma para seguir al modelo.

### Conejo: rediseño de Java 26.1

El conejo antiguo (geometría Bedrock v1.8) tenía un cuerpo de `6×5×10` px y
unas patas traseras muy finas. El rediseño de Java 26.1 cambia la silueta:

- Cuerpo `8×6×10` px, más ancho y redondeado, con la cola integrada.
- Cabeza `5×5×5` px (antes `5×4×5`).
- Orejas `2×5×1` px, separadas y con interior rosa.
- Cola `4×4×4` px.
- Patas delanteras `2×4×2` px y pies traseros `2×1×6` px.
- Muslos visibles a los lados del cuerpo para marcar las ancas.

El modelo se colocó sobre el suelo y se le añadieron vientre, lomo, mejillas,
hocico y frente para que se lea a distancia. La altura visual es **1.031**
bloques (las orejas), mientras que la hitbox sigue siendo `0.4×0.5`, igual que
en Java. Las pequeñas rotaciones de patas del modelo original (±7.5° y ±15°) se
aproximaron con cajas alineadas a los ejes; las posiciones y tamaños son los
del modelo.

![Primer plano del conejo](captura-conejo.jpg)

### Esqueleto: medidas exactas del costillar

El torso del esqueleto es un cubo de `8×12×4` px (`0.5×0.75×0.25` bloques)
con UV base `(16,16)`. La cara frontal de la textura ocupa
`(20,20)-(28,32)` y se divide así:

| Filas de la cara frontal | Altura | Contenido |
| --- | ---: | --- |
| 0–6 | 7 px | Costillar: esternón central de 2 px y 4 pares de costillas |
| 7–9 | 3 px | Cintura vacía (hueco entre costillas y pelvis) |
| 10–11 | 2 px | Pelvis |

Para que los huecos se vean de verdad, el modelo no usa un torso macizo. Lo
sustituye por:

- columna vertebral `0.09×0.75×0.07`;
- esternón `0.10×0.38×0.035`;
- clavícula `0.44×0.05×0.10` y hombros;
- **4 pares de costillas** a las alturas `1.44`, `1.36`, `1.28` y `1.20`,
  con barras frontales de `0.40/0.44/0.42/0.36` de ancho y `0.035` de grosor,
  laterales de `0.03×0.035×0.24` y traseras sobre la columna;
- pelvis `0.40×0.10×0.20`;
- cuello, mandíbula, pómulos y frente en la cabeza.

Las costillas quedan separadas por huecos reales, como en la textura original.
La hitbox sigue siendo `0.6×1.99`; el modelo visual mide 2.0 bloques.

![Primer plano del esqueleto](captura-esqueleto.jpg)

## Comportamiento implementado

- **Cerdo, vaca, oveja, gallina, conejo y lobo:** pasivos, paseo, huida al ser
  golpeados, salto ante obstáculos. La gallina cae más despacio; el conejo salta
  más alto.
- **Zombi y esqueleto:** persiguen al jugador, atacan cuerpo a cuerpo y se
  queman bajo el sol.
- **Creeper:** persigue, se detiene a 3.1 bloques, se hincha 1.5 s, emite un
  siseo y explota; destruye bloques y daña al jugador. Si lo matas antes,
  suelta pólvora.
- **Araña:** rápida y hostil, con ocho patas articuladas en dos tramos, ojos
  rojos y hitbox ancha de 1.4 bloques.
- **Puerco zombi del Nether:** humanoides rosados con camiseta verde y bandas
  doradas; aparece en el Nether, es neutral (solo ataca si lo provocas) y
  suelta oro. Su modelo usa 16 cajas.
- **Sonidos:** cada tipo tiene sonidos sintetizados de ambiente, daño y muerte;
  el creeper tiene siseo y explosión.
- **Botín:** cerdo → chuleta; vaca → filete; oveja → cordero y lana; gallina →
  pollo y plumas; conejo → carne de conejo; esqueleto → hueso; creeper →
  pólvora; araña → hilo; zombi → hierro raro. Los objetos nuevos se generan por
  código y están integrados en el inventario y el horno.

## Captura de verificación

![Los diez tipos de criatura en fila](captura-mobs.jpg)

Los diez modelos del Overworld se generaron con el mismo renderer de cajas del
juego y la misma base de texturas procedurales; el puerco zombi se añadió en
0.2.0 con la misma técnica. No se usaron skins ni geometrías de
terceros en el repositorio. Los primeros planos del conejo y del esqueleto
están en las secciones anteriores.

## Reproducir la investigación

Los modelos de referencia se descargaron a una carpeta temporal fuera del
repositorio (`%TEMP%`), se midieron y se descartaron. Los scripts de conversión
no forman parte del juego; las cajas finales viven en `src/js/entities.js`
(`MOB_MODELS`). Para volver a comprobar una medida, basta con dividir los
píxeles del modelo entre 16.

## Pruebas relacionadas

- [PRUEBAS_ENTIDADES.md](PRUEBAS_ENTIDADES.md): modelos, colisiones, creeper,
  botín, fundición y reparto de especies.
- [PRUEBAS_COLISIONES.md](PRUEBAS_COLISIONES.md): pruebas del solucionador de
  colisiones compartido por jugador y criaturas.

## Referencias de comportamiento

- Minecraft Wiki: páginas de cada criatura.
- Los valores de salud, velocidad y botín se adaptaron al balance de Cubemundo;
  las **medidas físicas** son las documentadas arriba.

---

Desarrollado por IA (OpenCode) · Publicado por Emilianordz-dev.
