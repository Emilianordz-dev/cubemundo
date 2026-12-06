/* ============================================================================
 * Cubemundo — renderer.js
 * Renderizador WebGL 1: chunks, cielo procedural, sol/luna, nubes, entidades,
 * partículas, contorno de bloque y grietas de minado.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;
  const U = VC.utils;
  /* El modelo de jugador de Java mide 32 px, pero se escala a 0.9375:
   * 1.875 m de alto, mientras que la hitbox real es 1.8×0.6. */
  const PLAYER_MODEL_SCALE = 0.9375;

  /* Esquinas y caras reutilizadas por el render de criaturas. */
  const MOB_SIGNS = [
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]
  ];
  const MOB_FACES = [
    { idx: [4, 5, 6, 7], shade: 0.90 },
    { idx: [1, 0, 3, 2], shade: 0.78 },
    { idx: [5, 1, 2, 6], shade: 0.84 },
    { idx: [0, 4, 7, 3], shade: 0.70 },
    { idx: [7, 6, 2, 3], shade: 1.04 },
    { idx: [0, 1, 5, 4], shade: 0.55 }
  ];
  const MOB_DEFAULT_COLOR = [0.8, 0.8, 0.8];

  /* -------------------------------------------------------------------------
   * Shaders
   * -----------------------------------------------------------------------*/
  const CHUNK_VS = `
    attribute vec3 aPos;
    attribute vec2 aUV;
    attribute float aLight;
    attribute vec3 aTint;
    uniform mat4 uViewProj;
    uniform vec3 uOffset;
    uniform vec3 uCamPos;
    varying vec2 vUV;
    varying float vLight;
    varying vec3 vTint;
    varying float vDist;
    void main() {
      vec3 wp = aPos + uOffset;
      gl_Position = uViewProj * vec4(wp, 1.0);
      vUV = aUV;
      vLight = aLight;
      vTint = aTint;
      vDist = distance(wp, uCamPos);
    }
  `;

  const CHUNK_FS = `
    precision mediump float;
    varying vec2 vUV;
    varying float vLight;
    varying vec3 vTint;
    varying float vDist;
    uniform sampler2D uAtlas;
    uniform float uDaylight;
    uniform float uAlpha;
    uniform float uAlphaTest;
    uniform vec3 uFogColor;
    uniform vec2 uFog;
    void main() {
      vec4 tex = texture2D(uAtlas, vUV);
      if (tex.a < uAlphaTest) discard;
      float sky = floor(vLight / 16.0) / 15.0;
      float blk = mod(vLight, 16.0) / 15.0;
      float lum = max(sky * uDaylight, blk);
      vec3 skyTint = vec3(0.84, 0.90, 1.0);
      vec3 blockTint = vec3(1.0, 0.79, 0.55);
      vec3 lightTint = mix(skyTint, blockTint, clamp(blk * 1.35, 0.0, 1.0));
      vec3 col = tex.rgb * vTint * (0.085 + lum * 0.915) * lightTint;
      float fog = smoothstep(uFog.x, uFog.y, vDist);
      col = mix(col, uFogColor, fog);
      gl_FragColor = vec4(col, tex.a * uAlpha);
    }
  `;

  const SKY_VS = `
    attribute vec2 aPos;
    varying vec2 vNdc;
    void main() {
      vNdc = aPos;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const SKY_FS = `
    precision mediump float;
    varying vec2 vNdc;
    uniform vec3 uZenith;
    uniform vec3 uHorizon;
    uniform vec3 uGround;
    uniform vec3 uSunDir;
    uniform vec3 uMoonDir;
    uniform vec3 uSunColor;
    uniform vec3 uForward;
    uniform vec3 uRight;
    uniform vec3 uUp;
    uniform float uAspect;
    uniform float uTanHalf;
    uniform float uStars;
    uniform float uTime;
    float hash(vec3 p) {
      return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
    }
    void main() {
      vec3 ray = normalize(uForward + vNdc.x * uAspect * uTanHalf * uRight +
                           vNdc.y * uTanHalf * uUp);
      float h = ray.y;
      float t = clamp(pow(max(h, 0.0), 0.55), 0.0, 1.0);
      vec3 col = mix(uHorizon, uZenith, t);
      if (h < 0.0) {
        col = mix(uHorizon, uGround, clamp(-h * 4.0, 0.0, 1.0));
      }
      float sunDot = max(dot(ray, uSunDir), 0.0);
      col += uSunColor * pow(sunDot, 350.0) * 0.55;
      col += uSunColor * pow(sunDot, 14.0) * 0.07;
      float moonDot = max(dot(ray, uMoonDir), 0.0);
      col += vec3(0.35, 0.45, 0.65) * pow(moonDot, 600.0) * 0.5;
      if (uStars > 0.01 && h > 0.0) {
        vec3 q = floor(ray * 260.0);
        float r = hash(q);
        float star = smoothstep(0.9974, 1.0, r);
        float twinkle = 0.65 + 0.35 * sin(uTime * 1.7 + r * 40.0);
        col += vec3(star * twinkle * uStars) * 0.9;
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const SIMPLE_VS = `
    attribute vec3 aPos;
    attribute vec2 aUV;
    attribute vec4 aColor;
    uniform mat4 uViewProj;
    varying vec2 vUV;
    varying vec4 vColor;
    void main() {
      gl_Position = uViewProj * vec4(aPos, 1.0);
      vUV = aUV;
      vColor = aColor;
    }
  `;

  const SIMPLE_FS = `
    precision mediump float;
    varying vec2 vUV;
    varying vec4 vColor;
    uniform sampler2D uTex;
    uniform float uUseTex;
    uniform float uAlphaTest;
    void main() {
      vec4 tex = uUseTex > 0.5 ? texture2D(uTex, vUV) : vec4(1.0);
      if (tex.a < uAlphaTest) discard;
      gl_FragColor = vec4(tex.rgb * vColor.rgb, tex.a * vColor.a);
    }
  `;

  /* -------------------------------------------------------------------------
   * Lote dinámico de vértices (pos3, uv2, rgba4)
   * -----------------------------------------------------------------------*/
  class Batch {
    constructor(initialFloats = 4096) {
      this.data = new Float32Array(initialFloats);
      this.count = 0;
    }

    reset() {
      this.count = 0;
    }

    ensure(vertices) {
      const needed = (this.count + vertices) * 9;
      if (needed <= this.data.length) return;
      let size = this.data.length;
      while (size < needed) size *= 2;
      const next = new Float32Array(size);
      next.set(this.data.subarray(0, this.count * 9));
      this.data = next;
    }

    vertex(x, y, z, u, v, r, g, b, a) {
      const i = this.count * 9;
      this.data[i] = x;
      this.data[i + 1] = y;
      this.data[i + 2] = z;
      this.data[i + 3] = u;
      this.data[i + 4] = v;
      this.data[i + 5] = r;
      this.data[i + 6] = g;
      this.data[i + 7] = b;
      this.data[i + 8] = a;
      this.count++;
    }

    triangle(p0, p1, p2, color) {
      this.ensure(3);
      for (const p of [p0, p1, p2]) {
        this.vertex(p[0], p[1], p[2], 0, 0, color[0], color[1], color[2], color[3] === undefined ? 1 : color[3]);
      }
    }

    quad(p0, p1, p2, p3, color) {
      this.ensure(6);
      const c = color;
      for (const p of [p0, p1, p2, p0, p2, p3]) {
        this.vertex(p[0], p[1], p[2], 0, 0, c[0], c[1], c[2], c[3] === undefined ? 1 : c[3]);
      }
    }

    texturedQuad(positions, uvs, color) {
      this.ensure(6);
      const order = [0, 1, 2, 0, 2, 3];
      for (const i of order) {
        const p = positions[i];
        const uv = uvs[i];
        this.vertex(p[0], p[1], p[2], uv[0], uv[1], color[0], color[1], color[2], color[3] === undefined ? 1 : color[3]);
      }
    }
  }

  /* -------------------------------------------------------------------------
   * Pose en espacio de cámara para el brazo en primera persona.
   * Reproduce el orden de transformaciones de ItemInHandRenderer.
   * -----------------------------------------------------------------------*/
  class ViewPose {
    constructor() {
      this.o = [0, 0, 0];
      this.r = [1, 0, 0];
      this.u = [0, 1, 0];
      /* Espacio de la pose de mano: +Z apunta hacia la cámara; la vista
       * del mundo mira hacia -Z. */
      this.f = [0, 0, 1];
    }

    translate(x, y, z) {
      this.o[0] += this.r[0] * x + this.u[0] * y + this.f[0] * z;
      this.o[1] += this.r[1] * x + this.u[1] * y + this.f[1] * z;
      this.o[2] += this.r[2] * x + this.u[2] * y + this.f[2] * z;
      return this;
    }

    rotateY(deg) {
      const a = deg * Math.PI / 180;
      const c = Math.cos(a), s = Math.sin(a);
      const r = this.r, f = this.f;
      this.r = [r[0] * c + f[0] * s, r[1] * c + f[1] * s, r[2] * c + f[2] * s];
      this.f = [-r[0] * s + f[0] * c, -r[1] * s + f[1] * c, -r[2] * s + f[2] * c];
      return this;
    }

    rotateX(deg) {
      const a = deg * Math.PI / 180;
      const c = Math.cos(a), s = Math.sin(a);
      const u = this.u, f = this.f;
      this.u = [u[0] * c - f[0] * s, u[1] * c - f[1] * s, u[2] * c - f[2] * s];
      this.f = [u[0] * s + f[0] * c, u[1] * s + f[1] * c, u[2] * s + f[2] * c];
      return this;
    }

    rotateZ(deg) {
      const a = deg * Math.PI / 180;
      const c = Math.cos(a), s = Math.sin(a);
      const r = this.r, u = this.u;
      this.r = [r[0] * c - u[0] * s, r[1] * c - u[1] * s, r[2] * c - u[2] * s];
      this.u = [r[0] * s + u[0] * c, r[1] * s + u[1] * c, r[2] * s + u[2] * c];
      return this;
    }

    point(x, y, z) {
      return [
        this.o[0] + this.r[0] * x + this.u[0] * y + this.f[0] * z,
        this.o[1] + this.r[1] * x + this.u[1] * y + this.f[1] * z,
        this.o[2] + this.r[2] * x + this.u[2] * y + this.f[2] * z
      ];
    }
  }

  /* -------------------------------------------------------------------------
   * Renderer
   * -----------------------------------------------------------------------*/
  class Renderer {
    constructor(canvas, textures, settings) {
      this.canvas = canvas;
      this.textures = textures;
      this.settings = settings;
      this.gl = null;
      this.width = 1;
      this.height = 1;
      this.pixelRatio = 1;
      this.programs = {};
      this.locations = {};
      this.buffers = {};
      this.envTextures = {};
      this.batch = new Batch(8192);
      this.lineBatch = new Batch(1024);
      this.handBatch = new Batch(1024);
      this.handItemBatch = new Batch(512);
      this.playerBatch = new Batch(2048);
      this.mobCorners = MOB_SIGNS.map(() => [0, 0, 0]);
      this.mobColor = [1, 1, 1, 1];
      /* Rotación final de la mano (ajustada en modo debug local). */
      this.armRotX = 69;
      this.armRotY = 0;
      this.armRotZ = -22;
      this.armBreakRotX = -138;
      this.armBreakRotY = 0;
      this.armBreakRotZ = 0;
      this.armBreakAmount = 0;
      this.skyBuffer = null;
      this.atlasTexture = null;
      this.uintIndices = false;
      this.indexType = 0;
      this.viewProj = new Float32Array(16);
      this.projection = new Float32Array(16);
      this.view = new Float32Array(16);
      this.camera = null;
      this.stats = {
        drawCalls: 0,
        triangles: 0,
        visibleChunks: 0,
        totalChunks: 0,
        gpu: '—'
      };
      this.contextLost = false;
      this.lastAtlasUpload = -1;
    }

    /* ---------------------------------------------------------------------
     * Inicialización
     * -------------------------------------------------------------------*/
    init() {
      const gl = this.canvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: true,
        stencil: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance'
      }) || this.canvas.getContext('experimental-webgl');
      if (!gl) throw new Error('WebGL no está disponible en este navegador.');
      this.gl = gl;
      this.uintIndices = !!gl.getExtension('OES_element_index_uint');
      this.indexType = this.uintIndices ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      gl.getExtension('OES_standard_derivatives');

      this.programs.chunk = this.createProgram(CHUNK_VS, CHUNK_FS);
      this.programs.sky = this.createProgram(SKY_VS, SKY_FS);
      this.programs.simple = this.createProgram(SIMPLE_VS, SIMPLE_FS);

      this.locations.chunk = {
        aPos: gl.getAttribLocation(this.programs.chunk, 'aPos'),
        aUV: gl.getAttribLocation(this.programs.chunk, 'aUV'),
        aLight: gl.getAttribLocation(this.programs.chunk, 'aLight'),
        aTint: gl.getAttribLocation(this.programs.chunk, 'aTint'),
        uViewProj: gl.getUniformLocation(this.programs.chunk, 'uViewProj'),
        uOffset: gl.getUniformLocation(this.programs.chunk, 'uOffset'),
        uCamPos: gl.getUniformLocation(this.programs.chunk, 'uCamPos'),
        uAtlas: gl.getUniformLocation(this.programs.chunk, 'uAtlas'),
        uDaylight: gl.getUniformLocation(this.programs.chunk, 'uDaylight'),
        uAlpha: gl.getUniformLocation(this.programs.chunk, 'uAlpha'),
        uAlphaTest: gl.getUniformLocation(this.programs.chunk, 'uAlphaTest'),
        uFogColor: gl.getUniformLocation(this.programs.chunk, 'uFogColor'),
        uFog: gl.getUniformLocation(this.programs.chunk, 'uFog')
      };
      this.locations.sky = {
        aPos: gl.getAttribLocation(this.programs.sky, 'aPos'),
        uZenith: gl.getUniformLocation(this.programs.sky, 'uZenith'),
        uHorizon: gl.getUniformLocation(this.programs.sky, 'uHorizon'),
        uGround: gl.getUniformLocation(this.programs.sky, 'uGround'),
        uSunDir: gl.getUniformLocation(this.programs.sky, 'uSunDir'),
        uMoonDir: gl.getUniformLocation(this.programs.sky, 'uMoonDir'),
        uSunColor: gl.getUniformLocation(this.programs.sky, 'uSunColor'),
        uForward: gl.getUniformLocation(this.programs.sky, 'uForward'),
        uRight: gl.getUniformLocation(this.programs.sky, 'uRight'),
        uUp: gl.getUniformLocation(this.programs.sky, 'uUp'),
        uAspect: gl.getUniformLocation(this.programs.sky, 'uAspect'),
        uTanHalf: gl.getUniformLocation(this.programs.sky, 'uTanHalf'),
        uStars: gl.getUniformLocation(this.programs.sky, 'uStars'),
        uTime: gl.getUniformLocation(this.programs.sky, 'uTime')
      };
      this.locations.simple = {
        aPos: gl.getAttribLocation(this.programs.simple, 'aPos'),
        aUV: gl.getAttribLocation(this.programs.simple, 'aUV'),
        aColor: gl.getAttribLocation(this.programs.simple, 'aColor'),
        uViewProj: gl.getUniformLocation(this.programs.simple, 'uViewProj'),
        uTex: gl.getUniformLocation(this.programs.simple, 'uTex'),
        uUseTex: gl.getUniformLocation(this.programs.simple, 'uUseTex'),
        uAlphaTest: gl.getUniformLocation(this.programs.simple, 'uAlphaTest')
      };

      this.skyBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        -1, -1, 1, -1, 1, 1,
        -1, -1, 1, 1, -1, 1
      ]), gl.STATIC_DRAW);

      this.batchBuffer = gl.createBuffer();
      this.batchCapacity = 0;
      this.lineBuffer = gl.createBuffer();

      this.atlasTexture = this.createTexture2D(this.textures.atlasCanvas, gl.NEAREST, false);
      this.envTextures.sun = this.createTexture2D(this.textures.environment.sun, gl.LINEAR, false);
      this.envTextures.moon = this.createTexture2D(this.textures.environment.moon, gl.LINEAR, false);
      this.envTextures.clouds = this.createTexture2D(this.textures.environment.clouds, gl.NEAREST, true);

      this.installContextHandlers();
      this.resize();
      this.stats.gpu = this.getGPUName();
      return this;
    }

    installContextHandlers() {
      this.canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        this.contextLost = true;
        if (this.onContextLost) this.onContextLost();
      });
      this.canvas.addEventListener('webglcontextrestored', () => {
        this.contextLost = false;
        if (this.onContextRestored) this.onContextRestored();
      });
    }

    getGPUName() {
      const gl = this.gl;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) return gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || 'WebGL';
      return gl.getParameter(gl.RENDERER) || 'WebGL';
    }

    createShader(type, source) {
      const gl = this.gl;
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source.trim());
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error('Error compilando shader: ' + log);
      }
      return shader;
    }

    createProgram(vsSource, fsSource) {
      const gl = this.gl;
      const vs = this.createShader(gl.VERTEX_SHADER, vsSource);
      const fs = this.createShader(gl.FRAGMENT_SHADER, fsSource);
      const program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error('Error enlazando programa: ' + gl.getProgramInfoLog(program));
      }
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return program;
    }

    createTexture2D(source, filter, repeat) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      return tex;
    }

    /* ---------------------------------------------------------------------
     * Redimensionado
     * -------------------------------------------------------------------*/
    resize() {
      const gl = this.gl;
      if (!gl) return;
      const ratio = U.clamp(this.settings.pixelRatio || 1, 0.5, 2.5);
      const dpr = window.devicePixelRatio || 1;
      const targetRatio = Math.min(ratio * dpr, 2.0);
      const w = Math.max(1, Math.floor(window.innerWidth * targetRatio));
      const h = Math.max(1, Math.floor(window.innerHeight * targetRatio));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
        this.width = w;
        this.height = h;
        this.pixelRatio = targetRatio;
        gl.viewport(0, 0, w, h);
      }
    }

    /* ---------------------------------------------------------------------
     * Actualización de texturas en caliente (paquetes importados)
     * -------------------------------------------------------------------*/
    refreshAtlas() {
      if (!this.gl || !this.textures || !this.textures.atlasCanvas) return;
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTexture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.textures.atlasCanvas);
    }

    refreshEnvironment() {
      if (!this.gl || !this.textures) return;
      const gl = this.gl;
      for (const kind of ['sun', 'moon', 'clouds']) {
        if (this.envTextures[kind]) gl.deleteTexture(this.envTextures[kind]);
      }
      this.envTextures.sun = this.createTexture2D(this.textures.environment.sun, gl.LINEAR, false);
      this.envTextures.moon = this.createTexture2D(this.textures.environment.moon, gl.LINEAR, false);
      this.envTextures.clouds = this.createTexture2D(this.textures.environment.clouds, gl.NEAREST, true);
    }

    /* ---------------------------------------------------------------------
     * Subida de mallas
     * -------------------------------------------------------------------*/
    uploadChunk(chunk) {
      if (!chunk.mesh) return;
      const gl = this.gl;
      if (!chunk.gpu) chunk.gpu = { opaque: null, water: null };
      for (const passName of ['opaque', 'water']) {
        const mesh = chunk.mesh[passName];
        if (!mesh) continue;
        let gpu = chunk.gpu[passName];
        if (!gpu) {
          gpu = { vbo: gl.createBuffer(), ibo: gl.createBuffer(), count: 0, vertexCount: 0 };
          chunk.gpu[passName] = gpu;
        }
        if (mesh.indexCount === 0) {
          gpu.count = 0;
          continue;
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, gpu.vbo);
        gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
        let indices = mesh.indices;
        if (!this.uintIndices) {
          indices = new Uint16Array(mesh.indices);
        }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gpu.ibo);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
        gpu.count = mesh.indexCount;
        gpu.vertexCount = mesh.vertexCount;
      }
    }

    deleteChunk(chunk) {
      if (!chunk || !chunk.gpu) return;
      const gl = this.gl;
      for (const passName of ['opaque', 'water']) {
        const gpu = chunk.gpu[passName];
        if (!gpu) continue;
        gl.deleteBuffer(gpu.vbo);
        gl.deleteBuffer(gpu.ibo);
      }
      chunk.gpu = null;
    }

    /* ---------------------------------------------------------------------
     * Matrices y cámara
     * -------------------------------------------------------------------*/
    updateCamera(camera, fov) {
      const aspect = this.width / Math.max(1, this.height);
      const fovy = fov * U.degToRad;
      const near = 0.06;
      const far = 600;
      VC.mat4.perspective(this.projection, fovy, aspect, near, far);
      const cam = VC.mat4.viewFromCamera(this.view, camera.eye, camera.yaw, camera.pitch);
      VC.mat4.multiply(this.viewProj, this.projection, this.view);
      this.camera = {
        eye: camera.eye,
        yaw: camera.yaw,
        pitch: camera.pitch,
        forward: cam.forward,
        right: cam.right,
        up: cam.up,
        aspect,
        tanHalf: Math.tan(fovy / 2),
        fov
      };
      return this.camera;
    }

    /* ---------------------------------------------------------------------
     * Paleta del cielo
     * -------------------------------------------------------------------*/
    skyPalette(world) {
      if (world.dimension === 'nether') {
        return {
          horizon: [0.30, 0.055, 0.028],
          zenith: [0.075, 0.010, 0.008],
          ground: [0.16, 0.025, 0.012],
          sunColor: [0.55, 0.12, 0.035],
          stars: 0,
          daylight: 0.72,
          nether: true
        };
      }
      const sunH = world.getSunHeight();
      const day = U.smoothstep(0.08, 0.42, sunH);
      const night = 1 - U.smoothstep(-0.3, 0.02, sunH);
      const dusk = Math.max(0, 1 - Math.abs(sunH) / 0.38) * (1 - Math.abs(day - night));
      const mix3 = (a, b, t) => [U.lerp(a[0], b[0], t), U.lerp(a[1], b[1], t), U.lerp(a[2], b[2], t)];

      const nightH = [0.035, 0.065, 0.15];
      const nightZ = [0.008, 0.016, 0.055];
      const duskH = [1.0, 0.48, 0.23];
      const duskZ = [0.13, 0.18, 0.42];
      const dayH = [0.66, 0.82, 0.98];
      const dayZ = [0.20, 0.46, 0.93];

      let horizon = mix3(nightH, duskH, U.clamp(dusk * 1.15, 0, 1));
      horizon = mix3(horizon, dayH, day);
      let zenith = mix3(nightZ, duskZ, U.clamp(dusk, 0, 1));
      zenith = mix3(zenith, dayZ, day);
      const ground = mix3(horizon, [0.05, 0.06, 0.08], 0.65);
      const sunColor = [1.0, 0.82, 0.55];
      const stars = U.clamp(night * 1.25, 0, 1);
      return { horizon, zenith, ground, sunColor, stars, daylight: world.getDaylight() };
    }

    computeFog(world, camera, palette) {
      if (camera.inLava) {
        return { color: [0.85, 0.25, 0.05], near: 0.5, far: 7 };
      }
      if (camera.inWater) {
        return { color: [0.06, 0.22, 0.38], near: 1, far: 18 };
      }
      const rd = this.settings.renderDistance || 4;
      if (world.dimension === 'nether') {
        const far = Math.max(24, rd * 16 - 8);
        return {
          color: palette.horizon,
          near: far * 0.28,
          far: far * 0.88
        };
      }
      const far = Math.max(32, rd * 16 - 3);
      return {
        color: palette.horizon,
        near: far * (VC.DEFAULT_FOG_NEAR + 0.08),
        far: far * VC.DEFAULT_FOG_FAR
      };
    }

    /* ---------------------------------------------------------------------
     * Dibujo de lotes simples
     * -------------------------------------------------------------------*/
    uploadBatch(batch, buffer) {
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      const bytes = batch.count * 9 * 4;
      /* bufferData reasigna el buffer; bufferSubData reutiliza la capacidad
       * y evita reallocaciones por frame. */
      if (bytes > this.batchCapacity) {
        let capacity = Math.max(65536, this.batchCapacity || 0);
        while (capacity < bytes) capacity *= 2;
        gl.bufferData(gl.ARRAY_BUFFER, capacity, gl.DYNAMIC_DRAW);
        this.batchCapacity = capacity;
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, batch.data.subarray(0, batch.count * 9));
    }

    bindSimpleAttribs() {
      const gl = this.gl;
      const loc = this.locations.simple;
      gl.enableVertexAttribArray(loc.aPos);
      gl.enableVertexAttribArray(loc.aUV);
      gl.enableVertexAttribArray(loc.aColor);
      gl.disableVertexAttribArray(3);
      gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 36, 0);
      gl.vertexAttribPointer(loc.aUV, 2, gl.FLOAT, false, 36, 12);
      gl.vertexAttribPointer(loc.aColor, 4, gl.FLOAT, false, 36, 20);
    }

    drawSimple(batch, mode, texture, alphaTest = 0) {
      if (!batch || batch.count === 0) return;
      const gl = this.gl;
      gl.useProgram(this.programs.simple);
      gl.uniformMatrix4fv(this.locations.simple.uViewProj, false, this.viewProj);
      gl.uniform1f(this.locations.simple.uUseTex, texture ? 1 : 0);
      gl.uniform1f(this.locations.simple.uAlphaTest, alphaTest);
      if (texture) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(this.locations.simple.uTex, 0);
      }
      this.uploadBatch(batch, this.batchBuffer);
      this.bindSimpleAttribs();
      gl.drawArrays(mode, 0, batch.count);
      this.stats.drawCalls++;
      if (mode === gl.TRIANGLES) this.stats.triangles += Math.floor(batch.count / 3);
    }

    /* ---------------------------------------------------------------------
     * Cielo, sol, luna y nubes
     * -------------------------------------------------------------------*/
    drawSky(world, palette) {
      const gl = this.gl;
      const loc = this.locations.sky;
      gl.useProgram(this.programs.sky);
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuffer);
      gl.enableVertexAttribArray(loc.aPos);
      gl.disableVertexAttribArray(1);
      gl.disableVertexAttribArray(2);
      gl.disableVertexAttribArray(3);
      gl.vertexAttribPointer(loc.aPos, 2, gl.FLOAT, false, 8, 0);
      const nether = world.dimension === 'nether';
      const sun = nether ? [0, -1, 0] : world.getSunDirection();
      const moon = nether ? [0, 1, 0] : [-sun[0], -sun[1], -sun[2]];
      gl.uniform3fv(loc.uZenith, palette.zenith);
      gl.uniform3fv(loc.uHorizon, palette.horizon);
      gl.uniform3fv(loc.uGround, palette.ground);
      gl.uniform3fv(loc.uSunDir, sun);
      gl.uniform3fv(loc.uMoonDir, moon);
      gl.uniform3fv(loc.uSunColor, palette.sunColor);
      gl.uniform3fv(loc.uForward, this.camera.forward);
      gl.uniform3fv(loc.uRight, this.camera.right);
      gl.uniform3fv(loc.uUp, this.camera.up);
      gl.uniform1f(loc.uAspect, this.camera.aspect);
      gl.uniform1f(loc.uTanHalf, this.camera.tanHalf);
      gl.uniform1f(loc.uStars, palette.stars);
      gl.uniform1f(loc.uTime, performance.now() / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      this.stats.drawCalls++;
      gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST);
    }

    drawCelestialBodies(world, palette) {
      const gl = this.gl;
      const sunDir = world.getSunDirection();
      const dirs = [
        { dir: sunDir, tex: this.envTextures.sun, size: sunDir[1] > -0.12 ? 30 : 0 },
        { dir: [-sunDir[0], -sunDir[1], -sunDir[2]], tex: this.envTextures.moon, size: (-sunDir[1]) > -0.12 ? 24 : 0 }
      ];
      const batch = this.batch;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      for (const body of dirs) {
        if (body.size <= 0) continue;
        batch.reset();
        const center = [
          this.camera.eye[0] + body.dir[0] * 280,
          this.camera.eye[1] + body.dir[1] * 280,
          this.camera.eye[2] + body.dir[2] * 280
        ];
        const right = U.vec3.scale(this.camera.right, body.size);
        const up = U.vec3.scale(this.camera.up, body.size);
        const p0 = [center[0] - right[0] + up[0], center[1] - right[1] + up[1], center[2] - right[2] + up[2]];
        const p1 = [center[0] + right[0] + up[0], center[1] + right[1] + up[1], center[2] + right[2] + up[2]];
        const p2 = [center[0] + right[0] - up[0], center[1] + right[1] - up[1], center[2] + right[2] - up[2]];
        const p3 = [center[0] - right[0] - up[0], center[1] - right[1] - up[1], center[2] - right[2] - up[2]];
        const alpha = body === dirs[0] ? U.clamp(palette.daylight + 0.1, 0.2, 1) : U.clamp(1.2 - palette.daylight, 0.35, 1);
        batch.texturedQuad(
          [p0, p1, p2, p3],
          [[0, 0], [1, 0], [1, 1], [0, 1]],
          [1, 1, 1, alpha]
        );
        this.drawSimple(batch, gl.TRIANGLES, body.tex, 0.02);
      }
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
    }

    drawClouds(world, palette) {
      if (!this.settings.clouds) return;
      const gl = this.gl;
      const batch = this.batch;
      batch.reset();
      const y = VC.CLOUD_HEIGHT;
      const size = 320;
      const x = this.camera.eye[0];
      const z = this.camera.eye[2];
      const offset = (world.timeSeconds * 0.0018) % 1;
      const tint = U.clamp(palette.daylight * 0.8 + 0.18, 0.2, 1);
      const alpha = 0.72;
      const positions = [
        [x - size, y, z - size],
        [x + size, y, z - size],
        [x + size, y, z + size],
        [x - size, y, z + size]
      ];
      const uvs = [
        [0 + offset, 0],
        [4 + offset, 0],
        [4 + offset, 4],
        [0 + offset, 4]
      ];
      batch.texturedQuad(positions, uvs, [tint, tint * 1.01, tint * 1.04, alpha]);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      this.drawSimple(batch, gl.TRIANGLES, this.envTextures.clouds, 0.02);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
    }

    /* ---------------------------------------------------------------------
     * Chunks
     * -------------------------------------------------------------------*/
    bindChunkAttribs() {
      const gl = this.gl;
      const loc = this.locations.chunk;
      gl.enableVertexAttribArray(loc.aPos);
      gl.enableVertexAttribArray(loc.aUV);
      gl.enableVertexAttribArray(loc.aLight);
      gl.enableVertexAttribArray(loc.aTint);
      gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 36, 0);
      gl.vertexAttribPointer(loc.aUV, 2, gl.FLOAT, false, 36, 12);
      gl.vertexAttribPointer(loc.aLight, 1, gl.FLOAT, false, 36, 20);
      gl.vertexAttribPointer(loc.aTint, 3, gl.FLOAT, false, 36, 24);
    }

    drawChunkPass(chunk, passName) {
      const gpu = chunk.gpu && chunk.gpu[passName];
      if (!gpu || gpu.count === 0) return;
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, gpu.vbo);
      this.bindChunkAttribs();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gpu.ibo);
      /* El mesher genera coordenadas de mundo (necesarias para luz/AO), así
       * que el offset de chunk es cero. */
      gl.uniform3f(this.locations.chunk.uOffset, 0, 0, 0);
      gl.drawElements(gl.TRIANGLES, gpu.count, this.indexType, 0);
      this.stats.drawCalls++;
      this.stats.triangles += Math.floor(gpu.count / 3);
    }

    collectVisibleChunks(world, maxDistance) {
      const gl = this.gl;
      const planes = U.extractFrustum(this.viewProj);
      const eye = this.camera.eye;
      const list = [];
      for (const chunk of world.chunks.values()) {
        if (!chunk.mesh || !chunk.gpu) continue;
        const cx = chunk.cx * VC.CHUNK_X + 8;
        const cz = chunk.cz * VC.CHUNK_Z + 8;
        const dx = cx - eye[0];
        const dz = cz - eye[2];
        const distSq = dx * dx + dz * dz;
        if (distSq > maxDistance * maxDistance) continue;
        if (!U.frustumVisible(planes, chunk.cx * VC.CHUNK_X, 0, chunk.cz * VC.CHUNK_Z,
          (chunk.cx + 1) * VC.CHUNK_X, VC.CHUNK_Y, (chunk.cz + 1) * VC.CHUNK_Z)) continue;
        if (chunk.gpu.opaque && chunk.gpu.opaque.count > 0 ||
            chunk.gpu.water && chunk.gpu.water.count > 0) {
          list.push({ chunk, distSq });
        }
      }
      list.sort((a, b) => a.distSq - b.distSq);
      return list;
    }

    drawChunks(world, palette, fog, camera) {
      const gl = this.gl;
      const rd = this.settings.renderDistance || 4;
      const maxDist = (rd + 0.6) * 16;
      const chunks = this.collectVisibleChunks(world, maxDist);
      this.stats.visibleChunks = chunks.length;
      this.stats.totalChunks = world.chunks.size;

      gl.useProgram(this.programs.chunk);
      const loc = this.locations.chunk;
      gl.uniformMatrix4fv(loc.uViewProj, false, this.viewProj);
      gl.uniform3fv(loc.uCamPos, camera.eye);
      gl.uniform1i(loc.uAtlas, 0);
      gl.uniform1f(loc.uDaylight, palette.daylight);
      gl.uniform3fv(loc.uFogColor, fog.color);
      gl.uniform2f(loc.uFog, fog.near, fog.far);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTexture);

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.disable(gl.BLEND);

      gl.uniform1f(loc.uAlpha, 1.0);
      gl.uniform1f(loc.uAlphaTest, 0.5);
      for (const item of chunks) {
        this.drawChunkPass(item.chunk, 'opaque');
      }

      /* Agua: de lejos a cerca, sin escribir profundidad. */
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      gl.uniform1f(loc.uAlpha, 0.76);
      gl.uniform1f(loc.uAlphaTest, 0.0);
      for (let i = chunks.length - 1; i >= 0; i--) {
        this.drawChunkPass(chunks[i].chunk, 'water');
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
    }

    /* ---------------------------------------------------------------------
     * Entidades, objetos y partículas
     * -------------------------------------------------------------------*/
    addMobBoxes(batch, mob) {
      if (!mob || mob.dead) return;
      const boxes = mob.getRenderBoxes ? mob.getRenderBoxes() : [];
      const yaw = mob.yaw || 0;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const px = mob.pos[0];
      const py = mob.pos[1];
      const pz = mob.pos[2];
      const corners = this.mobCorners;
      const color = this.mobColor;
      for (const box of boxes) {
        const cx = box.cx;
        const cy = box.cy;
        const cz = box.cz;
        const sx = box.sx / 2;
        const sy = box.sy / 2;
        const sz = box.sz / 2;
        for (let i = 0; i < 8; i++) {
          const sign = MOB_SIGNS[i];
          const v = corners[i];
          const lx = cx + sign[0] * sx;
          const ly = cy + sign[1] * sy;
          const lz = cz + sign[2] * sz;
          v[0] = px + lx * cos + lz * sin;
          v[1] = py + ly;
          v[2] = pz - lx * sin + lz * cos;
        }
        const tint = box.color || MOB_DEFAULT_COLOR;
        for (let f = 0; f < 6; f++) {
          const face = MOB_FACES[f];
          color[0] = U.clamp(tint[0] * face.shade, 0, 1);
          color[1] = U.clamp(tint[1] * face.shade, 0, 1);
          color[2] = U.clamp(tint[2] * face.shade, 0, 1);
          batch.quad(
            corners[face.idx[0]], corners[face.idx[1]],
            corners[face.idx[2]], corners[face.idx[3]], color
          );
        }
      }
    }

    drawEntities(entities) {
      if (!entities) return;
      const gl = this.gl;
      const batch = this.batch;
      batch.reset();
      for (const mob of entities.mobs) {
        this.addMobBoxes(batch, mob);
      }
      if (batch.count > 0) {
        gl.disable(gl.CULL_FACE);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        this.drawSimple(batch, gl.TRIANGLES, null, 0);
      }
    }

    drawItemEntities(entities, camera) {
      if (!entities || !entities.items || entities.items.length === 0) return;
      const gl = this.gl;
      const batch = this.batch;
      batch.reset();
      for (const item of entities.items) {
        if (!item.stack) continue;
        const def = VC.getItemDef(item.stack.id);
        if (!def) continue;
        const tile = def.icon || 'stone';
        const uv = this.textures.getUV(tile);
        const bob = Math.sin((item.age || 0) * 3.1) * 0.06;
        const size = 0.25;
        const cx = item.pos[0];
        const cy = item.pos[1] + 0.22 + bob;
        const cz = item.pos[2];
        const right = U.vec3.scale(camera.right, size);
        const up = U.vec3.scale(camera.up, size);
        const p0 = [cx - right[0] - up[0], cy - right[1] - up[1], cz - right[2] - up[2]];
        const p1 = [cx + right[0] - up[0], cy + right[1] - up[1], cz + right[2] - up[2]];
        const p2 = [cx + right[0] + up[0], cy + right[1] + up[1], cz + right[2] + up[2]];
        const p3 = [cx - right[0] + up[0], cy - right[1] + up[1], cz - right[2] + up[2]];
        batch.texturedQuad(
          [p0, p1, p2, p3],
          [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]],
          [1, 1, 1, 1]
        );
      }
      if (batch.count === 0) return;
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      this.drawSimple(batch, gl.TRIANGLES, this.atlasTexture, 0.5);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
    }

    drawParticles(particles, camera) {
      if (!particles || particles.length === 0) return;
      const gl = this.gl;
      const batch = this.batch;
      batch.reset();
      const right = camera.right;
      const up = camera.up;
      for (const p of particles) {
        if (p.life <= 0) continue;
        const size = p.size || 0.06;
        const alpha = U.clamp(p.life / p.maxLife, 0, 1);
        const rx = right[0] * size;
        const ry = right[1] * size;
        const rz = right[2] * size;
        const ux = up[0] * size;
        const uy = up[1] * size;
        const uz = up[2] * size;
        const color = p.color || [1, 1, 1];
        const cr = color[0] > 1.5 ? color[0] / 255 : color[0];
        const cg = color[1] > 1.5 ? color[1] / 255 : color[1];
        const cb = color[2] > 1.5 ? color[2] / 255 : color[2];
        const p0 = [p.x - rx - ux, p.y - ry - uy, p.z - rz - uz];
        const p1 = [p.x + rx - ux, p.y + ry - uy, p.z + rz - uz];
        const p2 = [p.x + rx + ux, p.y + ry + uy, p.z + rz + uz];
        const p3 = [p.x - rx + ux, p.y - ry + uy, p.z - rz + uz];
        batch.quad(p0, p1, p2, p3, [cr, cg, cb, alpha * (p.alpha || 1)]);
      }
      if (batch.count === 0) return;
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      this.drawSimple(batch, gl.TRIANGLES, null, 0);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
    }

    /* ---------------------------------------------------------------------
     * Selección y grietas
     * -------------------------------------------------------------------*/
    drawHighlight(target) {
      if (!target) return;
      const gl = this.gl;
      const e = 0.0025;
      const x0 = target.x - e, y0 = target.y - e, z0 = target.z - e;
      const x1 = target.x + 1 + e, y1 = target.y + 1 + e, z1 = target.z + 1 + e;
      const pts = [
        [x0, y0, z0], [x1, y0, z0], [x1, y0, z0], [x1, y0, z1],
        [x1, y0, z1], [x0, y0, z1], [x0, y0, z1], [x0, y0, z0],
        [x0, y1, z0], [x1, y1, z0], [x1, y1, z0], [x1, y1, z1],
        [x1, y1, z1], [x0, y1, z1], [x0, y1, z1], [x0, y1, z0],
        [x0, y0, z0], [x0, y1, z0], [x1, y0, z0], [x1, y1, z0],
        [x1, y0, z1], [x1, y1, z1], [x0, y0, z1], [x0, y1, z1]
      ];
      const batch = this.lineBatch;
      batch.reset();
      for (const p of pts) {
        batch.vertex(p[0], p[1], p[2], 0, 0, 0.02, 0.02, 0.02, 0.55);
      }
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.lineWidth(2);
      this.drawSimple(batch, gl.LINES, null, 0);
      gl.lineWidth(1);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
    }

    drawCracks(target, stage) {
      if (!target || stage < 0) return;
      const gl = this.gl;
      const tile = 'destroy_stage_' + U.clamp(stage, 0, 9);
      const uv = this.textures.getUV(tile);
      const batch = this.batch;
      batch.reset();
      const x = target.x - 0.002;
      const y = target.y - 0.002;
      const z = target.z - 0.002;
      const s = 1.004;
      const corners = [
        [x, y, z + s], [x + s, y, z + s], [x + s, y + s, z + s], [x, y + s, z + s],
        [x + s, y, z], [x, y, z], [x, y + s, z], [x + s, y + s, z],
        [x + s, y, z + s], [x + s, y, z], [x + s, y + s, z], [x + s, y + s, z + s],
        [x, y, z], [x, y, z + s], [x, y + s, z + s], [x, y + s, z],
        [x, y + s, z + s], [x + s, y + s, z + s], [x + s, y + s, z], [x, y + s, z],
        [x, y, z], [x + s, y, z], [x + s, y, z + s], [x, y, z + s]
      ];
      const faces = [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 14, 15], [16, 17, 18, 19], [20, 21, 22, 23]];
      for (const f of faces) {
        batch.texturedQuad(
          [corners[f[0]], corners[f[1]], corners[f[2]], corners[f[3]]],
          [[uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]],
          [1, 1, 1, 1]
        );
      }
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-1.5, -1.5);
      this.drawSimple(batch, gl.TRIANGLES, this.atlasTexture, 0.05);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
    }

    /* ---------------------------------------------------------------------
     * Manos en primera persona
     * -------------------------------------------------------------------*/
    addViewBox(batch, cx, cy, cz, sx, sy, sz, color, rotY = 0, rotZ = 0) {
      const hx = sx / 2;
      const hy = sy / 2;
      const hz = sz / 2;
      const local = [
        [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
        [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]
      ];
      const cyaw = Math.cos(rotY), syaw = Math.sin(rotY);
      const croll = Math.cos(rotZ), sroll = Math.sin(rotZ);
      const world = local.map((v) => {
        let x = v[0] * cyaw + v[2] * syaw;
        let z = -v[0] * syaw + v[2] * cyaw;
        const y = v[1];
        const x2 = x * croll - y * sroll;
        const y2 = x * sroll + y * croll;
        return [cx + x2, cy + y2, cz + z];
      });
      const faces = [
        { idx: [4, 5, 6, 7], shade: 0.92 },
        { idx: [1, 0, 3, 2], shade: 0.78 },
        { idx: [5, 1, 2, 6], shade: 0.84 },
        { idx: [0, 4, 7, 3], shade: 0.70 },
        { idx: [7, 6, 2, 3], shade: 1.05 },
        { idx: [0, 1, 5, 4], shade: 0.55 }
      ];
      for (const face of faces) {
        const c = [
          U.clamp(color[0] * face.shade, 0, 1),
          U.clamp(color[1] * face.shade, 0, 1),
          U.clamp(color[2] * face.shade, 0, 1),
          1
        ];
        batch.quad(
          world[face.idx[0]], world[face.idx[1]],
          world[face.idx[2]], world[face.idx[3]], c
        );
      }
    }

    addViewTexturedBox(batch, cx, cy, cz, sx, sy, sz, tileName, rotY = 0) {
      const hx = sx / 2;
      const hy = sy / 2;
      const hz = sz / 2;
      const local = [
        [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
        [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]
      ];
      const cyaw = Math.cos(rotY), syaw = Math.sin(rotY);
      const world = local.map((v) => [
        cx + v[0] * cyaw + v[2] * syaw,
        cy + v[1],
        cz - v[0] * syaw + v[2] * cyaw
      ]);
      const uv = this.textures.getUV(tileName);
      const uvRect = [
        [uv.u0, uv.v1], [uv.u1, uv.v1], [uv.u1, uv.v0], [uv.u0, uv.v0]
      ];
      const faces = [
        [4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6],
        [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]
      ];
      const shades = [0.92, 0.78, 0.84, 0.70, 1.05, 0.55];
      for (let f = 0; f < faces.length; f++) {
        const idx = faces[f];
        const s = shades[f];
        batch.texturedQuad(
          [world[idx[0]], world[idx[1]], world[idx[2]], world[idx[3]]],
          uvRect,
          [s, s, s, 1]
        );
      }
    }

    addPoseBox(batch, pose, minX, minY, minZ, sx, sy, sz, tileName, tint = [1, 1, 1]) {
      const x0 = minX / 16, y0 = minY / 16, z0 = minZ / 16;
      const x1 = (minX + sx) / 16, y1 = (minY + sy) / 16, z1 = (minZ + sz) / 16;
      const p = [
        pose.point(x0, y0, z0), pose.point(x1, y0, z0),
        pose.point(x1, y1, z0), pose.point(x0, y1, z0),
        pose.point(x0, y0, z1), pose.point(x1, y0, z1),
        pose.point(x1, y1, z1), pose.point(x0, y1, z1)
      ];
      const uv = this.textures.getUV(tileName);
      const uvRect = [
        [uv.u0, uv.v1], [uv.u1, uv.v1], [uv.u1, uv.v0], [uv.u0, uv.v0]
      ];
      const faces = [
        [4, 5, 6, 7, 0.92], [1, 0, 3, 2, 0.78],
        [5, 1, 2, 6, 0.84], [0, 4, 7, 3, 0.70],
        [7, 6, 2, 3, 1.05], [0, 1, 5, 4, 0.55]
      ];
      for (const face of faces) {
        const s = face[4];
        batch.texturedQuad(
          [p[face[0]], p[face[1]], p[face[2]], p[face[3]]],
          uvRect,
          [tint[0] * s, tint[1] * s, tint[2] * s, 1]
        );
      }
    }

    addArmModel(batch, pose, mainHand) {
      const f = mainHand ? 1 : -1;
      /* PlayerModel clásico: pivote del brazo derecho en (-5, 2, 0) y del
       * izquierdo en (5, 2, 0), con zRot ±0.1 rad. La caja mide 4×12×4 px
       * y va de y -2 a y 10 respecto al pivote (el hombro es y=0). */
      pose.translate(f * -5 / 16, 2 / 16, 0);
      pose.rotateZ(f * (0.1 * 180 / Math.PI));
      /* Rotación final de reposo y rotación extra durante la ruptura. */
      pose.rotateX(this.armRotX);
      pose.rotateY(this.armRotY);
      pose.rotateZ(this.armRotZ);
      if (this.armBreakAmount > 0.0001) {
        pose.rotateX(this.armBreakRotX * this.armBreakAmount);
        pose.rotateY(this.armBreakRotY * this.armBreakAmount);
        pose.rotateZ(this.armBreakRotZ * this.armBreakAmount);
      }
      const x0 = -3 / 16;
      const x1 = 1 / 16;
      const y0 = -2 / 16, z0 = -2 / 16;
      const y1 = 10 / 16, z1 = 2 / 16;
      const p = [
        pose.point(x0, y0, z0), pose.point(x1, y0, z0),
        pose.point(x1, y1, z0), pose.point(x0, y1, z0),
        pose.point(x0, y0, z1), pose.point(x1, y0, z1),
        pose.point(x1, y1, z1), pose.point(x0, y1, z1)
      ];
      const tile = this.textures.getUV('player_arm');
      const map = (u, v) => [
        tile.u0 + (u / 16) * (tile.u1 - tile.u0),
        tile.v1 - (v / 16) * (tile.v1 - tile.v0)
      ];
      /* UV clásica de la skin: las cuatro tiras laterales van de la fila 4
       * a la 16 y las tapas de 4×4 ocupan las filas 0–4. */
      const sideRects = [
        [12, 4, 16, 16], [4, 4, 8, 16],
        [8, 4, 12, 16], [0, 4, 4, 16]
      ];
      const faces = [
        [4, 5, 6, 7], [1, 0, 3, 2],
        [5, 1, 2, 6], [0, 4, 7, 3],
        [7, 6, 2, 3], [0, 1, 5, 4]
      ];
      const shades = [0.92, 0.78, 0.84, 0.70, 1.05, 0.55];
      for (let f = 0; f < 6; f++) {
        const idx = faces[f];
        const s = shades[f];
        let uvs;
        if (f < 4) {
          const [u0, v0, u1, v1] = sideRects[f];
          /* El extremo inferior del cubo es el hombro (manga azul) y el
           * superior es la mano (piel). */
          uvs = [
            map(u0, v0), map(u1, v0),
            map(u1, v1), map(u0, v1)
          ];
        } else {
          /* Tapa superior = mano (piel); inferior = hombro (manga). */
          const [u0, v0, u1, v1] = f === 4 ? [8, 0, 12, 4] : [4, 0, 8, 4];
          uvs = [
            map(u0, v1), map(u1, v1),
            map(u1, v0), map(u0, v0)
          ];
        }
        batch.texturedQuad(
          [p[idx[0]], p[idx[1]], p[idx[2]], p[idx[3]]],
          uvs,
          [s, s, s, 1]
        );
      }
    }

    addHeldBlock(batch, pose, blockDef, size, meta = 0) {
      const h = size / 2;
      const local = [
        [-h, -h, -h], [h, -h, -h], [h, h, -h], [-h, h, -h],
        [-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h]
      ];
      const p = local.map((v) => pose.point(v[0], v[1], v[2]));
      const faces = [
        { idx: [4, 5, 6, 7], face: 0, shade: 0.92 },
        { idx: [1, 0, 3, 2], face: 1, shade: 0.78 },
        { idx: [5, 1, 2, 6], face: 2, shade: 0.84 },
        { idx: [0, 4, 7, 3], face: 3, shade: 0.70 },
        { idx: [7, 6, 2, 3], face: 4, shade: 1.05 },
        { idx: [0, 1, 5, 4], face: 5, shade: 0.55 }
      ];
      for (const face of faces) {
        const tileName = VC.getFaceTexture(blockDef, face.face, meta);
        const uv = this.textures.getUV(tileName);
        const s = face.shade;
        batch.texturedQuad(
          [p[face.idx[0]], p[face.idx[1]], p[face.idx[2]], p[face.idx[3]]],
          [[uv.u0, uv.v1], [uv.u1, uv.v1], [uv.u1, uv.v0], [uv.u0, uv.v0]],
          [s, s, s, 1]
        );
      }
    }

    addHeldBillboard(batch, tileName, mainHand, swingProgress, bob) {
      const f = mainHand ? 1 : -1;
      const uv = this.textures.getUV(tileName);
      const s = Math.sin(Math.sqrt(U.clamp(swingProgress, 0, 1)) * Math.PI);
      const cx = f * (0.56 - 0.08 * s);
      const cy = -0.28 + bob - 0.10 * s;
      const cz = -0.84;
      const size = 0.82;
      const h = size / 2;
      /* El icono mira a la cámara y se inclina 22°, como el modelo de mano
       * de Java, pero sin quedar de canto y sin salirse de la pantalla. */
      const angle = f * (-22 + 18 * s) * Math.PI / 180;
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      const point = (x, y) => [
        cx + x * ca - y * sa,
        cy + x * sa + y * ca,
        cz + x * 0.10
      ];
      const corners = [
        point(-h, -h), point(h, -h), point(h, h), point(-h, h)
      ];
      batch.texturedQuad(corners, [
        [uv.u0, uv.v0], [uv.u1, uv.v0], [uv.u1, uv.v1], [uv.u0, uv.v1]
      ], [1, 1, 1, 1]);
    }

    drawFirstPersonHand(batch, player, stack, mainHand, swingProgress, bob) {
      const f = mainHand ? 1 : -1;
      if (!stack) {
        /* Mano vacía: renderPlayerArm exacto de Java. */
        const f1 = Math.sqrt(swingProgress);
        const f2 = -0.3 * Math.sin(f1 * Math.PI);
        const f3 = 0.4 * Math.sin(f1 * (Math.PI * 2));
        const f4 = -0.4 * Math.sin(swingProgress * Math.PI);
        const pose = new ViewPose();
        pose.translate(f * (f2 + 0.64000005), f3 - 0.6 + bob, f4 - 0.71999997);
        pose.rotateY(f * 45);
        const f5 = Math.sin(swingProgress * swingProgress * Math.PI);
        const f6 = Math.sin(f1 * Math.PI);
        pose.rotateY(f * f6 * 70);
        pose.rotateZ(f * f5 * -20);
        pose.translate(f * -1 / 16, 3.6 / 16, 3.5 / 16);
        pose.rotateZ(f * 120);
        pose.rotateX(200);
        pose.rotateY(f * -135);
        pose.translate(f * 5.6 / 16, 0, 0);
        /* Encuadre en espacio de vista: el hombro queda en la esquina
         * inferior derecha y la mano entra hacia el centro, como en Java. */
        pose.o[0] += 0.30;
        pose.o[1] -= 0.12;
        /* La rotación de ruptura solo actúa mientras se está minando. */
        const swingAmount = Math.sin(Math.sqrt(swingProgress) * Math.PI);
        this.armBreakAmount = player.mining ? swingAmount : 0;
        this.addArmModel(batch, pose, mainHand);
        return;
      }

      /* Con objeto, Java no dibuja el brazo: dibuja el objeto en la posición
       * de la mano con la transformación de ItemTransforms. */
      const def = VC.getItemDef(stack.id);
      if (!def) return;
      /* Los objetos no bloque se dibujan como icono orientado a la cámara:
       * así se reconoce la herramienta completa y nunca queda de canto. */
      if (!def.isBlock || !def.blockDef) {
        this.addHeldBillboard(batch, def.icon || stack.id, mainHand, swingProgress, bob);
        return;
      }
      const attack = swingProgress;
      const pose = new ViewPose();
      pose.translate(f * 0.56, -0.52 + bob, -0.72);
      const sqrtAttack = Math.sqrt(attack);
      const xSwing = -0.4 * Math.sin(sqrtAttack * Math.PI);
      const ySwing = 0.2 * Math.sin(sqrtAttack * (Math.PI * 2));
      const zSwing = -0.2 * Math.sin(attack * Math.PI);
      pose.translate(f * xSwing, ySwing, zSwing);
      pose.rotateY(f * (45 + Math.sin(attack * attack * Math.PI) * -20));
      pose.rotateZ(f * Math.sin(sqrtAttack * Math.PI) * -20);
      pose.rotateX(Math.sin(sqrtAttack * Math.PI) * -80);
      pose.rotateY(f * -45);
      /* Bloque: giro de 45° y escala 0.4 de item/block. */
      pose.rotateY(f * 45);
      this.addHeldBlock(batch, pose, def.blockDef, 0.4);
    }

    addPlayerBox(batch, player, cx, cy, cz, sx, sy, sz, color) {
      const yaw = player.yaw || 0;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const scale = PLAYER_MODEL_SCALE;
      cx *= scale; cy *= scale; cz *= scale;
      sx *= scale; sy *= scale; sz *= scale;
      const hx = sx / 2, hy = sy / 2, hz = sz / 2;
      const local = [
        [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
        [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]
      ];
      const world = local.map((v) => {
        const lx = v[0] + cx;
        const ly = v[1] + cy;
        const lz = v[2] + cz;
        return [
          player.pos[0] + lx * cos + lz * sin,
          player.pos[1] + ly,
          player.pos[2] - lx * sin + lz * cos
        ];
      });
      const faces = [
        { idx: [4, 5, 6, 7], shade: 0.92 },
        { idx: [1, 0, 3, 2], shade: 0.78 },
        { idx: [5, 1, 2, 6], shade: 0.84 },
        { idx: [0, 4, 7, 3], shade: 0.70 },
        { idx: [7, 6, 2, 3], shade: 1.05 },
        { idx: [0, 1, 5, 4], shade: 0.55 }
      ];
      for (const face of faces) {
        const c = [
          U.clamp(color[0] * face.shade, 0, 1),
          U.clamp(color[1] * face.shade, 0, 1),
          U.clamp(color[2] * face.shade, 0, 1),
          1
        ];
        batch.quad(
          world[face.idx[0]], world[face.idx[1]],
          world[face.idx[2]], world[face.idx[3]], c
        );
      }
    }

    drawPlayerModel(player) {
      const batch = this.playerBatch;
      batch.reset();
      const skin = [0.94, 0.72, 0.56];
      const shirt = [0.22, 0.45, 0.70];
      const pants = [0.20, 0.24, 0.45];
      const shoes = [0.14, 0.12, 0.12];
      const hair = [0.27, 0.18, 0.11];
      const eye = [0.08, 0.07, 0.06];
      const walk = Math.sin((player.bobPhase || 0) * 2) * 0.09 * (player.walkAmount || 0);
      const swing = Math.sin((1 - U.clamp(player.swingTime || 0, 0, 1)) * Math.PI);
      const rightArmZ = -walk - swing * 0.18;
      const leftArmZ = walk;

      this.addPlayerBox(batch, player, -0.125, 0.375, walk, 0.25, 0.75, 0.25, pants);
      this.addPlayerBox(batch, player, 0.125, 0.375, -walk, 0.25, 0.75, 0.25, pants);
      this.addPlayerBox(batch, player, -0.125, 0.045, walk - 0.02, 0.25, 0.09, 0.28, shoes);
      this.addPlayerBox(batch, player, 0.125, 0.045, -walk - 0.02, 0.25, 0.09, 0.28, shoes);
      this.addPlayerBox(batch, player, 0, 1.125, 0, 0.50, 0.75, 0.25, shirt);
      this.addPlayerBox(batch, player, -0.375, 1.125, rightArmZ, 0.25, 0.75, 0.25, skin);
      this.addPlayerBox(batch, player, 0.375, 1.125, leftArmZ, 0.25, 0.75, 0.25, skin);
      this.addPlayerBox(batch, player, -0.375, 1.375, rightArmZ, 0.265, 0.28, 0.265, shirt);
      this.addPlayerBox(batch, player, 0.375, 1.375, leftArmZ, 0.265, 0.28, 0.265, shirt);
      this.addPlayerBox(batch, player, 0, 1.75, 0, 0.50, 0.50, 0.50, skin);
      this.addPlayerBox(batch, player, 0, 1.99, 0.01, 0.50, 0.05, 0.50, hair);
      this.addPlayerBox(batch, player, 0, 1.80, 0.235, 0.50, 0.27, 0.06, hair);
      this.addPlayerBox(batch, player, -0.11, 1.80, -0.255, 0.075, 0.07, 0.02, eye);
      this.addPlayerBox(batch, player, 0.11, 1.80, -0.255, 0.075, 0.07, 0.02, eye);
      this.addPlayerBox(batch, player, 0, 1.66, -0.255, 0.18, 0.035, 0.02, [0.55, 0.30, 0.25]);

      this.drawSimple(batch, this.gl.TRIANGLES, null, 0);
    }

    drawHands(state) {
      const player = state.player;
      if (!player || player.dead || player.perspective !== 0) return;
      const gl = this.gl;
      const batch = this.handItemBatch;
      batch.reset();
      const main = player.getHeldStack ? player.getHeldStack() : null;
      const off = player.getOffhandStack ? player.getOffhandStack() : null;
      const swingProgress = 1 - U.clamp(player.swingTime || 0, 0, 1);
      const walk = player.walkAmount || 0;
      const bob = Math.sin((player.bobPhase || 0) * 2) * 0.012 * walk;
      this.drawFirstPersonHand(batch, player, main, true, swingProgress, bob);
      /* La mano izquierda solo se dibuja si la mano secundaria tiene objeto. */
      if (off) {
        this.drawFirstPersonHand(batch, player, off, false, swingProgress * 0.8, bob);
      }
      if (batch.count === 0) return;
      const savedViewProj = this.viewProj;
      this.viewProj = this.projection;
      /* La mano se dibuja al final y con su propio depth limpio: así se
       * ocultan las caras interiores del cubo y no la tapa el mundo. */
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.disable(gl.BLEND);
      this.drawSimple(batch, gl.TRIANGLES, this.atlasTexture, 0.1);
      this.viewProj = savedViewProj;
    }

    /* ---------------------------------------------------------------------
     * Render principal
     * -------------------------------------------------------------------*/
    render(state) {
      if (!this.gl || this.contextLost) return this.stats;
      const gl = this.gl;
      this.resize();
      const { world, camera, entities, particles, target, crackStage } = state;
      if (!world || !camera) return this.stats;
      this.stats.drawCalls = 0;
      this.stats.triangles = 0;

      const cameraData = this.updateCamera(camera, camera.fov || this.settings.fov);
      const palette = this.skyPalette(world);
      const fog = this.computeFog(world, camera, palette);

      /* Actualiza los frames animados de agua/lava en el atlas. */
      const updates = this.textures.updateAnimations(performance.now() / 1000);
      if (updates.length > 0) {
        gl.bindTexture(gl.TEXTURE_2D, this.atlasTexture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.textures.atlasCanvas);
      }

      gl.viewport(0, 0, this.width, this.height);
      gl.clearColor(fog.color[0], fog.color[1], fog.color[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.frontFace(gl.CCW);
      gl.disable(gl.BLEND);

      this.drawSky(world, palette);
      if (world.dimension !== 'nether') {
        this.drawCelestialBodies(world, palette);
      }
      this.drawChunks(world, palette, fog, cameraData);
      this.drawItemEntities(entities, cameraData);
      this.drawEntities(entities);
      if (state.player && state.player.perspective !== 0) {
        this.drawPlayerModel(state.player);
      }
      this.drawParticles(particles, cameraData);
      if (world.dimension !== 'nether') {
        this.drawClouds(world, palette);
      }
      this.drawHighlight(target);
      if (crackStage >= 0) this.drawCracks(target, crackStage);
      this.drawHands(state);

      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
      return this.stats;
    }

    screenshot() {
      try {
        const url = this.canvas.toDataURL('image/png');
        const a = document.createElement('a');
        const stamp = new Date().toISOString().replace(/[:.]/g, '-');
        a.href = url;
        a.download = 'cubemundo-' + stamp + '.png';
        a.click();
      } catch (e) {
        console.warn('No se pudo guardar la captura', e);
      }
    }
  }

  VC.Batch = Batch;
  VC.Renderer = Renderer;
})();
