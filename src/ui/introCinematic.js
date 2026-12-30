/**
 * Opening Animated Logo & Skippable 4-Scene Story Clip Controller (v2.1.0).
 * Act 1 (4.4s): 5 shattered Compass shards fly inward & fuse in a golden flash + Title Reveal.
 * Act 2 (15.2s): 4 narrated Ken Burns storybook scenes introducing The Drift & the 4 Wayfarers.
 * Always skippable via Skip Intro button, Space, Enter, or Escape — fades smoothly into Title Page.
 */

const STORY_SCENES = [
  {
    chapter: 'CHAPTER I · THE AGE OF TRUE NORTH',
    subtitle: 'For ages, the Grand Compass kept the five realms of Orelia united beneath sunlit skies.',
    image: './assets/intro/scene1_briarhaven.png',
    fxClass: 'fx-sunbeam',
    durationMs: 5000,
    voiceIdx: 0,
  },
  {
    chapter: 'CHAPTER II · THE DRIFT',
    subtitle: 'Then came The Drift—shattering the Compass into five shards, and locking every Waygate Seal.',
    image: './assets/intro/scene2_drift.png',
    fxClass: 'fx-mist',
    durationMs: 6000,
    voiceIdx: 1,
  },
  {
    chapter: 'CHAPTER III · FOUR WAYFARERS RISE',
    subtitle: 'Four Wayfarers now step forward—Kael, Bram, Sera, and Lyra—each wielding their own craft.',
    image: './assets/intro/scene3_wayfarers.png',
    fxClass: 'fx-embers',
    durationMs: 5800,
    voiceIdx: 2,
  },
  {
    chapter: 'CHAPTER IV · RESTORE THE COMPASS',
    subtitle: 'From Briarhaven Brook to the Convergent Reach—chart the five worlds and mend True North.',
    image: './assets/intro/scene4_sanctum.png',
    fxClass: 'fx-aurora',
    durationMs: 5200,
    voiceIdx: 3,
  },
];

export class IntroCinematic {
  constructor(uiRoot, { sound, sfx, voices, onComplete } = {}) {
    this.root = uiRoot;
    this.sound = sound;
    this.sfx = sfx;
    this.voices = voices;
    this.onComplete = onComplete;

    this.screenEl = uiRoot.querySelector('#screen-intro');
    this.actLogoEl = uiRoot.querySelector('#intro-act-logo');
    this.actStoryEl = uiRoot.querySelector('#intro-act-story');
    this.backdropEl = uiRoot.querySelector('#intro-story-backdrop');
    this.fxEl = uiRoot.querySelector('#intro-story-fx');
    this.chapterEl = uiRoot.querySelector('#intro-story-chapter');
    this.subtitleEl = uiRoot.querySelector('#intro-story-subtitle');
    this.dotsEl = uiRoot.querySelector('#intro-story-dots');
    this.btnSkip = uiRoot.querySelector('#btn-intro-skip');
    this.btnSound = uiRoot.querySelector('#btn-intro-sound');

    this.active = false;
    this._timers = [];
    this._currentSceneIdx = -1;

    this._onKeyDown = (e) => {
      if (!this.active) return;
      if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.skip();
      }
    };

