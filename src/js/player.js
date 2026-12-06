/* ============================================================================
 * Cubemundo — player.js
 * Cámara, física, minado, colocación, combate, comida, salud y guardado.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;
  const U = VC.utils;

  class Player {
    constructor(world, game, options = {}) {
      this.world = world;
      this.game = game;
      this.pos = options.spawn ? options.spawn.slice() : [0.5, 50, 0.5];
      this.spawn = this.pos.slice();
      this.vel = [0, 0, 0];
      this.yaw = 0;
      this.pitch = 0;
      this.width = VC.PLAYER_WIDTH;
      this.height = VC.PLAYER_HEIGHT;
      this.eyeHeight = VC.PLAYER_EYE;
      this.onGround = false;
      this.wasOnGround = false;
      this.inWater = false;
      this.inLava = false;
      this.headInWater = false;
      this.flying = false;
      this.sprinting = false;
      this.sneaking = false;
      this.gameMode = options.gameMode || 'survival';
      this.health = 20;
      this.maxHealth = 20;
      this.air = 300;
      this.maxAir = 300;
      this.dead = false;
      this.hurtCooldown = 0;
      this.regenTimer = 0;
      this.drownTimer = 0;
      this.lavaTimer = 0;
      this.fallStartY = this.pos[1];
      this.fallDistance = 0;
      this.stepDistance = 0;
      this.bobPhase = 0;
      this.walkAmount = 0;
      this.currentFov = this.game.settings.fov;
      this.inventory = new VC.Inventory();
      this.offhand = null;
      this.perspective = 0;
      this.selectedSlot = 0;
      this.target = null;
      this.targetMob = null;
      this.mining = null;
      this.attackCooldown = 0;
      this.useCooldown = 0;
      this.breakCooldown = 0;
      this.swingTime = 0;
      this.eating = null;
      this.lastJumpTap = 0;
      this.stats = {
        blocksMined: 0,
        blocksPlaced: 0,
        distance: 0,
        jumps: 0,
        foodEaten: 0,
        damageTaken: 0
      };
      this.lastFootstepBlock = null;
      this.underwaterSoundTimer = 0;
      this.creativeFlightBlocked = false;
    }

    /* ---------------------------------------------------------------------
     * Estado / cámara
     * -------------------------------------------------------------------*/
    getHeldStack() {
      return this.inventory.getSelected();
    }

    getOffhandStack() {
      return this.offhand || null;
    }

    getHeldDef() {
      const stack = this.getHeldStack();
      return stack ? VC.getItemDef(stack.id) : null;
    }

    swapOffhand() {
      const main = this.getHeldStack();
      const off = this.offhand;
      this.offhand = main || null;
      this.inventory.setSlot(this.selectedSlot, off || null);
      this.inventory.touch();
      if (this.game.sound) this.game.sound.playUIClick();
      if (this.game.ui) {
        this.game.ui.updateHotbar();
        this.game.ui.updateOffhand();
        this.game.ui.updateHeldItem(true);
      }
    }

    getForward() {
      return U.forwardVector(this.yaw, this.pitch);
    }

    getEyePosition() {
      let eye = this.pos[1] + this.eyeHeight;
      if (this.sneaking) eye -= 0.12;
      if (this.walkAmount > 0.05 && this.onGround) {
        eye += Math.sin(this.bobPhase * 2) * 0.035 * this.walkAmount;
      }
      return [this.pos[0], eye, this.pos[2]];
    }

    cyclePerspective() {
      this.perspective = (this.perspective + 1) % 3;
      const names = ['Primera persona', 'Tercera persona (detrás)', 'Tercera persona (delante)'];
      if (this.game.ui) this.game.ui.toast(names[this.perspective], 'info');
      return names[this.perspective];
    }

    setPerspective(index) {
      this.perspective = U.clamp(Number(index) || 0, 0, 2);
      if (this.game.ui) {
        const names = ['Primera persona', 'Tercera persona (detrás)', 'Tercera persona (delante)'];
        this.game.ui.toast(names[this.perspective], 'info');
      }
    }

    getCamera() {
      const eye = this.getEyePosition();
      let cameraEye = eye;
      let cameraYaw = this.yaw;
      let cameraPitch = this.pitch;
      if (this.perspective !== 0) {
        const forward = U.forwardVector(this.yaw, this.pitch);
        let distance = 3.5;
        /* Evita que la cámara atraviese paredes. */
        const dir = this.perspective === 1
          ? [-forward[0], -forward[1], -forward[2]]
          : forward;
        const hit = this.world.raycast(eye, dir, distance + 0.35);
        if (hit) distance = Math.max(0.45, hit.distance - 0.35);
        if (this.perspective === 1) {
          cameraEye = [
            eye[0] - forward[0] * distance,
            eye[1] - forward[1] * distance,
            eye[2] - forward[2] * distance
          ];
        } else {
          cameraEye = [
            eye[0] + forward[0] * distance,
            eye[1] + forward[1] * distance,
            eye[2] + forward[2] * distance
          ];
          cameraYaw = this.yaw + Math.PI;
          cameraPitch = -this.pitch;
        }
      }
      const eyeBlock = this.world.getBlock(
        Math.floor(cameraEye[0]), Math.floor(cameraEye[1]), Math.floor(cameraEye[2])
      );
      const eyeDef = VC.BLOCKS[eyeBlock];
      const headWater = !!(eyeDef && eyeDef.fluid && eyeDef.name === 'water');
      const headLava = !!(eyeDef && eyeDef.fluid && eyeDef.name === 'lava');
      return {
        eye: cameraEye,
        yaw: cameraYaw,
        pitch: cameraPitch,
        fov: this.currentFov,
        inWater: headWater,
        inLava: headLava,
        perspective: this.perspective
      };
    }

    setSpawn(spawn) {
      this.spawn = spawn.slice();
    }

    setGameMode(mode) {
      this.gameMode = mode;
      if (mode !== 'creative') this.flying = false;
      if (mode === 'creative' && this.health < this.maxHealth) this.health = this.maxHealth;
    }

    isCreative() {
      return this.gameMode === 'creative';
    }

    /* ---------------------------------------------------------------------
     * Entrada
     * -------------------------------------------------------------------*/
    look(dx, dy, sensitivity, invertY) {
      const s = 0.0022 * (sensitivity === undefined ? 1 : sensitivity);
      this.yaw += dx * s;
      this.pitch -= dy * s * (invertY ? -1 : 1);
      this.pitch = U.clampPitch(this.pitch);
      this.yaw = U.mod(this.yaw, Math.PI * 2);
    }

    onJumpPressed() {
      const now = performance.now();
      if (this.isCreative() && now - this.lastJumpTap < 280) {
        this.flying = !this.flying;
        this.vel[1] = 0;
        if (this.flying) {
          if (this.game.ui) this.game.ui.toast(this.flying ? 'Vuelo activado' : 'Vuelo desactivado', 'mode');
        }
        this.lastJumpTap = 0;
        return;
      }
      this.lastJumpTap = now;
    }

    setSelectedSlot(index) {
      this.selectedSlot = U.clamp(index, 0, VC.HOTBAR_SIZE - 1);
      this.inventory.setSelected(this.selectedSlot);
      if (this.game.ui) this.game.ui.onSelectionChanged();
    }

    cycleSelected(delta) {
      this.setSelectedSlot(U.mod(this.selectedSlot + delta, VC.HOTBAR_SIZE));
    }

    /* ---------------------------------------------------------------------
     * Actualización principal
     * -------------------------------------------------------------------*/
    update(dt, input) {
      if (this.dead) return;
      this.hurtCooldown = Math.max(0, this.hurtCooldown - dt);
      this.attackCooldown = Math.max(0, this.attackCooldown - dt);
      this.useCooldown = Math.max(0, this.useCooldown - dt);
      this.breakCooldown = Math.max(0, this.breakCooldown - dt);
      this.swingTime = Math.max(0, this.swingTime - dt * 4);
      this.regenTimer += dt;
      this.underwaterSoundTimer -= dt;

      const held = this.getHeldStack();
      if (this.eating && (!held || held.id !== this.eating.id || !input.mouseRight)) {
        this.cancelEating();
      }

      this.updateEnvironment(dt);
      this.updateMovement(dt, input);
      this.updateCameraAndTarget(dt);
      this.updateActions(dt, input);
      this.updateSurvival(dt);
      this.updateFootsteps(dt);
    }

    updateEnvironment(dt) {
      const feet = this.world.getBlock(
        Math.floor(this.pos[0]), Math.floor(this.pos[1] + 0.1), Math.floor(this.pos[2])
      );
      const feetDef = VC.BLOCKS[feet];
      this.inWater = !!(feetDef && feetDef.name === 'water');
      this.inLava = !!(feetDef && feetDef.name === 'lava');
      const eye = this.getEyePosition();
      const head = this.world.getBlock(Math.floor(eye[0]), Math.floor(eye[1]), Math.floor(eye[2]));
      const headDef = VC.BLOCKS[head];
      this.headInWater = !!(headDef && headDef.name === 'water');
      this.headInLava = !!(headDef && headDef.name === 'lava');
      if (this.inWater || this.headInWater) {
        this.fallDistance = 0;
      }
    }

    updateMovement(dt, input) {
      /* Red de seguridad para cargas antiguas, teletransportes o bloques
       * colocados por una entidad externa: si la hitbox está dentro de un
       * bloque, se expulsa antes de calcular el movimiento. Si además se pulsa
       * salto, se concede un impulso inmediato para salir. */
      if (VC.isEntityEmbedded(this.world, this)) {
        VC.ensureEntityFree(this.world, this, true);
        this.onGround = VC.isEntityOnGround(this.world, this);
        this.fallDistance = 0;
        this.fallStartY = this.pos[1];
        if (input.jump && !this.flying) {
          this.vel[1] = VC.JUMP_VELOCITY;
          this.onGround = false;
        }
      }

      const forward = U.forwardVector(this.yaw, 0);
      const right = [Math.cos(this.yaw), 0, Math.sin(this.yaw)];
      let f = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
      let r = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const wantsMove = f !== 0 || r !== 0;
      if (f !== 0 && r !== 0) {
        f *= 0.7071;
        r *= 0.7071;
      }

      this.sneaking = input.sneak && !this.flying;
      this.sprinting = input.sprint && input.forward && !this.sneaking && !this.eating;
      if (this.eating) this.sprinting = false;

      let speed;
      if (this.flying) {
        speed = this.sprinting ? VC.FLY_SPEED * 1.7 : VC.FLY_SPEED;
      } else if (this.inWater) {
        speed = this.sneaking ? 1.0 : 2.6;
      } else if (this.inLava) {
        speed = 1.1;
      } else {
        speed = this.sneaking ? VC.SNEAK_SPEED : (this.sprinting ? VC.SPRINT_SPEED : VC.WALK_SPEED);
        if (this.eating) speed *= 0.35;
      }

      const desiredX = (forward[0] * f + right[0] * r) * speed;
      const desiredZ = (forward[2] * f + right[2] * r) * speed;
      const accel = this.onGround ? 16 : (this.inWater ? 6 : 4.5);
      this.vel[0] = U.damp(this.vel[0], desiredX, accel, dt);
      this.vel[2] = U.damp(this.vel[2], desiredZ, accel, dt);

      if (this.flying) {
        let vy = 0;
        if (input.jump) vy += 1;
        if (input.sneak) vy -= 1;
        this.vel[1] = U.damp(this.vel[1], vy * VC.FLY_SPEED, 12, dt);
      } else if (this.inWater || this.inLava) {
        this.vel[1] -= (this.inLava ? 8 : 5) * dt;
        if (input.jump) this.vel[1] += (this.inLava ? 12 : 20) * dt;
        this.vel[1] = U.clamp(this.vel[1], -3.5, this.inLava ? 3 : 4.2);
      } else {
        this.vel[1] -= VC.GRAVITY * dt;
        if (this.vel[1] < -VC.TERMINAL_VELOCITY) this.vel[1] = -VC.TERMINAL_VELOCITY;
        if (input.jump && this.onGround) {
          this.vel[1] = VC.JUMP_VELOCITY;
          this.onGround = false;
          this.stats.jumps++;
          this.fallStartY = this.pos[1];
          this.fallDistance = 0;
        }
        if (this.game.settings.autoJump && wantsMove && this.onGround) {
          const aheadX = this.pos[0] + (forward[0] * f + right[0] * r) * 0.65;
          const aheadZ = this.pos[2] + (forward[2] * f + right[2] * r) * 0.65;
          const foot = this.world.getBlock(Math.floor(aheadX), Math.floor(this.pos[1] + 0.1), Math.floor(aheadZ));
          const above = this.world.getBlock(Math.floor(aheadX), Math.floor(this.pos[1] + 1.1), Math.floor(aheadZ));
          if (VC.isSolidBlock(foot) && !VC.isSolidBlock(above)) {
            this.vel[1] = VC.JUMP_VELOCITY;
            this.onGround = false;
          }
        }
      }

      this.wasOnGround = this.onGround;
      const beforeX = this.pos[0];
      const beforeZ = this.pos[2];
      const wasFalling = this.vel[1] < 0;
      const takeoffY = this.fallStartY;
      const result = VC.moveWithCollisions(this.world, this, dt);
      this.onGround = result.onGround;

      const moved = Math.hypot(this.pos[0] - beforeX, this.pos[2] - beforeZ);
      this.stats.distance += moved;
      this.stepDistance += moved;

      if (!this.onGround && wasFalling) {
        this.fallDistance = Math.max(this.fallDistance, takeoffY - this.pos[1]);
      }
      if (this.onGround && !this.wasOnGround) {
        if (this.fallDistance > 3.2 && !this.inWater && !this.flying) {
          const damage = Math.floor((this.fallDistance - 3) * 1.4);
          if (damage > 0) {
            this.damage(damage, null, this.game, true);
            this.game.sound.playFall();
            this.game.ui.flashHurt();
          }
        }
        this.fallDistance = 0;
        this.fallStartY = this.pos[1];
      }
      if (this.onGround) {
        this.fallStartY = this.pos[1];
        this.fallDistance = 0;
      }

      /* Movimiento de cámara / manos */
      const horizontalSpeed = Math.hypot(this.vel[0], this.vel[2]);
      this.walkAmount = U.damp(this.walkAmount, this.onGround ? U.clamp(horizontalSpeed / 4.5, 0, 1.4) : 0, 10, dt);
      this.bobPhase += dt * (4 + horizontalSpeed * 2.1) * (this.onGround ? 1 : 0.2);

      const targetFov = this.game.settings.fov +
        (this.sprinting ? 7 : 0) +
        (this.flying && this.sprinting ? 4 : 0) -
        (this.headInWater ? 7 : 0);
      this.currentFov = U.damp(this.currentFov, targetFov, 8, dt);
    }

    updateCameraAndTarget(dt) {
      const camera = this.getCamera();
      const dir = this.getForward();
      const blockHit = this.world.raycast(camera.eye, dir, VC.PLAYER_REACH);
      this.target = blockHit;
      let mobHit = null;
      if (this.game.entities) {
        mobHit = this.game.entities.pickMob(camera.eye, dir, 3.6);
        if (blockHit && mobHit && blockHit.distance <= mobHit.distance) {
          mobHit = null;
        }
      }
      this.targetMob = mobHit ? mobHit.mob : null;
    }

    /* ---------------------------------------------------------------------
     * Acciones
     * -------------------------------------------------------------------*/
    updateActions(dt, input) {
      if (this.eating) {
        this.eating.time += dt;
        if (this.game.particles && Math.random() < dt * 8) {
          this.game.particles.eat(this.pos[0], this.pos[1] + 1.1, this.pos[2], [170, 90, 55]);
        }
        if (this.eating.time >= this.eating.total) {
          this.finishEating();
        } else {
          if (Math.random() < dt * 8) this.game.sound.playEat();
          return;
        }
      }

      if (input.mouseLeft) {
        if (this.targetMob && this.attackCooldown <= 0) {
          this.attackMob(this.targetMob);
        } else if (!this.targetMob) {
          this.mineTarget(dt);
        }
      } else {
        this.resetMining();
      }

      if (input.mouseRight && this.useCooldown <= 0 && !this.eating) {
        this.tryUse();
      }
      if (!input.mouseRight && this.eating) {
        this.cancelEating();
      }
    }

    mineTarget(dt) {
      const target = this.target;
      if (!target) {
        this.resetMining();
        return;
      }
      const def = VC.BLOCKS[target.id];
      if (!def || def.hardness < 0) {
        this.resetMining();
        return;
      }
      const key = target.x + ',' + target.y + ',' + target.z;
      if (!this.mining || this.mining.key !== key) {
        this.mining = {
          key,
          x: target.x,
          y: target.y,
          z: target.z,
          progress: 0,
          stage: -1,
          soundTimer: 0
        };
      }
      if (this.isCreative()) {
        if (this.breakCooldown <= 0) {
          this.breakBlock(target);
          this.resetMining();
          this.breakCooldown = 0.16;
        }
        return;
      } else {
        const held = this.getHeldStack();
        const time = VC.miningTime(def, held);
        if (!Number.isFinite(time)) {
          this.resetMining();
          return;
        }
        this.mining.progress += dt / Math.max(0.05, time);
        const stage = U.clamp(Math.floor(this.mining.progress * 10), 0, 9);
        this.mining.stage = stage;
        this.mining.soundTimer -= dt;
        if (this.mining.soundTimer <= 0) {
          this.mining.soundTimer = 0.2;
          this.game.sound.playDig(def.sound);
          if (this.game.particles && Math.random() < 0.4) {
            const c = this.game.particles.blockColors(def)[0] || [160, 160, 160];
            this.game.particles.spawn({
              x: target.x + 0.5 + target.normal[0] * 0.52,
              y: target.y + 0.5 + target.normal[1] * 0.52,
              z: target.z + 0.5 + target.normal[2] * 0.52,
              vx: (Math.random() - 0.5) * 0.8,
              vy: 0.4 + Math.random() * 0.6,
              vz: (Math.random() - 0.5) * 0.8,
              life: 0.45,
              size: 0.025,
              color: c,
              gravity: 9
            });
          }
        }
      }
      this.swingTime = Math.max(this.swingTime, 0.05);
      if (this.mining.progress >= 1 && this.breakCooldown <= 0) {
        this.breakBlock(target);
        this.breakCooldown = 0.14;
        this.resetMining();
      }
    }

    attackMob(mob) {
      if (!mob || mob.dead) return;
      this.attackCooldown = 0.42;
      this.swingTime = 1;
      const held = this.getHeldStack();
      const damage = VC.attackDamage(held);
      if (this.isCreative()) {
        mob.damage(999, this.game.entities, this.pos);
      } else {
        mob.damage(damage, this.game.entities, this.pos);
        this.damageToolOnAttack();
      }
      this.game.sound.playMobHurt(mob.type);
    }

    damageToolOnAttack() {
      if (this.isCreative()) return;
      const held = this.getHeldStack();
      if (!held) return;
      const broken = VC.damageTool(held, 1);
      if (broken) {
        this.inventory.setSlot(this.selectedSlot, null);
        this.game.sound.playBreak('wood');
        this.game.ui.toast('¡Tu herramienta se ha roto!', 'error');
        this.game.ui.updateHotbar();
      } else if (this.game.ui) {
        this.game.ui.updateHotbar();
      }
    }

    breakBlock(target) {
      const id = target.id;
      const def = VC.BLOCKS[id];
      if (!def || def.hardness < 0) return;
      const held = this.getHeldStack();
      const canHarvest = VC.canHarvest(def, held);
      const wasFurnace = def.name === 'furnace' || def.name === 'furnace_lit';

      /* Contenido del horno */
      if (wasFurnace) {
        const furnace = this.world.getFurnace(target.x, target.y, target.z);
        if (furnace) {
          for (const stack of furnace.slots) {
            if (stack && stack.count > 0) {
              this.game.entities.spawnItem(
                stack.id, stack.count,
                target.x + 0.5, target.y + 0.5, target.z + 0.5,
                (Math.random() - 0.5) * 2, 2.2, (Math.random() - 0.5) * 2
              );
            }
          }
          this.world.removeFurnace(target.x, target.y, target.z);
        }
      }

      this.world.setBlock(target.x, target.y, target.z, 0, 0);
      this.game.particles.blockBreak(target.x, target.y, target.z, def);
      this.game.sound.playBreak(def.sound);
      this.swingTime = 1;

      if (!this.isCreative() && canHarvest) {
        const drops = VC.blockDrops(def, Math.random);
        for (const drop of drops) {
          if (!drop || !drop.id) continue;
          this.game.entities.spawnItem(
            drop.id, drop.count,
            target.x + 0.5, target.y + 0.35, target.z + 0.5,
            (Math.random() - 0.5) * 2.4,
            2.0 + Math.random(),
            (Math.random() - 0.5) * 2.4
          );
        }
        if (held) {
          const broken = VC.damageTool(held, 1);
          if (broken) {
            this.inventory.setSlot(this.selectedSlot, null);
            this.game.ui.toast('¡Tu herramienta se ha roto!', 'error');
          }
          this.game.ui.updateHotbar();
        }
      }

      /* Plantas que dependían del bloque */
      for (let dy = 1; dy <= 2; dy++) {
        const above = this.world.getBlock(target.x, target.y + dy, target.z);
        const aboveDef = VC.BLOCKS[above];
        if (!aboveDef || !aboveDef.needsSupport) continue;
        const belowId = this.world.getBlock(target.x, target.y + dy - 1, target.z);
        if (!this.isValidSupport(aboveDef, belowId)) {
          this.world.setBlock(target.x, target.y + dy, target.z, 0, 0);
          this.game.particles.blockBreak(target.x, target.y + dy, target.z, aboveDef);
          if (!this.isCreative() && VC.canHarvest(aboveDef, held)) {
            for (const drop of VC.blockDrops(aboveDef, Math.random)) {
              this.game.entities.spawnItem(drop.id, drop.count,
                target.x + 0.5, target.y + dy + 0.3, target.z + 0.5,
                (Math.random() - 0.5) * 1.5, 1.5, (Math.random() - 0.5) * 1.5);
            }
          }
        }
      }

      this.stats.blocksMined++;
      this.game.onBlockBroken(def, target.x, target.y, target.z);
      this.game.ui.updateHotbar();
    }

    resetMining() {
      this.mining = null;
    }

    getCrackStage() {
      return this.mining ? this.mining.stage : -1;
    }

    /* ---------------------------------------------------------------------
     * Uso / colocación
     * -------------------------------------------------------------------*/
    tryUse() {
      this.useCooldown = 0.22;
      const held = this.getHeldStack();
      const heldDef = held ? VC.getItemDef(held.id) : null;

      /* Comer */
      if (heldDef && heldDef.food) {
        if (this.health < this.maxHealth) {
          this.startEating(held, heldDef);
        } else {
          this.game.ui.toast('No necesitas comer ahora mismo', 'info');
        }
        return;
      }

      /* Tijeras: esquilar ovejas sin matarlas. */
      if (held && held.id === 'shears' && this.targetMob &&
          this.targetMob.type === 'sheep' &&
          (!this.targetMob.lastShear || performance.now() - this.targetMob.lastShear > 5000)) {
        this.targetMob.lastShear = performance.now();
        const count = 1 + Math.floor(Math.random() * 3);
        this.game.entities.spawnItem('white_wool', count,
          this.targetMob.pos[0], this.targetMob.pos[1] + 0.6, this.targetMob.pos[2],
          (Math.random() - 0.5) * 1.5, 1.8, (Math.random() - 0.5) * 1.5);
        this.game.sound.playMobHurt('sheep');
        this.game.particles.sparkle(
          this.targetMob.pos[0], this.targetMob.pos[1] + 0.6, this.targetMob.pos[2],
          [240, 240, 230]
        );
        this.damageToolIfSurvival();
        this.game.ui.toast('Oveja esquilada', 'success');
        return;
      }

      /* Cubos: leche, agua y lava. */
      if (held && held.id === 'bucket') {
        if (this.targetMob && this.targetMob.type === 'cow') {
          this.inventory.setSlot(this.selectedSlot, VC.makeStack('milk_bucket', 1));
          this.game.sound.playPickup();
          this.game.ui.toast('Has ordeñado una vaca', 'success');
          this.game.ui.updateHotbar();
          return;
        }
        const fx = Math.floor(this.pos[0]);
        const fy = Math.floor(this.pos[1] + 0.1);
        const fz = Math.floor(this.pos[2]);
        const fluid = this.world.getBlock(fx, fy, fz);
        if (fluid === VC.getBlockId('water') || fluid === VC.getBlockId('lava')) {
          const id = fluid === VC.getBlockId('water') ? 'water_bucket' : 'lava_bucket';
          this.inventory.setSlot(this.selectedSlot, VC.makeStack(id, 1));
          this.game.sound.playPickup();
          this.game.ui.toast('Cubo lleno', 'success');
          this.game.ui.updateHotbar();
          return;
        }
      }
      if (held && (held.id === 'water_bucket' || held.id === 'lava_bucket')) {
        const target = this.target;
        if (target) {
          const px = target.x + target.normal[0];
          const py = target.y + target.normal[1];
          const pz = target.z + target.normal[2];
          const current = this.world.getBlock(px, py, pz);
          const curDef = VC.BLOCKS[current];
          if (current === 0 || (curDef && curDef.replaceable)) {
            const fluid = held.id === 'water_bucket'
              ? VC.getBlockId('water') : VC.getBlockId('lava');
            this.world.setBlock(px, py, pz, fluid, 0);
            this.inventory.setSlot(this.selectedSlot, VC.makeStack('bucket', 1));
            this.game.sound.playPlace(fluid === VC.getBlockId('water') ? 'water' : 'lava');
            this.game.ui.updateHotbar();
            return;
          }
        }
      }
      if (held && held.id === 'milk_bucket') {
        this.inventory.setSlot(this.selectedSlot, VC.makeStack('bucket', 1));
        this.game.sound.playEat();
        this.game.ui.updateHotbar();
        this.game.ui.toast('Has bebido leche', 'info');
        return;
      }

      /* Brújula y reloj. */
      if (held && held.id === 'compass') {
        const dx = this.spawn[0] - this.pos[0];
        const dz = this.spawn[2] - this.pos[2];
        const dist = Math.round(Math.hypot(dx, dz));
        const dir = Math.abs(dx) > Math.abs(dz)
          ? (dx > 0 ? 'este' : 'oeste')
          : (dz > 0 ? 'sur' : 'norte');
        this.game.ui.toast('Aparición: ' + dist + ' bloques al ' + dir, 'info');
        return;
      }
      if (held && held.id === 'clock') {
        this.game.ui.toast('Hora del mundo: ' + U.formatClock(this.world.getTimeOfDay()), 'info');
        return;
      }

      const target = this.target;
      if (!target) return;
      const targetDef = VC.BLOCKS[target.id];

      /* Encender un portal del Nether con el mechero. */
      if (targetDef && targetDef.name === 'obsidian' && held &&
          held.id === 'flint_and_steel' && this.game.portalSystem) {
        if (this.game.portalSystem.tryIgnite(target)) {
          this.swingTime = 1;
          return;
        }
      }

      /* Carvar calabaza con hacha */
      if (targetDef && targetDef.name === 'pumpkin' && heldDef && heldDef.tool && heldDef.tool.type === 'axe') {
        const meta = VC.frontMetaForPlacement(this.pos[0], this.pos[2], target.x, target.z);
        this.world.setBlock(target.x, target.y, target.z, VC.getBlockId('carved_pumpkin'), meta);
        this.game.particles.blockBreak(target.x, target.y, target.z, targetDef);
        this.game.sound.playPlace('plant');
        this.swingTime = 1;
        this.damageToolIfSurvival();
        this.game.onBlockPlaced(VC.getBlockDef('carved_pumpkin'), target.x, target.y, target.z);
        return;
      }
      /* Encender calabaza tallada con antorcha */
      if (targetDef && targetDef.name === 'carved_pumpkin' && held && held.id === 'torch') {
        const meta = this.world.getBlockMeta(target.x, target.y, target.z);
        this.world.setBlock(target.x, target.y, target.z, VC.getBlockId('jack_o_lantern'), meta);
        this.consumeHeld(1);
        this.game.sound.playPlace('plant');
        this.swingTime = 1;
        this.game.onBlockPlaced(VC.getBlockDef('jack_o_lantern'), target.x, target.y, target.z);
        return;
      }

      /* Interactuar con mesa u horno */
      if (targetDef && targetDef.interact && !this.sneaking) {
        if (targetDef.interact === 'crafting') {
          this.game.ui.openCraftingTable(target.x, target.y, target.z);
          this.game.sound.playUIOpen();
          return;
        }
        if (targetDef.interact === 'furnace') {
          const furnace = this.world.getFurnace(target.x, target.y, target.z, true);
          this.game.ui.openFurnace(furnace);
          this.game.sound.playUIOpen();
          return;
        }
      }

      if (!heldDef || !heldDef.isBlock || !heldDef.blockDef) {
        return;
      }
      this.placeBlock(heldDef.blockDef);
    }

    placeBlock(blockDef) {
      const target = this.target;
      if (!target) return;
      const normal = target.normal;
      let px = target.x + normal[0];
      let py = target.y + normal[1];
      let pz = target.z + normal[2];
      const targetDef = VC.BLOCKS[this.world.getBlock(target.x, target.y, target.z)];
      if (targetDef && (targetDef.plant || targetDef.fluid || targetDef.replaceable)) {
        px = target.x;
        py = target.y;
        pz = target.z;
      }
      if (py < 0 || py >= VC.CHUNK_Y) return;
      const existing = this.world.getBlock(px, py, pz);
      const existingDef = VC.BLOCKS[existing];
      if (existing !== 0 && !(existingDef && (existingDef.plant || existingDef.fluid || existingDef.replaceable))) {
        return;
      }
      if (!this.world.isLoaded(px, pz)) return;

      /* No colocar dentro del jugador */
      if (blockDef.collision) {
        const box = {
          minX: px, maxX: px + 1, minY: py, maxY: py + 1, minZ: pz, maxZ: pz + 1
        };
        if (U.aabbOverlap(VC.playerBox(this.pos), box)) {
          return;
        }
      }

      const belowId = this.world.getBlock(px, py - 1, pz);
      if (blockDef.needsSupport && !this.isValidSupport(blockDef, belowId)) {
        this.game.ui.toast('Necesita un bloque de apoyo', 'error');
        return;
      }

      let meta = 0;
      if (blockDef.facing) {
        meta = VC.frontMetaForPlacement(this.pos[0], this.pos[2], px, pz);
      }
      const placed = this.world.setBlock(px, py, pz, blockDef.id, meta);
      if (!placed) return;
      this.consumeHeld(1);
      this.game.particles.blockPlace(px, py, pz, blockDef);
      this.game.sound.playPlace(blockDef.sound);
      this.swingTime = 1;
      this.stats.blocksPlaced++;
      if (blockDef.gravity) this.world.settleGravity(px, py, pz);
      this.game.onBlockPlaced(blockDef, px, py, pz);
      this.game.ui.updateHotbar();
    }

    isValidSupport(blockDef, belowId) {
      if (!blockDef.needsSupport) return true;
      if (blockDef.name === 'torch') {
        return VC.isSolidBlock(belowId);
      }
      const below = VC.BLOCKS[belowId];
      if (!below) return false;
      return below.name === 'grass_block' || below.name === 'dirt' ||
             below.name === 'sand' || below.name === 'snow_block' ||
             below.name === 'clay';
    }

    consumeHeld(count = 1) {
      if (this.isCreative()) return;
      const stack = this.getHeldStack();
      if (!stack) return;
      stack.count -= count;
      if (stack.count <= 0) {
        this.inventory.setSlot(this.selectedSlot, null);
      } else {
        this.inventory.touch();
      }
    }

    damageToolIfSurvival() {
      if (this.isCreative()) return;
      const held = this.getHeldStack();
      if (!held) return;
      if (VC.damageTool(held, 1)) {
        this.inventory.setSlot(this.selectedSlot, null);
        this.game.ui.toast('¡Tu herramienta se ha roto!', 'error');
      }
      this.game.ui.updateHotbar();
    }

    /* ---------------------------------------------------------------------
     * Comida
     * -------------------------------------------------------------------*/
    startEating(stack, def) {
      this.eating = {
        id: stack.id,
        time: 0,
        total: 1.15,
        heal: def.food.heal
      };
      this.sprinting = false;
      this.game.sound.playEat();
    }

    finishEating() {
      if (!this.eating) return;
      const eat = this.eating;
      this.eating = null;
      this.heal(eat.heal);
      this.consumeHeld(1);
      this.stats.foodEaten++;
      this.game.sound.playEat();
      this.game.particles.eat(this.pos[0], this.pos[1] + 1.1, this.pos[2], [190, 110, 70]);
      this.game.ui.updateHotbar();
      this.game.ui.updateHealth();
      this.game.onPlayerAte(eat.id);
    }

    cancelEating() {
      this.eating = null;
    }

    /* ---------------------------------------------------------------------
     * Salud y daño
     * -------------------------------------------------------------------*/
    updateSurvival(dt) {
      if (this.isCreative()) {
        this.health = Math.max(this.health, this.maxHealth);
        this.air = this.maxAir;
        return;
      }

      /* Ahogo */
      if (this.headInWater) {
        this.air = Math.max(0, this.air - dt * 20);
        this.drownTimer += dt;
        if (this.air <= 0 && this.drownTimer > 1.0) {
          this.drownTimer = 0;
          this.damage(2, null, this.game, true);
          this.game.sound.playHurt();
          this.game.ui.flashHurt();
        }
      } else {
        this.air = Math.min(this.maxAir, this.air + dt * 80);
        this.drownTimer = 0;
      }

      /* Lava */
      if (this.inLava) {
        this.lavaTimer += dt;
        if (this.lavaTimer > 0.55) {
          this.lavaTimer = 0;
          this.damage(4, null, this.game, true);
          this.game.sound.playHurt();
          this.game.ui.flashHurt();
          if (this.game.particles) {
            this.game.particles.spawn({
              x: this.pos[0], y: this.pos[1] + 1, z: this.pos[2],
              vx: (Math.random() - 0.5), vy: 2, vz: (Math.random() - 0.5),
              life: 0.6, size: 0.05, color: [255, 140, 40], gravity: 6
            });
          }
        }
      } else {
        this.lavaTimer = 0;
      }

      /* Regeneración lenta */
      if (this.health > 0 && this.health < this.maxHealth && this.regenTimer > 9) {
        if (!this.regenAccum) this.regenAccum = 0;
        this.regenAccum += dt;
        if (this.regenAccum > 3.5) {
          this.regenAccum = 0;
          this.heal(1);
        }
      } else {
        this.regenAccum = 0;
      }

      /* Caída al vacío */
      if (this.pos[1] < -8) {
        this.damage(4, null, this.game, true);
        if (this.health > 0) {
          this.pos = this.spawn.slice();
          this.vel = [0, 0, 0];
        }
      }

      /* Sonidos de agua */
      if (this.headInWater && this.underwaterSoundTimer <= 0) {
        this.underwaterSoundTimer = 3 + Math.random() * 4;
        this.game.sound.playSwim();
        this.game.particles.bubbles(this.pos[0], this.pos[1] + 1.4, this.pos[2], 1);
      }
    }

    damage(amount, sourcePos, game, silent = false) {
      if (this.dead || this.isCreative()) return;
      if (this.hurtCooldown > 0 && amount < 50) return;
      this.health = Math.max(0, this.health - amount);
      this.hurtCooldown = 0.55;
      this.regenTimer = 0;
      this.stats.damageTaken += amount;
      if (!silent) {
        this.game.sound.playHurt();
        this.game.ui.flashHurt();
      }
      if (sourcePos) {
        const dx = this.pos[0] - sourcePos[0];
        const dz = this.pos[2] - sourcePos[2];
        const len = Math.hypot(dx, dz) || 1;
        this.vel[0] += (dx / len) * 5.5;
        this.vel[2] += (dz / len) * 5.5;
        this.vel[1] = Math.max(this.vel[1], 4.2);
      }
      this.game.ui.updateHealth();
      if (this.health <= 0) {
        this.die();
      }
    }

    heal(amount) {
      this.health = U.clamp(this.health + amount, 0, this.maxHealth);
      this.game.ui.updateHealth();
    }

    die() {
      if (this.dead) return;
      this.dead = true;
      this.eating = null;
      this.resetMining();
      this.vel = [0, 0, 0];
      this.game.onPlayerDeath();
    }

    respawn() {
      this.dead = false;
      this.health = this.maxHealth;
      this.air = this.maxAir;
      this.hurtCooldown = 0;
      this.regenTimer = 0;
      this.fallDistance = 0;
      this.eating = null;
      this.resetMining();
      this.pos = this.spawn.slice();
      this.vel = [0, 0, 0];
      this.flying = false;
      this.setSpawnFromWorld();
      this.game.ui.updateHealth();
    }

    setSpawnFromWorld() {
      const x = Math.floor(this.spawn[0]);
      const z = Math.floor(this.spawn[2]);
      const y = this.world.getTopSolid(x, z) + 1.05;
      this.pos = [this.spawn[0], Math.max(this.spawn[1], y), this.spawn[2]];
      this.spawn[1] = this.pos[1];
    }

    onPlayerMovedInstantly() {
      this.fallDistance = 0;
      this.fallStartY = this.pos[1];
    }

    /* ---------------------------------------------------------------------
     * Pasos y partículas
     * -------------------------------------------------------------------*/
    updateFootsteps(dt) {
      if (!this.onGround && !this.inWater) return;
      const interval = this.sprinting ? 1.8 : 2.3;
      if (this.stepDistance < interval) return;
      this.stepDistance = 0;
      const belowId = this.world.getBlock(
        Math.floor(this.pos[0]), Math.floor(this.pos[1] - 0.1), Math.floor(this.pos[2])
      );
      const below = VC.BLOCKS[belowId];
      const material = below ? below.sound : 'stone';
      this.game.sound.playFootstep(material, this.sprinting);
      if (this.game.particles) {
        if (this.inWater) {
          this.game.particles.footstep(this.pos[0], this.pos[1] + 0.1, this.pos[2], null, true);
        } else if (below && (below.sound === 'dirt' || below.sound === 'grass' || below.sound === 'sand')) {
          const color = this.game.particles.blockColors(below)[0] || [150, 130, 100];
          this.game.particles.footstep(this.pos[0], this.pos[1] + 0.02, this.pos[2], color, false);
        }
      }
    }

    /* ---------------------------------------------------------------------
     * Inventario / objetos
     * -------------------------------------------------------------------*/
    setSelected(index) {
      this.selectedSlot = U.clamp(index, 0, VC.HOTBAR_SIZE - 1);
      this.inventory.setSelected(this.selectedSlot);
    }

    dropSelected(all = false) {
      const slot = this.selectedSlot;
      const stack = this.inventory.getSlot(slot);
      if (!stack) return;
      const count = all ? stack.count : 1;
      const dropped = stack.clone();
      dropped.count = count;
      stack.count -= count;
      if (stack.count <= 0) this.inventory.setSlot(slot, null);
      else this.inventory.touch();
      const forward = this.getForward();
      const eye = this.getEyePosition();
      this.game.entities.spawnItem(
        dropped.id, dropped.count,
        eye[0] + forward[0] * 0.5,
        eye[1] - 0.25,
        eye[2] + forward[2] * 0.5,
        forward[0] * 5.5, 2.6, forward[2] * 5.5
      );
      this.swingTime = 1;
      this.game.ui.updateHotbar();
    }

    pickBlock() {
      if (!this.target) return;
      const def = VC.BLOCKS[this.target.id];
      if (!def) return;
      const itemDef = VC.getItemDef(def.name);
      if (!itemDef || !itemDef.isBlock) return;
      if (this.isCreative()) {
        this.inventory.setSlot(this.selectedSlot, new VC.ItemStack(def.name, 64));
        this.game.ui.updateHotbar();
        return;
      }
      const idx = this.inventory.findItemSlot(def.name);
      if (idx >= 0) {
        if (idx < VC.HOTBAR_SIZE) this.setSelectedSlot(idx);
        else {
          this.inventory.moveSlot(idx, this.selectedSlot);
          this.setSelectedSlot(this.selectedSlot);
        }
        this.game.ui.updateHotbar();
      }
    }

    /* ---------------------------------------------------------------------
     * Serialización
     * -------------------------------------------------------------------*/
    serialize() {
      return {
        pos: this.pos.slice(),
        spawn: this.spawn.slice(),
        yaw: this.yaw,
        pitch: this.pitch,
        health: this.health,
        air: this.air,
        gameMode: this.gameMode,
        flying: this.flying,
        selected: this.selectedSlot,
        perspective: this.perspective,
        inventory: this.inventory.serialize(),
        offhand: this.offhand ? {
          id: this.offhand.id,
          count: this.offhand.count,
          damage: this.offhand.damage || 0
        } : null,
        stats: { ...this.stats },
        distance: this.stats.distance
      };
    }

    load(data) {
      if (!data) return;
      if (Array.isArray(data.pos)) this.pos = data.pos.slice();
      if (Array.isArray(data.spawn)) this.spawn = data.spawn.slice();
      this.yaw = Number(data.yaw) || 0;
      this.pitch = U.clampPitch(Number(data.pitch) || 0);
      this.health = U.clamp(Number(data.health) || 20, 1, this.maxHealth);
      this.air = U.clamp(Number(data.air) || 300, 0, this.maxAir);
      this.gameMode = data.gameMode === 'creative' ? 'creative' : 'survival';
      this.flying = !!data.flying && this.gameMode === 'creative';
      this.selectedSlot = U.clamp(Number(data.selected) || 0, 0, VC.HOTBAR_SIZE - 1);
      this.perspective = U.clamp(Number(data.perspective) || 0, 0, 2);
      this.inventory.load(data.inventory);
      this.inventory.setSelected(this.selectedSlot);
      if (data.offhand && data.offhand.id) {
        const stack = VC.makeStack(data.offhand.id, Number(data.offhand.count) || 1,
          Number(data.offhand.damage) || 0);
        this.offhand = stack;
      } else {
        this.offhand = null;
      }
      if (data.stats) this.stats = { ...this.stats, ...data.stats };
      this.dead = false;
      this.vel = [0, 0, 0];
      this.currentFov = this.game.settings.fov;
    }
  }

  VC.Player = Player;
})();
