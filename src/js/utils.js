/* ============================================================================
 * Cubemundo — utils.js
 * Matemáticas, ruido procedural, matrices WebGL, colisiones y utilidades.
 * Sin dependencias.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;

  /* -------------------------------------------------------------------------
   * 1. Helpers numéricos
   * -----------------------------------------------------------------------*/
  const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const invLerp = (a, b, v) => (b === a ? 0 : (v - a) / (b - a));
  const smoothstep = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const smootherstep = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const mod = (n, m) => ((n % m) + m) % m;
  const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  const fract = (v) => v - Math.floor(v);
  const approach = (current, target, delta) => {
    if (current < target) return Math.min(current + delta, target);
    if (current > target) return Math.max(current - delta, target);
    return target;
  };
  const damp = (current, target, lambda, dt) =>
    lerp(current, target, 1 - Math.exp(-lambda * dt));
  const degToRad = Math.PI / 180;
  const radToDeg = 180 / Math.PI;
  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

  function formatNumber(n) {
    if (n === undefined || n === null || Number.isNaN(n)) return '—';
    if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(2) + 'M';
    if (Math.abs(n) >= 1e4) return (n / 1e3).toFixed(1) + 'k';
    return String(Math.floor(n));
  }

  function formatClock(timeOfDay) {
    const totalMinutes = Math.floor(mod(timeOfDay, 1) * 24 * 60);
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }

  function directionName(yaw) {
    const dirs = ['Sur', 'Suroeste', 'Oeste', 'Noroeste', 'Norte', 'Noreste', 'Este', 'Sureste'];
    const idx = Math.round(mod(yaw, Math.PI * 2) / (Math.PI / 4)) % 8;
    return dirs[idx];
  }

  function titleCase(str) {
    return String(str).replace(/(^|\s)\p{L}/gu, (m) => m.toUpperCase());
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function clampToInt(v, min, max) {
    return clamp(Math.floor(v), min, max);
  }

  /* -------------------------------------------------------------------------
   * 2. Aleatoriedad determinista
   * -----------------------------------------------------------------------*/
  class Random {
    constructor(seed) {
      this.seed = seed >>> 0;
      this.state = this.seed || 0x9e3779b9;
    }

    next() {
      let t = (this.state += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    range(min, max) {
      return min + this.next() * (max - min);
    }

    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    }

    chance(p) {
      return this.next() < p;
    }

    pick(arr) {
      return arr[Math.floor(this.next() * arr.length)];
    }

    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(this.next() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }

    fork(salt = 0) {
      return new Random((this.state ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0);
    }
  }

  function hash2i(x, z, seed = 0) {
    let h = (seed ^ 0xdeadbeef) >>> 0;
    h = Math.imul(h ^ (x | 0), 0x85ebca6b);
    h = Math.imul(h ^ (z | 0), 0xc2b2ae35);
    h ^= h >>> 16;
    h = Math.imul(h, 0x7feb352d);
    h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }

  function hash3i(x, y, z, seed = 0) {
    let h = (seed ^ 0x165667b1) >>> 0;
    h = Math.imul(h ^ (x | 0), 0x9e3779b1);
    h = Math.imul(h ^ (y | 0), 0x85ebca77);
    h = Math.imul(h ^ (z | 0), 0xc2b2ae3d);
    h ^= h >>> 15;
    h = Math.imul(h, 0x27d4eb2f);
    h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function parseSeed(raw) {
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw >>> 0;
    const text = String(raw ?? '').trim();
    if (!text) return (Math.random() * 0xffffffff) >>> 0;
    if (/^-?\d+$/.test(text)) {
      const n = Number(text);
      if (Number.isSafeInteger(n)) return (n >>> 0) ^ 0x9e3779b9;
    }
    return hashString(text);
  }

  /* -------------------------------------------------------------------------
   * 3. Ruido Simplex 2D / 3D con semilla
   * -----------------------------------------------------------------------*/
  const F2 = 0.5 * (Math.sqrt(3) - 1);
  const G2 = (3 - Math.sqrt(3)) / 6;
  const F3 = 1 / 3;
  const G3 = 1 / 6;
  /* Gradientes planos: evita miles de arrays anidados por chunk. */
  const GRAD2 = new Int8Array([
    1, 1, -1, 1, 1, -1, -1, -1,
    1, 0, -1, 0, 0, 1, 0, -1
  ]);
  const GRAD3 = new Int8Array([
    1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0,
    1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1,
    0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1
  ]);

  class SimplexNoise {
    constructor(seed = 1337) {
      const random = new Random(seed);
      const p = new Uint8Array(256);
      for (let i = 0; i < 256; i++) p[i] = i;
      for (let i = 255; i > 0; i--) {
        const j = Math.floor(random.next() * (i + 1));
        const tmp = p[i];
        p[i] = p[j];
        p[j] = tmp;
      }
      this.perm = new Uint8Array(512);
      this.permMod12 = new Uint8Array(512);
      for (let i = 0; i < 512; i++) {
        this.perm[i] = p[i & 255];
        this.permMod12[i] = this.perm[i] % 12;
      }
    }

    noise2D(xin, yin) {
      const perm = this.perm;
      const s = (xin + yin) * F2;
      const i = Math.floor(xin + s);
      const j = Math.floor(yin + s);
      const t = (i + j) * G2;
      const X0 = i - t;
      const Y0 = j - t;
      const x0 = xin - X0;
      const y0 = yin - Y0;
      let i1, j1;
      if (x0 > y0) { i1 = 1; j1 = 0; } else { i1 = 0; j1 = 1; }
      const x1 = x0 - i1 + G2;
      const y1 = y0 - j1 + G2;
      const x2 = x0 - 1 + 2 * G2;
      const y2 = y0 - 1 + 2 * G2;
      const ii = i & 255;
      const jj = j & 255;
      let n0 = 0, n1 = 0, n2 = 0;
      let t0 = 0.5 - x0 * x0 - y0 * y0;
      if (t0 > 0) {
        const gi = (perm[ii + perm[jj]] % 8) * 2;
        t0 *= t0;
        n0 = t0 * t0 * (GRAD2[gi] * x0 + GRAD2[gi + 1] * y0);
      }
      let t1 = 0.5 - x1 * x1 - y1 * y1;
      if (t1 > 0) {
        const gi = (perm[ii + i1 + perm[jj + j1]] % 8) * 2;
        t1 *= t1;
        n1 = t1 * t1 * (GRAD2[gi] * x1 + GRAD2[gi + 1] * y1);
      }
      let t2 = 0.5 - x2 * x2 - y2 * y2;
      if (t2 > 0) {
        const gi = (perm[ii + 1 + perm[jj + 1]] % 8) * 2;
        t2 *= t2;
        n2 = t2 * t2 * (GRAD2[gi] * x2 + GRAD2[gi + 1] * y2);
      }
      return 70 * (n0 + n1 + n2);
    }

    noise3D(xin, yin, zin) {
      const perm = this.perm;
      const permMod12 = this.permMod12;
      const s = (xin + yin + zin) * F3;
      const i = Math.floor(xin + s);
      const j = Math.floor(yin + s);
      const k = Math.floor(zin + s);
      const t = (i + j + k) * G3;
      const X0 = i - t;
      const Y0 = j - t;
      const Z0 = k - t;
      const x0 = xin - X0;
      const y0 = yin - Y0;
      const z0 = zin - Z0;
      let i1, j1, k1, i2, j2, k2;
      if (x0 >= y0) {
        if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
        else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
        else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
      } else {
        if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
        else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
        else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
      }
      const x1 = x0 - i1 + G3;
      const y1 = y0 - j1 + G3;
      const z1 = z0 - k1 + G3;
      const x2 = x0 - i2 + 2 * G3;
      const y2 = y0 - j2 + 2 * G3;
      const z2 = z0 - k2 + 2 * G3;
      const x3 = x0 - 1 + 3 * G3;
      const y3 = y0 - 1 + 3 * G3;
      const z3 = z0 - 1 + 3 * G3;
      const ii = i & 255;
      const jj = j & 255;
      const kk = k & 255;
      let n0 = 0, n1 = 0, n2 = 0, n3 = 0;

      let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
      if (t0 > 0) {
        const gi = permMod12[ii + perm[jj + perm[kk]]] * 3;
        t0 *= t0;
        n0 = t0 * t0 * (GRAD3[gi] * x0 + GRAD3[gi + 1] * y0 + GRAD3[gi + 2] * z0);
      }
      let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
      if (t1 > 0) {
        const gi = permMod12[ii + i1 + perm[jj + j1 + perm[kk + k1]]] * 3;
        t1 *= t1;
        n1 = t1 * t1 * (GRAD3[gi] * x1 + GRAD3[gi + 1] * y1 + GRAD3[gi + 2] * z1);
      }
      let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
      if (t2 > 0) {
        const gi = permMod12[ii + i2 + perm[jj + j2 + perm[kk + k2]]] * 3;
        t2 *= t2;
        n2 = t2 * t2 * (GRAD3[gi] * x2 + GRAD3[gi + 1] * y2 + GRAD3[gi + 2] * z2);
      }
      let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
      if (t3 > 0) {
        const gi = permMod12[ii + 1 + perm[jj + 1 + perm[kk + 1]]] * 3;
        t3 *= t3;
        n3 = t3 * t3 * (GRAD3[gi] * x3 + GRAD3[gi + 1] * y3 + GRAD3[gi + 2] * z3);
      }
      return 32 * (n0 + n1 + n2 + n3);
    }

    fbm2(x, y, octaves = 4, lacunarity = 2, gain = 0.5) {
      let sum = 0;
      let amp = 1;
      let norm = 0;
      let fx = x;
      let fy = y;
      for (let i = 0; i < octaves; i++) {
        sum += this.noise2D(fx, fy) * amp;
        norm += amp;
        amp *= gain;
        fx *= lacunarity;
        fy *= lacunarity;
      }
      return sum / norm;
    }

    fbm3(x, y, z, octaves = 3, lacunarity = 2, gain = 0.5) {
      let sum = 0;
      let amp = 1;
      let norm = 0;
      let fx = x, fy = y, fz = z;
      for (let i = 0; i < octaves; i++) {
        sum += this.noise3D(fx, fy, fz) * amp;
        norm += amp;
        amp *= gain;
        fx *= lacunarity;
        fy *= lacunarity;
        fz *= lacunarity;
      }
      return sum / norm;
    }

    ridged2(x, y, octaves = 4) {
      let sum = 0;
      let amp = 1;
      let norm = 0;
      let fx = x;
      let fy = y;
      for (let i = 0; i < octaves; i++) {
        sum += (1 - Math.abs(this.noise2D(fx, fy))) * amp;
        norm += amp;
        amp *= 0.5;
        fx *= 2.03;
        fy *= 2.03;
      }
      return sum / norm;
    }
  }

  /* -------------------------------------------------------------------------
   * 4. Vectores / cámara
   * -----------------------------------------------------------------------*/
  const vec3 = {
    create(x = 0, y = 0, z = 0) { return [x, y, z]; },
    add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; },
    sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; },
    scale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; },
    dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; },
    cross(a, b) {
      return [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0]
      ];
    },
    length(a) { return Math.hypot(a[0], a[1], a[2]); },
    normalize(a) {
      const len = Math.hypot(a[0], a[1], a[2]) || 1;
      return [a[0] / len, a[1] / len, a[2] / len];
    },
    lerp(a, b, t) {
      return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    }
  };

  function forwardVector(yaw, pitch) {
    const cp = Math.cos(pitch);
    return [Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp];
  }

  function rightVector(yaw) {
    return [Math.cos(yaw), 0, Math.sin(yaw)];
  }

  function upVector(right, forward) {
    return vec3.normalize(vec3.cross(right, forward));
  }

  /* -------------------------------------------------------------------------
   * 5. Matrices 4x4 (column-major, como WebGL)
   * -----------------------------------------------------------------------*/
  const mat4 = {
    identity(out = new Float32Array(16)) {
      out.fill(0);
      out[0] = out[5] = out[10] = out[15] = 1;
      return out;
    },

    copy(out, a) {
      out.set(a);
      return out;
    },

    multiply(out, a, b) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

      for (let i = 0; i < 4; i++) {
        const b0 = b[i * 4];
        const b1 = b[i * 4 + 1];
        const b2 = b[i * 4 + 2];
        const b3 = b[i * 4 + 3];
        out[i * 4] = a00 * b0 + a10 * b1 + a20 * b2 + a30 * b3;
        out[i * 4 + 1] = a01 * b0 + a11 * b1 + a21 * b2 + a31 * b3;
        out[i * 4 + 2] = a02 * b0 + a12 * b1 + a22 * b2 + a32 * b3;
        out[i * 4 + 3] = a03 * b0 + a13 * b1 + a23 * b2 + a33 * b3;
      }
      return out;
    },

    perspective(out, fovy, aspect, near, far) {
      const f = 1 / Math.tan(fovy / 2);
      out.fill(0);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) / (near - far);
      out[11] = -1;
      out[14] = (2 * far * near) / (near - far);
      return out;
    },

    ortho(out, left, right, bottom, top, near, far) {
      out.fill(0);
      out[0] = 2 / (right - left);
      out[5] = 2 / (top - bottom);
      out[10] = -2 / (far - near);
      out[12] = -(right + left) / (right - left);
      out[13] = -(top + bottom) / (top - bottom);
      out[14] = -(far + near) / (far - near);
      out[15] = 1;
      return out;
    },

    lookAt(out, eye, center, up) {
      let zx = eye[0] - center[0];
      let zy = eye[1] - center[1];
      let zz = eye[2] - center[2];
      let len = Math.hypot(zx, zy, zz) || 1;
      zx /= len; zy /= len; zz /= len;
      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      len = Math.hypot(xx, xy, xz) || 1;
      xx /= len; xy /= len; xz /= len;
      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;

      out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
      out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
      out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
      out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
      out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
      out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
      out[15] = 1;
      return out;
    },

    viewFromCamera(out, eye, yaw, pitch) {
      const forward = forwardVector(yaw, pitch);
      const right = rightVector(yaw);
      const up = upVector(right, forward);
      out[0] = right[0]; out[4] = right[1]; out[8] = right[2]; out[12] = -vec3.dot(right, eye);
      out[1] = up[0]; out[5] = up[1]; out[9] = up[2]; out[13] = -vec3.dot(up, eye);
      out[2] = -forward[0]; out[6] = -forward[1]; out[10] = -forward[2]; out[14] = vec3.dot(forward, eye);
      out[3] = 0; out[7] = 0; out[11] = 0; out[15] = 1;
      return { view: out, forward, right, up };
    },

    invert(out, a) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
      const b00 = a00 * a11 - a01 * a10;
      const b01 = a00 * a12 - a02 * a10;
      const b02 = a00 * a13 - a03 * a10;
      const b03 = a01 * a12 - a02 * a11;
      const b04 = a01 * a13 - a03 * a11;
      const b05 = a02 * a13 - a03 * a12;
      const b06 = a20 * a31 - a21 * a30;
      const b07 = a20 * a32 - a22 * a30;
      const b08 = a20 * a33 - a23 * a30;
      const b09 = a21 * a32 - a22 * a31;
      const b10 = a21 * a33 - a23 * a31;
      const b11 = a22 * a33 - a23 * a32;
      let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      if (!det) return null;
      det = 1.0 / det;
      out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
      out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
      out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
      out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
      out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
      out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
      out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
      out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
      out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
      out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
      out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
      out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
      out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
      out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
      out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
      out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
      return out;
    },

    transformPoint(out, m, p) {
      const x = p[0], y = p[1], z = p[2];
      const w = m[3] * x + m[7] * y + m[11] * z + m[15] || 1;
      out[0] = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
      out[1] = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
      out[2] = (m[2] * x + m[6] * y + m[10] * z + m[14]) / w;
      return out;
    }
  };

  /* -------------------------------------------------------------------------
   * 6. Frustum culling
   * -----------------------------------------------------------------------*/
  function extractFrustum(m) {
    const planes = new Float32Array(24);
    const set = (i, a, b, c, d) => {
      const len = Math.hypot(a, b, c) || 1;
      planes[i * 4] = a / len;
      planes[i * 4 + 1] = b / len;
      planes[i * 4 + 2] = c / len;
      planes[i * 4 + 3] = d / len;
    };
    set(0, m[3] + m[0], m[7] + m[4], m[11] + m[8], m[15] + m[12]);
    set(1, m[3] - m[0], m[7] - m[4], m[11] - m[8], m[15] - m[12]);
    set(2, m[3] + m[1], m[7] + m[5], m[11] + m[9], m[15] + m[13]);
    set(3, m[3] - m[1], m[7] - m[5], m[11] - m[9], m[15] - m[13]);
    set(4, m[3] + m[2], m[7] + m[6], m[11] + m[10], m[15] + m[14]);
    set(5, m[3] - m[2], m[7] - m[6], m[11] - m[10], m[15] - m[14]);
    return planes;
  }

  function frustumVisible(planes, minX, minY, minZ, maxX, maxY, maxZ) {
    for (let i = 0; i < 6; i++) {
      const a = planes[i * 4];
      const b = planes[i * 4 + 1];
      const c = planes[i * 4 + 2];
      const d = planes[i * 4 + 3];
      const x = a >= 0 ? maxX : minX;
      const y = b >= 0 ? maxY : minY;
      const z = c >= 0 ? maxZ : minZ;
      if (a * x + b * y + c * z + d < 0) return false;
    }
    return true;
  }

  /* -------------------------------------------------------------------------
   * 7. AABB / intersecciones / rayos
   * -----------------------------------------------------------------------*/
  function aabbOverlap(a, b) {
    return a.minX < b.maxX && a.maxX > b.minX &&
           a.minY < b.maxY && a.maxY > b.minY &&
           a.minZ < b.maxZ && a.maxZ > b.minZ;
  }

  function pointInAABB(x, y, z, box) {
    return x >= box.minX && x <= box.maxX &&
           y >= box.minY && y <= box.maxY &&
           z >= box.minZ && z <= box.maxZ;
  }

  function playerBox(pos, width = VC.PLAYER_WIDTH, height = VC.PLAYER_HEIGHT) {
    const half = width / 2;
    return {
      minX: pos[0] - half,
      maxX: pos[0] + half,
      minY: pos[1],
      maxY: pos[1] + height,
      minZ: pos[2] - half,
      maxZ: pos[2] + half
    };
  }

  function rayAABB(origin, dir, box, maxDist = Infinity) {
    let tmin = 0;
    let tmax = maxDist;
    for (let axis = 0; axis < 3; axis++) {
      const o = origin[axis];
      const d = dir[axis];
      const min = axis === 0 ? box.minX : axis === 1 ? box.minY : box.minZ;
      const max = axis === 0 ? box.maxX : axis === 1 ? box.maxY : box.maxZ;
      if (Math.abs(d) < 1e-8) {
        if (o < min || o > max) return null;
      } else {
        let t1 = (min - o) / d;
        let t2 = (max - o) / d;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) return null;
      }
    }
    return tmin;
  }

  /* -------------------------------------------------------------------------
   * 8. Colisiones de entidades contra el mundo de bloques
   *
   * El sistema anterior revertía la posición completa al chocar y ajustaba el
   * suelo usando solo la columna central. Eso permitía que la hitbox quedara
   * parcialmente dentro de un bloque al bajar escalones o al caer. Ahora:
   *  - se resuelve cada eje contra todos los bloques solapados;
   *  - se hace substep para no atravesar bloques a alta velocidad;
   *  - se expulsa la hitbox si ya estaba dentro de un bloque;
   *  - el sondeo de suelo usa toda la huella de la hitbox.
   * -----------------------------------------------------------------------*/
  const COLLISION_EPS = 0.001;
  const COLLISION_STEP = 0.18;

  function entityBox(pos, width, height) {
    const half = width / 2;
    return {
      minX: pos[0] - half,
      maxX: pos[0] + half,
      minY: pos[1],
      maxY: pos[1] + height,
      minZ: pos[2] - half,
      maxZ: pos[2] + half
    };
  }

  function collectSolidBoxes(world, box) {
    const boxes = [];
    if (!world || !world.isSolid) return boxes;
    const minX = Math.floor(box.minX + COLLISION_EPS);
    const maxX = Math.floor(box.maxX - COLLISION_EPS);
    const minY = Math.floor(box.minY + COLLISION_EPS);
    const maxY = Math.floor(box.maxY - COLLISION_EPS);
    const minZ = Math.floor(box.minZ + COLLISION_EPS);
    const maxZ = Math.floor(box.maxZ - COLLISION_EPS);
    if (minX > maxX || minY > maxY || minZ > maxZ) return boxes;
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (!world.isSolid(x, y, z)) continue;
          const blockBox = {
            minX: x, maxX: x + 1,
            minY: y, maxY: y + 1,
            minZ: z, maxZ: z + 1
          };
          if (aabbOverlap(box, blockBox)) boxes.push(blockBox);
        }
      }
    }
    return boxes;
  }

  /**
   * Comprobación booleana sin asignar cajas: se detiene en el primer bloque
   * sólido que solape la hitbox. Es la versión que usan las criaturas cada
   * frame para saber si están atascadas.
   */
  function hasSolidCollision(world, box) {
    if (!world || !world.isSolid) return false;
    const minX = Math.floor(box.minX + COLLISION_EPS);
    const maxX = Math.floor(box.maxX - COLLISION_EPS);
    const minY = Math.floor(box.minY + COLLISION_EPS);
    const maxY = Math.floor(box.maxY - COLLISION_EPS);
    const minZ = Math.floor(box.minZ + COLLISION_EPS);
    const maxZ = Math.floor(box.maxZ - COLLISION_EPS);
    if (minX > maxX || minY > maxY || minZ > maxZ) return false;
    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (!world.isSolid(x, y, z)) continue;
          if (box.minX < x + 1 && box.maxX > x &&
              box.minY < y + 1 && box.maxY > y &&
              box.minZ < z + 1 && box.maxZ > z) return true;
        }
      }
    }
    return false;
  }

  function isEntityEmbedded(world, entity) {
    const width = entity.width || VC.PLAYER_WIDTH;
    const height = entity.height || VC.PLAYER_HEIGHT;
    return hasSolidCollision(world, entityBox(entity.pos, width, height));
  }

  function isEntityOnGround(world, entity) {
    const width = entity.width || VC.PLAYER_WIDTH;
    const height = entity.height || VC.PLAYER_HEIGHT;
    const box = entityBox(entity.pos, width, height);
    const footY = Math.floor(box.minY - 0.025);
    const minX = Math.floor(box.minX + COLLISION_EPS);
    const maxX = Math.floor(box.maxX - COLLISION_EPS);
    const minZ = Math.floor(box.minZ + COLLISION_EPS);
    const maxZ = Math.floor(box.maxZ - COLLISION_EPS);
    for (let z = minZ; z <= maxZ; z++) {
      for (let x = minX; x <= maxX; x++) {
        if (!world.isSolid(x, footY, z)) continue;
        const gap = box.minY - (footY + 1);
        if (gap >= -0.12 && gap <= 0.09) return true;
      }
    }
    return false;
  }

  /**
   * Expulsa una hitbox que haya quedado dentro de bloques.
   * Se elige la salida más corta y se repite hasta quedar libre. Si algo sale
   * mal, se usa una salida vertical de emergencia: nunca dejamos al jugador
   * atrapado de forma permanente.
   */
  function ensureEntityFree(world, entity, biasUp = false) {
    const width = entity.width || VC.PLAYER_WIDTH;
    const height = entity.height || VC.PLAYER_HEIGHT;
    const pos = entity.pos;
    let movedAny = false;

    for (let iteration = 0; iteration < 8; iteration++) {
      const box = entityBox(pos, width, height);
      if (!hasSolidCollision(world, box)) break;
      const collisions = collectSolidBoxes(world, box);

      let best = null;
      let bestUp = null;
      for (const c of collisions) {
        const options = [
          { axis: 1, dir: 1, dist: c.maxY - box.minY, up: true },
          { axis: 1, dir: -1, dist: box.maxY - c.minY, up: false },
          { axis: 0, dir: 1, dist: c.maxX - box.minX, up: false },
          { axis: 0, dir: -1, dist: box.maxX - c.minX, up: false },
          { axis: 2, dir: 1, dist: c.maxZ - box.minZ, up: false },
          { axis: 2, dir: -1, dist: box.maxZ - c.minZ, up: false }
        ];
        for (const option of options) {
          if (option.dist < 0) continue;
          if (!best || option.dist < best.dist) best = option;
          if (option.up && (!bestUp || option.dist < bestUp.dist)) bestUp = option;
        }
      }
      if (!best) break;
      if (biasUp && bestUp && bestUp.dist <= best.dist + 0.12) {
        best = bestUp;
      }
      const push = best.dist + COLLISION_EPS;
      if (best.axis === 0) pos[0] += best.dir * push;
      else if (best.axis === 1) pos[1] += best.dir * push;
      else pos[2] += best.dir * push;
      if (best.axis === 1) entity.vel[1] = 0;
      movedAny = true;
    }

    /* Último recurso: buscar un hueco libre cercano. Primero hacia arriba
     * (salir de un suelo), después en horizontal. Solo ocurre si la iteración
     * normal no pudo resolver una geometría patológica. */
    let remaining = collectSolidBoxes(world, entityBox(pos, width, height));
    if (remaining.length > 0) {
      const origin = [pos[0], pos[1], pos[2]];
      const freeAt = (x, y, z) => {
        const probe = entityBox([x, y, z], width, height);
        return !hasSolidCollision(world, probe);
      };
      let found = null;
      for (let dy = 0.5; dy <= 4.01 && !found; dy += 0.5) {
        if (freeAt(origin[0], origin[1] + dy, origin[2])) {
          found = [origin[0], origin[1] + dy, origin[2]];
        }
      }
      if (!found) {
        const radiusSteps = [0.5, 1, 1.5, 2, 2.5, 3];
        for (const radius of radiusSteps) {
          for (let a = 0; a < 8 && !found; a++) {
            const angle = (a / 8) * Math.PI * 2;
            const x = origin[0] + Math.cos(angle) * radius;
            const z = origin[2] + Math.sin(angle) * radius;
            for (let dy = 0; dy <= 2.01; dy += 0.5) {
              if (freeAt(x, origin[1] + dy, z)) {
                found = [x, origin[1] + dy, z];
                break;
              }
            }
          }
          if (found) break;
        }
      }
      if (found) {
        pos[0] = found[0];
        pos[1] = found[1];
        pos[2] = found[2];
      } else {
        let top = pos[1];
        for (const c of remaining) top = Math.max(top, c.maxY);
        pos[1] = top + COLLISION_EPS * 2;
      }
      entity.vel[1] = 0;
      movedAny = true;
      remaining = collectSolidBoxes(world, entityBox(pos, width, height));
      if (remaining.length > 0) {
        /* geometría imposible incluso fuera del mundo: no seguir empujando */
        if (VC.DEBUG) console.warn('No se encontró hueco libre para la hitbox', entity.pos);
      }
    }

    if (movedAny) {
      entity.onGround = isEntityOnGround(world, entity);
    }
    return movedAny;
  }

  /**
   * Mueve una entidad de pies centrados con colisiones continuas por ejes.
   * No modifica yaw/pitch. Devuelve información de contacto.
   */
  function moveWithCollisions(world, entity, dt) {
    const width = entity.width || VC.PLAYER_WIDTH;
    const height = entity.height || VC.PLAYER_HEIGHT;
    const half = width / 2;
    const pos = entity.pos;
    const vel = entity.vel;
    const result = { hitX: false, hitY: false, hitZ: false, onGround: false };

    /* Si ya estaba dentro de un bloque (por una carga, un teletransporte o
     * una colocación externa), lo sacamos antes de simular. */
    ensureEntityFree(world, entity, false);

    const maxDisplacement = Math.max(
      Math.abs(vel[0]), Math.abs(vel[1]), Math.abs(vel[2])
    ) * Math.abs(dt);
    const steps = Math.min(24, Math.max(1, Math.ceil(maxDisplacement / COLLISION_STEP)));
    const stepDt = dt / steps;

    for (let step = 0; step < steps; step++) {
      /* --- X --- */
      if (vel[0] !== 0) {
        pos[0] += vel[0] * stepDt;
        const box = entityBox(pos, width, height);
        if (hasSolidCollision(world, box)) {
          const collisions = collectSolidBoxes(world, box);
          if (vel[0] > 0) {
            let wall = Infinity;
            for (const c of collisions) wall = Math.min(wall, c.minX);
            pos[0] = wall - half - COLLISION_EPS;
          } else {
            let wall = -Infinity;
            for (const c of collisions) wall = Math.max(wall, c.maxX);
            pos[0] = wall + half + COLLISION_EPS;
          }
          vel[0] = 0;
          result.hitX = true;
          ensureEntityFree(world, entity, false);
        }
      }

      /* --- Z --- */
      if (vel[2] !== 0) {
        pos[2] += vel[2] * stepDt;
        const box = entityBox(pos, width, height);
        if (hasSolidCollision(world, box)) {
          const collisions = collectSolidBoxes(world, box);
          if (vel[2] > 0) {
            let wall = Infinity;
            for (const c of collisions) wall = Math.min(wall, c.minZ);
            pos[2] = wall - half - COLLISION_EPS;
          } else {
            let wall = -Infinity;
            for (const c of collisions) wall = Math.max(wall, c.maxZ);
            pos[2] = wall + half + COLLISION_EPS;
          }
          vel[2] = 0;
          result.hitZ = true;
          ensureEntityFree(world, entity, false);
        }
      }

      /* --- Y --- */
      if (vel[1] !== 0) {
        pos[1] += vel[1] * stepDt;
        const box = entityBox(pos, width, height);
        if (hasSolidCollision(world, box)) {
          const collisions = collectSolidBoxes(world, box);
          if (vel[1] > 0) {
            let ceiling = Infinity;
            for (const c of collisions) ceiling = Math.min(ceiling, c.minY);
            pos[1] = ceiling - height - COLLISION_EPS;
          } else {
            let floor = -Infinity;
            for (const c of collisions) floor = Math.max(floor, c.maxY);
            pos[1] = floor + COLLISION_EPS;
            result.onGround = true;
          }
          vel[1] = 0;
          result.hitY = true;
          ensureEntityFree(world, entity, false);
        }
      }
    }

    /* Última red de seguridad y detección de suelo por toda la huella. */
    ensureEntityFree(world, entity, false);
    const ground = isEntityOnGround(world, entity);
    result.onGround = result.onGround || ground;
    if (vel[1] > 0.001) result.onGround = false;
    entity.onGround = result.onGround;
    return result;
  }

  /* -------------------------------------------------------------------------
   * 9. Constructor de mallas con memoria reutilizable
   * -----------------------------------------------------------------------*/
  const AO_ONE = [1, 1, 1, 1];

  class MeshBuilder {
    constructor(initialQuads = 1536) {
      this.capacity = initialQuads * 4;
      this.vertices = new Float32Array(this.capacity * 9);
      this.indices = new Uint32Array(initialQuads * 6);
      this.vertexCount = 0;
      this.indexCount = 0;
      /* Scratch reutilizado por doubleQuad; quad copia los valores al
       * buffer inmediatamente, así que no hay aliasing entre caras. */
      this.light4 = [0, 0, 0, 0];
    }

    reset() {
      this.vertexCount = 0;
      this.indexCount = 0;
    }

    ensure(verticesNeeded, indicesNeeded) {
      if ((this.vertexCount + verticesNeeded) * 9 > this.vertices.length) {
        let newCap = this.capacity;
        while ((this.vertexCount + verticesNeeded) * 9 > newCap * 9) newCap *= 2;
        const next = new Float32Array(newCap * 9);
        next.set(this.vertices.subarray(0, this.vertexCount * 9));
        this.vertices = next;
        this.capacity = newCap;
      }
      if (this.indexCount + indicesNeeded > this.indices.length) {
        let newCount = this.indices.length * 2;
        while (this.indexCount + indicesNeeded > newCount) newCount *= 2;
        const next = new Uint32Array(newCount);
        next.set(this.indices.subarray(0, this.indexCount));
        this.indices = next;
      }
    }

    vertex(x, y, z, u, v, light, r, g, b) {
      const i = this.vertexCount * 9;
      this.vertices[i] = x;
      this.vertices[i + 1] = y;
      this.vertices[i + 2] = z;
      this.vertices[i + 3] = u;
      this.vertices[i + 4] = v;
      this.vertices[i + 5] = light;
      this.vertices[i + 6] = r;
      this.vertices[i + 7] = g;
      this.vertices[i + 8] = b;
      return this.vertexCount++;
    }

    /**
     * Añade una cara con 4 vértices en orden antihorario visto desde fuera.
     * uv: [u0, v0, u1, v1]
     * tint: [r,g,b]
     */
    quad(p0, p1, p2, p3, uv, lights, tint, ao) {
      this.ensure(4, 6);
      const base = this.vertexCount;
      const u0 = uv[0], v0 = uv[1], u1 = uv[2], v1 = uv[3];
      const a0 = ao[0], a1 = ao[1], a2 = ao[2], a3 = ao[3];
      const r = tint[0], g = tint[1], b = tint[2];
      this.vertex(p0[0], p0[1], p0[2], u0, v0, lights[0],
        r * a0, g * a0, b * a0);
      this.vertex(p1[0], p1[1], p1[2], u1, v0, lights[1],
        r * a1, g * a1, b * a1);
      this.vertex(p2[0], p2[1], p2[2], u1, v1, lights[2],
        r * a2, g * a2, b * a2);
      this.vertex(p3[0], p3[1], p3[2], u0, v1, lights[3],
        r * a3, g * a3, b * a3);
      const indexBase = this.indexCount;
      this.indices[indexBase] = base;
      this.indices[indexBase + 1] = base + 1;
      this.indices[indexBase + 2] = base + 2;
      this.indices[indexBase + 3] = base;
      this.indices[indexBase + 4] = base + 2;
      this.indices[indexBase + 5] = base + 3;
      this.indexCount += 6;
    }

    /** Cuadrado doble (para plantas y carteles). */
    doubleQuad(v0, v1, v2, v3, uv, light, tint) {
      const l = this.light4;
      l[0] = l[1] = l[2] = l[3] = light;
      this.quad(v0, v1, v2, v3, uv, l, tint, AO_ONE);
      this.quad(v3, v2, v1, v0, uv, l, tint, AO_ONE);
    }

    finish() {
      /* Vistas, no copias: uploadChunk sube los datos a la GPU de forma
       * inmediata y el builder se reutiliza en el siguiente chunk. */
      return {
        vertices: this.vertices.subarray(0, this.vertexCount * 9),
        indices: this.indices.subarray(0, this.indexCount),
        vertexCount: this.vertexCount,
        indexCount: this.indexCount
      };
    }
  }

  /* -------------------------------------------------------------------------
   * 10. Utilidades varias
   * -----------------------------------------------------------------------*/
  function chunkKey(cx, cz) {
    return cx + ',' + cz;
  }

  function blockKey(x, y, z) {
    return x + ',' + y + ',' + z;
  }

  function localIndex(x, y, z) {
    return x + z * VC.CHUNK_X + y * VC.CHUNK_X * VC.CHUNK_Z;
  }

  function localX(index) {
    return index % VC.CHUNK_X;
  }

  function localZ(index) {
    return Math.floor(index / VC.CHUNK_X) % VC.CHUNK_Z;
  }

  function localY(index) {
    return Math.floor(index / (VC.CHUNK_X * VC.CHUNK_Z));
  }

  function now() {
    return performance.now();
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function clampPitch(pitch) {
    return clamp(pitch, -Math.PI / 2 + 0.001, Math.PI / 2 - 0.001);
  }

  function lerpAngle(a, b, t) {
    let diff = mod(b - a + Math.PI, Math.PI * 2) - Math.PI;
    return a + diff * t;
  }

  function randomAround(rng, radius, min = 0) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(min, radius);
    return [Math.cos(angle) * dist, Math.sin(angle) * dist];
  }

  function dirToFace(dx, dy, dz) {
    if (dy > 0.5) return 4;
    if (dy < -0.5) return 5;
    if (dz > 0.5) return 0;
    if (dz < -0.5) return 1;
    if (dx > 0.5) return 2;
    if (dx < -0.5) return 3;
    return 0;
  }

  function colorLerp(a, b, t) {
    return [
      Math.round(lerp(a[0], b[0], t)),
      Math.round(lerp(a[1], b[1], t)),
      Math.round(lerp(a[2], b[2], t))
    ];
  }

  function rgbToCss(rgb, alpha = 1) {
    return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
  }

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    return [
      parseInt(h.substring(0, 2), 16),
      parseInt(h.substring(2, 4), 16),
      parseInt(h.substring(4, 6), 16)
    ];
  }

  function shade(hex, amount) {
    const c = hexToRgb(hex);
    const f = (v) => clamp(Math.round(v + amount), 0, 255);
    return '#' + c.map((v) => f(v).toString(16).padStart(2, '0')).join('');
  }

  /* -------------------------------------------------------------------------
   * 11. Exportar
   * -----------------------------------------------------------------------*/
  VC.utils = {
    clamp, lerp, invLerp, smoothstep, smootherstep, mod, sign, fract,
    approach, damp, degToRad, radToDeg, nextFrame,
    formatNumber, formatClock, directionName, titleCase, escapeHtml, clampToInt,
    hash2i, hash3i, hashString, parseSeed, chunkKey, blockKey, now, sleep,
    clampPitch, lerpAngle, randomAround, dirToFace, colorLerp, rgbToCss,
    hexToRgb, shade,
    vec3, mat4,
    forwardVector, rightVector, upVector,
    extractFrustum, frustumVisible,
    aabbOverlap, pointInAABB, playerBox, rayAABB,
    moveWithCollisions,
    entityBox, collectSolidBoxes, isEntityEmbedded, isEntityOnGround, ensureEntityFree,
    localIndex, localX, localY, localZ
  };

  VC.Random = Random;
  VC.SimplexNoise = SimplexNoise;
  VC.vec3 = vec3;
  VC.mat4 = mat4;
  VC.MeshBuilder = MeshBuilder;

  Object.assign(VC, {
    clamp, lerp, invLerp, smoothstep, mod,
    forwardVector, rightVector, upVector,
    extractFrustum, frustumVisible,
    aabbOverlap, pointInAABB, playerBox, rayAABB,
    moveWithCollisions,
    entityBox, collectSolidBoxes, isEntityEmbedded, isEntityOnGround, ensureEntityFree,
    localIndex, localX, localY, localZ,
    nextFrame
  });
})();