    this.btnSkip?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.sound?.unlock?.();
      this.sfx?.playUiClick?.('confirm');
      this.skip();
    });

    this.btnSound?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.sound?.unlock?.();
      this.btnSound.classList.add('hidden');
      if (this._currentSceneIdx >= 0) {
        this.voices?.playIntroLine?.(this._currentSceneIdx);
      } else {
        this.sfx?.playCompassPulse?.();
      }
    });

    // Clicking anywhere else on the intro unlocks audio silently if blocked by browser autoplay policy
    this.screenEl?.addEventListener('pointerdown', () => {
      if (!this.active) return;
      const wasLocked = !this.sound?.ctx || this.sound.ctx.state !== 'running';
      this.sound?.unlock?.();
      this.btnSound?.classList.add('hidden');
      if (wasLocked && this._currentSceneIdx >= 0) {
        this.voices?.playIntroLine?.(this._currentSceneIdx);
      }
    });
  }

  _clearTimers() {
    for (const t of this._timers) clearTimeout(t);
    this._timers = [];
  }

  _after(ms, fn) {
    const id = setTimeout(() => {
      if (this.active) fn();
    }, ms);
    this._timers.push(id);
  }

  play() {
    if (!this.screenEl) {
      this.onComplete?.();
      return;
    }
    this._clearTimers();
    this.active = true;
    this._currentSceneIdx = -1;

    // Preload story scene images so transitions have zero flash
    for (const s of STORY_SCENES) {
      const img = new Image();
      img.src = s.image;
    }

    this.screenEl.classList.remove('hidden', 'intro-fading-out');
    this.actLogoEl?.classList.remove('hidden', 'intro-act-exit');
    this.actStoryEl?.classList.add('hidden');

    // Re-trigger CSS keyframe logo animation cleanly on replay!
    if (this.actLogoEl) {
      this.actLogoEl.classList.remove('playing');
      void this.actLogoEl.offsetWidth;
      this.actLogoEl.classList.add('playing');
    }

    // Show "Tap for Voice & Sound" pill only if WebAudio is still locked
    const audioRunning = this.sound?.ctx && this.sound.ctx.state === 'running';
    this.btnSound?.classList.toggle('hidden', Boolean(audioRunning));
    if (audioRunning) {
      this.sfx?.playWaygateSealUnlock?.();
    }

    window.addEventListener('keydown', this._onKeyDown);

    // Act 1 -> Act 2 transition at 4.3s
    this._after(3950, () => {
      this.actLogoEl?.classList.add('intro-act-exit');
    });
    this._after(4450, () => {
      this.actLogoEl?.classList.add('hidden');
      this.actStoryEl?.classList.remove('hidden');
      this._playStoryScene(0);
    });
  }

  _playStoryScene(idx) {
    if (!this.active) return;
    if (idx >= STORY_SCENES.length) {
      this.finish();
      return;
    }
    const sc = STORY_SCENES[idx];
    this._currentSceneIdx = idx;

    if (this.backdropEl) {
      this.backdropEl.classList.remove('ken-burns-a', 'ken-burns-b');
      this.backdropEl.style.backgroundImage = `url("${sc.image}")`;
      void this.backdropEl.offsetWidth;
      this.backdropEl.classList.add(idx % 2 === 0 ? 'ken-burns-a' : 'ken-burns-b');
    }
    if (this.fxEl) {
      this.fxEl.className = `intro-story-fx ${sc.fxClass}`;
    }
    if (this.chapterEl) this.chapterEl.textContent = sc.chapter;
    if (this.subtitleEl) {
      this.subtitleEl.classList.remove('caption-in');
      this.subtitleEl.textContent = sc.subtitle;
      void this.subtitleEl.offsetWidth;
      this.subtitleEl.classList.add('caption-in');
    }
    if (this.dotsEl) {
      const dots = this.dotsEl.querySelectorAll('.dot');
      dots.forEach((d, i) => d.classList.toggle('active', i === idx));
    }

    // Play resonant storyteller narration clip if audio is unlocked
    const audioRunning = this.sound?.ctx && this.sound.ctx.state === 'running';
    if (audioRunning) {
      this.btnSound?.classList.add('hidden');
      this.voices?.playIntroLine?.(sc.voiceIdx);
    }

    this._after(sc.durationMs, () => this._playStoryScene(idx + 1));
  }

  skip() {
    if (!this.active) return;
    this.finish();
  }

  finish() {
    if (!this.active) return;
    this.active = false;
    this._clearTimers();
    this.voices?.stopAll?.();
    window.removeEventListener('keydown', this._onKeyDown);

    this.screenEl?.classList.add('intro-fading-out');
    setTimeout(() => {
      this.screenEl?.classList.add('hidden');
      this.screenEl?.classList.remove('intro-fading-out');
      this.onComplete?.();
    }, 420);
  }
}
