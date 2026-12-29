/**
 * Fixed/clamped delta-time game loop (dt <= 0.05s) using requestAnimationFrame.
 * Tracks rolling FPS and frame time for the optional lightweight HUD readout.
 */
export class GameLoop {
  constructor() {
    this._rafId = null;
    this._running = false;
    this._lastTime = 0;
    this._listeners = new Set();

    // Rolling FPS telemetry
    this._fpsAccumulator = 0;
    this._fpsFrames = 0;
    this.fps = 60;
    this.frameTimeMs = 16.6;
    this.elapsedTime = 0;
    this.onFpsUpdate = null;
  }

  subscribe(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    this._running = false;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  _tick = (now) => {
    if (!this._running) return;
    this._rafId = requestAnimationFrame(this._tick);

    const rawDt = (now - this._lastTime) * 0.001;
    this._lastTime = now;

    // Clamp delta-time to prevent physics/animation explosions after tab switch
    const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);
    this.elapsedTime += dt;

    // Update rolling FPS twice per second
    this._fpsAccumulator += rawDt;
    this._fpsFrames += 1;
    if (this._fpsAccumulator >= 0.45) {
      this.fps = Math.round(this._fpsFrames / this._fpsAccumulator);
      this.frameTimeMs = Number(((this._fpsAccumulator / this._fpsFrames) * 1000).toFixed(1));
      this._fpsAccumulator = 0;
      this._fpsFrames = 0;
      if (typeof this.onFpsUpdate === 'function') {
        this.onFpsUpdate(this.fps, this.frameTimeMs);
      }
    }

    for (const fn of this._listeners) {
      fn(dt, this.elapsedTime);
    }
  };
}
