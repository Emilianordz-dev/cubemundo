/* ============================================================================
 * Cubemundo — ui.js
 * Interfaz completa: menús, HUD, inventario, crafteo, horno, libro de recetas,
 * ajustes, chat/comandos, objetivos, notificaciones y pantallas de carga/muerte.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;
  const U = VC.utils;

  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const TIPS = [
    'Mantén clic izquierdo para minar. Los bloques más duros tardan más.',
    'Los picos de madera son suficientes para la piedra; el hierro necesita uno de piedra.',
    'El horno necesita combustible: carbón, madera o palos.',
    'Dos bloques de agua profundos evitan daño de caída.',
    'Las antorchas se colocan sobre bloques sólidos y ahuyentan la oscuridad.',
    'Puedes talar un árbol completo desde la base si alcanzas las hojas.',
    'Pulsa E para abrir el inventario y el crafteo 2×2.',
    'La mesa de trabajo (4 tablones) desbloquea recetas de 3×3.',
    'Los zombis aparecen de noche. Un refugio con puerta y luz te protege.',
    'El diamante aparece por debajo de Y=16. Lleva antorchas y un pico de hierro.',
    'Funde arena en el horno para conseguir cristal.',
    'La carne cocinada cura más que la cruda.',
    'Puedes usar el libro de recetas para rellenar la cuadrícula automáticamente.',
    'F3 muestra coordenadas, bioma, luz y FPS.',
    'T o / abren la consola de comandos.',
    'El modo creativo permite volar con doble Espacio.'
  ];

  const OBJECTIVES = [
    { id: 'wood', name: 'Tala un árbol', text: 'Mantén clic izquierdo sobre un tronco para conseguir madera.' },
    { id: 'planks', name: 'Fabrica tablones', text: 'Abre el inventario (E) y convierte un tronco en 4 tablones.' },
    { id: 'table', name: 'Mesa de trabajo', text: 'Fabrica una mesa con 4 tablones y colócala con clic derecho.' },
    { id: 'pickaxe', name: 'Primer pico', text: 'Fabrica un pico: 3 tablones o piedra arriba y 2 palos debajo.' },
    { id: 'stone', name: 'Piedra y horno', text: 'Mina piedra y fabrica un horno con 8 rocas.' },
    { id: 'iron', name: 'Hierro', text: 'Funde una mena de hierro con carbón en el horno.' },
    { id: 'diamond', name: 'Diamante', text: 'Desciende por debajo de Y=16 y encuentra un diamante.' }
  ];

  class UI {
    constructor(game) {
      this.game = game;
      this.currentScreen = 'menu';
      this.previousScreen = null;
      this.chatOpen = false;
      this.debug = false;
      this.cursor = null;
      this.invGrid = new VC.CraftingGrid(2);
      this.tableGrid = new VC.CraftingGrid(3);
      this.activeFurnace = null;
      this.activeScreen = null;
      this.lastInventoryVersion = -1;
      this.lastHealth = -1;
      this.lastAir = -1;
      this.lastHeldSignature = '';
      this.heldNameTimer = 0;
      this.hurtFlash = 0;
      this.lastDebugUpdate = 0;
      this.fpsTimer = 0;
      this.settingsReturn = 'menu';
      this.confirmCallback = null;
      this.invBookTab = 'craft';
      this.tableBookTab = 'craft';
      this.recipeSearch = '';
      this.tableRecipeSearch = '';
      this.recipeOnlyCraftable = false;
      this.tableOnlyCraftable = false;
      this.selectedRecipe = null;
      this.selectedTableRecipe = null;
      this.mouseX = 0;
      this.mouseY = 0;
      this.objectivesDone = new Set();
      this.lastFurnaceSignature = '';
      this.chatTimers = [];
      this.heldName = '';
      this.uiTime = 0;

      this.cacheElements();
      this.createHeartAssets();
      this.buildHud();
      this.buildAllSlotGrids();
      this.bindEvents();
      this.populateSettings();
      this.updateObjectivesPanel();
      this.refreshMenu();
      this.menuBackground = new VC.MenuBackground($('menu-bg'));
      this.menuBackground.start();

      if (location.protocol === 'file:') {
        $('file-warning').classList.remove('hidden');
      }
      this.setScreen('menu');
    }

    /* ---------------------------------------------------------------------
     * Elementos y construcción
     * -------------------------------------------------------------------*/
    cacheElements() {
      this.el = {};
      const ids = [
        'hud', 'screen-menu', 'screen-newworld', 'screen-loading', 'screen-pause',
        'screen-settings', 'screen-help', 'screen-credits', 'screen-inventory',
        'screen-crafting', 'screen-furnace', 'screen-death', 'screen-confirm',
        'menu-bg', 'menu-save-info', 'menu-version', 'btn-continue', 'btn-new',
        'btn-settings', 'btn-help', 'btn-credits', 'btn-create-world', 'world-name',
        'world-seed', 'btn-random-seed', 'overwrite-notice', 'loading-bar',
        'loading-status', 'loading-tip', 'loading-facts', 'loading-seed',
        'btn-resume', 'btn-pause-settings', 'btn-pause-help', 'btn-save-quit',
        'pause-world-name', 'pause-stats', 'btn-settings-reset', 'btn-delete-save',
        'btn-respawn', 'btn-death-title', 'death-msg', 'death-stats',
        'confirm-title', 'confirm-message', 'confirm-ok', 'confirm-cancel',
        'set-render', 'set-pixel', 'set-clouds', 'set-fps', 'set-fov', 'set-sens',
        'set-invert', 'set-autojump', 'set-volume', 'set-music', 'val-render',
        'val-pixel', 'val-fov', 'val-sens', 'val-volume', 'val-music',
        'hotbar', 'offhand-slot', 'offhand-img', 'offhand-count',
        'hearts', 'air-bubbles', 'held-name', 'held-item',
        'held-item-img', 'held-item-durability', 'crosshair', 'debug-panel',
        'toast-stack', 'item-pickup-feed', 'chat-log', 'chat-input-wrap',
        'chat-input', 'underwater-overlay', 'hurt-overlay', 'vignette',
        'click-to-play', 'objective-panel', 'objective-name', 'objective-text',
        'objective-bar', 'inv-main-grid', 'inv-hotbar-grid', 'inv-craft-grid',
        'inv-craft-output', 'inv-craft-note', 'table-craft-grid', 'table-craft-output',
        'table-craft-note', 'table-inv-main-grid', 'table-inv-hotbar-grid',
        'furnace-input', 'furnace-fuel', 'furnace-output', 'furnace-inv-main-grid',
        'furnace-inv-hotbar-grid', 'furnace-progress-fill', 'furnace-flame-fill',
        'furnace-status', 'inventory-craft-view', 'inventory-recipes-view',
        'table-craft-view', 'table-recipes-view', 'recipe-grid', 'recipe-detail',
        'table-recipe-grid', 'table-recipe-detail', 'recipe-search',
        'table-recipe-search', 'recipe-only-craftable', 'table-recipe-only-craftable',
        'inv-tab-craft', 'inv-tab-recipes', 'table-tab-craft', 'table-tab-recipes',
        'cursor-stack', 'tooltip', 'gamemode-choices', 'worldtype-choices',
        'btn-import-textures', 'texture-pack-input', 'btn-reset-textures', 'texture-pack-status'
      ];
      for (const id of ids) this.el[id] = $(id);
    }

    createHeartAssets() {
      const pattern = [
        '0110110',
        '1111111',
        '1111111',
        '1111111',
        '0111110',
        '0011100',
        '0001000'
      ];
      const make = (kind) => {
        const c = document.createElement('canvas');
        c.width = 9;
        c.height = 9;
        const g = c.getContext('2d');
        for (let y = 0; y < pattern.length; y++) {
          for (let x = 0; x < pattern[y].length; x++) {
            if (pattern[y][x] !== '1') continue;
            let color = '#38121a';
            if (kind === 'full') color = x < 3 ? '#e9484d' : '#b9242c';
            else if (kind === 'half') color = x < 4 ? '#e9484d' : '#38121a';
            else color = '#38121a';
            g.fillStyle = color;
            g.fillRect(x, y, 1, 1);
          }
        }
        if (kind !== 'empty') {
          g.fillStyle = 'rgba(255,180,180,0.65)';
          g.fillRect(2, 1, 1, 1);
          g.fillRect(1, 2, 1, 1);
        }
        return c.toDataURL('image/png');
      };
      this.heartImages = {
        full: make('full'),
        half: make('half'),
        empty: make('empty')
      };
      const bubble = document.createElement('canvas');
      bubble.width = 9;
      bubble.height = 9;
      const bg = bubble.getContext('2d');
      bg.strokeStyle = '#14324a';
      bg.fillStyle = '#83d8ff';
      bg.beginPath();
      bg.arc(4.5, 4.5, 3.5, 0, Math.PI * 2);
      bg.fill();
      bg.stroke();
      bg.fillStyle = '#e7fbff';
      bg.fillRect(3, 2, 2, 2);
      this.bubbleImage = bubble.toDataURL('image/png');
    }

    buildHud() {
      /* Corazones */
      this.heartEls = [];
      for (let i = 0; i < 10; i++) {
        const h = document.createElement('span');
        h.className = 'heart';
        h.style.backgroundImage = `url(${this.heartImages.empty})`;
        this.el.hearts.appendChild(h);
        this.heartEls.push(h);
      }
      /* Burbujas */
      this.bubbleEls = [];
      for (let i = 0; i < 10; i++) {
        const b = document.createElement('span');
        b.className = 'bubble';
        b.style.backgroundImage = `url(${this.bubbleImage})`;
        this.el['air-bubbles'].appendChild(b);
        this.bubbleEls.push(b);
      }
      this.updateHealth();
      this.updateAir();

      /* Barra rápida */
      this.hudSlots = [];
      for (let i = 0; i < 9; i++) {
        const slot = document.createElement('div');
        slot.className = 'hud-slot';
        slot.dataset.index = i;
        slot.innerHTML = '<img class="slot-icon" alt=""><span class="slot-count"></span>' +
          '<span class="slot-key">' + (i + 1) + '</span>';
        this.el.hotbar.appendChild(slot);
        this.hudSlots.push(slot);
      }
      this.renderHotbar();

      /* Mini FPS */
      this.fpsEl = document.createElement('div');
      this.fpsEl.id = 'fps-mini';
      this.fpsEl.className = 'fps-mini hidden';
      this.el.hud.appendChild(this.fpsEl);

      this.el['menu-version'].textContent = 'v' + VC.VERSION;
    }

    createSlotElement(container, index, containerName, extraClass = '') {
      const slot = document.createElement('div');
      slot.className = 'slot ' + extraClass;
      slot.dataset.container = containerName;
      slot.dataset.index = String(index);
      slot.innerHTML = '<img class="slot-icon" alt=""><span class="slot-count"></span>' +
        '<span class="slot-dur"><span></span></span>';
      container.appendChild(slot);
      return slot;
    }

    buildAllSlotGrids() {
      /* Inventario */
      for (let i = 0; i < 27; i++) {
        this.createSlotElement(this.el['inv-main-grid'], 9 + i, 'inv');
      }
      for (let i = 0; i < 9; i++) {
        this.createSlotElement(this.el['inv-hotbar-grid'], i, 'inv');
      }
      for (let i = 0; i < 4; i++) {
        this.createSlotElement(this.el['inv-craft-grid'], i, 'craft');
      }
      this.attachSlot(this.el['inv-craft-output'], 'output', -1);

      /* Mesa de trabajo */
      for (let i = 0; i < 9; i++) {
        this.createSlotElement(this.el['table-craft-grid'], i, 'craft');
      }
      this.attachSlot(this.el['table-craft-output'], 'output', -1);
      for (let i = 0; i < 27; i++) {
        this.createSlotElement(this.el['table-inv-main-grid'], 9 + i, 'inv');
      }
      for (let i = 0; i < 9; i++) {
        this.createSlotElement(this.el['table-inv-hotbar-grid'], i, 'inv');
      }

      /* Horno */
      this.attachSlot(this.el['furnace-input'], 'furnace', 0);
      this.attachSlot(this.el['furnace-fuel'], 'furnace', 1);
      this.attachSlot(this.el['furnace-output'], 'furnace', 2);
      for (let i = 0; i < 27; i++) {
        this.createSlotElement(this.el['furnace-inv-main-grid'], 9 + i, 'inv');
      }
      for (let i = 0; i < 9; i++) {
        this.createSlotElement(this.el['furnace-inv-hotbar-grid'], i, 'inv');
      }

      this.renderAllSlots();
    }

    attachSlot(el, containerName, index) {
      if (!el) return;
      el.classList.add('slot');
      el.dataset.container = containerName;
      el.dataset.index = String(index);
      el.innerHTML = '<img class="slot-icon" alt=""><span class="slot-count"></span>' +
        '<span class="slot-dur"><span></span></span>';
    }

    /* ---------------------------------------------------------------------
     * Iconos y slots
     * -------------------------------------------------------------------*/
    iconFor(id, size = 48) {
      if (!id || !this.game.textures) return 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
      try {
        return this.game.textures.iconFor(id, size);
      } catch (e) {
        return 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
      }
    }

    renderSlot(el, stack, options = {}) {
      if (!el) return;
      const icon = el.querySelector('.slot-icon');
      const count = el.querySelector('.slot-count');
      const dur = el.querySelector('.slot-dur');
      if (!stack || stack.count <= 0) {
        el.classList.add('empty');
        if (icon) icon.removeAttribute('src');
        if (count) count.textContent = '';
        if (dur) dur.style.display = 'none';
        el.title = '';
        return;
      }
      el.classList.remove('empty');
      if (icon) {
        icon.src = this.iconFor(stack.id, 48);
        icon.alt = VC.getItemDisplay(stack.id);
      }
      if (count) count.textContent = stack.count > 1 ? String(stack.count) : '';
      const def = VC.getItemDef(stack.id);
      if (dur) {
        if (def && def.tool && stack.damage) {
          const ratio = U.clamp(1 - stack.damage / def.tool.durability, 0, 1);
          dur.style.display = 'block';
          dur.firstElementChild.style.width = (ratio * 100) + '%';
          dur.firstElementChild.style.background = ratio < 0.25 ? '#d73b3b' :
            ratio < 0.55 ? '#e0b52f' : '#63d35b';
        } else {
          dur.style.display = 'none';
        }
      }
      el.title = '';
    }

    renderHotbar() {
      const inv = this.game.player ? this.game.player.inventory : null;
      for (let i = 0; i < 9; i++) {
        const el = this.hudSlots[i];
        const stack = inv ? inv.getSlot(i) : null;
        this.renderSlot(el, stack);
        el.classList.toggle('selected', inv ? inv.selected === i : i === 0);
      }
    }

    renderAllSlots() {
      this.renderPlayerInventoryGrids();
      this.renderCraftingSlots();
      this.renderFurnaceSlots();
    }

    renderPlayerInventoryGrids() {
      const player = this.game.player;
      if (!player) return;
      const inv = player.inventory;
      const containers = [
        ['inv-main-grid', 9, 27], ['inv-hotbar-grid', 0, 9],
        ['table-inv-main-grid', 9, 27], ['table-inv-hotbar-grid', 0, 9],
        ['furnace-inv-main-grid', 9, 27], ['furnace-inv-hotbar-grid', 0, 9]
      ];
      for (const [id, start, count] of containers) {
        const container = this.el[id];
        if (!container) continue;
        const slots = container.querySelectorAll('.slot');
        for (let i = 0; i < count; i++) {
          this.renderSlot(slots[i], inv.getSlot(start + i));
        }
      }
    }

    renderCraftingSlots() {
      const invSlots = this.el['inv-craft-grid'].querySelectorAll('.slot');
      for (let i = 0; i < 4; i++) {
        this.renderSlot(invSlots[i], this.invGrid.slots[i]);
      }
      this.renderCraftOutput('inventory');
      const tableSlots = this.el['table-craft-grid'].querySelectorAll('.slot');
      for (let i = 0; i < 9; i++) {
        this.renderSlot(tableSlots[i], this.tableGrid.slots[i]);
      }
      this.renderCraftOutput('crafting');
    }

    renderCraftOutput(screen) {
      const grid = screen === 'crafting' ? this.tableGrid : this.invGrid;
      const target = screen === 'crafting' ? this.el['table-craft-output'] : this.el['inv-craft-output'];
      const result = grid.getResult();
      this.renderSlot(target, result ? new VC.ItemStack(result.output.id, result.output.count) : null);
      const note = screen === 'crafting' ? this.el['table-craft-note'] : this.el['inv-craft-note'];
      if (note) {
        note.textContent = result
          ? 'Resultado: ' + VC.getItemDisplay(result.output.id)
          : (screen === 'crafting' ? 'La mesa permite recetas de hasta 3×3.' : 'Coloca objetos y obtén resultados.');
      }
    }

    renderFurnaceSlots() {
      const f = this.activeFurnace;
      if (!f) {
        this.renderSlot(this.el['furnace-input'], null);
        this.renderSlot(this.el['furnace-fuel'], null);
        this.renderSlot(this.el['furnace-output'], null);
        return;
      }
      this.renderSlot(this.el['furnace-input'], f.slots[0]);
      this.renderSlot(this.el['furnace-fuel'], f.slots[1]);
      this.renderSlot(this.el['furnace-output'], f.slots[2]);
    }

    /* ---------------------------------------------------------------------
     * Eventos
     * -------------------------------------------------------------------*/
    bindEvents() {
      const click = (id, fn) => {
        const el = this.el[id] || $(id);
        if (el) el.addEventListener('click', (e) => {
          if (this.game.sound) this.game.sound.playUIClick();
          fn(e);
        });
      };

      click('btn-continue', () => {
        if (this.game.hasSave()) this.game.continueGame();
      });
      click('btn-new', () => this.openNewWorld());
      click('btn-settings', () => this.openSettings('menu'));
      click('btn-help', () => this.openSubscreen('help', 'menu'));
      click('btn-credits', () => this.openSubscreen('credits', 'menu'));
      click('btn-random-seed', () => {
        this.el['world-seed'].value = String(Math.floor(Math.random() * 900000000) + 100000000);
      });
      click('btn-create-world', () => this.requestCreateWorld());
      click('btn-resume', () => this.resumeGame());
      click('btn-pause-settings', () => this.openSettings('pause'));
      click('btn-pause-help', () => this.openSubscreen('help', 'pause'));
      click('btn-save-quit', () => {
        this.game.saveAndQuit();
      });
      click('btn-death-title', () => {
        this.game.quitToTitle();
      });
      click('btn-respawn', () => {
        this.game.respawnPlayer();
      });
      click('btn-settings-reset', () => {
        this.game.resetSettings();
        this.populateSettings();
        this.toast('Ajustes restaurados', 'info');
      });
      click('btn-delete-save', () => {
        this.openConfirm('Borrar partida', 'Se eliminará el mundo y todo su progreso. Esta acción no se puede deshacer.', () => {
          this.game.deleteSave();
          this.refreshMenu();
          this.toast('Partida eliminada', 'info');
        });
      });
      click('btn-import-textures', () => {
        if (this.game.texturePackBusy) return;
        this.el['texture-pack-input'].click();
      });
      click('btn-reset-textures', () => {
        if (this.game.texturePackBusy) return;
        this.game.resetTexturePack();
      });
      this.el['texture-pack-input'].addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        e.target.value = '';
        if (file) await this.game.importTexturePack(file);
      });
      click('confirm-cancel', () => this.closeConfirm());
      click('confirm-ok', () => {
        const cb = this.confirmCallback;
        this.closeConfirm();
        if (cb) cb();
      });

      /* Cerrar pantallas con la X o con botones data-close */
      $$('[data-close]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.game.sound) this.game.sound.playUIClick();
          const target = btn.dataset.close;
          if (target === 'inventory' || target === 'crafting' || target === 'furnace') {
            this.closeContainerToGame();
          } else if (target === 'settings') {
            this.returnFromSubscreen();
          } else if (target === 'help' || target === 'credits') {
            this.returnFromSubscreen();
          } else if (target === 'newworld') {
            this.returnFromSubscreen();
          }
        });
      });

      /* Elección de modo/tipo de mundo */
      const setupChoices = (containerId) => {
        const container = this.el[containerId];
        if (!container) return;
        container.addEventListener('change', () => {
          $$('.choice', container).forEach((choice) => {
            choice.classList.toggle('selected', choice.querySelector('input').checked);
          });
        });
      };
      setupChoices('gamemode-choices');
      setupChoices('worldtype-choices');

      /* Ajustes: sliders */
      const range = (id, labelId, format = (v) => v) => {
        const input = this.el[id];
        if (!input) return;
        input.addEventListener('input', () => {
          const value = Number(input.value);
          if (this.el[labelId]) this.el[labelId].textContent = format(value);
          this.applySettingFromInput(id, value);
        });
      };
      range('set-render', 'val-render');
      range('set-pixel', 'val-pixel', (v) => Number(v).toFixed(1));
      range('set-fov', 'val-fov');
      range('set-sens', 'val-sens', (v) => Math.round(v * 100));
      range('set-volume', 'val-volume', (v) => Math.round(v * 100));
      range('set-music', 'val-music', (v) => Math.round(v * 100));

      const check = (id, key) => {
        const input = this.el[id];
        if (!input) return;
        input.addEventListener('change', () => {
          this.game.settings[key] = input.checked;
          this.game.applySettings();
        });
      };
      check('set-clouds', 'clouds');
      check('set-fps', 'showFps');
      check('set-invert', 'invertY');
      check('set-autojump', 'autoJump');

      /* Slots: delegación sobre las pantallas */
      const screens = ['screen-inventory', 'screen-crafting', 'screen-furnace'];
      for (const id of screens) {
        const el = this.el[id];
        if (!el) continue;
        el.addEventListener('mousedown', (e) => this.onScreenMouseDown(e));
        el.addEventListener('contextmenu', (e) => e.preventDefault());
      }

      /* Pestañas */
      const tab = (id, callback) => {
        const el = this.el[id];
        if (el) el.addEventListener('click', () => { this.game.sound.playUIClick(); callback(); });
      };
      tab('inv-tab-craft', () => this.switchTab('inventory', 'craft'));
      tab('inv-tab-recipes', () => this.switchTab('inventory', 'recipes'));
      tab('table-tab-craft', () => this.switchTab('crafting', 'craft'));
      tab('table-tab-recipes', () => this.switchTab('crafting', 'recipes'));

      /* Búsqueda de recetas */
      this.el['recipe-search'].addEventListener('input', () => {
        this.recipeSearch = this.el['recipe-search'].value.toLowerCase();
        this.renderRecipeBook('inventory');
      });
      this.el['table-recipe-search'].addEventListener('input', () => {
        this.tableRecipeSearch = this.el['table-recipe-search'].value.toLowerCase();
        this.renderRecipeBook('crafting');
      });
      this.el['recipe-only-craftable'].addEventListener('change', () => {
        this.recipeOnlyCraftable = this.el['recipe-only-craftable'].checked;
        this.renderRecipeBook('inventory');
      });
      this.el['table-recipe-only-craftable'].addEventListener('change', () => {
        this.tableOnlyCraftable = this.el['table-recipe-only-craftable'].checked;
        this.renderRecipeBook('crafting');
      });

      this.el['recipe-grid'].addEventListener('click', (e) => {
        const entry = e.target.closest('[data-recipe-id]');
        if (!entry) return;
        this.selectedRecipe = entry.dataset.recipeId;
        this.renderRecipeDetail('inventory');
      });
      this.el['table-recipe-grid'].addEventListener('click', (e) => {
        const entry = e.target.closest('[data-recipe-id]');
        if (!entry) return;
        this.selectedTableRecipe = entry.dataset.recipeId;
        this.renderRecipeDetail('crafting');
      });
      this.el['recipe-detail'].addEventListener('click', (e) => {
        if (e.target.closest('[data-fill-recipe]')) {
          this.fillRecipeFromBook('inventory');
        }
      });
      this.el['table-recipe-detail'].addEventListener('click', (e) => {
        if (e.target.closest('[data-fill-recipe]')) {
          this.fillRecipeFromBook('crafting');
        }
      });

      /* Cursor / tooltip */
      document.addEventListener('mousemove', (e) => {
        this.mouseX = e.clientX;
        this.mouseY = e.clientY;
        this.positionCursor();
        this.positionTooltip();
      });
      document.addEventListener('mouseover', (e) => {
        const slot = e.target.closest('.slot');
        if (slot) this.showTooltipFromSlot(slot);
        else this.hideTooltip();
      });
      document.addEventListener('mouseout', (e) => {
        if (e.target.closest('.slot')) this.hideTooltip();
      });

      /* Overlay de clic */
      this.el['click-to-play'].addEventListener('click', () => {
        this.game.requestPointerLock();
      });

      /* Chat */
      this.el['chat-input'].addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          this.sendChat();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          this.closeChat();
        }
      });

      /* Teclado de pantallas */
      document.addEventListener('keydown', (e) => this.onKeyDown(e));
    }

    onKeyDown(e) {
      if (this.chatOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!$('screen-confirm').classList.contains('hidden')) {
          this.closeConfirm();
          return;
        }
        this.handleEscape();
        return;
      }
      if (this.currentScreen !== 'none') return;
      const key = e.code;
      if (key === 'KeyE') {
        e.preventDefault();
        this.toggleInventory();
      } else if (key === 'F3') {
        e.preventDefault();
        this.toggleDebug();
      } else if (key === 'KeyT' || key === 'Slash') {
        e.preventDefault();
        this.openChat(key === 'Slash' ? '/' : '');
      } else if (/^Digit[1-9]$/.test(key)) {
        const index = Number(key.slice(5)) - 1;
        if (this.game.player) this.game.player.setSelectedSlot(index);
        this.onSelectionChanged();
      }
    }

    handleEscape() {
      if (this.currentScreen === 'none') {
        if (this.game.isPlaying()) this.openPause();
        return;
      }
      if (this.currentScreen === 'inventory' ||
          this.currentScreen === 'crafting' ||
          this.currentScreen === 'furnace') {
        this.closeContainerToGame();
      } else if (this.currentScreen === 'pause') {
        this.resumeGame();
      } else if (this.currentScreen === 'settings' ||
                 this.currentScreen === 'help' ||
                 this.currentScreen === 'credits' ||
                 this.currentScreen === 'newworld') {
        this.returnFromSubscreen();
      }
    }

    /* ---------------------------------------------------------------------
     * Pantallas
     * -------------------------------------------------------------------*/
    setScreen(name, remember = true) {
      if (remember) this.previousScreen = this.currentScreen === name ? this.previousScreen : this.currentScreen;
      this.currentScreen = name;
      $$('.screen').forEach((screen) => screen.classList.add('hidden'));
      if (name !== 'none') {
        const el = $('screen-' + name);
        if (el) el.classList.remove('hidden');
      }
      document.body.dataset.screen = name;
      const playing = name === 'none';
      this.el.hud.classList.toggle('hidden', !playing);
      if (!playing) {
        this.hideTooltip();
        if (this.cursor) {
          this.returnCursorToPlayer();
        }
        this.game.exitPointerLock();
      }
      if (name === 'menu') {
        if (this.menuBackground) this.menuBackground.start();
      } else if (this.menuBackground) {
        this.menuBackground.stop();
      }
      if (name === 'none') {
        this.closeChat(false);
        this.renderHotbar();
        this.updateHealth();
        this.updateAir();
        this.updateHeldItem(true);
      }
      if (name === 'menu') this.el['click-to-play'].classList.add('hidden');
      if (this.game.onUIChanged) this.game.onUIChanged(name);
    }

    showMenu() {
      this.closeContainer();
      this.closeChat(false);
      this.currentScreen = 'menu';
      this.previousScreen = null;
      this.setScreen('menu', false);
      this.refreshMenu();
      this.updateObjectivesPanel();
      document.body.classList.remove('in-game');
    }

    showLoading(info = {}) {
      this.currentScreen = 'loading';
      this.previousScreen = null;
      this.setScreen('loading', false);
      this.setLoadingProgress(0, 'Preparando el mundo…');
      this.el['loading-seed'].textContent = info.seed !== undefined ? 'Semilla: ' + info.seed : '';
      this.el['loading-tip'].textContent = 'Consejo: ' + TIPS[Math.floor(Math.random() * TIPS.length)];
      this.el['loading-facts'].textContent = 'Generando terreno, cuevas, biomas y luz…';
    }

    setLoadingProgress(progress, status) {
      this.el['loading-bar'].style.width = Math.round(U.clamp(progress, 0, 1) * 100) + '%';
      if (status) this.el['loading-status'].textContent = status;
    }

    startPlaying() {
      this.currentScreen = 'none';
      this.previousScreen = null;
      this.setScreen('none', false);
      document.body.classList.add('in-game');
      this.el['click-to-play'].classList.add('hidden');
      this.renderHotbar();
      this.updateHealth();
      this.updateAir();
      this.updateHeldItem(true);
      this.renderAllSlots();
      this.closeConfirm();
      if (this.game.sound) this.game.sound.resume();
      this.game.requestPointerLock();
    }

    openPause() {
      if (!this.game.isPlaying() || this.game.player.dead) return;
      this.setScreen('pause');
      this.el['pause-world-name'].textContent = this.game.world.name || 'Mundo';
      const stats = this.game.getPauseStats();
      this.el['pause-stats'].innerHTML =
        'Día <b>' + stats.day + '</b> · ' + stats.time + '<br>' +
        'Bloques minados <b>' + stats.mined + '</b> · colocados <b>' + stats.placed + '</b><br>' +
        'Criaturas derrotadas <b>' + stats.kills + '</b> · distancia <b>' + stats.distance + '</b>';
    }

    resumeGame() {
      if (this.currentScreen !== 'pause') return;
      this.game.requestPointerLock();
      this.startPlaying();
    }

    openSubscreen(name, from) {
      this.previousScreen = from || this.currentScreen;
      this.setScreen(name, false);
    }

    openSettings(from) {
      this.settingsReturn = from || this.currentScreen || 'menu';
      this.populateSettings();
      this.previousScreen = this.settingsReturn;
      this.setScreen('settings', false);
    }

    returnFromSubscreen() {
      const target = this.previousScreen || 'menu';
      if (target === 'none') {
        this.startPlaying();
      } else if (target === 'pause') {
        this.previousScreen = null;
        this.setScreen('pause', false);
      } else if (target === 'inventory' || target === 'crafting' || target === 'furnace') {
        this.setScreen(target, false);
      } else {
        this.previousScreen = null;
        this.setScreen('menu', false);
        this.refreshMenu();
        if (target !== 'menu') {
          this.toast('Ajustes aplicados', 'info');
        }
      }
      this.game.saveSettings();
    }

    openNewWorld() {
      this.previousScreen = 'menu';
      this.el['world-name'].value = 'Mi mundo';
      this.el['world-seed'].value = '';
      const survival = document.querySelector('input[name="gamemode"][value="survival"]');
      const normal = document.querySelector('input[name="worldtype"][value="normal"]');
      if (survival) survival.checked = true;
      if (normal) normal.checked = true;
      $$('.choice').forEach((choice) => choice.classList.toggle('selected', choice.querySelector('input').checked));
      this.el['overwrite-notice'].classList.toggle('hidden', !this.game.hasSave());
      this.setScreen('newworld', false);
    }

    requestCreateWorld() {
      const name = this.el['world-name'].value.trim() || 'Mi mundo';
      const seed = this.el['world-seed'].value.trim();
      const mode = document.querySelector('input[name="gamemode"]:checked')?.value || 'survival';
      const type = document.querySelector('input[name="worldtype"]:checked')?.value || 'normal';
      const create = () => this.game.createWorld({ name, seed, gameMode: mode, type });
      if (this.game.hasSave()) {
        this.openConfirm('Crear mundo nuevo', 'Se reemplazará la partida guardada actual. ¿Continuar?', create);
      } else {
        create();
      }
    }

    showDeath(message) {
      this.currentScreen = 'death';
      this.setScreen('death', false);
      this.el['death-msg'].textContent = message || 'La oscuridad te alcanzó.';
      const stats = this.game.getDeathStats();
      this.el['death-stats'].innerHTML =
        'Día <b>' + stats.day + '</b> · Bloques minados <b>' + stats.mined + '</b><br>' +
        'Criaturas derrotadas <b>' + stats.kills + '</b> · Distancia <b>' + stats.distance + '</b>';
    }

    showClickToPlay(show) {
      this.el['click-to-play'].classList.toggle('hidden', !show);
    }

    /* ---------------------------------------------------------------------
     * Confirmación
     * -------------------------------------------------------------------*/
    openConfirm(title, message, callback) {
      this.confirmCallback = callback;
      this.el['confirm-title'].textContent = title;
      this.el['confirm-message'].textContent = message;
      $('screen-confirm').classList.remove('hidden');
    }

    closeConfirm() {
      $('screen-confirm').classList.add('hidden');
      this.confirmCallback = null;
    }

    /* ---------------------------------------------------------------------
     * Menú
     * -------------------------------------------------------------------*/
    refreshMenu() {
      const info = this.game.getSaveInfo();
      const cont = this.el['btn-continue'];
      if (info) {
        cont.disabled = false;
        this.el['menu-save-info'].textContent =
          info.name + ' · ' + (info.gameMode === 'creative' ? 'Creativo' : 'Supervivencia') +
          ' · Día ' + (info.day || 1);
      } else {
        cont.disabled = true;
        this.el['menu-save-info'].textContent = 'Sin partida guardada';
      }
      this.el['menu-version'].textContent = 'v' + VC.VERSION + ' · HTML5 / WebGL';
    }

    /* ---------------------------------------------------------------------
     * Ajustes
     * -------------------------------------------------------------------*/
    populateSettings() {
      const s = this.game.settings;
      this.el['set-render'].value = s.renderDistance;
      this.el['set-pixel'].value = s.pixelRatio;
      this.el['set-fov'].value = s.fov;
      this.el['set-sens'].value = Math.round(s.sensitivity * 100);
      this.el['set-volume'].value = Math.round(s.volume * 100);
      this.el['set-music'].value = Math.round(s.music * 100);
      this.el['set-clouds'].checked = s.clouds;
      this.el['set-fps'].checked = s.showFps;
      this.el['set-invert'].checked = s.invertY;
      this.el['set-autojump'].checked = s.autoJump;
      this.el['val-render'].textContent = s.renderDistance;
      this.el['val-pixel'].textContent = Number(s.pixelRatio).toFixed(1);
      this.el['val-fov'].textContent = s.fov;
      this.el['val-sens'].textContent = Math.round(s.sensitivity * 100);
      this.el['val-volume'].textContent = Math.round(s.volume * 100);
      this.el['val-music'].textContent = Math.round(s.music * 100);
      this.refreshTexturePackStatus();
    }

    /* ---------------------------------------------------------------------
     * Estado de los paquetes de texturas
     * -------------------------------------------------------------------*/
    refreshTexturePackStatus(info = null) {
      if (!this.el['texture-pack-status']) return;
      const pack = info || (this.game.textures && this.game.textures.packInfo);
      const reset = this.el['btn-reset-textures'];
      if (pack) {
        this.el['texture-pack-status'].innerHTML =
          '<b>' + U.escapeHtml(pack.name) + '</b> · ' + U.escapeHtml(pack.type) +
          '<br><span class="muted">' + pack.matched + '/' + pack.total +
          ' texturas adaptadas' + (pack.environment ? ' · ' + pack.environment + ' de entorno' : '') +
          (pack.errors ? ' · ' + pack.errors + ' avisos' : '') + '</span>';
        if (reset) reset.disabled = false;
      } else {
        this.el['texture-pack-status'].textContent = 'Texturas generadas por código (sin paquetes externos)';
        if (reset) reset.disabled = true;
      }
    }

    setTexturePackBusy(busy) {
      this.game.texturePackBusy = busy;
      const importBtn = this.el['btn-import-textures'];
      const resetBtn = this.el['btn-reset-textures'];
      if (importBtn) importBtn.disabled = busy;
      if (resetBtn) resetBtn.disabled = busy || !this.game.textures.packInfo;
      if (busy) {
        this.el['texture-pack-status'].textContent = 'Importando paquete…';
      } else {
        this.refreshTexturePackStatus();
      }
    }

    setTexturePackProgress(progress) {
      if (!this.el['texture-pack-status']) return;
      this.el['texture-pack-status'].innerHTML =
        'Importando… <span class="muted">' + Math.round(U.clamp(progress, 0, 1) * 100) + '%</span>';
    }

    applySettingFromInput(id, value) {
      const s = this.game.settings;
      switch (id) {
        case 'set-render': s.renderDistance = value; break;
        case 'set-pixel': s.pixelRatio = value; break;
        case 'set-fov': s.fov = value; break;
        case 'set-sens': s.sensitivity = value / 100; break;
        case 'set-volume': s.volume = value / 100; break;
        case 'set-music': s.music = value / 100; break;
      }
      this.game.applySettings();
    }

    /* ---------------------------------------------------------------------
     * Inventario / contenedores
     * -------------------------------------------------------------------*/
    toggleInventory() {
      if (this.currentScreen === 'inventory') {
        this.closeContainerToGame();
      } else if (this.currentScreen === 'none') {
        this.openInventory();
      } else if (this.currentScreen === 'crafting' || this.currentScreen === 'furnace') {
        this.closeContainerToGame();
      }
    }

    openInventory() {
      if (this.currentScreen !== 'none' || !this.game.isPlaying()) return;
      this.invGrid = new VC.CraftingGrid(2);
      this.activeFurnace = null;
      this.activeScreen = 'inventory';
      this.invBookTab = 'craft';
      this.selectedRecipe = null;
      this.setScreen('inventory');
      this.switchTab('inventory', 'craft');
      this.renderAllSlots();
      this.game.sound.playUIOpen();
    }

    openCraftingTable() {
      if (this.currentScreen !== 'none' || !this.game.isPlaying()) return;
      this.tableGrid = new VC.CraftingGrid(3);
      this.activeFurnace = null;
      this.activeScreen = 'crafting';
      this.tableBookTab = 'craft';
      this.selectedTableRecipe = null;
      this.setScreen('crafting');
      this.switchTab('crafting', 'craft');
      this.renderAllSlots();
      this.game.sound.playUIOpen();
    }

    openFurnace(furnace) {
      if (this.currentScreen !== 'none' || !this.game.isPlaying()) return;
      this.activeFurnace = furnace;
      this.activeScreen = 'furnace';
      this.lastFurnaceSignature = '';
      this.setScreen('furnace');
      this.renderAllSlots();
      this.updateFurnaceLive(true);
      this.game.sound.playUIOpen();
    }

    closeContainer() {
      const player = this.game.player;
      if (!player) return;
      if (this.cursor) this.returnCursorToPlayer();
      if (this.currentScreen === 'inventory') {
        this.returnGrid(this.invGrid);
      } else if (this.currentScreen === 'crafting') {
        this.returnGrid(this.tableGrid);
      }
      this.invGrid = new VC.CraftingGrid(2);
      this.tableGrid = new VC.CraftingGrid(3);
      this.activeFurnace = null;
      this.activeScreen = null;
      this.renderAllSlots();
      this.updateHotbar();
    }

    returnGrid(grid) {
      const player = this.game.player;
      for (let i = 0; i < grid.slots.length; i++) {
        const stack = grid.slots[i];
        if (!stack) continue;
        const leftover = player.inventory.addStack(stack);
        if (leftover > 0) {
          this.game.entities.spawnItem(
            stack.id, leftover,
            this.game.player.pos[0], this.game.player.pos[1] + 1.2, this.game.player.pos[2],
            (Math.random() - 0.5) * 1.5, 1.5, (Math.random() - 0.5) * 1.5
          );
        }
        grid.slots[i] = null;
      }
      this.updateHotbar();
    }

    returnCursorToPlayer() {
      if (!this.cursor) return;
      const leftover = this.game.player.inventory.addStack(this.cursor);
      if (leftover > 0) {
        this.game.entities.spawnItem(
          this.cursor.id, leftover,
          this.game.player.pos[0], this.game.player.pos[1] + 1.2, this.game.player.pos[2],
          0, 1.2, 0
        );
      }
      this.cursor = null;
      this.updateCursorElement();
    }

    closeContainerToGame() {
      this.closeContainer();
      this.startPlaying();
    }

    switchTab(screen, tab) {
      if (screen === 'inventory') {
        this.invBookTab = tab;
        this.el['inventory-craft-view'].classList.toggle('hidden', tab !== 'craft');
        this.el['inventory-recipes-view'].classList.toggle('hidden', tab !== 'recipes');
        this.el['inv-tab-craft'].classList.toggle('active', tab === 'craft');
        this.el['inv-tab-recipes'].classList.toggle('active', tab === 'recipes');
        if (tab === 'recipes') this.renderRecipeBook('inventory');
      } else {
        this.tableBookTab = tab;
        this.el['table-craft-view'].classList.toggle('hidden', tab !== 'craft');
        this.el['table-recipes-view'].classList.toggle('hidden', tab !== 'recipes');
        this.el['table-tab-craft'].classList.toggle('active', tab === 'craft');
        this.el['table-tab-recipes'].classList.toggle('active', tab === 'recipes');
        if (tab === 'recipes') this.renderRecipeBook('crafting');
      }
      this.refreshContainer();
    }

    getActiveGrid() {
      if (this.currentScreen === 'inventory') return this.invGrid;
      if (this.currentScreen === 'crafting') return this.tableGrid;
      return null;
    }

    getActiveGridSize() {
      return this.currentScreen === 'crafting' ? 3 : 2;
    }

    getSlotStack(container, index) {
      if (container === 'inv') return this.game.player.inventory.getSlot(Number(index));
      if (container === 'craft') {
        const grid = this.getActiveGrid();
        return grid ? grid.slots[Number(index)] : null;
      }
      if (container === 'furnace') {
        if (!this.activeFurnace) return null;
        return this.activeFurnace.slots[Number(index)];
      }
      return null;
    }

    setSlotStack(container, index, stack) {
      if (container === 'inv') {
        this.game.player.inventory.setSlot(Number(index), stack);
      } else if (container === 'craft') {
        const grid = this.getActiveGrid();
        if (grid) grid.setSlot(Number(index), stack);
      } else if (container === 'furnace') {
        if (!this.activeFurnace) return;
        this.activeFurnace.slots[Number(index)] = stack;
      }
      this.updateHotbar();
    }

    onScreenMouseDown(e) {
      if (this.currentScreen === 'none') return;
      if (e.target.closest('#cursor-stack')) return;
      if (e.button !== 0 && e.button !== 2) return;
      const slotEl = e.target.closest('.slot');
      if (slotEl) {
        e.preventDefault();
        this.handleSlotClick(slotEl, e.button, e.shiftKey);
        return;
      }
      /* Clic fuera de un slot: devolver el objeto flotante al inventario. */
      if (this.cursor && !e.target.closest('.panel')) {
        this.returnCursorToPlayer();
        this.refreshContainer();
      }
    }

    handleSlotClick(el, button, shift) {
      const container = el.dataset.container;
      const index = Number(el.dataset.index);
      if (!this.game.player) return;
      const player = this.game.player;
      const inv = player.inventory;
      const right = button === 2;

      if (container === 'output') {
        this.takeCraftOutput(shift);
        return;
      }

      if (shift) {
        if (container === 'inv') {
          if (this.currentScreen === 'furnace') {
            this.quickMoveToFurnace(index);
          } else {
            if (index < VC.HOTBAR_SIZE) inv.quickMove(index, VC.HOTBAR_SIZE, VC.INVENTORY_SIZE);
            else inv.quickMove(index, 0, VC.HOTBAR_SIZE);
          }
        } else if (container === 'craft') {
          const grid = this.getActiveGrid();
          const stack = grid.slots[index];
          if (stack) {
            const leftover = inv.addStack(stack);
            if (leftover <= 0) grid.slots[index] = null;
            else stack.count = leftover;
            this.game.sound.playPickup();
          }
        } else if (container === 'furnace') {
          const stack = this.activeFurnace ? this.activeFurnace.slots[index] : null;
          if (stack) {
            const leftover = inv.addStack(stack);
            if (leftover <= 0) this.activeFurnace.slots[index] = null;
            else stack.count = leftover;
            this.game.sound.playPickup();
          }
        }
        this.afterContainerChange();
        return;
      }

      const stack = this.getStackFromSlotElement(el);
      const isOutputFurnace = container === 'furnace' && index === 2;

      if (isOutputFurnace) {
        if (!this.activeFurnace) return;
        const out = this.activeFurnace.slots[2];
        if (!out) return;
        if (!this.cursor) {
          this.cursor = out;
          this.activeFurnace.slots[2] = null;
        } else if (this.cursor.canMerge(out)) {
          const space = this.cursor.maxStack - this.cursor.count;
          if (space <= 0) return;
          const move = Math.min(space, out.count);
          this.cursor.count += move;
          out.count -= move;
          if (out.count <= 0) this.activeFurnace.slots[2] = null;
        } else {
          return;
        }
        this.game.sound.playPickup();
        this.afterContainerChange();
        return;
      }

      /* Slot normal */
      if (!this.cursor) {
        if (!stack) return;
        const take = right ? Math.ceil(stack.count / 2) : stack.count;
        const picked = stack.clone();
        picked.count = take;
        stack.count -= take;
        if (stack.count <= 0) {
          this.setSlotStack(container, index, null);
        } else {
          this.setSlotStack(container, index, stack);
        }
        this.cursor = picked;
      } else {
        if (!stack) {
          const amount = right ? 1 : this.cursor.count;
          const moved = this.cursor.clone();
          moved.count = amount;
          this.setSlotStack(container, index, moved);
          this.cursor.count -= amount;
          if (this.cursor.count <= 0) this.cursor = null;
        } else if (this.cursor.canMerge(stack)) {
          const space = stack.maxStack - stack.count;
          if (space <= 0) return;
          const amount = right ? 1 : space;
          const move = Math.min(space, amount, this.cursor.count);
          stack.count += move;
          this.cursor.count -= move;
          if (this.cursor.count <= 0) this.cursor = null;
          this.setSlotStack(container, index, stack);
        } else if (!right) {
          this.setSlotStack(container, index, this.cursor);
          this.cursor = stack;
        } else {
          return;
        }
      }
      this.afterContainerChange();
    }

    getStackFromSlotElement(el) {
      if (el.classList.contains('output-slot')) {
        if (this.currentScreen === 'furnace') {
          return this.activeFurnace ? this.activeFurnace.slots[2] : null;
        }
        const result = this.getActiveGrid() ? this.getActiveGrid().getResult() : null;
        return result ? new VC.ItemStack(result.output.id, result.output.count) : null;
      }
      return this.getSlotStack(el.dataset.container, Number(el.dataset.index));
    }

    afterContainerChange() {
      this.refreshContainer();
      this.updateHotbar();
      this.updateCursorElement();
      this.renderCraftingSlots();
      this.renderFurnaceSlots();
      if (this.currentScreen === 'inventory' || this.currentScreen === 'crafting') {
        this.renderRecipeBook(this.currentScreen);
      }
    }

    refreshContainer() {
      if (this.currentScreen === 'inventory' || this.currentScreen === 'crafting') {
        this.renderPlayerInventoryGrids();
        this.renderCraftingSlots();
      } else if (this.currentScreen === 'furnace') {
        this.renderPlayerInventoryGrids();
        this.renderFurnaceSlots();
        this.updateFurnaceLive(true);
      }
      this.updateCursorElement();
    }

    updateHotbar() {
      this.renderHotbar();
      this.updateHeldItem(true);
      if (this.currentScreen !== 'none' && this.currentScreen !== 'death') {
        this.renderPlayerInventoryGrids();
      }
    }

    updateCursorElement() {
      if (!this.el['cursor-stack']) return;
      if (!this.cursor || this.currentScreen === 'none') {
        this.el['cursor-stack'].classList.add('hidden');
        return;
      }
      const def = VC.getItemDef(this.cursor.id);
      this.el['cursor-stack'].classList.remove('hidden');
      this.el['cursor-stack'].innerHTML =
        '<img src="' + this.iconFor(this.cursor.id, 48) + '" alt="">' +
        (this.cursor.count > 1 ? '<span>' + this.cursor.count + '</span>' : '');
      this.positionCursor();
    }

    positionCursor() {
      const el = this.el['cursor-stack'];
      if (!el) return;
      el.style.left = this.mouseX + 'px';
      el.style.top = this.mouseY + 'px';
    }

    /* ---------------------------------------------------------------------
     * Crafteo
     * -------------------------------------------------------------------*/
    inventoryCanAccept(stack) {
      const inv = this.game.player.inventory;
      if (!stack) return true;
      const max = stack.maxStack;
      let space = 0;
      for (const slot of inv.slots) {
        if (!slot) space += max;
        else if (slot.canMerge(stack)) space += Math.max(0, max - slot.count);
        if (space >= stack.count) return true;
      }
      return space >= stack.count;
    }

    takeCraftOutput(shift) {
      const grid = this.getActiveGrid();
      if (!grid) return;
      let crafted = 0;
      const limit = shift ? 64 : 1;
      while (crafted < limit) {
        const result = grid.getResult();
        if (!result) break;
        const out = new VC.ItemStack(result.output.id, result.output.count);
        if (shift) {
          if (!this.inventoryCanAccept(out)) break;
          const leftover = this.game.player.inventory.addStack(out);
          if (leftover > 0) break;
          grid.consumeOneOfEach();
        } else {
          if (!this.cursor) {
            this.cursor = out;
          } else if (this.cursor.canMerge(out) &&
                     this.cursor.count + out.count <= this.cursor.maxStack) {
            this.cursor.count += out.count;
          } else {
            this.toast('El cursor no puede aceptar el resultado', 'error');
            break;
          }
          grid.consumeOneOfEach();
        }
        crafted++;
        this.notifyItemCrafted(out.id);
        if (this.game.stats) this.game.stats.itemsCrafted = (this.game.stats.itemsCrafted || 0) + 1;
      }
      if (crafted > 0) {
        this.game.sound.playCraft();
        this.game.ui.updateHotbar();
        this.afterContainerChange();
      }
    }

    notifyItemCrafted(id) {
      if (id.endsWith('_planks')) this.markObjective('planks');
      if (id === 'crafting_table') this.markObjective('table');
      if (id.endsWith('_pickaxe')) this.markObjective('pickaxe');
      if (id === 'furnace') this.markObjective('stone');
    }

    /* ---------------------------------------------------------------------
     * Libro de recetas
     * -------------------------------------------------------------------*/
    renderRecipeBook(screen) {
      const size = screen === 'crafting' ? 3 : 2;
      const gridEl = screen === 'crafting' ? this.el['table-recipe-grid'] : this.el['recipe-grid'];
      const search = (screen === 'crafting' ? this.tableRecipeSearch : this.recipeSearch).trim();
      const onlyCraftable = screen === 'crafting' ? this.tableOnlyCraftable : this.recipeOnlyCraftable;
      const selected = screen === 'crafting' ? this.selectedTableRecipe : this.selectedRecipe;
      const inv = this.game.player ? this.game.player.inventory : null;

      let recipes = VC.recipesForGridSize(size);
      if (search) {
        recipes = recipes.filter((r) => {
          const hay = (r.name + ' ' + r.category + ' ' + r.id + ' ' +
            VC.recipeSummary(r)).toLowerCase();
          return hay.includes(search);
        });
      }
      if (onlyCraftable && inv) {
        recipes = recipes.filter((r) => VC.inventoryHasRecipe(inv, r));
      }
      recipes.sort((a, b) => {
        const ca = VC.recipeCategories().indexOf(a.category);
        const cb = VC.recipeCategories().indexOf(b.category);
        if (ca !== cb) return ca - cb;
        return a.name.localeCompare(b.name, 'es');
      });

      gridEl.innerHTML = '';
      if (recipes.length === 0) {
        gridEl.innerHTML = '<div class="recipe-empty">No hay recetas que coincidan.</div>';
      } else {
        for (const recipe of recipes) {
          const canCraft = inv ? VC.inventoryHasRecipe(inv, recipe) : false;
          const btn = document.createElement('button');
          btn.className = 'recipe-entry' + (canCraft ? ' craftable' : ' missing') +
            (selected === recipe.id ? ' selected' : '');
          btn.dataset.recipeId = recipe.id;
          btn.title = recipe.name;
          btn.innerHTML =
            '<img src="' + this.iconFor(recipe.result.id, 40) + '" alt="">' +
            '<span class="recipe-count">' + recipe.result.count + '</span>' +
            '<span class="recipe-name">' + U.escapeHtml(recipe.name) + '</span>';
          gridEl.appendChild(btn);
        }
      }
      if (screen === 'crafting') this.selectedTableRecipe = selected;
      else this.selectedRecipe = selected;
      this.renderRecipeDetail(screen);
    }

    renderRecipeDetail(screen) {
      const detailEl = screen === 'crafting' ? this.el['table-recipe-detail'] : this.el['recipe-detail'];
      const recipeId = screen === 'crafting' ? this.selectedTableRecipe : this.selectedRecipe;
      const recipe = recipeId ? VC.RECIPE_BY_ID.get(recipeId) : null;
      if (!recipe) {
        detailEl.innerHTML = '<div class="recipe-detail-empty">Elige una receta</div>';
        return;
      }
      const inv = this.game.player ? this.game.player.inventory : null;
      const canCraft = inv ? VC.inventoryHasRecipe(inv, recipe) : false;
      const requirements = VC.recipeIngredientCounts(recipe);
      const ingHtml = requirements.map((req) => {
        return '<div class="recipe-ing">' +
          '<img src="' + this.iconFor(req.ingredient.ids[0], 32) + '" alt="">' +
          '<span>' + req.count + '× ' + U.escapeHtml(req.ingredient.label) + '</span>' +
          '</div>';
      }).join('');
      let patternHtml = '';
      if (recipe.type === 'shaped') {
        patternHtml = '<div class="mini-pattern" style="grid-template-columns:repeat(' + recipe.width + ',1fr)">';
        for (const row of recipe.pattern) {
          for (const ch of row) {
            if (ch === ' ') {
              patternHtml += '<div class="mini-cell empty"></div>';
            } else {
              const ing = recipe.key[ch];
              patternHtml += '<div class="mini-cell"><img src="' +
                this.iconFor(ing.ids[0], 24) + '" alt=""></div>';
            }
          }
        }
        patternHtml += '</div>';
      }
      detailEl.innerHTML =
        '<div class="recipe-detail-title">' +
        '<img src="' + this.iconFor(recipe.result.id, 48) + '" alt="">' +
        '<div><b>' + U.escapeHtml(recipe.name) + '</b><small>' + U.escapeHtml(recipe.category) + '</small></div>' +
        '</div>' +
        patternHtml +
        '<div class="recipe-ingredients">' + ingHtml + '</div>' +
        (recipe.note ? '<div class="recipe-note">' + U.escapeHtml(recipe.note) + '</div>' : '') +
        '<button class="mc-btn tiny recipe-fill" data-fill-recipe="' + recipe.id + '"' +
        (!canCraft ? ' disabled' : '') + '>' +
        (canCraft ? 'Colocar ingredientes' : 'Faltan materiales') + '</button>';
    }

    fillRecipeFromBook(screen) {
      const recipeId = screen === 'crafting' ? this.selectedTableRecipe : this.selectedRecipe;
      const recipe = recipeId ? VC.RECIPE_BY_ID.get(recipeId) : null;
      if (!recipe) return;
      const size = screen === 'crafting' ? 3 : 2;
      if (recipe.type === 'shaped' && (recipe.width > size || recipe.height > size)) {
        this.toast('Esta receta necesita una mesa de trabajo', 'error');
        return;
      }
      const inv = this.game.player.inventory;
      if (!VC.inventoryHasRecipe(inv, recipe)) {
        this.toast('Faltan materiales', 'error');
        return;
      }
      const grid = screen === 'crafting' ? this.tableGrid : this.invGrid;
      /* Devuelve lo que ya estuviera en la cuadrícula. */
      for (let i = 0; i < grid.slots.length; i++) {
        if (grid.slots[i]) {
          const leftover = inv.addStack(grid.slots[i]);
          if (leftover > 0) grid.slots[i].count = leftover;
          else grid.slots[i] = null;
        }
      }
      const placements = VC.recipePlacement(recipe, size);
      const original = inv.serialize();
      let failed = false;
      for (const placement of placements) {
        let chosen = null;
        for (const id of placement.ingredient.ids) {
          const slotIndex = inv.slots.findIndex((s) => s && s.id === id && s.count > 0);
          if (slotIndex >= 0) {
            chosen = { id, slotIndex };
            break;
          }
        }
        if (!chosen) {
          failed = true;
          break;
        }
        inv.slots[chosen.slotIndex].count--;
        if (inv.slots[chosen.slotIndex].count <= 0) inv.slots[chosen.slotIndex] = null;
        grid.slots[placement.slot] = new VC.ItemStack(chosen.id, 1);
      }
      if (failed) {
        grid.clear();
        inv.load(original);
        this.toast('No se pudo colocar la receta', 'error');
        this.refreshContainer();
        return;
      }
      inv.touch();
      this.game.sound.playPickup();
      this.switchTab(screen, 'craft');
      this.afterContainerChange();
      this.toast('Receta preparada', 'success');
    }

    /* ---------------------------------------------------------------------
     * Horno
     * -------------------------------------------------------------------*/
    quickMoveToFurnace(invIndex) {
      const inv = this.game.player.inventory;
      const stack = inv.getSlot(invIndex);
      if (!stack || !this.activeFurnace) return;
      const smelt = VC.getSmeltingResult(stack.id);
      const fuel = VC.getFuelSeconds(stack.id) > 0;
      let targetIndex = -1;
      if (smelt) targetIndex = 0;
      else if (fuel) targetIndex = 1;
      if (targetIndex < 0) return;
      const target = this.activeFurnace.slots[targetIndex];
      if (!target) {
        this.activeFurnace.slots[targetIndex] = stack;
        inv.setSlot(invIndex, null);
      } else if (target.id === stack.id) {
        const space = target.maxStack - target.count;
        const move = Math.min(space, stack.count);
        target.count += move;
        stack.count -= move;
        if (stack.count <= 0) inv.setSlot(invIndex, null);
        else inv.touch();
      }
      this.afterContainerChange();
    }

    updateFurnaceLive(force = false) {
      if (!this.activeFurnace) return;
      const f = this.activeFurnace;
      const signature = JSON.stringify(f.slots.map((s) => s ? [s.id, s.count] : null)) +
        ':' + f.burnTime.toFixed(1) + ':' + f.cookTime.toFixed(1);
      if (force || signature !== this.lastFurnaceSignature) {
        this.lastFurnaceSignature = signature;
        this.renderFurnaceSlots();
      }
      const cook = f.getCookProgress();
      const burn = f.getBurnProgress();
      this.el['furnace-progress-fill'].style.width = (cook * 100) + '%';
      this.el['furnace-flame-fill'].style.height = (burn * 100) + '%';
      this.el['furnace-status'].textContent = f.isLit()
        ? (cook > 0 ? 'Fundiendo… ' + Math.floor(cook * 100) + '%' : 'Calentando…')
        : (f.input ? 'Esperando combustible' : 'Esperando mineral');
    }

    /* ---------------------------------------------------------------------
     * HUD
     * -------------------------------------------------------------------*/
    update(dt) {
      this.uiTime += dt;
      if (this.heldNameTimer > 0) {
        this.heldNameTimer -= dt;
        this.el['held-name'].classList.toggle('visible', this.heldNameTimer > 0);
      }
      if (this.hurtFlash > 0) {
        this.hurtFlash -= dt;
        this.el['hurt-overlay'].classList.toggle('active', this.hurtFlash > 0);
      }
      const player = this.game.player;
      if (!player) return;
      if (this.currentScreen === 'none' || this.currentScreen === 'death') {
        const cam = player.getCamera();
        this.el['underwater-overlay'].classList.toggle('active', cam.inWater);
        this.el['underwater-overlay'].classList.toggle('lava', cam.inLava);
        this.el['vignette'].classList.toggle('low', player.health <= 6 && player.health > 0);
        this.updateHandPosition();
        if (this.debug) this.updateDebug();
      } else {
        this.el['underwater-overlay'].classList.remove('active', 'lava');
        this.el['vignette'].classList.remove('low');
      }
      this.updateFurnaceLive();
      if (this.currentScreen === 'inventory' || this.currentScreen === 'crafting' || this.currentScreen === 'furnace') {
        if (this.game.player.inventory.version !== this.lastInventoryVersion) {
          this.lastInventoryVersion = this.game.player.inventory.version;
          this.refreshContainer();
        }
      }
      if (this.game.player.inventory.version !== this.lastInventoryVersion) {
        this.lastInventoryVersion = this.game.player.inventory.version;
        this.renderHotbar();
        this.updateHeldItem(true);
      }
      if (player.health !== this.lastHealth) {
        this.lastHealth = player.health;
        this.updateHealth();
      }
      if (player.air !== this.lastAir) {
        this.lastAir = player.air;
        this.updateAir();
      }
      this.fpsTimer -= dt;
      if (this.fpsTimer <= 0 && this.currentScreen === 'none') {
        this.fpsTimer = 0.3;
        const show = this.game.settings.showFps;
        this.fpsEl.classList.toggle('hidden', !show);
        if (show) this.fpsEl.textContent = this.game.fps + ' FPS';
      }
      if (this.debug && this.uiTime - this.lastDebugUpdate > 0.2) {
        this.updateDebug();
      }
      this.updateChatFade(dt);
    }

    updateHealth() {
      const player = this.game.player;
      if (!player) return;
      const health = U.clamp(player.health, 0, 20);
      for (let i = 0; i < 10; i++) {
        const value = health - i * 2;
        let kind = 'empty';
        if (value >= 2) kind = 'full';
        else if (value >= 1) kind = 'half';
        const el = this.heartEls[i];
        el.style.backgroundImage = `url(${this.heartImages[kind]})`;
        el.classList.toggle('low', health <= 6);
      }
    }

    updateAir() {
      const player = this.game.player;
      if (!player) return;
      const show = player.air < player.maxAir - 0.5 || player.headInWater;
      this.el['air-bubbles'].classList.toggle('hidden', !show);
      for (let i = 0; i < 10; i++) {
        const threshold = i * 30;
        this.bubbleEls[i].classList.toggle('empty', player.air <= threshold);
      }
    }

    updateOffhand() {
      const player = this.game.player;
      if (!player) return;
      const stack = player.getOffhandStack ? player.getOffhandStack() : null;
      const wrap = this.el['offhand-slot'];
      if (!stack || this.currentScreen !== 'none') {
        wrap.classList.add('hidden');
        return;
      }
      const def = VC.getItemDef(stack.id);
      this.el['offhand-img'].src = this.iconFor(stack.id, 48);
      this.el['offhand-img'].alt = def ? def.display : stack.id;
      this.el['offhand-count'].textContent = stack.count > 1 ? String(stack.count) : '';
      wrap.classList.remove('hidden');
    }

    updateHeldItem(force = false) {
      const player = this.game.player;
      if (!player) return;
      this.updateOffhand();
      const stack = player.getHeldStack();
      const def = stack ? VC.getItemDef(stack.id) : null;
      const signature = stack ? stack.id + '|' + stack.count + '|' + (stack.damage || 0) + '|' + this.currentScreen : 'empty|' + this.currentScreen;
      if (!force && signature === this.lastHeldSignature) {
        this.updateHandPosition();
        return;
      }
      this.lastHeldSignature = signature;
      const img = this.el['held-item-img'];
      const itemWrap = this.el['held-item'];
      if (!stack || !def || this.currentScreen !== 'none') {
        itemWrap.classList.add('hidden');
        this.el['held-name'].classList.remove('visible');
        this.updateHandPosition();
        return;
      }
      img.src = this.iconFor(stack.id, 96);
      img.alt = def.display;
      itemWrap.classList.remove('hidden');
      itemWrap.classList.toggle('item', !def.isBlock);
      itemWrap.classList.toggle('block', def.isBlock);
      const durWrap = this.el['held-item-durability'];
      if (def.tool && stack.damage) {
        const ratio = U.clamp(1 - stack.damage / def.tool.durability, 0, 1);
        durWrap.style.display = 'block';
        durWrap.firstElementChild.style.width = (ratio * 100) + '%';
        durWrap.firstElementChild.style.background = ratio < 0.25 ? '#d73b3b' :
          ratio < 0.55 ? '#e0b52f' : '#63d35b';
      } else {
        durWrap.style.display = 'none';
      }
      if (this.heldName !== def.display) {
        this.heldName = def.display;
        this.el['held-name'].textContent = def.display;
        this.el['held-name'].classList.add('visible');
        this.heldNameTimer = 1.6;
      }
      this.updateHandPosition();
    }

    updateHandPosition() {
      const player = this.game.player;
      if (!player) return;
      const el = this.el['held-item'];
      if (this.currentScreen !== 'none' || !player.getHeldStack()) {
        el.classList.add('hidden');
        return;
      }
      el.classList.remove('hidden');
      let x = Math.cos(player.bobPhase * 0.5) * 6 * player.walkAmount;
      let y = Math.sin(player.bobPhase * 2) * 4 * player.walkAmount;
      let rot = -5;
      let scale = 1;
      if (player.swingTime > 0) {
        const t = 1 - player.swingTime;
        y += Math.sin(t * Math.PI) * 36;
        x += Math.sin(t * Math.PI) * 12;
        rot += Math.sin(t * Math.PI) * -18;
      }
      if (player.eating) {
        y += 26;
        x -= 8;
        rot += 12;
        scale = 0.92;
      }
      if (player.sneaking) y += 8;
      el.style.transform = `translate(${x}px, ${y}px) rotate(${rot}deg) scale(${scale})`;
    }

    onSelectionChanged() {
      if (!this.game.player) return;
      this.renderHotbar();
      this.updateHeldItem(true);
    }

    toggleDebug() {
      this.debug = !this.debug;
      this.el['debug-panel'].classList.toggle('hidden', !this.debug);
      if (this.debug) this.updateDebug();
    }

    updateDebug() {
      const game = this.game;
      const player = game.player;
      if (!player || !game.world) return;
      this.lastDebugUpdate = this.uiTime;
      const pos = player.pos;
      const cx = Math.floor(pos[0] / VC.CHUNK_X);
      const cz = Math.floor(pos[2] / VC.CHUNK_Z);
      const biome = game.world.biomeLabel(Math.floor(pos[0]), Math.floor(pos[2]));
      const feet = game.world.getBlock(Math.floor(pos[0]), Math.floor(pos[1]), Math.floor(pos[2]));
      const sky = game.world.getSkyLight(Math.floor(pos[0]), Math.floor(pos[1] + 1), Math.floor(pos[2]));
      const blockLight = game.world.getBlockLight(Math.floor(pos[0]), Math.floor(pos[1] + 1), Math.floor(pos[2]));
      const target = player.target ? VC.getBlockDef(player.target.id) : null;
      const stats = game.renderer ? game.renderer.stats : { drawCalls: 0, triangles: 0, visibleChunks: 0, totalChunks: 0 };
      const chunkStats = game.world.getChunkStats();
      const mem = performance.memory
        ? (performance.memory.usedJSHeapSize / 1048576).toFixed(0) + ' MB'
        : '—';
      const dir = U.directionName(player.yaw);
      const time = U.formatClock(game.world.getTimeOfDay());
      const day = game.world.getDayNumber();
      const lines = [
        '<b>Cubemundo</b> ' + VC.VERSION + ' · ' + game.fps + ' FPS · ' +
          (game.dimension === 'nether' ? 'Nether' : 'Overworld'),
        'XYZ: ' + pos[0].toFixed(2) + ' / ' + pos[1].toFixed(2) + ' / ' + pos[2].toFixed(2),
        'Chunk: ' + cx + ', ' + cz + ' · Mirando: ' + dir,
        'Bioma: ' + biome + ' · Hora: ' + time + ' · Día: ' + day,
        'Luz: cielo ' + sky + ' / bloque ' + blockLight,
        'Objetivo: ' + (target ? target.display : '—'),
        'Bloque pies: ' + (VC.BLOCKS[feet] ? VC.BLOCKS[feet].display : 'Aire'),
        'Chunks: ' + chunkStats.meshed + '/' + chunkStats.generated + ' mallados · ' +
          stats.visibleChunks + ' visibles · ' + stats.drawCalls + ' draw calls',
        'Triángulos: ' + stats.triangles.toLocaleString('es') + ' · Entidades: ' +
          (game.entities ? game.entities.mobs.length + game.entities.items.length : 0),
        'Modo: ' + (player.gameMode === 'creative' ? 'Creativo' : 'Supervivencia') +
          (player.flying ? ' (volando)' : '') + ' · Semilla: ' + game.world.seed,
        'GPU: ' + (game.renderer ? game.renderer.stats.gpu : '—').slice(0, 64),
        'Memoria JS: ' + mem
      ];
      this.el['debug-panel'].innerHTML = lines.join('<br>');
    }

    flashHurt() {
      this.hurtFlash = 0.38;
      this.el['hurt-overlay'].classList.add('active');
    }

    toast(message, type = 'info') {
      const stack = this.el['toast-stack'];
      const el = document.createElement('div');
      el.className = 'toast toast-' + type;
      el.textContent = message;
      stack.appendChild(el);
      while (stack.children.length > 4) stack.removeChild(stack.firstElementChild);
      requestAnimationFrame(() => el.classList.add('show'));
      setTimeout(() => {
        el.classList.remove('show');
        setTimeout(() => el.remove(), 260);
      }, 3200);
    }

    showPickup(def, count) {
      if (!def) return;
      const feed = this.el['item-pickup-feed'];
      const el = document.createElement('div');
      el.className = 'pickup';
      el.innerHTML = '<img src="' + this.iconFor(def.id, 28) + '" alt="">' +
        '<span class="pickup-name">' + U.escapeHtml(def.display) + '</span>' +
        '<span class="pickup-count">+' + count + '</span>';
      feed.appendChild(el);
      while (feed.children.length > 5) feed.removeChild(feed.firstElementChild);
      setTimeout(() => el.classList.add('out'), 2100);
      setTimeout(() => el.remove(), 2500);
    }

    showHeldName(text) {
      this.el['held-name'].textContent = text;
      this.el['held-name'].classList.add('visible');
      this.heldNameTimer = 1.8;
    }

    /* ---------------------------------------------------------------------
     * Objetivos
     * -------------------------------------------------------------------*/
    markObjective(id) {
      if (!id || this.objectivesDone.has(id)) return;
      this.objectivesDone.add(id);
      const obj = OBJECTIVES.find((o) => o.id === id);
      if (obj) this.toast('Objetivo completado: ' + obj.name, 'success');
      this.updateObjectivesPanel();
      if (this.game.stats) {
        this.game.stats.objectives = this.objectivesDone.size;
      }
    }

    updateObjectivesPanel() {
      const total = OBJECTIVES.length;
      const doneCount = this.objectivesDone.size;
      const next = OBJECTIVES.find((o) => !this.objectivesDone.has(o.id));
      if (this.game.player && this.game.player.gameMode === 'creative') {
        this.el['objective-name'].textContent = 'Modo creativo';
        this.el['objective-text'].textContent = 'Construye sin límites. Pulsa E para el inventario creativo.';
        this.el['objective-bar'].style.width = '100%';
        return;
      }
      if (next) {
        this.el['objective-name'].textContent = next.name;
        this.el['objective-text'].textContent = next.text;
      } else {
        this.el['objective-name'].textContent = '¡Objetivos completados!';
        this.el['objective-text'].textContent = 'Ya dominas lo básico. Explora, construye y sobrevive.';
        if (this.game.stats) this.game.stats.objectives = total;
      }
      this.el['objective-bar'].style.width = ((doneCount / total) * 100) + '%';
    }

    notifyBlockBroken(def) {
      if (!def) return;
      if (def.name.endsWith('_log')) this.markObjective('wood');
    }

    notifyBlockPlaced(def) {
      if (!def) return;
      if (def.name === 'crafting_table') this.markObjective('table');
      if (def.name === 'furnace' || def.name === 'furnace_lit') this.markObjective('stone');
    }

    notifyItemPickup(id) {
      if (id === 'iron_ingot') this.markObjective('iron');
      if (id === 'diamond') this.markObjective('diamond');
      if (id === 'crafting_table') this.markObjective('table');
      if (id.endsWith('_pickaxe')) this.markObjective('pickaxe');
      if (id === 'furnace') this.markObjective('stone');
    }

    serializeObjectives() {
      return Array.from(this.objectivesDone);
    }

    loadObjectives(data) {
      this.objectivesDone = new Set(Array.isArray(data) ? data : []);
      this.updateObjectivesPanel();
    }

    resetObjectives() {
      this.objectivesDone.clear();
      this.updateObjectivesPanel();
    }

    /* ---------------------------------------------------------------------
     * Chat / comandos
     * -------------------------------------------------------------------*/
    openChat(initial = '') {
      if (this.currentScreen !== 'none' || this.chatOpen) return;
      this.chatOpen = true;
      this.el['chat-input-wrap'].classList.remove('hidden');
      this.el['chat-input'].value = initial;
      this.el['click-to-play'].classList.add('hidden');
      this.game.exitPointerLock();
      setTimeout(() => this.el['chat-input'].focus(), 0);
      if (this.game.onChatChanged) this.game.onChatChanged(true);
    }

    closeChat(requestLock = true) {
      if (!this.chatOpen) return;
      this.chatOpen = false;
      this.el['chat-input-wrap'].classList.add('hidden');
      this.el['chat-input'].blur();
      if (this.game.onChatChanged) this.game.onChatChanged(false);
      if (requestLock && this.currentScreen === 'none') this.game.requestPointerLock();
    }

    sendChat() {
      const value = this.el['chat-input'].value.trim();
      this.el['chat-input'].value = '';
      this.closeChat();
      if (!value) return;
      if (value.startsWith('/')) {
        this.executeCommand(value);
      } else {
        this.addChatMessage('Tú: ' + value, '#e8f2ff');
        if (this.game.sound) this.game.sound.playUIClick();
      }
    }

    addChatMessage(text, color = '#ffffff') {
      const log = this.el['chat-log'];
      const line = document.createElement('div');
      line.className = 'chat-line';
      line.style.color = color;
      line.textContent = text;
      log.appendChild(line);
      while (log.children.length > 9) log.removeChild(log.firstElementChild);
      setTimeout(() => line.classList.add('fade'), 9000);
      setTimeout(() => line.remove(), 9600);
    }

    updateChatFade(dt) {
      /* Los temporizadores de cada mensaje se encargan del desvanecido. */
    }

    executeCommand(text) {
      const parts = text.slice(1).trim().split(/\s+/);
      const cmd = (parts.shift() || '').toLowerCase();
      const player = this.game.player;
      const world = this.game.world;
      const say = (msg, color) => this.addChatMessage(msg, color || '#d8e8ff');
      if (!player || !world) return;

      switch (cmd) {
        case 'help':
          say('/help · /time day|night|set <0..1> · /gamemode <survival|creative>', '#ffdf7a');
          say('/give <objeto> [cantidad] · /tp <x> <y> <z> · /summon <mob>', '#ffdf7a');
          say('/dimension overworld|nether · /perspective 1|2|3 · /handroll 0|90|180|270 · /seed · /spawn · /clear · /kill · /daylight', '#ffdf7a');
          break;
        case 'time': {
          const arg = (parts[0] || '').toLowerCase();
          if (arg === 'day') { world.setTimeOfDay(0.3); say('Amanecer.', '#ffdf7a'); }
          else if (arg === 'night') { world.setTimeOfDay(0.8); say('Anochece.', '#9fc4ff'); }
          else if (arg === 'set' && parts[1] !== undefined) {
            world.setTimeOfDay(Number(parts[1])); say('Hora establecida.', '#ffdf7a');
          } else say('Uso: /time day|night|set 0..1', '#ff9b9b');
          break;
        }
        case 'gamemode': {
          const mode = (parts[0] || '').toLowerCase();
          if (mode === 'creative' || mode === 'survival') {
            player.setGameMode(mode);
            player.flying = false;
            this.updateObjectivesPanel();
            this.toast('Modo ' + (mode === 'creative' ? 'creativo' : 'supervivencia'), 'mode');
            say('Modo de juego: ' + mode, '#9fe8c2');
          } else say('Uso: /gamemode survival|creative', '#ff9b9b');
          break;
        }
        case 'give': {
          const id = parts[0];
          const count = Math.max(1, Math.min(640, Number(parts[1]) || 1));
          if (!id || !VC.getItemDef(id)) {
            say('Objeto desconocido: ' + (id || '—'), '#ff9b9b');
            break;
          }
          const leftover = player.inventory.addItem(id, count);
          if (leftover > 0) {
            this.game.entities.spawnItem(id, leftover, player.pos[0], player.pos[1] + 1, player.pos[2], 0, 1.5, 0);
          }
          this.updateHotbar();
          say('Obtenido: ' + VC.getItemDisplay(id) + ' ×' + count, '#9fe8c2');
          break;
        }
        case 'tp': {
          const x = Number(parts[0]);
          const y = Number(parts[1]);
          const z = Number(parts[2]);
          if (![x, y, z].every(Number.isFinite)) { say('Uso: /tp <x> <y> <z>', '#ff9b9b'); break; }
          this.game.teleportPlayer(x, y, z);
          say('Teletransportado.', '#9fe8c2');
          break;
        }
        case 'summon': {
          const type = (parts[0] || 'pig').toLowerCase();
          if (!VC.MOB_STATS[type]) { say('Criatura desconocida: ' + type, '#ff9b9b'); break; }
          const d = player.getForward();
          const x = player.pos[0] + d[0] * 3;
          const z = player.pos[2] + d[2] * 3;
          const y = world.dimension === 'nether'
            ? Math.max(32, Math.floor(player.pos[1]))
            : world.getTopSolid(Math.floor(x), Math.floor(z)) + 1;
          this.game.entities.spawnMob(type, x, y, z);
          say('Invocado: ' + type, '#9fe8c2');
          break;
        }
        case 'handroll': {
          const angle = Number(parts[0]);
          if (!Number.isFinite(angle)) {
            say('Uso: /handroll 0|90|180|270', '#ff9b9b');
            break;
          }
          this.game.renderer.armRoll = ((Math.round(angle) % 360) + 360) % 360;
          say('Giro de mano: ' + this.game.renderer.armRoll + '°', '#9fe8c2');
          break;
        }
        case 'perspective': {
          const arg = (parts[0] || '').toLowerCase();
          const map = { '1': 0, first: 0, primera: 0, '2': 1, third: 1, tercera: 1, back: 1, '3': 2, front: 2, segunda: 2 };
          if (map[arg] === undefined) {
            say('Uso: /perspective 1|2|3 (primera, tercera detrás, tercera delante)', '#ff9b9b');
            break;
          }
          player.setPerspective(map[arg]);
          say('Perspectiva cambiada.', '#9fe8c2');
          break;
        }
        case 'dimension': {
          const dim = (parts[0] || '').toLowerCase();
          if (dim !== 'overworld' && dim !== 'nether') {
            say('Uso: /dimension overworld|nether', '#ff9b9b');
            break;
          }
          if (dim === this.game.dimension) {
            say('Ya estás en ' + (dim === 'nether' ? 'el Nether' : 'el Overworld') + '.', '#ffdf7a');
            break;
          }
          const dest = this.game.worlds && this.game.worlds[dim];
          if (!dest) { say('Esa dimensión no está disponible.', '#ff9b9b'); break; }
          let portal = null;
          if (dim === 'nether') {
            const tx = Math.floor(player.pos[0] / 8);
            const tz = Math.floor(player.pos[2] / 8);
            portal = dest.findPortalNear(tx, tz, 24) ||
              this.game.portalSystem.createNetherPortal(dest, tx, tz);
          } else {
            const tx = Math.floor(player.pos[0] * 8);
            const tz = Math.floor(player.pos[2] * 8);
            portal = dest.findPortalNear(tx, tz, 24) ||
              this.game.portalSystem.createOverworldPortal(dest, tx, tz);
          }
          if (portal) {
            this.game.enterDimension(dim, portal);
            say('Dimensión: ' + (dim === 'nether' ? 'Nether' : 'Overworld'), '#9fe8c2');
          }
          break;
        }
        case 'seed':
          say('Semilla: ' + world.seed, '#ffdf7a');
          break;
        case 'spawn':
          this.game.teleportPlayer(player.spawn[0], player.spawn[1] + 1, player.spawn[2]);
          say('Volviste al punto de aparición.', '#9fe8c2');
          break;
        case 'clear':
          player.inventory.clear();
          this.updateHotbar();
          say('Inventario vaciado.', '#ffdf7a');
          break;
        case 'kill':
          player.damage(999, null, this.game, true);
          break;
        case 'daylight':
          say('Luz del día: ' + world.getDaylight().toFixed(2), '#ffdf7a');
          break;
        default:
          say('Comando desconocido: /' + cmd + ' (usa /help)', '#ff9b9b');
          if (this.game.sound) this.game.sound.playError();
      }
      if (this.game.sound) this.game.sound.playUIClick();
    }

    /* ---------------------------------------------------------------------
     * Tooltip
     * -------------------------------------------------------------------*/
    showTooltipFromSlot(slotEl) {
      const stack = this.getStackFromSlotElement(slotEl);
      if (!stack) {
        this.hideTooltip();
        return;
      }
      const def = VC.getItemDef(stack.id);
      if (!def) return;
      let html = '<div class="tt-name">' + U.escapeHtml(def.display) + '</div>';
      if (stack.count > 1) html += '<div class="tt-count">Cantidad: ' + stack.count + '</div>';
      if (def.tool) {
        html += '<div class="tt-meta">Herramienta · ' + (def.tierName || '') + '</div>';
        if (stack.damage) {
          html += '<div class="tt-meta">Durabilidad: ' +
            Math.max(0, def.tool.durability - stack.damage) + ' / ' + def.tool.durability + '</div>';
        }
      }
      if (def.food) html += '<div class="tt-meta">Cura ' + (def.food.heal / 2) + ' corazones</div>';
      if (def.description) html += '<div class="tt-desc">' + U.escapeHtml(def.description) + '</div>';
      if (def.isBlock) html += '<div class="tt-tag">Bloque colocable</div>';
      this.el.tooltip.innerHTML = html;
      this.el.tooltip.classList.remove('hidden');
      this.tooltipTarget = slotEl;
      this.positionTooltip();
    }

    hideTooltip() {
      this.el.tooltip.classList.add('hidden');
      this.tooltipTarget = null;
    }

    positionTooltip() {
      const tip = this.el.tooltip;
      if (!tip || tip.classList.contains('hidden')) return;
      const pad = 14;
      const rect = tip.getBoundingClientRect();
      let x = this.mouseX + pad;
      let y = this.mouseY + pad;
      if (x + rect.width > window.innerWidth - 8) x = this.mouseX - rect.width - pad;
      if (y + rect.height > window.innerHeight - 8) y = this.mouseY - rect.height - pad;
      tip.style.left = Math.max(4, x) + 'px';
      tip.style.top = Math.max(4, y) + 'px';
    }

    /* ---------------------------------------------------------------------
     * Utilidades
     * -------------------------------------------------------------------*/
    isPlayingScreen() {
      return this.currentScreen === 'none';
    }

    isSimulationPaused() {
      return this.currentScreen !== 'none' || this.chatOpen;
    }

    allowsWorldTick() {
      return this.currentScreen === 'none' ||
        this.currentScreen === 'inventory' ||
        this.currentScreen === 'crafting' ||
        this.currentScreen === 'furnace';
    }

    setPointerLocked(locked) {
      if (locked) this.el['click-to-play'].classList.add('hidden');
      else if (this.currentScreen === 'none' && !this.chatOpen) this.el['click-to-play'].classList.remove('hidden');
    }

  }

  VC.UI = UI;
  VC.OBJECTIVES = OBJECTIVES;
})();
