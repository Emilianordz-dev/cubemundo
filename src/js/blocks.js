/* ============================================================================
 * Cubemundo — blocks.js
 * Registro de bloques, objetos, herramientas, alimentos y reglas de minado.
 * Los identificadores de bloque son numéricos y estables dentro de una partida.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;
  const U = VC.utils;

  /* -------------------------------------------------------------------------
   * Estructuras base
   * -----------------------------------------------------------------------*/
  const BLOCKS = [];
  const BLOCK_BY_NAME = new Map();
  const ITEMS = new Map();

  const AIR = 0;
  const DEFAULT_TEX = { all: 'stone' };

  /**
   * Registra un bloque. El id numérico se asigna en orden de declaración.
   */
  function block(name, options = {}) {
    const def = {
      id: BLOCKS.length,
      name,
      display: options.display || name,
      tex: options.tex || DEFAULT_TEX,
      render: options.render || 'cube',
      opaque: options.opaque !== undefined ? options.opaque : true,
      solid: options.solid !== undefined ? options.solid : true,
      collision: options.collision !== undefined ? options.collision : (options.solid !== undefined ? options.solid : true),
      transparent: options.transparent || false,
      cullSelf: options.cullSelf || false,
      cutout: options.cutout || false,
      fluid: options.fluid || false,
      liquid: options.liquid || options.fluid || false,
      plant: options.plant || false,
      needsSupport: options.needsSupport || false,
      gravity: options.gravity || false,
      light: options.light || 0,
      hardness: options.hardness !== undefined ? options.hardness : 1,
      tool: options.tool || null,
      tier: options.tier || 0,
      requiresTool: options.requiresTool || false,
      drops: options.drops !== undefined ? options.drops : name,
      dropCount: options.dropCount || 1,
      sound: options.sound || 'stone',
      item: options.item !== false,
      hidden: options.hidden || false,
      facing: options.facing || false,
      interact: options.interact || null,
      damage: options.damage || 0,
      height: options.height || 1,
      width: options.width || 1,
      tint: options.tint || [1, 1, 1],
      description: options.description || '',
      fuel: options.fuel || 0,
      replaceable: options.replaceable || false,
      renderPass: options.renderPass || (options.fluid ? 'water' : 'opaque')
    };
    /* Las plantas y fluidos nunca son sólidos por accidente. */
    if (def.plant) {
      def.solid = false;
      def.collision = false;
      def.opaque = false;
      def.transparent = true;
      def.render = def.render === 'cube' ? 'cross' : def.render;
    }
    if (def.fluid) {
      def.solid = false;
      def.collision = false;
      def.opaque = name === 'lava';
      def.transparent = name !== 'lava';
      def.render = 'fluid';
    }
    BLOCKS.push(def);
    BLOCK_BY_NAME.set(name, def);
    return def;
  }

  /* -------------------------------------------------------------------------
   * Bloque especial: aire
   * -----------------------------------------------------------------------*/
  block('air', {
    display: 'Aire',
    tex: { all: 'stone' },
    render: 'none',
    opaque: false,
    solid: false,
    collision: false,
    transparent: true,
    item: false,
    replaceable: true,
    drops: null,
    hardness: 0
  });

  /* -------------------------------------------------------------------------
   * Bloques naturales
   * -----------------------------------------------------------------------*/
  block('stone', {
    display: 'Piedra',
    tex: { all: 'stone' },
    hardness: 1.5,
    tool: 'pickaxe',
    tier: 1,
    requiresTool: true,
    drops: 'cobblestone',
    sound: 'stone',
    description: 'La base del mundo. Con un pico se convierte en roca.'
  });

  block('grass_block', {
    display: 'Bloque de hierba',
    tex: { top: 'grass_block_top', bottom: 'dirt', side: 'grass_block_side' },
    hardness: 0.65,
    tool: 'shovel',
    drops: 'dirt',
    sound: 'grass',
    description: 'Tierra cubierta de hierba. Al romperla suelta tierra.'
  });

  block('dirt', {
    display: 'Tierra',
    tex: { all: 'dirt' },
    hardness: 0.55,
    tool: 'shovel',
    sound: 'dirt',
    description: 'Se puede excavar a mano. Crece hierba encima.'
  });

  block('sand', {
    display: 'Arena',
    tex: { all: 'sand' },
    hardness: 0.55,
    tool: 'shovel',
    gravity: true,
    sound: 'sand',
    description: 'Cae si no tiene apoyo. Ideal para fundir en cristal.'
  });

  block('sandstone', {
    display: 'Arenisca',
    tex: { top: 'sandstone_top', bottom: 'sandstone_bottom', side: 'sandstone' },
    hardness: 1.2,
    tool: 'pickaxe',
    tier: 1,
    requiresTool: true,
    sound: 'stone',
    description: 'Arena compactada. Buen material de construcción.'
  });

  block('gravel', {
    display: 'Grava',
    tex: { all: 'gravel' },
    hardness: 0.65,
    tool: 'shovel',
    gravity: true,
    sound: 'dirt',
    description: 'Piedras sueltas. También cae como la arena.'
  });

  block('cobblestone', {
    display: 'Roca',
    tex: { all: 'cobblestone' },
    hardness: 2.0,
    tool: 'pickaxe',
    tier: 1,
    requiresTool: true,
    sound: 'stone',
    description: 'Piedra rota. Sirve para el horno y herramientas básicas.'
  });

  block('mossy_cobblestone', {
    display: 'Roca musgosa',
    tex: { all: 'mossy_cobblestone' },
    hardness: 2.0,
    tool: 'pickaxe',
    tier: 1,
    requiresTool: true,
    sound: 'stone',
    description: 'Roca con musgo. Aparece en zonas húmedas y cuevas.'
  });

  block('bedrock', {
    display: 'Roca madre',
    tex: { all: 'bedrock' },
    hardness: -1,
    item: false,
    sound: 'stone',
    description: 'El límite del mundo. No se puede romper.'
  });

  block('clay', {
    display: 'Bloque de arcilla',
    tex: { all: 'clay' },
    hardness: 0.6,
    tool: 'shovel',
    sound: 'dirt',
    drops: null,
    description: 'Al romperla da bolitas de arcilla. Se encuentra cerca del agua.'
  });

  block('snow_block', {
    display: 'Bloque de nieve',
    tex: { all: 'snow' },
    hardness: 0.5,
    tool: 'shovel',
    sound: 'snow',
    description: 'Nieve compacta de los biomas fríos.'
  });

  block('ice', {
    display: 'Hielo',
    tex: { all: 'ice' },
    hardness: 0.6,
    tool: 'pickaxe',
    sound: 'glass',
    drops: 'ice',
    description: 'Agua congelada. Resbaladiza bajo los pies.'
  });

  block('obsidian', {
    display: 'Obsidiana',
    tex: { all: 'obsidian' },
    hardness: 35,
    tool: 'pickaxe',
    tier: 4,
    requiresTool: true,
    sound: 'stone',
    description: 'Extremadamente dura. Necesita un pico de diamante.'
  });

  block('glowstone', {
    display: 'Piedra luminosa',
    tex: { all: 'glowstone' },
    hardness: 0.4,
    light: 15,
    sound: 'glass',
    description: 'Ilumina como el sol. Se genera en cuevas profundas.'
  });

  block('sea_lantern', {
    display: 'Linterna marina',
    tex: { all: 'sea_lantern' },
    hardness: 0.4,
    light: 15,
    sound: 'glass',
    description: 'Una luz fría y brillante. Decorativa y funcional.'
  });

  /* -------------------------------------------------------------------------
   * Maderas
   * -----------------------------------------------------------------------*/
  function registerWood(name, displayName, logTex, topTex, plankTex, leafTex) {
    block(name + '_log', {
      display: 'Tronco de ' + displayName,
      tex: { top: topTex, bottom: topTex, side: logTex },
      hardness: 2.0,
      tool: 'axe',
      sound: 'wood',
      fuel: 15,
      description: 'Madera en bruto. Se convierte en tablones y palos.'
    });
    block(name + '_planks', {
      display: 'Tablones de ' + displayName,
      tex: { all: plankTex },
      hardness: 2.0,
      tool: 'axe',
      sound: 'wood',
      fuel: 15,
      description: 'Material básico de construcción y crafteo.'
    });
    block(name + '_leaves', {
      display: 'Hojas de ' + displayName,
      tex: { all: leafTex },
      hardness: 0.25,
      opaque: false,
      transparent: true,
      cutout: true,
      cullSelf: true,
      sound: 'plant',
      drops: null,
      description: 'Follaje. A veces esconde una manzana.'
    });
    block(name + '_sapling', {
      display: 'Brote de ' + displayName,
      tex: { all: name + '_sapling' },
      render: 'cross',
      plant: true,
      needsSupport: true,
      hardness: 0,
      sound: 'plant',
      description: 'Decorativo. Necesita tierra o hierba debajo.'
    });
  }

  registerWood('oak', 'roble', 'oak_log', 'oak_log_top', 'oak_planks', 'oak_leaves');
  registerWood('birch', 'abedul', 'birch_log', 'birch_log_top', 'birch_planks', 'birch_leaves');
  registerWood('spruce', 'abeto', 'spruce_log', 'spruce_log_top', 'spruce_planks', 'spruce_leaves');

  /* -------------------------------------------------------------------------
   * Minerales y bloques de almacenamiento
   * -----------------------------------------------------------------------*/
  block('coal_ore', {
    display: 'Mena de carbón',
    tex: { all: 'coal_ore' },
    hardness: 3.0,
    tool: 'pickaxe',
    tier: 1,
    requiresTool: true,
    sound: 'stone',
    drops: 'coal',
    description: 'Combustible y antorchas. Abunda en las capas medias.'
  });

  block('iron_ore', {
    display: 'Mena de hierro',
    tex: { all: 'iron_ore' },
    hardness: 3.0,
    tool: 'pickaxe',
    tier: 2,
    requiresTool: true,
    sound: 'stone',
    drops: 'iron_ore',
    description: 'Se funde en el horno para obtener lingotes de hierro.'
  });

  block('gold_ore', {
    display: 'Mena de oro',
    tex: { all: 'gold_ore' },
    hardness: 3.0,
    tool: 'pickaxe',
    tier: 3,
    requiresTool: true,
    sound: 'stone',
    drops: 'gold_ore',
    description: 'Se funde en lingotes de oro. Herramientas rápidas y frágiles.'
  });

  block('diamond_ore', {
    display: 'Mena de diamante',
    tex: { all: 'diamond_ore' },
    hardness: 3.0,
    tool: 'pickaxe',
    tier: 3,
    requiresTool: true,
    sound: 'stone',
    drops: 'diamond',
    description: 'El tesoro más profundo. Con él se hace el mejor equipo.'
  });

  block('redstone_ore', {
    display: 'Mena de redstone',
    tex: { all: 'redstone_ore' },
    hardness: 3.0,
    tool: 'pickaxe',
    tier: 2,
    requiresTool: true,
    sound: 'stone',
    drops: null,
    description: 'Polvo rojo que brilla en la oscuridad. Coleccionable.'
  });

  block('coal_block', {
    display: 'Bloque de carbón',
    tex: { all: 'coal_block' },
    hardness: 5.0,
    tool: 'pickaxe',
    tier: 1,
    requiresTool: true,
    sound: 'stone',
    fuel: 800,
    description: 'Nueve carbones compactados. Combustible de larga duración.'
  });

  block('iron_block', {
    display: 'Bloque de hierro',
    tex: { all: 'iron_block' },
    hardness: 5.0,
    tool: 'pickaxe',
    tier: 2,
    requiresTool: true,
    sound: 'stone',
    description: 'Nueve lingotes de hierro. Sólido y decorativo.'
  });

  block('gold_block', {
    display: 'Bloque de oro',
    tex: { all: 'gold_block' },
    hardness: 3.0,
    tool: 'pickaxe',
    tier: 3,
    requiresTool: true,
    sound: 'stone',
    description: 'Nueve lingotes de oro. Brilla incluso de noche.'
  });

  block('diamond_block', {
    display: 'Bloque de diamante',
    tex: { all: 'diamond_block' },
    hardness: 5.0,
    tool: 'pickaxe',
    tier: 3,
    requiresTool: true,
    sound: 'stone',
    description: 'Nueve diamantes. El trofeo definitivo.'
  });

  /* -------------------------------------------------------------------------
   * Fluidos
   * -----------------------------------------------------------------------*/
  block('water', {
    display: 'Agua',
    tex: { all: 'water_still' },
    fluid: true,
    liquid: true,
    hardness: -1,
    item: false,
    renderPass: 'water',
    sound: 'water',
    description: 'Puedes nadar en ella, pero no respirar eternamente.'
  });

  block('lava', {
    display: 'Lava',
    tex: { all: 'lava_still' },
    fluid: true,
    liquid: true,
    light: 15,
    hardness: -1,
    item: false,
    damage: 4,
    sound: 'lava',
    renderPass: 'opaque',
    description: 'Quema al tocarla. Ilumina las cuevas profundas.'
  });

  /* -------------------------------------------------------------------------
   * Vegetación
   * -----------------------------------------------------------------------*/
  block('grass', {
    display: 'Hierba alta',
    tex: { all: 'grass' },
    render: 'cross',
    plant: true,
    needsSupport: true,
    hardness: 0,
    sound: 'plant',
    drops: null,
    description: 'Hierba decorativa. Algunas zonas parecen praderas.'
  });

  block('fern', {
    display: 'Helecho',
    tex: { all: 'fern' },
    render: 'cross',
    plant: true,
    needsSupport: true,
    hardness: 0,
    sound: 'plant',
    drops: null,
    description: 'Una planta fresca de bosques y taigas.'
  });

  block('dandelion', {
    display: 'Diente de león',
    tex: { all: 'dandelion' },
    render: 'cross',
    plant: true,
    needsSupport: true,
    hardness: 0,
    sound: 'plant',
    description: 'Flor amarilla. Decora el exterior de tu casa.'
  });

  block('poppy', {
    display: 'Amapola',
    tex: { all: 'poppy' },
    render: 'cross',
    plant: true,
    needsSupport: true,
    hardness: 0,
    sound: 'plant',
    description: 'Una flor roja muy común en las llanuras.'
  });

  block('cornflower', {
    display: 'Aciano',
    tex: { all: 'cornflower' },
    render: 'cross',
    plant: true,
    needsSupport: true,
    hardness: 0,
    sound: 'plant',
    description: 'Flor azul de los campos. Perfecta para decorar.'
  });

  block('dead_bush', {
    display: 'Arbusto muerto',
    tex: { all: 'dead_bush' },
    render: 'cross',
    plant: true,
    needsSupport: true,
    hardness: 0,
    sound: 'plant',
    dropCount: 1,
    description: 'Ramas secas del desierto. No necesita agua.'
  });

  block('cactus', {
    display: 'Cactus',
    tex: { top: 'cactus_top', bottom: 'cactus_bottom', side: 'cactus_side' },
    hardness: 0.5,
    sound: 'plant',
    description: 'Planta del desierto. Útil para conseguir tinte verde.'
  });

  block('pumpkin', {
    display: 'Calabaza',
    tex: { top: 'pumpkin_top', bottom: 'pumpkin_top', side: 'pumpkin_side' },
    hardness: 1.0,
    tool: 'axe',
    sound: 'plant',
    drops: 'pumpkin',
    facing: true,
    description: 'Una calabaza gigante. Se puede tallar con un clic derecho.'
  });

  block('carved_pumpkin', {
    display: 'Calabaza tallada',
    tex: {
      top: 'pumpkin_top',
      bottom: 'pumpkin_top',
      side: 'pumpkin_side',
      front: 'carved_pumpkin'
    },
    hardness: 1.0,
    tool: 'axe',
    sound: 'plant',
    drops: 'pumpkin',
    facing: true,
    description: 'Una calabaza con cara. Colócala mirando hacia ti.'
  });

  block('jack_o_lantern', {
    display: 'Calabaza luminosa',
    tex: {
      top: 'pumpkin_top',
      bottom: 'pumpkin_top',
      side: 'pumpkin_side',
      front: 'jack_o_lantern'
    },
    hardness: 1.0,
    tool: 'axe',
    sound: 'plant',
    light: 14,
    drops: 'carved_pumpkin',
    facing: true,
    description: 'Ilumina como una antorcha y asusta un poco.'
  });

  /* -------------------------------------------------------------------------
   * Bloques fabricados / decorativos
   * -----------------------------------------------------------------------*/
  block('glass', {
    display: 'Cristal',
    tex: { all: 'glass' },
    hardness: 0.35,
    sound: 'glass',
    opaque: false,
    transparent: true,
    cutout: true,
    cullSelf: true,
    drops: 'glass',
    description: 'Transparente y frágil. Deja pasar la luz del sol.'
  });

  block('crafting_table', {
    display: 'Mesa de trabajo',
    tex: {
      top: 'crafting_table_top',
      bottom: 'oak_planks',
      side: 'crafting_table_side',
      front: 'crafting_table_front'
    },
    hardness: 2.5,
    tool: 'axe',
    sound: 'wood',
    facing: true,
    interact: 'crafting',
    description: 'Abre el crafteo 3×3. Imprescindible para herramientas.'
  });

  block('furnace', {
    display: 'Horno',
    tex: {
      top: 'furnace_top',
      bottom: 'furnace_top',
      side: 'furnace_side',
      front: 'furnace_front'
    },
    hardness: 3.5,
    tool: 'pickaxe',
    tier: 1,
    requiresTool: true,
    sound: 'stone',
    facing: true,
    interact: 'furnace',
    drops: 'furnace',
    description: 'Funde minerales y cocina comida usando combustible.'
  });

  block('furnace_lit', {
    display: 'Horno encendido',
    tex: {
      top: 'furnace_top',
      bottom: 'furnace_top',
      side: 'furnace_side',
      front: 'furnace_front_on'
    },
    hardness: 3.5,
    tool: 'pickaxe',
    tier: 1,
    requiresTool: true,
    sound: 'stone',
    facing: true,
    interact: 'furnace',
    light: 12,
    item: false,
    hidden: true,
    drops: 'furnace',
    description: 'Horno en funcionamiento. Ilumina la estancia.'
  });

  block('torch', {
    display: 'Antorcha',
    tex: { all: 'torch' },
    render: 'torch',
    plant: true,
    needsSupport: true,
    hardness: 0,
    light: 14,
    sound: 'wood',
    description: 'Luz portátil. Colócala sobre un bloque sólido.'
  });

  block('bricks', {
    display: 'Ladrillos',
    tex: { all: 'bricks' },
    hardness: 2.0,
    tool: 'pickaxe',
    tier: 1,
    requiresTool: true,
    sound: 'stone',
    description: 'Ladrillos de arcilla cocida. Muy elegantes.'
  });

  block('stone_bricks', {
    display: 'Ladrillos de piedra',
    tex: { all: 'stone_bricks' },
    hardness: 2.0,
    tool: 'pickaxe',
    tier: 1,
    requiresTool: true,
    sound: 'stone',
    description: 'Piedra trabajada. Perfecta para castillos.'
  });

  block('bookshelf', {
    display: 'Estantería',
    tex: { all: 'bookshelf' },
    hardness: 2.0,
    tool: 'axe',
    sound: 'wood',
    description: 'Estantes con libros de colores. Decoración de biblioteca.'
  });

  block('tnt', {
    display: 'TNT',
    tex: { top: 'tnt_top', bottom: 'tnt_bottom', side: 'tnt_side' },
    hardness: 0.6,
    sound: 'grass',
    description: 'Un bloque explosivo. En esta versión es solo decorativo… por ahora.'
  });

  function wool(name, display, tile) {
    block(name, {
      display,
      tex: { all: tile },
      hardness: 0.8,
      sound: 'wool',
      description: 'Lana suave. Aísla y decora. Se obtiene de las ovejas.'
    });
  }

  wool('white_wool', 'Lana blanca', 'white_wool');
  wool('red_wool', 'Lana roja', 'red_wool');
  wool('blue_wool', 'Lana azul', 'blue_wool');
  wool('yellow_wool', 'Lana amarilla', 'yellow_wool');
  wool('green_wool', 'Lana verde', 'green_wool');
  wool('black_wool', 'Lana negra', 'black_wool');

  /* -------------------------------------------------------------------------
   * Nether
   * Los bloques nuevos se registran al final para no cambiar los IDs
   * numéricos de los mundos ya guardados.
   * -----------------------------------------------------------------------*/
  block('netherrack', {
    display: 'Netherrack',
    tex: { all: 'netherrack' },
    hardness: 0.4,
    tool: 'pickaxe',
    tier: 1,
    requiresTool: true,
    sound: 'stone',
    description: 'Roca porosa del Nether. Se rompe rápido con un pico.'
  });

  block('soul_sand', {
    display: 'Arena de almas',
    tex: { all: 'soul_sand' },
    hardness: 0.5,
    tool: 'shovel',
    sound: 'sand',
    description: 'Arena oscura del Nether. Camina con cuidado.'
  });

  block('quartz_ore', {
    display: 'Mena de cuarzo',
    tex: { all: 'quartz_ore' },
    hardness: 3.0,
    tool: 'pickaxe',
    tier: 1,
    requiresTool: true,
    sound: 'stone',
    drops: 'quartz',
    description: 'Netherrack con vetas de cuarzo blanco.'
  });

  block('magma_block', {
    display: 'Bloque de magma',
    tex: { all: 'magma' },
    hardness: 0.5,
    tool: 'pickaxe',
    tier: 1,
    requiresTool: true,
    light: 3,
    sound: 'stone',
    description: 'Piedra ardiente. Brilla tenuemente en la oscuridad.'
  });

  block('nether_bricks', {
    display: 'Ladrillos del Nether',
    tex: { all: 'nether_bricks' },
    hardness: 2.0,
    tool: 'pickaxe',
    tier: 1,
    requiresTool: true,
    sound: 'stone',
    description: 'Ladrillos oscuros típicos de las fortalezas del Nether.'
  });

  block('nether_portal', {
    display: 'Portal del Nether',
    tex: { all: 'nether_portal' },
    render: 'portal',
    hardness: -1,
    light: 14,
    opaque: false,
    solid: false,
    collision: false,
    transparent: true,
    item: false,
    hidden: true,
    drops: null,
    description: 'El velo púrpura que conecta ambos mundos.'
  });

  /* -------------------------------------------------------------------------
   * Materiales y objetos funcionales
   * -----------------------------------------------------------------------*/
  block('copper_ore', {
    display: 'Mena de cobre',
    tex: { all: 'copper_ore' },
    hardness: 3.0,
    tool: 'pickaxe',
    tier: 1,
    requiresTool: true,
    sound: 'stone',
    drops: null,
    description: 'Mena de cobre. Suelta varias pepitas de cobre bruto.'
  });

  block('sugar_cane', {
    display: 'Caña de azúcar',
    tex: { all: 'sugar_cane' },
    render: 'cross',
    plant: true,
    needsSupport: true,
    hardness: 0,
    sound: 'plant',
    description: 'Crece junto al agua. Se convierte en azúcar.'
  });

  block('red_mushroom', {
    display: 'Champiñón rojo',
    tex: { all: 'red_mushroom' },
    render: 'cross',
    plant: true,
    needsSupport: true,
    hardness: 0,
    sound: 'plant',
    description: 'Un champiñón rojo. Ingrediente del estofado.'
  });

  block('brown_mushroom', {
    display: 'Champiñón marrón',
    tex: { all: 'brown_mushroom' },
    render: 'cross',
    plant: true,
    needsSupport: true,
    hardness: 0,
    sound: 'plant',
    description: 'Un champiñón marrón. Ingrediente del estofado.'
  });

  block('lantern', {
    display: 'Farol',
    tex: { all: 'lantern' },
    render: 'lantern',
    hardness: 0.6,
    light: 15,
    solid: false,
    collision: false,
    transparent: true,
    sound: 'glass',
    description: 'Farol de hierro. Ilumina como una antorcha.'
  });

  block('soul_torch', {
    display: 'Antorcha de almas',
    tex: { all: 'soul_torch' },
    render: 'torch',
    plant: true,
    needsSupport: true,
    hardness: 0,
    light: 10,
    sound: 'wood',
    description: 'Antorcha azul hecha con arena de almas. Ilumina menos.'
  });

  block('copper_torch', {
    display: 'Antorcha de cobre',
    tex: { all: 'copper_torch' },
    render: 'torch',
    plant: true,
    needsSupport: true,
    hardness: 0,
    light: 14,
    sound: 'wood',
    description: 'Antorcha verde de cobre. Funciona como una antorcha normal.'
  });

  block('copper_lantern', {
    display: 'Farol de cobre',
    tex: { all: 'copper_lantern' },
    render: 'lantern',
    hardness: 0.6,
    light: 15,
    solid: false,
    collision: false,
    transparent: true,
    sound: 'glass',
    description: 'Farol de cobre. Ilumina como un farol de hierro.'
  });

  /* -------------------------------------------------------------------------
   * Objetos (no colocables)
   * -----------------------------------------------------------------------*/
  function item(name, options = {}) {
    const def = {
      id: name,
      name,
      display: options.display || name,
      icon: options.icon || name,
      stack: options.stack || 64,
      tool: options.tool || null,
      food: options.food || null,
      fuel: options.fuel || 0,
      material: options.material !== false,
      description: options.description || '',
      isBlock: false,
      tierName: options.tierName || null
    };
    ITEMS.set(name, def);
    return def;
  }

  item('stick', {
    display: 'Palo',
    material: true,
    fuel: 5,
    description: 'La base de casi todas las herramientas.'
  });

  item('coal', {
    display: 'Carbón',
    fuel: 80,
    description: 'Combustible para hornos y antorchas. Se obtiene de la mena.'
  });

  item('charcoal', {
    display: 'Carbón vegetal',
    fuel: 80,
    description: 'Combustible alternativo. Se obtiene cociendo madera en el horno.'
  });

  item('iron_ingot', {
    display: 'Lingote de hierro',
    description: 'Metal resistente para herramientas y bloques.'
  });

  item('gold_ingot', {
    display: 'Lingote de oro',
    description: 'Blando, pero muy rápido. Ideal para herramientas de lujo.'
  });

  item('diamond', {
    display: 'Diamante',
    description: 'El material más duro del mundo. Brilla con luz propia.'
  });

  item('redstone', {
    display: 'Polvo de redstone',
    description: 'Un polvo rojo luminoso. En el futuro servirá para circuitos.'
  });

  item('clay_ball', {
    display: 'Bola de arcilla',
    description: 'Se cuece en el horno para fabricar ladrillos.'
  });

  item('brick', {
    display: 'Ladrillo',
    description: 'Arcilla cocida. Cuatro ladrillos forman un bloque.'
  });

  item('nether_brick', {
    display: 'Ladrillo del Nether',
    description: 'Ladrillo oscuro cocido a partir de netherrack. Cuatro forman un bloque.'
  });

  item('quartz', {
    display: 'Cuarzo',
    description: 'Un cristal blanco que se extrae de la mena de cuarzo del Nether.'
  });

  item('flint', {
    display: 'Pedernal',
    description: 'Una piedra dura y afilada. A veces cae de la grava.'
  });

  item('flint_and_steel', {
    display: 'Mechero',
    stack: 1,
    material: false,
    tool: {
      type: 'igniter',
      tier: 0,
      speed: 0.5,
      durability: 64,
      damage: 1
    },
    tierName: 'acero',
    description: 'Enciende el marco de obsidiana de un portal al Nether.'
  });

  /* Materiales reales */
  item('raw_copper', {
    display: 'Cobre bruto',
    description: 'Se obtiene de la mena de cobre. Se funde en un horno.'
  });
  item('copper_ingot', {
    display: 'Lingote de cobre',
    description: 'Cobre refinado. Sirve para herramientas y objetos.'
  });
  item('copper_nugget', {
    display: 'Pepita de cobre',
    description: 'Nueve pepitas forman un lingote de cobre.'
  });
  item('iron_nugget', {
    display: 'Pepita de hierro',
    description: 'Nueve pepitas forman un lingote de hierro.'
  });
  item('gold_nugget', {
    display: 'Pepita de oro',
    description: 'Nueve pepitas forman un lingote de oro.'
  });
  item('sugar', {
    display: 'Azúcar',
    description: 'Se obtiene de la caña de azúcar. Endulza recetas.'
  });

  /* Herramientas de cobre (1.21.9): mismas capacidades que la piedra,
   * con más durabilidad y velocidad. */
  const copperToolDefs = [
    { key: 'copper_pickaxe', display: 'Pico de cobre', type: 'pickaxe', damage: 2 },
    { key: 'copper_axe', display: 'Hacha de cobre', type: 'axe', damage: 3 },
    { key: 'copper_shovel', display: 'Pala de cobre', type: 'shovel', damage: 2 },
    { key: 'copper_sword', display: 'Espada de cobre', type: 'sword', damage: 4 }
  ];
  for (const tool of copperToolDefs) {
    item(tool.key, {
      display: tool.display,
      stack: 1,
      material: false,
      tierName: 'cobre',
      tool: {
        type: tool.type,
        tier: 2,
        speed: 5.0,
        durability: 190,
        damage: tool.damage
      },
      description: 'Herramienta de cobre. Como la piedra, pero más rápida y duradera.'
    });
  }

  item('shears', {
    display: 'Tijeras',
    stack: 1,
    material: false,
    tool: { type: 'shears', tier: 1, speed: 1, durability: 238, damage: 1 },
    tierName: 'hierro',
    description: 'Esquilan ovejas sin matarlas y cortan hojas.'
  });
  item('bucket', {
    display: 'Cubo',
    stack: 1,
    material: false,
    description: 'Recoge agua, lava o leche.'
  });
  item('water_bucket', {
    display: 'Cubo de agua',
    stack: 1,
    material: false,
    description: 'Coloca una fuente de agua.'
  });
  item('lava_bucket', {
    display: 'Cubo de lava',
    stack: 1,
    material: false,
    description: 'Coloca una fuente de lava.'
  });
  item('milk_bucket', {
    display: 'Cubo de leche',
    stack: 1,
    material: false,
    description: 'Leche de vaca. Se puede beber.'
  });
  item('compass', {
    display: 'Brújula',
    stack: 1,
    material: false,
    description: 'Señala la dirección del punto de aparición.'
  });
  item('clock', {
    display: 'Reloj',
    stack: 1,
    material: false,
    description: 'Muestra la hora del mundo.'
  });

  /* Comida y recetas reales */
  item('potato', {
    display: 'Patata',
    food: { heal: 1, nutrition: 1 },
    description: 'Se cuece en el horno. Cae raramente de los zombis.'
  });
  item('baked_potato', {
    display: 'Patata asada',
    food: { heal: 3, nutrition: 3 },
    description: 'Patata cocinada. Cura 1.5 corazones.'
  });
  item('carrot', {
    display: 'Zanahoria',
    food: { heal: 2, nutrition: 2 },
    description: 'Cura 1 corazón. Cae raramente de los zombis.'
  });
  item('golden_carrot', {
    display: 'Zanahoria dorada',
    food: { heal: 8, nutrition: 8 },
    description: 'Ocho pepitas de oro y una zanahoria. Cura 4 corazones.'
  });
  item('pumpkin_pie', {
    display: 'Tarta de calabaza',
    food: { heal: 8, nutrition: 8 },
    description: 'Calabaza, azúcar y huevo. Cura 4 corazones.'
  });
  item('bowl', {
    display: 'Cuenco',
    description: 'Tres tablones. Contiene estofados.'
  });
  item('mushroom_stew', {
    display: 'Estofado de champiñones',
    food: { heal: 6, nutrition: 6 },
    description: 'Dos champiñones y un cuenco. Cura 3 corazones.'
  });
  item('rabbit_stew', {
    display: 'Estofado de conejo',
    food: { heal: 10, nutrition: 10 },
    description: 'Conejo asado, patata, zanahoria y champiñón. Cura 5 corazones.'
  });
  item('golden_apple', {
    display: 'Manzana dorada',
    food: { heal: 10, nutrition: 10 },
    description: 'Ocho lingotes de oro y una manzana. Cura 5 corazones.'
  });
  item('egg', {
    display: 'Huevo',
    description: 'Puesto por las gallinas. Ingrediente de la tarta.'
  });

  item('apple', {
    display: 'Manzana',
    food: { heal: 4, nutrition: 3 },
    description: 'Cura 2 corazones. Cae de las hojas de roble.'
  });

  /* -------------------------------------------------------------------------
   * Herramientas
   * -----------------------------------------------------------------------*/
  const TOOL_MATERIALS = [
    { key: 'wooden', display: 'madera', tier: 1, speed: 2.0, durability: 59, damage: 1, color: '#a06a3c' },
    { key: 'stone', display: 'piedra', tier: 2, speed: 4.0, durability: 131, damage: 2, color: '#8d8d8d' },
    { key: 'iron', display: 'hierro', tier: 3, speed: 6.0, durability: 250, damage: 3, color: '#d8d8d8' },
    { key: 'golden', display: 'oro', tier: 3, speed: 12.0, durability: 32, damage: 2, color: '#f4d03f' },
    { key: 'diamond', display: 'diamante', tier: 4, speed: 8.0, durability: 1561, damage: 4, color: '#4fe0d0' }
  ];

  const TOOL_TYPES = [
    { key: 'pickaxe', type: 'pickaxe', display: 'Pico', speedFactor: 1.0, damageFactor: 1.0, desc: 'Mina piedra y minerales.' },
    { key: 'axe', type: 'axe', display: 'Hacha', speedFactor: 1.0, damageFactor: 1.35, desc: 'Tala madera y golpea fuerte.' },
    { key: 'shovel', type: 'shovel', display: 'Pala', speedFactor: 1.0, damageFactor: 0.8, desc: 'Excava tierra, arena y nieve.' },
    { key: 'sword', type: 'sword', display: 'Espada', speedFactor: 0.65, damageFactor: 1.9, desc: 'Arma rápida para defenderse.' }
  ];

  for (const mat of TOOL_MATERIALS) {
    for (const type of TOOL_TYPES) {
      const name = mat.key + '_' + type.key;
      item(name, {
        display: type.display + ' de ' + mat.display,
        stack: 1,
        material: false,
        tierName: mat.display,
        tool: {
          type: type.type,
          tier: mat.tier,
          speed: mat.speed * type.speedFactor,
          durability: type.key === 'sword' ? Math.round(mat.durability * 1.0) : mat.durability,
          damage: Math.max(1, Math.round(mat.damage * type.damageFactor))
        },
        description: type.desc + ' Resistencia: ' + mat.durability + '.'
      });
    }
  }

  /* Comida de origen animal ------------------------------------------------*/
  item('porkchop', {
    display: 'Chuleta de cerdo cruda',
    food: { heal: 2, nutrition: 2 },
    description: 'Cocinada en el horno cura mucho más.'
  });
  item('cooked_porkchop', {
    display: 'Chuleta de cerdo asada',
    food: { heal: 6, nutrition: 6 },
    description: 'Carne jugosa. Cura 3 corazones.'
  });
  item('beef', {
    display: 'Filete crudo',
    food: { heal: 2, nutrition: 2 },
    description: 'Carne de vaca cruda. Mejor cocinarla.'
  });
  item('cooked_beef', {
    display: 'Filete asado',
    food: { heal: 7, nutrition: 7 },
    description: 'Una comida abundante. Cura 3.5 corazones.'
  });
  item('mutton', {
    display: 'Cordero crudo',
    food: { heal: 2, nutrition: 2 },
    description: 'Carne de oveja. Cocínala para aprovecharla.'
  });
  item('cooked_mutton', {
    display: 'Cordero asado',
    food: { heal: 5, nutrition: 5 },
    description: 'Tierno y nutritivo. Cura 2.5 corazones.'
  });
  item('chicken', {
    display: 'Pollo crudo',
    food: { heal: 2, nutrition: 2 },
    description: 'Carne de pollo cruda. Cocínala para curar más.'
  });
  item('cooked_chicken', {
    display: 'Pollo asado',
    food: { heal: 6, nutrition: 6 },
    description: 'Pollo cocinado. Cura 3 corazones.'
  });
  item('rabbit', {
    display: 'Carne de conejo cruda',
    food: { heal: 3, nutrition: 2 },
    description: 'Carne magra de conejo. Mejor asada.'
  });
  item('cooked_rabbit', {
    display: 'Carne de conejo asada',
    food: { heal: 5, nutrition: 5 },
    description: 'Tierna y sabrosa. Cura 2.5 corazones.'
  });
  item('feather', {
    display: 'Pluma',
    description: 'Ligera y suave. Cae de los pollos.'
  });
  item('bone', {
    display: 'Hueso',
    description: 'Un hueso resistente. Lo sueltan los esqueletos.'
  });
  item('gunpowder', {
    display: 'Pólvora',
    description: 'Un polvo gris inestable. Cae de los creepers.'
  });
  item('string', {
    display: 'Hilo',
    description: 'Hilo resistente de araña. Sirve para fabricar lana.'
  });

  /* -------------------------------------------------------------------------
   * Envoltorios de objetos de bloque
   * -----------------------------------------------------------------------*/
  function buildBlockItem(blockDef) {
    if (!blockDef.item) return null;
    return {
      id: blockDef.name,
      name: blockDef.name,
      display: blockDef.display,
      icon: getBlockIconTile(blockDef),
      stack: 64,
      tool: null,
      food: null,
      fuel: blockDef.fuel || 0,
      material: true,
      description: blockDef.description,
      isBlock: true,
      blockId: blockDef.id,
      blockDef
    };
  }

  function getBlockIconTile(blockDef) {
    const tex = blockDef.tex;
    if (typeof tex === 'string') return tex;
    if (tex.side) return tex.side;
    if (tex.all) return tex.all;
    if (tex.top) return tex.top;
    if (tex.front) return tex.front;
    return 'stone';
  }

  const BLOCK_ITEMS = new Map();
  for (const b of BLOCKS) {
    if (b.name === 'air') continue;
    const wrapped = buildBlockItem(b);
    if (wrapped) {
      BLOCK_ITEMS.set(b.name, wrapped);
      if (!ITEMS.has(b.name)) ITEMS.set(b.name, wrapped);
    }
  }

  /* -------------------------------------------------------------------------
   * Utilidades de consulta
   * -----------------------------------------------------------------------*/
  function getBlockDef(idOrName) {
    if (typeof idOrName === 'number') return BLOCKS[idOrName] || null;
    return BLOCK_BY_NAME.get(idOrName) || null;
  }

  function getBlockId(name) {
    const b = BLOCK_BY_NAME.get(name);
    return b ? b.id : -1;
  }

  function getItemDef(idOrName) {
    if (!idOrName) return null;
    if (typeof idOrName === 'object') return idOrName;
    const block = BLOCK_BY_NAME.get(idOrName);
    if (block) return BLOCK_ITEMS.get(block.name) || null;
    return ITEMS.get(idOrName) || null;
  }

  function getItemDisplay(id) {
    const def = getItemDef(id);
    return def ? def.display : String(id);
  }

  function isBlockItem(id) {
    const def = getItemDef(id);
    return !!(def && def.isBlock && def.blockDef && def.blockDef.name !== 'air');
  }

  function isTool(id) {
    const def = getItemDef(id);
    return !!(def && def.tool);
  }

  function isFood(id) {
    const def = getItemDef(id);
    return !!(def && def.food);
  }

  function isFuel(id) {
    const def = getItemDef(id);
    return !!(def && def.fuel > 0);
  }

  function getFuelValue(id) {
    const def = getItemDef(id);
    if (!def) return 0;
    if (def.fuel) return def.fuel;
    const b = getBlockDef(id);
    if (b && b.fuel) return b.fuel;
    return 0;
  }

  function toolInfo(stackOrId) {
    const id = typeof stackOrId === 'string' ? stackOrId : stackOrId && stackOrId.id;
    const def = getItemDef(id);
    return def && def.tool ? def.tool : null;
  }

  /**
   * Devuelve true si la herramienta puede recolectar el bloque.
   * Sin herramienta, los bloques que la requieren no sueltan nada.
   */
  function canHarvest(blockDef, stack) {
    if (!blockDef) return false;
    if (blockDef.hardness < 0) return false;
    if (!blockDef.requiresTool) return true;
    const tool = toolInfo(stack);
    if (!tool) return false;
    if (!blockDef.tool) return true;
    return tool.type === blockDef.tool && tool.tier >= blockDef.tier;
  }

  /**
   * Tiempo en segundos que se tarda en romper un bloque con el objeto dado.
   */
  function miningTime(blockDef, stack) {
    if (!blockDef) return 0;
    if (blockDef.hardness < 0) return Infinity;
    if (blockDef.hardness === 0) return 0;
    const tool = toolInfo(stack);
    const rightTool = !!(tool && blockDef.tool === tool.type);
    const tierOK = !blockDef.requiresTool || (tool && tool.tier >= blockDef.tier && tool.type === blockDef.tool);
    let speed = rightTool ? tool.speed : 1;
    if (blockDef.requiresTool && !tierOK) speed *= 0.35;
    const factor = tierOK ? 1.5 : 5.0;
    return Math.max(0.05, (blockDef.hardness * factor) / Math.max(speed, 0.1));
  }

  /**
   * Daño de ataque de la pila seleccionada.
   */
  function attackDamage(stack) {
    const tool = toolInfo(stack);
    if (tool) return tool.damage;
    return 1;
  }

  /**
   * Desgaste de la herramienta al usarla. Devuelve true si se rompe.
   */
  function damageTool(stack, amount = 1) {
    if (!stack) return false;
    const def = getItemDef(stack.id);
    if (!def || !def.tool) return false;
    if (stack.damage === undefined) stack.damage = 0;
    stack.damage += amount;
    if (stack.damage >= def.tool.durability) {
      return true;
    }
    return false;
  }

  /**
   * Resuelve la textura para una cara concreta.
   * face: 0 +Z, 1 -Z, 2 +X, 3 -X, 4 +Y, 5 -Y
   * meta: orientación de bloques con cara frontal.
   */
  function getFaceTexture(blockDef, face, meta = 0) {
    const tex = blockDef.tex || DEFAULT_TEX;
    if (typeof tex === 'string') return tex;
    if (tex.all) return tex.all;

    if (blockDef.facing) {
      const frontFace = [0, 3, 1, 2][meta & 3];
      if (face === frontFace) {
        return tex.front || tex.side || tex.all || tex.top || 'stone';
      }
    }
    if (face === 4) return tex.top || tex.side || tex.all || tex.front || 'stone';
    if (face === 5) return tex.bottom || tex.top || tex.side || tex.all || 'stone';
    return tex.side || tex.all || tex.top || tex.front || 'stone';
  }

  function frontMetaForPlacement(playerX, playerZ, blockX, blockZ) {
    const dx = playerX - (blockX + 0.5);
    const dz = playerZ - (blockZ + 0.5);
    if (Math.abs(dx) > Math.abs(dz)) {
      return dx > 0 ? 3 : 1; // este u oeste
    }
    return dz > 0 ? 0 : 2; // sur o norte
  }

  function isSolidBlock(id) {
    const b = BLOCKS[id];
    return !!(b && b.solid && !b.fluid);
  }

  function isOpaqueBlock(id) {
    const b = BLOCKS[id];
    return !!(b && b.opaque && !b.fluid);
  }

  /**
   * Devuelve los objetos soltados por un bloque. El llamador comprueba la
   * herramienta y la dificultad; aquí solo se modelan las reglas de botín.
   */
  function blockDrops(blockDef, rng = Math.random) {
    if (!blockDef || blockDef.hardness < 0) return [];
    if (Array.isArray(blockDef.drops)) return blockDef.drops.map((d) => ({ ...d }));
    if (typeof blockDef.drops === 'function') return blockDef.drops(rng) || [];
    if (blockDef.drops === null) {
      if (blockDef.name === 'grass' || blockDef.name === 'fern') return [];
      if (blockDef.name.endsWith('_leaves')) {
        const out = [];
        if (rng() < 0.075) out.push({ id: 'apple', count: 1 });
        return out;
      }
      if (blockDef.name === 'redstone_ore') {
        return [{ id: 'redstone', count: 2 + Math.floor(rng() * 3) }];
      }
      if (blockDef.name === 'clay') {
        return [{ id: 'clay_ball', count: 4 }];
      }
      return [];
    }
    if (blockDef.name === 'redstone_ore') {
      return [{ id: 'redstone', count: 2 + Math.floor(rng() * 3) }];
    }
    if (blockDef.name === 'clay') {
      return [{ id: 'clay_ball', count: 4 }];
    }
    if (blockDef.name === 'grass_block') {
      return [{ id: 'dirt', count: 1 }];
    }
    if (blockDef.name === 'stone') {
      return [{ id: 'cobblestone', count: 1 }];
    }
    if (blockDef.name === 'gravel') {
      return rng() < 0.1
        ? [{ id: 'flint', count: 1 }]
        : [{ id: 'gravel', count: 1 }];
    }
    if (blockDef.name === 'copper_ore') {
      return [{ id: 'raw_copper', count: 2 + Math.floor(rng() * 4) }];
    }
    if (blockDef.name === 'furnace_lit') {
      return [{ id: 'furnace', count: 1 }];
    }
    return [{ id: blockDef.drops, count: blockDef.dropCount || 1 }];
  }

  function allPlaceableBlocks() {
    return BLOCKS.filter((b) => b.item && b.name !== 'air' && !b.fluid);
  }

  function allItems() {
    const list = [];
    for (const def of ITEMS.values()) {
      if (!list.some((x) => x.id === def.id)) list.push(def);
    }
    return list;
  }

  /* -------------------------------------------------------------------------
   * Exportar
   * -----------------------------------------------------------------------*/
  VC.BLOCKS = BLOCKS;
  VC.BLOCK_BY_NAME = BLOCK_BY_NAME;
  VC.ITEMS = ITEMS;
  VC.AIR = AIR;
  VC.TOOL_MATERIALS = TOOL_MATERIALS;
  VC.TOOL_TYPES = TOOL_TYPES;

  Object.assign(VC, {
    getBlockDef,
    getBlockId,
    getItemDef,
    getItemDisplay,
    isBlockItem,
    isTool,
    isFood,
    isFuel,
    getFuelValue,
    toolInfo,
    canHarvest,
    miningTime,
    attackDamage,
    damageTool,
    getFaceTexture,
    frontMetaForPlacement,
    isSolidBlock,
    isOpaqueBlock,
    blockDrops,
    allPlaceableBlocks,
    allItems
  });

  VC.BlockUtils = {
    getBlockIconTile,
    buildBlockItem
  };
})();
