/**
 * Unified Input Manager for The Sundered Compass.
 * Supports:
 *   - PC: WASD/Arrows move, Shift sprint, Space jump/climb/swim-up, C crouch/dive,
 *         E/F interact, Q compass pulse, Tab quest log, Esc pause, M map,
 *         mouse drag OR pointer-lock camera orbit + scroll zoom.
 *   - Android / Touch: Left virtual thumbstick (outer ring = sprint),
 *         right-side camera drag zone, crisp touch buttons for Interact,
 *         Jump/Swim, Sprint, and Quest Log.
 */
export class InputManager {
  constructor(canvas, state) {
    this.canvas = canvas;
    this.state = state;

    // Continuous movement & action state
    this.keys = new Set();
    this.moveX = 0; // -1 left .. +1 right
    this.moveY = 0; // -1 back .. +1 forward
    this.sprint = false;
    this.jumpHeld = false;
    this.crouchHeld = false;

    // Virtual touch input state
    this.touchStickX = 0;
    this.touchStickY = 0;
    this.touchStickSprinting = false;
    this.touchSprintToggled = false;
    this.touchJumpHeld = false;
    this.touchDiveHeld = false;

    // Frame-consumed impulses
    this.cameraDeltaX = 0;
    this.cameraDeltaY = 0;
    this.zoomDelta = 0;
    this._pressedOnce = new Set();

    // Mouse / pointer drag tracking
    this._mouseDragging = false;
    this._mouseDownTime = 0;
    this._mouseDownX = 0;
    this._mouseDownY = 0;
    this._mouseMovedPx = 0;
    this._lastMouseX = 0;
    this._lastMouseY = 0;

    // Touch orbit tracking
    this._orbitPointerId = null;
    this._orbitLastX = 0;
    this._orbitLastY = 0;

    // Web Gamepad API button edge-trigger tracking (XInput / Android Bluetooth)
    this._prevPadButtons = {};

    this._callbacks = new Map();
    this._bindDesktopEvents();
  }

  onAction(action, fn) {
    if (!this._callbacks.has(action)) this._callbacks.set(action, new Set());
    this._callbacks.get(action).add(fn);
    return () => this._callbacks.get(action)?.delete(fn);
  }

  triggerAction(action) {
    this._pressedOnce.add(action);
    const listeners = this._callbacks.get(action);
    if (listeners) {
      for (const fn of listeners) fn();
    }
  }

  consumeAction(action) {
    if (this._pressedOnce.has(action)) {
      this._pressedOnce.delete(action);
      return true;
    }
    return false;
  }

  consumeCameraDelta() {
    const dx = this.cameraDeltaX;
    const dy = this.cameraDeltaY;
    const dz = this.zoomDelta;
    this.cameraDeltaX = 0;
    this.cameraDeltaY = 0;
    this.zoomDelta = 0;
    return { dx, dy, dz };
  }

  update() {
    // Combine keyboard + touch thumbstick smoothly
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky -= 1;

    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      kx /= len;
      ky /= len;
      this.moveX = kx;
      this.moveY = ky;
    } else {
      this.moveX = this.touchStickX;
      this.moveY = this.touchStickY;
    }

    const kbSprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    this.sprint = kbSprint || this.touchStickSprinting || this.touchSprintToggled;
    this.jumpHeld = this.keys.has('Space') || this.touchJumpHeld;
    this.crouchHeld = this.keys.has('KeyC') || this.keys.has('ControlLeft') || this.touchDiveHeld;

