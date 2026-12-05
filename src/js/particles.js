/* ============================================================================
 * Cubemundo — particles.js
 * Sistema de partículas de bloques, polvo, agua, comida y destellos.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;
  const U = VC.utils;

  class ParticleSystem {
    constructor(textures) {
      this.textures = textures;
      this.particles = [];
      this.max = VC.MAX_PARTICLES;
      this.rng = new VC.Random(0x51f15e);
    }

    clear() {
      this.particles.length = 0;
    }

    spawn(options) {
      if (this.particles.length >= this.max) {
        this.particles.shift();
      }
      const life = options.life || 0.8;
      this.particles.push({
        x: options.x,
        y: options.y,
        z: options.z,
        vx: options.vx || 0,
        vy: options.vy || 0,
        vz: options.vz || 0,
        life,
        maxLife: life,
        size: options.size || 0.06,
        color: options.color || [200, 200, 200],
        gravity: options.gravity !== undefined ? options.gravity : 14,
        drag: options.drag !== undefined ? options.drag : 0.92,
        collide: options.collide !== false,
        alpha: options.alpha !== undefined ? options.alpha : 1,
        bounce: options.bounce || 0.16
      });
    }

    /* Colores medios de las texturas de un bloque. */
    blockColors(blockDef) {
      const colors = [];
      const tex = blockDef.tex;
      if (typeof tex === 'string') {
        colors.push(this.textures.getTileColor(tex));
      } else if (tex) {
        for (const key of ['side', 'top', 'all', 'front', 'bottom']) {
          if (tex[key]) colors.push(this.textures.getTileColor(tex[key]));
        }
      }
      if (colors.length === 0) colors.push([170, 170, 170]);
      return colors;
    }

    blockBreak(x, y, z, blockDef) {
      const colors = this.blockColors(blockDef);
      const n = 9 + Math.floor(this.rng.next() * 5);
      for (let i = 0; i < n; i++) {
        const color = colors[Math.floor(this.rng.next() * colors.length)];
        const jitter = () => (this.rng.next() - 0.5) * 0.9;
        this.spawn({
          x: x + 0.2 + this.rng.next() * 0.6,
          y: y + 0.2 + this.rng.next() * 0.6,
          z: z + 0.2 + this.rng.next() * 0.6,
          vx: jitter() * 2.6,
          vy: 1.2 + this.rng.next() * 2.8,
          vz: jitter() * 2.6,
          life: 0.55 + this.rng.next() * 0.7,
          size: 0.035 + this.rng.next() * 0.065,
          color: [
            U.clamp(color[0] + (this.rng.next() - 0.5) * 45, 0, 255),
            U.clamp(color[1] + (this.rng.next() - 0.5) * 45, 0, 255),
            U.clamp(color[2] + (this.rng.next() - 0.5) * 45, 0, 255)
          ],
          gravity: 16,
          drag: 0.97
        });
      }
    }

    blockPlace(x, y, z, blockDef) {
      const colors = this.blockColors(blockDef);
      const color = colors[0];
      for (let i = 0; i < 4; i++) {
        this.spawn({
          x: x + this.rng.next(),
          y: y + 0.05,
          z: z + this.rng.next(),
          vx: (this.rng.next() - 0.5) * 0.8,
          vy: 0.5 + this.rng.next() * 0.8,
          vz: (this.rng.next() - 0.5) * 0.8,
          life: 0.35,
          size: 0.03,
          color,
          gravity: 8
        });
      }
    }

    footstep(x, y, z, color, water = false) {
      if (water) {
        for (let i = 0; i < 3; i++) {
          this.spawn({
            x: x + (this.rng.next() - 0.5) * 0.4,
            y: y + 0.05,
            z: z + (this.rng.next() - 0.5) * 0.4,
            vx: (this.rng.next() - 0.5) * 0.6,
            vy: 0.8 + this.rng.next() * 0.6,
            vz: (this.rng.next() - 0.5) * 0.6,
            life: 0.45,
            size: 0.035,
            color: [110, 180, 235],
            gravity: 10
          });
        }
        return;
      }
      for (let i = 0; i < 2; i++) {
        this.spawn({
          x: x + (this.rng.next() - 0.5) * 0.35,
          y: y + 0.04,
          z: z + (this.rng.next() - 0.5) * 0.35,
          vx: (this.rng.next() - 0.5) * 0.4,
          vy: 0.4 + this.rng.next() * 0.4,
          vz: (this.rng.next() - 0.5) * 0.4,
          life: 0.35,
          size: 0.025 + this.rng.next() * 0.02,
          color: color || [170, 155, 120],
          gravity: 6
        });
      }
    }

    splash(x, y, z, count = 12) {
      for (let i = 0; i < count; i++) {
        this.spawn({
          x: x + (this.rng.next() - 0.5) * 0.8,
          y: y + this.rng.next() * 0.2,
          z: z + (this.rng.next() - 0.5) * 0.8,
          vx: (this.rng.next() - 0.5) * 2.2,
          vy: 1.5 + this.rng.next() * 2.3,
          vz: (this.rng.next() - 0.5) * 2.2,
          life: 0.5 + this.rng.next() * 0.4,
          size: 0.03 + this.rng.next() * 0.03,
          color: [130, 200, 250],
          gravity: 15
        });
      }
    }

    bubbles(x, y, z, count = 4) {
      for (let i = 0; i < count; i++) {
        this.spawn({
          x: x + (this.rng.next() - 0.5) * 0.6,
          y: y + this.rng.next() * 0.5,
          z: z + (this.rng.next() - 0.5) * 0.6,
          vx: 0,
          vy: 0.8 + this.rng.next() * 0.8,
          vz: 0,
          life: 0.8,
          size: 0.025,
          color: [190, 230, 255],
          gravity: -2,
          drag: 0.98
        });
      }
    }

    lavaPop(x, y, z) {
      for (let i = 0; i < 6; i++) {
        this.spawn({
          x: x + this.rng.next(),
          y: y + 0.8,
          z: z + this.rng.next(),
          vx: (this.rng.next() - 0.5) * 1.6,
          vy: 1.5 + this.rng.next() * 2.2,
          vz: (this.rng.next() - 0.5) * 1.6,
          life: 0.8,
          size: 0.04,
          color: this.rng.chance(0.5) ? [255, 160, 40] : [230, 80, 20],
          gravity: 12
        });
      }
    }

    eat(x, y, z, color) {
      for (let i = 0; i < 5; i++) {
        this.spawn({
          x: x + (this.rng.next() - 0.5) * 0.3,
          y: y + 0.1,
          z: z + (this.rng.next() - 0.5) * 0.3,
          vx: (this.rng.next() - 0.5) * 0.5,
          vy: 0.6 + this.rng.next() * 0.5,
          vz: (this.rng.next() - 0.5) * 0.5,
          life: 0.5,
          size: 0.03,
          color: color || [180, 90, 60],
          gravity: 8
        });
      }
    }

    sparkle(x, y, z, color = [110, 250, 210]) {
      for (let i = 0; i < 5; i++) {
        this.spawn({
          x: x + (this.rng.next() - 0.5) * 0.5,
          y: y + this.rng.next() * 0.8,
          z: z + (this.rng.next() - 0.5) * 0.5,
          vx: (this.rng.next() - 0.5) * 0.7,
          vy: 0.4 + this.rng.next() * 1.2,
          vz: (this.rng.next() - 0.5) * 0.7,
          life: 0.6,
          size: 0.035,
          color,
          gravity: -3,
          drag: 0.94
        });
      }
    }

    smoke(x, y, z, color = [60, 60, 60]) {
      for (let i = 0; i < 3; i++) {
        this.spawn({
          x: x + (this.rng.next() - 0.5) * 0.5,
          y: y + 0.5,
          z: z + (this.rng.next() - 0.5) * 0.5,
          vx: (this.rng.next() - 0.5) * 0.25,
          vy: 0.4 + this.rng.next() * 0.7,
          vz: (this.rng.next() - 0.5) * 0.25,
          life: 1.2,
          size: 0.05,
          color,
          gravity: -2,
          drag: 0.98,
          alpha: 0.45
        });
      }
    }

    update(dt, world) {
      const arr = this.particles;
      for (let i = arr.length - 1; i >= 0; i--) {
        const p = arr[i];
        p.life -= dt;
        if (p.life <= 0) {
          arr.splice(i, 1);
          continue;
        }
        p.vy -= p.gravity * dt;
        const drag = Math.pow(p.drag, dt * 60);
        p.vx *= drag;
        p.vy *= drag;
        p.vz *= drag;
        const nx = p.x + p.vx * dt;
        const ny = p.y + p.vy * dt;
        const nz = p.z + p.vz * dt;
        if (world && p.collide) {
          const bx = Math.floor(nx);
          const by = Math.floor(ny);
          const bz = Math.floor(nz);
          if (world.isSolid(bx, by, bz)) {
            if (world.isSolid(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) {
              p.life -= dt * 3;
            } else {
              p.vy = Math.abs(p.vy) * p.bounce;
              p.vx *= 0.5;
              p.vz *= 0.5;
              p.y = Math.floor(p.y) + 0.02;
              continue;
            }
          }
        }
        p.x = nx;
        p.y = ny;
        p.z = nz;
        if (p.y < -5) p.life = 0;
      }
    }
  }

  VC.ParticleSystem = ParticleSystem;
})();
