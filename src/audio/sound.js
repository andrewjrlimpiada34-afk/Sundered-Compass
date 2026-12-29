import * as THREE from 'three';

/**
 * Master Web Audio API Manager for The Sundered Compass.
 * - Safe first-user-gesture unlock (mandatory for Android WebView, Chrome, Safari)
 * - 4 independent persisted gain buses: Master, Ambience/Environment, SFX, Music
 * - Dynamic underwater BiquadFilter low-pass node + subtle pause muffling
 * - 3D spatial AudioListener synced to Three.js camera + PannerNode factory
 * - Optional .ogg/.mp3 ambience stem loader (from public/assets/audio/stems.json)
 *   with seamless procedural Web Audio fallback and zero 404 console spam
 * - Auto-mute / suspend whenever the app or browser tab loses focus (PC & Android)
 */
export class SoundManager {
  constructor(state) {
    this.state = state;
    this.ctx = null;
    this.unlocked = false;
    this._unlockHooks = new Set();

    // Gain buses
    this.masterGain = null;
    this.focusGain = null; // Smoothly fades to 0 on tab/window blur
    this.ambienceGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.underwaterFilter = null; // Dynamic low-pass filter for underwater submersion / Map 4

    // Shared looping procedural noise buffers (created once on unlock)
    this.whiteNoiseBuffer = null;
    this.pinkNoiseBuffer = null;

    // Optional external .ogg/.mp3 stem registry & decoded buffer cache
    this._stemManifest = null;
    this._stemBuffers = new Map();

    // State flags
    this._isFocused = typeof document !== 'undefined' ? !document.hidden : true;
    this._isPaused = false;
    this._underwaterAmount = 0; // 0 = air, 1 = deep underwater

    // Reusable vectors for 3D listener sync
    this._camPos = new THREE.Vector3();
    this._camFwd = new THREE.Vector3();
    this._camUp = new THREE.Vector3();

    this._bindUnlockGestures();
    this._bindFocusAndVisibility();
    this._bindStateSettings();
  }

  onUnlock(fn) {
    if (this.unlocked) {
      fn(this);
      return () => {};
    }
    this._unlockHooks.add(fn);
    return () => this._unlockHooks.delete(fn);
  }

