/* ============================================================================
 * Cubemundo — recipes.js
 * Crafteo con formas (2×2 y 3×3), recetas sin forma, fundición y combustible.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;
  const RECIPES = [];
  const RECIPE_BY_ID = new Map();

  const PLANKS = ['oak_planks', 'birch_planks', 'spruce_planks'];
  const LOGS = ['oak_log', 'birch_log', 'spruce_log'];

  function ing(id) {
    return { ids: [id], tag: null, label: VC.getItemDisplay(id) };
  }

  function tag(name, ids, label) {
    return { ids: ids.slice(), tag: name, label: label || name };
  }

  const ANY_PLANKS = tag('tablones', PLANKS, 'cualquier tablón');
  const ANY_LOG = tag('troncos', LOGS, 'cualquier tronco');
  const ANY_COAL = tag('carbón', ['coal', 'charcoal'], 'carbón o carbón vegetal');
  const ANY_WOOD_SLAB = ANY_PLANKS;

  function ingredientMatchesStack(stack, ingredient) {
    if (!stack || !ingredient) return false;
    return ingredient.ids.includes(stack.id) || (ingredient.tag && ingredient.ids.includes(stack.id));
  }

  function registerShaped(name, pattern, key, result, category, options = {}) {
    const height = pattern.length;
    const width = Math.max(...pattern.map((row) => row.length));
    const padded = pattern.map((row) => row.padEnd(width, ' '));
    const recipe = {
      id: name,
      type: 'shaped',
      name: result.display || VC.getItemDisplay(result.id),
      width,
      height,
      pattern: padded,
      key,
      result: { id: result.id, count: result.count || 1 },
      category: category || 'Materiales',
      allowMirror: options.allowMirror !== false,
      note: options.note || ''
    };
    RECIPES.push(recipe);
    RECIPE_BY_ID.set(recipe.id, recipe);
    return recipe;
  }

  function registerShapeless(name, ingredients, result, category, options = {}) {
    const recipe = {
      id: name,
      type: 'shapeless',
      name: result.display || VC.getItemDisplay(result.id),
      ingredients,
      result: { id: result.id, count: result.count || 1 },
      category: category || 'Materiales',
      allowMirror: false,
      note: options.note || ''
    };
    RECIPES.push(recipe);
    RECIPE_BY_ID.set(recipe.id, recipe);
    return recipe;
  }

  /* -------------------------------------------------------------------------
   * Madera y materiales básicos
   * -----------------------------------------------------------------------*/
  for (const log of LOGS) {
    const wood = log.replace('_log', '');
    registerShapeless(
      'planks_from_' + log,
      [ing(log)],
      { id: wood + '_planks', count: 4 },
      'Materiales',
      { note: 'Cada tronco rinde cuatro tablones.' }
    );
  }

  registerShaped(
    'sticks',
    ['P', 'P'],
    { P: ANY_PLANKS },
    { id: 'stick', count: 4 },
    'Materiales'
  );

  registerShaped(
    'crafting_table',
    ['PP', 'PP'],
    { P: ANY_PLANKS },
    { id: 'crafting_table', count: 1 },
    'Materiales',
    { note: 'Desbloquea el crafteo de 3×3.' }
  );

  registerShaped(
    'furnace',
    ['CCC', 'C C', 'CCC'],
    { C: ing('cobblestone') },
    { id: 'furnace', count: 1 },
    'Materiales',
    { note: 'Necesita 8 rocas.' }
  );

  registerShaped(
    'torches',
    ['C', 'S'],
    { C: ANY_COAL, S: ing('stick') },
    { id: 'torch', count: 4 },
    'Luz',
    { note: 'Cuatro antorchas por carbón.' }
  );

  registerShaped(
    'stone_bricks',
    ['SS', 'SS'],
    { S: ing('stone') },
    { id: 'stone_bricks', count: 4 },
    'Construcción'
  );

  registerShaped(
    'sandstone',
    ['SS', 'SS'],
    { S: ing('sand') },
    { id: 'sandstone', count: 1 },
    'Construcción'
  );

  registerShaped(
    'bricks',
    ['BB', 'BB'],
    { B: ing('brick') },
    { id: 'bricks', count: 1 },
    'Construcción'
  );

  registerShaped(
    'white_wool_from_string',
    ['SS', 'SS'],
    { S: ing('string') },
    { id: 'white_wool', count: 1 },
    'Construcción',
    { note: 'Cuatro hilos de araña forman un bloque de lana.' }
  );

  registerShaped(
    'nether_bricks',
    ['BB', 'BB'],
    { B: ing('nether_brick') },
    { id: 'nether_bricks', count: 1 },
    'Construcción',
    { note: 'Cuatro ladrillos del Nether forman un bloque.' }
  );

  registerShapeless(
    'flint_and_steel',
    [ing('iron_ingot'), ing('flint')],
    { id: 'flint_and_steel', count: 1 },
    'Herramientas',
    { note: 'Sirve para encender portales de obsidiana.' }
  );

  /* Metales y objetos reales */
  registerShapeless(
    'copper_nuggets',
    [ing('copper_ingot')],
    { id: 'copper_nugget', count: 9 },
    'Materiales',
    { note: 'Un lingote de cobre se divide en nueve pepitas.' }
  );
  registerShapeless(
    'copper_ingot_from_nuggets',
    [ing('copper_nugget'), ing('copper_nugget'), ing('copper_nugget'),
     ing('copper_nugget'), ing('copper_nugget'), ing('copper_nugget'),
     ing('copper_nugget'), ing('copper_nugget'), ing('copper_nugget')],
    { id: 'copper_ingot', count: 1 },
    'Materiales'
  );
  registerShapeless(
    'iron_nuggets',
    [ing('iron_ingot')],
    { id: 'iron_nugget', count: 9 },
    'Materiales'
  );
  registerShapeless(
    'gold_nuggets',
    [ing('gold_ingot')],
    { id: 'gold_nugget', count: 9 },
    'Materiales'
  );
  registerShapeless(
    'sugar',
    [ing('sugar_cane')],
    { id: 'sugar', count: 1 },
    'Materiales',
    { note: 'Una caña de azúcar se convierte en azúcar.' }
  );

  registerShaped(
    'copper_pickaxe',
    ['CCC', ' S ', ' S '],
    { C: ing('copper_ingot'), S: ing('stick') },
    { id: 'copper_pickaxe', count: 1 },
    'Herramientas'
  );
  registerShaped(
    'copper_axe',
    ['CC', 'CS', ' S'],
    { C: ing('copper_ingot'), S: ing('stick') },
    { id: 'copper_axe', count: 1 },
    'Herramientas'
  );
  registerShaped(
    'copper_shovel',
    ['C', 'S', 'S'],
    { C: ing('copper_ingot'), S: ing('stick') },
    { id: 'copper_shovel', count: 1 },
    'Herramientas'
  );
  registerShaped(
    'copper_sword',
    ['C', 'C', 'S'],
    { C: ing('copper_ingot'), S: ing('stick') },
    { id: 'copper_sword', count: 1 },
    'Herramientas'
  );
  registerShaped(
    'shears',
    [' I', 'I '],
    { I: ing('iron_ingot') },
    { id: 'shears', count: 1 },
    'Herramientas'
  );
  registerShaped(
    'bucket',
    ['I I', ' I '],
    { I: ing('iron_ingot') },
    { id: 'bucket', count: 1 },
    'Herramientas'
  );
  registerShaped(
    'compass',
    [' I ', 'IRI', ' I '],
    { I: ing('iron_ingot'), R: ing('redstone') },
    { id: 'compass', count: 1 },
    'Herramientas'
  );
  registerShaped(
    'clock',
    [' G ', 'GRG', ' G '],
    { G: ing('gold_ingot'), R: ing('redstone') },
    { id: 'clock', count: 1 },
    'Herramientas'
  );

  registerShaped(
    'bowl',
    ['P P', ' P '],
    { P: ANY_PLANKS },
    { id: 'bowl', count: 4 },
    'Materiales',
    { note: 'Tres tablones rinden cuatro cuencos.' }
  );
  registerShapeless(
    'mushroom_stew',
    [ing('red_mushroom'), ing('brown_mushroom'), ing('bowl')],
    { id: 'mushroom_stew', count: 1 },
    'Comida'
  );
  registerShapeless(
    'rabbit_stew',
    [ing('cooked_rabbit'), ing('baked_potato'), ing('carrot'),
     ing('bowl'), ing('brown_mushroom')],
    { id: 'rabbit_stew', count: 1 },
    'Comida'
  );
  registerShapeless(
    'pumpkin_pie',
    [ing('pumpkin'), ing('sugar'), ing('egg')],
    { id: 'pumpkin_pie', count: 1 },
    'Comida'
  );
  registerShaped(
    'golden_apple',
    ['GGG', 'GAG', 'GGG'],
    { G: ing('gold_ingot'), A: ing('apple') },
    { id: 'golden_apple', count: 1 },
    'Comida'
  );
  registerShaped(
    'golden_carrot',
    ['GGG', 'GCG', 'GGG'],
    { G: ing('gold_nugget'), C: ing('carrot') },
    { id: 'golden_carrot', count: 1 },
    'Comida'
  );

  registerShaped(
    'lantern',
    ['NNN', 'NTN', 'NNN'],
    { N: ing('iron_nugget'), T: ing('torch') },
    { id: 'lantern', count: 1 },
    'Luz',
    { note: 'Ocho pepitas de hierro alrededor de una antorcha.' }
  );
  registerShapeless(
    'soul_torch',
    [ing('coal'), ing('stick'), ing('soul_sand')],
    { id: 'soul_torch', count: 4 },
    'Luz',
    { note: 'Cuatro antorchas de almas por carbón, palo y arena de almas.' }
  );
  registerShapeless(
    'copper_torch',
    [ing('copper_nugget'), ing('coal'), ing('stick')],
    { id: 'copper_torch', count: 4 },
    'Luz',
    { note: 'Cuatro antorchas de cobre.' }
  );
  registerShaped(
    'copper_lantern',
    ['NNN', 'NTN', 'NNN'],
    { N: ing('copper_nugget'), T: ing('copper_torch') },
    { id: 'copper_lantern', count: 1 },
    'Luz',
    { note: 'Ocho pepitas de cobre alrededor de una antorcha de cobre.' }
  );

  registerShapeless(
    'jack_o_lantern',
    [ing('carved_pumpkin'), ing('torch')],
    { id: 'jack_o_lantern', count: 1 },
    'Luz',
    { note: 'Talla una calabaza con un hacha y añade una antorcha.' }
  );

  /* -------------------------------------------------------------------------
   * Herramientas
   * -----------------------------------------------------------------------*/
  const TOOL_MATERIALS = [
    { key: 'wooden', display: 'madera', material: ANY_PLANKS, tier: 1 },
    { key: 'stone', display: 'piedra', material: ing('cobblestone'), tier: 2 },
    { key: 'iron', display: 'hierro', material: ing('iron_ingot'), tier: 3 },
    { key: 'golden', display: 'oro', material: ing('gold_ingot'), tier: 3 },
    { key: 'diamond', display: 'diamante', material: ing('diamond'), tier: 4 }
  ];

  for (const mat of TOOL_MATERIALS) {
    registerShaped(
      mat.key + '_pickaxe',
      ['MMM', ' S ', ' S '],
      { M: mat.material, S: ing('stick') },
      { id: mat.key + '_pickaxe', count: 1 },
      'Herramientas'
    );
    registerShaped(
      mat.key + '_axe',
      ['MM', 'MS', ' S'],
      { M: mat.material, S: ing('stick') },
      { id: mat.key + '_axe', count: 1 },
      'Herramientas'
    );
    registerShaped(
      mat.key + '_shovel',
      ['M', 'S', 'S'],
      { M: mat.material, S: ing('stick') },
      { id: mat.key + '_shovel', count: 1 },
      'Herramientas'
    );
    registerShaped(
      mat.key + '_sword',
      ['M', 'M', 'S'],
      { M: mat.material, S: ing('stick') },
      { id: mat.key + '_sword', count: 1 },
      'Herramientas'
    );
  }

  /* -------------------------------------------------------------------------
   * Almacenamiento: bloques de recursos y reverso
   * -----------------------------------------------------------------------*/
  const STORAGE = [
    ['coal_block', 'coal', 'Bloque de carbón'],
    ['iron_block', 'iron_ingot', 'Bloque de hierro'],
    ['gold_block', 'gold_ingot', 'Bloque de oro'],
    ['diamond_block', 'diamond', 'Bloque de diamante']
  ];

  for (const [blockId, itemId] of STORAGE) {
    registerShaped(
      'block_from_' + itemId,
      ['III', 'III', 'III'],
      { I: ing(itemId) },
      { id: blockId, count: 1 },
      'Almacenamiento'
    );
    registerShapeless(
      'ingots_from_' + blockId,
      [ing(blockId)],
      { id: itemId, count: 9 },
      'Almacenamiento'
    );
  }

  /* -------------------------------------------------------------------------
   * Utilidades de recetas
   * -----------------------------------------------------------------------*/
  function removeRecipe(id) {
    const idx = RECIPES.findIndex((r) => r.id === id);
    if (idx >= 0) RECIPES.splice(idx, 1);
    RECIPE_BY_ID.delete(id);
  }

  function nonEmptyBoundingBox(grid, size) {
    let minX = size, minY = size, maxX = -1, maxY = -1;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const stack = grid[y * size + x];
        if (stack && stack.count > 0) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return null;
    return { minX, minY, maxX, maxY, width: maxX - minX + 1, height: maxY - minY + 1 };
  }

  function gridIsEmptyOutside(grid, size, bbox) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const inside = x >= bbox.minX && x <= bbox.maxX && y >= bbox.minY && y <= bbox.maxY;
        const filled = grid[y * size + x] && grid[y * size + x].count > 0;
        if (!inside && filled) return false;
      }
    }
    return true;
  }

  function shapedMatches(recipe, grid, size, bbox, mirrored) {
    if (bbox.width !== recipe.width || bbox.height !== recipe.height) return false;
    if (!gridIsEmptyOutside(grid, size, bbox)) return false;
    for (let ry = 0; ry < recipe.height; ry++) {
      for (let rx = 0; rx < recipe.width; rx++) {
        const patternChar = mirrored
          ? recipe.pattern[ry][recipe.width - 1 - rx]
          : recipe.pattern[ry][rx];
        const stack = grid[(bbox.minY + ry) * size + (bbox.minX + rx)] || null;
        if (patternChar === ' ') {
          if (stack) return false;
        } else {
          const ingredient = recipe.key[patternChar];
          if (!ingredient || !ingredientMatchesStack(stack, ingredient)) return false;
        }
      }
    }
    return true;
  }

  function shapelessMatches(recipe, grid, size) {
    const stacks = grid.filter((s) => s && s.count > 0);
    if (stacks.length !== recipe.ingredients.length) return false;
    const used = new Array(stacks.length).fill(false);
    const sortedIngredients = recipe.ingredients.slice().sort((a, b) => {
      if (a.tag && !b.tag) return -1;
      if (!a.tag && b.tag) return 1;
      return 0;
    });

    function backtrack(index) {
      if (index >= sortedIngredients.length) return true;
      const ingredient = sortedIngredients[index];
      for (let i = 0; i < stacks.length; i++) {
        if (used[i]) continue;
        if (ingredientMatchesStack(stacks[i], ingredient)) {
          used[i] = true;
          if (backtrack(index + 1)) return true;
          used[i] = false;
        }
      }
      return false;
    }
    return backtrack(0);
  }

  /**
   * Busca la receta que corresponde a la cuadrícula.
   * grid: array de pilas (o null) en orden de filas, size=2 o 3.
   */
  function findCraftingResult(grid, size) {
    const bbox = nonEmptyBoundingBox(grid, size);
    if (!bbox) return null;
    for (const recipe of RECIPES) {
      if (recipe.type === 'shaped') {
        if (shapedMatches(recipe, grid, size, bbox, false)) return { recipe, output: { ...recipe.result } };
        if (recipe.allowMirror && shapedMatches(recipe, grid, size, bbox, true)) {
          return { recipe, output: { ...recipe.result } };
        }
      } else if (shapelessMatches(recipe, grid, size)) {
        return { recipe, output: { ...recipe.result } };
      }
    }
    return null;
  }

  /**
   * Lista de recetas disponibles para un tamaño de cuadrícula.
   */
  function recipesForGridSize(size) {
    return RECIPES.filter((r) => {
      if (r.type === 'shaped') return r.width <= size && r.height <= size;
      return r.ingredients.length <= size * size;
    });
  }

  /**
   * Cuenta los materiales de una receta (para el libro y el auto-relleno).
   */
  function recipeIngredientCounts(recipe) {
    const counts = new Map();
    if (recipe.type === 'shaped') {
      for (const row of recipe.pattern) {
        for (const ch of row) {
          if (ch === ' ') continue;
          const ingredient = recipe.key[ch];
          if (!ingredient) continue;
          const key = ingredientKey(ingredient);
          if (!counts.has(key)) counts.set(key, { ingredient, count: 0 });
          counts.get(key).count++;
        }
      }
    } else {
      for (const ingredient of recipe.ingredients) {
        const key = ingredientKey(ingredient);
        if (!counts.has(key)) counts.set(key, { ingredient, count: 0 });
        counts.get(key).count++;
      }
    }
    return Array.from(counts.values());
  }

  function ingredientKey(ingredient) {
    return (ingredient.tag || 'id') + ':' + ingredient.ids.slice().sort().join('|');
  }

  /**
   * Comprueba si el inventario contiene todos los materiales de la receta.
   * inventory debe exponer countItem(id).
   */
  function inventoryHasRecipe(inventory, recipe) {
    const requirements = recipeIngredientCounts(recipe);
    for (const req of requirements) {
      let available = 0;
      for (const id of req.ingredient.ids) available += inventory.countItem(id);
      if (available < req.count) return false;
    }
    return true;
  }

  /**
   * Retira los materiales de una receta del inventario. Devuelve true si pudo.
   */
  function consumeRecipeIngredients(inventory, recipe) {
    if (!inventoryHasRecipe(inventory, recipe)) return false;
    const requirements = recipeIngredientCounts(recipe);
    for (const req of requirements) {
      let remaining = req.count;
      for (const id of req.ingredient.ids) {
        if (remaining <= 0) break;
        const taken = inventory.removeItem(id, remaining);
        remaining -= taken;
      }
      if (remaining > 0) return false;
    }
    return true;
  }

  /**
   * Obtiene la lista de stacks que hay que colocar en la cuadrícula para una
   * receta, junto con la posición concreta. La UI se encarga de moverlos.
   */
  function recipePlacement(recipe, size) {
    const placements = [];
    if (recipe.type === 'shaped') {
      const offsetX = Math.floor((size - recipe.width) / 2);
      const offsetY = Math.floor((size - recipe.height) / 2);
      for (let y = 0; y < recipe.height; y++) {
        for (let x = 0; x < recipe.width; x++) {
          const ch = recipe.pattern[y][x];
          if (ch === ' ') continue;
          placements.push({
            x: x + offsetX,
            y: y + offsetY,
            slot: (y + offsetY) * size + (x + offsetX),
            ingredient: recipe.key[ch]
          });
        }
      }
    } else {
      for (let i = 0; i < recipe.ingredients.length; i++) {
        placements.push({
          x: i % size,
          y: Math.floor(i / size),
          slot: i,
          ingredient: recipe.ingredients[i]
        });
      }
    }
    return placements;
  }

  /* -------------------------------------------------------------------------
   * Fundición
   * -----------------------------------------------------------------------*/
  const SMELTING = new Map([
    ['iron_ore', { id: 'iron_ingot', count: 1, time: 10, xp: 1 }],
    ['gold_ore', { id: 'gold_ingot', count: 1, time: 10, xp: 1 }],
    ['sand', { id: 'glass', count: 1, time: 10, xp: 1 }],
    ['cobblestone', { id: 'stone', count: 1, time: 10, xp: 1 }],
    ['clay_ball', { id: 'brick', count: 1, time: 10, xp: 1 }],
    ['oak_log', { id: 'charcoal', count: 1, time: 10, xp: 1 }],
    ['birch_log', { id: 'charcoal', count: 1, time: 10, xp: 1 }],
    ['spruce_log', { id: 'charcoal', count: 1, time: 10, xp: 1 }],
    ['porkchop', { id: 'cooked_porkchop', count: 1, time: 10, xp: 1 }],
    ['beef', { id: 'cooked_beef', count: 1, time: 10, xp: 1 }],
    ['mutton', { id: 'cooked_mutton', count: 1, time: 10, xp: 1 }],
    ['chicken', { id: 'cooked_chicken', count: 1, time: 10, xp: 1 }],
    ['rabbit', { id: 'cooked_rabbit', count: 1, time: 10, xp: 1 }],
    ['netherrack', { id: 'nether_brick', count: 1, time: 10, xp: 1 }],
    ['raw_copper', { id: 'copper_ingot', count: 1, time: 10, xp: 1 }],
    ['potato', { id: 'baked_potato', count: 1, time: 10, xp: 1 }],
    ['clay', { id: 'brick', count: 4, time: 10, xp: 1 }]
  ]);

  function getSmeltingResult(id) {
    return SMELTING.get(id) || null;
  }

  function isSmeltable(id) {
    return SMELTING.has(id);
  }

  /* Combustibles en segundos */
  const FUEL_VALUES = new Map([
    ['coal', 80],
    ['charcoal', 80],
    ['coal_block', 800],
    ['stick', 5],
    ['oak_planks', 15],
    ['birch_planks', 15],
    ['spruce_planks', 15],
    ['oak_log', 15],
    ['birch_log', 15],
    ['spruce_log', 15],
    ['crafting_table', 15],
    ['bookshelf', 15],
    ['wooden_pickaxe', 15],
    ['wooden_axe', 15],
    ['wooden_shovel', 15],
    ['wooden_sword', 15],
    ['sapling', 5]
  ]);

  function getFuelSeconds(id) {
    return FUEL_VALUES.get(id) || 0;
  }

  /* -------------------------------------------------------------------------
   * Textos de ayuda para la interfaz
   * -----------------------------------------------------------------------*/
  function recipeSummary(recipe) {
    const parts = [];
    for (const req of recipeIngredientCounts(recipe)) {
      parts.push(req.count + '× ' + req.ingredient.label);
    }
    return parts.join(' · ');
  }

  function recipeIconId(recipe) {
    return recipe.result.id;
  }

  const CATEGORY_ORDER = ['Materiales', 'Herramientas', 'Construcción', 'Luz', 'Almacenamiento', 'Comida'];

  function recipeCategories() {
    const set = new Set(RECIPES.map((r) => r.category));
    return CATEGORY_ORDER.filter((c) => set.has(c)).concat(
      Array.from(set).filter((c) => !CATEGORY_ORDER.includes(c))
    );
  }

  /* -------------------------------------------------------------------------
   * Exportar
   * -----------------------------------------------------------------------*/
  VC.RECIPES = RECIPES;
  VC.RECIPE_BY_ID = RECIPE_BY_ID;
  VC.SMELTING = SMELTING;
  VC.FUEL_VALUES = FUEL_VALUES;

  Object.assign(VC, {
    ingredientMatchesStack,
    findCraftingResult,
    recipesForGridSize,
    recipeIngredientCounts,
    inventoryHasRecipe,
    consumeRecipeIngredients,
    recipePlacement,
    getSmeltingResult,
    isSmeltable,
    getFuelSeconds,
    recipeSummary,
    recipeIconId,
    recipeCategories
  });
})();
