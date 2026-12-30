/**
 * Spoken Hero & Story Narrator Voice Manager for The Sundered Compass (v2.1.0).
 * Plays distinct pre-baked offline character voices:
 *   - Hero signature ability callouts ("Tempest Dash!", "Arc Coil!", "Riptide Surge!", "Bramble Snare!")
 *   - Hero selection greetings in the Wayfarer Selector
 *   - 4 resonant Story Intro Narrator clips
 * All routed through SoundManager.sfxGain so sliders, mute & Android audio focus work cleanly.
 */
const VOICE_CLIPS = {
  // Signature Ability Callouts
  ability_scout: {
    clip: './assets/audio/voices/kael_tempest_dash.wav',
    text: 'Tempest Dash!',
    pitch: 1.15,
    rate: 1.18,
  },
  ability_tinker: {
    clip: './assets/audio/voices/bram_arc_coil.wav',
    text: 'Arc Coil!',
    pitch: 0.68,
    rate: 0.90,
  },
  ability_mariner: {
    clip: './assets/audio/voices/sera_riptide_surge.wav',
    text: 'Riptide Surge!',
    pitch: 1.05,
    rate: 1.05,
  },
  ability_naturalist: {
    clip: './assets/audio/voices/lyra_bramble_snare.wav',
    text: 'Bramble Snare!',
    pitch: 1.32,
    rate: 1.04,
  },

  // Wayfarer Selection Greetings
  greet_scout: {
    clip: './assets/audio/voices/kael_greet.wav',
    text: 'Wind at my back—let us move!',
    pitch: 1.15,
    rate: 1.15,
  },
  greet_tinker: {
    clip: './assets/audio/voices/bram_greet.wav',
    text: 'Brass is oiled and ready for trouble.',
    pitch: 0.68,
    rate: 0.90,
  },
  greet_mariner: {
    clip: './assets/audio/voices/sera_greet.wav',
    text: 'The tides answer my call!',
    pitch: 1.05,
    rate: 1.04,
  },
  greet_naturalist: {
    clip: './assets/audio/voices/lyra_greet.wav',
    text: 'Listen closely—the forest knows the path.',
    pitch: 1.32,
    rate: 1.02,
  },

  // Story Intro Narrator Lines
  intro_0: {
    clip: './assets/audio/voices/intro_01.wav',
    text: 'For ages, the Grand Compass kept the five realms of Orelia united.',
    pitch: 0.84,
    rate: 0.94,
  },
  intro_1: {
    clip: './assets/audio/voices/intro_02.wav',
    text: 'Then came the Drift—shattering the Compass into five shards, and sealing every Waygate.',
    pitch: 0.84,
    rate: 0.94,
  },
  intro_2: {
    clip: './assets/audio/voices/intro_03.wav',
    text: 'Four Wayfarers now rise—each wielding their own craft against the encroaching mists.',
    pitch: 0.84,
    rate: 0.94,
  },
  intro_3: {
    clip: './assets/audio/voices/intro_04.wav',
    text: 'From Briarhaven brook to the Convergent Reach—restore the Sundered Compass.',
    pitch: 0.84,
    rate: 0.94,
  },
};

export class VoiceManager {
  constructor(sound) {
    this.sound = sound;
    this._buffers = new Map();
    this._loading = new Map();
    this._activeSource = null;

    this.sound?.onUnlock(() => {
      this.preloadAll();
    });
  }

  async _loadClip(key) {
    const spec = VOICE_CLIPS[key];
    if (!spec || !this.sound?.ctx) return null;
    if (this._buffers.has(key)) return this._buffers.get(key);
    if (this._loading.has(key)) return this._loading.get(key);

    const p = (async () => {
      try {
        const res = await fetch(spec.clip);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const decoded = await this.sound.ctx.decodeAudioData(arr);
        this._buffers.set(key, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this._loading.delete(key);
      }
    })();

    this._loading.set(key, p);
    return p;
  }

  preloadAll() {
    for (const key of Object.keys(VOICE_CLIPS)) {
      this._loadClip(key);
    }
  }

  stopAll() {
    if (this._activeSource) {
      try {
        this._activeSource.stop();
        this._activeSource.disconnect();
      } catch {
        // already stopped
      }
      this._activeSource = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  async _playKey(key, { gainLevel = 1.15, allowSpeechFallback = true } = {}) {
    const spec = VOICE_CLIPS[key];
    if (!spec) return false;
    this.sound?.unlock?.();

    if (this.sound?.ctx && this.sound?.sfxGain && this.sound.ctx.state === 'running') {
      let buf = this._buffers.get(key);
      if (!buf) {
        buf = await this._loadClip(key);
      }
      if (buf) {
        this.stopAll();
        const ctx = this.sound.ctx;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const gain = ctx.createGain();
        gain.gain.value = gainLevel;
        src.connect(gain).connect(this.sound.sfxGain);
        src.start(ctx.currentTime);
        this._activeSource = src;
        return true;
      }
    }

    if (allowSpeechFallback && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(spec.text);
        utt.pitch = spec.pitch;
        utt.rate = spec.rate;
        const vol = (this.sound?.state?.data?.settings?.masterVolume ?? 0.85) *
          (this.sound?.state?.data?.settings?.sfxVolume ?? 0.85);
        utt.volume = Math.min(1, Math.max(0, vol));
        window.speechSynthesis.speak(utt);
        return true;
      } catch {
        // ignore browser autoplay restriction
      }
    }
    return false;
  }

  playAbilityCallout(avatarId) {
    return this._playKey(`ability_${avatarId || 'scout'}`, { gainLevel: 1.18 });
  }

  playHeroGreeting(avatarId) {
    return this._playKey(`greet_${avatarId || 'scout'}`, { gainLevel: 1.12 });
  }

  playIntroLine(sceneIdx) {
    return this._playKey(`intro_${sceneIdx}`, { gainLevel: 1.08, allowSpeechFallback: false });
  }
}
