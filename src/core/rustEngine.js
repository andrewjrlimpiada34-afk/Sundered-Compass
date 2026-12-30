import initWasm, { SunderedEngine } from '../wasm/sundered_wasm.js';

/**
 * Unified Rust/WASM Engine Singleton (`sundered-core` + `sundered-ui` + `sundered-wasm`).
 * Initializes the compiled Rust WebAssembly module once at startup and exposes
 * zero-overhead access for UI mounting, terrain grounding, atmosphere, combat, and HUD sync.
 */
class RustEngineRuntime {
  constructor() {
    this.engine = null;
    this.ready = false;
    this._initPromise = null;
  }

  async init(isMobile = false, initialSaveData = null) {
    if (this.ready && this.engine) return this.engine;
    if (this._initPromise) return this._initPromise;

    this._initPromise = (async () => {
      await initWasm();
      const eng = new SunderedEngine(Boolean(isMobile));
      if (initialSaveData) {
        try {
          eng.sync_state_json(JSON.stringify(initialSaveData));
        } catch (err) {
          console.warn('[RustEngine] Initial save sync fallback:', err);
        }
      }
      this.engine = eng;
      this.ready = true;
      return eng;
    })();
    return this._initPromise;
  }

  syncState(saveData) {
    if (!this.engine || !saveData) return;
    try {
      this.engine.sync_state_json(JSON.stringify(saveData));
    } catch {
      // ignore transient invalid states
    }
  }

  renderIcon(name, size = 20, framed = false) {
    if (this.engine) {
      return this.engine.render_icon_svg(name, size, Boolean(framed));
    }
    return '';
  }
}

export const rustEngine = new RustEngineRuntime();
