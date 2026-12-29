/**
 * Interactive Sundial Shadow Puzzle Modal (Map 3 Quest 9: Sundial of Coral Bluff).
 * Rotate three carved coral-stone shadow rings (Dawn, Noon, Tide) to line up their
 * golden notches directly beneath the sundial's gnomon shadow!
 * Tinker's "Clockwork Eye" highlights each ring's target notch!
 */
const RING_NAMES = ['Outer Dawn Ring', 'Middle Noon Ring', 'Inner Tide Ring'];
const STEPS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const TARGET_STEPS = [2, 4, 6]; // East Dawn, South Noon, West Tide

export class SundialShadowPuzzle {
  constructor(rootEl, state, sfx) {
    this.root = rootEl;
    this.state = state;
    this.sfx = sfx;
    this.isOpen = false;
    this.rings = [0, 1, 3];
    this.onSolved = null;
    this._mount();
  }

  _mount() {
    this.overlay = document.createElement('section');
    this.overlay.id = 'modal-sundial-puzzle';
    this.overlay.className = 'screen-modal hidden';
    this.overlay.innerHTML = `
      <div class="panel chime-shell">
        <div class="modal-header">
          <h2>Sundial of Coral Bluff</h2>
          <button id="btn-sundial-close" class="btn btn-ghost btn-sm" type="button">Close</button>
        </div>
        <p class="chime-desc">
          Turn Coral Bluff's three carved stone tide rings so each golden notch aligns with its painted shadow glyph (Dawn <strong>E</strong> · Noon <strong>S</strong> · Tide <strong>W</strong>).
        </p>
        <div id="sundial-visual" class="sundial-visual"></div>
        <div id="sundial-controls" class="mirror-grid"></div>
        <div id="sundial-status" class="chime-status">Click each stone ring to rotate 45°</div>
      </div>
    `;
    this.root.appendChild(this.overlay);

    this.visEl = this.overlay.querySelector('#sundial-visual');
    this.ctrlEl = this.overlay.querySelector('#sundial-controls');
    this.statusEl = this.overlay.querySelector('#sundial-status');
    this.overlay.querySelector('#btn-sundial-close').addEventListener('click', () => this.close());
  }

  open(onSolved) {
    this.onSolved = onSolved;
    this.rings = [0, 1, 3];
    this.isOpen = true;
    this.overlay.classList.remove('hidden');
    this._render();
  }

  close() {
    this.isOpen = false;
    this.overlay.classList.add('hidden');
  }

  _render() {
    const isTinker = this.state.data.avatarId === 'tinker';
    let aligned = 0;
    for (let i = 0; i < 3; i++) {
      if (this.rings[i] === TARGET_STEPS[i]) aligned++;
    }

    this.visEl.innerHTML = `
      <div class="sundial-ring r0 ${this.rings[0] === TARGET_STEPS[0] ? 'ok' : ''}" style="transform:rotate(${this.rings[0] * 45}deg)"><span>▲</span></div>
      <div class="sundial-ring r1 ${this.rings[1] === TARGET_STEPS[1] ? 'ok' : ''}" style="transform:rotate(${this.rings[1] * 45}deg)"><span>▲</span></div>
      <div class="sundial-ring r2 ${this.rings[2] === TARGET_STEPS[2] ? 'ok' : ''}" style="transform:rotate(${this.rings[2] * 45}deg)"><span>▲</span></div>
      <div class="sundial-center">☀</div>
    `;

    this.ctrlEl.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const ok = this.rings[i] === TARGET_STEPS[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mirror-dial-btn${ok ? ' aligned' : ''}`;
      btn.innerHTML = `
        <span class="mirror-title">${RING_NAMES[i]}</span>
        <span class="mirror-disc">${STEPS[this.rings[i]]}</span>
        <span class="mirror-deg">${ok ? '✓ Aligned' : `Aim: ${STEPS[TARGET_STEPS[i]]}${isTinker ? ' ★' : ''}`}</span>
      `;
      btn.addEventListener('click', () => this._turn(i));
      this.ctrlEl.appendChild(btn);
    }

    if (aligned === 3) {
      this.statusEl.textContent = 'Shadow Aligned! The Coral Bluff cistern drains cleanly!';
      const cb = this.onSolved;
      setTimeout(() => {
        this.close();
        cb?.();
      }, 650);
    } else {
      this.statusEl.textContent = `Aligned Shadow Rings: ${aligned} / 3`;
    }
  }

  _turn(idx) {
    if (!this.isOpen) return;
    this.rings[idx] = (this.rings[idx] + 1) % STEPS.length;
    if (this.rings[idx] === TARGET_STEPS[idx]) {
      this.sfx?.playCollectible();
    } else {
      this.sfx?.playUiClick('toggle');
    }
    this._render();
  }
}
