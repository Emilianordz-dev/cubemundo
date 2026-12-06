/* ============================================================================
 * Cubemundo — texturepack.js
 * Importador de paquetes de texturas de Minecraft Java y Bedrock.
 *
 * - Java: detecta assets/minecraft/textures/{block,item}, traduce los nombres
 *   antiguos y modernos al atlas interno y adapta las texturas a 16×16.
 * - Bedrock: detecta texturas/blocks y texturas/items y las usa directamente
 *   a través de una tabla de alias (log_oak → oak_log, grass_top, etc.).
 *
 * No se incluye ningún paquete de terceros en el repositorio. La importación
 * la realiza el usuario desde su propio archivo .zip. El atlas resultante se
 * guarda en localStorage para conservarlo entre sesiones.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;
  const U = VC.utils;
  const STORAGE_KEY = 'cubemundo.texturepack.v1';

  /* -------------------------------------------------------------------------
   * Alias de nombres: interno → posibles nombres en el paquete.
   * -----------------------------------------------------------------------*/
  const ALIASES = {
    grass_block_top: ['grass_block_top', 'grass_top'],
    grass_block_side: ['grass_block_side', 'grass_side'],
    snow: ['snow', 'snow_block'],
    dead_bush: ['dead_bush', 'deadbush'],
    grass: ['grass', 'tallgrass', 'short_grass'],
    fern: ['fern'],
    dandelion: ['dandelion'],
    poppy: ['poppy', 'rose'],
    cornflower: ['cornflower'],
    stone_bricks: ['stone_bricks', 'stonebrick', 'stone_brick'],
    mossy_cobblestone: ['mossy_cobblestone', 'cobblestone_mossy'],
    carved_pumpkin: ['carved_pumpkin', 'pumpkin_face_off'],
    jack_o_lantern: ['jack_o_lantern', 'pumpkin_face_on', 'lit_pumpkin'],
    pumpkin_side: ['pumpkin_side'],
    pumpkin_top: ['pumpkin_top'],
    torch: ['torch', 'torch_on'],
    redstone: ['redstone', 'redstone_dust'],
    wooden_pickaxe: ['wooden_pickaxe', 'wood_pickaxe'],
    stone_pickaxe: ['stone_pickaxe'],
    iron_pickaxe: ['iron_pickaxe'],
    golden_pickaxe: ['golden_pickaxe', 'gold_pickaxe'],
    diamond_pickaxe: ['diamond_pickaxe'],
    wooden_axe: ['wooden_axe', 'wood_axe'],
    stone_axe: ['stone_axe'],
    iron_axe: ['iron_axe'],
    golden_axe: ['golden_axe', 'gold_axe'],
    diamond_axe: ['diamond_axe'],
    wooden_shovel: ['wooden_shovel', 'wood_shovel'],
    stone_shovel: ['stone_shovel'],
    iron_shovel: ['iron_shovel'],
    golden_shovel: ['golden_shovel', 'gold_shovel'],
    diamond_shovel: ['diamond_shovel'],
    wooden_sword: ['wooden_sword', 'wood_sword'],
    stone_sword: ['stone_sword'],
    iron_sword: ['iron_sword'],
    golden_sword: ['golden_sword', 'gold_sword'],
    diamond_sword: ['diamond_sword'],
    cooked_porkchop: ['cooked_porkchop', 'porkchop_cooked'],
    porkchop: ['porkchop', 'porkchop_raw'],
    cooked_beef: ['cooked_beef', 'beef_cooked'],
    beef: ['beef', 'beef_raw'],
    cooked_mutton: ['cooked_mutton', 'mutton_cooked'],
    mutton: ['mutton', 'mutton_raw'],
    cooked_chicken: ['cooked_chicken', 'chicken_cooked'],
    chicken: ['chicken', 'chicken_raw'],
    cooked_rabbit: ['cooked_rabbit', 'rabbit_cooked'],
    rabbit: ['rabbit', 'rabbit_raw'],
    feather: ['feather'],
    bone: ['bone'],
    gunpowder: ['gunpowder'],
    string: ['string'],
    netherrack: ['netherrack', 'hellrock'],
    soul_sand: ['soul_sand', 'soulsand'],
    quartz_ore: ['quartz_ore', 'nether_quartz_ore', 'quartz_ore_nether'],
    magma: ['magma', 'magma_block'],
    nether_bricks: ['nether_bricks', 'nether_brick', 'netherbrick'],
    nether_portal: ['nether_portal', 'portal'],
    flint: ['flint'],
    flint_and_steel: ['flint_and_steel', 'flintandsteel'],
    nether_brick: ['nether_brick', 'netherbrick'],
    quartz: ['quartz', 'nether_quartz'],
    copper_ore: ['copper_ore'],
    sugar_cane: ['sugar_cane', 'reeds'],
    red_mushroom: ['red_mushroom', 'mushroom_red'],
    brown_mushroom: ['brown_mushroom', 'mushroom_brown'],
    lantern: ['lantern'],
    soul_torch: ['soul_torch', 'torch_soul'],
    copper_torch: ['copper_torch'],
    copper_lantern: ['copper_lantern'],
    raw_copper: ['raw_copper'],
    copper_ingot: ['copper_ingot'],
    copper_nugget: ['copper_nugget'],
    iron_nugget: ['iron_nugget'],
    gold_nugget: ['gold_nugget'],
    sugar: ['sugar'],
    egg: ['egg'],
    potato: ['potato'],
    baked_potato: ['baked_potato', 'potato_baked'],
    carrot: ['carrot'],
    golden_carrot: ['golden_carrot', 'carrot_golden'],
    pumpkin_pie: ['pumpkin_pie'],
    bowl: ['bowl'],
    mushroom_stew: ['mushroom_stew', 'mushroom_stew'],
    rabbit_stew: ['rabbit_stew'],
    golden_apple: ['golden_apple', 'apple_golden'],
    shears: ['shears'],
    bucket: ['bucket'],
    water_bucket: ['water_bucket', 'bucket_water'],
    lava_bucket: ['lava_bucket', 'bucket_lava'],
    milk_bucket: ['milk_bucket', 'bucket_milk'],
    compass: ['compass'],
    clock: ['clock'],
    white_wool: ['white_wool', 'wool_colored_white', 'wool_white'],
    red_wool: ['red_wool', 'wool_colored_red', 'wool_red'],
    blue_wool: ['blue_wool', 'wool_colored_blue', 'wool_blue'],
    yellow_wool: ['yellow_wool', 'wool_colored_yellow', 'wool_yellow'],
    green_wool: ['green_wool', 'wool_colored_green', 'wool_green'],
    black_wool: ['black_wool', 'wool_colored_black', 'wool_black']
  };

  for (const wood of ['oak', 'birch', 'spruce']) {
    ALIASES[wood + '_log'] = [wood + '_log', 'log_' + wood, 'wood_' + wood];
    ALIASES[wood + '_log_top'] = [wood + '_log_top', 'log_' + wood + '_top'];
    ALIASES[wood + '_planks'] = [wood + '_planks', 'planks_' + wood];
    ALIASES[wood + '_leaves'] = [wood + '_leaves', 'leaves_' + wood];
    ALIASES[wood + '_sapling'] = [wood + '_sapling', 'sapling_' + wood];
  }

  function candidatesFor(name) {
    const list = [name];
    if (ALIASES[name]) {
      for (const alias of ALIASES[name]) {
        if (!list.includes(alias)) list.push(alias);
      }
    }
    return list;
  }

  /* -------------------------------------------------------------------------
   * Carga de imágenes
   * -----------------------------------------------------------------------*/
  function imageFromBytes(bytes, mime = 'image/png') {
    return new Promise((resolve, reject) => {
      const blob = new Blob([bytes], { type: mime });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('La imagen del paquete no se pudo decodificar.'));
      };
      img.src = url;
    });
  }

  function imageFromDataURL(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Imagen guardada inválida.'));
      img.src = url;
    });
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function nextPowerOfTwo(value, max = 512) {
    let n = 1;
    while (n < value && n < max) n *= 2;
    return Math.min(n, max);
  }

  /* -------------------------------------------------------------------------
   * Detección y mapeo del paquete
   * -----------------------------------------------------------------------*/
  function analyseArchive(archive) {
    const entries = archive.list();
    const blockMap = new Map();
    const itemMap = new Map();
    const environmentMap = new Map();
    let javaCount = 0;
    let bedrockCount = 0;

    for (const entry of entries) {
      const lower = entry.name.toLowerCase();
      if (!/\.png$/i.test(lower)) continue;
      const base = lower.split('/').pop().replace(/\.png$/i, '');
      const isJava = /(^|\/)assets\/minecraft\/textures\//.test(lower);
      const isBedrockBlocks = /(^|\/)textures\/blocks\//.test(lower);
      const isBedrockItems = /(^|\/)textures\/items\//.test(lower);
      const isJavaBlock = /(^|\/)assets\/minecraft\/textures\/blocks?\//.test(lower);
      const isJavaItem = /(^|\/)assets\/minecraft\/textures\/items?\//.test(lower);
      const isEnvironment = /(^|\/)textures\/environment\//.test(lower);

      if (isJava) javaCount++;
      if (isBedrockBlocks || isBedrockItems) bedrockCount++;

      if (isJavaItem || isBedrockItems) {
        itemMap.set(base, entry);
      } else if (isJavaBlock || isBedrockBlocks) {
        blockMap.set(base, entry);
      } else if (isEnvironment) {
        environmentMap.set(base, entry);
      }
    }

    /* Java tiene prioridad si contiene assets/minecraft; si no, Bedrock. */
    let type = null;
    if (javaCount > 0) type = 'Java';
    else if (bedrockCount > 0) type = 'Bedrock';
    else if (environmentMap.size > 0) type = 'Bedrock';
    else {
      throw new Error('No se encontraron texturas Java (assets/minecraft/textures) ni Bedrock (textures/blocks).');
    }

    return { type, blockMap, itemMap, environmentMap, javaCount, bedrockCount };
  }

  function findEntryForTile(tileName, analysis, textures) {
    const category = textures.tileCategory.get(tileName);
    const maps = category === 'item'
      ? [analysis.itemMap, analysis.blockMap]
      : [analysis.blockMap, analysis.itemMap];
    const candidates = candidatesFor(tileName);
    for (const map of maps) {
      for (const name of candidates) {
        if (map.has(name)) return map.get(name);
      }
    }
    return null;
  }

  /* -------------------------------------------------------------------------
   * Adaptación de una imagen al tile interno 16×16
   * -----------------------------------------------------------------------*/
  function buildTileFromImage(img) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) throw new Error('Imagen vacía.');
    let frameCount = 1;
    if (h > w && h % w === 0 && h / w <= 64) {
      frameCount = Math.round(h / w);
    }
    const makeFrame = (index) => {
      const c = makeCanvas(16, 16);
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, index * w, w, w, 0, 0, 16, 16);
      return c;
    };
    const base = makeFrame(0);
    let frames = null;
    if (frameCount > 1) {
      frames = [];
      for (let f = 0; f < frameCount; f++) frames.push(makeFrame(f));
    }
    return { base, frames, frameCount };
  }

  function buildEnvironmentFromImage(img, kind) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (kind === 'moon') {
      /* moon_phases.png contiene 8 fases. Usamos la primera fase (llena). */
      let size = Math.min(w, h);
      if (Math.abs(w / h - 2) < 0.12) size = Math.min(w / 4, h / 2);
      const c = makeCanvas(size, size);
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, size, size, 0, 0, size, size);
      return c;
    }
    if (kind === 'clouds') {
      /* WebGL1 necesita texturas POT para REPEAT. */
      const size = nextPowerOfTwo(Math.max(w, h, 64));
      const c = makeCanvas(size, size);
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, w, h, 0, 0, size, size);
      return c;
    }
    /* Sol: conservamos el tamaño original; el shader usa CLAMP. */
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0);
    return c;
  }

  /* -------------------------------------------------------------------------
   * Persistencia del atlas importado
   * -----------------------------------------------------------------------*/
  function persist(textures) {
    if (!textures.packInfo) return false;
    try {
      const env = {};
      for (const kind of ['sun', 'moon', 'clouds']) {
        if (textures.environment[kind]) {
          env[kind] = textures.environment[kind].toDataURL('image/png');
        }
      }
      const data = {
        version: 1,
        tileHash: U.hashString(textures.tileNames.join('|')),
        tileCount: textures.tileNames.length,
        info: textures.packInfo,
        atlas: textures.atlasCanvas.toDataURL('image/png'),
        environment: env
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      console.warn('No se pudo guardar el paquete de texturas:', e);
      return false;
    }
  }

  function clearSaved() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      /* silencioso */
    }
  }

  async function restoreSaved(textures) {
    let data;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      data = JSON.parse(raw);
      if (!data || !data.atlas) return false;
      if (data.tileCount !== textures.tileNames.length) {
        clearSaved();
        return false;
      }
      if (data.tileHash !== U.hashString(textures.tileNames.join('|'))) {
        clearSaved();
        return false;
      }
      const img = await imageFromDataURL(data.atlas);
      textures.atlasCtx.clearRect(0, 0, textures.atlasCanvas.width, textures.atlasCanvas.height);
      textures.atlasCtx.drawImage(img, 0, 0, textures.atlasCanvas.width, textures.atlasCanvas.height);

      /* Reconstruye los tiles individuales para iconos y partículas. */
      for (let i = 0; i < textures.tileNames.length; i++) {
        const name = textures.tileNames[i];
        const tx = i % VC.ATLAS_COLS;
        const ty = Math.floor(i / VC.ATLAS_COLS);
        const tile = makeCanvas(16, 16);
        const g = tile.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.drawImage(textures.atlasCanvas, tx * 16, ty * 16, 16, 16, 0, 0, 16, 16);
        textures.tileCanvases.set(name, tile);
      }
      textures.animated.clear();
      textures.iconCache.clear();
      textures.colorCache.clear();
      textures.externalPack = true;
      textures.packInfo = data.info || { name: 'Paquete guardado', type: 'desconocido', matched: 0, total: textures.tileNames.length };

      if (data.environment) {
        for (const kind of ['sun', 'moon', 'clouds']) {
          if (!data.environment[kind]) continue;
          try {
            const envImg = await imageFromDataURL(data.environment[kind]);
            const canvas = makeCanvas(envImg.width, envImg.height);
            canvas.getContext('2d').drawImage(envImg, 0, 0);
            textures.environment[kind] = canvas;
          } catch (e) {
            /* conserva la versión generada */
          }
        }
      }
      return true;
    } catch (e) {
      console.warn('Paquete guardado inválido:', e);
      clearSaved();
      return false;
    }
  }

  /* -------------------------------------------------------------------------
   * Importación
   * -----------------------------------------------------------------------*/
  async function importZip(arrayBuffer, fileName, textures, onProgress = () => {}) {
    if (!window.VC || !VC.ZipArchive) throw new Error('El lector ZIP no está disponible.');
    if (!arrayBuffer || arrayBuffer.byteLength < 30) throw new Error('El archivo está vacío.');
    if (arrayBuffer.byteLength > 60 * 1024 * 1024) throw new Error('El paquete supera los 60 MB.');

    const archive = new VC.ZipArchive(arrayBuffer);
    const analysis = analyseArchive(archive);
    const allTiles = textures.tileNames.slice();
    const matches = [];
    for (const name of allTiles) {
      const entry = findEntryForTile(name, analysis, textures);
      if (entry) matches.push({ name, entry });
    }
    if (matches.length === 0) {
      throw new Error('El paquete no contiene texturas compatibles con los bloques/objetos de Cubemundo.');
    }

    const errors = [];
    let applied = 0;
    for (let i = 0; i < matches.length; i++) {
      const match = matches[i];
      try {
        const bytes = await archive.extract(match.entry);
        const img = await imageFromBytes(bytes);
        const tile = buildTileFromImage(img);
        textures.tileCanvases.set(match.name, tile.base);
        textures.drawTileToAtlas(match.name, tile.base, textures.tileIndex.get(match.name));
        if (tile.frames && tile.frames.length > 1) {
          textures.animated.set(match.name, {
            frames: tile.frames,
            frameCount: tile.frames.length,
            frameTime: 0.14,
            current: 0,
            lastUpdate: 0
          });
        } else {
          textures.animated.delete(match.name);
        }
        applied++;
      } catch (e) {
        errors.push(match.name + ': ' + (e.message || e));
      }
      onProgress((i + 1) / matches.length * 0.86);
      if (i % 5 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
    }

    /* Entorno: sol, luna y nubes. */
    let environmentApplied = 0;
    const envMap = analysis.environmentMap;
    if (envMap.size > 0) {
      /* Las nubes se dejan procedurales: muchas texturas de paquete están
       * pensadas para otro tamaño de plano y se ven como ruido al repetirlas.
       * Sol y luna sí se adaptan. */
      const tasks = [
        { kind: 'sun', candidates: ['sun'] },
        { kind: 'moon', candidates: ['moon_phases', 'moon'] }
      ];
      for (const task of tasks) {
        let entry = null;
        for (const c of task.candidates) {
          if (envMap.has(c)) { entry = envMap.get(c); break; }
        }
        if (!entry) continue;
        try {
          const bytes = await archive.extract(entry);
          const img = await imageFromBytes(bytes);
          textures.environment[task.kind] = buildEnvironmentFromImage(img, task.kind);
          environmentApplied++;
        } catch (e) {
          errors.push('entorno/' + task.kind + ': ' + (e.message || e));
        }
      }
    }

    textures.iconCache.clear();
    textures.colorCache.clear();
    textures.externalPack = true;
    const shortName = fileName.replace(/\.(zip|mcpack)$/i, '');
    textures.packInfo = {
      name: shortName,
      type: analysis.type,
      matched: applied,
      total: allTiles.length,
      environment: environmentApplied,
      errors: errors.length,
      importedAt: Date.now()
    };
    const saved = persist(textures);
    onProgress(1);
    return {
      ...textures.packInfo,
      saved,
      errors: errors.slice(0, 5)
    };
  }

  /* -------------------------------------------------------------------------
   * Restaurar las texturas generadas por código
   * -----------------------------------------------------------------------*/
  function restoreGenerated(textures) {
    clearSaved();
    textures.atlasCtx.clearRect(0, 0, textures.atlasCanvas.width, textures.atlasCanvas.height);
    textures.tileCanvases.clear();
    textures.animated.clear();
    for (let i = 0; i < textures.tileNames.length; i++) {
      const name = textures.tileNames[i];
      const canvas = VC.TextureGenerator.generateTile(name);
      textures.tileCanvases.set(name, canvas);
      textures.drawTileToAtlas(name, canvas, i);
    }
    const waterFrames = [];
    const lavaFrames = [];
    for (let f = 0; f < 8; f++) {
      waterFrames.push(VC.TextureGenerator.generateWaterFrame(f));
      lavaFrames.push(VC.TextureGenerator.generateLavaFrame(f));
    }
    /* Los frames generados de agua/lava se mantienen animados. */
    textures.animated.set('water_still', {
      frames: waterFrames,
      frameCount: waterFrames.length,
      frameTime: 0.16,
      current: 0,
      lastUpdate: 0
    });
    textures.animated.set('lava_still', {
      frames: lavaFrames,
      frameCount: lavaFrames.length,
      frameTime: 0.12,
      current: 0,
      lastUpdate: 0
    });
    textures.environment.sun = VC.TextureGenerator.generateSun();
    textures.environment.moon = VC.TextureGenerator.generateMoon();
    textures.environment.clouds = VC.TextureGenerator.generateClouds();
    textures.packInfo = null;
    textures.externalPack = false;
    textures.iconCache.clear();
    textures.colorCache.clear();
    return true;
  }

  VC.TexturePack = {
    STORAGE_KEY,
    ALIASES,
    candidatesFor,
    analyseArchive,
    importZip,
    restoreSaved,
    restoreGenerated,
    clearSaved
  };
})();
