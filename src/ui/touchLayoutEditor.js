import { cloneTouchLayout, TOUCH_LAYOUT_PRESETS } from '../core/state.js';
import { rustEngine } from '../core/rustEngine.js';

const CONTROL_META = [
  { id: 'stick', label: 'MOVE', shape: 'stick', hint: 'Virtual Thumbstick' },
  { id: 'attack', label: 'ATK', icon: 'atk_swords', shape: 'primary', hint: 'Hero Basic Weapon Attack' },
  { id: 'ability', label: 'SKILL', icon: 'ability_tempest', shape: 'btn', hint: 'Hero Active Ability (Cooldown)' },
  { id: 'interact', label: 'USE', icon: 'talk', shape: 'btn', hint: 'Contextual Talk / Pick Button' },
  { id: 'jump', label: 'JUMP', icon: 'jump', shape: 'btn', hint: 'Jump / Climb / Swim Up' },
  { id: 'sprint', label: 'RUN', icon: 'sprint', shape: 'btn', hint: 'Sprint Toggle' },
  { id: 'quest', label: 'LOG', icon: 'quest', shape: 'btn', hint: 'Wayfarer Journal' },
  { id: 'dive', label: 'DIVE', icon: 'dive', shape: 'btn', hint: 'Underwater Dive Down' },
  { id: 'lamp', label: 'LAMP', icon: 'lamp_bright', shape: 'btn', hint: 'Underwater Headlamp' },
];

/**
 * Full-Screen Drag-and-Drop Android Custom Touch Controls Editor.
 * Lets players freely relocate any touch button or the thumbstick,
 * resize individual controls (0.75x - 1.45x), tune global opacity,
 * or pick built-in presets (Default, Compact, 4-Finger Claw).
 */
export class TouchLayoutEditor {
  constructor(rootEl, state, { onClose } = {}) {
    this.root = rootEl;
    this.state = state;
    this.onClose = onClose || null;

    this.isOpen = false;
    this.draft = null;
    this.selectedId = 'interact';
    this._dragId = null;
    this._dragPointerId = null;
    this._nodeMap = new Map();

    this._buildDom();
  }

