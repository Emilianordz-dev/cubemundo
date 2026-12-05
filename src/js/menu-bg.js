/* ============================================================================
 * Cubemundo — menu-bg.js
 * Fondo animado del menú principal, dibujado con Canvas 2D en estilo pixel-art.
 * Sin imágenes externas.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;
  const U = VC.utils;

  class MenuBackground {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;
      this.width = 480;
      this.height = 270;
      canvas.width = this.width;
      canvas.height = this.height;
      this.running = false;
      this.lastTime = 0;
      this.startTime = performance.now();
      this.rng = new VC.Random(0x5eed);
      this.stars = [];
      this.clouds = [];
      this.fireflies = [];
      this.generateScene();
      this.draw(0);
    }

    generateScene() {
      const rng = this.rng;
      this.stars = [];
      for (let i = 0; i < 90; i++) {
        this.stars.push({
          x: rng.int(0, this.width),
          y: rng.int(0, 150),
          size: rng.chance(0.15) ? 2 : 1,
          phase: rng.range(0, Math.PI * 2),
          speed: rng.range(0.5, 1.6)
        });
      }
      this.clouds = [];
      for (let i = 0; i < 9; i++) {
        this.clouds.push({
          x: rng.int(-40, this.width + 40),
          y: rng.int(20, 100),
          w: rng.int(25, 60),
          h: rng.int(6, 13),
          speed: rng.range(1.2, 4.0)
        });
      }
      this.mountainSeedA = [];
      this.mountainSeedB = [];
      this.mountainSeedC = [];
      for (let x = 0; x <= this.width; x += 8) {
        this.mountainSeedA.push(rng.range(0, 1));
        this.mountainSeedB.push(rng.range(0, 1));
        this.mountainSeedC.push(rng.range(0, 1));
      }
      this.fireflies = [];
      for (let i = 0; i < 22; i++) {
        this.fireflies.push({
          x: rng.range(40, this.width - 40),
          y: rng.range(160, 230),
          phase: rng.range(0, Math.PI * 2),
          speed: rng.range(0.3, 1.1),
          radius: rng.range(5, 20)
        });
      }
      this.trees = [];
      for (let i = 0; i < 16; i++) {
        this.trees.push({
          x: rng.range(20, this.width - 20),
          baseY: rng.range(196, 222),
          h: rng.int(12, 28),
          w: rng.int(4, 9),
          kind: rng.chance(0.4) ? 'pine' : 'oak'
        });
      }
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTime = performance.now();
      const loop = (t) => {
        if (!this.running) return;
        this.draw((t - this.startTime) / 1000);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    stop() {
      this.running = false;
    }

    /* ---------------------------------------------------------------------
     * Dibujo
     * -------------------------------------------------------------------*/
    draw(time) {
      const g = this.ctx;
      const W = this.width;
      const H = this.height;
      const t = time || 0;

      /* Cielo degradado con bandas (pixel-art) */
      const skyTop = [15, 22, 52];
      const skyMid = [45, 62, 108];
      const skyLow = [255, 126, 96];
      const horizon = [255, 185, 110];
      const bands = 90;
      for (let i = 0; i < bands; i++) {
        const p = i / bands;
        let color;
        if (p < 0.5) color = U.colorLerp(skyTop, skyMid, p / 0.5);
        else if (p < 0.78) color = U.colorLerp(skyMid, skyLow, (p - 0.5) / 0.28);
        else color = U.colorLerp(skyLow, horizon, (p - 0.78) / 0.22);
        g.fillStyle = U.rgbToCss(color);
        g.fillRect(0, Math.floor(i * H / bands), W, Math.ceil(H / bands) + 1);
      }

      /* Estrellas */
      for (const star of this.stars) {
        const twinkle = 0.45 + 0.55 * Math.sin(t * star.speed + star.phase);
        const alpha = Math.max(0, twinkle * (0.75 - star.y / 220));
        if (alpha <= 0.02) continue;
        g.fillStyle = `rgba(255,248,220,${alpha.toFixed(3)})`;
        g.fillRect(star.x, star.y, star.size, star.size);
      }

      /* Sol pixelado con un halo redondo, sin rectángulos gigantes. */
      const sunX = 350 + Math.sin(t * 0.018) * 12;
      const sunY = 142 + Math.sin(t * 0.03) * 3;
      const glow = g.createRadialGradient(sunX, sunY, 14, sunX, sunY, 104);
      glow.addColorStop(0, 'rgba(255,214,142,0.38)');
      glow.addColorStop(0.35, 'rgba(255,172,92,0.18)');
      glow.addColorStop(1, 'rgba(255,150,70,0)');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(sunX, sunY, 104, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffd46e';
      g.fillRect(sunX - 20, sunY - 20, 40, 40);
      g.fillStyle = '#ffeaa3';
      g.fillRect(sunX - 14, sunY - 16, 28, 32);
      g.fillStyle = '#fff7cf';
      g.fillRect(sunX - 8, sunY - 10, 16, 20);

      /* Nubes */
      for (const c of this.clouds) {
        const x = ((c.x + t * c.speed) % (W + 120)) - 60;
        g.fillStyle = 'rgba(255,190,170,0.34)';
        g.fillRect(Math.floor(x), c.y, c.w, c.h);
        g.fillRect(Math.floor(x + 8), c.y - 4, c.w - 16, 4);
        g.fillStyle = 'rgba(255,224,198,0.4)';
        g.fillRect(Math.floor(x + 4), c.y + 2, c.w - 10, Math.max(2, c.h - 4));
      }

      /* Capas de montañas */
      this.drawMountainLayer(g, this.mountainSeedA, 176, 62, '#4a3f70', t * 0.4);
      this.drawMountainLayer(g, this.mountainSeedB, 196, 48, '#2f3559', t * 0.9);
      this.drawMountainLayer(g, this.mountainSeedC, 212, 34, '#1e2c3e', t * 1.4);

      /* Lago */
      g.fillStyle = '#1a2f4a';
      g.fillRect(0, 222, W, H - 222);
      for (let i = 0; i < 18; i++) {
        const y = 226 + i * 2;
        const alpha = 0.10 - i * 0.004;
        if (alpha <= 0) continue;
        g.fillStyle = `rgba(255,167,112,${alpha.toFixed(3)})`;
        const w = 120 - i * 5 + Math.sin(t * 1.4 + i) * 10;
        g.fillRect(sunX - w / 2, y, w, 1);
      }
      for (let i = 0; i < 20; i++) {
        const y = 230 + i * 2;
        g.fillStyle = i % 2 ? 'rgba(90,160,200,0.07)' : 'rgba(10,20,40,0.12)';
        g.fillRect(0, y, W, 1);
      }

      /* Colinas y árboles */
      this.drawHills(g, t);
      for (const tree of this.trees) {
        this.drawTree(g, tree.x, tree.baseY, tree.h, tree.w, tree.kind, t);
      }

      /* Islas flotantes */
      this.drawFloatingIsland(g, 82, 104 + Math.sin(t * 0.45) * 5, 1.0);
      this.drawFloatingIsland(g, 405, 74 + Math.sin(t * 0.38 + 2) * 6, 0.7);

      /* Luciérnagas */
      for (const f of this.fireflies) {
        const fx = f.x + Math.sin(t * f.speed + f.phase) * f.radius;
        const fy = f.y + Math.cos(t * f.speed * 0.7 + f.phase) * 6;
        const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2 + f.phase));
        g.fillStyle = `rgba(255,230,140,${alpha.toFixed(3)})`;
        g.fillRect(Math.floor(fx), Math.floor(fy), 2, 2);
      }

      /* Viñeta pixelada */
      const grad = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.62);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(4,8,18,0.62)');
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);

      /* Líneas de horizonte (scanlines suaves) */
      g.fillStyle = 'rgba(0,0,0,0.05)';
      for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
    }

    drawMountainLayer(g, seeds, baseY, height, color, offset) {
      g.fillStyle = color;
      const step = 8;
      for (let i = 0; i < seeds.length; i++) {
        const n = (seeds[i] + Math.sin(i * 0.35 + offset * 0.2) * 0.25);
        const h = Math.floor(height * (0.35 + n * 0.75));
        g.fillRect(i * step, baseY - h, step + 1, h + 1);
        if (i % 5 === 0) {
          g.fillStyle = 'rgba(255,255,255,0.05)';
          g.fillRect(i * step, baseY - h, 2, h);
          g.fillStyle = color;
        }
      }
    }

    drawHills(g, t) {
      const W = this.width;
      const base = 214;
      for (let layer = 0; layer < 3; layer++) {
        const color = ['#1d4a3c', '#173c34', '#102e2a'][layer];
        g.fillStyle = color;
        const offset = layer * 17;
        for (let x = 0; x < W; x += 4) {
          const h = 8 + layer * 10 +
            Math.sin((x + offset) * 0.035) * 5 +
            Math.sin((x + offset) * 0.011 + 1.4) * 7 +
            Math.cos((x + offset) * 0.07) * 2;
          g.fillRect(x, base - h, 5, Math.max(1, 222 - (base - h)));
        }
      }
      /* Hierba brillante en la cresta */
      g.fillStyle = 'rgba(96,164,96,0.18)';
      for (let x = 0; x < W; x += 6) {
        const h = 8 + Math.sin((x + 30) * 0.035) * 5 + Math.sin((x + 30) * 0.011 + 1.4) * 7;
        g.fillRect(x, base - h, 5, 1);
      }
      /* Juncos y setos */
      g.fillStyle = '#0b201d';
      for (let i = 0; i < 80; i++) {
        const x = (i * 17 + Math.sin(i) * 8) % W;
        const h = 2 + (i % 4);
        g.fillRect(x, 222 - h, 2, h);
      }
    }

    drawTree(g, x, baseY, h, w, kind, t) {
      const sway = Math.sin(t * 0.6 + x * 0.05) * 0.8;
      const trunk = '#241c1c';
      g.fillStyle = trunk;
      g.fillRect(Math.floor(x + sway * 0.3), baseY - h, 2, h);
      if (kind === 'pine') {
        for (let i = 0; i < 4; i++) {
          const ww = Math.floor(w * (1 - i * 0.2));
          const yy = baseY - h + i * Math.floor(h / 5);
          g.fillStyle = i % 2 ? '#123c2e' : '#174a37';
          g.fillRect(Math.floor(x - ww / 2 + sway), yy, ww, 4);
        }
      } else {
        const cy = baseY - h;
        g.fillStyle = '#1d543f';
        g.fillRect(Math.floor(x - w / 2 + sway), cy, w, 10);
        g.fillRect(Math.floor(x - w / 2 - 2 + sway), cy + 3, w + 4, 6);
        g.fillStyle = '#27664b';
        g.fillRect(Math.floor(x - w / 2 + 1 + sway), cy + 1, w - 2, 4);
      }
      /* sombra */
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(Math.floor(x - w), baseY + 1, w * 2, 2);
    }

    drawFloatingIsland(g, x, y, scale) {
      const s = scale;
      const top = Math.floor(14 * s);
      const mid = Math.floor(10 * s);
      g.fillStyle = '#3b6b3d';
      g.fillRect(Math.floor(x - top), Math.floor(y), top * 2, Math.floor(5 * s));
      g.fillStyle = '#79a952';
      g.fillRect(Math.floor(x - top), Math.floor(y), top * 2, Math.floor(2 * s));
      g.fillStyle = '#5a4436';
      g.fillRect(Math.floor(x - mid), Math.floor(y + 5 * s), mid * 2, Math.floor(6 * s));
      g.fillStyle = '#3f322c';
      g.fillRect(Math.floor(x - 6 * s), Math.floor(y + 11 * s), 12 * s, 4 * s);
      /* pequeño árbol */
      g.fillStyle = '#1f3f2e';
      g.fillRect(Math.floor(x - 1), Math.floor(y - 9 * s), 2, 9 * s);
      g.fillStyle = '#2e6647';
      g.fillRect(Math.floor(x - 6 * s), Math.floor(y - 13 * s), 12 * s, 6 * s);
      g.fillStyle = '#3f8056';
      g.fillRect(Math.floor(x - 4 * s), Math.floor(y - 14 * s), 8 * s, 3 * s);
    }
  }

  VC.MenuBackground = MenuBackground;
})();
