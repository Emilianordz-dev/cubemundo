# Pruebas del importador de paquetes de texturas

## Objetivo

Comprobar que Cubemundo puede importar paquetes reales de texturas:

- **Java:** archivo `.zip` con `assets/minecraft/textures/block` e `item`.
- **Bedrock:** archivo `.mcpack` (ZIP) con `textures/blocks` e `items`.

Los paquetes se descargaron únicamente para validar el importador. **No se
incluyen en el repositorio**. La carpeta local `test-packs/` está ignorada por
Git.

## Metodología

1. Abrir el juego con el servidor local (`node tools/serve.mjs --open`).
2. Importar el paquete desde **Ajustes → Texturas → Importar paquete** o llamar
   a `Game.importTexturePack()` con un `File` local.
3. Comprobar el tipo detectado, el número de texturas adaptadas, el estado visual
   en el mundo, la persistencia tras recargar y el botón de restauración.
4. Revisar la consola del navegador para errores.

## Resultados

| Paquete | Formato | Licencia | Texturas adaptadas | Entorno |
| --- | --- | --- | ---: | ---: |
| Pixel Perfection CE | Java `.zip` | CC BY-SA 4.0 | **166 / 178** | 2 |
| ReUpdated v1.7 | Java `.zip` | CC0 1.0 | **27 / 178** (pack parcial) | 0 |
| Pixel Perfection Legacy Bedrock | Bedrock `.mcpack` | CC BY-SA 4.0 (port de chiza) | **169 / 178** | 1 |
| Pixel Perfection Bedrock | Bedrock `.mcpack` | CC BY-SA 4.0 | **169 / 178** | 1 |
| Faithful 32x Bedrock | Bedrock `.zip` | Propietaria (uso local) | **149 / 178** | 0 |

### Java: Pixel Perfection CE

- Descargado desde el repositorio oficial `Athemis/PixelPerfectionCE`.
- Estructura con carpeta raíz y texturas modernas `grass_block_top`, `oak_log`,
  `oak_planks`, etc.
- Resultado: **166/178** texturas internas, más sol/luna.
- El atlas se aplicó en caliente y la interfaz actualizó los iconos.
- Es la validación más completa: incluye los objetos nuevos de las criaturas
  (pollo, carne de conejo, pluma, hueso, pólvora e hilo).

### Java: ReUpdated v1.7

- Descargado desde Modrinth (`KfTPj9pN`), licencia CC0.
- Es un pack parcial que reemplaza bloques concretos (bloques de mineral, piedra,
  arenisca, tablones, etc.). No incluye todos los objetos internos.
- Importado mediante el `<input type="file">` real de la interfaz.
- Resultado: **27/178** texturas; las demás conservan la versión generada. Es el
  comportamiento esperado para un pack temático incompleto.

### Bedrock: Pixel Perfection Legacy Bedrock

- Descargado como `.mcpack` desde MCPEDL (port de Pixel Perfection Legacy para
  Bedrock, autor `chiza`; licencia CC BY-SA 4.0 indicada por el proyecto).
- Estructura: `PPL/textures/blocks` y `PPL/textures/items`, 3.536 imágenes.
- Resultado: **169/178** texturas, 1 textura de entorno (fase lunar).
- Se validó que el selector acepta `.mcpack`; la comprobación `.mcpack` se
  añadió después de detectar que la primera validación solo aceptaba `.zip`.
- Las 6 texturas sin coincidencia conservan la versión procedural.

### Bedrock: Pixel Perfection Bedrock

- Es la variante Bedrock del mismo pack, con estructura `textures/blocks` e
  `items` y nombres Bedrock (`grass_top`, `log_oak`, etc.).
- Resultado: **169/178** texturas, 1 textura de entorno.
- Confirma que la tabla de alias Bedrock no depende del nombre del ZIP ni de la
  carpeta raíz.

### Bedrock: Faithful 32x

- Paquete de 32×32, descargado para probar la reducción de resolución del
  importador. No se distribuye.
- Resultado: **149/178** texturas. Se adaptaron a 16×16 y el resto conservó la
  versión procedural.
- Demuestra que el importador acepta texturas de mayor resolución y las reduce
  sin romper el atlas.

## Persistencia y restauración

- Tras importar, se recargó la página y el atlas se restauró desde
  `localStorage` (`cubemundo.texturepack.v1`).
- El botón **Restaurar texturas generadas** elimina el atlas guardado y
  reconstruye los 178 tiles procedurales, el agua/lava animada y el entorno.
- Los iconos, la mano y la hotbar se actualizan sin recargar.

## Limitaciones conocidas

- El motor usa un atlas de 16×16; los packs de 32× o superiores se reducen.
- Las texturas animadas se importan como tiras verticales; tras recargar, el
  atlas persistido conserva el primer frame (el agua/lava importada se vuelve
  estática). Las texturas generadas sí mantienen su animación.
- Las nubes de los paquetes se ignoran a propósito y se usan las procedurales;
  muchos packs las diseñan para otro plano y se ven como ruido.
- No se importan modelos 3D, GUI, fuentes ni skins de criaturas; solo bloques,
  objetos y sol/luna.
- Los paquetes con ZIP64 o compresiones distintas de stored/deflate no se
  aceptan.

## Reproducir

Coloca tus propios `.zip`/`.mcpack` en `test-packs/` (ignorada) o selecciónalos
desde Ajustes. No se necesita conexión a Internet durante la importación.

---

Desarrollado por IA (OpenCode) · Publicado por Emilianordz-dev.
