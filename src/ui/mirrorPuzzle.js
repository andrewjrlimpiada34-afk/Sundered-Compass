/**
 * Interactive Mirror Sun-Angle Puzzle Modal (Map 2 Quest 11: Mirror of the Sun-Angle).
 * Players rotate 3 summit brass reflectors to match the alpine sun angles and bounce
 * a golden beam continuously into the Summit Spire frost lock.
 * Tinker's "Clockwork Eye" highlights each mirror's target notch!
 */
const ANGLES = [-45, -15, 15, 45, 75];
const TARGET_INDICES = [3, 1, 2]; // +45 deg, -15 deg, +15 deg
const MIRROR_LABELS = ['West Crag Mirror', 'Center Shelf Mirror', 'Spire Rim Mirror'];

export class MirrorSunPuzzle {
  constructor(rootEl, state, sfx) {
    this.root = rootEl;
    this.state = state;
    this.sfx = sfx;
    this.isOpen = false;
    this.indices = [0, 4, 0];
    this.onSolved = null;
    this._mount();
  }

  _mount() {
    this.overlay = document.createElement('section');
    this.overlay.id = 'modal-mirror-puzzle';
    this.overlay.className = 'screen-modal hidden';
    this.overlay.innerHTML = `
      <div class="panel chime-shell">
        <div class="modal-header">
          <h2>Mirror of the Sun-Angle</h2>
          <button id="btn-mirror-close" class="btn btn-ghost btn-sm" type="button">Close</button>
        </div>
        <p class="chime-desc">
          Rotate all three brass summit reflectors until the golden beam chains cleanly into the Summit Spire lock.
        </p>
        <div id="mirror-beam-bar" class="mirror-beam-bar"></div>
        <div id="mirror-controls" class="mirror-grid"></div>
        <div id="mirror-status" class="chime-status">Click each brass mirror to rotate 30°</div>
      </div>
    `;
    this.root.appendChild(this.overlay);

    this.barEl = this.overlay.querySelector('#mirror-beam-bar');
    this.gridEl = this.overlay.querySelector('#mirror-controls');
    this.statusEl = this.overlay.querySelector('#mirror-status');
    this.overlay.querySelector('#btn-mirror-close').addEventListener('click', () => this.close());
  }

  open(onSolved) {
    this.onSolved = onSolved;
    this.indices = [0, 4, 0];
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
    let alignedCount = 0;
    for (let i = 0; i < 3; i++) {
      if (this.indices[i] === TARGET_INDICES[i]) alignedCount++;
    }

    this.barEl.innerHTML = `
      <span class="beam-node lit">☀ Sun</span>
      <span class="beam-seg ${this.indices[0] === TARGET_INDICES[0] ? 'lit' : ''}"></span>
      <span class="beam-node ${this.indices[0] === TARGET_INDICES[0] ? 'lit' : ''}">M1</span>
      <span class="beam-seg ${this.indices[0] === TARGET_INDICES[0] && this.indices[1] === TARGET_INDICES[1] ? 'lit' : ''}"></span>
      <span class="beam-node ${this.indices[1] === TARGET_INDICES[1] ? 'lit' : ''}">M2</span>
      <span class="beam-seg ${alignedCount === 3 ? 'lit' : ''}"></span>
      <span class="beam-node ${alignedCount === 3 ? 'lit' : ''}">★ Spire</span>
    `;

    this.gridEl.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const deg = ANGLES[this.indices[i]];
      const locked = this.indices[i] === TARGET_INDICES[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mirror-dial-btn${locked ? ' aligned' : ''}`;
      btn.innerHTML = `
        <span class="mirror-title">${MIRROR_LABELS[i]}</span>
        <span class="mirror-disc" style="transform:rotate(${deg}deg)">━</span>
        <span class="mirror-deg">${deg > 0 ? '+' : ''}${deg}°${isTinker && !locked ? ` (Aim ${ANGLES[TARGET_INDICES[i]] > 0 ? '+' : ''}${ANGLES[TARGET_INDICES[i]]}°)` : ''}</span>
      `;
      btn.addEventListener('click', () => this._rotate(i));
      this.gridEl.appendChild(btn);
    }

    if (alignedCount === 3) {
      this.statusEl.textContent = 'Sunbeam Locked! The frost barrier around Summit Spire melts away!';
      const cb = this.onSolved;
      setTimeout(() => {
        this.close();
        cb?.();
      }, 680);
    } else {
      this.statusEl.textContent = `Aligned Reflectors: ${alignedCount} / 3`;
    }
  }

  _rotate(idx) {
    if (!this.isOpen) return;
    this.indices[idx] = (this.indices[idx] + 1) % ANGLES.length;
    const locked = this.indices[idx] === TARGET_INDICES[idx];
    if (locked) {
      this.sfx?.playCollectible();
    } else {
      this.sfx?.playUiClick('toggle');
    }
    this._render();
  }
}
