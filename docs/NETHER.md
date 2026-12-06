# Nether funcional

El Nether de Cubemundo está implementado como una **dimensión jugable completa**
desde el punto de vista del bucle de juego: se entra, se genera, se explora, se
mina, se guarda y se vuelve. No pretende tener el 100 % de las mecánicas de
Minecraft; esas son otra cosa.

## Qué incluye

| Sistema | Estado |
| --- | --- |
| Marco de obsidiana y encendido con mechero | Funcional |
| Viaje Overworld → Nether y Nether → Overworld | Funcional |
| Generación propia del Nether | Funcional |
| Sala segura de llegada y portal de vuelta | Funcional |
| Bloques del Nether, minado y drops | Funcional |
| Mar de lava, glowstone, alma, cuarzo y magma | Funcional |
| Iluminación, niebla y cielo del Nether | Funcional |
| Puerco zombi neutral | Funcional |
| Guardado de ambas dimensiones y enlaces | Funcional |
| Comando `/dimension` | Funcional |
| Fortalezas, ghasts, blazes, netherite, pociones | Fuera de alcance de 0.2.0 |

## Cómo entrar

1. Consigue **obsidiana**. Se mina con pico de diamante.
2. Construye un marco vertical de obsidiana con un hueco interior de **2×3**
   como mínimo (marco exterior de 4×5) y hasta **21×21** por dentro. Las
   esquinas no son obligatorias, igual que en Java.
3. Consigue un **mechero**:
   - **Pedernal**: cae de la grava con un 10 % de probabilidad.
   - **Receta sin forma**: 1 lingote de hierro + 1 pedernal.
4. Haz clic derecho con el mechero sobre el bloque de obsidiana inferior. El
   interior se llena de bloques de portal púrpura.
5. Entra en el portal. En supervivencia viajas tras **4 s** dentro; en creativo,
   el viaje es prácticamente instantáneo (1 tick).

El marco se valida entero: las cuatro esquinas, el borde inferior, el superior y
los dos laterales deben ser obsidiana, y el interior debe estar despejado.

## Viaje y enlaces

- Cada bloque del Overworld equivale a **1/8 de bloque** en el Nether.
- Al entrar por primera vez se construye una **sala segura** de 9×7×9 en el
  Nether, con suelo de netherrack, marco de obsidiana y dos bloques de
  glowstone. Así nunca apareces dentro de lava o de roca.
- El portal de vuelta se enlaza por coordenadas: al volver se busca un portal
  existente en un radio de **128 bloques en el Overworld** y **16 bloques en el
  Nether**, igual que Java. Si no existe, se construye uno nuevo en la
  superficie del Overworld (o sobre una plataforma de piedra si no hay suelo
  seguro).
- Hay un enfriamiento de 3 s tras viajar para evitar bucles.
- Los portales se registran en el mundo y se guardan con la partida.

## Generación

Cada chunk del Nether se genera con una semilla derivada de la del mundo:

- Masa de **netherrack** con techo irregular (y=48–76).
- Túneles y grandes cavernas mediante ruido 3D.
- **Mar de lava** por debajo de y=31.
- **Arena de almas** en suelos de las cavernas.
- **Mena de cuarzo** incrustada en el netherrack.
- **Bloques de magma** cerca de la lava.
- **Glowstone** colgando del techo en racimos.
- Sala de llegada tallada y sellada alrededor del portal.

La altura útil sigue siendo la del motor: 96 bloques.

## Bloques y objetos nuevos

- **Netherrack**: roca básica, se mina con pico.
- **Arena de almas**: bloque decorativo.
- **Mena de cuarzo**: suelta cuarzo.
- **Bloque de magma**: emite luz tenue.
- **Ladrillos del Nether**: 4 ladrillos del Nether.
- **Portal del Nether**: bloque no sólido, no colocable, emite luz 14.
- **Pedernal**, **mechero**, **ladrillo del Nether** y **cuarzo**.

El horno convierte **netherrack → ladrillo del Nether**. La grava puede soltar
pedernal. El mechero tiene 64 usos y pierde durabilidad al encender portales.

## Iluminación y ambiente

- El Nether no tiene cielo: la luz ambiental es baja (nivel 5) y las fuentes
  reales son la lava, el glowstone, el magma y el portal.
- El cielo es una gradación roja oscura, sin sol, luna, estrellas ni nubes.
- La niebla es roja y más cerrada que en el Overworld.
- El sonido ambiental del Nether se sintetiza con Web Audio API.

## Puerco zombi

- Hitbox `0.6×1.95`, modelo de 16 cajas, piel rosada, hocico, orejas, camiseta
  verde y bandas doradas.
- **Neutral:** pasea y solo persigue/golpea si lo atacas; deja de atacar
  cuando pasa el tiempo de provocación.
- Aparece en el Nether hasta el límite de criaturas.
- Suelta lingotes de oro con probabilidad del 60 %.

## Guardado

La partida guarda:

- `world`: dimensión Overworld completa.
- `nether`: dimensión Nether completa.
- `dimension`: dimensión activa.
- Posición, inventario, salud y estadísticas del jugador.
- Lista de portales de cada dimensión.

Las partidas de 0.1.0 siguen cargando: si no tienen Nether, se crea uno nuevo
con la misma semilla.

## Comandos

- `/dimension overworld|nether`: viaja a la dimensión indicada, creando un
  portal enlazado si hace falta.

## Capturas

![Portal del Nether](captura-portal.jpg)

![Paisaje del Nether con lava y glowstone](captura-nether.jpg)

## Pruebas

Consulta **[PRUEBAS_NETHER.md](PRUEBAS_NETHER.md)** para los resultados de
encendido, viaje, retorno, guardado, generación y puerco zombi.

---

Desarrollado por IA (OpenCode) · Publicado por Emilianordz-dev.