  _bindUnlockGestures() {
    if (typeof window === 'undefined') return;
    const events = ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'click'];
    const handleGesture = () => {
      this.unlock();
      if (this.unlocked) {
        for (const ev of events) {
          window.removeEventListener(ev, handleGesture, true);
        }
      }
    };
    for (const ev of events) {
      window.addEventListener(ev, handleGesture, { capture: true, passive: true });
    }
  }

  unlock() {
    if (typeof window === 'undefined') return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      } catch {
        this.ctx = new AudioCtx();
      }
      this._buildGraph();
      this._generateNoiseBuffers();
      this._loadOptionalStemManifest();
    }

    if (this.ctx.state === 'suspended' && this._isFocused) {
      this.ctx.resume().catch(() => {});
    }

    if (!this.unlocked) {
      this.unlocked = true;
      this.applyVolumes();
      for (const fn of this._unlockHooks) {
        try {
          fn(this);
        } catch (err) {
          console.warn('[SoundManager] unlock listener failed:', err);
        }
      }
      this._unlockHooks.clear();
    }
    return true;
  }

  _buildGraph() {
    const ctx = this.ctx;
    this.focusGain = ctx.createGain();
    this.focusGain.gain.value = this._isFocused ? 1.0 : 0.0;
    this.focusGain.connect(ctx.destination);

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this._getSettingVolume('masterVolume', 0.85);
    this.masterGain.connect(this.focusGain);

    // Dynamic low-pass filter applied to world ambience & 3D world SFX when underwater or paused
    this.underwaterFilter = ctx.createBiquadFilter();
    this.underwaterFilter.type = 'lowpass';
    this.underwaterFilter.frequency.value = 18000;
    this.underwaterFilter.Q.value = 0.7;
    this.underwaterFilter.connect(this.masterGain);

    this.ambienceGain = ctx.createGain();
    this.ambienceGain.gain.value = this._getSettingVolume('ambienceVolume', 0.75);
    this.ambienceGain.connect(this.underwaterFilter);

    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = this._getSettingVolume('sfxVolume', 0.85);
    this.sfxGain.connect(this.masterGain);

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = this._getSettingVolume('musicVolume', 0.65);
    this.musicGain.connect(this.masterGain);
  }

  _generateNoiseBuffers() {
    const ctx = this.ctx;
    const sampleRate = ctx.sampleRate;
    const durationSec = 3.0;
    const length = Math.floor(sampleRate * durationSec);

    // 1. White noise buffer
    const white = ctx.createBuffer(1, length, sampleRate);
    const wData = white.getChannelData(0);
    for (let i = 0; i < length; i++) {
      wData[i] = Math.random() * 2 - 1;
    }
    this.whiteNoiseBuffer = white;

    // 2. Warm Pink noise buffer (Paul Kellet's filter) — ideal for wind, surf, brook & rain
    const pink = ctx.createBuffer(1, length, sampleRate);
    const pData = pink.getChannelData(0);
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < length; i++) {
      const wn = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + wn * 0.0555179;
      b1 = 0.99332 * b1 + wn * 0.0750759;
      b2 = 0.96900 * b2 + wn * 0.1538520;
      b3 = 0.86650 * b3 + wn * 0.3104856;
      b4 = 0.55000 * b4 + wn * 0.5329522;
      b5 = -0.7616 * b5 - wn * 0.0168980;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + wn * 0.5362) * 0.085;
      b6 = wn * 0.115926;
    }
    // Crossfade end -> start over 256 samples for clickless seamless looping
    const fade = 256;
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      pData[length - fade + i] = pData[length - fade + i] * (1 - t) + pData[i] * t;
    }
    this.pinkNoiseBuffer = pink;
  }

  async _loadOptionalStemManifest() {
    try {
      const res = await fetch('./assets/audio/stems.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const json = await res.json();
      this._stemManifest = json?.stems || {};
    } catch {
      this._stemManifest = {};
    }
  }

  /**
   * Optional .ogg/.mp3 stem loader: returns decoded AudioBuffer if configured in
   * public/assets/audio/stems.json, otherwise returns null cleanly so procedural audio runs.
   */
  async loadOptionalStem(stemKey) {
    if (!this.ctx || !this._stemManifest) return null;
    const url = this._stemManifest[stemKey];
    if (!url) return null;
    if (this._stemBuffers.has(stemKey)) return this._stemBuffers.get(stemKey);

    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(arr);
      this._stemBuffers.set(stemKey, decoded);
      return decoded;
    } catch {
      return null;
    }
  }

  _getSettingVolume(key, fallback) {
    const val = this.state?.data?.settings?.[key];
    return typeof val === 'number' ? THREE.MathUtils.clamp(val, 0, 1) : fallback;
  }

  _bindStateSettings() {
    if (!this.state) return;
    this.state.on('settings', () => this.applyVolumes());
    this.state.on('screen', (screen) => {
      this.setPaused(screen === 'paused');
    });
  }

  applyVolumes() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const master = this._getSettingVolume('masterVolume', 0.85);
    const ambience = this._getSettingVolume('ambienceVolume', 0.75);
    const sfx = this._getSettingVolume('sfxVolume', 0.85);
    const music = this._getSettingVolume('musicVolume', 0.65);

    this.masterGain.gain.setTargetAtTime(master, now, 0.04);
    this.ambienceGain.gain.setTargetAtTime(ambience * (this._isPaused ? 0.35 : 1.0), now, 0.08);
    this.sfxGain.gain.setTargetAtTime(sfx, now, 0.04);
    this.musicGain.gain.setTargetAtTime(music * (this._isPaused ? 0.45 : 1.0), now, 0.08);
  }

  setPaused(paused) {
    this._isPaused = Boolean(paused);
    this.applyVolumes();
    this._updateFilterCutoff();
  }

  /**
   * Modulates dynamic BiquadFilter low-pass node smoothly (0 = open air, 1 = deep underwater).
   */
  setUnderwaterAmount(amount) {
    const clamped = THREE.MathUtils.clamp(amount, 0, 1);
    if (Math.abs(clamped - this._underwaterAmount) < 0.005) return;
    this._underwaterAmount = clamped;
    this._updateFilterCutoff();
  }

  _updateFilterCutoff() {
    if (!this.ctx || !this.underwaterFilter) return;
    const now = this.ctx.currentTime;
    // Exponential feel: 18kHz in open air down to ~420Hz deep underwater (or 1800Hz paused)
    let targetFreq = 18000;
    if (this._underwaterAmount > 0.01) {
      targetFreq = 18000 * Math.pow(420 / 18000, this._underwaterAmount);
    }
    if (this._isPaused) {
      targetFreq = Math.min(targetFreq, 1800);
    }
    const targetQ = 0.7 + this._underwaterAmount * 2.2;
    this.underwaterFilter.frequency.setTargetAtTime(targetFreq, now, 0.14);
    this.underwaterFilter.Q.setTargetAtTime(targetQ, now, 0.14);
  }

  _bindFocusAndVisibility() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const muteForBackground = () => {
      this._isFocused = false;
      if (!this.ctx || !this.focusGain) return;
      const now = this.ctx.currentTime;
      this.focusGain.gain.cancelScheduledValues(now);
      this.focusGain.gain.setTargetAtTime(0.0, now, 0.04);
      setTimeout(() => {
        if (!this._isFocused && this.ctx && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      }, 160);
    };

    const resumeForForeground = () => {
      if (document.hidden) return;
      this._isFocused = true;
      if (!this.ctx || !this.focusGain) return;
      if (this.ctx.state === 'suspended' && this.unlocked) {
        this.ctx.resume().catch(() => {});
      }
      const now = this.ctx.currentTime;
      this.focusGain.gain.cancelScheduledValues(now);
      this.focusGain.gain.setTargetAtTime(1.0, now, 0.08);
    };

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) muteForBackground();
      else resumeForForeground();
    });
    window.addEventListener('blur', muteForBackground);
    window.addEventListener('pagehide', muteForBackground);
    window.addEventListener('focus', resumeForForeground);
  }

  /**
   * Sync the Web Audio 3D AudioListener directly to the Three.js camera each frame.
   */
  updateListener(camera) {
    if (!this.ctx || !this.unlocked || !camera) return;
    const listener = this.ctx.listener;
    camera.getWorldPosition(this._camPos);
    camera.getWorldDirection(this._camFwd);
    this._camUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();

    const now = this.ctx.currentTime;
    if (listener.positionX) {
      listener.positionX.setTargetAtTime(this._camPos.x, now, 0.02);
      listener.positionY.setTargetAtTime(this._camPos.y, now, 0.02);
      listener.positionZ.setTargetAtTime(this._camPos.z, now, 0.02);
      listener.forwardX.setTargetAtTime(this._camFwd.x, now, 0.02);
      listener.forwardY.setTargetAtTime(this._camFwd.y, now, 0.02);
      listener.forwardZ.setTargetAtTime(this._camFwd.z, now, 0.02);
      listener.upX.setTargetAtTime(this._camUp.x, now, 0.02);
      listener.upY.setTargetAtTime(this._camUp.y, now, 0.02);
      listener.upZ.setTargetAtTime(this._camUp.z, now, 0.02);
    } else if (listener.setPosition) {
      listener.setPosition(this._camPos.x, this._camPos.y, this._camPos.z);
      listener.setOrientation(
        this._camFwd.x,
        this._camFwd.y,
        this._camFwd.z,
        this._camUp.x,
        this._camUp.y,
        this._camUp.z
      );
    }
  }

  /**
   * Create a 3D spatial PannerNode positioned in world space (meters).
   */
  createPanner(position, { refDistance = 5.0, maxDistance = 55.0, rolloffFactor = 1.25 } = {}) {
    if (!this.ctx) return null;
    const panner = this.ctx.createPanner();
    panner.panningModel = 'equalpower'; // Clean stereo pan + ultra-low CPU on Android
    panner.distanceModel = 'inverse';
    panner.refDistance = refDistance;
    panner.maxDistance = maxDistance;
    panner.rolloffFactor = rolloffFactor;
    panner.coneInnerAngle = 360;
    panner.coneOuterAngle = 360;

    if (position) {
      this.setPannerPosition(panner, position);
    }
    return panner;
  }

  setPannerPosition(panner, pos) {
    if (!panner || !this.ctx || !pos) return;
    const now = this.ctx.currentTime;
    if (panner.positionX) {
      panner.positionX.setValueAtTime(pos.x, now);
      panner.positionY.setValueAtTime(pos.y, now);
      panner.positionZ.setValueAtTime(pos.z, now);
    } else if (panner.setPosition) {
      panner.setPosition(pos.x, pos.y, pos.z);
    }
  }

  createNoiseSource(type = 'pink') {
    if (!this.ctx) return null;
    const src = this.ctx.createBufferSource();
    src.buffer = type === 'white' ? this.whiteNoiseBuffer : this.pinkNoiseBuffer;
    src.loop = true;
    return src;
  }
}
