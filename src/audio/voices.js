/**
 * Spoken Hero Ability Voice Manager for The Sundered Compass (v1.2.0).
 * Plays distinct pre-baked character voice callout clips ("Tempest Dash!",
 * "Arc Coil!", "Riptide Surge!", "Bramble Snare!") routed directly through
 * SoundManager.sfxGain so volume sliders, mute, and Android WebView audio focus
 * work seamlessly 100% offline, with automatic speechSynthesis fallback.
 */
const HERO_VOICES = {
  scout: {
    clip: './assets/audio/voices/kael_tempest_dash.wav',
    text: 'Tempest Dash!',
    pitch: 1.08,
    rate: 1.18,
  },
  tinker: {
    clip: './assets/audio/voices/bram_arc_coil.wav',
    text: 'Arc Coil!',
    pitch: 0.76,
    rate: 0.94,
  },
  mariner: {
    clip: './assets/audio/voices/sera_riptide_surge.wav',
    text: 'Riptide Surge!',
    pitch: 1.18,
    rate: 1.08,
  },
  naturalist: {
    clip: './assets/audio/voices/lyra_bramble_snare.wav',
    text: 'Bramble Snare!',
    pitch: 1.28,
    rate: 1.02,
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

  async _loadClip(avatarId) {
    const spec = HERO_VOICES[avatarId];
    if (!spec || !this.sound?.ctx) return null;
    if (this._buffers.has(avatarId)) return this._buffers.get(avatarId);
    if (this._loading.has(avatarId)) return this._loading.get(avatarId);

    const p = (async () => {
      try {
        const res = await fetch(spec.clip);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const decoded = await this.sound.ctx.decodeAudioData(arr);
        this._buffers.set(avatarId, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this._loading.delete(avatarId);
      }
    })();

    this._loading.set(avatarId, p);
    return p;
  }

  preloadAll() {
    for (const id of Object.keys(HERO_VOICES)) {
      this._loadClip(id);
    }
  }

  /**
   * Speak the hero's signature ability out loud in their unique character voice!
   */
  async playAbilityCallout(avatarId) {
    const spec = HERO_VOICES[avatarId] || HERO_VOICES.scout;
    this.sound?.unlock?.();

    if (this.sound?.ctx && this.sound?.sfxGain) {
      let buf = this._buffers.get(avatarId);
      if (!buf) {
        buf = await this._loadClip(avatarId);
      }
      if (buf) {
        try {
          if (this._activeSource) {
            this._activeSource.stop();
            this._activeSource.disconnect();
          }
        } catch {
          // ignore already ended
        }
        const ctx = this.sound.ctx;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const gain = ctx.createGain();
        gain.gain.value = 1.15;
        src.connect(gain).connect(this.sound.sfxGain);
        src.start(ctx.currentTime);
        this._activeSource = src;
        return true;
      }
    }

    // Graceful fallback to browser speechSynthesis if audio clip is still loading
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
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
        // ignore speech synthesis restrictions
      }
    }
    return false;
  }
}
