/* ============================================================================
 * Cubemundo — mesher.js
 * Construcción de mallas de chunk con caras ocultas, luz suave y oclusión
 * ambiental. La geometría se separa en opacos y agua para ordenar el blending.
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

  class ChunkMesher {
    constructor(textures) {
      this.textures = textures;
      this.opaque = new VC.MeshBuilder(2048);
      this.water = new VC.MeshBuilder(256);
      this.stats = { quads: 0, waterQuads: 0 };
    }

    /* ---------------------------------------------------------------------
     * Utilidades de luz
     * -------------------------------------------------------------------*/
    packLight(world, x, y, z) {
      return world.getSkyLight(x, y, z) * 16 + world.getBlockLight(x, y, z);
    }

    vertexLight(world, x, y, z) {
      const sky = world.getSkyLight(x, y, z);
      const block = world.getBlockLight(x, y, z);
      return sky * 16 + block;
    }

    sampleSmoothLight(world, ax, ay, az, faceIdx, corner) {
      const axis = faceAxis(faceIdx);
      const [a1, a2] = tangentAxes(axis);
      const s1 = cornerSign(corner, a1);
      const s2 = cornerSign(corner, a2);
      const offsets = [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0]
      ];
      offsets[1][a1] = s1;
      offsets[2][a2] = s2;
      offsets[3][a1] = s1;
      offsets[3][a2] = s2;

      let skySum = 0;
      let blockSum = 0;
      let count = 0;
      for (const o of offsets) {
        const x = ax + o[0];
        const y = ay + o[1];
        const z = az + o[2];
        if (world.isOpaque(x, y, z)) continue;
        skySum += world.getSkyLight(x, y, z);
        blockSum += world.getBlockLight(x, y, z);
        count++;
      }
      if (count === 0) {
        return world.getSkyLight(ax, ay, az) * 16 + world.getBlockLight(ax, ay, az);
      }
      return (skySum / count) * 16 + (blockSum / count);
    }

    sampleAO(world, ax, ay, az, faceIdx, corner) {
      const axis = faceAxis(faceIdx);
      const [a1, a2] = tangentAxes(axis);
      const s1 = cornerSign(corner, a1);
      const s2 = cornerSign(corner, a2);
      const p1 = [ax, ay, az];
      const p2 = [ax, ay, az];
      const pc = [ax, ay, az];
      p1[a1] += s1;
      p2[a2] += s2;
      pc[a1] += s1;
      pc[a2] += s2;
      const side1 = world.isOpaque(p1[0], p1[1], p1[2]) ? 1 : 0;
      const side2 = world.isOpaque(p2[0], p2[1], p2[2]) ? 1 : 0;
      const cornerSolid = world.isOpaque(pc[0], pc[1], pc[2]) ? 1 : 0;
      let ao;
      if (side1 && side2) ao = 0;
      else ao = 3 - (side1 + side2 + cornerSolid);
      return AO_LEVELS[ao];
    }

    /* ---------------------------------------------------------------------
     * Emisión de caras
     * -------------------------------------------------------------------*/
    addCubeFace(world, builder, x, y, z, faceIdx, tileName, def, meta, topHeight = 1) {
      const face = FACE_DEFS[faceIdx];
      const uv = this.textures.getUV(tileName);
      const normal = face.normal;
      const ax = x + normal[0];
      const ay = y + normal[1];
      const az = z + normal[2];
      const verts = [];
      const lights = [];
      const aos = [];
      const tint = def.tint || [1, 1, 1];

      for (let i = 0; i < 4; i++) {
        const c = face.corners[i];
        let vy = y + c[1];
        if (c[1] === 1 && topHeight < 1) vy = y + topHeight;
        verts.push([x + c[0], vy, z + c[2]]);
        lights.push(this.sampleSmoothLight(world, ax, ay, az, faceIdx, c));
        aos.push(this.sampleAO(world, ax, ay, az, faceIdx, c));
      }
      builder.quad(verts[0], verts[1], verts[2], verts[3],
        [uv.u0, uv.v0, uv.u1, uv.v1], lights, tint, aos);
      this.stats.quads++;
    }

    addCross(world, builder, x, y, z, def, tileName) {
      const uv = this.textures.getUV(tileName);
      const packed = this.packLight(world, x, y, z);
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
        /* Recorta el dibujo de la antorcha para que no quede diminuta. */
        const su0 = 5 / 16, sv0 = 2 / 16, su1 = 11 / 16, sv1 = 1;
        u0 = U.lerp(uv.u0, uv.u1, su0);
        u1 = U.lerp(uv.u0, uv.u1, su1);
        v0 = U.lerp(uv.v0, uv.v1, 1 - sv1);
        v1 = U.lerp(uv.v0, uv.v1, 1 - sv0);
      }
      const tint = def.tint || [1, 1, 1];
      const uvRect = [u0, v0, u1, v1];

      /* Dos planos cruzados; el helper doubleQuad crea ambas caras. */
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
      const above = world.getBlock(x, y + 1, z);
      const surface = above !== id && above !== VC.getBlockId('water') && above !== VC.getBlockId('lava');
      const topHeight = surface ? 0.875 : 1.0;
      const tint = def.name === 'water' ? [0.82, 0.92, 1.0] : [1.0, 0.9, 0.78];
      const tile = def.name === 'water' ? 'water_still' : 'lava_still';
      const uv = this.textures.getUV(tile);
      const lightAt = this.vertexLight(world, x, y, z);

      for (let faceIdx = 0; faceIdx < 6; faceIdx++) {
        const face = FACE_DEFS[faceIdx];
        const nX = x + face.normal[0];
        const nY = y + face.normal[1];
        const nZ = z + face.normal[2];
        const nid = world.getBlock(nX, nY, nZ);
        if (nid === id) continue;
        const ndef = VC.BLOCKS[nid];
        if (ndef && ndef.opaque) continue;
        /* No dibujar la cara inferior si el bloque de abajo es otro fluido. */
        if (ndef && ndef.fluid) continue;
        const lightPacked = this.vertexLight(world, nX, nY, nZ);
        const verts = [];
        for (let i = 0; i < 4; i++) {
          const c = face.corners[i];
          const vy = (c[1] === 1 && topHeight < 1) ? y + topHeight : y + c[1];
          verts.push([x + c[0], vy, z + c[2]]);
        }
        builder.quad(
          verts[0], verts[1], verts[2], verts[3],
          [uv.u0, uv.v0, uv.u1, uv.v1],
          [lightPacked, lightPacked, lightPacked, lightPacked],
          tint,
          [1, 1, 1, 1]
        );
        this.stats.waterQuads++;
      }
    }

    addLantern(world, builder, x, y, z, def) {
      const uv = this.textures.getUV(def.tex.all || 'lantern');
      const light = this.packLight(world, x, y, z);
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
      for (let f = 0; f < 6; f++) {
        const idx = faces[f];
        const s = shades[f];
        builder.quad(
          corners[idx[0]], corners[idx[1]], corners[idx[2]], corners[idx[3]],
          uvRect, [light, light, light, light],
          [s, s, s], [1, 1, 1, 1]
        );
      }
      this.stats.quads += 6;
    }

    addPortal(world, builder, x, y, z, def, meta) {
      const uv = this.textures.getUV('nether_portal');
      const light = this.vertexLight(world, x, y, z);
      const tint = def.tint || [1, 1, 1];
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

      const blocks = chunk.blocks;
      const metas = chunk.meta;
      const baseX = chunk.cx * SX;
      const baseZ = chunk.cz * SZ;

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
              this.addCross(world, this.opaque, wx, y, wz, def, def.tex.all || def.tex.side || 'grass');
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
              const nid = world.getBlock(nX, nY, nZ);
              if (nid === id) continue;
              const ndef = VC.BLOCKS[nid];
              if (ndef && ndef.opaque) continue;
              /* Las caras de un bloque opaco junto a un fluido sí se ven. */
              const tile = VC.getFaceTexture(def, faceIdx, meta);
              this.addCubeFace(world, this.opaque, wx, y, wz, faceIdx, tile, def, meta);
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
