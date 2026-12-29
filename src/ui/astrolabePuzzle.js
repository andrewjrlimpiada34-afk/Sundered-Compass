/**
 * Interactive Rotating Brass Astrolabe Puzzle (Map 4 Quest 11: The Brass Astrolabe).
 * Align three nested oxidized-brass celestial rings so all star notches lock onto
 * 12 o'clock (0° North) simultaneously, unbolting the Trench Vault Waygate.
 * Tinker's "Clockwork Eye" highlights remaining rotation steps!
 */
const RING_TITLES = ['Outer Trench Ring', 'Mid Current Ring', 'Inner Star Ring'];
const STEP_COUNT = 8; // 45 degrees per click

export class AstrolabePuzzle {
  constructor(rootEl, state, sfx) {
    this.root = rootEl;
    this.state = state;
    this.sfx = sfx;
    this.isOpen = false;
    this.angles = [3, 5, 2]; // Target is [0, 0, 0]
    this.onSolved = null;
    this._mount();
  }

  _mount() {
    this.overlay = document.createElement('section');
    this.overlay.id = 'modal-astrolabe-puzzle';
    this.overlay.className = 'screen-modal hidden';
    this.overlay.innerHTML = `
      <div class="panel chime-shell">
        <div class="modal-header">
          <h2>The Brass Astrolabe</h2>
          <button id="btn-astro-close" class="btn btn-ghost btn-sm" type="button">Close</button>
        </div>
        <p class="chime-desc">
          Rotate the three concentric brass astrolabe rings until every glowing star aligns at <strong>0° North (Top)</strong> to unbolt the Trench Vault.
        </p>
        <div id="astro-visual" class="sundial-visual"></div>
        <div id="astro-controls" class="mirror-grid"></div>
        <div id="astro-status" class="chime-status">Click or tap each brass ring to rotate 45°</div>
      </div>
    `;
    this.root.appendChild(this.overlay);

    this.visEl = this.overlay.querySelector('#astro-visual');
    this.ctrlEl = this.overlay.querySelector('#astro-controls');
    this.statusEl = this.overlay.querySelector('#astro-status');
    this.overlay.querySelector('#btn-astro-close').addEventListener('click', () => this.close());
  }

  open(onSolved) {
    this.onSolved = onSolved;
    this.angles = [3, 5, 2];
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
      if (this.angles[i] % STEP_COUNT === 0) aligned++;
    }

    this.visEl.innerHTML = `
      <div class="sundial-ring r0 ${this.angles[0] === 0 ? 'ok' : ''}" style="transform:rotate(${this.angles[0] * 45}deg)"><span>★</span></div>
      <div class="sundial-ring r1 ${this.angles[1] === 0 ? 'ok' : ''}" style="transform:rotate(${this.angles[1] * 45}deg)"><span>★</span></div>
      <div class="sundial-ring r2 ${this.angles[2] === 0 ? 'ok' : ''}" style="transform:rotate(${this.angles[2] * 45}deg)"><span>★</span></div>
      <div class="sundial-center" style="background:#66FFF0;color:#061B3A;">✦</div>
    `;

    this.ctrlEl.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const ok = this.angles[i] === 0;
      const clicksLeft = (STEP_COUNT - this.angles[i]) % STEP_COUNT;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mirror-dial-btn${ok ? ' aligned' : ''}`;
      btn.innerHTML = `
        <span class="mirror-title">${RING_TITLES[i]}</span>
        <span class="mirror-disc">${this.angles[i] * 45}°</span>
        <span class="mirror-deg">${ok ? '✓ Locked 0°' : isTinker ? `${clicksLeft} turns ★` : 'Rotate +45°'}</span>
      `;
      btn.addEventListener('click', () => this._turn(i));
      this.ctrlEl.appendChild(btn);
    }

    if (aligned === 3) {
      this.statusEl.textContent = 'Celestial Lock Engaged! The Trench Vault Waygate unbolts!';
      const cb = this.onSolved;
      setTimeout(() => {
        this.close();
        cb?.();
      }, 650);
    } else {
      this.statusEl.textContent = `Aligned Astrolabe Rings: ${aligned} / 3`;
    }
  }

  _turn(idx) {
    if (!this.isOpen) return;
    this.angles[idx] = (this.angles[idx] + 1) % STEP_COUNT;
    if (this.angles[idx] === 0) this.sfx?.playCollectible();
    else this.sfx?.playUiClick('toggle');
    this._render();
  }
}
