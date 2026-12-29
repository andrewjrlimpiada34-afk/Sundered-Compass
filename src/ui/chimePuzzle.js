/**
 * Interactive Clocktower Chime Puzzle Modal (Quest 7: The Clocktower Chime).
 * Players listen to / watch Briarhaven's 4 harmonic bronze town bells play
 * a 4-note sequence, then strike the bells in matching order to retune the tower.
 * Tinker's "Clockwork Eye" perk subtly highlights the next correct bell!
 */
const BELLS = [
  { id: 0, roman: 'I', label: 'Hearth', freq: 293.66 },
  { id: 1, roman: 'II', label: 'Brook', freq: 369.99 },
  { id: 2, roman: 'III', label: 'Ridge', freq: 440.0 },
  { id: 3, roman: 'IV', label: 'Dawn', freq: 587.33 },
];

const TARGET_SEQUENCE = [0, 2, 1, 3];

export class ClocktowerChimePuzzle {
  constructor(rootEl, state, sound) {
    this.root = rootEl;
    this.state = state;
    this.sound = sound;
    this.isOpen = false;
    this.entered = [];
    this.onSolved = null;
    this._playingDemo = false;

    this._mount();
  }

  _mount() {
    this.overlay = document.createElement('section');
    this.overlay.id = 'modal-chime-puzzle';
    this.overlay.className = 'screen-modal hidden';
    this.overlay.innerHTML = `
      <div class="panel chime-shell">
        <div class="modal-header">
          <h2>The Clocktower Chime</h2>
          <button id="btn-chime-close" class="btn btn-ghost btn-sm" type="button">Close</button>
        </div>
        <p class="chime-desc">
          Listen to Briarhaven's four bronze bells, then strike them in the matching harmonic order to restore the hourly chime.
        </p>
        <div id="chime-progress" class="chime-progress">Pattern: ○ ○ ○ ○</div>
        <div id="chime-bell-grid" class="chime-bell-grid"></div>
        <div class="chime-actions">
          <button id="btn-chime-listen" class="btn btn-gold btn-sm" type="button">♪ Listen to Chime</button>
          <span id="chime-status" class="chime-status">Press Listen or strike bell I to begin</span>
        </div>
      </div>
    `;
    this.root.appendChild(this.overlay);

    this.gridEl = this.overlay.querySelector('#chime-bell-grid');
    this.progressEl = this.overlay.querySelector('#chime-progress');
    this.statusEl = this.overlay.querySelector('#chime-status');

    this.bellButtons = BELLS.map((bell) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chime-bell-btn';
      btn.innerHTML = `<span class="bell-roman">${bell.roman}</span><span class="bell-name">${bell.label}</span>`;
      btn.addEventListener('click', () => this._handleStrike(bell.id));
      this.gridEl.appendChild(btn);
      return btn;
    });

    this.overlay.querySelector('#btn-chime-close').addEventListener('click', () => this.close());
    this.overlay.querySelector('#btn-chime-listen').addEventListener('click', () => this.playDemoSequence());
  }

  open(onSolved) {
    this.onSolved = onSolved;
    this.entered = [];
    this.isOpen = true;
    this.overlay.classList.remove('hidden');
    this._refreshProgress();
    this._refreshTinkerHint();
    setTimeout(() => {
      if (this.isOpen) this.playDemoSequence();
    }, 320);
  }

  close() {
    this.isOpen = false;
    this._playingDemo = false;
    this.overlay.classList.add('hidden');
  }

  _playBellTone(freq, duration = 1.45) {
    if (!this.sound?.unlocked || !this.sound.ctx) return;
    const ctx = this.sound.ctx;
    const now = ctx.currentTime;
    for (const [ratio, amp] of [
      [1.0, 0.16],
      [2.0, 0.06],
      [2.756, 0.03],
    ]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq * ratio;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration / ratio);
      osc.connect(g).connect(this.sound.sfxGain);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    }
  }

  _flashBell(bellId, durationMs = 360) {
    const btn = this.bellButtons[bellId];
    if (!btn) return;
    btn.classList.add('ringing');
    setTimeout(() => btn.classList.remove('ringing'), durationMs);
  }

  playDemoSequence() {
    if (this._playingDemo || !this.isOpen) return;
    this._playingDemo = true;
    this.statusEl.textContent = 'Listening to Briarhaven harmony...';
    TARGET_SEQUENCE.forEach((bellId, i) => {
      setTimeout(() => {
        if (!this.isOpen) return;
        this._playBellTone(BELLS[bellId].freq, 1.2);
        this._flashBell(bellId, 380);
        if (i === TARGET_SEQUENCE.length - 1) {
          setTimeout(() => {
            this._playingDemo = false;
            if (this.isOpen) this.statusEl.textContent = 'Now strike the 4 bells in matching order!';
          }, 420);
        }
      }, i * 520);
    });
  }

  _refreshTinkerHint() {
    const isTinker = this.state.data.avatarId === 'tinker';
    const nextExpected = TARGET_SEQUENCE[this.entered.length];
    this.bellButtons.forEach((btn, idx) => {
      btn.classList.toggle('tinker-hint', isTinker && idx === nextExpected);
    });
  }

  _refreshProgress() {
    const dots = TARGET_SEQUENCE.map((_, i) => (i < this.entered.length ? '●' : '○')).join(' ');
    this.progressEl.textContent = `Pattern: ${dots}`;
  }

  _handleStrike(bellId) {
    if (!this.isOpen || this._playingDemo) return;
    this._playBellTone(BELLS[bellId].freq, 1.3);
    this._flashBell(bellId, 300);

    const expected = TARGET_SEQUENCE[this.entered.length];
    if (bellId === expected) {
      this.entered.push(bellId);
      this._refreshProgress();
      this._refreshTinkerHint();
      this.statusEl.textContent = `Resonant! (${this.entered.length}/${TARGET_SEQUENCE.length})`;

      if (this.entered.length === TARGET_SEQUENCE.length) {
        this.statusEl.textContent = 'Harmony Restored! Briarhaven Clocktower rings clear!';
        const cb = this.onSolved;
        setTimeout(() => {
          this.close();
          cb?.();
        }, 650);
      }
    } else {
      this.entered = [];
      this._refreshProgress();
      this._refreshTinkerHint();
      this.statusEl.textContent = 'Discordant note — pattern reset! Click Listen to hear again.';
    }
  }
}
