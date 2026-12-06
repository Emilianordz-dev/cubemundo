/* ============================================================================
 * Cubemundo — sound.js
 * Sonido 100 % sintetizado con Web Audio API. Sin archivos externos.
 * Pasos, golpes, criaturas, interfaz, ambiente y música generativa.
 * ==========================================================================*/
'use strict';

(function () {
  const VC = window.VC;
  const U = VC.utils;

  class SoundEngine {
    constructor(settings) {
      this.settings = settings || { volume: 0.8, music: 0.3 };
      this.ctx = null;
      this.master = null;
      this.sfx = null;
      this.music = null;
      this.noiseBuffer = null;
      this.started = false;
      this.enabled = true;
      this.footTimer = 0;
      this.ambientTimer = 3;
      this.musicTimer = 10;
      this.cricketTimer = 2;
      this.lastDig = 0;
    }

    init() {
      if (this.started) {
        this.resume();
        return;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      try {
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 1;
        const compressor = this.ctx.createDynamicsCompressor();
        compressor.threshold.value = -12;
        compressor.ratio.value = 8;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.25;
        this.master.connect(compressor);
        compressor.connect(this.ctx.destination);

        this.sfx = this.ctx.createGain();
        this.sfx.gain.value = U.clamp(this.settings.volume, 0, 1);
        this.sfx.connect(this.master);

        this.music = this.ctx.createGain();
        this.music.gain.value = U.clamp(this.settings.music, 0, 1) * 0.5;
        this.music.connect(this.master);

        this.buildNoise();
        this.started = true;
        this.resume();
      } catch (e) {
        console.warn('Audio no disponible:', e);
        this.ctx = null;
      }
    }

    resume() {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    buildNoise() {
      const seconds = 2;
      const length = this.ctx.sampleRate * seconds;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    setVolume(v) {
      this.settings.volume = v;
      if (this.sfx) this.sfx.gain.setTargetAtTime(U.clamp(v, 0, 1), this.ctx.currentTime, 0.02);
    }

    setMusicVolume(v) {
      this.settings.music = v;
      if (this.music) this.music.gain.setTargetAtTime(U.clamp(v, 0, 1) * 0.5, this.ctx.currentTime, 0.05);
    }

    /* ---------------------------------------------------------------------
     * Primitivas
     * -------------------------------------------------------------------*/
    now() {
      return this.ctx ? this.ctx.currentTime : 0;
    }

    tone(freq, duration, options = {}) {
      if (!this.ctx || !this.enabled) return;
      const t = this.now() + (options.delay || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = options.type || 'sine';
      osc.frequency.setValueAtTime(Math.max(20, freq), t);
      if (options.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.endFreq), t + duration);
      }
      const volume = options.gain === undefined ? 0.12 : options.gain;
      const attack = options.attack === undefined ? 0.008 : options.attack;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(volume, t + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(gain);
      let dest = options.dest || this.sfx;
      if (options.pan !== undefined && this.ctx.createStereoPanner) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = U.clamp(options.pan, -1, 1);
        gain.connect(panner);
        panner.connect(dest);
      } else {
        gain.connect(dest);
      }
      osc.start(t);
      osc.stop(t + duration + 0.02);
    }

    noise(duration, options = {}) {
      if (!this.ctx || !this.enabled || !this.noiseBuffer) return;
      const t = this.now() + (options.delay || 0);
      const source = this.ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      source.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = options.filter || 'bandpass';
      filter.frequency.setValueAtTime(options.freq || 1000, t);
      if (options.endFreq) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, options.endFreq), t + duration);
      }
      filter.Q.value = options.q === undefined ? 0.8 : options.q;
      const gain = this.ctx.createGain();
      const volume = options.gain === undefined ? 0.1 : options.gain;
      const attack = options.attack === undefined ? 0.005 : options.attack;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(volume, t + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      source.connect(filter);
      filter.connect(gain);
      let dest = options.dest || this.sfx;
      if (options.pan !== undefined && this.ctx.createStereoPanner) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = U.clamp(options.pan, -1, 1);
        gain.connect(panner);
        panner.connect(dest);
      } else {
        gain.connect(dest);
      }
      source.start(t);
      source.stop(t + duration + 0.02);
    }

    materialProfile(material) {
      switch (material) {
        case 'grass': return { freq: 780, q: 0.7, gain: 0.045, type: 'bandpass' };
        case 'dirt': return { freq: 620, q: 0.9, gain: 0.05, type: 'bandpass' };
        case 'sand': return { freq: 2400, q: 0.6, gain: 0.04, type: 'highpass' };
        case 'stone': return { freq: 1500, q: 1.0, gain: 0.06, type: 'bandpass' };
        case 'wood': return { freq: 520, q: 1.1, gain: 0.065, type: 'bandpass' };
        case 'glass': return { freq: 2800, q: 1.4, gain: 0.05, type: 'bandpass' };
        case 'wool': return { freq: 380, q: 0.7, gain: 0.04, type: 'lowpass' };
        case 'snow': return { freq: 1100, q: 0.7, gain: 0.045, type: 'bandpass' };
        case 'plant': return { freq: 1000, q: 0.6, gain: 0.035, type: 'bandpass' };
        case 'water': return { freq: 900, q: 0.6, gain: 0.05, type: 'bandpass' };
        case 'lava': return { freq: 220, q: 0.8, gain: 0.06, type: 'lowpass' };
        default: return { freq: 900, q: 1, gain: 0.045, type: 'bandpass' };
      }
    }

    /* ---------------------------------------------------------------------
     * Interfaz
     * -------------------------------------------------------------------*/
    playUIClick() {
      this.init();
      this.tone(620, 0.04, { type: 'square', gain: 0.035 });
      this.tone(930, 0.05, { type: 'square', gain: 0.02, delay: 0.03 });
    }

    playUIOpen() {
      this.init();
      this.tone(392, 0.08, { type: 'triangle', gain: 0.05 });
      this.tone(587, 0.1, { type: 'triangle', gain: 0.04, delay: 0.06 });
    }

    playUIClose() {
      this.init();
      this.tone(500, 0.07, { type: 'triangle', gain: 0.04 });
      this.tone(330, 0.09, { type: 'triangle', gain: 0.035, delay: 0.05 });
    }

    playError() {
      this.init();
      this.tone(180, 0.18, { type: 'square', gain: 0.04, endFreq: 120 });
    }

    playCraft() {
      this.init();
      this.tone(523, 0.08, { type: 'triangle', gain: 0.06 });
      this.tone(784, 0.12, { type: 'triangle', gain: 0.05, delay: 0.06 });
      this.noise(0.06, { freq: 2200, gain: 0.025, delay: 0.01 });
    }

    /* ---------------------------------------------------------------------
     * Bloques y pasos
     * -------------------------------------------------------------------*/
    playFootstep(material, sprint = false) {
      const p = this.materialProfile(material);
      const gain = p.gain * (sprint ? 1.35 : 1);
      this.noise(0.075, {
        filter: p.type,
        freq: p.freq * (0.9 + Math.random() * 0.2),
        q: p.q,
        gain,
        attack: 0.003
      });
      if (material === 'stone' || material === 'wood') {
        this.tone(material === 'stone' ? 180 : 120, 0.05, { type: 'triangle', gain: 0.018 });
      }
    }

    playDig(material) {
      if (!this.ctx) return;
      const t = this.now();
      if (t - this.lastDig < 0.12) return;
      this.lastDig = t;
      const p = this.materialProfile(material);
      this.noise(0.055, {
        filter: p.type,
        freq: p.freq * (0.8 + Math.random() * 0.4),
        q: p.q,
        gain: p.gain * 0.7,
        attack: 0.002
      });
    }

    playBreak(material) {
      const p = this.materialProfile(material);
      this.noise(0.18, {
        filter: p.type,
        freq: p.freq * 0.8,
        endFreq: p.freq * 0.35,
        q: p.q,
        gain: p.gain * 2.1,
        attack: 0.002
      });
      this.tone(material === 'stone' ? 120 : 160, 0.13, {
        type: 'triangle',
        gain: 0.035,
        endFreq: 70
      });
      if (material === 'glass') {
        for (let i = 0; i < 3; i++) {
          this.noise(0.05, { filter: 'highpass', freq: 3000 + i * 600, gain: 0.035, delay: i * 0.03 });
        }
      }
    }

    playPlace(material) {
      const p = this.materialProfile(material);
      this.noise(0.07, { filter: p.type, freq: p.freq, q: p.q, gain: p.gain * 1.2, attack: 0.001 });
      this.tone(material === 'wood' ? 190 : 140, 0.07, { type: 'triangle', gain: 0.03, endFreq: 90 });
    }

    playPickup() {
      this.init();
      this.tone(680, 0.06, { type: 'sine', gain: 0.04, endFreq: 980 });
      this.tone(1020, 0.05, { type: 'sine', gain: 0.027, delay: 0.045 });
    }

    playEat() {
      this.init();
      for (let i = 0; i < 3; i++) {
        this.noise(0.06, {
          filter: 'bandpass', freq: 1200 + Math.random() * 700,
          q: 1.2, gain: 0.055, delay: i * 0.12
        });
      }
    }

    playSplash() {
      this.init();
      this.noise(0.35, { filter: 'lowpass', freq: 1800, endFreq: 350, gain: 0.12, q: 0.7 });
      this.tone(300, 0.2, { type: 'sine', gain: 0.03, endFreq: 90 });
    }

    playSwim() {
      this.noise(0.16, { filter: 'bandpass', freq: 800, q: 0.6, gain: 0.035 });
    }

    playHurt() {
      this.init();
      this.tone(210, 0.16, { type: 'sawtooth', gain: 0.07, endFreq: 90 });
      this.noise(0.09, { filter: 'bandpass', freq: 600, gain: 0.05 });
    }

    playFall() {
      this.tone(100, 0.25, { type: 'triangle', gain: 0.08, endFreq: 45 });
      this.noise(0.2, { filter: 'lowpass', freq: 300, gain: 0.06 });
    }

    /* ---------------------------------------------------------------------
     * Criaturas
     * -------------------------------------------------------------------*/
    playMobAmbient(type, pan = 0) {
      this.init();
      if (!this.ctx) return;
      if (type === 'pig') {
        this.tone(310, 0.14, { type: 'sawtooth', gain: 0.035, endFreq: 220, pan });
        this.tone(270, 0.1, { type: 'sawtooth', gain: 0.025, endFreq: 180, delay: 0.16, pan });
      } else if (type === 'cow') {
        this.tone(150, 0.55, { type: 'sawtooth', gain: 0.035, endFreq: 105, attack: 0.08, pan });
        this.noise(0.4, { filter: 'lowpass', freq: 500, gain: 0.018, pan });
      } else if (type === 'sheep') {
        for (let i = 0; i < 3; i++) {
          this.tone(420 + i * 24, 0.13, { type: 'triangle', gain: 0.025, endFreq: 360, delay: i * 0.11, pan });
        }
      } else if (type === 'chicken') {
        for (let i = 0; i < 2; i++) {
          this.tone(820, 0.08, { type: 'square', gain: 0.022, endFreq: 580, delay: i * 0.13, pan });
        }
      } else if (type === 'rabbit') {
        this.tone(1250, 0.12, { type: 'sine', gain: 0.025, endFreq: 900, pan });
        this.noise(0.06, { filter: 'highpass', freq: 2400, gain: 0.012, pan });
      } else if (type === 'wolf') {
        this.tone(180, 0.35, { type: 'sawtooth', gain: 0.035, endFreq: 120, attack: 0.04, pan });
        this.noise(0.18, { filter: 'bandpass', freq: 420, gain: 0.018, pan });
      } else if (type === 'pigman') {
        this.tone(155, 0.28, { type: 'sawtooth', gain: 0.035, endFreq: 110, pan });
        this.noise(0.16, { filter: 'bandpass', freq: 360, gain: 0.018, pan });
      } else if (type === 'skeleton') {
        for (let i = 0; i < 4; i++) {
          this.noise(0.035, { filter: 'bandpass', freq: 1800 + i * 250, q: 2, gain: 0.025, delay: i * 0.07, pan });
        }
      } else if (type === 'spider') {
        for (let i = 0; i < 3; i++) {
          this.noise(0.05, { filter: 'highpass', freq: 2200, gain: 0.016, delay: i * 0.06, pan });
        }
        this.tone(520, 0.1, { type: 'square', gain: 0.012, endFreq: 420, pan });
      } else {
        this.tone(82, 0.55, { type: 'sawtooth', gain: 0.035, endFreq: 64, attack: 0.06, pan });
        this.noise(0.35, { filter: 'bandpass', freq: 240, gain: 0.02, pan });
      }
    }

    playMobHurt(type) {
      this.init();
      const base = type === 'zombie' ? 95 :
        type === 'cow' ? 170 :
        type === 'sheep' ? 420 :
        type === 'chicken' ? 760 :
        type === 'rabbit' ? 1050 :
        type === 'pigman' ? 230 :
        type === 'skeleton' ? 240 :
        type === 'creeper' ? 190 :
        type === 'spider' ? 380 : 280;
      this.tone(base, 0.16, { type: 'square', gain: 0.04, endFreq: base * 0.6 });
      this.noise(0.1, { filter: 'bandpass', freq: base * 3, gain: 0.03 });
    }

    playMobDeath(type) {
      this.init();
      const base = type === 'zombie' ? 80 :
        type === 'pigman' ? 170 :
        type === 'skeleton' ? 300 :
        type === 'creeper' ? 160 :
        type === 'spider' ? 520 : 220;
      this.tone(base, 0.45, { type: 'sawtooth', gain: 0.05, endFreq: 40 });
      this.noise(0.3, { filter: 'lowpass', freq: 500, gain: 0.025 });
    }

    playCreeperHiss() {
      this.init();
      if (!this.ctx) return;
      this.noise(1.3, {
        filter: 'highpass',
        freq: 1200,
        endFreq: 3200,
        q: 0.7,
        gain: 0.055,
        attack: 0.15
      });
      this.tone(95, 1.2, { type: 'sawtooth', gain: 0.012, endFreq: 150, attack: 0.2 });
    }

    playExplosion() {
      this.init();
      if (!this.ctx) return;
      this.noise(0.9, {
        filter: 'lowpass',
        freq: 900,
        endFreq: 120,
        q: 0.8,
        gain: 0.22,
        attack: 0.002
      });
      this.tone(65, 0.7, { type: 'sine', gain: 0.12, endFreq: 28 });
      this.tone(120, 0.35, { type: 'triangle', gain: 0.06, endFreq: 45 });
    }

    playPortalIgnite() {
      this.init();
      if (!this.ctx) return;
      this.noise(0.55, {
        filter: 'bandpass', freq: 900, endFreq: 2400, q: 1.2, gain: 0.06, attack: 0.01
      });
      this.tone(180, 0.35, { type: 'triangle', gain: 0.035, endFreq: 420 });
      this.tone(90, 0.5, { type: 'sine', gain: 0.03, endFreq: 60 });
    }

    playPortalTravel() {
      this.init();
      if (!this.ctx) return;
      this.noise(0.9, {
        filter: 'lowpass', freq: 1800, endFreq: 180, q: 0.8, gain: 0.12, attack: 0.05
      });
      this.tone(110, 0.85, { type: 'sine', gain: 0.06, endFreq: 42 });
      this.tone(330, 0.5, { type: 'triangle', gain: 0.025, endFreq: 120, delay: 0.08 });
    }

    playNetherAmbient() {
      this.tone(48, 1.8, { type: 'sawtooth', gain: 0.018, endFreq: 38, attack: 0.4 });
      this.noise(1.4, { filter: 'lowpass', freq: 220, gain: 0.012, attack: 0.3, pan: -0.3 });
    }

    playZombieAlert() {
      this.tone(72, 0.4, { type: 'sawtooth', gain: 0.045, endFreq: 58 });
    }

    /* ---------------------------------------------------------------------
     * Ambiente y música
     * -------------------------------------------------------------------*/
    update(dt, options = {}) {
      if (!this.ctx || !this.enabled) return;
      const night = !!options.night;
      const underwater = !!options.underwater;
      this.ambientTimer -= dt;
      this.musicTimer -= dt;
      this.cricketTimer -= dt;

      if (this.ambientTimer <= 0) {
        this.ambientTimer = underwater ? 8 : (night ? 7 : 6 + Math.random() * 8);
        if (night) {
          this.tone(120, 0.5, { type: 'sine', gain: 0.008, endFreq: 90 });
        } else if (!underwater) {
          const base = 2400 + Math.random() * 1400;
          for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) {
            this.tone(base + i * 140, 0.06, {
              type: 'sine', gain: 0.012, delay: i * 0.08, endFreq: base + i * 220
            });
          }
        }
      }

      if (night && this.cricketTimer <= 0) {
        this.cricketTimer = 0.5 + Math.random() * 1.2;
        const t = this.now();
        for (let i = 0; i < 3; i++) {
          this.tone(4200, 0.025, {
            type: 'square', gain: 0.004, delay: i * 0.055
          });
        }
      }

      if (this.musicTimer <= 0) {
        this.musicTimer = 22 + Math.random() * 18;
        this.playMusicPhrase(night);
      }
    }

    playMusicPhrase(night) {
      if (!this.ctx) return;
      const scale = night
        ? [220, 261.63, 293.66, 329.63, 392]
        : [261.63, 293.66, 329.63, 392, 440];
      const root = scale[Math.floor(Math.random() * scale.length)];
      const chord = [root, root * 1.25, root * 1.5];
      const t = this.now() + 0.1;
      for (const f of chord) {
        this.tone(f, 8 + Math.random() * 4, {
          type: 'sine',
          gain: 0.018,
          attack: 2.5,
          dest: this.music,
          delay: 0.1
        });
        this.tone(f * 0.5, 9, {
          type: 'triangle',
          gain: 0.008,
          attack: 3,
          dest: this.music,
          delay: 0.2
        });
      }
      for (let i = 0; i < 4; i++) {
        if (Math.random() < 0.55) {
          const note = scale[Math.floor(Math.random() * scale.length)] * 2;
          this.tone(note, 1.2, {
            type: 'sine',
            gain: 0.012,
            attack: 0.02,
            dest: this.music,
            delay: 1.5 + i * 1.4 + Math.random()
          });
        }
      }
    }
  }

  VC.SoundEngine = SoundEngine;
})();
