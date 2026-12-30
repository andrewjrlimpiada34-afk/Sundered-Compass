/**
 * Procedural SFX & Gentle Ambient Acoustic Melody Engine for The Sundered Compass.
 * Includes:
 *   - Surface-aware footsteps: grass, wood, stone, snow, sand, water_shallow, underwater
 *   - Unique-pitch NPC dialogue talk blip murmurs (deterministic per npcId)
 *   - Spatialized 3D wildlife calls: bark, fox_yip, ram_grunt, gull, macaque, whale_pulse, chicken_cluck
 *   - UI clicks, jump/land, repair hammering, Compass Pulse, collectible sparkle
 *   - Quest-complete pentatonic arpeggio & Waygate Seal unlock resonant chord
 *   - Gentle generative acoustic harp/marimba melody cues on the Music bus
 */

const BIOME_SCALES = {
  map_01_briarhaven: [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25], // D major / warm pastoral pentatonic
  map_02_ironpeak: [261.63, 293.66, 349.23, 392.0, 466.16, 523.25], // Crisp alpine Dorian
  map_03_solis_cay: [329.63, 392.0, 440.0, 493.88, 587.33, 659.25], // Bright coastal Lydian-pentatonic
  map_04_abyssal_shelf: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0], // Ethereal A minor depths
  map_05_convergent_reach: [293.66, 369.99, 440.0, 493.88, 587.33, 739.99], // Grand harmonic D9
};

export class SfxManager {
  constructor(sound) {
    this.sound = sound;
    this._musicTimer = 7.5; // First gentle acoustic motif arrives a few seconds after unlock
  }

  _ready() {
    return Boolean(this.sound.unlocked && this.sound.ctx);
  }

  _routeNode(worldPos, bus, pannerOpts) {
    if (!worldPos) return { dest: bus, cleanup: null };
    const panner = this.sound.createPanner(worldPos, pannerOpts);
    panner.connect(bus);
    return {
      dest: panner,
      cleanup: (ms = 1200) => setTimeout(() => panner.disconnect(), ms),
    };
  }

  // -------------------------------------------------------------------------
  // 1. Surface-Aware Procedural Footsteps (7 surfaces)
  // -------------------------------------------------------------------------

  playFootstep(surface = 'grass', { isSprinting = false } = {}) {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const vol = isSprinting ? 1.18 : 0.88;
    const jitter = 0.92 + Math.random() * 0.16;

    if (surface === 'wood') {
      // Hollow resonant cedar bridge plank knock
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(78 * jitter, now + 0.085);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.2 * vol, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
      osc.connect(g).connect(this.sound.sfxGain);
      osc.start(now);
      osc.stop(now + 0.11);

      // Subtle heel tap overtone
      const click = this.sound.createNoiseSource('white');
      const bp = ctx.createBiquadFilter();
      const cg = ctx.createGain();
      bp.type = 'bandpass';
      bp.frequency.value = 620 * jitter;
      bp.Q.value = 2.4;
      cg.gain.setValueAtTime(0.09 * vol, now);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      click.connect(bp).connect(cg).connect(this.sound.sfxGain);
      click.start(now);
      click.stop(now + 0.055);
      return;
    }

    if (surface === 'stone') {
      const src = this.sound.createNoiseSource('white');
      const hp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      hp.type = 'bandpass';
      hp.frequency.value = 1750 * jitter;
      hp.Q.value = 2.8;
      g.gain.setValueAtTime(0.15 * vol, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      src.connect(hp).connect(g).connect(this.sound.sfxGain);
      src.start(now);
      src.stop(now + 0.06);
      return;
    }

    if (surface === 'snow') {
      // Crunchy alpine snow/scree granular scrunch
      const src = this.sound.createNoiseSource('white');
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200 * jitter, now);
      bp.frequency.linearRampToValueAtTime(1100 * jitter, now + 0.12);
      bp.Q.value = 1.2;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14 * vol, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      src.connect(bp).connect(g).connect(this.sound.sfxGain);
      src.start(now);
      src.stop(now + 0.14);
      return;
    }

    if (surface === 'sand') {
      const src = this.sound.createNoiseSource('pink');
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      bp.type = 'bandpass';
      bp.frequency.value = 1350 * jitter;
      bp.Q.value = 0.9;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.12 * vol, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      src.connect(bp).connect(g).connect(this.sound.sfxGain);
      src.start(now);
      src.stop(now + 0.12);
      return;
    }

    if (surface === 'water_shallow') {
      // Sparkling splash burst + tiny bubble bloop
      const src = this.sound.createNoiseSource('white');
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600 * jitter, now);
      bp.frequency.exponentialRampToValueAtTime(620, now + 0.18);
      bp.Q.value = 1.1;
      g.gain.setValueAtTime(0.16 * vol, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
      src.connect(bp).connect(g).connect(this.sound.sfxGain);
      src.start(now);
      src.stop(now + 0.21);

      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340 * jitter, now + 0.03);
      osc.frequency.exponentialRampToValueAtTime(680 * jitter, now + 0.11);
      og.gain.setValueAtTime(0.06 * vol, now + 0.03);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(og).connect(this.sound.sfxGain);
      osc.start(now + 0.03);
      osc.stop(now + 0.13);
      return;
    }

