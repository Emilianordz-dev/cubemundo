/* ============================================================================
 * Cubemundo — main.js
 * Arranque, bucle principal, entrada, creación/carga de mundos, streaming de
 * chunks, guardado y conexión entre todos los sistemas.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;
  const U = VC.utils;

  class Game {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.settings = this.loadSettings();
      this.sound = new VC.SoundEngine(this.settings);
      this.textures = new VC.TextureManager();
      this.renderer = null;
      this.mesher = null;
      this.ui = null;
      this.world = null;
      this.worlds = null;
      this.entityManagers = null;
      this.dimension = 'overworld';
      this.player = null;
      this.entities = null;
      this.portalSystem = new VC.PortalSystem(this);
      this.particles = new VC.ParticleSystem(this.textures);
      this.state = 'boot';
      this.pointerLocked = false;
      this.keys = {};
      this.mouseLeft = false;
      this.mouseRight = false;
      this.fps = 0;
      this.frames = 0;
      this.fpsTimer = 0;
      this.lastTime = 0;
      this.playTime = 0;
      this.autosaveTimer = 0;
      this.unloadTimer = 0;
      this.creating = false;
      this.stats = { mobsKilled: 0, itemsCrafted: 0, objectives: 0 };
      this.busy = false;
      this.texturePackBusy = false;
      this.texturesReady = false;
      this.lastDamageCause = '';
      this.boundLoop = this.loop.bind(this);
      this.boundResize = this.onResize.bind(this);
      this.boot();
    }

    /* ---------------------------------------------------------------------
     * Arranque
     * -------------------------------------------------------------------*/
    async boot() {
      try {
        await this.textures.load(() => {});
        this.texturesReady = true;

        this.renderer = new VC.Renderer(this.canvas, this.textures, this.settings);
        this.renderer.init();
        this.renderer.onContextLost = () => {
          if (this.ui) this.ui.toast('El contexto WebGL se ha perdido. Recarga la página.', 'error');
        };
        this.mesher = new VC.ChunkMesher(this.textures);
        this.ui = new VC.UI(this);
        this.bindEvents();
        this.ui.showMenu();
        this.state = 'menu';
        this.lastTime = performance.now();
        requestAnimationFrame(this.boundLoop);
      } catch (error) {
        console.error(error);
        this.showFatalError(error);
      }
    }

    showFatalError(error) {
      const menu = document.getElementById('screen-menu');
      if (menu) {
        menu.classList.remove('hidden');
      }
      const overlay = document.createElement('div');
      overlay.style.cssText =
        'position:fixed;inset:0;z-index:9999;background:#0d111b;color:#f4f7ff;' +
        'display:flex;align-items:center;justify-content:center;padding:32px;' +
        'font-family:Consolas,monospace;text-align:center;';
      overlay.innerHTML =
        '<div><h1 style="color:#ff8c7a">No se pudo iniciar Cubemundo</h1>' +
        '<p style="max-width:700px;line-height:1.6">' +
        U.escapeHtml(String(error && error.message ? error.message : error)) +
        '</p><p style="opacity:.7">Asegúrate de usar Chrome, Edge o Firefox actualizado ' +
        'y de abrir el juego con un servidor local (INICIAR.bat).</p></div>';
      document.body.appendChild(overlay);
    }

    /* ---------------------------------------------------------------------
     * Ajustes
     * -------------------------------------------------------------------*/
    loadSettings() {
      const out = { ...VC.DEFAULT_SETTINGS };
      try {
        const raw = localStorage.getItem(VC.STORAGE.SETTINGS);
        if (!raw) return out;
        const data = JSON.parse(raw);
        for (const key of Object.keys(out)) {
          if (data[key] !== undefined) out[key] = data[key];
        }
      } catch (e) {
        /* localStorage puede no estar disponible */
      }
      return this.clampSettings(out);
    }

    clampSettings(settings) {
      const out = settings;
      out.renderDistance = U.clamp(Math.round(Number(out.renderDistance) || 4), 2, 8);
      out.fov = U.clamp(Math.round(Number(out.fov) || 75), 55, 110);
      out.sensitivity = U.clamp(Number(out.sensitivity) || 1, 0.2, 3);
      out.volume = U.clamp(Number(out.volume), 0, 1);
      out.music = U.clamp(Number(out.music), 0, 1);
      out.pixelRatio = U.clamp(Number(out.pixelRatio) || 1, 0.5, 2);
      out.clouds = !!out.clouds;
      out.showFps = !!out.showFps;
      out.invertY = !!out.invertY;
      out.autoJump = !!out.autoJump;
      return out;
    }

    saveSettings() {
      try {
        localStorage.setItem(VC.STORAGE.SETTINGS, JSON.stringify(this.settings));
      } catch (e) {
        /* silencioso */
      }
    }

    resetSettings() {
      this.settings = { ...VC.DEFAULT_SETTINGS };
      this.applySettings();
    }

    applySettings() {
      this.settings = this.clampSettings(this.settings);
      if (this.renderer) {
        this.renderer.settings = this.settings;
        this.renderer.resize();
      }
      if (this.sound) {
        this.sound.setVolume(this.settings.volume);
        this.sound.setMusicVolume(this.settings.music);
      }
      if (this.player) {
        this.player.currentFov = this.settings.fov;
      }
      this.saveSettings();
    }

    /* ---------------------------------------------------------------------
     * Paquetes de texturas (Java / Bedrock)
     * -------------------------------------------------------------------*/
    async importTexturePack(file) {
      if (this.texturePackBusy) return;
      if (!file) return;
      if (!/\.(zip|mcpack)$/i.test(file.name)) {
        this.ui.toast('El paquete debe ser un .zip (Java) o .mcpack (Bedrock)', 'error');
        return;
      }
      if (file.size > 60 * 1024 * 1024) {
        this.ui.toast('El paquete supera los 60 MB', 'error');
        return;
      }
      this.texturePackBusy = true;
      this.ui.setTexturePackBusy(true);
      this.ui.setTexturePackProgress(0);
      try {
        const arrayBuffer = await file.arrayBuffer();
        const info = await VC.TexturePack.importZip(
          arrayBuffer,
          file.name,
          this.textures,
          (p) => this.ui.setTexturePackProgress(p)
        );
        if (this.renderer) {
          this.renderer.refreshAtlas();
          this.renderer.refreshEnvironment();
        }
        this.ui.refreshTexturePackStatus(info);
        this.ui.updateHotbar();
        this.ui.renderAllSlots();
        this.ui.updateHeldItem(true);
        this.ui.toast(
          'Paquete ' + info.type + ' importado · ' + info.matched + '/' + info.total + ' texturas',
          'success'
        );
        if (!info.saved) {
          this.ui.toast('El paquete se aplicó, pero no se pudo guardar para otra sesión', 'info');
        }
      } catch (error) {
        console.error(error);
        this.ui.toast('No se pudo importar: ' + (error.message || error), 'error');
      } finally {
        this.texturePackBusy = false;
        this.ui.setTexturePackBusy(false);
      }
    }

    resetTexturePack() {
      if (this.texturePackBusy) return;
      try {
        VC.TexturePack.restoreGenerated(this.textures);
        if (this.renderer) {
          this.renderer.refreshAtlas();
          this.renderer.refreshEnvironment();
        }
        this.ui.refreshTexturePackStatus();
        this.ui.updateHotbar();
        this.ui.renderAllSlots();
        this.ui.updateHeldItem(true);
        this.ui.toast('Texturas generadas restauradas', 'info');
      } catch (error) {
        console.error(error);
        this.ui.toast('No se pudieron restaurar las texturas', 'error');
      }
    }

    /* ---------------------------------------------------------------------
     * Entrada
     * -------------------------------------------------------------------*/
    bindEvents() {
      const canvas = this.canvas;

      window.addEventListener('resize', this.boundResize);
      document.addEventListener('pointerlockchange', () => {
        this.pointerLocked = document.pointerLockElement === canvas;
        if (this.ui) {
          this.ui.setPointerLocked(this.pointerLocked);
          if (!this.pointerLocked) {
            this.mouseLeft = false;
            this.mouseRight = false;
          }
        }
      });
      document.addEventListener('pointerlockerror', () => {
        if (this.ui) this.ui.toast('No se pudo bloquear el ratón. Haz clic otra vez en el juego.', 'info');
      });

      canvas.addEventListener('click', () => {
        if (this.state !== 'playing' || !this.ui) return;
        if (this.ui.currentScreen !== 'none' || this.ui.chatOpen) return;
        if (!this.pointerLocked) this.requestPointerLock();
      });

      canvas.addEventListener('mousedown', (e) => {
        if (this.state !== 'playing' || !this.ui || this.ui.currentScreen !== 'none' || this.ui.chatOpen) return;
        if (!this.pointerLocked) {
          this.requestPointerLock();
          return;
        }
        if (e.button === 0) this.mouseLeft = true;
        if (e.button === 2) this.mouseRight = true;
        e.preventDefault();
      });
      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) this.mouseLeft = false;
        if (e.button === 2) this.mouseRight = false;
      });
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      canvas.addEventListener('mousemove', (e) => {
        if (!this.pointerLocked || !this.player || !this.ui) return;
        if (this.ui.currentScreen !== 'none' || this.ui.chatOpen || this.player.dead) return;
        this.player.look(e.movementX, e.movementY, this.settings.sensitivity, this.settings.invertY);
      });
      canvas.addEventListener('wheel', (e) => {
        if (!this.pointerLocked || !this.player || this.state !== 'playing') return;
        if (this.ui.currentScreen !== 'none' || this.ui.chatOpen) return;
        e.preventDefault();
        this.player.cycleSelected(Math.sign(e.deltaY));
        this.ui.onSelectionChanged();
      }, { passive: false });

      document.addEventListener('keydown', (e) => {
        if (e.defaultPrevented) return;
        if (e.code === 'F2') {
          e.preventDefault();
          if (this.renderer) this.renderer.screenshot();
          return;
        }
        if (!this.ui || this.ui.currentScreen !== 'none' || this.ui.chatOpen) return;
        if (this.state !== 'playing' || !this.player) return;

        const code = e.code;
        switch (code) {
          case 'KeyW': case 'KeyA': case 'KeyS': case 'KeyD':
          case 'Space': case 'ShiftLeft': case 'ShiftRight':
          case 'ControlLeft': case 'ControlRight':
            this.keys[code] = true;
            if (code === 'Space' && !e.repeat) this.player.onJumpPressed();
            if (code !== 'KeyW' && code !== 'KeyA' && code !== 'KeyS' && code !== 'KeyD') e.preventDefault();
            else e.preventDefault();
            break;
          case 'KeyF':
            e.preventDefault();
            this.player.swapOffhand();
            this.ui.updateOffhand();
            this.ui.updateHeldItem(true);
            break;
          case 'F5':
            e.preventDefault();
            this.player.cyclePerspective();
            break;
          case 'F9': {
            e.preventDefault();
            const angles = [0, 90, 180, 270];
            const index = angles.indexOf(this.renderer.armRoll);
            this.renderer.armRoll = angles[(index + 1) % angles.length];
            this.ui.toast('Giro de mano: ' + this.renderer.armRoll + '°', 'info');
            break;
          }
          case 'KeyQ':
            e.preventDefault();
            this.player.dropSelected(e.ctrlKey);
            break;
          default:
            break;
        }
      });
      document.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });
      window.addEventListener('blur', () => {
        this.clearInput();
        // Si la ventana pierde el foco, liberar el pointer lock: si no,
        // Windows deja ClipCursor activo y el ratón queda atrapado en el
        // área del juego incluso dentro de otros programas.
        this.exitPointerLock();
      });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.clearInput();
          this.exitPointerLock();
          if (this.state === 'playing' && this.world && this.player && !this.player.dead) {
            this.saveGame(true);
          }
        } else {
          this.lastTime = performance.now();
        }
      });
      window.addEventListener('beforeunload', () => {
        if (this.state === 'playing' && this.world && this.player && !this.player.dead) {
          this.saveGame(true);
        }
      });
    }

    onResize() {
      if (this.renderer) this.renderer.resize();
    }

    clearInput() {
      this.keys = {};
      this.mouseLeft = false;
      this.mouseRight = false;
    }

    buildInput() {
      const k = this.keys;
      return {
        forward: !!(k.KeyW),
        back: !!(k.KeyS),
        left: !!(k.KeyA),
        right: !!(k.KeyD),
        jump: !!(k.Space),
        sneak: !!(k.ShiftLeft || k.ShiftRight),
        sprint: !!(k.ControlLeft || k.ControlRight),
        mouseLeft: this.mouseLeft,
        mouseRight: this.mouseRight
      };
    }

    requestPointerLock() {
      if (!this.canvas || !this.ui) return;
      if (this.state !== 'playing') return;
      if (this.ui.currentScreen !== 'none' || this.ui.chatOpen) return;
      try {
        const result = this.canvas.requestPointerLock();
        if (result && typeof result.catch === 'function') result.catch(() => {});
      } catch (e) {
        /* El overlay de clic seguirá visible. */
      }
    }

    exitPointerLock() {
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock();
      }
    }

    onUIChanged(name) {
      this.clearInput();
      this.lastTime = performance.now();
      if (name !== 'none') {
        this.exitPointerLock();
      } else if (this.ui && !this.ui.chatOpen) {
        this.ui.showClickToPlay(!this.pointerLocked);
      }
    }

    onChatChanged(open) {
      this.clearInput();
      if (open) {
        this.exitPointerLock();
      } else if (this.state === 'playing' && this.ui && this.ui.currentScreen === 'none' && !this.pointerLocked) {
        this.ui.showClickToPlay(true);
      }
    }

    /* ---------------------------------------------------------------------
     * Bucle
     * -------------------------------------------------------------------*/
    loop(timestamp) {
      requestAnimationFrame(this.boundLoop);
      if (!this.lastTime) this.lastTime = timestamp;
      const rawDt = Math.min(0.12, Math.max(0, (timestamp - this.lastTime) / 1000));
      this.lastTime = timestamp;
      this.playTime += rawDt;

      this.frames++;
      this.fpsTimer += rawDt;
      if (this.fpsTimer >= 0.5) {
        this.fps = Math.round(this.frames / this.fpsTimer);
        this.frames = 0;
        this.fpsTimer = 0;
      }

      if (this.state === 'playing' && this.world && this.player && this.ui) {
        const visible = this.ui.currentScreen === 'none' && !this.ui.chatOpen;
        const active = visible && this.pointerLocked && !this.player.dead;
        const dt = Math.min(rawDt, 0.05);

        if (active) {
          this.world.update(dt);
          this.player.update(dt, this.buildInput());
          if (this.portalSystem) this.portalSystem.update(dt);
          this.entities.update(dt);
          this.particles.update(dt, this.world);
          this.sound.update(dt, {
            night: this.world.getDaylight() < 0.35,
            underwater: this.player.headInWater
          });
          this.streamChunks(dt);
          this.autosaveTimer += dt;
          if (this.autosaveTimer >= 60) {
            this.autosaveTimer = 0;
            this.saveGame(true);
          }
        } else if (this.ui.allowsWorldTick()) {
          this.world.update(rawDt);
        }

        this.ui.update(rawDt);
        this.render();
        if (visible && !this.ui.chatOpen) {
          this.ui.showClickToPlay(!this.pointerLocked);
        }
      } else if (this.state === 'dead' && this.world && this.ui) {
        this.ui.update(rawDt);
        this.render();
      }
    }

    render() {
      if (!this.renderer || !this.world || !this.player) return;
      if (this.ui && this.ui.currentScreen === 'menu') return;
      if (this.state === 'menu' || this.state === 'loading') return;
      const camera = this.player.getCamera();
      this.renderer.render({
        world: this.world,
        camera,
        player: this.player,
        entities: this.entities,
        particles: this.particles.particles,
        target: this.player.target,
        crackStage: this.player.getCrackStage(),
        settings: this.settings
      });
    }

    /* ---------------------------------------------------------------------
     * Crear / cargar mundo
     * -------------------------------------------------------------------*/
    async createWorld(options) {
      if (this.creating) return;
      this.creating = true;
      try {
        if (!this.texturesReady) {
          await this.textures.load(() => {});
          this.texturesReady = true;
        }
        this.teardownWorld();
        this.state = 'loading';
        this.clearInput();
        this.exitPointerLock();
        const seedRaw = options.seed;
        const seed = U.parseSeed(seedRaw);
        const name = options.name || 'Mi mundo';
        const type = options.type || 'normal';
        const gameMode = options.gameMode || 'survival';
        this.ui.showLoading({ seed, name });
        this.ui.setLoadingProgress(0.02, 'Preparando el mundo…');
        await U.nextFrame();

        const world = new VC.World({ seed, type, name });
        const nether = new VC.World({
          seed, type: 'nether', name: 'Nether', dimension: 'nether'
        });
        this.dimension = 'overworld';
        this.worlds = { overworld: world, nether };
        this.world = world;
        const spawn = world.findSpawn().slice();
        this.player = new VC.Player(world, this, { spawn, gameMode });
        this.player.setGameMode(gameMode);
        this.player.setSpawn(spawn);
        this.entities = new VC.EntityManager(world, this.player, this);
        this.entityManagers = {
          overworld: this.entities,
          nether: new VC.EntityManager(nether, this.player, this)
        };
        this.portalSystem.cooldown = 0;
        this.portalSystem.insideTime = 0;
        this.particles.clear();
        this.stats = { mobsKilled: 0, itemsCrafted: 0, objectives: 0 };
        this.ui.resetObjectives();
        this.ui.updateObjectivesPanel();

        const cx = Math.floor(spawn[0] / VC.CHUNK_X);
        const cz = Math.floor(spawn[2] / VC.CHUNK_Z);
        /* La carga inicial no necesita todo el render distance: el resto se
         * genera en streaming al entrar en el mundo. */
        const radius = Math.min(U.clamp(this.settings.renderDistance, 2, 8), 2);
        await this.loadArea(cx, cz, radius, (p) => {
          this.ui.setLoadingProgress(0.05 + p * 0.88, 'Generando terreno, cuevas y biomas…');
        });

        this.placePlayerAtSafeSpawn(spawn);
        this.ui.setLoadingProgress(0.97, 'Invocando criaturas…');
        await U.nextFrame();
        this.entities.spawnInitialMobs(5);
        this.renderer.resize();
        this.state = 'playing';
        this.ui.setLoadingProgress(1, '¡Listo!');
        await U.nextFrame();
        this.ui.startPlaying();
        this.autosaveTimer = 0;
        this.playTime = 0;
        this.lastTime = performance.now();
        if (gameMode === 'creative') {
          this.ui.toast('Modo creativo · doble Espacio para volar', 'mode');
        } else {
          this.ui.toast('Objetivos activados · pulsa E para el inventario', 'success');
          setTimeout(() => {
            if (this.state === 'playing') {
              this.ui.toast('Golpea un tronco para empezar a talar', 'info');
            }
          }, 2600);
        }
      } catch (error) {
        console.error(error);
        this.state = 'menu';
        this.teardownWorld();
        this.ui.showMenu();
        this.ui.toast('No se pudo crear el mundo: ' + (error.message || error), 'error');
      } finally {
        this.creating = false;
      }
    }

    async continueGame() {
      if (this.creating) return;
      const data = this.getSaveData();
      if (!data || !data.world) {
        this.ui.toast('No hay una partida guardada válida', 'error');
        return;
      }
      this.creating = true;
      try {
        if (!this.texturesReady) {
          await this.textures.load(() => {});
          this.texturesReady = true;
        }
        this.teardownWorld();
        this.state = 'loading';
        this.clearInput();
        this.exitPointerLock();
        this.ui.showLoading({ seed: data.world.seed, name: data.world.name || data.name });
        this.ui.setLoadingProgress(0.03, 'Leyendo la partida…');
        await U.nextFrame();

        const world = new VC.World({
          seed: data.world.seed,
          type: data.world.type || 'normal',
          name: data.world.name || data.name || 'Mi mundo'
        });
        world.loadFromSave(data.world);
        const nether = new VC.World({
          seed: data.world.seed,
          type: 'nether',
          name: 'Nether',
          dimension: 'nether'
        });
        if (data.nether) nether.loadFromSave(data.nether);
        this.dimension = data.dimension === 'nether' ? 'nether' : 'overworld';
        this.worlds = { overworld: world, nether };
        this.world = this.worlds[this.dimension];
        const player = new VC.Player(this.world, this, {
          spawn: data.player && data.player.spawn ? data.player.spawn : world.spawn || [0.5, 50, 0.5],
          gameMode: data.player && data.player.gameMode === 'creative' ? 'creative' : 'survival'
        });
        player.load(data.player || {});
        player.world = this.world;
        this.player = player;
        this.entities = new VC.EntityManager(this.world, player, this);
        this.entityManagers = {
          overworld: this.dimension === 'overworld' ? this.entities : new VC.EntityManager(world, player, this),
          nether: this.dimension === 'nether' ? this.entities : new VC.EntityManager(nether, player, this)
        };
        this.portalSystem.cooldown = 0;
        this.portalSystem.insideTime = 0;
        this.particles.clear();
        this.stats = { mobsKilled: 0, itemsCrafted: 0, objectives: 0, ...(data.stats || {}) };
        this.ui.loadObjectives(data.objectives || []);
        this.ui.updateObjectivesPanel();

        const centerX = Math.floor(player.pos[0] / VC.CHUNK_X);
        const centerZ = Math.floor(player.pos[2] / VC.CHUNK_Z);
        const radius = Math.min(U.clamp(this.settings.renderDistance, 2, 8), 2);
        await this.loadArea(centerX, centerZ, radius, (p) => {
          this.ui.setLoadingProgress(0.05 + p * 0.88, 'Reconstruyendo chunks y luz…');
        });

        if (player.health <= 0) {
          player.health = player.maxHealth;
          player.dead = false;
          player.pos = (data.player && data.player.spawn ? data.player.spawn.slice() : world.spawn.slice());
          player.setSpawnFromWorld();
        }
        this.ensurePlayerNotSuffocating();
        this.ui.setLoadingProgress(0.97, 'Listo para continuar…');
        await U.nextFrame();
        if (this.dimension === 'nether' && this.entities.spawnInitialNetherMobs) {
          this.entities.spawnInitialNetherMobs(3);
        } else {
          this.entities.spawnInitialMobs(3);
        }
        this.renderer.resize();
        this.state = 'playing';
        this.ui.startPlaying();
        this.ui.setLoadingProgress(1, 'Partida cargada');
        this.autosaveTimer = 0;
        this.playTime = Number(data.playTime) || 0;
        this.lastTime = performance.now();
        this.ui.toast('Partida cargada', 'success');
      } catch (error) {
        console.error(error);
        this.state = 'menu';
        this.teardownWorld();
        this.ui.showMenu();
        this.ui.toast('No se pudo cargar la partida', 'error');
      } finally {
        this.creating = false;
      }
    }

    async loadArea(centerX, centerZ, radius, onProgress) {
      const list = [];
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          list.push({ cx: centerX + dx, cz: centerZ + dz, dist: dx * dx + dz * dz });
        }
      }
      list.sort((a, b) => a.dist - b.dist);
      const total = list.length;
      /* Fase 1: generar todo el terreno. */
      for (let i = 0; i < total; i++) {
        const item = list[i];
        this.world.ensureChunk(item.cx, item.cz);
        if (i % 2 === 0) {
          if (onProgress) onProgress((i + 1) / total * 0.55);
          await U.nextFrame();
        }
      }
      /* Fase 2: mallar cuando los vecinos ya existen, para que la luz de
       * borde y la oclusión ambiental sean correctas. */
      for (let i = 0; i < total; i++) {
        const item = list[i];
        const chunk = this.world.getChunk(item.cx, item.cz);
        if (chunk) {
          chunk.meshDirty = true;
          this.buildChunkMesh(chunk);
        }
        if (i % 2 === 0) {
          if (onProgress) onProgress(0.55 + (i + 1) / total * 0.45);
          await U.nextFrame();
        }
      }
      if (onProgress) onProgress(1);
    }

    buildChunkMesh(chunk) {
      if (!chunk || !chunk.generated || !this.renderer || !this.mesher) return;
      if (chunk.lightDirty) this.world.computeLight(chunk);
      const mesh = this.mesher.build(this.world, chunk);
      chunk.mesh = mesh;
      chunk.meshDirty = false;
      this.renderer.uploadChunk(chunk);
    }

    setDimensionContext(dimension) {
      if (!this.worlds || !this.worlds[dimension]) return false;
      this.dimension = dimension;
      this.world = this.worlds[dimension];
      if (this.player) this.player.world = this.world;
      if (this.entityManagers) this.entities = this.entityManagers[dimension];
      return true;
    }

    ensureAreaAround(world, x, z, radius = 2) {
      const pcx = Math.floor(x / VC.CHUNK_X);
      const pcz = Math.floor(z / VC.CHUNK_Z);
      const chunks = [];
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          chunks.push(world.ensureChunk(pcx + dx, pcz + dz));
        }
      }
      for (const chunk of chunks) {
        if (chunk.lightDirty) world.computeLight(chunk);
        this.buildChunkMesh(chunk);
      }
    }

    enterDimension(dimension, portal) {
      if (!this.worlds || !portal || !this.worlds[dimension]) return false;
      const world = this.worlds[dimension];
      this.ensureAreaAround(world, portal.x, portal.z, 2);
      this.setDimensionContext(dimension);
      const player = this.player;
      const axis = portal.axis || 0;
      const normal = axis === 0 ? [0, 0, 1] : [1, 0, 0];
      const canStand = (sign) => {
        const x = Math.floor(portal.x + normal[0] * sign * 0.95);
        const z = Math.floor(portal.z + normal[2] * sign * 0.95);
        const y = Math.floor(portal.y + 0.12);
        if (world.isSolid(x, y, z)) return false;
        if (world.isSolid(x, y + 1, z)) return false;
        return true;
      };
      let sign = 1;
      if (!canStand(1) && canStand(-1)) sign = -1;
      const x = portal.x + normal[0] * sign * 0.95;
      const z = portal.z + normal[2] * sign * 0.95;
      const y = portal.y + 0.02;
      player.pos = [x, y, z];
      player.vel = [0, 0, 0];
      player.onGround = false;
      player.fallDistance = 0;
      player.fallStartY = y;
      player.yaw = axis === 0
        ? (sign > 0 ? Math.PI : 0)
        : (sign > 0 ? Math.PI / 2 : -Math.PI / 2);
      VC.ensureEntityFree(world, player, true);
      if (VC.isEntityEmbedded(world, player)) {
        const safe = this.findSafeSurface(portal.x, portal.z);
        player.pos = [safe[0] + 0.5, safe[1] + 1.06, safe[2] + 0.5];
      }
      this.particles.clear();
      this.portalSystem.cooldown = 3.0;
      this.portalSystem.insideTime = 0;
      this.autosaveTimer = 0;
      if (dimension === 'nether' && this.entities.mobs.length === 0 &&
          this.entities.spawnInitialNetherMobs) {
        this.entities.spawnInitialNetherMobs(4);
      }
      this.ui.toast(
        dimension === 'nether' ? 'Has entrado al Nether' : 'Has vuelto al Overworld',
        'mode'
      );
      if (this.sound && dimension === 'nether') this.sound.playNetherAmbient();
      return true;
    }

    placePlayerAtSafeSpawn(preferred) {
      const world = this.world;
      const player = this.player;
      const spawn = this.findSafeSurface(preferred[0], preferred[2]);
      player.pos = [spawn[0] + 0.5, spawn[1] + 1.06, spawn[2] + 0.5];
      player.spawn = player.pos.slice();
      player.setSpawn(player.pos.slice());
      player.vel = [0, 0, 0];
      player.onPlayerMovedInstantly();
    }

    findSafeSurface(x, z) {
      const world = this.world;
      const baseX = Math.floor(x);
      const baseZ = Math.floor(z);
      let best = null;
      for (let radius = 0; radius <= 12; radius++) {
        for (let dz = -radius; dz <= radius; dz++) {
          for (let dx = -radius; dx <= radius; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue;
            const tx = baseX + dx;
            const tz = baseZ + dz;
            if (!world.isLoaded(tx, tz)) continue;
            const top = world.getTopSolid(tx, tz);
            const ground = world.getBlock(tx, top, tz);
            const def = VC.BLOCKS[ground];
            if (!def || def.fluid) continue;
            if (def.name.endsWith('_leaves') || def.name.endsWith('_log')) continue;
            const a = world.getBlock(tx, top + 1, tz);
            const b = world.getBlock(tx, top + 2, tz);
            if (a === 0 && b === 0) return [tx, top, tz];
            if (!best) best = [tx, top, tz];
          }
        }
      }
      if (best) return best;
      const top = world.getTopSolid(baseX, baseZ);
      return [baseX, top, baseZ];
    }

    ensurePlayerNotSuffocating() {
      if (!this.player || !this.world) return;
      const p = this.player;
      /* Primero intenta expulsar la hitbox con el nuevo resolutor. */
      if (VC.isEntityEmbedded(this.world, p)) {
        VC.ensureEntityFree(this.world, p, true);
      }
      if (VC.isEntityEmbedded(this.world, p)) {
        const safe = this.findSafeSurface(p.pos[0], p.pos[2]);
        p.pos = [safe[0] + 0.5, safe[1] + 1.06, safe[2] + 0.5];
        p.spawn = p.pos.slice();
        p.vel = [0, 0, 0];
        p.onPlayerMovedInstantly();
      }
    }

    /* ---------------------------------------------------------------------
     * Streaming de chunks
     * -------------------------------------------------------------------*/
    streamChunks(dt) {
      if (!this.world || !this.player) return;
      const world = this.world;
      const px = Math.floor(this.player.pos[0] / VC.CHUNK_X);
      const pz = Math.floor(this.player.pos[2] / VC.CHUNK_Z);
      const rd = this.settings.renderDistance;

      world.processLightQueue(1);

      /* Mallas pendientes cercanas */
      const dirty = [];
      for (const chunk of world.chunks.values()) {
        if (!chunk.meshDirty) continue;
        const d = Math.max(Math.abs(chunk.cx - px), Math.abs(chunk.cz - pz));
        if (d <= rd + 1) dirty.push({ chunk, dist: d });
      }
      dirty.sort((a, b) => a.dist - b.dist);
      const meshStart = performance.now();
      for (const item of dirty) {
        if (performance.now() - meshStart > 7) break;
        const chunk = item.chunk;
        if (chunk.lightDirty) world.computeLight(chunk);
        this.buildChunkMesh(chunk);
      }

      /* Chunks que faltan, de cerca a lejos */
      const missing = [];
      for (let dz = -rd; dz <= rd; dz++) {
        for (let dx = -rd; dx <= rd; dx++) {
          const cx = px + dx;
          const cz = pz + dz;
          if (!world.getChunk(cx, cz)) {
            missing.push({ cx, cz, dist: dx * dx + dz * dz });
          }
        }
      }
      missing.sort((a, b) => a.dist - b.dist);
      const genStart = performance.now();
      for (const item of missing) {
        if (performance.now() - genStart > 8) break;
        const chunk = world.generateChunk(item.cx, item.cz);
        /* Los vecinos ya mallados deben recalcular sus bordes con la nueva luz. */
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dz === 0) continue;
            const neighbor = world.getChunk(item.cx + dx, item.cz + dz);
            if (neighbor) neighbor.meshDirty = true;
          }
        }
        this.buildChunkMesh(chunk);
        if (performance.now() - genStart > 8) break;
      }

      this.unloadTimer += dt;
      if (this.unloadTimer > 5) {
        this.unloadTimer = 0;
        world.unloadFar(this.player.pos[0], this.player.pos[2], rd + 3);
      }
    }

    /* ---------------------------------------------------------------------
     * Eventos de juego
     * -------------------------------------------------------------------*/
    onBlockBroken(def) {
      if (this.ui) this.ui.notifyBlockBroken(def);
    }

    onBlockPlaced(def) {
      if (this.ui) this.ui.notifyBlockPlaced(def);
    }

    onMobKilled() {
      this.stats.mobsKilled = (this.stats.mobsKilled || 0) + 1;
    }

    onPlayerAte() {
      /* Espacio para futuras estadísticas. */
    }

    onPlayerDeath() {
      if (this.state === 'dead') return;
      this.state = 'dead';
      this.clearInput();
      this.exitPointerLock();
      this.mouseLeft = false;
      this.mouseRight = false;
      this.ui.showDeath('La oscuridad te alcanzó.');
      this.sound.playHurt();
    }

    respawnPlayer() {
      if (!this.player || !this.world) return;
      const player = this.player;
      if (this.dimension !== 'overworld') {
        this.setDimensionContext('overworld');
        this.ensureAreaAround(this.world, player.spawn[0], player.spawn[2], 1);
      }
      player.dead = false;
      player.health = player.maxHealth;
      player.air = player.maxAir;
      player.eating = null;
      player.resetMining();
      player.vel = [0, 0, 0];
      const safe = this.findSafeSurface(player.spawn[0], player.spawn[2]);
      player.pos = [safe[0] + 0.5, safe[1] + 1.06, safe[2] + 0.5];
      player.spawn = player.pos.slice();
      this.ensurePlayerNotSuffocating();
      this.state = 'playing';
      this.autosaveTimer = 0;
      this.lastTime = performance.now();
      this.ui.startPlaying();
      this.ui.toast('Has reaparecido', 'success');
    }

    teleportPlayer(x, y, z) {
      if (!this.world || !this.player) return;
      if (!this.world.isLoaded(x, z)) {
        this.world.generateChunk(Math.floor(x / VC.CHUNK_X), Math.floor(z / VC.CHUNK_Z));
      }
      this.player.pos = [x, y, z];
      this.player.vel = [0, 0, 0];
      this.player.onPlayerMovedInstantly();
      this.ensurePlayerNotSuffocating();
    }

    /* ---------------------------------------------------------------------
     * Guardado
     * -------------------------------------------------------------------*/
    saveGame(silent = false) {
      if (!this.world || !this.player) return false;
      try {
        const save = {
          version: 2,
          dimension: this.dimension,
          name: this.worlds ? this.worlds.overworld.name : this.world.name,
          gameMode: this.player.gameMode,
          savedAt: Date.now(),
          day: this.world.getDayNumber(),
          playTime: this.playTime,
          world: this.worlds ? this.worlds.overworld.serialize() : this.world.serialize(),
          nether: this.worlds ? this.worlds.nether.serialize() : null,
          player: this.player.serialize(),
          objectives: this.ui.serializeObjectives(),
          stats: { ...this.stats }
        };
        localStorage.setItem(VC.STORAGE.SAVE, JSON.stringify(save));
        if (!silent) {
          this.ui.toast('Partida guardada', 'success');
          this.ui.refreshMenu();
        }
        return true;
      } catch (e) {
        console.error(e);
        if (this.ui) this.ui.toast('No se pudo guardar (almacenamiento lleno)', 'error');
        return false;
      }
    }

    getSaveData() {
      try {
        const raw = localStorage.getItem(VC.STORAGE.SAVE);
        if (!raw) return null;
        return JSON.parse(raw);
      } catch (e) {
        return null;
      }
    }

    hasSave() {
      return !!this.getSaveInfo();
    }

    getSaveInfo() {
      const data = this.getSaveData();
      if (!data || !data.world) return null;
      return {
        name: data.world.name || data.name || 'Mundo',
        gameMode: data.gameMode || 'survival',
        day: data.day || 1,
        savedAt: data.savedAt || 0,
        seed: data.world.seed
      };
    }

    deleteSave() {
      try {
        localStorage.removeItem(VC.STORAGE.SAVE);
      } catch (e) {
        /* silencioso */
      }
    }

    saveAndQuit() {
      if (this.world && this.player) {
        this.saveGame(true);
        this.ui.toast('Partida guardada', 'success');
      }
      this.returnToMenu();
    }

    quitToTitle() {
      if (this.world && this.player) {
        if (this.player.dead) {
          this.player.dead = false;
          this.player.health = this.player.maxHealth;
          const safe = this.findSafeSurface(this.player.spawn[0], this.player.spawn[2]);
          this.player.pos = [safe[0] + 0.5, safe[1] + 1.06, safe[2] + 0.5];
          this.player.spawn = this.player.pos.slice();
        }
        this.saveGame(true);
      }
      this.returnToMenu();
    }

    returnToMenu() {
      this.exitPointerLock();
      this.clearInput();
      this.teardownWorld();
      this.state = 'menu';
      this.ui.showMenu();
      this.autosaveTimer = 0;
      if (this.sound) this.sound.resume();
    }

    teardownWorld() {
      if (this.renderer) {
        const worlds = this.worlds ? Object.values(this.worlds) : (this.world ? [this.world] : []);
        for (const world of worlds) {
          for (const chunk of world.chunks.values()) {
            if (chunk.gpu) this.renderer.deleteChunk(chunk);
          }
        }
      }
      this.world = null;
      this.worlds = null;
      this.entityManagers = null;
      this.dimension = 'overworld';
      this.player = null;
      this.entities = null;
      this.particles.clear();
    }

    /* ---------------------------------------------------------------------
     * Estadísticas
     * -------------------------------------------------------------------*/
    getPauseStats() {
      if (!this.world || !this.player) {
        return { day: 1, time: '--:--', mined: 0, placed: 0, kills: 0, distance: '0 m' };
      }
      return {
        day: this.world.getDayNumber(),
        time: U.formatClock(this.world.getTimeOfDay()),
        mined: this.player.stats.blocksMined,
        placed: this.player.stats.blocksPlaced,
        kills: this.stats.mobsKilled || 0,
        distance: Math.round(this.player.stats.distance) + ' m'
      };
    }

    getDeathStats() {
      return this.getPauseStats();
    }

    isPlaying() {
      return this.state === 'playing';
    }
  }

  /* Arranque */
  window.addEventListener('DOMContentLoaded', () => {
    window.cubemundo = new Game();
  });
})();