    this._pollGamepad();
  }

  _pollGamepad() {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const pads = navigator.getGamepads();
    const pad = pads && Array.from(pads).find((p) => p && p.connected);
    if (!pad) return;

    const dz = (v) => (Math.abs(v) < 0.14 ? 0 : v);
    const lx = dz(pad.axes[0] || 0);
    const ly = dz(-(pad.axes[1] || 0));
    if (lx !== 0 || ly !== 0) {
      this.moveX = lx;
      this.moveY = ly;
    }

    const rx = dz(pad.axes[2] || 0);
    const ry = dz(pad.axes[3] || 0);
    if (this.state.runtime.screen === 'playing' && (rx !== 0 || ry !== 0)) {
      const sens = this.state.data.settings.cameraSensitivity || 1.0;
      const inv = this.state.data.settings.invertY ? -1 : 1;
      this.cameraDeltaX += rx * 0.045 * sens;
      this.cameraDeltaY += ry * 0.032 * sens * inv;
    }

    const pressed = (idx) => Boolean(pad.buttons?.[idx]?.pressed);
    const justPressed = (idx) => {
      const cur = pressed(idx);
      const prev = Boolean(this._prevPadButtons[idx]);
      this._prevPadButtons[idx] = cur;
      return cur && !prev;
    };

    if (pressed(0)) this.jumpHeld = true; // A / Cross
    if (pressed(1)) this.crouchHeld = true; // B / Circle
    if (pressed(4) || pressed(10)) this.sprint = true; // LB / L3

    if (justPressed(9)) this.triggerAction('pause'); // Start
    if (this.state.runtime.screen !== 'playing') return;
    if (justPressed(0)) this.triggerAction('jump');
    if (justPressed(2)) this.triggerAction('interact'); // X / Square
    if (justPressed(3)) this.triggerAction('ability'); // Y / Triangle -> Hero Ability!
    if (justPressed(5)) this.triggerAction('attack'); // RB -> Basic Weapon Attack!
    if (justPressed(7)) this.triggerAction('ability'); // RT -> Hero Ability!
    if (justPressed(8)) this.triggerAction('questLog'); // Back / Select
    if (justPressed(12)) this.triggerAction('waystones'); // D-pad Up
  }

  resetTransient() {
    this.keys.clear();
    this.touchStickX = 0;
    this.touchStickY = 0;
    this.touchStickSprinting = false;
    this.touchJumpHeld = false;
    this.touchDiveHeld = false;
    this._mouseDragging = false;
    this._orbitPointerId = null;
  }

  _bindDesktopEvents() {
    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', () => this.resetTransient());

    // Mouse drag OR pointer-lock camera orbit on canvas + quick Left-Click Basic Attack!
    this.canvas.addEventListener('mousedown', (e) => {
      if (this.state.runtime.screen !== 'playing') return;
      if (e.button === 0 || e.button === 2) {
        this._mouseDragging = true;
        this._mouseButton = e.button;
        this._mouseDownTime = performance.now();
        this._mouseDownX = e.clientX;
        this._mouseDownY = e.clientY;
        this._mouseMovedPx = 0;
        this._lastMouseX = e.clientX;
        this._lastMouseY = e.clientY;
      }
    });

    this.canvas.addEventListener('dblclick', () => {
      if (this.state.runtime.screen !== 'playing') return;
      if (document.pointerLockElement !== this.canvas && this.canvas.requestPointerLock) {
        try {
          this.canvas.requestPointerLock();
        } catch {
          // Pointer lock optional; drag orbit always works
        }
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('mouseup', (e) => {
      if (
        this._mouseDragging &&
        this._mouseButton === 0 &&
        this.state.runtime.screen === 'playing' &&
        !this.state.runtime.dialogue &&
        !this.state.runtime.questLogOpen &&
        this._mouseMovedPx < 7 &&
        performance.now() - this._mouseDownTime < 220
      ) {
        this.triggerAction('attack');
      }
      this._mouseDragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.state.runtime.screen !== 'playing') return;
      const sens = this.state.data.settings.cameraSensitivity || 1.0;
      const invert = this.state.data.settings.invertY ? -1 : 1;

      if (document.pointerLockElement === this.canvas) {
        this.cameraDeltaX += e.movementX * 0.0042 * sens;
        this.cameraDeltaY += e.movementY * 0.0034 * sens * invert;
      } else if (this._mouseDragging) {
        const dx = e.clientX - this._lastMouseX;
        const dy = e.clientY - this._lastMouseY;
        this._mouseMovedPx += Math.hypot(dx, dy);
        this._lastMouseX = e.clientX;
        this._lastMouseY = e.clientY;
        this.cameraDeltaX += dx * 0.0055 * sens;
        this.cameraDeltaY += dy * 0.0044 * sens * invert;
      }
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.state.runtime.screen !== 'playing') return;
        this.zoomDelta += Math.sign(e.deltaY) * 0.65;
      },
      { passive: true }
    );
  }

  _onKeyDown = (e) => {
    const screen = this.state.runtime.screen;
    if (e.code === 'Escape') {
      e.preventDefault();
      if (document.pointerLockElement) document.exitPointerLock();
      this.triggerAction('pause');
      return;
    }

    if (e.code === 'Tab' && (screen === 'playing' || screen === 'paused')) {
      e.preventDefault();
      this.triggerAction('questLog');
      return;
    }

    if (screen !== 'playing') return;

    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }

    const firstPress = !this.keys.has(e.code);
    this.keys.add(e.code);

    if (firstPress) {
      if (e.code === 'Space') this.triggerAction('jump');
      if (e.code === 'KeyE') this.triggerAction('interact');
      if (e.code === 'KeyF' || e.code === 'KeyJ') this.triggerAction('attack');
      if (e.code === 'KeyR' || e.code === 'Digit1') this.triggerAction('ability');
      if (e.code === 'KeyQ' || e.code === 'KeyV') this.triggerAction('pulse');
      if (e.code === 'KeyL') this.triggerAction('headlamp');
      if (e.code === 'KeyT') this.triggerAction('waystones');
      if (e.code === 'KeyM') this.triggerAction('worldmap');
    }
  };

  _onKeyUp = (e) => {
    this.keys.delete(e.code);
  };

  /**
   * Wire virtual thumbstick, right camera drag zone, and touch buttons built by UIManager.
   */
  bindTouchOverlay({ stickZone, stickBase, stickKnob, orbitZone, btnInteract, btnAttack, btnAbility, btnJump, btnSprint, btnQuest, btnDive, btnLamp }) {
    let stickPointerId = null;
    let stickOriginX = 0;
    let stickOriginY = 0;
    let maxRadius = 46;

    const resetStick = () => {
      stickPointerId = null;
      this.touchStickX = 0;
      this.touchStickY = 0;
      this.touchStickSprinting = false;
      stickKnob.style.transform = 'translate3d(-50%, -50%, 0)';
      stickBase.classList.remove('active', 'sprinting');
    };

    stickZone.addEventListener('pointerdown', (e) => {
      if (stickPointerId !== null) return;
      e.preventDefault();
      stickPointerId = e.pointerId;
      stickZone.setPointerCapture(e.pointerId);
      const rect = stickBase.getBoundingClientRect();
      stickOriginX = rect.left + rect.width * 0.5;
      stickOriginY = rect.top + rect.height * 0.5;
      maxRadius = Math.max(28, rect.width * 0.42);
      stickBase.classList.add('active');
      updateStick(e.clientX, e.clientY);
    });

    const updateStick = (clientX, clientY) => {
      const dx = clientX - stickOriginX;
      const dy = clientY - stickOriginY;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxRadius);
      const angle = Math.atan2(dy, dx);
      const ox = Math.cos(angle) * clamped;
      const oy = Math.sin(angle) * clamped;

      stickKnob.style.transform = `translate3d(calc(-50% + ${ox}px), calc(-50% + ${oy}px), 0)`;

      const norm = clamped / maxRadius;
      if (norm < 0.14) {
        this.touchStickX = 0;
        this.touchStickY = 0;
        this.touchStickSprinting = false;
        stickBase.classList.remove('sprinting');
      } else {
        this.touchStickX = ox / maxRadius;
        // Screen up (-Y) maps to forward (+1)
        this.touchStickY = -oy / maxRadius;
        this.touchStickSprinting = norm >= 0.9;
        stickBase.classList.toggle('sprinting', this.touchStickSprinting);
      }
    };

    stickZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== stickPointerId) return;
      e.preventDefault();
      updateStick(e.clientX, e.clientY);
    });

    stickZone.addEventListener('pointerup', (e) => {
      if (e.pointerId === stickPointerId) resetStick();
    });
    stickZone.addEventListener('pointercancel', (e) => {
      if (e.pointerId === stickPointerId) resetStick();
    });

    // Right-side camera touch orbit zone
    orbitZone.addEventListener('pointerdown', (e) => {
      if (this._orbitPointerId !== null) return;
      e.preventDefault();
      this._orbitPointerId = e.pointerId;
      orbitZone.setPointerCapture(e.pointerId);
      this._orbitLastX = e.clientX;
      this._orbitLastY = e.clientY;
    });

    orbitZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this._orbitPointerId) return;
      e.preventDefault();
      const sens = this.state.data.settings.cameraSensitivity || 1.0;
      const invert = this.state.data.settings.invertY ? -1 : 1;
      const dx = e.clientX - this._orbitLastX;
      const dy = e.clientY - this._orbitLastY;
      this._orbitLastX = e.clientX;
      this._orbitLastY = e.clientY;
      this.cameraDeltaX += dx * 0.0068 * sens;
      this.cameraDeltaY += dy * 0.0052 * sens * invert;
    });

    const releaseOrbit = (e) => {
      if (e.pointerId === this._orbitPointerId) this._orbitPointerId = null;
    };
    orbitZone.addEventListener('pointerup', releaseOrbit);
    orbitZone.addEventListener('pointercancel', releaseOrbit);

    // Touch action buttons
    btnJump.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.touchJumpHeld = true;
      btnJump.classList.add('pressed');
      this.triggerAction('jump');
    });
    const endJump = () => {
      this.touchJumpHeld = false;
      btnJump.classList.remove('pressed');
    };
    btnJump.addEventListener('pointerup', endJump);
    btnJump.addEventListener('pointercancel', endJump);
    btnJump.addEventListener('pointerleave', endJump);

    btnInteract.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      btnInteract.classList.add('pressed');
      this.triggerAction('interact');
    });
    btnInteract.addEventListener('pointerup', () => btnInteract.classList.remove('pressed'));
    btnInteract.addEventListener('pointercancel', () => btnInteract.classList.remove('pressed'));

    if (btnAttack) {
      btnAttack.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        btnAttack.classList.add('pressed');
        this.triggerAction('attack');
      });
      btnAttack.addEventListener('pointerup', () => btnAttack.classList.remove('pressed'));
      btnAttack.addEventListener('pointercancel', () => btnAttack.classList.remove('pressed'));
    }

    if (btnAbility) {
      btnAbility.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        btnAbility.classList.add('pressed');
        this.triggerAction('ability');
      });
      btnAbility.addEventListener('pointerup', () => btnAbility.classList.remove('pressed'));
      btnAbility.addEventListener('pointercancel', () => btnAbility.classList.remove('pressed'));
    }

    btnSprint.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.touchSprintToggled = !this.touchSprintToggled;
      btnSprint.classList.toggle('active', this.touchSprintToggled);
    });

    btnQuest.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.triggerAction('questLog');
    });

    if (btnDive) {
      btnDive.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.touchDiveHeld = true;
        btnDive.classList.add('pressed');
      });
      const endDive = () => {
        this.touchDiveHeld = false;
        btnDive.classList.remove('pressed');
      };
      btnDive.addEventListener('pointerup', endDive);
      btnDive.addEventListener('pointercancel', endDive);
      btnDive.addEventListener('pointerleave', endDive);
    }

    if (btnLamp) {
      btnLamp.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.triggerAction('headlamp');
      });
    }
  }
}