    if (surface === 'underwater') {
      // Muffled fin kick whoosh
      const src = this.sound.createNoiseSource('pink');
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340 * jitter, now);
      lp.frequency.exponentialRampToValueAtTime(120, now + 0.22);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.24 * vol, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      src.connect(lp).connect(g).connect(this.sound.sfxGain);
      src.start(now);
      src.stop(now + 0.25);
      return;
    }

    // Default: 'grass' — soft meadow brush + subtle earth thump
    const src = this.sound.createNoiseSource('pink');
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    bp.type = 'bandpass';
    bp.frequency.value = 780 * jitter;
    bp.Q.value = 0.85;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11 * vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    src.connect(bp).connect(g).connect(this.sound.sfxGain);
    src.start(now);
    src.stop(now + 0.1);
  }

  // -------------------------------------------------------------------------
  // 2. Unique-Pitch NPC Dialogue Talk Blip Murmurs
  // -------------------------------------------------------------------------

  playNpcTalk(npcId = 'npc_default', worldPos = null) {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;

    // Deterministic pitch & timbre per NPC
    let hash = 0;
    for (let i = 0; i < npcId.length; i++) {
      hash = (hash * 31 + npcId.charCodeAt(i)) >>> 0;
    }
    const baseFreq = 195 + (hash % 190); // 195..385 Hz
    const waveType = hash % 2 === 0 ? 'triangle' : 'sine';
    const { dest, cleanup } = this._routeNode(worldPos, this.sound.sfxGain, {
      refDistance: 6,
      maxDistance: 32,
    });

    const syllables = 4;
    const melodicOffsets = [1.0, 1.12, 0.94, 1.18];
    for (let i = 0; i < syllables; i++) {
      const t0 = now + i * 0.085;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = waveType;
      lp.type = 'lowpass';
      lp.frequency.value = baseFreq * 3.2;

      const f = baseFreq * melodicOffsets[i] * (0.96 + Math.random() * 0.08);
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * (i === syllables - 1 ? 1.12 : 0.96), t0 + 0.065);

      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.11, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.072);

      osc.connect(lp).connect(g).connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.08);
    }
    if (cleanup) cleanup(600);
  }

  // -------------------------------------------------------------------------
  // 3. Spatialized Wildlife Calls
  // -------------------------------------------------------------------------

  playWildlifeCall(species, worldPos = null) {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const { dest, cleanup } = this._routeNode(worldPos, this.sound.sfxGain, {
      refDistance: 6,
      maxDistance: 42,
    });

    if (species === 'bark' || species === 'sheepdog') {
      for (let i = 0; i < 2; i++) {
        const t0 = now + i * 0.19;
        const osc = ctx.createOscillator();
        const bp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        bp.type = 'bandpass';
        bp.frequency.value = 540;
        bp.Q.value = 2.2;
        osc.frequency.setValueAtTime(290, t0);
        osc.frequency.exponentialRampToValueAtTime(160, t0 + 0.11);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.14, t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
        osc.connect(bp).connect(g).connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.14);
      }
    } else if (species === 'fox_yip' || species === 'fox') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.17);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
      osc.connect(g).connect(dest);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (species === 'ram_grunt' || species === 'mountain_ram') {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.linearRampToValueAtTime(88, now + 0.28);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      osc.connect(lp).connect(g).connect(dest);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (species === 'gull') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1550, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.38);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
      osc.connect(g).connect(dest);
      osc.start(now);
      osc.stop(now + 0.42);
    } else if (species === 'macaque') {
      for (let i = 0; i < 3; i++) {
        const t0 = now + i * 0.11;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(980 + i * 110, t0);
        osc.frequency.exponentialRampToValueAtTime(1420, t0 + 0.06);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.09, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.08);
        osc.connect(g).connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.09);
      }
    } else if (species === 'whale_pulse' || species === 'whale_calf') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.65);
      osc.frequency.exponentialRampToValueAtTime(115, now + 1.5);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
      osc.connect(g).connect(dest);
      osc.start(now);
      osc.stop(now + 1.65);
    } else {
      // Gentle meadow chicken cluck
      for (let i = 0; i < 2; i++) {
        const t0 = now + i * 0.12;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520 + i * 80, t0);
        osc.frequency.exponentialRampToValueAtTime(340, t0 + 0.065);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.07, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);
        osc.connect(g).connect(dest);
        osc.start(t0);
        osc.stop(t0 + 0.08);
      }
    }

    if (cleanup) cleanup(1800);
  }

  // -------------------------------------------------------------------------
  // 4. Gameplay, UI & Milestone SFX
  // -------------------------------------------------------------------------

  playUiClick(variant = 'click') {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const startF = variant === 'back' ? 420 : variant === 'toggle' ? 680 : 540;
    const endF = variant === 'back' ? 310 : variant === 'toggle' ? 860 : 720;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(endF, now + 0.045);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g).connect(this.sound.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playJump(isSwimming = false) {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isSwimming ? 180 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(isSwimming ? 340 : 410, now + 0.11);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(g).connect(this.sound.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playLand(surface = 'grass') {
    this.playFootstep(surface, { isSprinting: true });
  }

  playRepairHammer(worldPos = null) {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const { dest, cleanup } = this._routeNode(worldPos, this.sound.sfxGain);
    for (let i = 0; i < 2; i++) {
      const t0 = now + i * 0.18;
      // Wood/metal strike + bright brass ring
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880 + i * 110, t0);
      osc.frequency.exponentialRampToValueAtTime(320, t0 + 0.12);
      g.gain.setValueAtTime(0.16, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
      osc.connect(g).connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.15);
    }
    if (cleanup) cleanup(600);
  }

  playCollectible(worldPos = null) {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const { dest, cleanup } = this._routeNode(worldPos, this.sound.sfxGain);
    const notes = [659.25, 880.0, 1174.66];
    notes.forEach((freq, i) => {
      const t0 = now + i * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.12, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
      osc.connect(g).connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.37);
    });
    if (cleanup) cleanup(800);
  }

  playCompassPulse(worldPos = null) {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const { dest, cleanup } = this._routeNode(worldPos, this.sound.sfxGain);
    for (const ratio of [1.0, 1.5, 2.0]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440 * ratio, now);
      osc.frequency.exponentialRampToValueAtTime(587.33 * ratio, now + 0.55);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.09 / ratio, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
      osc.connect(g).connect(dest);
      osc.start(now);
      osc.stop(now + 0.95);
    }
    if (cleanup) cleanup(1100);
  }

  playQuestComplete() {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    // Uplifting 5-note pentatonic harp arpeggio
    const notes = [587.33, 659.25, 739.99, 880.0, 1174.66];
    notes.forEach((freq, i) => {
      const t0 = now + i * 0.09;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      overtone.type = 'sine';
      osc.frequency.value = freq;
      overtone.frequency.value = freq * 2;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.14, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.95);
      osc.connect(g);
      overtone.connect(g);
      g.connect(this.sound.sfxGain);
      osc.start(t0);
      overtone.start(t0);
      osc.stop(t0 + 1.0);
      overtone.stop(t0 + 1.0);
    });
  }

  playWaygateSealUnlock() {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    // Resonant multi-octave Waygate chord (D2 + A2 + D3 + F#3 + A3 + E4)
    const chord = [146.83, 220.0, 293.66, 369.99, 440.0, 659.25];
    chord.forEach((freq, i) => {
      const t0 = now + i * 0.06;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i < 2 ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.12 / (1 + i * 0.15), t0 + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.2);
      osc.connect(g).connect(this.sound.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 3.3);
    });
  }

  playDriftWhisper(worldPos = null) {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const { dest, cleanup } = this._routeNode(worldPos, this.sound.ambienceGain, {
      refDistance: 6,
      maxDistance: 40,
    });
    // Airy swirling Drift Mist wind + ethereal whisper overtone
    const noise = this.sound.createNoiseSource('pink');
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.exponentialRampToValueAtTime(1180, now + 0.55);
    bp.frequency.exponentialRampToValueAtTime(410, now + 1.45);
    bp.Q.value = 5.2;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);
    noise.connect(bp).connect(g).connect(dest);
    noise.start(now);
    noise.stop(now + 1.6);

    // Subtle spectral harmonic sigh
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(493.88, now + 1.35);
    og.gain.setValueAtTime(0.0001, now);
    og.gain.linearRampToValueAtTime(0.045, now + 0.3);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
    osc.connect(og).connect(dest);
    osc.start(now);
    osc.stop(now + 1.5);
    if (cleanup) cleanup(1800);
  }

  playWaystoneTeleport(worldPos = null) {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const { dest, cleanup } = this._routeNode(worldPos, this.sound.sfxGain);
    const notes = [440.0, 587.33, 880.0, 1174.66];
    notes.forEach((f, i) => {
      const t0 = now + i * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 1.15, t0 + 0.35);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.11, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.65);
      osc.connect(g).connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.7);
    });
    if (cleanup) cleanup(1000);
  }

  playZiplineGlide() {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const src = this.sound.createNoiseSource('white');
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(2400, now + 0.8);
    bp.frequency.exponentialRampToValueAtTime(900, now + 1.8);
    bp.Q.value = 4.0;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
    src.connect(bp).connect(g).connect(this.sound.sfxGain);
    src.start(now);
    src.stop(now + 2.0);
  }

  playGrandCompassFinale() {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    // Rising 4-shard harmonic swell culminating in a luminous D-major-9 finale cadence
    const stages = [
      { t: 0.0, freqs: [293.66, 440.0] },
      { t: 0.75, freqs: [329.63, 493.88] },
      { t: 1.5, freqs: [369.99, 587.33] },
      { t: 2.25, freqs: [440.0, 659.25] },
      { t: 3.1, freqs: [146.83, 220.0, 293.66, 369.99, 440.0, 587.33, 739.99, 880.0] },
    ];
    for (const st of stages) {
      const dur = st.t > 2.8 ? 4.4 : 1.1;
      for (let i = 0; i < st.freqs.length; i++) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = i < 2 ? 'triangle' : 'sine';
        osc.frequency.value = st.freqs[i];
        const t0 = now + st.t + i * 0.04;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(st.t > 2.8 ? 0.1 / (1 + i * 0.12) : 0.085, t0 + 0.16);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g).connect(this.sound.sfxGain);
        osc.start(t0);
        osc.stop(t0 + dur + 0.1);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 5. Gentle Ambient Acoustic Melody Cues (Music Bus)
  // -------------------------------------------------------------------------

  updateMusic(dt, mapId = 'map_01_briarhaven') {
    if (!this._ready()) return;
    this._musicTimer -= dt;
    if (this._musicTimer > 0) return;

    this._musicTimer = 14.0 + Math.random() * 9.0;
    this.playAcousticMelodyCue(mapId);
  }

  playAcousticMelodyCue(mapId = 'map_01_briarhaven') {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const scale = BIOME_SCALES[mapId] || BIOME_SCALES.map_01_briarhaven;
    const noteCount = 4 + Math.floor(Math.random() * 3);

    let idx = Math.floor(Math.random() * (scale.length - 2));
    for (let i = 0; i < noteCount; i++) {
      const t0 = now + i * (0.48 + Math.random() * 0.24);
      const freq = scale[idx];
      idx = Math.max(0, Math.min(scale.length - 1, idx + (Math.random() > 0.45 ? 1 : -1)));

      // Plucked acoustic harp / soft wooden marimba timbre
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(freq * 3.8, t0);
      lp.frequency.exponentialRampToValueAtTime(freq * 1.2, t0 + 1.1);

      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.075, t0 + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.45);

      osc.connect(lp).connect(g).connect(this.sound.musicGain);
      osc.start(t0);
      osc.stop(t0 + 1.55);
    }
  }

  // -------------------------------------------------------------------------
  // 6. Hero Basic Weapon, Signature Ability & Combat Impact SFX (v1.2.0)
  // -------------------------------------------------------------------------

  playWeaponAttack(avatarId = 'scout') {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;

    if (avatarId === 'scout') {
      // Twin climbing daggers: crisp double metallic air slash
      for (let i = 0; i < 2; i++) {
        const t0 = now + i * 0.085;
        const src = this.sound.createNoiseSource('white');
        const bp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2800 + i * 500, t0);
        bp.frequency.exponentialRampToValueAtTime(900, t0 + 0.11);
        bp.Q.value = 2.2;
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.18, t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
        src.connect(bp).connect(g).connect(this.sound.sfxGain);
        src.start(t0);
        src.stop(t0 + 0.13);
      }
      return;
    }

    if (avatarId === 'tinker') {
      // Brass wrench-hammer: heavy metallic whoosh + resonant brass clang
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.18);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      osc.connect(g).connect(this.sound.sfxGain);
      osc.start(now);
      osc.stop(now + 0.22);
      return;
    }

    if (avatarId === 'mariner') {
      // Water Splash ranged bolt: crisp aqua jet burst + watery chime
      const src = this.sound.createNoiseSource('white');
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1900, now);
      bp.frequency.exponentialRampToValueAtTime(620, now + 0.18);
      bp.Q.value = 1.4;
      g.gain.setValueAtTime(0.19, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
      src.connect(bp).connect(g).connect(this.sound.sfxGain);
      src.start(now);
      src.stop(now + 0.21);
      return;
    }

    // Naturalist shortbow: woody bowstring twang + arrow whistle
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.14);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.19, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g).connect(this.sound.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playAbilitySfx(avatarId = 'scout') {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;

    if (avatarId === 'scout') {
      // Tempest Dash: razor high-speed wind slice sweep
      const src = this.sound.createNoiseSource('white');
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(600, now);
      bp.frequency.exponentialRampToValueAtTime(3800, now + 0.16);
      bp.frequency.exponentialRampToValueAtTime(750, now + 0.36);
      bp.Q.value = 1.8;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      src.connect(bp).connect(g).connect(this.sound.sfxGain);
      src.start(now);
      src.stop(now + 0.4);
      return;
    }

    if (avatarId === 'tinker') {
      // Arc Coil: brass drop clank + crackling high-voltage electric zap
      for (let i = 0; i < 3; i++) {
        const t0 = now + i * 0.07;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(780 + i * 260, t0);
        osc.frequency.exponentialRampToValueAtTime(210, t0 + 0.09);
        g.gain.setValueAtTime(0.11, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.1);
        osc.connect(g).connect(this.sound.sfxGain);
        osc.start(t0);
        osc.stop(t0 + 0.11);
      }
      return;
    }

    if (avatarId === 'mariner') {
      // Riptide Surge: booming surf wave ring + crystalline water shield shimmer
      const src = this.sound.createNoiseSource('pink');
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, now);
      lp.frequency.exponentialRampToValueAtTime(260, now + 0.55);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.32, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
      src.connect(lp).connect(g).connect(this.sound.sfxGain);
      src.start(now);
      src.stop(now + 0.62);
      return;
    }

    // Bramble Snare: earthy thorn eruption + rising woodland chime
    const notes = [293.66, 369.99, 440.0, 587.33];
    for (let i = 0; i < notes.length; i++) {
      const t0 = now + i * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = notes[i];
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.11, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
      osc.connect(g).connect(this.sound.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    }
  }

  playCombatHit(isHeavy = false) {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isHeavy ? 185 : 260, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + (isHeavy ? 0.16 : 0.1));
    g.gain.setValueAtTime(isHeavy ? 0.26 : 0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (isHeavy ? 0.17 : 0.11));
    osc.connect(g).connect(this.sound.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playShieldBlock() {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    for (const f of [523.25, 783.99]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.25, now + 0.22);
      g.gain.setValueAtTime(0.13, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      osc.connect(g).connect(this.sound.sfxGain);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  }

  playEnemyDefeat() {
    if (!this._ready()) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    for (const [i, f] of [392.0, 523.25, 659.25].entries()) {
      const t0 = now + i * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.12, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
      osc.connect(g).connect(this.sound.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    }
  }
}
