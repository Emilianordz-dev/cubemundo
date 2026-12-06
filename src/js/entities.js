/* ============================================================================
 * Cubemundo — entities.js
 * Criaturas, inteligencia básica, combate, objetos en el suelo y recogida.
 * Los modelos son cajas de colores originales (sin skins externas).
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;
  const U = VC.utils;

  /* -------------------------------------------------------------------------
   * Entidad base
   * -----------------------------------------------------------------------*/
  class Entity {
    constructor(x, y, z) {
      this.pos = [x, y, z];
      this.vel = [0, 0, 0];
      this.width = 0.6;
      this.height = 1.8;
      this.onGround = false;
      this.yaw = 0;
      this.age = 0;
      this.dead = false;
      this.inWater = false;
    }

    inLiquid(world) {
      const x = Math.floor(this.pos[0]);
      const z = Math.floor(this.pos[2]);
      const y = Math.floor(this.pos[1] + 0.2);
      const id = world.getBlock(x, y, z);
      const def = VC.BLOCKS[id];
      return !!(def && def.fluid);
    }

    liquidType(world) {
      const x = Math.floor(this.pos[0]);
      const z = Math.floor(this.pos[2]);
      const y = Math.floor(this.pos[1] + 0.2);
      const id = world.getBlock(x, y, z);
      const def = VC.BLOCKS[id];
      return def && def.fluid ? def.name : null;
    }
  }

  /* -------------------------------------------------------------------------
   * Objeto en el suelo
   * -----------------------------------------------------------------------*/
  class ItemEntity extends Entity {
    constructor(stack, x, y, z, vx = 0, vy = 0, vz = 0) {
      super(x, y, z);
      this.stack = stack;
      this.vel = [vx, vy, vz];
      this.width = 0.24;
      this.height = 0.24;
      this.age = 0;
      this.pickupDelay = 0.45;
      this.life = 180;
      this.magnet = false;
    }

    update(dt, world, player) {
      this.age += dt;
      this.life -= dt;
      if (this.life <= 0) {
        this.dead = true;
        return;
      }
      this.pickupDelay = Math.max(0, this.pickupDelay - dt);
      const dx = player.pos[0] - this.pos[0];
      const dz = player.pos[2] - this.pos[2];
      const dy = (player.pos[1] + 0.8) - this.pos[1];
      const dist = Math.hypot(dx, dy, dz);
      if (this.pickupDelay <= 0 && dist < 2.15) {
        this.magnet = true;
      }
      if (this.magnet && dist > 0.001) {
        const speed = 4.6;
        this.vel[0] = (dx / dist) * speed;
        this.vel[1] = (dy / dist) * speed;
        this.vel[2] = (dz / dist) * speed;
      } else {
        this.vel[0] *= Math.pow(0.85, dt * 60);
        this.vel[2] *= Math.pow(0.85, dt * 60);
        this.vel[1] -= 18 * dt;
      }

      const nx = this.pos[0] + this.vel[0] * dt;
      const ny = this.pos[1] + this.vel[1] * dt;
      const nz = this.pos[2] + this.vel[2] * dt;
      if (world.isSolid(Math.floor(nx), Math.floor(ny), Math.floor(nz))) {
        this.vel[0] *= 0.2;
        this.vel[2] *= 0.2;
        if (this.vel[1] < 0) {
          this.vel[1] = 0;
          this.pos[1] = Math.floor(this.pos[1]) + 0.02;
        }
      } else {
        this.pos[0] = nx;
        this.pos[1] = ny;
        this.pos[2] = nz;
      }
      if (this.pos[1] < -8) this.dead = true;

      if (this.pickupDelay <= 0 && dist < 0.9) {
        const leftover = player.inventory.addStack(this.stack);
        if (leftover <= 0) {
          this.dead = true;
        } else if (leftover < this.stack.count) {
          this.stack.count = leftover;
          this.pickupDelay = 1.5;
          this.magnet = false;
        }
      }
    }
  }

  /* -------------------------------------------------------------------------
   * Modelos de criaturas (cajas locales)
   * -----------------------------------------------------------------------*/
  /* -------------------------------------------------------------------------
   * Modelos de criaturas
   * Medidas de hitbox: Java Edition, minecraft-data 1.21.4 (0.6×1.95, etc.).
   * Geometría de partes: Mojang/bedrock-samples, modelos de entidad v1.8.
   * Los valores están convertidos a bloques (1 píxel de modelo = 1/16 bloque)
   * y documentados en docs/MOBS.md. No se incluye ningún archivo de Mojang:
   * solo se usan las medidas como referencia para cajas originales.
   * -----------------------------------------------------------------------*/
  const MOB_MODELS = {
    pig: {
      palette: {
        body: [0.93, 0.63, 0.66], snout: [0.82, 0.47, 0.53],
        leg: [0.78, 0.48, 0.52], ear: [0.87, 0.55, 0.60],
        eye: [0.06, 0.045, 0.04]
      },
      boxes: [
        ['body', 0, 0.625, 0, 0.625, 0.500, 1.000, 'body'],
        ['head', 0, 0.750, -0.625, 0.500, 0.500, 0.500, 'body'],
        ['snout', 0, 0.656, -0.906, 0.250, 0.188, 0.063, 'snout'],
        ['leg0', -0.188, 0.188, 0.438, 0.250, 0.375, 0.250, 'leg'],
        ['leg1', 0.188, 0.188, 0.438, 0.250, 0.375, 0.250, 'leg'],
        ['leg2', -0.188, 0.188, -0.313, 0.250, 0.375, 0.250, 'leg'],
        ['leg3', 0.188, 0.188, -0.313, 0.250, 0.375, 0.250, 'leg']
      ],
      details: [
        ['earL', -0.215, 0.965, -0.570, 0.080, 0.120, 0.060, 'ear'],
        ['earR', 0.215, 0.965, -0.570, 0.080, 0.120, 0.060, 'ear'],
        ['eyeL', -0.130, 0.790, -0.886, 0.060, 0.060, 0.020, 'eye'],
        ['eyeR', 0.130, 0.790, -0.886, 0.060, 0.060, 0.020, 'eye']
      ]
    },
    cow: {
      palette: {
        body: [0.37, 0.235, 0.17], udder: [0.83, 0.70, 0.60],
        head: [0.43, 0.28, 0.20], horn: [0.88, 0.84, 0.68],
        leg: [0.30, 0.19, 0.14], eye: [0.05, 0.035, 0.03],
        muzzle: [0.72, 0.55, 0.47], patch: [0.94, 0.92, 0.85]
      },
      boxes: [
        ['body0', 0, 1.063, 0.063, 0.750, 0.625, 1.125, 'body'],
        ['udder', 0, 0.719, 0.438, 0.250, 0.063, 0.375, 'udder'],
        ['head', 0, 1.250, -0.688, 0.500, 0.500, 0.375, 'head'],
        ['hornL', -0.281, 1.469, -0.719, 0.063, 0.188, 0.063, 'horn'],
        ['hornR', 0.281, 1.469, -0.719, 0.063, 0.188, 0.063, 'horn'],
        ['leg0', -0.250, 0.375, 0.438, 0.250, 0.750, 0.250, 'leg'],
        ['leg1', 0.250, 0.375, 0.438, 0.250, 0.750, 0.250, 'leg'],
        ['leg2', -0.250, 0.375, -0.313, 0.250, 0.750, 0.250, 'leg'],
        ['leg3', 0.250, 0.375, -0.313, 0.250, 0.750, 0.250, 'leg']
      ],
      details: [
        ['muzzle', 0, 1.185, -0.881, 0.280, 0.120, 0.040, 'muzzle'],
        ['eyeL', -0.130, 1.285, -0.886, 0.070, 0.060, 0.020, 'eye'],
        ['eyeR', 0.130, 1.285, -0.886, 0.070, 0.060, 0.020, 'eye'],
        ['patchL', -0.377, 1.100, -0.080, 0.010, 0.300, 0.340, 'patch'],
        ['patchR', 0.377, 1.100, -0.080, 0.010, 0.300, 0.340, 'patch']
      ]
    },
    sheep: {
      palette: {
        wool: [0.93, 0.93, 0.89], head: [0.70, 0.57, 0.49],
        muzzle: [0.56, 0.44, 0.38], leg: [0.62, 0.58, 0.53],
        eye: [0.14, 0.10, 0.08]
      },
      boxes: [
        ['body', 0, 0.938, 0, 0.500, 0.375, 1.000, 'wool'],
        ['wool', 0, 0.938, 0, 0.680, 0.510, 1.060, 'wool'],
        ['head', 0, 1.188, -0.625, 0.375, 0.375, 0.500, 'head'],
        ['earL', -0.211, 1.250, -0.625, 0.070, 0.100, 0.160, 'head'],
        ['earR', 0.211, 1.250, -0.625, 0.070, 0.100, 0.160, 'head'],
        ['leg0', -0.188, 0.375, 0.438, 0.250, 0.750, 0.250, 'leg'],
        ['leg1', 0.188, 0.375, 0.438, 0.250, 0.750, 0.250, 'leg'],
        ['leg2', -0.188, 0.375, -0.313, 0.250, 0.750, 0.250, 'leg'],
        ['leg3', 0.188, 0.375, -0.313, 0.250, 0.750, 0.250, 'leg']
      ],
      details: [
        ['muzzle', 0, 1.145, -0.891, 0.210, 0.105, 0.030, 'muzzle'],
        ['tuft', 0, 1.410, -0.625, 0.180, 0.060, 0.170, 'wool'],
        ['eyeL', -0.090, 1.225, -0.886, 0.055, 0.065, 0.020, 'eye'],
        ['eyeR', 0.090, 1.225, -0.886, 0.055, 0.065, 0.020, 'eye']
      ]
    },
    chicken: {
      palette: {
        body: [0.93, 0.91, 0.87], head: [0.96, 0.94, 0.90],
        comb: [0.82, 0.22, 0.22], beak: [0.95, 0.65, 0.20],
        leg: [0.88, 0.60, 0.20], wing: [0.88, 0.86, 0.82],
        eye: [0.06, 0.05, 0.04]
      },
      boxes: [
        ['body', 0, 0.500, 0, 0.375, 0.375, 0.500, 'body'],
        ['head', 0, 0.750, -0.281, 0.250, 0.375, 0.188, 'head'],
        ['comb', 0, 0.625, -0.375, 0.125, 0.125, 0.125, 'comb'],
        ['beak', 0, 0.750, -0.438, 0.250, 0.125, 0.125, 'beak'],
        ['leg0', -0.094, 0.156, -0.031, 0.188, 0.313, 0.188, 'leg'],
        ['leg1', 0.094, 0.156, -0.031, 0.188, 0.313, 0.188, 'leg'],
        ['wing0', -0.219, 0.563, 0, 0.063, 0.250, 0.375, 'wing'],
        ['wing1', 0.219, 0.563, 0, 0.063, 0.250, 0.375, 'wing']
      ],
      details: [
        ['wattle', 0, 0.655, -0.450, 0.080, 0.100, 0.030, 'comb'],
        ['eyeL', -0.058, 0.795, -0.386, 0.035, 0.045, 0.015, 'eye'],
        ['eyeR', 0.058, 0.795, -0.386, 0.035, 0.045, 0.015, 'eye']
      ]
    },
    rabbit: {
      /* Modelo basado en el conejo rediseñado de Java 26.1 (AdultRabbitModel):
       * cuerpo 8×6×10, cabeza 5×5×5, orejas 2×5×1, cola 4×4×4, patas
       * delanteras 2×4×2 y traseras 2×1×6, en píxeles de modelo. Se ha
       * colocado sobre el suelo y se han añadido mejillas, vientre y lomo
       * para que la silueta se lea a distancia. */
      palette: {
        body: [0.60, 0.47, 0.37], back: [0.50, 0.38, 0.29],
        belly: [0.88, 0.82, 0.72], haunch: [0.54, 0.42, 0.33],
        ear: [0.56, 0.43, 0.34], inner: [0.90, 0.62, 0.62],
        tail: [0.94, 0.92, 0.87], nose: [0.85, 0.50, 0.53],
        eye: [0.06, 0.04, 0.03]
      },
      boxes: [
        ['body', 0, 0.350, 0.130, 0.500, 0.375, 0.625, 'body'],
        ['bodyBelly', 0, 0.170, 0.100, 0.340, 0.040, 0.420, 'belly'],
        ['bodyBack', 0, 0.540, 0.130, 0.340, 0.020, 0.450, 'back'],
        ['bodyHaunchL', -0.235, 0.160, 0.315, 0.110, 0.200, 0.220, 'haunch'],
        ['bodyHaunchR', 0.235, 0.160, 0.315, 0.110, 0.200, 0.220, 'haunch'],
        ['head', 0, 0.560, -0.280, 0.313, 0.313, 0.313, 'body'],
        ['headTop', 0, 0.705, -0.240, 0.200, 0.050, 0.220, 'body'],
        ['headEarL', -0.094, 0.875, -0.220, 0.125, 0.313, 0.063, 'ear'],
        ['headEarR', 0.094, 0.875, -0.220, 0.125, 0.313, 0.063, 'ear'],
        ['leg0', -0.125, 0.125, -0.080, 0.125, 0.250, 0.125, 'body'],
        ['leg1', 0.125, 0.125, -0.080, 0.125, 0.250, 0.125, 'body'],
        ['leg2', -0.188, 0.031, 0.250, 0.125, 0.063, 0.375, 'body'],
        ['leg3', 0.188, 0.031, 0.250, 0.125, 0.063, 0.375, 'body'],
        ['bodyTail', 0, 0.240, 0.490, 0.180, 0.180, 0.180, 'tail']
      ],
      details: [
        ['innerEarL', -0.094, 0.875, -0.252, 0.060, 0.230, 0.010, 'inner'],
        ['innerEarR', 0.094, 0.875, -0.252, 0.060, 0.230, 0.010, 'inner'],
        ['eyeL', -0.075, 0.580, -0.440, 0.045, 0.050, 0.015, 'eye'],
        ['eyeR', 0.075, 0.580, -0.440, 0.045, 0.050, 0.015, 'eye'],
        ['nose', 0, 0.535, -0.445, 0.060, 0.040, 0.020, 'nose'],
        ['cheekL', -0.130, 0.520, -0.420, 0.030, 0.060, 0.020, 'belly'],
        ['cheekR', 0.130, 0.520, -0.420, 0.030, 0.060, 0.020, 'belly']
      ]
    },
    wolf: {
      palette: {
        body: [0.60, 0.60, 0.60], upper: [0.70, 0.70, 0.68],
        head: [0.63, 0.63, 0.62], ear: [0.42, 0.42, 0.42],
        snout: [0.82, 0.82, 0.80], leg: [0.55, 0.55, 0.55],
        tail: [0.48, 0.48, 0.48], eye: [0.05, 0.05, 0.05],
        nose: [0.12, 0.12, 0.12], chest: [0.86, 0.86, 0.84]
      },
      boxes: [
        ['head', 0, 0.656, -0.438, 0.375, 0.375, 0.250, 'head'],
        ['earL', -0.125, 0.906, -0.406, 0.125, 0.125, 0.063, 'ear'],
        ['earR', 0.125, 0.906, -0.406, 0.125, 0.125, 0.063, 'ear'],
        ['snout', 0, 0.564, -0.625, 0.188, 0.188, 0.250, 'snout'],
        ['body', 0, 0.469, 0.125, 0.375, 0.563, 0.375, 'body'],
        ['upperBody', 0, 0.625, 0.156, 0.500, 0.375, 0.438, 'upper'],
        ['leg0', -0.094, 0.250, 0.438, 0.125, 0.500, 0.125, 'leg'],
        ['leg1', 0.094, 0.250, 0.438, 0.125, 0.500, 0.125, 'leg'],
        ['leg2', -0.094, 0.250, -0.250, 0.125, 0.500, 0.125, 'leg'],
        ['leg3', 0.094, 0.250, -0.250, 0.125, 0.500, 0.125, 'leg'],
        ['tail', 0, 0.500, 0.500, 0.125, 0.500, 0.125, 'tail']
      ],
      details: [
        ['chest', 0, 0.560, -0.066, 0.300, 0.260, 0.015, 'chest'],
        ['nose', 0, 0.575, -0.752, 0.060, 0.050, 0.020, 'nose'],
        ['eyeL', -0.070, 0.705, -0.567, 0.045, 0.045, 0.015, 'eye'],
        ['eyeR', 0.070, 0.705, -0.567, 0.045, 0.045, 0.015, 'eye']
      ]
    },
    zombie: {
      palette: {
        skin: [0.38, 0.58, 0.32], shirt: [0.17, 0.43, 0.49],
        pants: [0.22, 0.20, 0.32], eye: [0.05, 0.08, 0.04],
        mouth: [0.18, 0.24, 0.12]
      },
      boxes: [
        ['body', 0, 1.125, 0, 0.500, 0.750, 0.250, 'shirt'],
        ['head', 0, 1.750, 0, 0.500, 0.500, 0.500, 'skin'],
        ['rightArm', -0.375, 1.125, 0, 0.250, 0.750, 0.250, 'skin'],
        ['leftArm', 0.375, 1.125, 0, 0.250, 0.750, 0.250, 'skin'],
        ['rightLeg', -0.119, 0.375, 0, 0.250, 0.750, 0.250, 'pants'],
        ['leftLeg', 0.119, 0.375, 0, 0.250, 0.750, 0.250, 'pants']
      ],
      details: [
        ['eyeL', -0.115, 1.785, -0.256, 0.090, 0.060, 0.015, 'eye'],
        ['eyeR', 0.115, 1.785, -0.256, 0.090, 0.060, 0.015, 'eye'],
        ['mouth', 0, 1.610, -0.256, 0.200, 0.045, 0.015, 'mouth']
      ]
    },
    skeleton: {
      /* Caja del cuerpo: 8×12×4 px (0.5×0.75×0.25 bloques). La rejilla UV
       * 64×32 coloca la cara frontal en (20,20)-(28,32): costillar en las
       * 7 filas superiores, cintura vacía de 3 px y pelvis en las 2 últimas.
       * Se modela con columna, esternón, clavículas, 4 pares de costillas y
       * pelvis en vez del torso macizo, para que se vean los huecos. */
      palette: {
        bone: [0.87, 0.87, 0.81], bone2: [0.63, 0.63, 0.57],
        bone3: [0.76, 0.76, 0.70], eye: [0.03, 0.03, 0.03],
        dark: [0.12, 0.12, 0.11], mouth: [0.20, 0.20, 0.18]
      },
      boxes: [
        /* Columna y pelvis */
        ['bodySpine', 0, 1.125, 0.095, 0.090, 0.750, 0.070, 'bone2'],
        ['bodyPelvis', 0, 0.800, 0, 0.400, 0.100, 0.200, 'bone2'],
        /* Esternón y clavícula */
        ['bodySternum', 0, 1.310, -0.120, 0.100, 0.380, 0.035, 'bone'],
        ['bodyClavicle', 0, 1.480, 0, 0.440, 0.050, 0.100, 'bone2'],
        /* Costillas frontales, 4 pares */
        ['bodyRib1', 0, 1.440, -0.135, 0.400, 0.035, 0.030, 'bone'],
        ['bodyRib2', 0, 1.360, -0.135, 0.440, 0.035, 0.030, 'bone'],
        ['bodyRib3', 0, 1.280, -0.135, 0.420, 0.035, 0.030, 'bone'],
        ['bodyRib4', 0, 1.200, -0.135, 0.360, 0.035, 0.030, 'bone'],
        /* Laterales que envuelven el torso hasta la espalda */
        ['bodyRib1L', -0.225, 1.440, -0.010, 0.030, 0.035, 0.240, 'bone2'],
        ['bodyRib1R', 0.225, 1.440, -0.010, 0.030, 0.035, 0.240, 'bone2'],
        ['bodyRib2L', -0.225, 1.360, -0.010, 0.030, 0.035, 0.240, 'bone2'],
        ['bodyRib2R', 0.225, 1.360, -0.010, 0.030, 0.035, 0.240, 'bone2'],
        ['bodyRib3L', -0.225, 1.280, -0.010, 0.030, 0.035, 0.240, 'bone2'],
        ['bodyRib3R', 0.225, 1.280, -0.010, 0.030, 0.035, 0.240, 'bone2'],
        ['bodyRib4L', -0.225, 1.200, -0.010, 0.030, 0.035, 0.240, 'bone2'],
        ['bodyRib4R', 0.225, 1.200, -0.010, 0.030, 0.035, 0.240, 'bone2'],
        /* Costillas traseras sobre la columna */
        ['bodyBackRib1', 0, 1.440, 0.110, 0.320, 0.030, 0.025, 'bone2'],
        ['bodyBackRib2', 0, 1.360, 0.110, 0.340, 0.030, 0.025, 'bone2'],
        ['bodyBackRib3', 0, 1.280, 0.110, 0.320, 0.030, 0.025, 'bone2'],
        ['bodyBackRib4', 0, 1.200, 0.110, 0.280, 0.030, 0.025, 'bone2'],
        /* Hombros y cuello */
        ['bodyShoulderL', -0.250, 1.460, 0, 0.140, 0.100, 0.140, 'bone2'],
        ['bodyShoulderR', 0.250, 1.460, 0, 0.140, 0.100, 0.140, 'bone2'],
        ['bodyNeck', 0, 1.500, 0, 0.100, 0.060, 0.100, 'bone2'],
        /* Cabeza y extremidades */
        ['head', 0, 1.750, 0, 0.500, 0.500, 0.500, 'bone'],
        ['rightArm', -0.313, 1.125, 0, 0.125, 0.750, 0.125, 'bone2'],
        ['leftArm', 0.313, 1.125, 0, 0.125, 0.750, 0.125, 'bone2'],
        ['rightLeg', -0.125, 0.375, 0, 0.125, 0.750, 0.125, 'bone2'],
        ['leftLeg', 0.125, 0.375, 0, 0.125, 0.750, 0.125, 'bone2']
      ],
      details: [
        ['eyeL', -0.105, 1.785, -0.256, 0.100, 0.075, 0.015, 'eye'],
        ['eyeR', 0.105, 1.785, -0.256, 0.100, 0.075, 0.015, 'eye'],
        ['nose', 0, 1.700, -0.256, 0.055, 0.070, 0.020, 'dark'],
        ['mouth', 0, 1.590, -0.256, 0.220, 0.035, 0.020, 'mouth'],
        ['jaw', 0, 1.570, -0.240, 0.300, 0.070, 0.035, 'bone3'],
        ['cheekL', -0.190, 1.670, -0.245, 0.060, 0.080, 0.030, 'bone2'],
        ['cheekR', 0.190, 1.670, -0.245, 0.060, 0.080, 0.030, 'bone2'],
        ['brow', 0, 1.835, -0.255, 0.300, 0.030, 0.020, 'bone3']
      ]
    },
    creeper: {
      palette: {
        body: [0.35, 0.64, 0.30], head: [0.38, 0.70, 0.32],
        leg: [0.30, 0.56, 0.26], spot: [0.24, 0.46, 0.20],
        eye: [0.03, 0.06, 0.025]
      },
      boxes: [
        ['body', 0, 0.750, 0, 0.500, 0.750, 0.250, 'body'],
        ['head', 0, 1.375, 0, 0.500, 0.500, 0.500, 'head'],
        ['leg0', -0.125, 0.188, 0.250, 0.250, 0.375, 0.250, 'leg'],
        ['leg1', 0.125, 0.188, 0.250, 0.250, 0.375, 0.250, 'leg'],
        ['leg2', -0.125, 0.188, -0.250, 0.250, 0.375, 0.250, 'leg'],
        ['leg3', 0.125, 0.188, -0.250, 0.250, 0.375, 0.250, 'leg']
      ],
      details: [
        ['eyeL', -0.105, 1.435, -0.256, 0.100, 0.100, 0.015, 'eye'],
        ['eyeR', 0.105, 1.435, -0.256, 0.100, 0.100, 0.015, 'eye'],
        ['mouth', 0, 1.310, -0.256, 0.140, 0.120, 0.015, 'eye'],
        ['mouthL', -0.100, 1.250, -0.256, 0.080, 0.080, 0.015, 'eye'],
        ['mouthR', 0.100, 1.250, -0.256, 0.080, 0.080, 0.015, 'eye'],
        ['spot1', -0.252, 0.850, 0.050, 0.010, 0.100, 0.080, 'spot'],
        ['spot2', 0.252, 0.580, -0.060, 0.010, 0.130, 0.070, 'spot']
      ]
    },
    spider: {
      palette: {
        body: [0.28, 0.25, 0.25], head: [0.33, 0.28, 0.28],
        leg: [0.22, 0.20, 0.20], eye: [0.86, 0.16, 0.16]
      },
      boxes: [
        ['body0', 0, 0.563, 0, 0.375, 0.375, 0.375, 'body'],
        ['head', 0, 0.563, -0.438, 0.500, 0.500, 0.500, 'head'],
        ['body1', 0, 0.563, 0.563, 0.625, 0.500, 0.750, 'body'],
        /* Cada pata tiene un tramo horizontal y otro vertical: así se lee
         * como una araña y no como un bloque oscuro con "alas". */
        ['leg0', -0.450, 0.560, -0.260, 0.600, 0.100, 0.100, 'leg'],
        ['leg1', 0.450, 0.560, -0.260, 0.600, 0.100, 0.100, 'leg'],
        ['leg2', -0.450, 0.560, -0.060, 0.600, 0.100, 0.100, 'leg'],
        ['leg3', 0.450, 0.560, -0.060, 0.600, 0.100, 0.100, 'leg'],
        ['leg4', -0.450, 0.560, 0.140, 0.600, 0.100, 0.100, 'leg'],
        ['leg5', 0.450, 0.560, 0.140, 0.600, 0.100, 0.100, 'leg'],
        ['leg6', -0.450, 0.560, 0.340, 0.600, 0.100, 0.100, 'leg'],
        ['leg7', 0.450, 0.560, 0.340, 0.600, 0.100, 0.100, 'leg'],
        ['leg0Lower', -0.780, 0.280, -0.240, 0.100, 0.540, 0.100, 'leg'],
        ['leg1Lower', 0.780, 0.280, -0.240, 0.100, 0.540, 0.100, 'leg'],
        ['leg2Lower', -0.780, 0.280, -0.040, 0.100, 0.540, 0.100, 'leg'],
        ['leg3Lower', 0.780, 0.280, -0.040, 0.100, 0.540, 0.100, 'leg'],
        ['leg4Lower', -0.780, 0.280, 0.160, 0.100, 0.540, 0.100, 'leg'],
        ['leg5Lower', 0.780, 0.280, 0.160, 0.100, 0.540, 0.100, 'leg'],
        ['leg6Lower', -0.780, 0.280, 0.360, 0.100, 0.540, 0.100, 'leg'],
        ['leg7Lower', 0.780, 0.280, 0.360, 0.100, 0.540, 0.100, 'leg']
      ],
      details: [
        ['eyeA', -0.160, 0.640, -0.700, 0.045, 0.045, 0.015, 'eye'],
        ['eyeB', 0.160, 0.640, -0.700, 0.045, 0.045, 0.015, 'eye'],
        ['eyeC', -0.075, 0.665, -0.700, 0.035, 0.035, 0.015, 'eye'],
        ['eyeD', 0.075, 0.665, -0.700, 0.035, 0.035, 0.015, 'eye'],
        ['eyeE', -0.140, 0.585, -0.700, 0.030, 0.030, 0.015, 'eye'],
        ['eyeF', 0.140, 0.585, -0.700, 0.030, 0.030, 0.015, 'eye'],
        ['eyeG', -0.055, 0.595, -0.700, 0.025, 0.025, 0.015, 'eye'],
        ['eyeH', 0.055, 0.595, -0.700, 0.025, 0.025, 0.015, 'eye']
      ]
    },
    pigman: {
      palette: {
        skin: [0.90, 0.59, 0.60], snout: [0.76, 0.42, 0.45],
        ear: [0.82, 0.50, 0.52], shirt: [0.28, 0.34, 0.24],
        pants: [0.34, 0.26, 0.20], gold: [0.93, 0.72, 0.20],
        gold2: [0.70, 0.48, 0.10], eye: [0.06, 0.04, 0.03]
      },
      boxes: [
        ['body', 0, 1.125, 0, 0.500, 0.750, 0.250, 'shirt'],
        ['head', 0, 1.750, 0, 0.500, 0.500, 0.500, 'skin'],
        ['snout', 0, 1.675, -0.285, 0.200, 0.120, 0.080, 'snout'],
        ['earL', -0.235, 1.885, -0.060, 0.080, 0.120, 0.060, 'ear'],
        ['earR', 0.235, 1.885, -0.060, 0.080, 0.120, 0.060, 'ear'],
        ['rightArm', -0.375, 1.125, 0, 0.250, 0.750, 0.250, 'skin'],
        ['leftArm', 0.375, 1.125, 0, 0.250, 0.750, 0.250, 'skin'],
        ['rightLeg', -0.119, 0.375, 0, 0.250, 0.750, 0.250, 'pants'],
        ['leftLeg', 0.119, 0.375, 0, 0.250, 0.750, 0.250, 'pants'],
        ['bodyArmor', 0, 1.180, -0.138, 0.320, 0.300, 0.020, 'gold'],
        ['armBandL', 0.375, 0.850, 0, 0.270, 0.080, 0.270, 'gold2'],
        ['armBandR', -0.375, 0.850, 0, 0.270, 0.080, 0.270, 'gold2']
      ],
      details: [
        ['eyeL', -0.115, 1.785, -0.256, 0.080, 0.055, 0.015, 'eye'],
        ['eyeR', 0.115, 1.785, -0.256, 0.080, 0.055, 0.015, 'eye'],
        ['nostrilL', -0.045, 1.670, -0.330, 0.030, 0.030, 0.010, 'eye'],
        ['nostrilR', 0.045, 1.670, -0.330, 0.030, 0.030, 0.010, 'eye']
      ]
    }
  };

  const MOB_STATS = {
    pig: {
      display: 'Cerdo', health: 10, width: 0.9, height: 0.9, speed: 1.25,
      passive: true, drops: [{ id: 'porkchop', min: 1, max: 2 }]
    },
    cow: {
      display: 'Vaca', health: 10, width: 0.9, height: 1.4, speed: 1.05,
      passive: true, drops: [{ id: 'beef', min: 1, max: 2 }]
    },
    sheep: {
      display: 'Oveja', health: 8, width: 0.9, height: 1.3, speed: 1.15,
      passive: true, drops: [{ id: 'mutton', min: 1, max: 2 }, { id: 'white_wool', min: 1, max: 1 }]
    },
    chicken: {
      display: 'Gallina', health: 4, width: 0.4, height: 0.7, speed: 1.0,
      passive: true, slowFall: true,
      drops: [{ id: 'chicken', min: 1, max: 1 }, { id: 'feather', min: 0, max: 2, chance: 0.9 }]
    },
    rabbit: {
      display: 'Conejo', health: 3, width: 0.4, height: 0.5, speed: 1.45,
      passive: true,
      drops: [{ id: 'rabbit', min: 1, max: 1 }]
    },
    wolf: {
      display: 'Lobo', health: 8, width: 0.6, height: 0.85, speed: 1.5,
      passive: true, drops: []
    },
    zombie: {
      display: 'Zombi', health: 20, width: 0.6, height: 1.95, speed: 1.55,
      passive: false, damage: 3, burns: true,
      drops: [
        { id: 'iron_ingot', min: 0, max: 1, chance: 0.18 },
        { id: 'potato', min: 0, max: 1, chance: 0.025 },
        { id: 'carrot', min: 0, max: 1, chance: 0.025 }
      ]
    },
    skeleton: {
      display: 'Esqueleto', health: 20, width: 0.6, height: 1.99, speed: 1.45,
      passive: false, damage: 2, burns: true,
      drops: [{ id: 'bone', min: 1, max: 2 }]
    },
    creeper: {
      display: 'Creeper', health: 20, width: 0.6, height: 1.7, speed: 1.35,
      passive: false, damage: 0, explodes: true,
      drops: [{ id: 'gunpowder', min: 0, max: 2, chance: 0.85 }]
    },
    spider: {
      display: 'Araña', health: 16, width: 1.4, height: 0.9, speed: 1.9,
      passive: false, damage: 2, drops: [{ id: 'string', min: 0, max: 2, chance: 0.85 }]
    },
    pigman: {
      display: 'Puerco zombi', health: 20, width: 0.6, height: 1.95, speed: 1.4,
      passive: false, neutral: true, damage: 3, burns: false,
      drops: [{ id: 'gold_ingot', min: 0, max: 1, chance: 0.6 }]
    }
  };

  class Mob extends Entity {
    constructor(type, x, y, z) {
      super(x, y, z);
      const stats = MOB_STATS[type] || MOB_STATS.pig;
      this.type = type;
      this.stats = stats;
      this.width = stats.width;
      this.height = stats.height;
      this.health = stats.health;
      this.maxHealth = stats.health;
      this.speed = stats.speed;
      this.yaw = Math.random() * Math.PI * 2;
      this.targetYaw = this.yaw;
      this.wanderTimer = Math.random() * 3;
      this.jumpCooldown = 0;
      this.attackCooldown = 0;
      this.hurtTime = 0;
      this.deathTime = 0;
      this.walkPhase = Math.random() * 10;
      this.fleeTimer = 0;
      this.burning = false;
      this.burnTimer = 0;
      this.targetPlayer = false;
      this.fuse = 0;
      this.hissPlayed = false;
      this.provokedTimer = 0;
      this.spawnX = x;
      this.spawnZ = z;
      /* Cajas de render reutilizadas; evita arrays y objetos por frame. */
      this._renderBoxes = [];
    }

    get isHostile() {
      if (this.stats.neutral) return this.provokedTimer > 0;
      return !this.stats.passive;
    }

    /* ---------------------------------------------------------------------
     * Inteligencia y física
     * -------------------------------------------------------------------*/
    update(dt, world, player, manager) {
      this.age += dt;
      this.hurtTime = Math.max(0, this.hurtTime - dt);
      this.attackCooldown = Math.max(0, this.attackCooldown - dt);
      this.jumpCooldown = Math.max(0, this.jumpCooldown - dt);
      this.provokedTimer = Math.max(0, this.provokedTimer - dt);
      this.wanderTimer -= dt;
      this.fleeTimer = Math.max(0, this.fleeTimer - dt);
      if (this.dead) return;

      /* Las gallinas ponen huevos cada 5–10 minutos. */
      if (this.type === 'chicken') {
        if (this.eggTimer === undefined) this.eggTimer = 300 + Math.random() * 300;
        this.eggTimer -= dt;
        if (this.eggTimer <= 0) {
          this.eggTimer = 300 + Math.random() * 300;
          if (manager && Math.hypot(player.pos[0] - this.pos[0], player.pos[2] - this.pos[2]) < 48) {
            manager.spawnItem('egg', 1, this.pos[0], this.pos[1] + 0.3, this.pos[2],
              (Math.random() - 0.5) * 1.2, 1.2, (Math.random() - 0.5) * 1.2);
          }
        }
      }

      const liquid = this.liquidType(world);
      this.inWater = liquid === 'water';
      if (liquid === 'lava') {
        this.damage(4 * dt, manager, null, true);
      }

      /* Zombis y esqueletos ardiendo bajo el sol. */
      if (this.stats.burns) {
        const headY = Math.floor(this.pos[1] + this.height * 0.9);
        const sky = world.getSkyLight(Math.floor(this.pos[0]), headY, Math.floor(this.pos[2]));
        const day = world.getDaylight();
        if (day > 0.55 && sky >= 14 && !this.inWater) {
          this.burning = true;
          this.burnTimer += dt;
          if (this.burnTimer > 0.8) {
            this.burnTimer = 0;
            this.damage(1, manager, null, true);
            if (manager.game && manager.game.particles) {
              manager.game.particles.smoke(this.pos[0], this.pos[1] + 1, this.pos[2], [255, 130, 40]);
            }
          }
        } else {
          this.burning = false;
        }
      }

      const dx = player.pos[0] - this.pos[0];
      const dz = player.pos[2] - this.pos[2];
      const dist = Math.hypot(dx, dz);
      const playerAlive = player.health > 0;
      this.targetPlayer = false;

      /* Creeper: se detiene, se hincha y explota. */
      let creeperFusing = false;
      if (this.type === 'creeper' && playerAlive && dist < 3.1) {
        creeperFusing = true;
        this.fuse += dt;
        if (!this.hissPlayed) {
          this.hissPlayed = true;
          if (manager.game && manager.game.sound) manager.game.sound.playCreeperHiss();
        }
        if (this.fuse >= 1.5) {
          manager.explodeCreeper(this);
          return;
        }
      } else if (this.fuse > 0) {
        this.fuse = Math.max(0, this.fuse - dt * 2);
        if (this.fuse <= 0) this.hissPlayed = false;
      }

      let desiredDirX = 0;
      let desiredDirZ = 0;
      let moving = false;

      if (this.isHostile && playerAlive && dist < 20) {
        if (dist < 16 || this.hurtTime > 0) {
          this.targetPlayer = true;
          if (creeperFusing) {
            moving = false;
          } else if (dist > 1.25) {
            desiredDirX = dx / Math.max(dist, 0.001);
            desiredDirZ = dz / Math.max(dist, 0.001);
            moving = true;
          } else if (this.attackCooldown <= 0 && (this.stats.damage || 0) > 0) {
            this.attackCooldown = 1.0;
            if (player.damage) player.damage(this.stats.damage || 3, this.pos, manager.game);
            if (manager.game) manager.game.sound.playHurt();
          }
        }
      } else if (this.fleeTimer > 0) {
        desiredDirX = -dx / Math.max(dist, 0.001);
        desiredDirZ = -dz / Math.max(dist, 0.001);
        moving = true;
      } else {
        if (this.wanderTimer <= 0) {
          this.wanderTimer = 2.5 + Math.random() * 5;
          if (Math.random() < 0.35) {
            this.moving = false;
          } else {
            this.targetYaw = Math.random() * Math.PI * 2;
            this.moving = true;
          }
        }
        if (this.moving) {
          desiredDirX = -Math.sin(this.targetYaw);
          desiredDirZ = -Math.cos(this.targetYaw);
          moving = true;
        }
      }

      if (this.targetPlayer) {
        this.targetYaw = Math.atan2(-dx, -dz);
      } else if (moving) {
        this.targetYaw = Math.atan2(-desiredDirX, -desiredDirZ);
      }
      this.yaw = U.lerpAngle(this.yaw, this.targetYaw, 1 - Math.exp(-8 * dt));

      let speed = this.speed;
      if (this.inWater) speed *= 0.7;
      if (this.fleeTimer > 0) speed *= 1.25;
      if (this.isHostile && this.targetPlayer) speed *= 1.08;

      if (moving) {
        this.vel[0] = desiredDirX * speed;
        this.vel[2] = desiredDirZ * speed;
      } else {
        this.vel[0] *= Math.pow(0.001, dt);
        this.vel[2] *= Math.pow(0.001, dt);
      }

      if (this.inWater) {
        this.vel[1] += 15 * dt;
        this.vel[1] = Math.min(this.vel[1], 2.2);
      } else {
        const gravityScale = this.stats.slowFall ? 0.33 : 1;
        this.vel[1] -= VC.GRAVITY * gravityScale * dt;
        this.vel[1] = Math.max(this.vel[1], this.stats.slowFall ? -3.2 : -45);
      }

      const beforeY = this.pos[1];
      const result = VC.moveWithCollisions(world, this, dt);
      this.walkPhase += Math.abs(this.vel[0]) * dt * 4.8 + Math.abs(this.vel[2]) * dt * 4.8;

      if (result.onGround && this.jumpCooldown <= 0 && moving) {
        if ((result.hitX || result.hitZ) && Math.random() < 0.18) {
          this.vel[1] = this.type === 'rabbit' ? 8.8 : (this.type === 'chicken' ? 6.5 : 7.4);
          this.jumpCooldown = 0.8;
        } else if (this.targetPlayer && dist < 5 && Math.random() < 0.04) {
          this.vel[1] = 7.0;
          this.jumpCooldown = 1.2;
        }
      }

      /* Evita quedarse atascado en agua profunda */
      if (this.inWater && Math.random() < 0.02) {
        this.vel[1] = 3.0;
      }

      /* Daño por caída */
      if (result.onGround && this.vel[1] === 0 && beforeY - this.pos[1] > 5 && this.age > 2) {
        this.damage(Math.floor(beforeY - this.pos[1] - 3), manager, null, true);
      }

      if (this.pos[1] < -10) {
        this.dead = true;
      }

      /* Despawn por distancia */
      if (player.pos) {
        const pd = Math.hypot(player.pos[0] - this.pos[0], player.pos[2] - this.pos[2]);
        if (pd > 90) this.dead = true;
      }
    }

    damage(amount, manager, sourcePos = null, silent = false) {
      if (this.dead) return;
      this.health -= amount;
      this.hurtTime = 0.25;
      this.fleeTimer = 2.5;
      if (this.stats.neutral) this.provokedTimer = 10;
      if (sourcePos) {
        const dx = this.pos[0] - sourcePos[0];
        const dz = this.pos[2] - sourcePos[2];
        const len = Math.hypot(dx, dz) || 1;
        this.vel[0] += (dx / len) * 3.2;
        this.vel[2] += (dz / len) * 3.2;
        this.vel[1] = Math.max(this.vel[1], 3.2);
      }
      if (!silent && manager && manager.game && manager.game.sound) {
        manager.game.sound.playMobHurt(this.type);
      }
      if (manager && manager.game && manager.game.particles) {
        manager.game.particles.sparkle(
          this.pos[0], this.pos[1] + this.height * 0.6, this.pos[2],
          this.hurtTime > 0 ? [240, 90, 80] : [200, 80, 80]
        );
      }
      if (this.health <= 0) {
        this.die(manager);
      }
    }

    die(manager) {
      if (this.dead) return;
      this.dead = true;
      this.deathTime = 0;
      if (manager) {
        manager.onMobKilled(this);
      }
    }

    /* ---------------------------------------------------------------------
     * Modelos
     * -------------------------------------------------------------------*/
    getRenderBoxes() {
      const model = MOB_MODELS[this.type] || MOB_MODELS.pig;
      if (!model.prepared) {
        const prepared = [];
        const classify = (name) => {
          const low = name.toLowerCase();
          if (low.startsWith('leg') || low.startsWith('arm')) {
            return { kind: 1, index: Number(low.replace(/[^0-9]/g, '')) || 0 };
          }
          if (low.includes('wing')) return { kind: 2, index: 0 };
          if (low.startsWith('body') || low === 'upperbody' ||
              low.startsWith('head') || low === 'wool') {
            return { kind: 3, index: 0 };
          }
          return { kind: 0, index: 0 };
        };
        const push = (entries, animated) => {
          for (const [name, cx, cy, cz, sx, sy, sz, colorKey] of entries) {
            const c = classify(name);
            const base = model.palette[colorKey] || model.palette.body || [0.8, 0.8, 0.8];
            prepared.push({
              cx, cy, cz, sx, sy, sz, base, animated,
              kind: c.kind, index: c.index
            });
          }
        };
        push(model.boxes, true);
        push(model.details, false);
        model.prepared = prepared;
      }
      const prepared = model.prepared;
      const boxes = this._renderBoxes;
      const hurt = this.hurtTime > 0;
      const fuseFlash = this.type === 'creeper' && this.fuse > 0 &&
        Math.floor(this.fuse * 12) % 2 === 0;
      const tintMode = hurt ? 1 : (fuseFlash ? 2 : 0);
      const legSwing = Math.sin(this.walkPhase);
      const legAmount = this.type === 'spider' ? 0.045 : 0.075;
      const bob = Math.abs(Math.sin(this.walkPhase)) *
        (this.type === 'rabbit' ? 0.035 : 0.012);

      for (let i = 0; i < prepared.length; i++) {
        const p = prepared[i];
        let x = p.cx;
        let y = p.cy;
        let z = p.cz;
        if (p.animated) {
          if (p.kind === 1) {
            const phase = legSwing + (p.index % 2 ? Math.PI : 0);
            z += Math.sin(phase) * legAmount;
            y += Math.max(0, Math.sin(phase)) * 0.012;
          } else if (p.kind === 2) {
            z += Math.sin(this.walkPhase * 2) * 0.035;
          } else if (p.kind === 3) {
            y += bob;
          }
        }
        let box = boxes[i];
        if (!box) {
          box = { cx: 0, cy: 0, cz: 0, sx: 0, sy: 0, sz: 0, color: [0, 0, 0] };
          boxes[i] = box;
        }
        box.cx = x;
        box.cy = y;
        box.cz = z;
        box.sx = p.sx;
        box.sy = p.sy;
        box.sz = p.sz;
        const base = p.base;
        if (tintMode === 0) {
          box.color = base;
        } else {
          const c = box.color;
          if (tintMode === 1) {
            c[0] = Math.min(1, base[0] * 1.6 + 0.15);
            c[1] = base[1] * 0.45;
            c[2] = base[2] * 0.45;
          } else {
            c[0] = Math.min(1, base[0] * 1.25 + 0.45);
            c[1] = Math.min(1, base[1] * 1.25 + 0.45);
            c[2] = Math.min(1, base[2] * 1.25 + 0.45);
          }
        }
      }
      boxes.length = prepared.length;
      return boxes;
    }
  }

  /* -------------------------------------------------------------------------
   * Gestor de entidades
   * -----------------------------------------------------------------------*/
  class EntityManager {
    constructor(world, player, game) {
      this.world = world;
      this.player = player;
      this.game = game;
      this.mobs = [];
      this.items = [];
      this.rng = new VC.Random(0xc0ffee);
      this.passiveTimer = 0;
      this.hostileTimer = 4;
      this.spawnCooldown = 0;
      this.ambientTimer = 5;
      this.maxPassive = VC.MAX_PASSIVE_MOBS;
      this.maxHostile = VC.MAX_HOSTILE_MOBS;
      this.maxItems = VC.MAX_ITEM_ENTITIES;
    }

    spawnMob(type, x, y, z) {
      const stats = MOB_STATS[type];
      if (!stats) return null;
      const mob = new Mob(type, x, y, z);
      this.mobs.push(mob);
      return mob;
    }

    spawnItem(id, count, x, y, z, vx = 0, vy = 2.2, vz = 0) {
      if (count <= 0) return;
      if (this.items.length >= this.maxItems) {
        /* Fusiona con un objeto cercano del mismo tipo si es posible. */
        const near = this.items.find((it) => it.stack.id === id &&
          Math.hypot(it.pos[0] - x, it.pos[1] - y, it.pos[2] - z) < 2.5);
        if (near) {
          near.stack.count += count;
          return;
        }
        this.items.shift();
      }
      const stack = VC.makeStack(id, count);
      if (!stack) return;
      const item = new ItemEntity(stack, x, y, z, vx, vy, vz);
      this.items.push(item);
    }

    dropMobLoot(mob) {
      const stats = mob.stats;
      if (!stats.drops) return;
      for (const drop of stats.drops) {
        let count = drop.min + Math.floor(this.rng.next() * (drop.max - drop.min + 1));
        if (drop.chance && this.rng.next() > drop.chance) count = 0;
        if (count > 0) {
          this.spawnItem(
            drop.id, count,
            mob.pos[0], mob.pos[1] + 0.5, mob.pos[2],
            (this.rng.next() - 0.5) * 2.2,
            2.2 + this.rng.next(),
            (this.rng.next() - 0.5) * 2.2
          );
        }
      }
    }

    onMobKilled(mob) {
      this.dropMobLoot(mob);
      if (this.game) {
        if (this.game.particles) {
          this.game.particles.sparkle(mob.pos[0], mob.pos[1] + mob.height * 0.5, mob.pos[2], [255, 220, 150]);
        }
        if (this.game.sound) this.game.sound.playMobDeath(mob.type);
        if (this.game.stats) {
          this.game.stats.mobsKilled = (this.game.stats.mobsKilled || 0) + 1;
        }
        if (this.game.onMobKilled) this.game.onMobKilled(mob);
      }
    }

    /**
     * Devuelve la criatura bajo el rayo de apuntado.
     */
    pickMob(origin, direction, maxDist) {
      let best = null;
      let bestT = maxDist;
      const dir = U.vec3.normalize(direction);
      for (const mob of this.mobs) {
        if (mob.dead) continue;
        const box = {
          minX: mob.pos[0] - mob.width / 2,
          maxX: mob.pos[0] + mob.width / 2,
          minY: mob.pos[1],
          maxY: mob.pos[1] + mob.height,
          minZ: mob.pos[2] - mob.width / 2,
          maxZ: mob.pos[2] + mob.width / 2
        };
        const t = U.rayAABB(origin, dir, box, bestT);
        if (t !== null && t < bestT) {
          bestT = t;
          best = mob;
        }
      }
      return best ? { mob: best, distance: bestT } : null;
    }

    hitMob(mob, damage, fromPos) {
      if (!mob || mob.dead) return;
      mob.damage(damage, this, fromPos);
      if (this.game && this.game.player) {
        this.game.player.damageToolOnAttack();
      }
    }

    explodeCreeper(mob) {
      if (mob.dead) return;
      mob.dead = true;
      const x = mob.pos[0];
      const y = mob.pos[1] + 0.4;
      const z = mob.pos[2];
      const radius = 3.2;
      if (this.game.sound) this.game.sound.playExplosion();
      if (this.game.particles) {
        for (let i = 0; i < 28; i++) {
          this.game.particles.spawn({
            x: x + (Math.random() - 0.5) * 1.4,
            y: y + Math.random() * 1.2,
            z: z + (Math.random() - 0.5) * 1.4,
            vx: (Math.random() - 0.5) * 7,
            vy: 1 + Math.random() * 6,
            vz: (Math.random() - 0.5) * 7,
            life: 0.6 + Math.random() * 0.5,
            size: 0.05 + Math.random() * 0.08,
            color: Math.random() < 0.5 ? [255, 190, 90] : [90, 90, 90],
            gravity: 12
          });
        }
      }
      const pdx = this.player.pos[0] - x;
      const pdy = this.player.pos[1] - y;
      const pdz = this.player.pos[2] - z;
      const pd = Math.hypot(pdx, pdy, pdz);
      if (pd < 6 && this.player.damage) {
        const damage = Math.max(1, Math.round(14 * (1 - pd / 6)));
        this.player.damage(damage, [x, y, z], this.game);
      }
      const minX = Math.floor(x - radius);
      const maxX = Math.floor(x + radius);
      const minY = Math.max(1, Math.floor(y - radius));
      const maxY = Math.min(VC.CHUNK_Y - 1, Math.floor(y + radius));
      const minZ = Math.floor(z - radius);
      const maxZ = Math.floor(z + radius);
      for (let by = minY; by <= maxY; by++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          for (let bx = minX; bx <= maxX; bx++) {
            const dx = bx + 0.5 - x;
            const dy = by + 0.5 - y;
            const dz = bz + 0.5 - z;
            if (dx * dx + dy * dy + dz * dz > radius * radius) continue;
            const id = this.world.getBlock(bx, by, bz);
            if (id === 0) continue;
            const def = VC.BLOCKS[id];
            if (!def || def.hardness < 0 || def.name === 'obsidian') continue;
            if (Math.random() < 0.13) continue;
            if (this.game.particles && Math.random() < 0.2) {
              this.game.particles.blockBreak(bx, by, bz, def);
            }
            this.world.setBlock(bx, by, bz, 0, 0);
          }
        }
      }
    }

    /* ---------------------------------------------------------------------
     * Spawns naturales
     * -------------------------------------------------------------------*/
    findSurfaceSpot(minDist, maxDist, requireGrass, maxLight) {
      const player = this.player;
      const rng = this.rng;
      for (let attempt = 0; attempt < 16; attempt++) {
        const angle = rng.next() * Math.PI * 2;
        const dist = minDist + rng.next() * (maxDist - minDist);
        const x = Math.floor(player.pos[0] + Math.cos(angle) * dist);
        const z = Math.floor(player.pos[2] + Math.sin(angle) * dist);
        if (!this.world.isLoaded(x, z)) continue;
        const top = this.world.getTopSolid(x, z);
        if (top <= VC.SEA_LEVEL) continue;
        const ground = this.world.getBlock(x, top, z);
        const groundDef = VC.BLOCKS[ground];
        if (!groundDef || !groundDef.collision) continue;
        if (requireGrass && ground !== VC.getBlockId('grass_block') && ground !== VC.getBlockId('snow_block')) continue;
        if (this.world.getBlock(x, top + 1, z) !== 0 || this.world.getBlock(x, top + 2, z) !== 0) continue;
        const blockLight = this.world.getBlockLight(x, top + 1, z);
        if (maxLight !== undefined && blockLight > maxLight) continue;
        /* Evita caer al agua */
        if (this.world.getBlock(x, top, z) === VC.getBlockId('water')) continue;
        return [x + 0.5, top + 1.01, z + 0.5];
      }
      return null;
    }

    findNetherSpot(minDist, maxDist) {
      const player = this.player;
      const rng = this.rng;
      for (let attempt = 0; attempt < 24; attempt++) {
        const angle = rng.next() * Math.PI * 2;
        const dist = minDist + rng.next() * (maxDist - minDist);
        const x = Math.floor(player.pos[0] + Math.cos(angle) * dist);
        const z = Math.floor(player.pos[2] + Math.sin(angle) * dist);
        if (!this.world.isLoaded(x, z)) continue;
        const baseY = U.clamp(Math.floor(player.pos[1] + (rng.next() - 0.5) * 14), 28, 54);
        for (let dy = -8; dy <= 8; dy++) {
          const y = baseY + dy;
          if (y < 30 || y > 60) continue;
          if (this.world.getBlock(x, y, z) !== 0) continue;
          const below = this.world.getBlock(x, y - 1, z);
          const def = VC.BLOCKS[below];
          if (!def || !def.collision || def.fluid) continue;
          if (this.world.getBlock(x, y + 1, z) !== 0) continue;
          return [x + 0.5, y + 0.02, z + 0.5];
        }
      }
      return null;
    }

    spawnInitialNetherMobs(count = 4) {
      if (this.world.dimension !== 'nether') return;
      let spawned = 0;
      for (let i = 0; i < 30 && spawned < count; i++) {
        const spot = this.findNetherSpot(7, 22);
        if (!spot) continue;
        this.spawnMob('pigman', spot[0], spot[1], spot[2]);
        spawned++;
      }
    }

    pickPassiveType(biome) {
      const roll = this.rng.next();
      if ((biome === 'taiga' || biome === 'forest' || biome === 'birch_forest') && roll < 0.09) {
        return 'wolf';
      }
      if (roll < 0.18) return 'chicken';
      if (roll < 0.28) return 'rabbit';
      if (roll < 0.50) return 'sheep';
      if (roll < 0.76) return 'cow';
      return 'pig';
    }

    spawnInitialMobs(count = 5) {
      let spawned = 0;
      for (let i = 0; i < 40 && spawned < count; i++) {
        const spot = this.findSurfaceSpot(7, 26, true, 15);
        if (!spot) continue;
        const biome = this.world.biomeAt(Math.floor(spot[0]), Math.floor(spot[2]));
        const type = this.pickPassiveType(biome);
        this.spawnMob(type, spot[0], spot[1], spot[2]);
        spawned++;
      }
    }

    update(dt) {
      const player = this.player;
      /* Criaturas */
      for (let i = this.mobs.length - 1; i >= 0; i--) {
        const mob = this.mobs[i];
        mob.update(dt, this.world, player, this);
        if (mob.dead) {
          this.mobs.splice(i, 1);
        }
      }

      /* Objetos */
      for (let i = this.items.length - 1; i >= 0; i--) {
        const item = this.items[i];
        const before = item.stack ? item.stack.count : 0;
        item.update(dt, this.world, player);
        if (item.dead) {
          this.items.splice(i, 1);
        } else if (item.stack && item.stack.count < before) {
          if (this.game && this.game.ui) {
            const def = VC.getItemDef(item.stack.id);
            this.game.ui.showPickup(def, before - item.stack.count);
          }
          if (this.game && this.game.sound) this.game.sound.playPickup();
        }
      }

      /* Sonidos ambientales de criaturas cercanas. */
      this.ambientTimer -= dt;
      if (this.ambientTimer <= 0) {
        this.ambientTimer = 6 + Math.random() * 7;
        if (this.game && this.game.sound) {
          const nearby = this.mobs.filter((m) => !m.dead &&
            Math.hypot(m.pos[0] - player.pos[0], m.pos[2] - player.pos[2]) < 14);
          if (nearby.length > 0) {
            const mob = nearby[Math.floor(this.rng.next() * nearby.length)];
            const pan = U.clamp((mob.pos[0] - player.pos[0]) / 10, -0.8, 0.8);
            this.game.sound.playMobAmbient(mob.type, pan);
          }
        }
      }

      /* Spawns */
      this.hostileTimer -= dt;
      if (this.world.dimension === 'nether') {
        if (this.hostileTimer <= 0) {
          this.hostileTimer = 5;
          const hostiles = this.mobs.filter((m) => m.isHostile).length;
          if (hostiles < this.maxHostile && this.rng.next() < 0.85) {
            const spot = this.findNetherSpot(8, 24);
            if (spot) this.spawnMob('pigman', spot[0], spot[1], spot[2]);
          }
        }
        return;
      }
      this.passiveTimer -= dt;
      if (this.passiveTimer <= 0) {
        this.passiveTimer = 3.5;
        const passives = this.mobs.filter((m) => !m.isHostile).length;
        if (passives < this.maxPassive) {
          const spot = this.findSurfaceSpot(12, 40, true, 15);
          if (spot && Math.random() < 0.7) {
            const biome = this.world.biomeAt(Math.floor(spot[0]), Math.floor(spot[2]));
            const type = this.pickPassiveType(biome);
            this.spawnMob(type, spot[0], spot[1], spot[2]);
          }
        }
      }
      if (this.hostileTimer <= 0) {
        this.hostileTimer = 5;
        const hostiles = this.mobs.filter((m) => m.isHostile).length;
        const night = this.world.getDaylight() < 0.38;
        if (night && hostiles < this.maxHostile) {
          const spot = this.findSurfaceSpot(14, 34, false, 8);
          if (spot) {
            const roll = this.rng.next();
            const type = roll < 0.12 ? 'creeper' : roll < 0.34 ? 'skeleton' : roll < 0.56 ? 'spider' : 'zombie';
            this.spawnMob(type, spot[0], spot[1], spot[2]);
          }
        }
      }
    }

    clear() {
      this.mobs.length = 0;
      this.items.length = 0;
    }
  }

  VC.Entity = Entity;
  VC.ItemEntity = ItemEntity;
  VC.Mob = Mob;
  VC.EntityManager = EntityManager;
  VC.MOB_STATS = MOB_STATS;
  VC.MOB_MODELS = MOB_MODELS;
})();
