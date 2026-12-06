/* ============================================================================
 * Cubemundo — config.js
 * Constantes globales del juego. Todo el proyecto comparte el espacio VC para
 * evitar un sistema de módulos y permitir abrir el juego como página estática.
 * ==========================================================================*/
'use strict';

window.VC = window.VC || {};

VC.VERSION = '0.2.0';
VC.GAME_TITLE = 'Cubemundo';
VC.GAME_SUBTITLE = 'Explora · Construye · Sobrevive';

/* Dimensiones del mundo ----------------------------------------------------*/
VC.CHUNK_X = 16;
VC.CHUNK_Y = 96;
VC.CHUNK_Z = 16;
VC.SEA_LEVEL = 44;
VC.CLOUD_HEIGHT = 108;
VC.WORLD_MIN_Y = 0;
VC.WORLD_MAX_Y = VC.CHUNK_Y - 1;
VC.CHUNK_VOLUME = VC.CHUNK_X * VC.CHUNK_Y * VC.CHUNK_Z;

/* Tiempo -------------------------------------------------------------------*/
VC.DAY_LENGTH = 20 * 60;          // 20 minutos reales por día
VC.START_TIME = 0.27;             // amanecer
VC.SUNRISE = 0.23;
VC.SUNSET = 0.76;

/* Física -------------------------------------------------------------------*/
VC.GRAVITY = 27.0;
VC.TERMINAL_VELOCITY = 58.0;
VC.PLAYER_WIDTH = 0.60;
VC.PLAYER_HEIGHT = 1.80;
VC.PLAYER_EYE = 1.62;
VC.PLAYER_CROUCH_EYE = 1.50;
VC.PLAYER_REACH = 5.2;
VC.WALK_SPEED = 4.317;
VC.SPRINT_SPEED = 5.612;
VC.SNEAK_SPEED = 1.30;
VC.FLY_SPEED = 10.9;
VC.JUMP_VELOCITY = 8.35;

/* Inventario ---------------------------------------------------------------*/
VC.HOTBAR_SIZE = 9;
VC.INVENTORY_SIZE = 36;
VC.MAX_STACK = 64;
VC.CRAFT_SLOT = 9;

/* Ajustes por defecto ------------------------------------------------------*/
VC.DEFAULT_SETTINGS = Object.freeze({
  renderDistance: 4,
  fov: 75,
  sensitivity: 1.0,
  volume: 0.8,
  music: 0.3,
  clouds: true,
  showFps: true,
  invertY: false,
  autoJump: false,
  pixelRatio: 1.0,
  smoothLighting: true,
  viewBobbing: true
});

VC.SETTING_LIMITS = Object.freeze({
  renderDistance: [2, 8],
  fov: [55, 110],
  sensitivity: [0.2, 3.0],
  volume: [0, 1],
  music: [0, 1],
  pixelRatio: [0.5, 2.0]
});

/* Claves locales -----------------------------------------------------------*/
VC.STORAGE = Object.freeze({
  SAVE: 'cubemundo.save.v1',
  SETTINGS: 'cubemundo.settings.v1',
  TUTORIAL: 'cubemundo.tutorial.v1',
  STATS: 'cubemundo.stats.v1'
});

/* Render -------------------------------------------------------------------*/
VC.ATLAS_COLS = 16;
VC.ATLAS_ROWS = 16;
VC.TILE_PX = 16;
VC.ATLAS_PX = VC.ATLAS_COLS * VC.TILE_PX;
VC.DEFAULT_FOG_NEAR = 0.55;
VC.DEFAULT_FOG_FAR = 0.95;

/* Utilidades de depuración ------------------------------------------------*/
VC.DEBUG = false;
VC.CHUNK_GENERATION_BUDGET_MS = 12;
VC.CHUNK_MESH_BUDGET_MS = 8;
VC.MAX_PARTICLES = 900;
VC.MAX_ITEM_ENTITIES = 180;
VC.MAX_PASSIVE_MOBS = 14;
VC.MAX_HOSTILE_MOBS = 10;

/* Tabla de colores de biomas (usada por el generador y el HUD) -------------*/
VC.BIOME_COLORS = Object.freeze({
  ocean: '#3d6ea5',
  beach: '#d8c67a',
  plains: '#6fa84c',
  forest: '#4f8f3a',
  birch_forest: '#78a85c',
  taiga: '#537a58',
  desert: '#c9ad63',
  mountains: '#8b8f8c',
  snowy: '#dce6e8',
  river: '#4f88b8',
  nether: '#7a2b2b'
});

VC.BIOME_NAMES = Object.freeze({
  ocean: 'Océano',
  beach: 'Playa',
  plains: 'Llanura',
  forest: 'Bosque',
  birch_forest: 'Bosque de abedules',
  taiga: 'Taiga',
  desert: 'Desierto',
  mountains: 'Montañas',
  snowy: 'Tundra nevada',
  river: 'Río',
  nether: 'Nether'
});

/* Direcciones de caras (orden: +Z, -Z, +X, -X, +Y, -Y) ---------------------*/
VC.DIRECTIONS = Object.freeze([
  [0, 0, 1],
  [0, 0, -1],
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0]
]);

VC.DIRECTION_NAMES = Object.freeze(['south', 'north', 'east', 'west', 'top', 'bottom']);

/* Identificadores de teclas usados por Input -------------------------------*/
VC.KEY_BINDINGS = Object.freeze({
  forward: ['KeyW'],
  back: ['KeyS'],
  left: ['KeyA'],
  right: ['KeyD'],
  jump: ['Space'],
  sneak: ['ShiftLeft', 'ShiftRight'],
  sprint: ['ControlLeft', 'ControlRight'],
  inventory: ['KeyE'],
  offhand: ['KeyF'],
  drop: ['KeyQ'],
  debug: ['F3'],
  screenshot: ['F2'],
  chat: ['KeyT'],
  command: ['Slash'],
  pause: ['Escape']
});
