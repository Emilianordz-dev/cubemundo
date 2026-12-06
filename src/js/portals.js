/* ============================================================================
 * Cubemundo — portals.js
 * Marcos de obsidiana, mechero, viaje entre el overworld y el Nether,
 * generación de la sala de llegada y enlace de portales.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;
  const U = VC.utils;
  const SX = VC.CHUNK_X;
  const SZ = VC.CHUNK_Z;

  class PortalSystem {
    constructor(game) {
      this.game = game;
      this.insideTime = 0;
      this.cooldown = 0;
      this.traveling = false;
    }

    isPortalBlock(id) {
      return id === VC.getBlockId('nether_portal');
    }

    isObsidian(world, x, y, z) {
      return world.getBlock(x, y, z) === VC.getBlockId('obsidian');
    }

    update(dt) {
      const game = this.game;
      if (!game || !game.world || !game.player || game.state !== 'playing') return;
      this.cooldown = Math.max(0, this.cooldown - dt);
      if (this.traveling || game.player.dead) {
        this.insideTime = 0;
        return;
      }
      const p = game.player;
      const x = Math.floor(p.pos[0]);
      const z = Math.floor(p.pos[2]);
      const feet = game.world.getBlock(x, Math.floor(p.pos[1] + 0.12), z);
      const body = game.world.getBlock(x, Math.floor(p.pos[1] + 0.95), z);
      const inside = this.isPortalBlock(feet) || this.isPortalBlock(body);
      if (!inside) {
        this.insideTime = 0;
        return;
      }
      this.insideTime += dt;
      /* Java: 4 s en supervivencia, 1 tick en creativo. */
      const delay = game.player.isCreative() ? 0.05 : 4.0;
      if (this.insideTime >= delay && this.cooldown <= 0) {
        this.insideTime = 0;
        this.travel();
      }
    }

    /* ---------------------------------------------------------------------
     * Encendido de marcos
     * -------------------------------------------------------------------*/
    tryIgnite(target) {
      const game = this.game;
      if (!target || !game.world || !game.player) return false;
      const held = game.player.getHeldStack();
      if (!held || (held.id !== 'flint_and_steel' && held.id !== 'fire_charge')) return false;
      if (target.id !== VC.getBlockId('obsidian')) return false;

      const frame = this.findFrame(game.world, target, target.normal || [0, 1, 0]);
      if (!frame) {
        game.ui.toast('El marco debe ser de obsidiana y medir al menos 2×3 por dentro', 'error');
        return true;
      }
      const changed = this.fillFrame(game.world, frame);
      if (changed) {
        game.sound.playPortalIgnite();
        game.particles.sparkle(
          frame.x0 + frame.w / 2,
          frame.y0 + 1,
          frame.z0 + 0.5,
          [180, 90, 255]
        );
        if (held.id === 'flint_and_steel') game.player.damageToolIfSurvival();
        else game.player.consumeHeld(1);
        game.ui.toast('Portal del Nether encendido', 'success');
      }
      return true;
    }

    /**
     * Busca un marco de obsidiana válido alrededor del bloque pulsado.
     * Soporta marcos de 2..8 de ancho por 3..8 de alto.
     */
    findFrame(world, target, normal) {
      /* Java: interior máximo 21×21 (marco exterior 23×23). */
      const wMax = 21;
      const hMax = 21;
      const candidates = [];

      if (normal[1] !== 0) {
        const up = normal[1] > 0;
        const y0 = up ? target.y + 1 : target.y - hMax;
        for (let h = 3; h <= hMax; h++) {
          const fy0 = up ? y0 : target.y - h;
          for (let w = 2; w <= wMax; w++) {
            for (let i = 0; i < w; i++) {
              candidates.push({ axis: 0, x0: target.x - i, y0: fy0, z0: target.z, w, h });
              candidates.push({ axis: 1, x0: target.x, y0: fy0, z0: target.z - i, w, h });
            }
          }
        }
      } else if (normal[0] !== 0) {
        const dir = normal[0] > 0 ? 1 : -1;
        const fixedX = dir > 0 ? target.x + 1 : target.x - 1;
        for (let w = 2; w <= wMax; w++) {
          const x0 = dir > 0 ? fixedX : fixedX - w + 1;
          for (let h = 3; h <= hMax; h++) {
            for (let i = 0; i < h; i++) {
              candidates.push({ axis: 0, x0, y0: target.y - i, z0: target.z, w, h });
            }
          }
        }
      } else if (normal[2] !== 0) {
        const dir = normal[2] > 0 ? 1 : -1;
        const fixedZ = dir > 0 ? target.z + 1 : target.z - 1;
        for (let w = 2; w <= wMax; w++) {
          const z0 = dir > 0 ? fixedZ : fixedZ - w + 1;
          for (let h = 3; h <= hMax; h++) {
            for (let i = 0; i < h; i++) {
              candidates.push({ axis: 1, x0: target.x, y0: target.y - i, z0, w, h });
            }
          }
        }
      }

      for (const frame of candidates) {
        if (this.validateFrame(world, frame, target)) return frame;
      }
      return null;
    }

    frameBlock(world, frame, dx, dy) {
      if (frame.axis === 0) {
        return world.getBlock(frame.x0 + dx, frame.y0 + dy, frame.z0);
      }
      return world.getBlock(frame.x0, frame.y0 + dy, frame.z0 + dx);
    }

    validateFrame(world, frame, target) {
      const portalId = VC.getBlockId('nether_portal');
      const obsidianId = VC.getBlockId('obsidian');
      const get = (dx, dy) => {
        if (frame.axis === 0) return world.getBlock(frame.x0 + dx, frame.y0 + dy, frame.z0);
        return world.getBlock(frame.x0, frame.y0 + dy, frame.z0 + dx);
      };
      /* Interior despejado. */
      for (let dy = 0; dy < frame.h; dy++) {
        for (let dx = 0; dx < frame.w; dx++) {
          const id = get(dx, dy);
          if (id !== 0 && id !== portalId) return false;
        }
      }
      /* Anillo de obsidiana. Las esquinas no son obligatorias en Java. */
      const ring = [];
      for (let dx = 0; dx < frame.w; dx++) {
        ring.push(get(dx, -1));
        ring.push(get(dx, frame.h));
      }
      for (let dy = 0; dy < frame.h; dy++) {
        ring.push(get(-1, dy));
        ring.push(get(frame.w, dy));
      }
      if (ring.some((id) => id !== obsidianId)) return false;
      /* El bloque pulsado debe formar parte del anillo. */
      let touches = false;
      for (let dx = -1; dx <= frame.w && !touches; dx++) {
        if (frame.axis === 0) {
          if (target.x === frame.x0 + dx && target.z === frame.z0 &&
              (target.y === frame.y0 - 1 || target.y === frame.y0 + frame.h)) touches = true;
        } else {
          if (target.x === frame.x0 && target.z === frame.z0 + dx &&
              (target.y === frame.y0 - 1 || target.y === frame.y0 + frame.h)) touches = true;
        }
      }
      for (let dy = 0; dy < frame.h && !touches; dy++) {
        if (frame.axis === 0) {
          if (target.z === frame.z0 &&
              (target.x === frame.x0 - 1 || target.x === frame.x0 + frame.w) &&
              target.y === frame.y0 + dy) touches = true;
        } else {
          if (target.x === frame.x0 &&
              (target.z === frame.z0 - 1 || target.z === frame.z0 + frame.w) &&
              target.y === frame.y0 + dy) touches = true;
        }
      }
      return touches;
    }

    fillFrame(world, frame) {
      const portalId = VC.getBlockId('nether_portal');
      let changed = false;
      for (let dy = 0; dy < frame.h; dy++) {
        for (let dx = 0; dx < frame.w; dx++) {
          const x = frame.axis === 0 ? frame.x0 + dx : frame.x0;
          const z = frame.axis === 0 ? frame.z0 : frame.z0 + dx;
          const y = frame.y0 + dy;
          if (world.getBlock(x, y, z) === portalId) continue;
          if (world.setBlock(x, y, z, portalId, frame.axis, { record: true })) changed = true;
        }
      }
      const centerX = frame.axis === 0 ? frame.x0 + frame.w / 2 : frame.x0 + 0.5;
      const centerZ = frame.axis === 0 ? frame.z0 + 0.5 : frame.z0 + frame.w / 2;
      world.registerPortal({
        x: centerX, y: frame.y0, z: centerZ,
        x0: frame.x0, y0: frame.y0, z0: frame.z0,
        axis: frame.axis, w: frame.w, h: frame.h
      });
      return changed;
    }

    /* ---------------------------------------------------------------------
     * Viaje
     * -------------------------------------------------------------------*/
    findSourcePortal() {
      const game = this.game;
      let best = null;
      let bestDist = 25;
      for (const portal of game.world.portals) {
        const dx = portal.x - game.player.pos[0];
        const dz = portal.z - game.player.pos[2];
        const dy = Math.abs(portal.y - game.player.pos[1]);
        const dist = dx * dx + dz * dz;
        if (dy < 4 && dist < bestDist) {
          bestDist = dist;
          best = portal;
        }
      }
      return best;
    }

    portalUsable(world, portal) {
      if (!portal) return false;
      const portalId = VC.getBlockId('nether_portal');
      const x0 = portal.x0;
      const y0 = portal.y0;
      const z0 = portal.z0;
      if (x0 === undefined || y0 === undefined || z0 === undefined) return true;
      for (let dy = 0; dy < portal.h; dy++) {
        for (let dx = 0; dx < portal.w; dx++) {
          const x = portal.axis === 0 ? x0 + dx : x0;
          const z = portal.axis === 0 ? z0 : z0 + dx;
          if (world.getBlock(x, y0 + dy, z) === portalId) return true;
        }
      }
      return false;
    }

    travel() {
      if (this.traveling) return;
      const game = this.game;
      const source = this.findSourcePortal();
      const sourceX = source ? source.x : game.player.pos[0];
      const sourceZ = source ? source.z : game.player.pos[2];
      const destName = game.dimension === 'overworld' ? 'nether' : 'overworld';
      const destWorld = game.worlds[destName];
      if (!destWorld) return;
      const scale = destName === 'nether' ? 1 / 8 : 8;
      const targetX = Math.floor(sourceX * scale);
      const targetZ = Math.floor(sourceZ * scale);
      /* Java busca 128 bloques en el Overworld y 16 en el Nether. */
      const searchRadius = destName === 'nether' ? 16 : 128;
      let destPortal = destWorld.findPortalNear(targetX, targetZ, searchRadius);
      if (destPortal && !this.portalUsable(destWorld, destPortal)) destPortal = null;
      if (!destPortal) {
        this.traveling = true;
        if (destName === 'nether') {
          destPortal = this.createNetherPortal(destWorld, targetX, targetZ);
        } else {
          destPortal = this.createOverworldPortal(destWorld, targetX, targetZ);
        }
      }
      if (!destPortal) {
        this.traveling = false;
        game.ui.toast('No se pudo construir el portal de destino', 'error');
        return;
      }
      this.traveling = true;
      game.sound.playPortalTravel();
      game.enterDimension(destName, destPortal);
      this.cooldown = 3.0;
      this.traveling = false;
    }

    /* ---------------------------------------------------------------------
     * Salas de llegada
     * -------------------------------------------------------------------*/
    ensureArea(world, x, z, radius = 2) {
      const pcx = Math.floor(x / SX);
      const pcz = Math.floor(z / SZ);
      const chunks = [];
      for (let dz = -radius; dz <= radius; dz++) {
        for (let dx = -radius; dx <= radius; dx++) {
          chunks.push(world.ensureChunk(pcx + dx, pcz + dz));
        }
      }
      for (const chunk of chunks) {
        if (chunk.lightDirty) world.computeLight(chunk);
        if (!chunk.mesh || chunk.meshDirty) this.game.buildChunkMesh(chunk);
      }
    }

    createNetherPortal(world, x, z) {
      const y0 = 39;
      this.ensureArea(world, x, z, 2);
      const air = 0;
      const netherrack = VC.getBlockId('netherrack');
      const obsidian = VC.getBlockId('obsidian');
      const glowstone = VC.getBlockId('glowstone');
      const bricks = VC.getBlockId('nether_bricks');

      /* Sala de 9×7×9 tallada en la roca, con suelo seguro. */
      for (let dz = -4; dz <= 4; dz++) {
        for (let dx = -4; dx <= 4; dx++) {
          for (let dy = -1; dy <= 6; dy++) {
            const py = y0 + dy;
            if (py < 1 || py >= VC.CHUNK_Y) continue;
            world.setBlock(x + dx, py, z + dz, dy < 0 ? netherrack : air, 0, {
              record: true, generateIfMissing: true, skipGravity: true
            });
          }
        }
      }
      /* Detalle de ladrillos y luz. */
      for (let dx = -3; dx <= 3; dx++) {
        world.setBlock(x + dx, y0 - 1, z - 3, bricks, 0, { record: true, generateIfMissing: true });
        world.setBlock(x + dx, y0 - 1, z + 3, bricks, 0, { record: true, generateIfMissing: true });
      }
      world.setBlock(x - 3, y0 + 5, z - 2, glowstone, 0, { record: true, generateIfMissing: true });
      world.setBlock(x + 3, y0 + 5, z + 2, glowstone, 0, { record: true, generateIfMissing: true });

      const frame = { axis: 0, x0: x - 1, y0, z0: z, w: 2, h: 3 };
      this.placeFrame(world, frame, obsidian);
      this.fillFrame(world, frame);
      return world.findPortalNear(x, z, 4) || {
        x: x, y: y0, z: z, x0: x - 1, y0, z0: z, axis: 0, w: 2, h: 3
      };
    }

    createOverworldPortal(world, x, z) {
      this.ensureArea(world, x, z, 3);
      const spot = this.findSurfaceIn(world, x, z);
      let y0 = spot.y + 1;
      if (!spot.safe) {
        y0 = 55;
        for (let dz = -3; dz <= 3; dz++) {
          for (let dx = -3; dx <= 3; dx++) {
            world.setBlock(spot.x + dx, y0 - 1, spot.z + dz, VC.getBlockId('stone'), 0, {
              record: true, generateIfMissing: true
            });
          }
        }
      }
      const obsidian = VC.getBlockId('obsidian');
      const air = 0;
      /* Despeja la zona del marco y su acceso. */
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -3; dx <= 3; dx++) {
          for (let dy = -1; dy <= 4; dy++) {
            world.setBlock(spot.x + dx, y0 + dy, spot.z + dz, air, 0, {
              record: true, generateIfMissing: true, skipGravity: true
            });
          }
        }
      }
      const frame = { axis: 0, x0: spot.x - 1, y0, z0: spot.z, w: 2, h: 3 };
      this.placeFrame(world, frame, obsidian);
      this.fillFrame(world, frame);
      return world.findPortalNear(spot.x, spot.z, 4) || {
        x: spot.x, y: y0, z: spot.z, x0: spot.x - 1, y0, z0: spot.z, axis: 0, w: 2, h: 3
      };
    }

    placeFrame(world, frame, obsidian) {
      const set = (x, y, z) => world.setBlock(x, y, z, obsidian, 0, {
        record: true, generateIfMissing: true, skipGravity: true
      });
      if (frame.axis === 0) {
        for (let dx = -1; dx <= frame.w; dx++) {
          set(frame.x0 + dx, frame.y0 - 1, frame.z0);
          set(frame.x0 + dx, frame.y0 + frame.h, frame.z0);
        }
        for (let dy = 0; dy < frame.h; dy++) {
          set(frame.x0 - 1, frame.y0 + dy, frame.z0);
          set(frame.x0 + frame.w, frame.y0 + dy, frame.z0);
        }
      } else {
        for (let dz = -1; dz <= frame.w; dz++) {
          set(frame.x0, frame.y0 - 1, frame.z0 + dz);
          set(frame.x0, frame.y0 + frame.h, frame.z0 + dz);
        }
        for (let dy = 0; dy < frame.h; dy++) {
          set(frame.x0, frame.y0 + dy, frame.z0 - 1);
          set(frame.x0, frame.y0 + dy, frame.z0 + frame.w);
        }
      }
    }

    findSurfaceIn(world, x, z) {
      const baseX = Math.floor(x);
      const baseZ = Math.floor(z);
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
            if (!def || def.fluid || !def.collision) continue;
            if (def.name.endsWith('_leaves') || def.name.endsWith('_log')) continue;
            if (world.getBlock(tx, top + 1, tz) !== 0 || world.getBlock(tx, top + 2, tz) !== 0) continue;
            return { x: tx, y: top, z: tz, safe: true };
          }
        }
      }
      return { x: baseX, y: 50, z: baseZ, safe: false };
    }
  }

  VC.PortalSystem = PortalSystem;
})();
