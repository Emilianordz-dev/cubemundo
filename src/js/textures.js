/* ============================================================================
 * Cubemundo — textures.js
 * Generador procedural de texturas 16×16, atlas, animaciones e iconos.
 * Todo el arte se crea por código: el repositorio no contiene imágenes.
 *
 * Si existe la carpeta opcional `optional-texturepack/` (ignorada por git),
 * el cargador puede usar sus PNG para sustituir las texturas generadas.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;
  const U = VC.utils;
  const SIZE = 16;
  const ATLAS_COLS = VC.ATLAS_COLS;
  const ATLAS_ROWS = VC.ATLAS_ROWS;
  const ATLAS_PX = VC.ATLAS_PX;

  /* -------------------------------------------------------------------------
   * Utilidades de dibujo pixel-art
   * -----------------------------------------------------------------------*/
  function makeCanvas(w = SIZE, h = SIZE) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function context(canvas, smoothing = false) {
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = smoothing;
    return g;
  }

  function fill(g, color) {
    g.fillStyle = color;
    g.fillRect(0, 0, SIZE, SIZE);
  }

  function pixel(g, x, y, color, w = 1, h = 1) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }

  function rect(g, x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }

  function line(g, x0, y0, x1, y1, color) {
    x0 = Math.round(x0); y0 = Math.round(y0);
    x1 = Math.round(x1); y1 = Math.round(y1);
    let dx = Math.abs(x1 - x0);
    let sx = x0 < x1 ? 1 : -1;
    let dy = -Math.abs(y1 - y0);
    let sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    g.fillStyle = color;
    while (true) {
      g.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  function blend(x, y, color) {
    return color;
  }

  function seeded(seed) {
    return new VC.Random(seed);
  }

  function bgNoise(g, rng, colors, density = 1) {
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if (rng.next() > density) continue;
        pixel(g, x, y, rng.pick(colors));
      }
    }
  }

  function pixels(g, arr) {
    for (const [x, y, c] of arr) pixel(g, x, y, c);
  }

  function shadeHex(hex, amount) {
    const c = U.hexToRgb(hex);
    const f = (v) => U.clamp(Math.round(v + amount), 0, 255);
    return '#' + c.map((v) => f(v).toString(16).padStart(2, '0')).join('');
  }

  function withAlpha(hex, alpha) {
    const c = U.hexToRgb(hex);
    return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
  }

  /* -------------------------------------------------------------------------
   * Generadores base
   * -----------------------------------------------------------------------*/
  function genStone(rng, base = '#8b8b8b') {
    const c = makeCanvas();
    const g = context(c);
    fill(g, base);
    const colors = [shadeHex(base, -16), shadeHex(base, -8), shadeHex(base, 7), shadeHex(base, 15), base];
    bgNoise(g, rng, colors, 0.9);
    /* vetas y grietas */
    for (let i = 0; i < 5; i++) {
      let x = rng.int(0, 15);
      let y = rng.int(0, 15);
      const len = rng.int(2, 5);
      for (let j = 0; j < len; j++) {
        pixel(g, U.clamp(x, 0, 15), U.clamp(y, 0, 15), shadeHex(base, -28));
        x += rng.int(-1, 1);
        y += rng.int(0, 1);
      }
    }
    return c;
  }

  function genCobblestone(rng, base = '#8a8a8a', mossy = false) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, shadeHex(base, -35));
    const cells = [];
    const count = 7;
    for (let i = 0; i < count; i++) {
      cells.push({
        x: rng.range(-2, 18),
        y: rng.range(-2, 18),
        tone: rng.int(-16, 18),
        moss: mossy && rng.chance(0.35)
      });
    }
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        let best = 1e9;
        let second = 1e9;
        let bestCell = cells[0];
        for (const cell of cells) {
          const d = Math.hypot(x + 0.5 - cell.x, y + 0.5 - cell.y);
          if (d < best) {
            second = best;
            best = d;
            bestCell = cell;
          } else if (d < second) {
            second = d;
          }
        }
        if (second - best < 1.1) {
          pixel(g, x, y, shadeHex(base, -45));
        } else {
          let color = shadeHex(base, bestCell.tone);
          if (bestCell.moss && rng.chance(0.5)) color = rng.pick(['#5d7a3e', '#6e8b45', '#4f6b37']);
          pixel(g, x, y, color);
        }
      }
    }
    /* luces en los bordes superiores de algunos cantos */
    for (let i = 0; i < 12; i++) {
      const x = rng.int(0, 15);
      const y = rng.int(0, 15);
      if (rng.chance(0.5)) pixel(g, x, y, shadeHex(base, 26));
    }
    return c;
  }

  function genDirt(rng) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#7f5236');
    bgNoise(g, rng, ['#8c5c3c', '#744a31', '#966544', '#6a432c', '#9d6b48'], 0.95);
    for (let i = 0; i < 8; i++) {
      pixel(g, rng.int(0, 15), rng.int(0, 15), rng.chance(0.5) ? '#5c3a27' : '#a87550');
    }
    return c;
  }

  function genGrassTop(rng) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#6c9f48');
    bgNoise(g, rng, ['#78ad53', '#639142', '#84b95a', '#5a873b', '#90c363'], 0.95);
    for (let i = 0; i < 26; i++) {
      const x = rng.int(0, 15);
      const y = rng.int(0, 15);
      pixel(g, x, y, rng.chance(0.5) ? '#a3d170' : '#4f7a34');
    }
    return c;
  }

  function genGrassSide(rng) {
    const c = genDirt(rng);
    const g = context(c);
    const top = ['#6c9f48', '#78ad53', '#639142', '#84b95a'];
    for (let x = 0; x < SIZE; x++) {
      const h = rng.int(2, 5);
      for (let y = 0; y < h; y++) {
        pixel(g, x, y, rng.pick(top));
      }
      if (rng.chance(0.25)) pixel(g, x, rng.int(3, 6), '#5a873b');
    }
    return c;
  }

  function genSand(rng) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#d8c987');
    bgNoise(g, rng, ['#e3d59a', '#cbbb78', '#d4c483', '#e9dda6', '#c5b474'], 0.95);
    for (let i = 0; i < 10; i++) pixel(g, rng.int(0, 15), rng.int(0, 15), '#b7a666');
    return c;
  }

  function genSandstone(rng, mode = 'side') {
    const c = makeCanvas();
    const g = context(c);
    if (mode === 'top') {
      fill(g, '#ddcf93');
      bgNoise(g, rng, ['#e6d9a3', '#d1c286', '#e9ddad'], 0.7);
      for (let i = 0; i < 5; i++) {
        line(g, rng.int(0, 15), rng.int(0, 15), rng.int(0, 15), rng.int(0, 15), '#c3b173');
      }
    } else if (mode === 'bottom') {
      fill(g, '#c8b878');
      bgNoise(g, rng, ['#d2c487', '#bfae6d', '#d8ca8e'], 0.8);
    } else {
      fill(g, '#d7c787');
      bgNoise(g, rng, ['#e2d39a', '#ccbc7c', '#eadfac'], 0.7);
      rect(g, 0, 0, 16, 2, '#e7d9a0');
      rect(g, 0, 13, 16, 3, '#c4b271');
      for (let i = 0; i < 4; i++) {
        line(g, 0, 3 + i * 3, 15, 4 + i * 3, '#c9b979');
      }
    }
    return c;
  }

  function genGravel(rng) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#78736d');
    bgNoise(g, rng, ['#8c8780', '#6b6660', '#9b958d', '#5f5b56'], 0.9);
    for (let i = 0; i < 18; i++) {
      const x = rng.int(0, 14);
      const y = rng.int(0, 14);
      const size = rng.int(1, 3);
      const tone = rng.pick(['#a19a91', '#8c857d', '#6e6862', '#b1aaa1']);
      rect(g, x, y, size, size, tone);
      if (rng.chance(0.4)) pixel(g, x, y, '#c4bdb3');
    }
    return c;
  }

  function genLogSide(rng, base) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, base);
    for (let x = 0; x < SIZE; x++) {
      const tone = rng.pick([-18, -8, 0, 8, 14]);
      for (let y = 0; y < SIZE; y++) {
        if (rng.chance(0.85)) {
          pixel(g, x, y, shadeHex(base, tone + (x % 3 === 0 ? -5 : 0)));
        }
      }
    }
    for (let i = 0; i < 8; i++) {
      const x = rng.int(1, 14);
      line(g, x, rng.int(0, 5), x + rng.int(-1, 1), rng.int(10, 15), shadeHex(base, -28));
    }
    /* nudo */
    if (rng.chance(0.7)) {
      const x = rng.int(3, 11);
      const y = rng.int(3, 11);
      rect(g, x, y, 2, 3, shadeHex(base, -30));
      pixel(g, x, y, shadeHex(base, 22));
    }
    return c;
  }

  function genLogTop(rng, base) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, shadeHex(base, -18));
    const cx = 7.5;
    const cy = 7.5;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const d = Math.hypot(x - cx, y - cy);
        const ring = Math.floor(d) % 3;
        let color = ring === 0 ? shadeHex(base, 18) : shadeHex(base, 4);
        if (d > 6.7) color = shadeHex(base, -16);
        if (rng.chance(0.08)) color = shadeHex(base, -10);
        pixel(g, x, y, color);
      }
    }
    pixel(g, 7, 7, shadeHex(base, -40));
    pixel(g, 8, 8, shadeHex(base, -40));
    return c;
  }

  function genPlanks(rng, base) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, base);
    const dark = shadeHex(base, -26);
    const light = shadeHex(base, 16);
    for (let board = 0; board < 4; board++) {
      const y0 = board * 4;
      for (let x = 0; x < 16; x++) {
        for (let y = y0; y < y0 + 3; y++) {
          let tone = rng.pick([-6, 0, 0, 4, 8]);
          if (rng.chance(0.12)) tone -= 12;
          pixel(g, x, y, shadeHex(base, tone));
        }
      }
      rect(g, 0, y0 + 3, 16, 1, dark);
      if (board % 2 === 0) pixel(g, rng.int(3, 12), y0, dark);
      else pixel(g, rng.int(3, 12), y0 + 2, dark);
      line(g, rng.int(0, 6), y0, rng.int(8, 15), y0 + 2, light);
    }
    return c;
  }

  function genLeaves(rng, base) {
    const c = makeCanvas();
    const g = context(c);
    const dark = shadeHex(base, -30);
    const light = shadeHex(base, 26);
    const mid = shadeHex(base, 8);
    for (let i = 0; i < 52; i++) {
      const x = rng.int(-1, 15);
      const y = rng.int(-1, 15);
      const w = rng.int(1, 2);
      const h = rng.int(1, 2);
      const color = rng.pick([base, base, mid, dark, light]);
      rect(g, x, y, w, h, color);
    }
    /* agujeros */
    for (let i = 0; i < 14; i++) {
      g.clearRect(rng.int(1, 14), rng.int(1, 14), 1, 1);
    }
    for (let i = 0; i < 10; i++) {
      pixel(g, rng.int(0, 15), rng.int(0, 15), '#3d5f2b');
    }
    return c;
  }

  function genOre(rng, oreColor, darkColor, lightColor) {
    const c = genStone(rng);
    const g = context(c);
    const blobs = rng.int(3, 5);
    for (let i = 0; i < blobs; i++) {
      const x = rng.int(1, 12);
      const y = rng.int(1, 12);
      const w = rng.int(2, 4);
      const h = rng.int(2, 3);
      for (let yy = 0; yy < h; yy++) {
        for (let xx = 0; xx < w; xx++) {
          if (xx === 0 || yy === 0) pixel(g, x + xx, y + yy, lightColor);
          else pixel(g, x + xx, y + yy, oreColor);
        }
      }
      pixel(g, x + w - 1, y + h - 1, darkColor);
    }
    return c;
  }

  function genWool(rng, base) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, base);
    bgNoise(g, rng, [shadeHex(base, -12), shadeHex(base, 10), shadeHex(base, -6), base], 0.9);
    for (let i = 0; i < 16; i++) {
      const x = rng.int(0, 15);
      const y = rng.int(0, 15);
      pixel(g, x, y, shadeHex(base, rng.chance(0.5) ? -20 : 18));
    }
    return c;
  }

  function genPlantGrass(rng) {
    const c = makeCanvas();
    const g = context(c);
    const colors = ['#5f9a3d', '#74ad4e', '#4d8232', '#8bc466'];
    for (let i = 0; i < 9; i++) {
      const x = rng.int(2, 13);
      const h = rng.int(5, 11);
      const curve = rng.int(-2, 2);
      line(g, x, 15, x + curve, 15 - h, rng.pick(colors));
      if (rng.chance(0.5)) line(g, x, 15, x + curve + 1, 15 - h + 2, rng.pick(colors));
    }
    return c;
  }

  function genFern(rng) {
    const c = makeCanvas();
    const g = context(c);
    const green = ['#4f8a3f', '#67a353', '#3c6e31'];
    for (let stem = 0; stem < 3; stem++) {
      const x = 4 + stem * 4;
      line(g, x, 15, x + rng.int(-1, 1), 5, rng.pick(green));
      for (let i = 0; i < 5; i++) {
        const y = 13 - i * 2;
        const w = 3 - Math.floor(i / 2);
        line(g, x - w, y, x, y - 1, rng.pick(green));
        line(g, x, y - 1, x + w, y - 2, rng.pick(green));
      }
    }
    return c;
  }

  function genFlower(rng, petal, center = '#f7d046', stem = '#4e8a36') {
    const c = makeCanvas();
    const g = context(c);
    const x = 8;
    line(g, x, 15, x, 7, stem);
    line(g, x - 1, 12, x - 3, 10, stem);
    line(g, x + 1, 11, x + 3, 9, stem);
    /* hojas */
    pixel(g, x - 3, 10, '#69a84a');
    pixel(g, x + 3, 8, '#69a84a');
    /* pétalos */
    const shape = rng.pick([
      [[0, -2], [-2, -1], [2, -1], [-1, 0], [1, 0], [0, 0]],
      [[0, -3], [-2, -2], [2, -2], [-1, -1], [1, -1], [0, 0]],
      [[-1, -2], [0, -2], [1, -2], [-2, -1], [2, -1], [0, -1], [0, 0]]
    ]);
    for (const [dx, dy] of shape) {
      pixel(g, x + dx, 6 + dy, petal);
    }
    pixel(g, x, 6, center);
    if (rng.chance(0.5)) pixel(g, x - 1, 5, shadeHex(petal, 20));
    return c;
  }

  function genDeadBush(rng) {
    const c = makeCanvas();
    const g = context(c);
    const brown = ['#6d5334', '#7d6240', '#5c462a'];
    for (let i = 0; i < 8; i++) {
      const x = rng.int(2, 13);
      line(g, x, 15, x + rng.int(-3, 3), rng.int(4, 10), rng.pick(brown));
    }
    for (let i = 0; i < 10; i++) {
      pixel(g, rng.int(2, 13), rng.int(4, 14), rng.pick(brown));
    }
    return c;
  }

  function genSapling(rng, leafColor) {
    const c = makeCanvas();
    const g = context(c);
    const stem = '#5a4327';
    line(g, 8, 15, 8, 8, stem);
    line(g, 8, 12, 6, 10, stem);
    line(g, 8, 11, 10, 9, stem);
    for (let i = 0; i < 10; i++) {
      const x = 8 + rng.int(-3, 3);
      const y = 6 + rng.int(-3, 3);
      rect(g, x, y, 2, 1, rng.pick([leafColor, shadeHex(leafColor, -20), shadeHex(leafColor, 20)]));
    }
    return c;
  }

  function genCactus(rng, mode) {
    const c = makeCanvas();
    const g = context(c);
    if (mode === 'top') {
      fill(g, '#3d7a34');
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
          if (d < 5) pixel(g, x, y, rng.chance(0.15) ? '#4f9142' : '#3f7d35');
          if (d < 2) pixel(g, x, y, '#2f6129');
        }
      }
      rect(g, 7, 7, 2, 2, '#8fbf6a');
    } else if (mode === 'bottom') {
      fill(g, '#2f5e27');
      bgNoise(g, rng, ['#396d2f', '#285222'], 0.7);
    } else {
      fill(g, '#3c7a33');
      for (let x = 0; x < 16; x += 4) {
        rect(g, x, 0, 1, 16, '#2b5d24');
        rect(g, x + 2, 0, 1, 16, '#4b8b3d');
      }
      for (let i = 0; i < 12; i++) {
        const x = rng.int(0, 15);
        const y = rng.int(0, 15);
        pixel(g, x, y, rng.chance(0.5) ? '#d4e6b2' : '#1f4c1c');
      }
    }
    return c;
  }

  function genCraftingTop(rng) {
    const c = genPlanks(rng, '#9c6b3f');
    const g = context(c);
    rect(g, 0, 0, 16, 1, '#5b3b22');
    rect(g, 0, 15, 16, 1, '#5b3b22');
    rect(g, 0, 0, 1, 16, '#5b3b22');
    rect(g, 15, 0, 1, 16, '#5b3b22');
    rect(g, 2, 2, 12, 12, '#6e4a2b');
    for (let i = 0; i < 3; i++) {
      rect(g, 3 + i * 4, 3, 1, 10, '#46301d');
      rect(g, 3, 3 + i * 4, 10, 1, '#46301d');
    }
    pixel(g, 4, 4, '#d9b06b');
    pixel(g, 11, 11, '#d9b06b');
    return c;
  }

  function genCraftingSide(rng, front = false) {
    const c = genPlanks(rng, '#9c6b3f');
    const g = context(c);
    rect(g, 0, 0, 16, 2, '#5b3b22');
    rect(g, 0, 14, 16, 2, '#5b3b22');
    if (front) {
      rect(g, 2, 3, 12, 9, '#6e4a2b');
      rect(g, 2, 3, 12, 1, '#4b321f');
      /* sierra */
      line(g, 4, 10, 11, 5, '#bfc4c7');
      for (let i = 0; i < 4; i++) pixel(g, 4 + i * 2, 9 - i, '#e5e8e9');
      line(g, 10, 5, 12, 8, '#7a4e2d');
    } else {
      rect(g, 2, 3, 12, 9, '#7c5332');
      rect(g, 3, 4, 10, 7, '#a57648');
      pixel(g, 4, 5, '#d6a366');
      pixel(g, 11, 10, '#5b3b22');
    }
    return c;
  }

  function genFurnace(rng, mode) {
    const base = mode === 'front' ? genStone(rng) : genStone(rng);
    const g = context(base);
    if (mode === 'top') {
      rect(g, 2, 2, 12, 12, '#6b6b6b');
      rect(g, 5, 5, 6, 6, '#3e3e3e');
      for (let i = 0; i < 3; i++) rect(g, 5, 6 + i * 2, 6, 1, '#8b8b8b');
      return base;
    }
    if (mode === 'side') {
      rect(g, 1, 1, 14, 14, '#777777');
      rect(g, 2, 2, 5, 5, '#939393');
      rect(g, 9, 2, 5, 5, '#939393');
      rect(g, 2, 9, 5, 5, '#939393');
      rect(g, 9, 9, 5, 5, '#939393');
      return base;
    }
    /* frontal */
    rect(g, 1, 1, 14, 14, '#6f6f6f');
    rect(g, 2, 2, 12, 3, '#858585');
    rect(g, 3, 6, 10, 8, '#2c2c2c');
    rect(g, 4, 7, 8, 6, '#1a1a1a');
    rect(g, 4, 12, 8, 1, '#4a4a4a');
    for (let i = 0; i < 3; i++) rect(g, 5 + i * 3, 8, 1, 5, '#5e5e5e');
    if (mode === 'lit') {
      rect(g, 4, 11, 8, 2, '#ff9b2f');
      rect(g, 5, 10, 6, 1, '#ffd15c');
      pixel(g, 7, 9, '#fff1a8');
      pixel(g, 9, 12, '#e55a1a');
    }
    return base;
  }

  function genTorch(rng) {
    const c = makeCanvas();
    const g = context(c);
    /* palo */
    rect(g, 7, 7, 2, 9, '#6b4a2b');
    rect(g, 7, 7, 1, 9, '#8a633b');
    /* llama */
    rect(g, 6, 3, 4, 4, '#ff9b2f');
    rect(g, 7, 2, 2, 2, '#ffd15c');
    rect(g, 7, 4, 1, 2, '#fff2b0');
    pixel(g, 6, 5, '#e45a19');
    pixel(g, 9, 4, '#e45a19');
    return c;
  }

  function genBricks(rng) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#b5b0a8');
    for (let row = 0; row < 4; row++) {
      for (let col = -1; col < 3; col++) {
        const x = col * 8 + (row % 2 ? 4 : 0);
        const y = row * 4;
        const color = rng.pick(['#9e4b3d', '#a95644', '#8e4136', '#b8654e']);
        rect(g, x + 1, y + 1, 6, 2, color);
        rect(g, x + 1, y + 1, 5, 1, shadeHex(color, 14));
        rect(g, x + 6, y + 2, 1, 1, shadeHex(color, -20));
      }
    }
    return c;
  }

  function genStoneBricks(rng) {
    const c = genStone(rng);
    const g = context(c);
    fill(g, '#7a7a7a');
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 2; col++) {
        const x = col * 8 + (row % 2 ? 4 : 0);
        const y = row * 4;
        rect(g, x + 1, y + 1, 6, 2, rng.pick(['#8f8f8f', '#888888', '#969696']));
        rect(g, x + 1, y + 1, 5, 1, '#a5a5a5');
      }
    }
    return c;
  }

  function genBookshelf(rng) {
    const c = genPlanks(rng, '#9c6b3f');
    const g = context(c);
    rect(g, 0, 0, 16, 2, '#5b3b22');
    rect(g, 0, 7, 16, 2, '#5b3b22');
    rect(g, 0, 14, 16, 2, '#5b3b22');
    rect(g, 2, 2, 12, 5, '#4a321e');
    rect(g, 2, 9, 12, 5, '#4a321e');
    const colors = ['#b54b4b', '#4b72b5', '#d1b34a', '#4f9c5a', '#8a5ba8', '#c47a3d'];
    for (let shelf = 0; shelf < 2; shelf++) {
      let x = 3;
      while (x < 13) {
        const w = rng.int(1, 2);
        const h = rng.int(3, 5);
        const cc = rng.pick(colors);
        rect(g, x, 3 + shelf * 7 + (4 - h), w, h, cc);
        rect(g, x, 3 + shelf * 7 + (4 - h), w, 1, shadeHex(cc, 20));
        x += w + 1;
      }
    }
    return c;
  }

  function genObsidian(rng) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#17101f');
    bgNoise(g, rng, ['#22162e', '#120b19', '#2b1a3b', '#1c1127'], 0.95);
    for (let i = 0; i < 12; i++) {
      pixel(g, rng.int(0, 15), rng.int(0, 15), rng.chance(0.5) ? '#5b3b7a' : '#3a2750');
    }
    for (let i = 0; i < 4; i++) {
      line(g, rng.int(0, 15), rng.int(0, 15), rng.int(0, 15), rng.int(0, 15), '#2e1c40');
    }
    return c;
  }

  function genGlowstone(rng) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#7b5a2a');
    bgNoise(g, rng, ['#9c7534', '#6b4b24', '#b58a3f'], 0.9);
    for (let i = 0; i < 16; i++) {
      const x = rng.int(0, 14);
      const y = rng.int(0, 14);
      const w = rng.int(1, 3);
      rect(g, x, y, w, w, rng.pick(['#ffdf7e', '#ffc94d', '#fff2b0', '#e8a93b']));
    }
    return c;
  }

  function genSeaLantern(rng) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#8fd8d2');
    rect(g, 0, 0, 16, 2, '#b9eee8');
    rect(g, 0, 14, 16, 2, '#b9eee8');
    rect(g, 0, 0, 2, 16, '#b9eee8');
    rect(g, 14, 0, 2, 16, '#b9eee8');
    rect(g, 3, 3, 10, 10, '#6fc3bd');
    rect(g, 5, 5, 6, 6, '#d6fbf6');
    for (let i = 0; i < 10; i++) {
      pixel(g, rng.int(3, 12), rng.int(3, 12), rng.chance(0.5) ? '#ffffff' : '#4aa9a3');
    }
    return c;
  }

  function genTnt(rng, mode) {
    const c = makeCanvas();
    const g = context(c);
    if (mode === 'top') {
      fill(g, '#b33a2f');
      bgNoise(g, rng, ['#c44b3b', '#a63227'], 0.6);
      rect(g, 6, 6, 4, 4, '#5c3a22');
      rect(g, 7, 7, 2, 2, '#2f2117');
      line(g, 8, 6, 10, 2, '#d7c47b');
      return c;
    }
    if (mode === 'bottom') {
      fill(g, '#8e2b23');
      bgNoise(g, rng, ['#a63a2e', '#7c251e'], 0.7);
      return c;
    }
    fill(g, '#b7382d');
    bgNoise(g, rng, ['#c94b3c', '#a52e24', '#cf5646'], 0.8);
    rect(g, 0, 5, 16, 5, '#e7e2d2');
    rect(g, 0, 5, 16, 1, '#ffffff');
    rect(g, 0, 9, 16, 1, '#b7b2a3');
    /* letras TNT */
    const black = '#2b1c18';
    rect(g, 2, 7, 3, 1, black);
    rect(g, 3, 7, 1, 3, black);
    rect(g, 6, 7, 3, 1, black);
    line(g, 6, 8, 5, 9, black);
    line(g, 8, 8, 9, 9, black);
    rect(g, 9, 8, 1, 2, black);
    rect(g, 11, 7, 3, 1, black);
    rect(g, 12, 7, 1, 3, black);
    return c;
  }

  function genPumpkin(rng, mode) {
    const c = makeCanvas();
    const g = context(c);
    if (mode === 'top') {
      fill(g, '#c9771e');
      bgNoise(g, rng, ['#d98a2b', '#b96a19'], 0.6);
      rect(g, 6, 6, 4, 4, '#5d7d2b');
      rect(g, 7, 5, 2, 2, '#3d5c1d');
      line(g, 4, 8, 12, 8, '#a85b15');
      line(g, 8, 3, 8, 13, '#a85b15');
      return c;
    }
    fill(g, '#d07c21');
    for (let x = 0; x < 16; x += 4) {
      rect(g, x, 0, 1, 16, '#a95c15');
      rect(g, x + 2, 0, 1, 16, '#e29435');
    }
    bgNoise(g, rng, ['#d58025', '#c9721c', '#dd8a2b'], 0.5);
    if (mode === 'carved' || mode === 'jack') {
      const eye = mode === 'jack' ? '#ffd76a' : '#3a240f';
      const mouth = mode === 'jack' ? '#ffc84d' : '#3a240f';
      rect(g, 3, 4, 3, 2, eye);
      rect(g, 10, 4, 3, 2, eye);
      rect(g, 3, 5, 1, 1, '#5a3713');
      rect(g, 12, 5, 1, 1, '#5a3713');
      rect(g, 5, 9, 6, 1, mouth);
      rect(g, 5, 10, 2, 1, mouth);
      rect(g, 9, 10, 2, 1, mouth);
      pixel(g, 7, 10, mouth);
      if (mode === 'jack') {
        pixel(g, 4, 4, '#fff4b5');
        pixel(g, 11, 4, '#fff4b5');
      }
    }
    return c;
  }

  function genWoolBlock(rng, color) {
    return genWool(rng, color);
  }

  function genGlass(rng) {
    const c = makeCanvas();
    const g = context(c);
    g.clearRect(0, 0, 16, 16);
    rect(g, 0, 0, 16, 1, '#c8eff7');
    rect(g, 0, 15, 16, 1, '#a8d5e2');
    rect(g, 0, 0, 1, 16, '#c8eff7');
    rect(g, 15, 0, 1, 16, '#a8d5e2');
    pixel(g, 1, 1, '#ffffff');
    pixel(g, 2, 2, '#dff8fc');
    line(g, 3, 3, 7, 7, '#e7fbff');
    line(g, 9, 8, 12, 11, '#bfe5ec');
    pixel(g, 13, 4, '#ffffff');
    return c;
  }

  function genWaterFrame(frame) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#3c70c8');
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const wave = Math.sin((x + y * 0.45 + frame * 0.65) * 0.8) * 0.5 +
                     Math.sin((x * 0.35 - y + frame * 0.35) * 1.2) * 0.25;
        let col = '#3c70c8';
        if (wave > 0.45) col = '#5a8ddd';
        else if (wave > 0.15) col = '#487fd4';
        else if (wave < -0.55) col = '#2e5cad';
        pixel(g, x, y, col);
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = (i * 5 + frame * 2) % 16;
      const y = (i * 7 + frame) % 16;
      pixel(g, x, y, '#9cc0f5');
    }
    return c;
  }

  function genLavaFrame(frame) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#c34119');
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const v = Math.sin((x * 0.8 + y * 0.45 + frame * 0.9)) +
                  Math.sin((x * 0.3 - y * 0.9 - frame * 0.6));
        let col = '#c34119';
        if (v > 1.0) col = '#ff8a1e';
        else if (v > 0.3) col = '#e75b1a';
        else if (v < -1.0) col = '#8e2811';
        pixel(g, x, y, col);
      }
    }
    for (let i = 0; i < 8; i++) {
      const x = (i * 3 + frame) % 16;
      const y = (i * 5 + frame * 2) % 16;
      pixel(g, x, y, '#ffd15c');
    }
    return c;
  }

  function genCracks(stage) {
    const c = makeCanvas();
    const g = context(c);
    g.clearRect(0, 0, 16, 16);
    const rng = seeded(1700 + stage);
    const lines = 1 + stage;
    for (let i = 0; i < lines; i++) {
      let x = rng.int(2, 13);
      let y = rng.int(2, 13);
      const steps = 2 + Math.floor(stage * 1.2);
      for (let s = 0; s < steps; s++) {
        const nx = U.clamp(x + rng.int(-2, 2), 0, 15);
        const ny = U.clamp(y + rng.int(-2, 2), 0, 15);
        line(g, x, y, nx, ny, stage > 6 ? '#353535' : '#4a4a4a');
        if (stage > 3) pixel(g, nx, ny, '#6b6b6b');
        x = nx;
        y = ny;
      }
    }
    if (stage >= 8) {
      for (let i = 0; i < 8; i++) {
        line(g, rng.int(0, 15), rng.int(0, 15), rng.int(0, 15), rng.int(0, 15), '#2e2e2e');
      }
    }
    return c;
  }

  /* -------------------------------------------------------------------------
   * Objetos: píxeles y plantillas
   * -----------------------------------------------------------------------*/
  const TOOL_PALETTES = {
    wooden: ['#8a5a32', '#b07b47', '#5b3a20'],
    copper: ['#b46a3c', '#e08a55', '#7d4127'],
    stone: ['#777777', '#9d9d9d', '#4d4d4d'],
    iron: ['#c7cdd1', '#eef1f3', '#7d858b'],
    golden: ['#e0b62f', '#ffe27a', '#98751a'],
    diamond: ['#38c7bd', '#8ff8ef', '#1d827d']
  };

  function drawTool(g, type, palette) {
    const [base, light, dark] = palette;
    const handle = ['#6f4a2a', '#9a6b42', '#4a2f1a'];
    if (type === 'sword') {
      line(g, 4, 12, 11, 5, base);
      line(g, 5, 12, 12, 5, light);
      line(g, 4, 13, 10, 6, dark);
      line(g, 2, 10, 5, 13, '#b08b4b');
      line(g, 2, 13, 4, 13, '#6f4a2a');
      line(g, 3, 14, 4, 13, '#6f4a2a');
      pixel(g, 12, 4, light);
      return;
    }
    if (type === 'pickaxe') {
      line(g, 4, 13, 10, 6, handle[0]);
      line(g, 5, 13, 11, 6, handle[1]);
      /* cabeza curva */
      pixel(g, 5, 5, base); pixel(g, 6, 4, light); pixel(g, 7, 4, light);
      pixel(g, 8, 4, base); pixel(g, 9, 4, base); pixel(g, 10, 4, light);
      pixel(g, 11, 5, base); pixel(g, 12, 6, dark);
      pixel(g, 4, 6, dark);
      pixel(g, 6, 5, base); pixel(g, 9, 5, light);
      pixel(g, 11, 6, base); pixel(g, 12, 7, dark);
      pixel(g, 3, 7, dark);
      return;
    }
    if (type === 'axe') {
      line(g, 4, 13, 10, 6, handle[0]);
      line(g, 5, 13, 11, 6, handle[1]);
      rect(g, 8, 4, 4, 5, base);
      rect(g, 9, 5, 3, 3, light);
      pixel(g, 12, 5, dark);
      pixel(g, 12, 6, dark);
      rect(g, 8, 4, 1, 5, dark);
      pixel(g, 7, 5, base);
      pixel(g, 7, 6, dark);
      return;
    }
    if (type === 'shovel') {
      line(g, 4, 13, 9, 8, handle[0]);
      line(g, 5, 13, 10, 8, handle[1]);
      rect(g, 8, 3, 5, 5, base);
      rect(g, 9, 4, 3, 3, light);
      pixel(g, 8, 3, light);
      pixel(g, 12, 7, dark);
      pixel(g, 8, 7, dark);
      return;
    }
  }

  function genToolItem(rng, material, type) {
    const c = makeCanvas();
    const g = context(c);
    drawTool(g, type, TOOL_PALETTES[material]);
    /* pequeñas motas de luz */
    pixel(g, rng.int(4, 11), rng.int(4, 11), '#ffffff33');
    return c;
  }

  function genStick(rng) {
    const c = makeCanvas();
    const g = context(c);
    line(g, 4, 13, 11, 4, '#6f4a2a');
    line(g, 5, 13, 12, 4, '#9a6b42');
    pixel(g, 4, 14, '#4a2f1a');
    pixel(g, 12, 3, '#c49463');
    return c;
  }

  function genCoal(rng, charcoal = false) {
    const c = makeCanvas();
    const g = context(c);
    const base = charcoal ? '#3f3f3f' : '#242424';
    const dark = charcoal ? '#252525' : '#111111';
    const light = charcoal ? '#666666' : '#494949';
    for (let i = 0; i < 8; i++) {
      const x = rng.int(4, 10);
      const y = rng.int(4, 10);
      rect(g, x, y, rng.int(2, 4), rng.int(2, 3), rng.chance(0.5) ? base : dark);
    }
    for (let i = 0; i < 5; i++) pixel(g, rng.int(4, 11), rng.int(4, 11), light);
    return c;
  }

  function genIngot(rng, base, light, dark) {
    const c = makeCanvas();
    const g = context(c);
    const pts = [[4, 6], [11, 5], [13, 9], [6, 11]];
    for (let y = 4; y < 12; y++) {
      for (let x = 3; x < 13; x++) {
        /* trapecio */
        if (x >= 4 + Math.max(0, y - 9) && x <= 12 - Math.max(0, 7 - y)) {
          if (y < 7) pixel(g, x, y, light);
          else pixel(g, x, y, base);
        }
      }
    }
    line(g, 5, 8, 11, 7, light);
    line(g, 5, 10, 11, 9, dark);
    pixel(g, 6, 7, '#ffffff');
    return c;
  }

  function genDiamondItem(rng) {
    const c = makeCanvas();
    const g = context(c);
    const shape = [
      '...##...',
      '..#++#..',
      '.#++++#.',
      '#++**++#',
      '.#++++#.',
      '..#++#..',
      '...##...'
    ];
    for (let y = 0; y < shape.length; y++) {
      for (let x = 0; x < shape[y].length; x++) {
        const ch = shape[y][x];
        if (ch === '.') continue;
        const col = ch === '#' ? '#1d827d' : ch === '+' ? '#38c7bd' : '#b9fff9';
        pixel(g, x + 4, y + 4, col);
      }
    }
    pixel(g, 8, 6, '#ffffff');
    pixel(g, 7, 7, '#ffffff');
    return c;
  }

  function genRedstone(rng) {
    const c = makeCanvas();
    const g = context(c);
    for (let i = 0; i < 30; i++) {
      const x = rng.int(3, 12);
      const y = rng.int(3, 12);
      pixel(g, x, y, rng.pick(['#c92828', '#e33a3a', '#8e1414', '#ff7070']));
    }
    return c;
  }

  function genClayBall(rng) {
    const c = makeCanvas();
    const g = context(c);
    for (let y = 4; y < 12; y++) {
      for (let x = 4; x < 12; x++) {
        if (Math.hypot(x - 7.5, y - 7.5) < 4.1) {
          pixel(g, x, y, rng.chance(0.2) ? '#9aa8b3' : '#b8c4cc');
        }
      }
    }
    pixel(g, 6, 6, '#dce6ec');
    pixel(g, 9, 9, '#8996a1');
    return c;
  }

  function genBrickItem(rng) {
    const c = makeCanvas();
    const g = context(c);
    rect(g, 3, 6, 10, 5, '#9e4b3d');
    rect(g, 3, 6, 10, 1, '#c26a58');
    rect(g, 3, 10, 10, 1, '#763329');
    rect(g, 11, 7, 2, 4, '#b65b4a');
    pixel(g, 4, 7, '#d9856f');
    return c;
  }

  function genApple(rng) {
    const c = makeCanvas();
    const g = context(c);
    for (let y = 4; y < 13; y++) {
      for (let x = 3; x < 13; x++) {
        const d = Math.hypot((x - 8) / 1.1, y - 8.5);
        if (d < 4.4) pixel(g, x, y, d > 3.5 ? '#8f1f22' : '#c92f34');
      }
    }
    pixel(g, 6, 6, '#ff8b8e');
    pixel(g, 7, 6, '#ffb3b5');
    line(g, 8, 4, 9, 2, '#5a4327');
    pixel(g, 10, 3, '#4f9c3d');
    pixel(g, 11, 3, '#74ba57');
    return c;
  }

  function genMeat(rng, cooked = false) {
    const c = makeCanvas();
    const g = context(c);
    const base = cooked ? '#8a4a2a' : '#d76b72';
    const light = cooked ? '#b06b42' : '#f28e94';
    const dark = cooked ? '#5e2f1b' : '#a8444d';
    for (let y = 5; y < 12; y++) {
      for (let x = 3; x < 13; x++) {
        if (Math.hypot((x - 8) / 1.2, (y - 8.5) / 0.8) < 4.2) {
          pixel(g, x, y, rng.chance(0.2) ? light : base);
        }
      }
    }
    line(g, 5, 9, 10, 7, light);
    line(g, 6, 10, 9, 9, dark);
    if (!cooked) {
      /* hueso */
      rect(g, 11, 8, 2, 2, '#eee6cf');
      pixel(g, 12, 10, '#c9bfa8');
    }
    return c;
  }

  function genPoultry(rng, cooked = false, rabbit = false) {
    const c = makeCanvas();
    const g = context(c);
    const base = cooked ? (rabbit ? '#9b5a36' : '#b06a3a') : (rabbit ? '#b9575a' : '#e99b8f');
    const light = cooked ? '#c88556' : (rabbit ? '#d97b7d' : '#ffc0b1');
    const dark = cooked ? '#6a371e' : (rabbit ? '#8a373d' : '#b65e5f');
    for (let y = 4; y < 13; y++) {
      for (let x = 3; x < 13; x++) {
        const d = Math.hypot((x - 8) / 1.15, (y - 8.5) / 0.9);
        if (d < 4.0) pixel(g, x, y, rng.chance(0.18) ? light : base);
      }
    }
    line(g, 4, 9, 11, 8, light);
    line(g, 5, 10, 9, 10, dark);
    if (!rabbit) {
      rect(g, 11, 5, 2, 2, '#f2e9d1');
      rect(g, 11, 5, 1, 1, '#fff8e6');
      rect(g, 12, 8, 2, 2, '#e7ddc5');
    } else {
      pixel(g, 5, 6, '#f2c6be');
      pixel(g, 6, 6, '#d99c94');
    }
    return c;
  }

  function genFeather(rng) {
    const c = makeCanvas();
    const g = context(c);
    line(g, 4, 13, 11, 3, '#c8d0d8');
    line(g, 5, 13, 12, 3, '#f4f8fb');
    for (let i = 0; i < 5; i++) {
      const x = 5 + i;
      const y = 11 - i;
      line(g, x - 2, y, x, y - 2, i % 2 ? '#e7eef4' : '#ffffff');
      line(g, x, y - 2, x + 2, y - 3, '#c8d7e2');
    }
    pixel(g, 4, 13, '#8d9ca9');
    pixel(g, 11, 3, '#ffffff');
    return c;
  }

  function genBone(rng) {
    const c = makeCanvas();
    const g = context(c);
    for (let i = 0; i < 9; i++) {
      const x = 4 + i;
      const y = 12 - Math.floor(i * 0.9);
      pixel(g, x, y, '#e9e5d5');
      pixel(g, x, y + 1, '#cfcbbd');
    }
    rect(g, 3, 11, 3, 3, '#f5f1e2');
    rect(g, 4, 13, 2, 2, '#d7d2c3');
    rect(g, 10, 2, 3, 3, '#fffdf0');
    rect(g, 11, 1, 2, 2, '#d7d2c3');
    pixel(g, 3, 11, '#ffffff');
    return c;
  }

  function genGunpowder(rng) {
    const c = makeCanvas();
    const g = context(c);
    for (let i = 0; i < 34; i++) {
      const x = rng.int(3, 12);
      const y = rng.int(3, 12);
      pixel(g, x, y, rng.pick(['#4d4d4d', '#6b6b6b', '#8a8a8a', '#333333', '#9e9e9e']));
    }
    for (let i = 0; i < 8; i++) {
      pixel(g, rng.int(2, 13), rng.int(2, 13), '#b5b5b5');
    }
    return c;
  }

  function genString(rng) {
    const c = makeCanvas();
    const g = context(c);
    const white = '#e5e8e6';
    const gray = '#b9c0bd';
    for (let i = 0; i < 3; i++) {
      const y = 4 + i * 3;
      line(g, 3, y, 7, y + 3, white);
      line(g, 7, y + 3, 12, y - 1, white);
      line(g, 12, y - 1, 9, y + 5, gray);
    }
    line(g, 4, 14, 12, 2, '#f4f7f5');
    pixel(g, 4, 14, '#8e9995');
    return c;
  }

  /* -------------------------------------------------------------------------
   * Generador principal por nombre de tile
   * -----------------------------------------------------------------------*/
  function generateTile(name) {
    const rng = seeded(U.hashString('tile:' + name));
    switch (name) {
      case 'stone': return genStone(rng);
      case 'cobblestone': return genCobblestone(rng);
      case 'mossy_cobblestone': return genCobblestone(rng, '#7e8a76', true);
      case 'dirt': return genDirt(rng);
      case 'grass_block_top': return genGrassTop(rng);
      case 'grass_block_side': return genGrassSide(rng);
      case 'sand': return genSand(rng);
      case 'sandstone': return genSandstone(rng, 'side');
      case 'sandstone_top': return genSandstone(rng, 'top');
      case 'sandstone_bottom': return genSandstone(rng, 'bottom');
      case 'gravel': return genGravel(rng);
      case 'bedrock': {
        const c = genStone(rng, '#4a4a4a');
        const g = context(c);
        for (let i = 0; i < 20; i++) {
          rect(g, rng.int(0, 14), rng.int(0, 14), rng.int(1, 3), rng.int(1, 3), rng.pick(['#5d5d5d', '#383838', '#777777']));
        }
        return c;
      }
      case 'clay': {
        const c = makeCanvas();
        const g = context(c);
        fill(g, '#aab7bf');
        bgNoise(g, rng, ['#b5c1c8', '#9eabb4', '#c2ccd2', '#8f9da7'], 0.7);
        return c;
      }
      case 'snow': {
        const c = makeCanvas();
        const g = context(c);
        fill(g, '#f1f6f7');
        bgNoise(g, rng, ['#e5eef1', '#ffffff', '#d9e6ea', '#f7fbfc'], 0.8);
        for (let i = 0; i < 10; i++) pixel(g, rng.int(0, 15), rng.int(0, 15), '#c8dce4');
        return c;
      }
      case 'ice': {
        const c = makeCanvas();
        const g = context(c);
        fill(g, '#a5d6ed');
        bgNoise(g, rng, ['#b7e2f4', '#96c9e2', '#c9edf9'], 0.6);
        for (let i = 0; i < 5; i++) {
          line(g, rng.int(0, 15), rng.int(0, 15), rng.int(0, 15), rng.int(0, 15), '#e1f7ff');
        }
        line(g, 3, 4, 8, 7, '#7fb4cf');
        return c;
      }
      case 'obsidian': return genObsidian(rng);
      case 'glowstone': return genGlowstone(rng);
      case 'netherrack': return genNetherrack(rng);
      case 'soul_sand': return genSoulSand(rng);
      case 'quartz_ore': return genQuartzOre(rng);
      case 'magma': return genMagma(rng);
      case 'nether_bricks': return genNetherBricks(rng);
      case 'nether_portal': return genNetherPortal(rng);
      case 'flint': return genFlint(rng);
      case 'flint_and_steel': return genFlintAndSteel(rng);
      case 'nether_brick': return genNetherBrickItem(rng);
      case 'quartz': return genQuartzItem(rng);
      case 'player_arm': return genPlayerArm(rng);
      case 'copper_ore': return genCopperOre(rng);
      case 'sugar_cane': return genSugarCane(rng);
      case 'red_mushroom': return genMushroom(rng, true);
      case 'brown_mushroom': return genMushroom(rng, false);
      case 'lantern': return genLantern(rng, false);
      case 'copper_lantern': return genLantern(rng, true);
      case 'soul_torch': return genTorchItem(rng, '#4d7dff', '#1c2d66');
      case 'copper_torch': return genTorchItem(rng, '#7bd65b', '#2d6b33');
      case 'raw_copper': return genRawCopper(rng);
      case 'copper_ingot': return genIngot(rng, '#b46a3c', '#e6a072', '#7d4127');
      case 'copper_nugget': return genNugget(rng, '#c97545');
      case 'iron_nugget': return genNugget(rng, '#c7cdd1');
      case 'gold_nugget': return genNugget(rng, '#e0b62f');
      case 'sugar': return genSugar(rng);
      case 'egg': return genEgg(rng);
      case 'potato': return genPotato(rng, false);
      case 'baked_potato': return genPotato(rng, true);
      case 'carrot': return genCarrot(rng, false);
      case 'golden_carrot': return genCarrot(rng, true);
      case 'pumpkin_pie': return genPie(rng);
      case 'bowl': return genBowl(rng);
      case 'mushroom_stew': return genStew(rng, false);
      case 'rabbit_stew': return genStew(rng, true);
      case 'golden_apple': return genGoldenApple(rng);
      case 'shears': return genShears(rng);
      case 'bucket': return genBucket(rng, null);
      case 'water_bucket': return genBucket(rng, '#3d8fd1');
      case 'lava_bucket': return genBucket(rng, '#e2641f');
      case 'milk_bucket': return genBucket(rng, '#f2efe6');
      case 'compass': return genCompass(rng);
      case 'clock': return genClock(rng);
      case 'sea_lantern': return genSeaLantern(rng);
      case 'glass': return genGlass(rng);
      case 'bricks': return genBricks(rng);
      case 'stone_bricks': return genStoneBricks(rng);
      case 'bookshelf': return genBookshelf(rng);
      case 'oak_log': return genLogSide(rng, '#6d4c2c');
      case 'oak_log_top': return genLogTop(rng, '#6d4c2c');
      case 'oak_planks': return genPlanks(rng, '#a67444');
      case 'oak_leaves': return genLeaves(rng, '#4e8f3e');
      case 'oak_sapling': return genSapling(rng, '#5ca04b');
      case 'birch_log': return genLogSide(rng, '#c9c3a8');
      case 'birch_log_top': return genLogTop(rng, '#c9c3a8');
      case 'birch_planks': return genPlanks(rng, '#c6b27f');
      case 'birch_leaves': return genLeaves(rng, '#81a44f');
      case 'birch_sapling': return genSapling(rng, '#81a44f');
      case 'spruce_log': return genLogSide(rng, '#4a3828');
      case 'spruce_log_top': return genLogTop(rng, '#4a3828');
      case 'spruce_planks': return genPlanks(rng, '#735433');
      case 'spruce_leaves': return genLeaves(rng, '#386d3a');
      case 'spruce_sapling': return genSapling(rng, '#386d3a');
      case 'coal_ore': return genOre(rng, '#262626', '#111111', '#4a4a4a');
      case 'iron_ore': return genOre(rng, '#c08464', '#8b5d44', '#e0ac8b');
      case 'gold_ore': return genOre(rng, '#e7bf37', '#a47f19', '#ffe27a');
      case 'diamond_ore': return genOre(rng, '#4fe0d0', '#1d827d', '#a5fff7');
      case 'redstone_ore': return genOre(rng, '#c92828', '#7e1212', '#ff6b6b');
      case 'coal_block': {
        const c = genStone(rng, '#2f2f2f');
        const g = context(c);
        for (let i = 0; i < 20; i++) rect(g, rng.int(0, 14), rng.int(0, 14), rng.int(1, 3), rng.int(1, 3), rng.pick(['#1a1a1a', '#454545', '#101010']));
        return c;
      }
      case 'iron_block': return genMetalBlock(rng, '#d0d4d7', '#f0f2f3', '#899096');
      case 'gold_block': return genMetalBlock(rng, '#e3b92f', '#ffe680', '#9d7a14');
      case 'diamond_block': return genMetalBlock(rng, '#3ec9c0', '#a8fff7', '#1c7d78');
      case 'water_still': return genWaterFrame(0);
      case 'lava_still': return genLavaFrame(0);
      case 'grass': return genPlantGrass(rng);
      case 'fern': return genFern(rng);
      case 'dandelion': return genFlower(rng, '#f2cf2f');
      case 'poppy': return genFlower(rng, '#d63a3a', '#3e1b11');
      case 'cornflower': return genFlower(rng, '#5b7ed9', '#e7d56b');
      case 'dead_bush': return genDeadBush(rng);
      case 'cactus_side': return genCactus(rng, 'side');
      case 'cactus_top': return genCactus(rng, 'top');
      case 'cactus_bottom': return genCactus(rng, 'bottom');
      case 'pumpkin_top': return genPumpkin(rng, 'top');
      case 'pumpkin_side': return genPumpkin(rng, 'side');
      case 'carved_pumpkin': return genPumpkin(rng, 'carved');
      case 'jack_o_lantern': return genPumpkin(rng, 'jack');
      case 'crafting_table_top': return genCraftingTop(rng);
      case 'crafting_table_side': return genCraftingSide(rng, false);
      case 'crafting_table_front': return genCraftingSide(rng, true);
      case 'furnace_top': return genFurnace(rng, 'top');
      case 'furnace_side': return genFurnace(rng, 'side');
      case 'furnace_front': return genFurnace(rng, 'front');
      case 'furnace_front_on': return genFurnace(rng, 'lit');
      case 'torch': return genTorch(rng);
      case 'white_wool': return genWoolBlock(rng, '#e9ecec');
      case 'red_wool': return genWoolBlock(rng, '#b33a3a');
      case 'blue_wool': return genWoolBlock(rng, '#3a5fa8');
      case 'yellow_wool': return genWoolBlock(rng, '#d9b83a');
      case 'green_wool': return genWoolBlock(rng, '#4b8a3e');
      case 'black_wool': return genWoolBlock(rng, '#2d2d2d');
      case 'tnt_side': return genTnt(rng, 'side');
      case 'tnt_top': return genTnt(rng, 'top');
      case 'tnt_bottom': return genTnt(rng, 'bottom');
      case 'stick': return genStick(rng);
      case 'coal': return genCoal(rng, false);
      case 'charcoal': return genCoal(rng, true);
      case 'iron_ingot': return genIngot(rng, '#c6ccd0', '#eef1f3', '#7e878d');
      case 'gold_ingot': return genIngot(rng, '#e0b62f', '#ffe27a', '#98751a');
      case 'diamond': return genDiamondItem(rng);
      case 'redstone': return genRedstone(rng);
      case 'clay_ball': return genClayBall(rng);
      case 'brick': return genBrickItem(rng);
      case 'apple': return genApple(rng);
      case 'porkchop': return genMeat(rng, false);
      case 'cooked_porkchop': return genMeat(rng, true);
      case 'beef': return genMeat(rng, false);
      case 'cooked_beef': return genMeat(rng, true);
      case 'mutton': return genMeat(rng, false);
      case 'cooked_mutton': return genMeat(rng, true);
      case 'chicken': return genPoultry(rng, false, false);
      case 'cooked_chicken': return genPoultry(rng, true, false);
      case 'rabbit': return genPoultry(rng, false, true);
      case 'cooked_rabbit': return genPoultry(rng, true, true);
      case 'feather': return genFeather(rng);
      case 'bone': return genBone(rng);
      case 'gunpowder': return genGunpowder(rng);
      case 'string': return genString(rng);
      default:
        if (name.endsWith('_pickaxe')) return genToolItem(rng, name.replace('_pickaxe', ''), 'pickaxe');
        if (name.endsWith('_axe')) return genToolItem(rng, name.replace('_axe', ''), 'axe');
        if (name.endsWith('_shovel')) return genToolItem(rng, name.replace('_shovel', ''), 'shovel');
        if (name.endsWith('_sword')) return genToolItem(rng, name.replace('_sword', ''), 'sword');
        if (name.startsWith('destroy_stage_')) return genCracks(Number(name.split('_').pop()) || 0);
        return genMissing(name, rng);
    }
  }

  function genMetalBlock(rng, base, light, dark) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, base);
    bgNoise(g, rng, [base, shadeHex(base, 10), shadeHex(base, -8)], 0.5);
    rect(g, 0, 0, 16, 2, light);
    rect(g, 0, 14, 16, 2, dark);
    rect(g, 1, 2, 1, 12, light);
    rect(g, 14, 2, 1, 12, dark);
    rect(g, 3, 3, 10, 10, shadeHex(base, -4));
    rect(g, 4, 4, 8, 1, light);
    rect(g, 4, 4, 1, 8, light);
    pixel(g, 6, 6, '#ffffff');
    pixel(g, 10, 10, dark);
    return c;
  }

  /* -------------------------------------------------------------------------
   * Nether
   * -----------------------------------------------------------------------*/
  function genNetherrack(rng) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#5c2525');
    bgNoise(g, rng, ['#4a1d1d', '#6b2b2b', '#7a3131', '#3e1717', '#692828'], 0.95);
    for (let i = 0; i < 12; i++) {
      const x = rng.int(1, 14);
      const y = rng.int(1, 14);
      pixel(g, x, y, rng.pick(['#351313', '#8a3a3a', '#421919']));
      if (rng.chance(0.5)) pixel(g, x, y + 1, '#321212');
    }
    for (let i = 0; i < 5; i++) {
      line(g, rng.int(0, 15), rng.int(0, 15), rng.int(0, 15), rng.int(0, 15), '#421919');
    }
    return c;
  }

  function genSoulSand(rng) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#6b4a35');
    bgNoise(g, rng, ['#5a3a2a', '#7d5a41', '#4c3024', '#88664b'], 0.9);
    /* Rostros atrapados en la arena */
    for (let i = 0; i < 3; i++) {
      const x = rng.int(2, 11);
      const y = rng.int(2, 11);
      pixel(g, x, y, '#2b1a12');
      pixel(g, x + 3, y, '#2b1a12');
      pixel(g, x + 1, y + 2, '#2b1a12');
      pixel(g, x + 2, y + 2, '#2b1a12');
      pixel(g, x + 1, y + 3, '#2b1a12');
    }
    return c;
  }

  function genQuartzOre(rng) {
    const c = genNetherrack(rng);
    const g = context(c);
    for (let i = 0; i < 5; i++) {
      const x = rng.int(1, 12);
      const y = rng.int(1, 12);
      pixel(g, x, y, '#f2eee2');
      pixel(g, x + 1, y, '#d8d3c7');
      pixel(g, x, y + 1, '#c7c1b5');
      if (rng.chance(0.7)) pixel(g, x + 1, y + 1, '#ffffff');
    }
    return c;
  }

  function genMagma(rng) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#2b1713');
    bgNoise(g, rng, ['#24110e', '#3a1d17', '#1c0c0a'], 0.9);
    for (let i = 0; i < 7; i++) {
      const x = rng.int(0, 15);
      const y = rng.int(0, 15);
      line(g, x, y, x + rng.int(-4, 4), y + rng.int(-4, 4), rng.pick(['#ff6a1a', '#ff8c2b']));
      pixel(g, U.clamp(x + 1, 0, 15), U.clamp(y + 1, 0, 15), '#ffd05a');
    }
    for (let i = 0; i < 6; i++) {
      pixel(g, rng.int(0, 15), rng.int(0, 15), '#5a2a1d');
    }
    return c;
  }

  function genNetherBricks(rng) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#241014');
    for (let row = 0; row < 4; row++) {
      const offset = row % 2 === 0 ? 0 : 4;
      for (let col = -1; col < 3; col++) {
        const x = col * 8 + offset;
        const y = row * 4;
        rect(g, x + 1, y + 1, 6, 3, rng.pick(['#4a1d24', '#55232a', '#3f171d']));
        rect(g, x + 1, y + 1, 6, 1, '#672b34');
        pixel(g, x + 2, y + 2, '#7a3540');
      }
    }
    return c;
  }

  function genNetherPortal(rng) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#4c0a77');
    for (let i = 0; i < 16; i++) {
      const v = rng.range(0, 1);
      const color = v < 0.45 ? '#68159b' : v < 0.82 ? '#9a32e0' : '#c86bff';
      line(g, i, 0, i + rng.int(-3, 3), 15, color);
    }
    for (let i = 0; i < 8; i++) {
      pixel(g, rng.int(0, 15), rng.int(0, 15), rng.pick(['#d99bff', '#b44cff', '#f0c8ff']));
    }
    return c;
  }

  function genCopperOre(rng) {
    const c = genStone(rng, '#7d7d7d');
    const g = context(c);
    for (let i = 0; i < 8; i++) {
      const x = rng.int(1, 12);
      const y = rng.int(1, 12);
      pixel(g, x, y, '#c97545');
      pixel(g, x + 1, y, '#e6a072');
      pixel(g, x, y + 1, '#8f4a2b');
    }
    return c;
  }

  function genSugarCane(rng) {
    const c = makeCanvas();
    const g = context(c);
    for (let x = 5; x <= 10; x += 2) {
      for (let y = 2; y < 16; y++) {
        pixel(g, x, y, rng.chance(0.2) ? '#5d9b3f' : '#77b84c');
        pixel(g, x + 1, y, '#3f712f');
      }
    }
    for (let i = 0; i < 4; i++) {
      const y = rng.int(5, 13);
      line(g, 4, y, 11, y - 2, '#a8d26b');
    }
    return c;
  }

  function genMushroom(rng, red) {
    const c = makeCanvas();
    const g = context(c);
    const cap = red ? '#c63b32' : '#9b7653';
    const light = red ? '#e66a5a' : '#b99168';
    const stem = '#e8dcc0';
    rect(g, 7, 8, 2, 6, stem);
    rect(g, 6, 13, 4, 1, '#c9b89b');
    rect(g, 4, 3, 8, 5, cap);
    rect(g, 5, 2, 6, 1, light);
    rect(g, 3, 5, 2, 2, cap);
    rect(g, 11, 5, 2, 2, cap);
    if (red) {
      pixel(g, 6, 4, '#f2e7d2');
      pixel(g, 9, 4, '#f2e7d2');
      pixel(g, 8, 6, '#f2e7d2');
    }
    return c;
  }

  function genLantern(rng, copper) {
    const c = makeCanvas();
    const g = context(c);
    const metal = copper ? '#b46a3c' : '#6f777c';
    const light = copper ? '#e6a072' : '#aeb6bb';
    rect(g, 6, 1, 4, 2, metal);
    rect(g, 4, 3, 8, 2, metal);
    rect(g, 5, 5, 6, 7, '#3b2a1c');
    rect(g, 6, 6, 4, 5, '#ffd36a');
    rect(g, 7, 7, 2, 3, '#fff2b0');
    rect(g, 3, 12, 10, 3, metal);
    rect(g, 4, 12, 8, 1, light);
    pixel(g, 3, 5, metal);
    pixel(g, 12, 5, metal);
    return c;
  }

  function genTorchItem(rng, flame, dark) {
    const c = makeCanvas();
    const g = context(c);
    rect(g, 7, 6, 2, 9, '#7a5a35');
    rect(g, 8, 6, 1, 9, '#5d4126');
    rect(g, 6, 4, 4, 3, flame);
    rect(g, 7, 3, 2, 1, '#ffffff');
    pixel(g, 6, 5, dark);
    return c;
  }

  function genRawCopper(rng) {
    const c = makeCanvas();
    const g = context(c);
    for (let i = 0; i < 7; i++) {
      const x = rng.int(3, 11);
      const y = rng.int(4, 12);
      rect(g, x, y, rng.int(2, 4), rng.int(2, 3), rng.pick(['#b8693b', '#d98c55', '#8a4a2a']));
    }
    return c;
  }

  function genNugget(rng, color) {
    const c = makeCanvas();
    const g = context(c);
    const dark = shadeHex(color, -35);
    const light = shadeHex(color, 35);
    rect(g, 6, 7, 5, 4, color);
    rect(g, 7, 6, 3, 2, light);
    rect(g, 6, 10, 5, 1, dark);
    pixel(g, 8, 8, '#ffffff');
    return c;
  }

  function genSugar(rng) {
    const c = makeCanvas();
    const g = context(c);
    for (let i = 0; i < 12; i++) {
      const x = rng.int(3, 12);
      const y = rng.int(3, 12);
      pixel(g, x, y, '#ffffff');
      pixel(g, x + 1, y, '#e8e8e8');
    }
    return c;
  }

  function genEgg(rng) {
    const c = makeCanvas();
    const g = context(c);
    for (let y = 4; y < 13; y++) {
      const r = y < 7 ? (y - 3) * 0.9 : (14 - y) * 0.9;
      for (let x = 8 - r; x <= 8 + r; x++) pixel(g, Math.round(x), y, '#f2ead6');
    }
    rect(g, 6, 6, 2, 2, '#ffffff');
    pixel(g, 10, 9, '#d6cbb3');
    return c;
  }

  function genPotato(rng, baked) {
    const c = makeCanvas();
    const g = context(c);
    const base = baked ? '#b0763d' : '#c9a15c';
    const dark = baked ? '#6f3f1d' : '#7d5a2e';
    const light = baked ? '#d69a58' : '#e1bf7d';
    /* Óvalo irregular: deja las esquinas transparentes para que el icono
     * se lea como una patata y no como un cuadrado. */
    for (let y = 4; y <= 12; y++) {
      const dy = (y - 8) / 4.3;
      const rx = Math.sqrt(Math.max(0, 1 - dy * dy)) * 4.3;
      for (let x = Math.floor(8 - rx); x <= Math.ceil(8 + rx); x++) {
        pixel(g, x, y, base);
      }
    }
    for (let x = 5; x <= 10; x++) pixel(g, x, 11, dark);
    for (const [x, y] of [[6, 6], [9, 7], [7, 9]]) pixel(g, x, y, dark);
    rect(g, 5, 5, 2, 1, light);
    pixel(g, 10, 10, dark);
    return c;
  }

  function genCarrot(rng, golden) {
    const c = makeCanvas();
    const g = context(c);
    const base = golden ? '#e8c43d' : '#e07a2f';
    const light = golden ? '#ffe67a' : '#f2a15b';
    const dark = golden ? '#a4841a' : '#9c451b';
    rect(g, 7, 4, 3, 10, base);
    rect(g, 8, 5, 1, 8, light);
    rect(g, 6, 13, 3, 1, dark);
    line(g, 8, 2, 5, 5, '#4d8f39');
    line(g, 8, 2, 11, 4, '#4d8f39');
    return c;
  }

  function genPie(rng) {
    const c = makeCanvas();
    const g = context(c);
    for (let y = 5; y < 13; y++) {
      const r = 6 - Math.abs(y - 9) * 0.4;
      for (let x = 8 - r; x <= 8 + r; x++) pixel(g, Math.round(x), y, '#d98a35');
    }
    rect(g, 3, 4, 10, 2, '#e8c06a');
    rect(g, 4, 12, 8, 2, '#b06a2c');
    for (let i = 0; i < 6; i++) pixel(g, rng.int(5, 10), rng.int(7, 10), '#f0b24a');
    return c;
  }

  function genBowl(rng) {
    const c = makeCanvas();
    const g = context(c);
    rect(g, 3, 7, 10, 2, '#8a5a32');
    rect(g, 4, 9, 8, 4, '#a06a3c');
    rect(g, 5, 12, 6, 2, '#6d4426');
    rect(g, 4, 7, 8, 1, '#b07b47');
    return c;
  }

  function genStew(rng, rabbit) {
    const c = genBowl(rng);
    const g = context(c);
    rect(g, 4, 6, 8, 3, rabbit ? '#8b5a36' : '#8c7a5a');
    for (let i = 0; i < 8; i++) {
      pixel(g, rng.int(4, 11), rng.int(6, 8),
        rabbit ? rng.pick(['#d69a58', '#e07a2f', '#6f9a45']) : rng.pick(['#c9a15c', '#e8dcc0', '#9b7653']));
    }
    return c;
  }

  function genGoldenApple(rng) {
    const c = makeCanvas();
    const g = context(c);
    for (let y = 4; y < 13; y++) {
      for (let x = 4; x < 12; x++) {
        if (Math.hypot((x - 8) / 1.5, (y - 8.5) / 1.2) < 4.2) pixel(g, x, y, '#e8c43d');
      }
    }
    rect(g, 6, 6, 2, 2, '#ffe67a');
    line(g, 8, 3, 10, 1, '#6d4c2c');
    pixel(g, 11, 2, '#4d8f39');
    return c;
  }

  function genShears(rng) {
    const c = makeCanvas();
    const g = context(c);
    line(g, 4, 12, 11, 4, '#c7cdd1');
    line(g, 5, 13, 12, 5, '#eef1f3');
    line(g, 12, 12, 5, 4, '#9da5aa');
    line(g, 11, 13, 4, 5, '#7d858b');
    pixel(g, 4, 4, '#5d656a');
    pixel(g, 12, 4, '#5d656a');
    rect(g, 3, 3, 3, 2, '#8d959a');
    rect(g, 10, 3, 3, 2, '#8d959a');
    return c;
  }

  function genBucket(rng, fluid) {
    const c = makeCanvas();
    const g = context(c);
    rect(g, 4, 4, 8, 2, '#9da5aa');
    rect(g, 3, 6, 10, 8, '#7d858b');
    rect(g, 4, 7, 8, 6, '#5d656a');
    if (fluid) {
      rect(g, 5, 6, 6, 2, fluid);
      rect(g, 6, 5, 4, 1, shadeHex(fluid, 20));
    }
    rect(g, 4, 13, 8, 1, '#4a5054');
    return c;
  }

  function genCompass(rng) {
    const c = makeCanvas();
    const g = context(c);
    for (let y = 2; y < 14; y++) {
      for (let x = 2; x < 14; x++) {
        if (Math.hypot(x - 8, y - 8) < 6) pixel(g, x, y, '#b9a46a');
      }
    }
    rect(g, 5, 5, 6, 6, '#2f3b44');
    line(g, 8, 8, 10, 5, '#e04a3a');
    line(g, 8, 8, 6, 11, '#e8e8e8');
    pixel(g, 8, 8, '#ffffff');
    return c;
  }

  function genClock(rng) {
    const c = makeCanvas();
    const g = context(c);
    for (let y = 2; y < 14; y++) {
      for (let x = 2; x < 14; x++) {
        if (Math.hypot(x - 8, y - 8) < 6) pixel(g, x, y, '#b9a46a');
      }
    }
    rect(g, 5, 5, 6, 6, '#e8e2cc');
    line(g, 8, 8, 8, 5, '#2f3b44');
    line(g, 8, 8, 10, 9, '#2f3b44');
    pixel(g, 8, 8, '#e04a3a');
    return c;
  }

  function genPlayerArm(rng) {
    /* UV clásica 4×12×4 (16×16): arriba/abajo 4×4, laterales 4×12.
     * La manga azul ocupa la parte alta (hombro) y la piel el antebrazo. */
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#d9a273');
    const sideRegions = [[0, 4], [4, 4], [8, 4], [12, 4]];
    for (const [x0, y0] of sideRegions) {
      for (let y = 0; y < 12; y++) {
        for (let x = 0; x < 4; x++) {
          let color;
          if (y < 5) {
            color = rng.chance(0.15) ? '#356496' : '#3d73aa';
          } else if (y < 6) {
            color = rng.chance(0.4) ? '#2c5582' : '#345f8f';
          } else {
            color = rng.chance(0.14) ? '#c58d60' : '#d9a273';
          }
          pixel(g, x0 + x, y0 + y, color);
        }
      }
    }
    /* Cara superior del hombro: manga. Cara inferior de la mano: piel. */
    for (let y = 0; y < 4; y++) {
      for (let x = 4; x < 8; x++) pixel(g, x, y, rng.chance(0.15) ? '#356496' : '#3d73aa');
      for (let x = 8; x < 12; x++) pixel(g, x, y, rng.chance(0.14) ? '#c58d60' : '#d9a273');
    }
    rect(g, 0, 9, 4, 1, '#8c5c3c');
    rect(g, 4, 9, 4, 1, '#8c5c3c');
    rect(g, 8, 9, 4, 1, '#8c5c3c');
    rect(g, 12, 9, 4, 1, '#8c5c3c');
    return c;
  }

  function genFlint(rng) {
    const c = makeCanvas();
    const g = context(c);
    rect(g, 5, 3, 6, 10, '#3a3a3a');
    rect(g, 6, 2, 4, 3, '#555555');
    rect(g, 7, 4, 3, 7, '#2a2a2a');
    line(g, 6, 4, 9, 12, '#6a6a6a');
    pixel(g, 7, 3, '#8a8a8a');
    return c;
  }

  function genFlintAndSteel(rng) {
    const c = makeCanvas();
    const g = context(c);
    /* Cuerpo de acero en forma de L */
    rect(g, 9, 3, 4, 3, '#b8bcc0');
    rect(g, 9, 5, 2, 8, '#8e9498');
    rect(g, 10, 3, 1, 2, '#eef1f3');
    pixel(g, 12, 4, '#5f676b');
    /* Pedernal oscuro */
    rect(g, 4, 7, 4, 5, '#3a3a3a');
    rect(g, 5, 6, 2, 2, '#565656');
    /* Chispa */
    pixel(g, 7, 5, '#ffd35a');
    pixel(g, 8, 6, '#ff8a2a');
    pixel(g, 6, 4, '#fff2b0');
    return c;
  }

  function genNetherBrickItem(rng) {
    const c = makeCanvas();
    const g = context(c);
    rect(g, 3, 5, 10, 6, '#4a1d24');
    rect(g, 3, 5, 10, 1, '#6b2b34');
    rect(g, 3, 10, 10, 1, '#2a1014');
    pixel(g, 5, 7, '#7a3540');
    pixel(g, 10, 8, '#5c252d');
    return c;
  }

  function genQuartzItem(rng) {
    const c = makeCanvas();
    const g = context(c);
    rect(g, 7, 2, 3, 12, '#f2eee2');
    rect(g, 5, 5, 3, 8, '#ddd8ca');
    rect(g, 10, 4, 2, 9, '#ffffff');
    rect(g, 8, 2, 1, 12, '#ffffff');
    rect(g, 4, 10, 2, 3, '#c9c3b5');
    pixel(g, 7, 4, '#ffffff');
    pixel(g, 11, 6, '#e8e3d6');
    return c;
  }

  function genMissing(name, rng) {
    const c = makeCanvas();
    const g = context(c);
    fill(g, '#ff00ff');
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        if (((x >> 2) + (y >> 2)) % 2 === 0) pixel(g, x, y, '#111111');
      }
    }
    if (VC.DEBUG) console.warn('Textura generada de respaldo:', name);
    return c;
  }

  /* -------------------------------------------------------------------------
   * Medioambiente: sol, luna y nubes (procedural)
   * -----------------------------------------------------------------------*/
  function generateSun() {
    const c = makeCanvas(48, 48);
    const g = context(c);
    const grad = g.createRadialGradient(24, 24, 4, 24, 24, 23);
    grad.addColorStop(0, 'rgba(255,255,230,1)');
    grad.addColorStop(0.35, 'rgba(255,238,160,0.95)');
    grad.addColorStop(0.62, 'rgba(255,190,70,0.35)');
    grad.addColorStop(1, 'rgba(255,170,40,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 48, 48);
    g.fillStyle = '#fffbe0';
    g.fillRect(16, 16, 16, 16);
    g.fillStyle = '#fff2a6';
    g.fillRect(13, 19, 22, 10);
    g.fillRect(19, 13, 10, 22);
    return c;
  }

  function generateMoon() {
    const c = makeCanvas(48, 48);
    const g = context(c);
    g.clearRect(0, 0, 48, 48);
    const grad = g.createRadialGradient(24, 24, 8, 24, 24, 23);
    grad.addColorStop(0, 'rgba(240,248,255,0.9)');
    grad.addColorStop(0.6, 'rgba(200,220,240,0.2)');
    grad.addColorStop(1, 'rgba(180,205,235,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 48, 48);
    g.fillStyle = '#dfe9f2';
    g.fillRect(15, 15, 18, 18);
    g.fillStyle = '#c3d1de';
    g.fillRect(19, 18, 3, 3);
    g.fillRect(25, 24, 4, 3);
    g.fillRect(17, 26, 2, 2);
    g.fillStyle = '#eef6ff';
    g.fillRect(24, 17, 2, 2);
    return c;
  }

  function generateClouds() {
    const size = 128;
    const c = makeCanvas(size, size);
    const g = context(c);
    g.clearRect(0, 0, size, size);
    const rng = seeded(88421);
    const noise = new VC.SimplexNoise(92821);
    /* Campo de nubes pixelado: manchas grandes y compactas. */
    const step = 2;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const n = noise.fbm2(x * 0.024 + 30, y * 0.018 - 12, 4) * 0.8 +
                  noise.noise2D(x * 0.085 - 60, y * 0.085 + 90) * 0.2;
        if (n < 0.16) continue;
        const alpha = U.clamp(0.45 + n * 0.9, 0.35, 0.92);
        g.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
        g.fillRect(x, y, step, step);
        if (n > 0.34) {
          g.fillStyle = 'rgba(255,255,252,0.55)';
          g.fillRect(x, y, step, 1);
        }
      }
    }
    /* Algún hueco para que no parezca una sábana. */
    const img = g.getImageData(0, 0, size, size);
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        if (rng.chance(0.015)) {
          const i = (y * size + x) * 4;
          img.data[i + 3] = 0;
        }
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  /* -------------------------------------------------------------------------
   * Cargador de atlas
   * -----------------------------------------------------------------------*/
  class TextureManager {
    constructor() {
      this.atlasCanvas = makeCanvas(ATLAS_PX, ATLAS_PX);
      this.atlasCtx = context(this.atlasCanvas);
      this.tileNames = [];
      this.tileIndex = new Map();
      this.tileCanvases = new Map();
      this.tileUVs = new Map();
      this.tileCategory = new Map();
      this.animated = new Map();
      this.iconCache = new Map();
      this.colorCache = new Map();
      this.packInfo = null;
      this.environment = {};
      this.externalPack = false;
      this.ready = false;
      this.lastAnimTime = 0;
      this.animationUpdates = [];
    }

    collectTileNames() {
      const set = new Set();
      this.tileCategory = new Map();
      const addBlockTile = (name) => {
        if (!name) return;
        set.add(name);
        if (!this.tileCategory.has(name)) this.tileCategory.set(name, 'block');
      };
      for (const block of VC.BLOCKS) {
        if (block.name === 'air') continue;
        const tex = block.tex;
        if (typeof tex === 'string') addBlockTile(tex);
        else if (tex && typeof tex === 'object') {
          for (const key of Object.keys(tex)) {
            if (typeof tex[key] === 'string') addBlockTile(tex[key]);
          }
        }
      }
      const addItemTile = (name) => {
        if (!name) return;
        set.add(name);
        if (!this.tileCategory.has(name)) this.tileCategory.set(name, 'item');
      };
      for (const item of VC.ITEMS.values()) {
        if (item.icon) addItemTile(item.icon);
      }
      for (let i = 0; i < 10; i++) {
        set.add('destroy_stage_' + i);
        if (!this.tileCategory.has('destroy_stage_' + i)) this.tileCategory.set('destroy_stage_' + i, 'block');
      }
      /* Los tiles de herramientas se usan como iconos de objetos. */
      const extra = [
        'player_arm',
        'wooden_pickaxe', 'stone_pickaxe', 'iron_pickaxe', 'golden_pickaxe', 'diamond_pickaxe',
        'wooden_axe', 'stone_axe', 'iron_axe', 'golden_axe', 'diamond_axe',
        'wooden_shovel', 'stone_shovel', 'iron_shovel', 'golden_shovel', 'diamond_shovel',
        'wooden_sword', 'stone_sword', 'iron_sword', 'golden_sword', 'diamond_sword'
      ];
      for (const n of extra) addItemTile(n);
      const list = Array.from(set);
      list.sort();
      this.tileNames = list;
      for (let i = 0; i < list.length; i++) {
        const idx = i;
        const tx = idx % ATLAS_COLS;
        const ty = Math.floor(idx / ATLAS_COLS);
        this.tileIndex.set(list[i], idx);
        /* Sin UNPACK_FLIP_Y_WEBGL, la fila superior del canvas queda en v=0.
         * Para el mesher, v0 representa la parte inferior de la imagen y v1
         * la superior, por eso los valores se intercambian aquí. */
        this.tileUVs.set(list[i], {
          u0: (tx * SIZE + 0.25) / ATLAS_PX,
          v0: ((ty + 1) * SIZE - 0.25) / ATLAS_PX,
          u1: ((tx + 1) * SIZE - 0.25) / ATLAS_PX,
          v1: (ty * SIZE + 0.25) / ATLAS_PX,
          tx, ty
        });
      }
      if (list.length > ATLAS_COLS * ATLAS_ROWS) {
        console.warn('El atlas se queda pequeño:', list.length);
      }
      return list;
    }

    async load(onProgress = () => {}) {
      const list = this.collectTileNames();
      const total = list.length + 8;
      let done = 0;
      const step = () => {
        done++;
        onProgress(U.clamp(done / total, 0, 1));
      };

      const external = await this.loadExternalManifest();
      this.externalPack = !!external;

      for (let i = 0; i < list.length; i++) {
        const name = list[i];
        let canvas = null;
        let frames = null;
        if (external && external.tiles[name]) {
          const loaded = await this.loadExternalTile(external.tiles[name]);
          if (loaded) {
            canvas = loaded.canvas;
            frames = loaded.frames;
          }
        }
        if (!canvas) {
          canvas = generateTile(name);
        }
        if (!frames && (name === 'water_still' || name === 'lava_still')) {
          const count = name === 'water_still' ? 8 : 8;
          frames = [];
          for (let f = 0; f < count; f++) {
            frames.push(name === 'water_still' ? genWaterFrame(f) : genLavaFrame(f));
          }
        }
        this.tileCanvases.set(name, canvas);
        if (frames && frames.length > 1) {
          this.animated.set(name, {
            frames,
            frameCount: frames.length,
            frameTime: name === 'lava_still' ? 0.12 : 0.16,
            current: 0,
            lastUpdate: 0
          });
        }
        this.drawTileToAtlas(name, canvas, i);
        step();
        if (i % 16 === 0) await U.nextFrame();
      }

      /* Tiles de respaldo que podrían no existir en la lista. */
      this.environment.sun = generateSun();
      this.environment.moon = generateMoon();
      this.environment.clouds = generateClouds();
      step(); step(); step();

      /* Si el usuario importó un paquete en una sesión anterior, se restaura
       * desde el atlas guardado (sin depender de los archivos originales). */
      if (VC.TexturePack && VC.TexturePack.restoreSaved) {
        try {
          await VC.TexturePack.restoreSaved(this);
        } catch (e) {
          console.warn('No se pudo restaurar el paquete de texturas guardado:', e);
        }
      }

      this.ready = true;
      onProgress(1);
      return this;
    }

    async loadExternalManifest() {
      /* Paquete opcional solo bajo petición explícita (?textures=pack).
       * El repositorio público no incluye texturas de terceros. */
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get('textures') !== 'pack') return null;
        const res = await fetch('optional-texturepack/manifest.json', { cache: 'no-store' });
        if (!res.ok) return null;
        const data = await res.json();
        if (!data || !data.tiles) return null;
        return data;
      } catch (e) {
        return null;
      }
    }

    loadExternalTile(relativePath) {
      return new Promise((resolve) => {
        const img = new Image();
        const timeout = window.setTimeout(() => resolve(null), 1800);
        img.onload = () => {
          window.clearTimeout(timeout);
          try {
            const w = img.naturalWidth || img.width;
            const h = img.naturalHeight || img.height;
            if (!w || !h) return resolve(null);
            const frameSize = Math.min(w, h);
            const frameCount = Math.max(1, Math.round(h / frameSize));
            const base = makeCanvas();
            const bg = context(base);
            bg.imageSmoothingEnabled = false;
            bg.drawImage(img, 0, 0, frameSize, frameSize, 0, 0, SIZE, SIZE);
            let frames = null;
            if (frameCount > 1 && frameCount <= 32) {
              frames = [];
              for (let f = 0; f < frameCount; f++) {
                const fc = makeCanvas();
                const fg = context(fc);
                fg.imageSmoothingEnabled = false;
                fg.drawImage(img, 0, f * frameSize, frameSize, frameSize, 0, 0, SIZE, SIZE);
                frames.push(fc);
              }
            }
            resolve({ canvas: base, frames });
          } catch (err) {
            resolve(null);
          }
        };
        img.onerror = () => {
          window.clearTimeout(timeout);
          resolve(null);
        };
        img.src = 'optional-texturepack/' + relativePath;
      });
    }

    drawTileToAtlas(name, canvas, index) {
      const tx = index % ATLAS_COLS;
      const ty = Math.floor(index / ATLAS_COLS);
      this.atlasCtx.clearRect(tx * SIZE, ty * SIZE, SIZE, SIZE);
      this.atlasCtx.imageSmoothingEnabled = false;
      this.atlasCtx.drawImage(canvas, 0, 0, SIZE, SIZE, tx * SIZE, ty * SIZE, SIZE, SIZE);
    }

    updateAnimations(timeSeconds) {
      this.animationUpdates.length = 0;
      if (!this.ready) return this.animationUpdates;
      for (const [name, anim] of this.animated) {
        const frame = Math.floor(timeSeconds / anim.frameTime) % anim.frameCount;
        if (frame === anim.current) continue;
        anim.current = frame;
        const idx = this.tileIndex.get(name);
        if (idx === undefined) continue;
        const tx = idx % ATLAS_COLS;
        const ty = Math.floor(idx / ATLAS_COLS);
        const canvas = anim.frames[frame];
        this.atlasCtx.imageSmoothingEnabled = false;
        this.atlasCtx.clearRect(tx * SIZE, ty * SIZE, SIZE, SIZE);
        this.atlasCtx.drawImage(canvas, tx * SIZE, ty * SIZE);
        this.animationUpdates.push({ tx, ty, canvas });
      }
      return this.animationUpdates;
    }

    getUV(name) {
      return this.tileUVs.get(name) || this.tileUVs.get('stone');
    }

    getTileCanvas(name) {
      return this.tileCanvases.get(name) || this.tileCanvases.get('stone') || null;
    }

    getTileColor(name) {
      if (this.colorCache.has(name)) return this.colorCache.get(name);
      const canvas = this.getTileCanvas(name);
      if (!canvas) return [255, 255, 255];
      const g = context(canvas);
      let data;
      try {
        data = g.getImageData(0, 0, SIZE, SIZE).data;
      } catch (e) {
        return [255, 255, 255];
      }
      let r = 0, gg = 0, b = 0, a = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 32) continue;
        r += data[i];
        gg += data[i + 1];
        b += data[i + 2];
        a++;
      }
      const color = a > 0 ? [Math.round(r / a), Math.round(gg / a), Math.round(b / a)] : [180, 180, 180];
      this.colorCache.set(name, color);
      return color;
    }

    /**
     * Genera un icono (data URL) para un objeto o bloque.
     */
    iconFor(id, size = 48) {
      const key = id + '@' + size;
      if (this.iconCache.has(key)) return this.iconCache.get(key);
      const def = VC.getItemDef(id);
      const canvas = makeCanvas(size, size);
      const g = context(canvas);
      g.imageSmoothingEnabled = false;
      if (!def) {
        this.iconCache.set(key, canvas.toDataURL('image/png'));
        return this.iconCache.get(key);
      }
      if (def.isBlock && def.blockDef) {
        const blockDef = def.blockDef;
        if (blockDef.render === 'cube' || blockDef.render === 'fluid') {
          this.drawBlockIcon(g, blockDef, size);
        } else {
          this.drawFlatIcon(g, def.icon || VC.BlockUtils.getBlockIconTile(blockDef), size);
        }
      } else {
        this.drawFlatIcon(g, def.icon || id, size);
      }
      const url = canvas.toDataURL('image/png');
      this.iconCache.set(key, url);
      return url;
    }

    drawFlatIcon(g, tileName, size) {
      const tile = this.getTileCanvas(tileName);
      if (!tile) return;
      g.drawImage(tile, 0, 0, SIZE, SIZE, 0, 0, size, size);
    }

    drawBlockIcon(g, blockDef, size) {
      const tex = blockDef.tex;
      const topName = (tex && (tex.top || tex.all)) || VC.BlockUtils.getBlockIconTile(blockDef);
      const sideName = (tex && (tex.side || tex.all || tex.front || tex.top)) || topName;
      const top = this.getTileCanvas(topName);
      const side = this.getTileCanvas(sideName);
      if (!top || !side) return;
      const s = (size * 0.92) / 32;
      const ox = (size - 32 * s) / 2 + 16 * s;
      const oy = (size - 32 * s) / 2;
      g.save();
      g.imageSmoothingEnabled = false;
      /* Cara superior */
      g.setTransform(s, 0.5 * s, -s, 0.5 * s, ox, oy);
      g.drawImage(top, 0, 0, 16, 16);
      g.restore();
      g.save();
      /* Cara izquierda */
      g.setTransform(s, 0.5 * s, 0, s, ox - 16 * s, oy + 8 * s);
      g.drawImage(side, 0, 0, 16, 16);
      g.restore();
      g.save();
      /* Cara derecha */
      g.setTransform(-s, 0.5 * s, 0, s, ox + 16 * s, oy + 8 * s);
      g.drawImage(side, 0, 0, 16, 16);
      g.restore();
      /* Sombreado de caras */
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.beginPath();
      g.moveTo(ox - 16 * s, oy + 8 * s);
      g.lineTo(ox, oy + 16 * s);
      g.lineTo(ox, oy + 32 * s);
      g.lineTo(ox - 16 * s, oy + 24 * s);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath();
      g.moveTo(ox + 16 * s, oy + 8 * s);
      g.lineTo(ox, oy + 16 * s);
      g.lineTo(ox, oy + 32 * s);
      g.lineTo(ox + 16 * s, oy + 24 * s);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.beginPath();
      g.moveTo(ox, oy);
      g.lineTo(ox + 16 * s, oy + 8 * s);
      g.lineTo(ox, oy + 16 * s);
      g.lineTo(ox - 16 * s, oy + 8 * s);
      g.closePath();
      g.fill();
    }

    getAtlasDataURL() {
      return this.atlasCanvas.toDataURL('image/png');
    }
  }

  VC.TextureManager = TextureManager;
  VC.TextureGenerator = {
    generateTile,
    generateSun,
    generateMoon,
    generateClouds,
    generateWaterFrame: genWaterFrame,
    generateLavaFrame: genLavaFrame,
    makeCanvas,
    context
  };
})();
