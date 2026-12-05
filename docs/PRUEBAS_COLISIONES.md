# Pruebas de colisiones y hitbox

## Causa raíz del bug anterior

El resolutor antiguo hacía esto al chocar en un eje:

1. Movía la hitbox.
2. Si se solapaba con algún bloque, **volvía a la posición anterior completa**.
3. Para aterrizar, ajustaba la altura usando **solo la columna central** del
   jugador, no toda su anchura.

Eso producía dos problemas:

- Al bajar un escalón, la hitbox podía quedar parcialmente dentro del bloque
  contiguo; la reversión no la sacaba y el jugador se quedaba atascado.
- La altura de aterrizaje podía calcularse con un bloque distinto del que había
  debajo de los pies, hundiendo la hitbox.

## Solución aplicada

`src/js/utils.js`:

- Resolución por ejes (X, Z, Y) buscando **todos** los bloques solapados y
  ajustando al límite exacto del primero encontrado.
- Subpasos de 0.18 bloques según la velocidad, para evitar atravesar bloques a
  alta velocidad.
- `ensureEntityFree()`: si la hitbox ya está dentro de bloques, la expulsa por
  la salida más corta. Si no lo consigue, busca un hueco libre vertical u
  horizontal.
- `isEntityOnGround()`: sondea toda la huella de la hitbox, no solo el centro.
- Red de seguridad al final de cada movimiento.
- En `player.js`, si la hitbox está atrapada, se expulsa antes de calcular el
  salto; si se pulsa salto, se aplica un impulso de emergencia.
- `Game.ensurePlayerNotSuffocating()` usa el nuevo resolutor antes de recurrir a
  un punto seguro.

## Casos probados

### 1. Caída desde 5 bloques

- Entidad en `y=5`, gravedad real.
- Resultado: aterriza en `y=1.001`, `onGround=true`, sin solapamiento.

### 2. Bajar de un escalón de un bloque

- Plataforma de piedra de 5×5 a un bloque de altura.
- Jugador camina fuera de la plataforma, cae al suelo plano.
- 61 muestras durante el trayecto: **0 frames con la hitbox dentro de un
  bloque**.
- Resultado final: suelo plano, `y=45.001`, `onGround=true`.

### 3. Hitbox atrapada en dos bloques

- Se colocaron bloques de piedra en los pies y en la cabeza.
- Se pulsó salto.
- Resultado: la hitbox salió, terminó en el aire con velocidad vertical y sin
  solapamientos.

### 4. Expulsión directa

- Entidad creada dentro de un bloque macizo.
- `ensureEntityFree()` la sacó a la superficie en el primer ciclo.
- `isEntityEmbedded()` pasó a `false`.

### 5. Sondeo de suelo con anchura

- Se probó con la hitbox centrada y cerca de bordes de bloque.
- El suelo se detecta si cualquier parte de la huella está sobre un bloque
  sólido, no solo el centro.

## Repetición final (v0.1.0, mundo plano)

Se repitieron los casos en un mundo plano con una plataforma de piedra de 5×5
a un bloque de altura y una zona de suelo preparada. Resultados medidos:

| Prueba | Resultado | Frames dentro de bloque |
| --- | --- | ---: |
| Caída de 5 bloques | aterriza en `y=45.001`, `onGround=true` | **0 / 120** |
| Bajar el escalón andando | termina en `y=45.001`, `onGround=true` | **0 / 160** |
| Atrapado entre dos bloques + salto | sale a `y=45.979` con `velY=3.85` | **0** tras el salto |
| `ensureEntityFree()` desde bloque macizo | se desplaza a un hueco libre (`x=51.301`) | **0** |
| 5 criaturas moviéndose 3 s | gallina, conejo, lobo, araña y vaca | **0 / 180** cada una |

Los cinco tipos de criatura usaron el mismo `moveWithCollisions()` que el
jugador, incluida la araña con su hitbox ancha de 1.4 bloques.

## Regresión

- Los diez tipos de criatura usan el mismo `moveWithCollisions()`, por lo que
  también dejan de atravesar o quedarse atascados. Se probaron explícitamente
  gallina, conejo, lobo, araña y vaca con 180 pasos cada uno.
- La colocación de bloques sigue comprobando la hitbox del jugador antes de
  colocar.
- El teletransporte y la carga de partidas llaman a la expulsión de seguridad.

---

Desarrollado por IA (OpenCode) · Publicado por Emilianordz-dev.
