/**
 * Cross-Platform Native Runtime Bridge (Web · Windows Tauri v2 · Android Capacitor).
 * Handles:
 *   - Windows PC (Tauri v2): F11 native borderless fullscreen toggle (with browser fallback)
 *   - Android (Capacitor): Immersive sticky fullscreen, StatusBar hide, SplashScreen hide,
 *     Hardware Back Button -> Pause Menu / Close Modal (never kills app abruptly),
 *     Android Audio Focus / background suspend, and subtle milestone Haptics.
 */
import { Capacitor } from '@capacitor/core';

export class PlatformBridge {
  constructor(state, input, sound) {
    this.state = state;
    this.input = input;
    this.sound = sound;
    this.isTauri = typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__);
    this.isAndroid = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
    this._haptics = null;
  }

  async init() {
    // 1. Bind F11 Fullscreen toggle for Windows PC (Tauri v2 + Web fallback)
    window.addEventListener('keydown', (e) => {
      if (e.code === 'F11') {
        e.preventDefault();
        this.toggleFullscreen();
      }
    });

    // 1b. Query native Rust Tauri system profile when on desktop
    if (this.isTauri) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        this.desktopProfile = await invoke('get_system_profile');
      } catch {
        // ignore if command unavailable
      }
    }

    // 2. Android Capacitor native hooks
    if (this.isAndroid) {
      await this._initAndroidNative();
    }
  }

  async backupSaveNative(saveJson) {
    if (!this.isTauri) return null;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      return await invoke('validate_and_backup_save', { saveJson });
    } catch {
      return null;
    }
  }

  async toggleFullscreen() {
    try {
      if (this.isTauri) {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        const win = getCurrentWindow();
        const isFs = await win.isFullscreen();
        await win.setFullscreen(!isFs);
        this.state.showToast(!isFs ? 'Fullscreen enabled (F11 to exit)' : 'Windowed mode restored (F11)');
        return;
      }
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore user-gesture or unsupported fullscreen denials cleanly
    }
  }

  async _initAndroidNative() {
    try {
      const [{ App }, { StatusBar }, { SplashScreen }, hapticsMod] = await Promise.all([
        import('@capacitor/app'),
        import('@capacitor/status-bar'),
        import('@capacitor/splash-screen'),
        import('@capacitor/haptics'),
      ]);
      this._haptics = hapticsMod;

      // Hide Android status bar for edge-to-edge immersive landscape play
      await StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
      await StatusBar.hide().catch(() => {});

      // Hardware Back Button opens Pause Menu / closes active modal instead of exiting app!
      App.addListener('backButton', () => {
        const screen = this.state.runtime.screen;
        if (screen === 'title') {
          this.state.showToast('Press Home to minimize or tap Play Adventure.');
          return;
        }
        this.input.triggerAction('pause');
      });

      // Audio focus & lifecycle pause/resume on Android backgrounding
      App.addListener('appStateChange', ({ isActive }) => {
        if (!this.sound?.ctx) return;
        if (!isActive) {
          this.sound.ctx.suspend?.().catch(() => {});
          if (this.state.runtime.screen === 'playing') {
            this.state.setScreen('paused');
          }
        } else {
          this.sound.ctx.resume?.().catch(() => {});
          StatusBar.hide().catch(() => {});
        }
      });

      // Dismiss native splash once 3D engine & UI are live
      await SplashScreen.hide().catch(() => {});
    } catch {
      // Safe no-op if native plugin unavailable
    }
  }

  async hapticImpact(style = 'MEDIUM') {
    if (!this.isAndroid || !this._haptics) return;
    try {
      const { Haptics, ImpactStyle } = this._haptics;
      await Haptics.impact({ style: ImpactStyle[style] || ImpactStyle.Medium });
    } catch {
      // ignore
    }
  }
}
