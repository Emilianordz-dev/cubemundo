/* ============================================================================
 * Cubemundo — mesher.js
 * Construcción de mallas de chunk con caras ocultas, luz suave y oclusión
 * ambiental. La geometría se separa en opacos y agua para ordenar el blending.
 *
 * Optimización 0.3.0:
 * - Caché acolchada 18×98×18 con bloques y luz del chunk y sus 8 vecinos.
 *   Así el bucle de caras no hace Math.floor, claves de texto ni Map.get.
 * - Tablas precalculadas de offsets de luz/AO; sin arrays temporales por cara.
 * - Scratch reutilizado para vértices, luces y AO.
 * - MeshBuilder.quad escribe los 4 vértices directamente, sin arrays extra.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;
  const U = VC.utils;
  const SX = VC.CHUNK_X;
  const SY = VC.CHUNK_Y;
  const SZ = VC.CHUNK_Z;

  /* Caras del cubo en orden antihorario vistas desde fuera.
   * Orden de caras: 0 +Z, 1 -Z, 2 +X, 3 -X, 4 +Y, 5 -Y. */
  const FACE_DEFS = [
    {
      name: 'south', normal: [0, 0, 1],
      corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]
    },
    {
      name: 'north', normal: [0, 0, -1],
      corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]
    },
    {
      name: 'east', normal: [1, 0, 0],
      corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]
    },
    {
      name: 'west', normal: [-1, 0, 0],
      corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]
    },
    {
      name: 'top', normal: [0, 1, 0],
      corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]
    },
    {
      name: 'bottom', normal: [0, -1, 0],
      corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]
    }
  ];

  const AO_LEVELS = [0.46, 0.66, 0.83, 1.0];
  const AO_ONE = [1, 1, 1, 1];

  function faceAxis(faceIdx) {
    if (faceIdx === 0 || faceIdx === 1) return 2;
    if (faceIdx === 2 || faceIdx === 3) return 0;
    return 1;
  }

  function tangentAxes(axis) {
    if (axis === 0) return [1, 2];
    if (axis === 1) return [0, 2];
    return [0, 1];
  }

  function cornerSign(corner, axis) {
    return corner[axis] === 0 ? -1 : 1;
  }

  /* Offsets de los 4 muestreos de luz/AO para cada cara y esquina.
   * Índice: (cara * 4 + esquina) * 12, con 4 tríos (dx, dy, dz). */
  const LIGHT_OFFSETS = new Int8Array(6 * 4 * 12);
  for (let faceIdx = 0; faceIdx < 6; faceIdx++) {
    const axis = faceAxis(faceIdx);
    const [a1, a2] = tangentAxes(axis);
    for (let cornerIdx = 0; cornerIdx < 4; cornerIdx++) {
      const corner = FACE_DEFS[faceIdx].corners[cornerIdx];
      const s1 = cornerSign(corner, a1);
      const s2 = cornerSign(corner, a2);
      const base = (faceIdx * 4 + cornerIdx) * 12;
      LIGHT_OFFSETS[base + 3 + a1] = s1;
      LIGHT_OFFSETS[base + 6 + a2] = s2;
      LIGHT_OFFSETS[base + 9 + a1] = s1;
      LIGHT_OFFSETS[base + 9 + a2] = s2;
    }
  }

  const PAD_X = SX + 2;
  const PAD_Y = SY + 2;
  const PAD_Z = SZ + 2;
  const PAD_STRIDE = PAD_X * PAD_Z;
  const PAD_VOL = PAD_STRIDE * PAD_Y;

  /* Los mismos offsets, pero como desplazamientos enteros en la caché. */
  const LIGHT_STRIDES = new Int32Array(6 * 4 * 4);
  for (let faceIdx = 0; faceIdx < 6; faceIdx++) {
    for (let cornerIdx = 0; cornerIdx < 4; cornerIdx++) {
      const src = (faceIdx * 4 + cornerIdx) * 12;
      const dst = (faceIdx * 4 + cornerIdx) * 4;
      for (let i = 0; i < 4; i++) {
        LIGHT_STRIDES[dst + i] =
          LIGHT_OFFSETS[src + i * 3] +
          LIGHT_OFFSETS[src + i * 3 + 2] * PAD_X +
          LIGHT_OFFSETS[src + i * 3 + 1] * PAD_STRIDE;
      }
    }
  }

  class ChunkMesher {
    constructor(textures) {
      this.textures = textures;
      this.opaque = new VC.MeshBuilder(2048);
      this.water = new VC.MeshBuilder(256);
      this.stats = { quads: 0, waterQuads: 0 };

      this.baseX = 0;
      this.baseZ = 0;
      this.cacheBlocks = new Uint8Array(PAD_VOL);
      this.cacheSkyLight = new Uint8Array(PAD_VOL);
      this.cacheBlockLight = new Uint8Array(PAD_VOL);

      /* Scratch reutilizado por cara. */
      this.faceVerts = [
        [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]
      ];
      this.faceLights = [0, 0, 0, 0];
      this.faceAos = [0, 0, 0, 0];
      this.fluidVerts = [
        [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]
      ];
      this.fluidLights = [0, 0, 0, 0];
      this.lightValue = 0;
      this.aoValue = 1;

      /* Lookup de opacidad por id de bloque. */
      this.opaqueById = new Uint8Array(256);
      for (let id = 0; id < VC.BLOCKS.length; id++) {
        const def = VC.BLOCKS[id];
        if (def && def.opaque) this.opaqueById[id] = 1;
      }
    }

    /* ---------------------------------------------------------------------
     * Caché acolchada del chunk
     * -------------------------------------------------------------------*/
    buildCache(world, chunk) {
      const blocks = this.cacheBlocks;
      const sky = this.cacheSkyLight;
      const blockLight = this.cacheBlockLight;
      blocks.fill(0);
      sky.fill(0);
      blockLight.fill(0);
      this.baseX = chunk.cx * SX;
      this.baseZ = chunk.cz * SZ;

      const center = chunk.blocks;
      const centerSky = chunk.skyLight;
      const centerLight = chunk.blockLight;

      /* Centro 16×96×16 en el interior de la caché. */
      for (let y = 0; y < SY; y++) {
        const srcBase = y * SX * SZ;
        const dstBase = (y + 1) * PAD_STRIDE + 1 + PAD_X;
        for (let z = 0; z < SZ; z++) {
          const src = srcBase + z * SX;
          const dst = dstBase + z * PAD_X;
          blocks.set(center.subarray(src, src + SX), dst);
          sky.set(centerSky.subarray(src, src + SX), dst);
          blockLight.set(centerLight.subarray(src, src + SX), dst);
        }
      }

      /* Capas inferior y superior. */
      const bedrock = world.bedrockId;
      const topSky = world.dimension === 'nether' ? 5 : 15;
      const bottomLayer = 0;
      const topLayer = (SY + 1) * PAD_STRIDE;
      for (let z = 0; z < PAD_Z; z++) {
        for (let x = 0; x < PAD_X; x++) {
          const i = x + z * PAD_X;
          blocks[bottomLayer + i] = bedrock;
          sky[bottomLayer + i] = 0;
          blockLight[bottomLayer + i] = 0;
          blocks[topLayer + i] = 0;
          sky[topLayer + i] = topSky;
          blockLight[topLayer + i] = 0;
        }
      }

      /* Copia una columna de un chunk vecino a la franja acolchada. */
      const copyColumn = (neighbor, sx, sz, px, pz) => {
        const srcCol = sx + sz * SX;
        const dstCol = px + pz * PAD_X;
        const nBlocks = neighbor.blocks;
        const nSky = neighbor.skyLight;
        const nLight = neighbor.blockLight;
        for (let y = 0; y < SY; y++) {
          const s = srcCol + y * SX * SZ;
          const d = dstCol + (y + 1) * PAD_STRIDE;
          blocks[d] = nBlocks[s];
          sky[d] = nSky[s];
          blockLight[d] = nLight[s];
        }
      };

      const fallbackColumn = (px, pz) => {
        const dstCol = px + pz * PAD_X;
        const nether = world.dimension === 'nether';
        for (let y = 0; y < SY; y++) {
          const d = dstCol + (y + 1) * PAD_STRIDE;
          blocks[d] = 0;
          sky[d] = nether ? 5 : (y >= VC.SEA_LEVEL + 4 ? 15 : 0);
          blockLight[d] = 0;
        }
      };

      /* Lados y esquinas: 8 vecinos. */
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dz === 0) continue;
          const neighbor = world.getChunk(chunk.cx + dx, chunk.cz + dz);
          if (!neighbor) {
            if (dx === 0) {
              for (let x = 0; x < SX; x++) {
                fallbackColumn(1 + x, dz < 0 ? 0 : PAD_Z - 1);
              }
            } else if (dz === 0) {
              for (let z = 0; z < SZ; z++) {
                fallbackColumn(dx < 0 ? 0 : PAD_X - 1, 1 + z);
              }
            } else {
              fallbackColumn(dx < 0 ? 0 : PAD_X - 1, dz < 0 ? 0 : PAD_Z - 1);
            }
            continue;
          }
          if (dx === 0 && dz < 0) {
            for (let x = 0; x < SX; x++) copyColumn(neighbor, x, SZ - 1, 1 + x, 0);
          } else if (dx === 0 && dz > 0) {
            for (let x = 0; x < SX; x++) copyColumn(neighbor, x, 0, 1 + x, PAD_Z - 1);
          } else if (dz === 0 && dx < 0) {
            for (let z = 0; z < SZ; z++) copyColumn(neighbor, SX - 1, z, 0, 1 + z);
          } else if (dz === 0 && dx > 0) {
            for (let z = 0; z < SZ; z++) copyColumn(neighbor, 0, z, PAD_X - 1, 1 + z);
          } else {
            const sx = dx < 0 ? SX - 1 : 0;
            const sz = dz < 0 ? SZ - 1 : 0;
            copyColumn(neighbor, sx, sz,
              dx < 0 ? 0 : PAD_X - 1, dz < 0 ? 0 : PAD_Z - 1);
          }
        }
      }
    }

    cacheIndex(x, y, z) {
      const px = x - this.baseX + 1;
      const pz = z - this.baseZ + 1;
      return px + pz * PAD_X + (y + 1) * PAD_STRIDE;
    }

    cacheBlock(x, y, z) {
      return this.cacheBlocks[this.cacheIndex(x, y, z)];
    }

    cacheSky(x, y, z) {
      return this.cacheSkyLight[this.cacheIndex(x, y, z)];
    }

    cacheLight(x, y, z) {
      return this.cacheBlockLight[this.cacheIndex(x, y, z)];
    }

    packLight(x, y, z) {
      return this.cacheSky(x, y, z) * 16 + this.cacheLight(x, y, z);
    }

    /* ---------------------------------------------------------------------
     * Luz suave y oclusión ambiental
     * -------------------------------------------------------------------*/
    /**
     * Calcula luz suave y AO de una esquina en una sola pasada.
     * baseIndex es el índice cacheado del bloque vecino a la cara.
     * Deja el resultado en lightValue/aoValue para no crear objetos.
     */
    sampleLightAO(baseIndex, faceIdx, cornerIdx) {
      const sbase = (faceIdx * 4 + cornerIdx) * 4;
      const blocks = this.cacheBlocks;
      const sky = this.cacheSkyLight;
      const blockLight = this.cacheBlockLight;
      const opaque = this.opaqueById;
      let skySum = 0;
      let blockSum = 0;
      let count = 0;
      let s1 = 0, s2 = 0, cornerSolid = 0;
      for (let i = 0; i < 4; i++) {
        const idx = baseIndex + LIGHT_STRIDES[sbase + i];
        const op = opaque[blocks[idx]];
        if (i === 1) s1 = op;
        else if (i === 2) s2 = op;
        else if (i === 3) cornerSolid = op;
        if (op) continue;
        skySum += sky[idx];
        blockSum += blockLight[idx];
        count++;
      }
      if (count === 0) {
        this.lightValue = sky[baseIndex] * 16 + blockLight[baseIndex];
      } else {
        this.lightValue = (skySum / count) * 16 + (blockSum / count);
      }
      const ao = (s1 && s2) ? 0 : 3 - (s1 + s2 + cornerSolid);
      this.aoValue = AO_LEVELS[ao];
    }

    /* ---------------------------------------------------------------------
     * Emisión de caras
     * -------------------------------------------------------------------*/
    addCubeFace(builder, x, y, z, faceIdx, tileName, def, topHeight = 1) {
      const face = FACE_DEFS[faceIdx];
      const uv = this.textures.getUV(tileName);
      const normal = face.normal;
      const ax = x + normal[0];
      const ay = y + normal[1];
      const az = z + normal[2];
      const baseIndex = this.cacheIndex(ax, ay, az);
      const verts = this.faceVerts;
      const lights = this.faceLights;
      const aos = this.faceAos;
      const tint = def.tint || AO_ONE;

      for (let i = 0; i < 4; i++) {
        const c = face.corners[i];
        const v = verts[i];
        v[0] = x + c[0];
        v[1] = (c[1] === 1 && topHeight < 1) ? y + topHeight : y + c[1];
        v[2] = z + c[2];
        this.sampleLightAO(baseIndex, faceIdx, i);
        lights[i] = this.lightValue;
        aos[i] = this.aoValue;
      }
      builder.quad(verts[0], verts[1], verts[2], verts[3],
        [uv.u0, uv.v0, uv.u1, uv.v1], lights, tint, aos);
      this.stats.quads++;
    }

    addCross(world, builder, x, y, z, def, tileName) {
      const uv = this.textures.getUV(tileName);
      const packed = this.packLight(x, y, z);
      const rng = U.hash2i(x, z, 0x77 + y);
      const jitter = def.render === 'torch' ? 0 : (rng - 0.5) * 0.08;
      const isTorch = def.render === 'torch';
      const width = isTorch ? 0.34 : 0.86;
      const height = isTorch ? 0.64 : (def.name === 'grass' ? 0.82 : 0.92);
      const half = width / 2;
      const cx = x + 0.5 + jitter;
      const cz = z + 0.5 + jitter;
      const y0 = y;
      const y1 = y + height;

      let u0 = uv.u0, v0 = uv.v0, u1 = uv.u1, v1 = uv.v1;
      if (isTorch) {
        const su0 = 5 / 16, sv0 = 2 / 16, su1 = 11 / 16, sv1 = 1;
        u0 = U.lerp(uv.u0, uv.u1, su0);
        u1 = U.lerp(uv.u0, uv.u1, su1);
        v0 = U.lerp(uv.v0, uv.v1, 1 - sv1);
        v1 = U.lerp(uv.v0, uv.v1, 1 - sv0);
      }
      const tint = def.tint || AO_ONE;
      const uvRect = [u0, v0, u1, v1];

      builder.doubleQuad(
        [cx - half, y0, cz + half],
        [cx + half, y0, cz - half],
        [cx + half, y1, cz - half],
        [cx - half, y1, cz + half],
        uvRect, packed, tint
      );
      builder.doubleQuad(
        [cx - half, y0, cz - half],
        [cx + half, y0, cz + half],
        [cx + half, y1, cz + half],
        [cx - half, y1, cz - half],
        uvRect, packed, tint
      );
      this.stats.quads += 4;
    }

    addFluid(world, builder, x, y, z, id, def) {
      const above = this.cacheBlock(x, y + 1, z);
      const waterId = VC.getBlockId('water');
      const lavaId = VC.getBlockId('lava');
      const surface = above !== id && above !== waterId && above !== lavaId;
      const topHeight = surface ? 0.875 : 1.0;
      const tint = def.name === 'water' ? [0.82, 0.92, 1.0] : [1.0, 0.9, 0.78];
      const tile = def.name === 'water' ? 'water_still' : 'lava_still';
      const uv = this.textures.getUV(tile);
      const verts = this.fluidVerts;
      const lights = this.fluidLights;

      for (let faceIdx = 0; faceIdx < 6; faceIdx++) {
        const face = FACE_DEFS[faceIdx];
        const nX = x + face.normal[0];
        const nY = y + face.normal[1];
        const nZ = z + face.normal[2];
        const nid = this.cacheBlock(nX, nY, nZ);
        if (nid === id) continue;
        const ndef = VC.BLOCKS[nid];
        if (ndef && ndef.opaque) continue;
        if (ndef && ndef.fluid) continue;
        const lightPacked = this.packLight(nX, nY, nZ);
        for (let i = 0; i < 4; i++) {
          const c = face.corners[i];
          const v = verts[i];
          v[0] = x + c[0];
          v[1] = (c[1] === 1 && topHeight < 1) ? y + topHeight : y + c[1];
          v[2] = z + c[2];
          lights[i] = lightPacked;
        }
        builder.quad(verts[0], verts[1], verts[2], verts[3],
          [uv.u0, uv.v0, uv.u1, uv.v1], lights, tint, AO_ONE);
        this.stats.waterQuads++;
      }
    }

    addLantern(world, builder, x, y, z, def) {
      const uv = this.textures.getUV(def.tex.all || 'lantern');
      const light = this.packLight(x, y, z);
      const uvRect = [uv.u0, uv.v0, uv.u1, uv.v1];
      const cx = x + 0.5;
      const cz = z + 0.5;
      const y0 = y + 0.18;
      const y1 = y + 0.82;
      const h = 0.24;
      const corners = [
        [cx - h, y0, cz - h], [cx + h, y0, cz - h],
        [cx + h, y1, cz - h], [cx - h, y1, cz - h],
        [cx - h, y0, cz + h], [cx + h, y0, cz + h],
        [cx + h, y1, cz + h], [cx - h, y1, cz + h]
      ];
      const faces = [
        [4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6],
        [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]
      ];
      const shades = [0.92, 0.78, 0.84, 0.70, 1.05, 0.55];
      const lights = this.fluidLights;
      lights[0] = lights[1] = lights[2] = lights[3] = light;
      for (let f = 0; f < 6; f++) {
        const idx = faces[f];
        const s = shades[f];
        builder.quad(
          corners[idx[0]], corners[idx[1]], corners[idx[2]], corners[idx[3]],
          uvRect, lights, [s, s, s], AO_ONE
        );
      }
      this.stats.quads += 6;
    }

    addPortal(world, builder, x, y, z, def, meta) {
      const uv = this.textures.getUV('nether_portal');
      const light = this.packLight(x, y, z);
      const tint = def.tint || AO_ONE;
      const uvRect = [uv.u0, uv.v0, uv.u1, uv.v1];
      const axis = meta & 1;
      /* Plano vertical dentro del bloque, según el eje del marco. */
      if (axis === 0) {
        const zz = z + 0.5;
        builder.doubleQuad(
          [x + 0.004, y + 0.004, zz],
          [x + 0.996, y + 0.004, zz],
          [x + 0.996, y + 0.996, zz],
          [x + 0.004, y + 0.996, zz],
          uvRect, light, tint
        );
      } else {
        const xx = x + 0.5;
        builder.doubleQuad(
          [xx, y + 0.004, z + 0.004],
          [xx, y + 0.004, z + 0.996],
          [xx, y + 0.996, z + 0.996],
          [xx, y + 0.996, z + 0.004],
          uvRect, light, tint
        );
      }
      this.stats.quads += 2;
    }

    /* ---------------------------------------------------------------------
     * Construcción principal
     * -------------------------------------------------------------------*/
    build(world, chunk) {
      this.opaque.reset();
      this.water.reset();
      this.stats.quads = 0;
      this.stats.waterQuads = 0;
      this.buildCache(world, chunk);

      const blocks = chunk.blocks;
      const metas = chunk.meta;
      const baseX = chunk.cx * SX;
      const baseZ = chunk.cz * SZ;
      const cull = this.opaqueById;

      for (let y = 0; y < SY; y++) {
        for (let z = 0; z < SZ; z++) {
          for (let x = 0; x < SX; x++) {
            const idx = x + z * SX + y * SX * SZ;
            const id = blocks[idx];
            if (id === 0) continue;
            const def = VC.BLOCKS[id];
            if (!def || def.render === 'none') continue;

            const wx = baseX + x;
            const wz = baseZ + z;

            if (def.render === 'cross' || def.render === 'torch') {
              this.addCross(world, this.opaque, wx, y, wz, def,
                def.tex.all || def.tex.side || 'grass');
              continue;
            }

            if (def.render === 'fluid') {
              const target = def.name === 'water' ? this.water : this.opaque;
              this.addFluid(world, target, wx, y, wz, id, def);
              continue;
            }

            if (def.render === 'portal') {
              this.addPortal(world, this.opaque, wx, y, wz, def, metas[idx]);
              continue;
            }

            if (def.render === 'lantern') {
              this.addLantern(world, this.opaque, wx, y, wz, def);
              continue;
            }

            /* Cubo normal */
            const meta = metas[idx];
            for (let faceIdx = 0; faceIdx < 6; faceIdx++) {
              const face = FACE_DEFS[faceIdx];
              const nX = wx + face.normal[0];
              const nY = y + face.normal[1];
              const nZ = wz + face.normal[2];
              const nid = this.cacheBlock(nX, nY, nZ);
              if (nid === id) continue;
              if (cull[nid]) continue;
              const tile = VC.getFaceTexture(def, faceIdx, meta);
              this.addCubeFace(this.opaque, wx, y, wz, faceIdx, tile, def);
            }
          }
        }
      }

      const opaque = this.opaque.finish();
      const water = this.water.finish();
      return {
        opaque,
        water,
        stats: { ...this.stats },
        version: ++chunk.meshVersion
      };
    }
  }

  VC.ChunkMesher = ChunkMesher;
  VC.FACE_DEFS = FACE_DEFS;
})();
