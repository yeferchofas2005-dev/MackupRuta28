(function (global) {
  'use strict';

  const Ruta28 = (global.Ruta28 = global.Ruta28 || {});

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.engineOsc = null;
      this.engineGain = null;
      this.driftNoise = null;
      this.driftGain = null;
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
      if (!this.enabled) {
        this.stopEngine();
      }
    }

    playBeep(freq, duration, type, volume) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(volume || 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    playClick() {
      this.playBeep(620, 0.05, 'triangle', 0.05);
    }

    playConfirm() {
      this.playBeep(520, 0.08, 'triangle', 0.07);
      setTimeout(() => this.playBeep(780, 0.12, 'triangle', 0.07), 65);
    }

    playCountdown(isGo) {
      if (isGo) {
        this.playBeep(880, 0.35, 'sawtooth', 0.1);
      } else {
        this.playBeep(440, 0.16, 'square', 0.07);
      }
    }

    startEngine() {
      const ctx = this.ensureContext();
      if (!ctx || this.engineOsc) return;

      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      filter.type = 'lowpass';
      filter.frequency.value = 260;
      gain.gain.value = 0.03;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();

      this.engineOsc = osc;
      this.engineFilter = filter;
      this.engineGain = gain;
    }

    updateEngine(speedRatio, isNitro, isDrifting) {
      if (!this.enabled || !this.engineOsc || !this.ctx) return;
      const now = this.ctx.currentTime;
      const rpmFreq = 52 + speedRatio * 145 + (isNitro ? 45 : 0);
      this.engineOsc.frequency.setTargetAtTime(rpmFreq, now, 0.05);
      this.engineFilter.frequency.setTargetAtTime(240 + speedRatio * 650 + (isNitro ? 500 : 0), now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.03 + speedRatio * 0.05 + (isDrifting ? 0.02 : 0), now, 0.05);
    }

    stopEngine() {
      if (this.engineOsc) {
        try { this.engineOsc.stop(); } catch (_) {}
        try { this.engineOsc.disconnect(); } catch (_) {}
        this.engineOsc = null;
        this.engineGain = null;
      }
    }
  }

  Ruta28.audio = new AudioEngine();
})(window);