  _buildDom() {
    this.overlay = document.createElement('section');
    this.overlay.id = 'modal-touch-editor';
    this.overlay.className = 'touch-editor-overlay hidden';
    this.overlay.innerHTML = `
      <div class="touch-editor-grid" aria-hidden="true"></div>

      <div class="panel touch-editor-toolbar">
        <div class="te-row-top">
          <div class="te-title">
            <strong>Customize Touch Controls</strong>
            <span id="te-selected-hint">Drag any control · Tap to resize</span>
          </div>
          <div class="te-presets">
            <button type="button" class="btn btn-ghost btn-sm" data-preset="default">Default</button>
            <button type="button" class="btn btn-ghost btn-sm" data-preset="compact">Compact</button>
            <button type="button" class="btn btn-ghost btn-sm" data-preset="claw">4-Finger</button>
          </div>
        </div>

        <div class="te-sliders">
          <label class="te-slider-item">
            <span>Size (<strong id="te-scale-val">100%</strong>)</span>
            <input id="te-scale-slider" type="range" min="75" max="145" value="100" />
          </label>
          <label class="te-slider-item">
            <span>Opacity (<strong id="te-opacity-val">90%</strong>)</span>
            <input id="te-opacity-slider" type="range" min="35" max="100" value="90" />
          </label>
        </div>

        <div class="te-actions">
          <button id="te-btn-reset" class="btn btn-ghost btn-sm" type="button">Reset</button>
          <div class="te-actions-right">
            <button id="te-btn-cancel" class="btn btn-ghost btn-sm" type="button">Cancel</button>
            <button id="te-btn-save" class="btn btn-primary btn-sm" type="button">Save Layout</button>
          </div>
        </div>
      </div>

      <div id="te-canvas" class="touch-editor-canvas"></div>
    `;
    this.root.appendChild(this.overlay);

    this.canvas = this.overlay.querySelector('#te-canvas');
    this.scaleSlider = this.overlay.querySelector('#te-scale-slider');
    this.scaleVal = this.overlay.querySelector('#te-scale-val');
    this.opacitySlider = this.overlay.querySelector('#te-opacity-slider');
    this.opacityVal = this.overlay.querySelector('#te-opacity-val');
    this.selectedHint = this.overlay.querySelector('#te-selected-hint');

    for (const meta of CONTROL_META) {
      const node = document.createElement('div');
      node.className = `te-handle te-shape-${meta.shape}`;
      node.dataset.cid = meta.id;
      node.innerHTML =
        meta.shape === 'stick'
          ? `<div class="te-stick-ring"><div class="te-stick-dot"></div><span>MOVE</span></div>`
          : `${rustEngine.renderIcon(meta.icon || 'use', 22, false)}<span>${meta.label}</span>`;
      this._bindHandleDrag(node, meta);
      this.canvas.appendChild(node);
      this._nodeMap.set(meta.id, node);
    }

    // Sliders
    this.scaleSlider.addEventListener('input', () => {
      if (!this.draft || !this.selectedId) return;
      const pct = Number(this.scaleSlider.value);
      this.draft.controls[this.selectedId].scale = pct / 100;
      this.scaleVal.textContent = `${pct}%`;
      this._renderHandles();
    });

    this.opacitySlider.addEventListener('input', () => {
      if (!this.draft) return;
      const pct = Number(this.opacitySlider.value);
      this.draft.opacity = pct / 100;
      this.opacityVal.textContent = `${pct}%`;
      this._renderHandles();
    });

    // Presets
    this.overlay.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-preset');
        this.draft = cloneTouchLayout(TOUCH_LAYOUT_PRESETS[key]);
        this._syncSliders();
        this._renderHandles();
      });
    });

    this.overlay.querySelector('#te-btn-reset').addEventListener('click', () => {
      this.draft = cloneTouchLayout(TOUCH_LAYOUT_PRESETS.default);
      this._syncSliders();
      this._renderHandles();
    });

    this.overlay.querySelector('#te-btn-cancel').addEventListener('click', () => {
      this.close(false);
    });

    this.overlay.querySelector('#te-btn-save').addEventListener('click', () => {
      this.state.updateTouchLayout(this.draft);
      this.state.showToast('Custom touch controls saved!');
      this.close(true);
    });
  }

  _bindHandleDrag(node, meta) {
    node.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.selectedId = meta.id;
      this._dragId = meta.id;
      this._dragPointerId = e.pointerId;
      node.setPointerCapture(e.pointerId);
      this._syncSliders();
      this._renderHandles();
    });

    node.addEventListener('pointermove', (e) => {
      if (this._dragId !== meta.id || e.pointerId !== this._dragPointerId || !this.draft) return;
      e.preventDefault();
      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      const xPct = Math.min(94, Math.max(6, (e.clientX / w) * 100));
      const yPct = Math.min(92, Math.max(14, (e.clientY / h) * 100));
      this.draft.controls[meta.id].xPct = Math.round(xPct * 10) / 10;
      this.draft.controls[meta.id].yPct = Math.round(yPct * 10) / 10;
      this._renderHandles();
    });

    const stopDrag = (e) => {
      if (this._dragPointerId === e.pointerId) {
        this._dragId = null;
        this._dragPointerId = null;
      }
    };
    node.addEventListener('pointerup', stopDrag);
    node.addEventListener('pointercancel', stopDrag);
  }

  open() {
    this.draft = this.state.getTouchLayout();
    this.selectedId = 'interact';
    this.isOpen = true;
    this.state.runtime.touchEditorOpen = true;
    this._syncSliders();
    this._renderHandles();
    this.overlay.classList.remove('hidden');
  }

  close(saved = false) {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.state.runtime.touchEditorOpen = false;
    this.overlay.classList.add('hidden');
    this.onClose?.(saved);
  }

  _syncSliders() {
    if (!this.draft) return;
    const ctrl = this.draft.controls[this.selectedId] || this.draft.controls.interact;
    const meta = CONTROL_META.find((m) => m.id === this.selectedId);
    const scalePct = Math.round((ctrl?.scale ?? 1.0) * 100);
    const opPct = Math.round((this.draft.opacity ?? 0.9) * 100);
    this.scaleSlider.value = String(scalePct);
    this.scaleVal.textContent = `${scalePct}%`;
    this.opacitySlider.value = String(opPct);
    this.opacityVal.textContent = `${opPct}%`;
    this.selectedHint.textContent = meta ? `Selected: ${meta.hint}` : 'Drag any control · Tap to resize';
  }

  _renderHandles() {
    if (!this.draft) return;
    const op = this.draft.opacity ?? 0.9;
    for (const [id, node] of this._nodeMap.entries()) {
      const cfg = this.draft.controls[id];
      if (!cfg) continue;
      node.style.left = `${cfg.xPct}%`;
      node.style.top = `${cfg.yPct}%`;
      node.style.transform = `translate3d(-50%, -50%, 0) scale(${cfg.scale})`;
      node.style.opacity = String(op);
      node.classList.toggle('selected', id === this.selectedId);
    }
  }
}
