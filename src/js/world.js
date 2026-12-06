/* ============================================================================
 * Cubemundo — world.js
 * Chunks, generación procedural, iluminación, colisiones, hornos y guardado.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;
  const U = VC.utils;
  const SX = VC.CHUNK_X;
  const SY = VC.CHUNK_Y;
  const SZ = VC.CHUNK_Z;
  const VOL = VC.CHUNK_VOLUME;

  const B = VC.getBlockId;

  /* -------------------------------------------------------------------------
   * Chunk
   * -----------------------------------------------------------------------*/
  class Chunk {
    constructor(cx, cz) {
      this.cx = cx;
      this.cz = cz;
      this.blocks = new Uint8Array(VOL);
      this.meta = new Uint8Array(VOL);
      this.skyLight = new Uint8Array(VOL);
      this.blockLight = new Uint8Array(VOL);
      this.heightMap = new Int16Array(SX * SZ);
      this.generated = false;
      this.lightDirty = true;
      this.meshDirty = true;
      this.mesh = null;
      this.meshVersion = 0;
      this.lastSeen = 0;
      this.entities = [];
    }

    index(x, y, z) {
      return x + z * SX + y * SX * SZ;
    }

    get(x, y, z) {
      if (x < 0 || x >= SX || y < 0 || y >= SY || z < 0 || z >= SZ) return 0;
      return this.blocks[this.index(x, y, z)];
    }

    getMeta(x, y, z) {
      if (x < 0 || x >= SX || y < 0 || y >= SY || z < 0 || z >= SZ) return 0;
      return this.meta[this.index(x, y, z)];
    }

    set(x, y, z, id, meta = 0) {
      if (x < 0 || x >= SX || y < 0 || y >= SY || z < 0 || z >= SZ) return;
      const i = this.index(x, y, z);
      this.blocks[i] = id;
      this.meta[i] = meta;
    }

    setMeta(x, y, z, meta) {
      if (x < 0 || x >= SX || y < 0 || y >= SY || z < 0 || z >= SZ) return;
      this.meta[this.index(x, y, z)] = meta;
    }

    topSolid(columnX, columnZ) {
      for (let y = SY - 1; y >= 0; y--) {
        const id = this.blocks[this.index(columnX, y, columnZ)];
        if (id === 0) continue;
        const def = VC.BLOCKS[id];
        if (def && def.collision) return y;
      }
      return 0;
    }

    rebuildHeightMap() {
      for (let z = 0; z < SZ; z++) {
        for (let x = 0; x < SX; x++) {
          let top = 0;
          for (let y = SY - 1; y >= 0; y--) {
            const id = this.blocks[this.index(x, y, z)];
            if (id === 0) continue;
            const def = VC.BLOCKS[id];
            if (def && def.collision) {
              top = y;
              break;
            }
          }
          this.heightMap[x + z * SX] = top;
        }
      }
    }
  }

  /* -------------------------------------------------------------------------
   * World
   * -----------------------------------------------------------------------*/
  class World {
    constructor(options = {}) {
      this.seed = options.seed >>> 0 || 12345;
      this.dimension = options.dimension === 'nether' ? 'nether' : 'overworld';
      this.type = this.dimension === 'nether' ? 'nether' : (options.type || 'normal');
      this.name = options.name || (this.dimension === 'nether' ? 'Nether' : 'Mundo');
      /* El Nether usa una semilla derivada para que su relieve no sea el
       * mismo que el del overworld, pero se guarda la semilla original. */
      this.generationSeed = this.dimension === 'nether'
        ? (this.seed ^ 0x4e455448) >>> 0
        : this.seed;
      this.noise = new VC.SimplexNoise(this.generationSeed);
      this.noiseB = new VC.SimplexNoise((this.generationSeed ^ 0x9e3779b9) >>> 0);
      this.noiseC = new VC.SimplexNoise((this.generationSeed ^ 0x85ebca6b) >>> 0);
      this.rng = new VC.Random(this.generationSeed ^ 0x51ed270b);

      this.chunks = new Map();
      this.changes = new Map();
      this.furnaces = new Map();
      this.portals = [];
      this.lightQueue = new Set();
      this.timeSeconds = 0;
      this.furnaceAccumulator = 0;
      this.spawn = null;
      this.lastChunkX = 0;
      this.lastChunkZ = 0;
      this.onChunkUnload = null;
      this.totalBlocksChanged = 0;

      this.bedrockId = VC.getBlockId('bedrock');
      this.waterId = VC.getBlockId('water');
      this.lavaId = VC.getBlockId('lava');
      this.airId = 0;

      /* Lookup de paso de luz por id; evita resolver la definición en cada
       * vecino durante la propagación de luz. */
      this.passableById = new Uint8Array(256);
      for (let id = 0; id < VC.BLOCKS.length; id++) {
        const def = VC.BLOCKS[id];
        this.passableById[id] = (id === 0 || (def && !def.opaque)) ? 1 : 0;
      }
    }

    /* ---------------------------------------------------------------------
     * Acceso básico
     * -------------------------------------------------------------------*/
    key(cx, cz) {
      return cx + ',' + cz;
    }

    getChunk(cx, cz) {
      return this.chunks.get(this.key(cx, cz)) || null;
    }

    getChunkAt(x, z) {
      return this.getChunk(Math.floor(x / SX), Math.floor(z / SZ));
    }

    chunkCoord(x) {
      return Math.floor(x / SX);
    }

    getBlock(x, y, z) {
      if (y < 0) return this.bedrockId;
      if (y >= SY) return 0;
      const cx = Math.floor(x / SX);
      const cz = Math.floor(z / SZ);
      const chunk = this.chunks.get(this.key(cx, cz));
      if (!chunk) return 0;
      return chunk.blocks[(x - cx * SX) + (z - cz * SZ) * SX + y * SX * SZ];
    }

    getBlockMeta(x, y, z) {
      if (y < 0 || y >= SY) return 0;
      const cx = Math.floor(x / SX);
      const cz = Math.floor(z / SZ);
      const chunk = this.chunks.get(this.key(cx, cz));
      if (!chunk) return 0;
      return chunk.meta[(x - cx * SX) + (z - cz * SZ) * SX + y * SX * SZ];
    }

    isLoaded(x, z) {
      return this.chunks.has(this.key(Math.floor(x / SX), Math.floor(z / SZ)));
    }

    getDefAt(x, y, z) {
      return VC.BLOCKS[this.getBlock(x, y, z)] || VC.BLOCKS[0];
    }

    isSolid(x, y, z) {
      const id = this.getBlock(x, y, z);
      if (id === 0) return false;
      const def = VC.BLOCKS[id];
      return !!(def && def.collision);
    }

    isOpaque(x, y, z) {
      const id = this.getBlock(x, y, z);
      if (id === 0) return false;
      const def = VC.BLOCKS[id];
      return !!(def && def.opaque);
    }

    isLightPassable(id) {
      if (id === 0) return true;
      const def = VC.BLOCKS[id];
      return !!(def && !def.opaque);
    }

    getSkyLight(x, y, z) {
      if (y < 0) return 0;
      if (y >= SY) return this.dimension === 'nether' ? 5 : 15;
      const cx = Math.floor(x / SX);
      const cz = Math.floor(z / SZ);
      const chunk = this.chunks.get(this.key(cx, cz));
      if (!chunk) return this.dimension === 'nether' ? 5 : (y >= VC.SEA_LEVEL + 4 ? 15 : 0);
      return chunk.skyLight[(x - cx * SX) + (z - cz * SZ) * SX + y * SX * SZ];
    }

    getBlockLight(x, y, z) {
      if (y < 0 || y >= SY) return 0;
      const cx = Math.floor(x / SX);
      const cz = Math.floor(z / SZ);
      const chunk = this.chunks.get(this.key(cx, cz));
      if (!chunk) return 0;
      return chunk.blockLight[(x - cx * SX) + (z - cz * SZ) * SX + y * SX * SZ];
    }

    getLightPacked(x, y, z) {
      return this.getSkyLight(x, y, z) * 16 + this.getBlockLight(x, y, z);
    }

    /* ---------------------------------------------------------------------
     * Altura y biomas
     * -------------------------------------------------------------------*/
    heightAt(x, z) {
      if (this.dimension === 'nether') return 40;
      if (this.type === 'flat') return 44;
      const n = this.noise;
      const continent = n.fbm2(x * 0.0022, z * 0.0022, 4);
      const hills = n.fbm2(x * 0.010 + 37, z * 0.010 - 91, 3);
      const ridge = n.ridged2(x * 0.004 - 210, z * 0.004 + 120, 4);
      let h = VC.SEA_LEVEL + continent * 17 + hills * 5;
      h += Math.pow(Math.max(0, ridge - 0.55), 1.55) * 95;
      /* Plataformas oceánicas suaves */
      if (h < VC.SEA_LEVEL - 6) {
        h = VC.SEA_LEVEL - 6 + (h - (VC.SEA_LEVEL - 6)) * 0.45;
      }
      return U.clamp(Math.floor(h), 4, SY - 6);
    }

    biomeAt(x, z, height = this.heightAt(x, z)) {
      if (this.dimension === 'nether') return 'nether';
      if (height < VC.SEA_LEVEL - 1) return 'ocean';
      if (height <= VC.SEA_LEVEL + 1) return 'beach';
      const n = this.noiseB;
      const temp = n.fbm2(x * 0.0038 + 800, z * 0.0038 - 420, 3);
      const humid = n.fbm2(x * 0.0046 - 600, z * 0.0046 + 730, 3);
      if (height > 74) return temp < -0.15 ? 'snowy' : 'mountains';
      if (temp < -0.34) return 'snowy';
      if (temp > 0.34 && humid < 0.03) return 'desert';
      if (temp < -0.08) return 'taiga';
      if (humid > 0.27 && temp > 0.02) return 'forest';
      if (humid > 0.12 && temp < 0.03) return 'birch_forest';
      return 'plains';
    }

    biomeLabel(x, z) {
      const name = this.biomeAt(x, z);
      return VC.BIOME_NAMES[name] || name;
    }

    isNether() {
      return this.dimension === 'nether';
    }

    /* ---------------------------------------------------------------------
     * Generación
     * -------------------------------------------------------------------*/
    generateChunk(cx, cz) {
      const existing = this.getChunk(cx, cz);
      if (existing) return existing;
      if (this.dimension === 'nether') return this.generateNetherChunk(cx, cz);
      const chunk = new Chunk(cx, cz);
      const baseX = cx * SX;
      const baseZ = cz * SZ;
      const heights = new Int16Array(SX * SZ);
      const biomes = new Array(SX * SZ);
      const air = 0;
      /* IDs hoistados: B() consulta un Map y se llamaba miles de veces. */
      const stoneId = B('stone');
      const dirtId = B('dirt');
      const grassId = B('grass_block');
      const sandId = B('sand');
      const sandstoneId = B('sandstone');
      const snowId = B('snow_block');
      const gravelId = B('gravel');
      const clayId = B('clay');
      const iceId = B('ice');
      const bedrockId = this.bedrockId;
      const waterId = this.waterId;
      const lavaId = this.lavaId;

      const setLocal = (x, y, z, id, meta = 0) => {
        if (x < 0 || x >= SX || y < 0 || y >= SY || z < 0 || z >= SZ) return;
        const i = x + z * SX + y * SX * SZ;
        chunk.blocks[i] = id;
        chunk.meta[i] = meta;
      };
      const getLocal = (x, y, z) => {
        if (x < 0 || x >= SX || y < 0 || y >= SY || z < 0 || z >= SZ) return 1;
        return chunk.blocks[x + z * SX + y * SX * SZ];
      };

      /* 1. Altura y superficies */
      const blocks = chunk.blocks;
      const yStride = SX * SZ;
      for (let z = 0; z < SZ; z++) {
        for (let x = 0; x < SX; x++) {
          const wx = baseX + x;
          const wz = baseZ + z;
          const h = this.heightAt(wx, wz);
          const biome = this.biomeAt(wx, wz, h);
          const col = x + z * SX;
          heights[col] = h;
          biomes[col] = biome;

          blocks[col] = bedrockId;
          if (U.hash2i(wx, wz, this.seed ^ 0xb01) < 0.6) blocks[col + yStride] = bedrockId;
          if (U.hash2i(wx, wz, this.seed ^ 0xb02) < 0.25) blocks[col + yStride * 2] = bedrockId;

          const isOcean = h < VC.SEA_LEVEL;
          for (let y = 1; y <= h; y++) {
            let id = stoneId;
            const depth = h - y;
            if (depth < 3) {
              if (biome === 'desert') id = depth < 1 ? sandId : sandstoneId;
              else if (biome === 'beach' || isOcean) id = depth < 1 ? sandId : (depth < 3 ? sandstoneId : stoneId);
              else if (biome === 'snowy') id = depth < 1 ? snowId : dirtId;
              else if (biome === 'mountains' && h > 68) id = stoneId;
              else id = depth < 1 ? grassId : dirtId;
            }
            blocks[col + y * yStride] = id;
          }

          if (biome === 'mountains' && h > 78 && h > VC.SEA_LEVEL) {
            blocks[col + h * yStride] = snowId;
          }
          if (isOcean) {
            /* Suelo marino: arena cerca de la orilla, grava en profundidad */
            if (h < VC.SEA_LEVEL - 5 && U.hash2i(wx, wz, this.seed ^ 0x5ea) < 0.5) {
              blocks[col + h * yStride] = gravelId;
            }
            if (Math.abs(h - VC.SEA_LEVEL) < 4 && U.hash2i(wx, wz, this.seed ^ 0xc1a) < 0.18) {
              blocks[col + h * yStride] = clayId;
            }
          }
        }
      }

      /* 2. Agua y hielo */
      for (let z = 0; z < SZ; z++) {
        for (let x = 0; x < SX; x++) {
          const wx = baseX + x;
          const wz = baseZ + z;
          const h = heights[x + z * SX];
          const biome = biomes[x + z * SX];
          const col = x + z * SX;
          for (let y = h + 1; y <= VC.SEA_LEVEL; y++) {
            blocks[col + y * yStride] = waterId;
          }
          if (biome === 'snowy' && h < VC.SEA_LEVEL) {
            blocks[col + VC.SEA_LEVEL * yStride] = iceId;
          }
        }
      }

      /* 3. Cuevas */
      if (this.type !== 'flat') {
        const noise = this.noise;
        const noiseB = this.noiseB;
        const noiseC = this.noiseC;
        for (let z = 0; z < SZ; z++) {
          for (let x = 0; x < SX; x++) {
            const wx = baseX + x;
            const wz = baseZ + z;
            const h = heights[x + z * SX];
            const maxY = Math.min(h - 3, 66);
            const col = x + z * SX;
            const nx = wx * 0.048;
            const nz = wz * 0.048;
            const nx2 = nx + 100;
            const nz2 = nz + 200;
            const caveX = wx * 0.022 + 500;
            const caveZ = wz * 0.022 - 300;
            let ny = 4 * 0.062;
            let caveY = 4 * 0.04;
            for (let y = 4; y <= maxY; y++, ny += 0.062, caveY += 0.04) {
              const c1 = noiseB.noise3D(nx, ny, nz);
              const c2 = noiseC.noise3D(nx2, ny + 40, nz2);
              const tunnel = c1 * c1 + c2 * c2 < 0.017;
              const cavern = y < 25 && noise.noise3D(caveX, caveY, caveZ) > 0.58;
              if (tunnel || cavern) {
                blocks[col + y * yStride] = air;
              }
            }
          }
        }
        /* 4. Lagos de lava en el fondo de las cuevas */
        for (let z = 0; z < SZ; z++) {
          for (let x = 0; x < SX; x++) {
            const col = x + z * SX;
            for (let y = 1; y <= 5; y++) {
              const idx = col + y * yStride;
              if (blocks[idx] === air && blocks[idx - yStride] !== air) {
                blocks[idx] = lavaId;
              }
            }
          }
        }
      }

      /* 5. Minerales (cada mineral usa su propia tirada determinista) */
      if (this.type !== 'flat') {
        const ores = [
          { id: B('coal_ore'), maxY: 66, chance: 0.0042, salt: 0xc01 },
          { id: B('iron_ore'), maxY: 48, chance: 0.0028, salt: 0x1e0 },
          { id: B('copper_ore'), maxY: 72, chance: 0.0038, salt: 0xc0b },
          { id: B('gold_ore'), maxY: 28, chance: 0.0010, salt: 0x901 },
          { id: B('redstone_ore'), maxY: 22, chance: 0.0013, salt: 0x2ed },
          { id: B('diamond_ore'), maxY: 15, chance: 0.00045, salt: 0xd1a }
        ];
        for (let y = 1; y < 70; y++) {
          for (let z = 0; z < SZ; z++) {
            const col = z * SX;
            for (let x = 0; x < SX; x++) {
              const idx = col + x + y * yStride;
              if (blocks[idx] !== stoneId) continue;
              const wx = baseX + x;
              const wz = baseZ + z;
              for (let oi = 0; oi < ores.length; oi++) {
                const ore = ores[oi];
                if (y > ore.maxY) continue;
                if (U.hash3i(wx, y, wz, this.seed ^ ore.salt) < ore.chance) {
                  blocks[idx] = ore.id;
                  break;
                }
              }
            }
          }
        }
      }

      /* 6. Vegetación pequeña */
      if (this.type !== 'flat') {
        for (let z = 0; z < SZ; z++) {
          for (let x = 0; x < SX; x++) {
            const wx = baseX + x;
            const wz = baseZ + z;
            const h = heights[x + z * SX];
            const biome = biomes[x + z * SX];
            if (h < VC.SEA_LEVEL) continue;
            const surface = getLocal(x, h, z);
            if (getLocal(x, h + 1, z) !== air) continue;
            const roll = U.hash2i(wx, wz, this.seed ^ 0x91a);
            const grass = surface === B('grass_block');
            const sand = surface === B('sand');
            const snow = surface === B('snow_block');

            if (grass) {
              if (biome === 'desert') {
                if (roll < 0.004) setLocal(x, h + 1, z, B('dead_bush'));
              } else if (roll < 0.11) {
                setLocal(x, h + 1, z, B('grass'));
              } else if (roll < 0.125) {
                const flower = U.hash2i(wx, wz, this.seed ^ 0xf10) < 0.5 ? B('dandelion') : B('poppy');
                setLocal(x, h + 1, z, flower);
              } else if (roll < 0.128 && (biome === 'forest' || biome === 'birch_forest')) {
                setLocal(x, h + 1, z, B('cornflower'));
              } else if (roll < 0.135 && (biome === 'taiga' || biome === 'forest')) {
                setLocal(x, h + 1, z, B('fern'));
              } else if (roll > 0.9992) {
                setLocal(x, h + 1, z, B('pumpkin'));
              }
            } else if (snow && roll < 0.012) {
              setLocal(x, h + 1, z, B('fern'));
            } else if (sand && biome === 'desert') {
              if (roll < 0.012) {
                const height = 1 + Math.floor(U.hash2i(wx, wz, this.seed ^ 0x0cac) * 3);
                for (let i = 1; i <= height; i++) {
                  if (getLocal(x, h + i, z) !== air) break;
                  setLocal(x, h + i, z, B('cactus'));
                }
              } else if (roll < 0.016) {
                setLocal(x, h + 1, z, B('dead_bush'));
              }
            }
          }
        }
      }

      /* 6b. Caña de azúcar junto al agua y champiñones en zonas húmedas. */
      if (this.type !== 'flat') {
        for (let z = 0; z < SZ; z++) {
          for (let x = 0; x < SX; x++) {
            const wx = baseX + x;
            const wz = baseZ + z;
            const h = heights[x + z * SX];
            const biome = biomes[x + z * SX];
            if (h < VC.SEA_LEVEL - 1) continue;
            const surface = getLocal(x, h, z);
            if (surface !== B('grass_block') && surface !== B('sand')) continue;
            let nearWater = false;
            for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              if (getLocal(x + dx, h, z + dz) === this.waterId) nearWater = true;
            }
            if (nearWater && U.hash2i(wx, wz, this.seed ^ 0xca6) < 0.06) {
              const height = 1 + Math.floor(U.hash2i(wx, wz, this.seed ^ 0xca7) * 3);
              for (let i = 1; i <= height; i++) {
                if (getLocal(x, h + i, z) !== 0) break;
                setLocal(x, h + i, z, B('sugar_cane'));
              }
            }
            if ((biome === 'forest' || biome === 'taiga' || biome === 'birch_forest') &&
                U.hash2i(wx, wz, this.seed ^ 0xca8) < 0.0025) {
              const mushroom = U.hash2i(wx, wz, this.seed ^ 0xca9) < 0.5
                ? B('red_mushroom') : B('brown_mushroom');
              if (getLocal(x, h + 1, z) === 0) setLocal(x, h + 1, z, mushroom);
            }
          }
        }
      }

      /* 7. Árboles. Se recorre un margen para que las copas crucen chunks. */
      if (this.type !== 'flat') {
        for (let oz = -3; oz < SZ + 3; oz++) {
          for (let ox = -3; ox < SX + 3; ox++) {
            const wx = baseX + ox;
            const wz = baseZ + oz;
            const biome = this.biomeAt(wx, wz);
            if (biome === 'ocean' || biome === 'beach' || biome === 'desert' || biome === 'mountains') continue;
            const density = biome === 'forest' ? 0.017 :
                            biome === 'birch_forest' ? 0.014 :
                            biome === 'taiga' ? 0.013 :
                            biome === 'snowy' ? 0.005 : 0.0032;
            if (U.hash2i(wx, wz, this.seed ^ 0x7ee) >= density) continue;
            const ground = this.heightAt(wx, wz);
            if (ground <= VC.SEA_LEVEL + 1) continue;
            /* Evita árboles pegados a otros árboles de forma caótica */
            if (U.hash2i(wx, wz, this.seed ^ 0x7ef) < 0.18) continue;
            let treeType = 'oak';
            if (biome === 'birch_forest') treeType = U.hash2i(wx, wz, this.seed ^ 0x7f0) < 0.78 ? 'birch' : 'oak';
            else if (biome === 'forest') treeType = U.hash2i(wx, wz, this.seed ^ 0x7f1) < 0.22 ? 'birch' : 'oak';
            else if (biome === 'taiga' || biome === 'snowy') treeType = 'spruce';
            this.placeTreePart(chunk, wx, ground, wz, treeType, setLocal, getLocal);
          }
        }
      }

      /* 8. Piedras decorativas */
      if (this.type !== 'flat') {
        for (let z = 0; z < SZ; z++) {
          for (let x = 0; x < SX; x++) {
            const wx = baseX + x;
            const wz = baseZ + z;
            if (U.hash2i(wx, wz, this.seed ^ 0xb0d) > 0.0018) continue;
            const h = heights[x + z * SX];
            const biome = biomes[x + z * SX];
            if (h <= VC.SEA_LEVEL || biome === 'desert' || biome === 'ocean') continue;
            if (getLocal(x, h, z) !== B('grass_block') && getLocal(x, h, z) !== B('snow_block')) continue;
            const r = U.hash2i(wx, wz, this.seed ^ 0xb0e);
            if (r < 0.33) {
              setLocal(x, h + 1, z, B('mossy_cobblestone'));
              setLocal(x + 1, h + 1, z, B('cobblestone'));
              setLocal(x, h + 1, z + 1, B('cobblestone'));
            } else if (r < 0.66) {
              setLocal(x, h + 1, z, B('cobblestone'));
              setLocal(x, h + 2, z, B('cobblestone'));
            } else {
              setLocal(x, h + 1, z, B('mossy_cobblestone'));
            }
          }
        }
      }

      /* 9. Cambios guardados */
      const chunkChanges = this.changes.get(this.key(cx, cz));
      if (chunkChanges) {
        for (const [idx, change] of chunkChanges) {
          chunk.blocks[idx] = change[0];
          chunk.meta[idx] = change[1];
        }
      }

      chunk.generated = true;
      this.chunks.set(this.key(cx, cz), chunk);
      chunk.rebuildHeightMap();
      this.computeLight(chunk);
      return chunk;
    }

    generateNetherChunk(cx, cz) {
      const chunk = new Chunk(cx, cz);
      const baseX = cx * SX;
      const baseZ = cz * SZ;
      const air = 0;
      const netherrack = B('netherrack');
      const soulSand = B('soul_sand');
      const quartzOre = B('quartz_ore');
      const magma = B('magma_block');
      const glowstone = B('glowstone');
      const lava = this.lavaId;

      const setLocal = (x, y, z, id, meta = 0) => {
        if (x < 0 || x >= SX || y < 0 || y >= SY || z < 0 || z >= SZ) return;
        const i = x + z * SX + y * SX * SZ;
        chunk.blocks[i] = id;
        chunk.meta[i] = meta;
      };
      const getLocal = (x, y, z) => {
        if (x < 0 || x >= SX || y < 0 || y >= SY || z < 0 || z >= SZ) return 1;
        return chunk.blocks[x + z * SX + y * SX * SZ];
      };

      /* 1. Masa de netherrack con techo irregular. */
      for (let z = 0; z < SZ; z++) {
        for (let x = 0; x < SX; x++) {
          const wx = baseX + x;
          const wz = baseZ + z;
          const n1 = this.noise.noise2D(wx * 0.011 + 30, wz * 0.011 - 60);
          const n2 = this.noiseB.noise2D(wx * 0.03 - 120, wz * 0.03 + 80);
          const ceiling = U.clamp(Math.floor(60 + n1 * 9 + n2 * 4), 48, 76);
          setLocal(x, 0, z, this.bedrockId);
          if (U.hash2i(wx, wz, this.seed ^ 0x6e01) < 0.7) setLocal(x, 1, z, this.bedrockId);
          if (U.hash2i(wx, wz, this.seed ^ 0x6e02) < 0.35) setLocal(x, 2, z, this.bedrockId);
          for (let y = 3; y <= ceiling; y++) setLocal(x, y, z, netherrack);

          /* 2. Cuevas, túneles y grandes cavernas. */
          for (let y = 4; y <= ceiling - 2; y++) {
            const c1 = this.noiseB.noise3D(wx * 0.045, y * 0.06, wz * 0.045);
            const c2 = this.noiseC.noise3D(wx * 0.052 + 70, y * 0.07 - 30, wz * 0.052 + 110);
            const tunnel = c1 * c1 + c2 * c2 < 0.018;
            const cavern = y > 29 && y < 47 &&
              this.noise.noise3D(wx * 0.024 + 200, y * 0.04, wz * 0.024 - 90) > 0.03;
            if (tunnel || cavern) setLocal(x, y, z, air);
          }
        }
      }

      /* 3. Mar de lava por debajo del nivel 31. */
      for (let z = 0; z < SZ; z++) {
        for (let x = 0; x < SX; x++) {
          for (let y = 4; y <= 31; y++) {
            if (getLocal(x, y, z) === air) setLocal(x, y, z, lava);
          }
        }
      }

      /* 4. Decoración: alma, magma, cuarzo y piedra luminosa. */
      for (let z = 0; z < SZ; z++) {
        for (let x = 0; x < SX; x++) {
          const wx = baseX + x;
          const wz = baseZ + z;
          for (let y = 4; y < SY - 2; y++) {
            const id = getLocal(x, y, z);
            if (id === netherrack) {
              if (getLocal(x, y + 1, z) === air) {
                const roll = U.hash2i(wx, wz, this.seed ^ 0x6e11);
                if (roll < 0.055 && y < 52) {
                  setLocal(x, y, z, soulSand);
                } else if (roll < 0.085 && y < 35) {
                  setLocal(x, y, z, magma);
                }
              }
              if (U.hash3i(wx, y, wz, this.seed ^ 0x6e12) < 0.0045) {
                setLocal(x, y, z, quartzOre);
              }
            } else if (id === air && y > 42 && getLocal(x, y + 1, z) === netherrack) {
              if (U.hash3i(wx, y, wz, this.seed ^ 0x6e13) < 0.009) {
                setLocal(x, y, z, glowstone);
                if (U.hash2i(wx, wz, this.seed ^ 0x6e14) < 0.4) {
                  setLocal(x + 1, y, z, glowstone);
                  setLocal(x, y, z + 1, glowstone);
                }
              }
            }
          }
        }
      }

      /* 5. Cambios guardados y cierre. */
      const chunkChanges = this.changes.get(this.key(cx, cz));
      if (chunkChanges) {
        for (const [idx, change] of chunkChanges) {
          chunk.blocks[idx] = change[0];
          chunk.meta[idx] = change[1];
        }
      }
      chunk.generated = true;
      this.chunks.set(this.key(cx, cz), chunk);
      chunk.rebuildHeightMap();
      this.computeLight(chunk);
      return chunk;
    }

    placeTreePart(chunk, wx, ground, wz, type, setLocal, getLocal) {
      const rng = new VC.Random(U.hash2i(wx, wz, this.seed ^ 0x7a2) * 4294967296 >>> 0);
      const baseX = chunk.cx * SX;
      const baseZ = chunk.cz * SZ;
      const local = (x, y, z) => [x - baseX, y, z - baseZ];

      let trunkHeight;
      let logId;
      let leafId;
      if (type === 'birch') {
        trunkHeight = 5 + rng.int(0, 2);
        logId = B('birch_log');
        leafId = B('birch_leaves');
      } else if (type === 'spruce') {
        trunkHeight = 6 + rng.int(0, 4);
        logId = B('spruce_log');
        leafId = B('spruce_leaves');
      } else {
        trunkHeight = 4 + rng.int(0, 3);
        logId = B('oak_log');
        leafId = B('oak_leaves');
      }

      const place = (x, y, z, id, soft = true) => {
        const [lx, lz] = local(x, z);
        if (lx < 0 || lx >= SX || lz < 0 || lz >= SZ) return;
        if (y < 0 || y >= SY) return;
        if (soft) {
          const cur = getLocal(lx, y, lz);
          const curDef = VC.BLOCKS[cur];
          const isLeaf = !!(curDef && curDef.name.endsWith('_leaves'));
          if (cur !== 0 && cur !== B('grass') && cur !== B('fern') && !isLeaf) return;
        }
        setLocal(lx, y, lz, id);
      };

      /* Tronco */
      for (let i = 1; i <= trunkHeight; i++) {
        const [lx, lz] = local(wx, wz);
        if (lx >= 0 && lx < SX && lz >= 0 && lz < SZ) {
          setLocal(lx, ground + i, lz, logId);
        }
      }

      const top = ground + trunkHeight;
      if (type === 'spruce') {
        for (let dy = -1; dy <= 2; dy++) {
          const y = top + dy;
          const layer = 2 - Math.floor(dy / 2);
          const r = U.clamp(layer, 0, 2);
          for (let dx = -r; dx <= r; dx++) {
            for (let dz = -r; dz <= r; dz++) {
              if (Math.abs(dx) === r && Math.abs(dz) === r && r > 1) continue;
              place(wx + dx, y, wz + dz, leafId);
            }
          }
        }
        place(wx, top + 3, wz, leafId);
        place(wx, top + 1, wz, leafId);
      } else {
        for (let dy = -2; dy <= 1; dy++) {
          const radius = dy < 0 ? 2 : 1;
          for (let dx = -radius; dx <= radius; dx++) {
            for (let dz = -radius; dz <= radius; dz++) {
              if (Math.abs(dx) === radius && Math.abs(dz) === radius) {
                if (rng.chance(0.55)) continue;
              }
              if (dx === 0 && dz === 0 && dy < 0) continue;
              place(wx + dx, top + dy, wz + dz, leafId);
            }
          }
        }
        place(wx, top + 2, wz, leafId);
      }
    }

    /* ---------------------------------------------------------------------
     * Iluminación
     * -------------------------------------------------------------------*/
    computeLight(chunk) {
      const sky = chunk.skyLight;
      const blockL = chunk.blockLight;
      sky.fill(0);
      blockL.fill(0);

      const blocks = chunk.blocks;
      const defs = VC.BLOCKS;
      const passable = this.passableById;
      const Y_STRIDE = SX * SZ;
      /* Chunks de 16×16: índices lineales con desplazamientos. */
      const X_MASK = SX - 1;
      const Z_MASK = SZ - 1;
      const X_SHIFT = 4;
      const Z_SHIFT = 4;
      const Y_SHIFT = 8;

      if (this.dimension === 'nether') {
        /* El Nether no tiene cielo: una luz ambiental tenue llena el aire y
         * las fuentes de luz de bloque (lava, glowstone, magma) hacen el resto. */
        for (let i = 0; i < VOL; i++) {
          if (passable[blocks[i]]) sky[i] = 5;
        }
      } else {
        /* Cielo: inicia en la capa superior y propaga hacia abajo sin perder luz. */
        const skyQueue = [];
        for (let z = 0; z < SZ; z++) {
          for (let x = 0; x < SX; x++) {
            const idx = x + z * SX + (SY - 1) * Y_STRIDE;
            if (passable[blocks[idx]]) {
              sky[idx] = 15;
              skyQueue.push(idx);
            }
          }
        }
        let head = 0;
        while (head < skyQueue.length) {
          const idx = skyQueue[head++];
          const level = sky[idx];
          if (level <= 0) continue;
          const x = idx & X_MASK;
          const z = (idx >> X_SHIFT) & Z_MASK;
          const y = idx >> Y_SHIFT;
          /* -Y: sin atenuación; el resto: -1 */
          if (y > 0) {
            const n = idx - Y_STRIDE;
            if (passable[blocks[n]] && sky[n] < level) {
              sky[n] = level;
              skyQueue.push(n);
            }
          }
          if (level > 1) {
            if (x > 0) {
              const n = idx - 1;
              if (passable[blocks[n]] && sky[n] < level - 1) { sky[n] = level - 1; skyQueue.push(n); }
            }
            if (x < SX - 1) {
              const n = idx + 1;
              if (passable[blocks[n]] && sky[n] < level - 1) { sky[n] = level - 1; skyQueue.push(n); }
            }
            if (z > 0) {
              const n = idx - SX;
              if (passable[blocks[n]] && sky[n] < level - 1) { sky[n] = level - 1; skyQueue.push(n); }
            }
            if (z < SZ - 1) {
              const n = idx + SX;
              if (passable[blocks[n]] && sky[n] < level - 1) { sky[n] = level - 1; skyQueue.push(n); }
            }
            if (y < SY - 1) {
              const n = idx + Y_STRIDE;
              if (passable[blocks[n]] && sky[n] < level - 1) { sky[n] = level - 1; skyQueue.push(n); }
            }
          }
        }
      }

      /* Luz de bloque: antorchas, lava, glowstone, hornos encendidos. */
      const blockQueue = [];
      for (let i = 0; i < VOL; i++) {
        const id = blocks[i];
        if (id === 0) continue;
        const def = defs[id];
        if (def && def.light > 0) {
          blockL[i] = def.light;
          blockQueue.push(i);
        }
      }
      let head = 0;
      while (head < blockQueue.length) {
        const idx = blockQueue[head++];
        const level = blockL[idx];
        if (level <= 1) continue;
        const x = idx & X_MASK;
        const z = (idx >> X_SHIFT) & Z_MASK;
        const y = idx >> Y_SHIFT;
        const next = level - 1;
        if (x > 0) {
          const n = idx - 1;
          if (passable[blocks[n]] && blockL[n] < next) { blockL[n] = next; blockQueue.push(n); }
        }
        if (x < SX - 1) {
          const n = idx + 1;
          if (passable[blocks[n]] && blockL[n] < next) { blockL[n] = next; blockQueue.push(n); }
        }
        if (z > 0) {
          const n = idx - SX;
          if (passable[blocks[n]] && blockL[n] < next) { blockL[n] = next; blockQueue.push(n); }
        }
        if (z < SZ - 1) {
          const n = idx + SX;
          if (passable[blocks[n]] && blockL[n] < next) { blockL[n] = next; blockQueue.push(n); }
        }
        if (y > 0) {
          const n = idx - Y_STRIDE;
          if (passable[blocks[n]] && blockL[n] < next) { blockL[n] = next; blockQueue.push(n); }
        }
        if (y < SY - 1) {
          const n = idx + Y_STRIDE;
          if (passable[blocks[n]] && blockL[n] < next) { blockL[n] = next; blockQueue.push(n); }
        }
      }

      chunk.lightDirty = false;
    }

    markLightDirty(cx, cz) {
      const chunk = this.getChunk(cx, cz);
      if (chunk) {
        chunk.lightDirty = true;
        this.lightQueue.add(this.key(cx, cz));
      }
    }

    processLightQueue(max = 1) {
      let processed = 0;
      for (const key of this.lightQueue) {
        if (processed >= max) break;
        const chunk = this.chunks.get(key);
        this.lightQueue.delete(key);
        if (!chunk || !chunk.generated) continue;
        this.computeLight(chunk);
        chunk.meshDirty = true;
        processed++;
      }
      return processed;
    }

    /* ---------------------------------------------------------------------
     * Modificación de bloques
     * -------------------------------------------------------------------*/
    setBlock(x, y, z, id, meta = 0, options = {}) {
      const record = options.record !== false;
      const skipGravity = options.skipGravity || false;
      if (y < 0 || y >= SY) return false;
      const cx = Math.floor(x / SX);
      const cz = Math.floor(z / SZ);
      const key = this.key(cx, cz);
      let chunk = this.chunks.get(key);
      if (!chunk) {
        if (options.generateIfMissing) chunk = this.generateChunk(cx, cz);
        else return false;
      }
      const lx = x - cx * SX;
      const lz = z - cz * SZ;
      const idx = lx + lz * SX + y * SX * SZ;
      const old = chunk.blocks[idx];
      if (old === id && chunk.meta[idx] === meta) return false;

      chunk.blocks[idx] = id;
      chunk.meta[idx] = meta;
      this.totalBlocksChanged++;

      if (record) {
        let map = this.changes.get(key);
        if (!map) {
          map = new Map();
          this.changes.set(key, map);
        }
        map.set(idx, [id, meta]);
      }

      /* Altura de la columna */
      let top = 0;
      for (let yy = SY - 1; yy >= 0; yy--) {
        const bid = chunk.blocks[lx + lz * SX + yy * SX * SZ];
        if (bid === 0) continue;
        const def = VC.BLOCKS[bid];
        if (def && def.collision) { top = yy; break; }
      }
      chunk.heightMap[lx + lz * SX] = top;

      chunk.lightDirty = true;
      this.lightQueue.add(key);
      chunk.meshDirty = true;
      this.markMeshDirty(lx, lz, cx, cz);

      /* Actualizaciones de bloques vecinos */
      if (!skipGravity) {
        if (y + 1 < SY) {
          const above = chunk.blocks[lx + lz * SX + (y + 1) * SX * SZ];
          const defAbove = VC.BLOCKS[above];
          if (defAbove && defAbove.gravity) {
            this.settleGravity(x, y + 1, z);
          }
        }
      }

      return true;
    }

    markMeshDirty(lx, lz, cx, cz) {
      const chunk = this.getChunk(cx, cz);
      if (chunk) chunk.meshDirty = true;
      if (lx === 0 && cx > -1000000) {
        const n = this.getChunk(cx - 1, cz);
        if (n) n.meshDirty = true;
      }
      if (lx === SX - 1) {
        const n = this.getChunk(cx + 1, cz);
        if (n) n.meshDirty = true;
      }
      if (lz === 0) {
        const n = this.getChunk(cx, cz - 1);
        if (n) n.meshDirty = true;
      }
      if (lz === SZ - 1) {
        const n = this.getChunk(cx, cz + 1);
        if (n) n.meshDirty = true;
      }
    }

    settleGravity(x, y, z) {
      const startId = this.getBlock(x, y, z);
      const def = VC.BLOCKS[startId];
      if (!def || !def.gravity) return false;
      if (y <= 1) return false;
      let targetY = y;
      for (let yy = y - 1; yy >= 1; yy--) {
        const below = this.getBlock(x, yy, z);
        if (below !== 0) {
          const bdef = VC.BLOCKS[below];
          if (bdef && bdef.collision) break;
        }
        targetY = yy;
      }
      if (targetY === y) return false;
      const meta = this.getBlockMeta(x, y, z);
      this.setBlock(x, y, z, 0, 0, { skipGravity: true });
      this.setBlock(x, targetY, z, startId, meta, { skipGravity: true });
      /* Encadena bloques que estuvieran encima. */
      const aboveId = this.getBlock(x, y + 1, z);
      const aboveDef = VC.BLOCKS[aboveId];
      if (aboveDef && aboveDef.gravity) {
        this.settleGravity(x, y + 1, z);
      }
      return true;
    }

    getTopSolid(x, z) {
      const chunk = this.getChunkAt(x, z);
      if (!chunk) return this.heightAt(x, z);
      const lx = ((x % SX) + SX) % SX;
      const lz = ((z % SZ) + SZ) % SZ;
      return chunk.heightMap[lx + lz * SX];
    }

    /* ---------------------------------------------------------------------
     * Raycast DDA
     * -------------------------------------------------------------------*/
    raycast(origin, direction, maxDist = VC.PLAYER_REACH) {
      const dir = U.vec3.normalize(direction);
      let x = Math.floor(origin[0]);
      let y = Math.floor(origin[1]);
      let z = Math.floor(origin[2]);
      const stepX = U.sign(dir[0]);
      const stepY = U.sign(dir[1]);
      const stepZ = U.sign(dir[2]);
      const tDeltaX = Math.abs(1 / (dir[0] || 1e-9));
      const tDeltaY = Math.abs(1 / (dir[1] || 1e-9));
      const tDeltaZ = Math.abs(1 / (dir[2] || 1e-9));
      let tMaxX = stepX > 0 ? (Math.floor(origin[0]) + 1 - origin[0]) / (dir[0] || 1e-9)
                            : (origin[0] - Math.floor(origin[0])) / (-dir[0] || 1e-9);
      let tMaxY = stepY > 0 ? (Math.floor(origin[1]) + 1 - origin[1]) / (dir[1] || 1e-9)
                            : (origin[1] - Math.floor(origin[1])) / (-dir[1] || 1e-9);
      let tMaxZ = stepZ > 0 ? (Math.floor(origin[2]) + 1 - origin[2]) / (dir[2] || 1e-9)
                            : (origin[2] - Math.floor(origin[2])) / (-dir[2] || 1e-9);
      let t = 0;
      let face = -1;
      const targetable = (id) => {
        if (id === 0) return false;
        const def = VC.BLOCKS[id];
        return !!(def && !def.fluid && def.render !== 'none');
      };

      const startId = this.getBlock(x, y, z);
      if (targetable(startId)) {
        return { x, y, z, id: startId, face: 4, normal: [0, 1, 0], distance: 0 };
      }

      for (let i = 0; i < 512 && t <= maxDist; i++) {
        if (tMaxX < tMaxY && tMaxX < tMaxZ) {
          x += stepX;
          t = tMaxX;
          tMaxX += tDeltaX;
          face = stepX > 0 ? 3 : 2;
        } else if (tMaxY < tMaxZ) {
          y += stepY;
          t = tMaxY;
          tMaxY += tDeltaY;
          face = stepY > 0 ? 5 : 4;
        } else {
          z += stepZ;
          t = tMaxZ;
          tMaxZ += tDeltaZ;
          face = stepZ > 0 ? 1 : 0;
        }
        if (y < 0 || y >= SY) continue;
        const id = this.getBlock(x, y, z);
        if (targetable(id)) {
          const normals = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
          return {
            x, y, z, id, face,
            normal: normals[face] || [0, 1, 0],
            distance: t
          };
        }
      }
      return null;
    }

    /* ---------------------------------------------------------------------
     * Spawn
     * -------------------------------------------------------------------*/
    findSpawn() {
      if (this.dimension === 'nether') {
        this.spawn = [0.5, 40.05, 0.5];
        return this.spawn;
      }
      if (this.type === 'flat') {
        this.spawn = [0.5, 45.05, 0.5];
        return this.spawn;
      }
      for (let radius = 0; radius < 80; radius += 2) {
        for (let a = 0; a < 16; a++) {
          const angle = (a / 16) * Math.PI * 2;
          const x = Math.round(Math.cos(angle) * radius);
          const z = Math.round(Math.sin(angle) * radius);
          const h = this.heightAt(x, z);
          const biome = this.biomeAt(x, z, h);
          if (h > VC.SEA_LEVEL + 1 && biome !== 'ocean' && biome !== 'river') {
            const spawn = [x + 0.5, h + 1.2, z + 0.5];
            this.spawn = spawn;
            return spawn;
          }
        }
      }
      this.spawn = [0.5, this.heightAt(0, 0) + 2, 0.5];
      return this.spawn;
    }

    /* ---------------------------------------------------------------------
     * Hornos
     * -------------------------------------------------------------------*/
    furnaceKey(x, y, z) {
      return x + ',' + y + ',' + z;
    }

    getFurnace(x, y, z, create = false) {
      const key = this.furnaceKey(x, y, z);
      let furnace = this.furnaces.get(key);
      if (!furnace && create) {
        const id = this.getBlock(x, y, z);
        const b = VC.getBlockId('furnace');
        const lit = VC.getBlockId('furnace_lit');
        if (id !== b && id !== lit) return null;
        furnace = new VC.FurnaceData(x, y, z);
        this.furnaces.set(key, furnace);
      }
      return furnace || null;
    }

    removeFurnace(x, y, z) {
      const furnace = this.furnaces.get(this.furnaceKey(x, y, z));
      this.furnaces.delete(this.furnaceKey(x, y, z));
      return furnace;
    }

    updateFurnaces(dt) {
      this.furnaceAccumulator += dt;
      if (this.furnaceAccumulator < 0.1) return;
      const step = Math.min(0.5, this.furnaceAccumulator);
      this.furnaceAccumulator = 0;
      for (const [key, furnace] of this.furnaces) {
        furnace.tick(step);
        const chunkLoaded = this.isLoaded(furnace.x, furnace.z);
        if (chunkLoaded) {
          const id = this.getBlock(furnace.x, furnace.y, furnace.z);
          const normal = VC.getBlockId('furnace');
          const lit = VC.getBlockId('furnace_lit');
          if (id === normal || id === lit) {
            const target = furnace.visualLit ? lit : normal;
            if (id !== target) {
              const meta = this.getBlockMeta(furnace.x, furnace.y, furnace.z);
              this.setBlock(furnace.x, furnace.y, furnace.z, target, meta, {
                skipGravity: true,
                record: true
              });
            }
          }
        }
      }
    }

    /* ---------------------------------------------------------------------
     * Tiempo
     * -------------------------------------------------------------------*/
    update(dt) {
      this.timeSeconds += dt;
      this.updateFurnaces(dt);
    }

    getTimeOfDay() {
      return U.mod(VC.START_TIME + this.timeSeconds / VC.DAY_LENGTH, 1);
    }

    getDayNumber() {
      return Math.floor((VC.START_TIME * VC.DAY_LENGTH + this.timeSeconds) / VC.DAY_LENGTH) + 1;
    }

    setTimeOfDay(tod) {
      const desired = U.mod(tod, 1);
      const delta = U.mod(desired - VC.START_TIME, 1);
      this.timeSeconds = delta * VC.DAY_LENGTH;
    }

    getSunHeight() {
      if (this.dimension === 'nether') return 0.2;
      const tod = this.getTimeOfDay();
      return Math.sin((tod - 0.25) * Math.PI * 2);
    }

    getDaylight() {
      if (this.dimension === 'nether') return 0.72;
      const h = this.getSunHeight();
      return U.clamp(0.12 + U.smoothstep(-0.18, 0.25, h) * 0.88, 0.12, 1);
    }

    getSunDirection() {
      if (this.dimension === 'nether') return [0, -1, 0];
      const angle = (this.getTimeOfDay() - 0.25) * Math.PI * 2;
      return U.vec3.normalize([Math.cos(angle) * 0.82, Math.sin(angle), 0.36]);
    }

    /* ---------------------------------------------------------------------
     * Carga / descarga
     * -------------------------------------------------------------------*/
    ensureChunk(cx, cz) {
      return this.getChunk(cx, cz) || this.generateChunk(cx, cz);
    }

    markChunkSeen(cx, cz) {
      const chunk = this.getChunk(cx, cz);
      if (chunk) chunk.lastSeen = performance.now();
    }

    unloadFar(playerX, playerZ, maxDistance = 8) {
      const pcx = Math.floor(playerX / SX);
      const pcz = Math.floor(playerZ / SZ);
      const toRemove = [];
      for (const [key, chunk] of this.chunks) {
        const dist = Math.max(Math.abs(chunk.cx - pcx), Math.abs(chunk.cz - pcz));
        if (dist > maxDistance) toRemove.push(key);
      }
      for (const key of toRemove) {
        const chunk = this.chunks.get(key);
        if (this.onChunkUnload) this.onChunkUnload(chunk);
        this.chunks.delete(key);
        this.lightQueue.delete(key);
      }
      return toRemove.length;
    }

    /* ---------------------------------------------------------------------
     * Portales
     * -------------------------------------------------------------------*/
    registerPortal(portal) {
      if (!portal) return;
      const exists = this.portals.find((p) =>
        p.axis === portal.axis &&
        Math.abs(p.x - portal.x) < 2.5 &&
        Math.abs(p.z - portal.z) < 2.5 &&
        Math.abs(p.y - portal.y) < 2.5
      );
      if (exists) {
        exists.x = portal.x;
        exists.y = portal.y;
        exists.z = portal.z;
        exists.w = portal.w;
        exists.h = portal.h;
        return exists;
      }
      const entry = {
        x: portal.x,
        y: portal.y,
        z: portal.z,
        axis: portal.axis,
        w: portal.w || 2,
        h: portal.h || 3
      };
      this.portals.push(entry);
      if (this.portals.length > 64) this.portals.shift();
      return entry;
    }

    findPortalNear(x, z, radius = 24) {
      let best = null;
      let bestDist = radius * radius;
      for (const portal of this.portals) {
        const dx = portal.x - x;
        const dz = portal.z - z;
        const dist = dx * dx + dz * dz;
        if (dist < bestDist) {
          bestDist = dist;
          best = portal;
        }
      }
      return best;
    }

    /* ---------------------------------------------------------------------
     * Guardado
     * -------------------------------------------------------------------*/
    serialize() {
      const changes = [];
      for (const [key, map] of this.changes) {
        const [cx, cz] = key.split(',').map(Number);
        for (const [idx, [id, meta]] of map) {
          const x = idx % SX;
          const z = Math.floor(idx / SX) % SZ;
          const y = Math.floor(idx / (SX * SZ));
          changes.push([cx * SX + x, y, cz * SZ + z, id, meta]);
        }
      }
      const furnaces = [];
      for (const furnace of this.furnaces.values()) {
        furnaces.push(furnace.serialize());
      }
      return {
        seed: this.seed,
        dimension: this.dimension,
        type: this.type,
        name: this.name,
        timeSeconds: this.timeSeconds,
        spawn: this.spawn,
        changes,
        furnaces,
        portals: this.portals.slice(),
        totalBlocksChanged: this.totalBlocksChanged
      };
    }

    loadFromSave(data) {
      if (!data) return;
      if (data.dimension === 'nether') this.dimension = 'nether';
      if (data.timeSeconds !== undefined) this.timeSeconds = data.timeSeconds;
      if (Array.isArray(data.spawn)) this.spawn = data.spawn;
      this.totalBlocksChanged = data.totalBlocksChanged || 0;
      this.changes.clear();
      if (Array.isArray(data.changes)) {
        for (const entry of data.changes) {
          const [x, y, z, id, meta] = entry;
          const cx = Math.floor(x / SX);
          const cz = Math.floor(z / SZ);
          const lx = ((x % SX) + SX) % SX;
          const lz = ((z % SZ) + SZ) % SZ;
          const idx = lx + lz * SX + y * SX * SZ;
          const key = this.key(cx, cz);
          let map = this.changes.get(key);
          if (!map) {
            map = new Map();
            this.changes.set(key, map);
          }
          map.set(idx, [id, meta]);
        }
      }
      this.furnaces.clear();
      if (Array.isArray(data.furnaces)) {
        for (const fdata of data.furnaces) {
          const furnace = VC.FurnaceData.deserialize(fdata);
          if (furnace) this.furnaces.set(this.furnaceKey(furnace.x, furnace.y, furnace.z), furnace);
        }
      }
      this.portals = Array.isArray(data.portals) ? data.portals.slice() : [];
    }

    /* ---------------------------------------------------------------------
     * Debug
     * -------------------------------------------------------------------*/
    getChunkStats() {
      let generated = 0;
      let meshed = 0;
      let dirty = 0;
      for (const chunk of this.chunks.values()) {
        generated++;
        if (chunk.mesh) meshed++;
        if (chunk.meshDirty) dirty++;
      }
      return { generated, meshed, dirty, total: this.chunks.size };
    }
  }

  VC.Chunk = Chunk;
  VC.World = World;
})();
