import { rustEngine } from '../core/rustEngine.js';
import { AvatarStageRenderer } from './avatarStage.js';
import { TouchLayoutEditor } from './touchLayoutEditor.js';

/**
 * Thin JS Event & Lifecycle Adapter over the Rust/WASM Cinematic UI (`crates/sundered-ui`).
 * All HTML, SVG icons (52+), Picture-1 4-Hero Wayfarer Selector, Picture-2 Translucent
 * Compass Ribbon, chamfered Active Quest card, sleek HP/STM bars, and dirty-checked HUD DOM
 * updates are authored and executed in compiled Rust!
 */
export class RustUIBridge {
  constructor(rootEl, state, input, callbacks = {}) {
    this.root = rootEl;
    this.state = state;
    this.input = input;
    this.callbacks = callbacks;
    this.sfx = callbacks.sfx || null;
    this.platform = callbacks.platform || null;

    this.activeSettingsTab = 'display';
    this._resetArmed = false;
    this._resetTimer = null;
    this._calloutTimer = null;
    this._audioMuted = false;
    this._preMuteMasterVol = 0.85;
    this._pendingSealInfo = null;
    this._lastUnderwaterUi = null;
    this._lastLampBright = null;

    // 1. Mount the entire Cinematic UI DOM tree directly from Rust/WASM!
    rustEngine.engine.mount_ui(rootEl.id || 'ui-root');

    // 2. Cache key DOM refs for event wiring & screen transitions
    const q = (id) => document.getElementById(id);
    this.el = {
      letterboxTop: q('cine-letterbox-top'),
      letterboxBot: q('cine-letterbox-bot'),
      title: q('screen-title'),
      btnTitlePlay: q('btn-title-play'),
      btnTitlePlayLabel: q('btn-title-play-label'),
      btnTitleAvatar: q('btn-title-avatar'),
      btnTitleWorldmap: q('btn-title-worldmap'),
      btnTitleSettings: q('btn-title-settings'),

      avatar: q('screen-avatar'),
      avatarCanvas: q('avatar-preview-canvas'),
      avatarCards: q('avatar-cards'),
      avatarBottomBar: q('avatar-bottom-bar'),
      avatarDrawer: q('avatar-customize-drawer'),
      avatarCustomizeBody: q('avatar-customize-body'),
      btnAvatarBack: q('btn-avatar-back'),
      btnCustomizeToggle: q('btn-avatar-customize-toggle'),
      btnCustomizeClose: q('btn-customize-close'),

      worldmap: q('screen-worldmap'),
      worldmapGrid: q('worldmap-grid'),
      btnWorldmapClose: q('btn-worldmap-close'),

      hud: q('hud-layer'),
      hudQuestBadge: q('hud-quest-badge'),
      hudCompassBox: q('hud-compass-box'),
      btnHudGfx: q('btn-hud-gfx'),
      hudGfxIcon: q('hud-gfx-icon'),
      hudGfxLabel: q('hud-gfx-label'),
      btnHudWaystones: q('btn-hud-waystones'),
      btnHudWorldmap: q('btn-hud-worldmap'),
      btnHudAudio: q('btn-hud-audio'),
      hudAudioIcon: q('hud-audio-icon'),
      btnHudPause: q('btn-hud-pause'),
      btnHudAttack: q('btn-hud-attack'),
      btnHudAbility: q('btn-hud-ability'),
      hudCombatDock: q('hud-combat-dock'),
      hudToast: q('hud-toast'),
      hudCallout: q('hud-ability-callout'),
      hudCalloutHero: q('hud-callout-hero'),
      hudCalloutLine: q('hud-callout-line'),

      dialogueBox: q('hud-dialogue-box'),
      dialogueSpeaker: q('dialogue-speaker'),
      dialogueRole: q('dialogue-role'),
      dialogueText: q('dialogue-text'),
      dialogueHint: q('dialogue-hint'),
      btnDialogueNext: q('btn-dialogue-next'),

      questDrawer: q('quest-drawer'),
      questList: q('quest-list'),
      btnQuestClose: q('btn-quest-close'),

      pause: q('screen-pause'),
      pauseTitle: q('pause-title'),
      btnPauseResume: q('btn-pause-resume'),
      btnPauseTouchEditor: q('btn-pause-touch-editor'),
      btnPauseAvatar: q('btn-pause-avatar'),
      btnPauseJournal: q('btn-pause-journal'),
      btnPauseExport: q('btn-pause-export'),
      btnPauseImport: q('btn-pause-import'),
      btnPauseReset: q('btn-pause-reset'),
      btnPauseSave: q('btn-pause-save'),
      btnPauseQuit: q('btn-pause-quit'),
      inputImportSave: q('input-import-save'),

      volMaster: q('vol-master'),
      volAmbience: q('vol-ambience'),
      volSfx: q('vol-sfx'),
      volMusic: q('vol-music'),
      volMasterVal: q('vol-master-val'),
      volAmbienceVal: q('vol-ambience-val'),
      volSfxVal: q('vol-sfx-val'),
      volMusicVal: q('vol-music-val'),
      camSens: q('cam-sens'),
      camSensVal: q('cam-sens-val'),

      modalQuitConfirm: q('modal-quit-confirm'),
      btnQuitYes: q('btn-quit-yes'),
      btnQuitNo: q('btn-quit-no'),

      modalSeal: q('modal-seal-ceremony'),
      sealTitle: q('seal-title'),
      sealDesc: q('seal-desc'),
      sealEmblem: q('seal-emblem'),
      btnSealStay: q('btn-seal-stay'),
      btnSealTravel: q('btn-seal-travel'),

      modalWaystones: q('modal-waystones'),
      waystoneList: q('waystone-list'),
      btnWaystonesClose: q('btn-waystones-close'),

      modalCredits: q('modal-finale-credits'),
      creditsSubtitle: q('credits-subtitle'),
      creditsStats: q('credits-stats'),
      btnCreditsFreeRoam: q('btn-credits-freeroam'),
      btnCreditsReplay: q('btn-credits-replay'),

      touchLayer: q('touch-controls-layer'),
      touchOrbitZone: q('touch-orbit-zone'),
      touchStickZone: q('touch-stick-zone'),
      touchStickBase: q('touch-stick-base'),
      touchStickKnob: q('touch-stick-knob'),
      btnPauseReplayIntro: q('btn-pause-replay-intro'),
      touchBtnAttack: q('touch-btn-attack'),
      touchBtnAbility: q('touch-btn-ability'),
      touchBtnInteract: q('touch-btn-interact'),
      touchBtnJump: q('touch-btn-jump'),
      touchJumpLabel: q('touch-jump-label'),
      touchJumpIcon: q('touch-jump-icon'),
      touchBtnSprint: q('touch-btn-sprint'),
      touchBtnQuest: q('touch-btn-quest'),
      touchBtnDive: q('touch-btn-dive'),
      touchBtnLamp: q('touch-btn-lamp'),
      touchLampIcon: q('touch-lamp-icon'),
    };

    // 3. Picture-1 Full-Screen 4-Hero Hex-Pedestal 3D Stage & Custom Touch Controls Editor
    this.avatarStage = new AvatarStageRenderer(this.el.avatarCanvas, state);
    this.touchEditor = new TouchLayoutEditor(this.root, state, {
      onClose: () => {
        this.applyTouchLayout();
        this._syncTouchControlsVisibility();
      },
    });

    this._bindEvents();
    this._bindStateListeners();
    this._bindTouchControls();
    this._syncAll();
  }

  _clickSfx(kind = 'click') {
    this.sfx?.playUiClick(kind);
  }

  _syncRustAndDom() {
    rustEngine.syncState(this.state.data);
  }

  _bindEvents() {
    // --- Title Screen (4 bottom buttons) ---
    this.el.btnTitlePlay.addEventListener('click', () => {
      this._clickSfx('confirm');
      this.callbacks.onEmbark?.();
      this.state.setScreen('playing');
    });
    this.el.btnTitleAvatar.addEventListener('click', () => {
      this._clickSfx('click');
      this.state.setScreen('avatar');
    });
    this.el.btnTitleWorldmap.addEventListener('click', () => {
      this._clickSfx('click');
      this._syncRustAndDom();
      this.state.setScreen('worldmap');
    });
    this.el.btnTitleSettings.addEventListener('click', () => {
      this._clickSfx('click');
      this.openSettingsFrom('title');
    });

    // --- Picture 1: 4-Hero Wayfarer Selector ---
    this.el.btnAvatarBack.addEventListener('click', () => {
      this._clickSfx('back');
      this.el.avatarDrawer.classList.add('hidden');
      this.state.setScreen(this._returnScreenAfterAvatar || 'title');
    });
    this.el.btnCustomizeToggle.addEventListener('click', () => {
      this._clickSfx('toggle');
      this.el.avatarDrawer.classList.toggle('hidden');
    });
    this.el.btnCustomizeClose.addEventListener('click', () => {
      this._clickSfx('back');
      this.el.avatarDrawer.classList.add('hidden');
    });

    // Hero pedestal column clicks -> spotlight, flourish & speak unique hero greeting!
    this.el.avatarCards.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-avatar-id]');
      if (!btn) return;
      const id = btn.getAttribute('data-avatar-id');
      this._clickSfx('click');
      this.state.setAvatar(id, true);
      this._syncRustAndDom();
      this.avatarStage.syncAppearance();
      this.avatarStage.triggerSelectFlourish?.(id);
      this.callbacks.onSelectHeroVoice?.(id);
    });

    // Delegated bottom bar buttons (Voice Preview + Confirm & Enter Region)
    this.el.avatarBottomBar.addEventListener('click', (e) => {
      if (e.target.closest('#btn-preview-voice')) {
        this._clickSfx('confirm');
        this.callbacks.onPreviewVoice?.(this.state.data.avatarId);
        return;
      }
      if (e.target.closest('#btn-avatar-confirm')) {
        this._clickSfx('confirm');
        this.el.avatarDrawer.classList.add('hidden');
        this.callbacks.onEmbark?.();
        this.state.setScreen('playing');
      }
    });

    // Delegated wardrobe drawer cosmetic picks
    this.el.avatarCustomizeBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cosmetic-slot]');
      if (!btn) return;
      const slot = btn.getAttribute('data-cosmetic-slot');
      const id = btn.getAttribute('data-cosmetic-id');
      if (this.state.setCosmetic(slot, id)) {
        this._clickSfx('toggle');
        this._syncRustAndDom();
        this.avatarStage.syncAppearance();
      } else {
        this._clickSfx('back');
      }
    });

    // --- World Map ---
    this.el.btnWorldmapClose.addEventListener('click', () => {
      this._clickSfx('back');
      this.state.setScreen(this._returnScreenAfterWorldmap || 'title');
    });
    this.el.worldmapGrid.addEventListener('click', async (e) => {
      const card = e.target.closest('[data-map-id]');
      if (!card || card.disabled) return;
      const mapId = card.getAttribute('data-map-id');
      if (this.state.setActiveMap(mapId)) {
        this._clickSfx('confirm');
        this._syncRustAndDom();
        await this.callbacks.onSelectMap?.(this.state.getMap(mapId));
        this.state.setScreen('playing');
      }
    });

    // --- Picture-2 In-Game HUD ---
    this.el.hudQuestBadge.addEventListener('click', () => {
      this._clickSfx('click');
      this.state.toggleQuestLog();
    });
    this.el.hudCompassBox.addEventListener('click', () => {
      this.callbacks.onCompassPulse?.();
    });
    this.el.btnHudGfx.addEventListener('click', () => {
      this._clickSfx('toggle');
      const next = this.state.data.settings.graphicsQuality === 'high' ? 'mid' : 'high';
      this.state.setGraphicsQuality(next);
    });
    this.el.btnHudWaystones.addEventListener('click', () => {
      this._clickSfx('click');
      this.callbacks.onOpenWaystones?.();
    });
    this.el.btnHudWorldmap.addEventListener('click', () => {
      this._clickSfx('click');
      this._returnScreenAfterWorldmap = 'playing';
      this._syncRustAndDom();
      this.state.setScreen('worldmap');
    });
    this.el.btnHudAudio.addEventListener('click', () => this._toggleQuickMute());
    this.el.btnHudPause.addEventListener('click', () => {
      this._clickSfx('click');
      this.openSettingsFrom('playing');
    });
    this.el.btnHudAttack.addEventListener('click', () => this.callbacks.onAttackClick?.());
    this.el.btnHudAbility.addEventListener('click', () => this.callbacks.onAbilityClick?.());

    // Dialogue dismiss
    this.el.btnDialogueNext.addEventListener('click', () => {
      this._clickSfx('click');
      this.state.setDialogue(null);
    });

    // Centered Backdrop Quest Journal Modal
    this.el.btnQuestClose.addEventListener('click', () => {
      this._clickSfx('back');
      this.state.toggleQuestLog(false);
    });
    this.el.questDrawer.addEventListener('click', (e) => {
      if (e.target === this.el.questDrawer) {
        this._clickSfx('back');
        this.state.toggleQuestLog(false);
      }
    });
    this.el.questList.addEventListener('click', (e) => {
      const replayBtn = e.target.closest('[data-replay-quest]');
      if (replayBtn) {
        e.stopPropagation();
        const qid = replayBtn.getAttribute('data-replay-quest');
        this._clickSfx('confirm');
        this.state.replayQuest(qid);
        this.state.toggleQuestLog(false);
        return;
      }
      const item = e.target.closest('[data-quest-id]');
      if (item) {
        this._clickSfx('click');
        this.state.setActiveQuest(item.getAttribute('data-quest-id'));
        this._syncRustAndDom();
      }
    });

    // --- 5-Tab Pause & Settings Menu ---
    this.el.pause.querySelectorAll('[data-settings-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._clickSfx('click');
        this._setSettingsTab(btn.getAttribute('data-settings-tab'));
      });
    });

    this.el.btnPauseResume.addEventListener('click', () => {
      this._clickSfx('confirm');
      this.state.setScreen(this._returnScreenAfterPause || 'playing');
    });

    this.el.pause.querySelectorAll('[data-gfx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._clickSfx('toggle');
        this.state.setGraphicsQuality(btn.getAttribute('data-gfx'));
      });
    });
    this.el.pause.querySelectorAll('[data-atmo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._clickSfx('toggle');
        const mode = btn.getAttribute('data-atmo');
        this.state.updateSettings({ atmosphereMode: mode });
        rustEngine.engine.set_atmosphere_mode(mode);
      });
    });
    this.el.pause.querySelectorAll('[data-fps]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._clickSfx('toggle');
        this.state.updateSettings({ showFps: btn.getAttribute('data-fps') === 'true' });
      });
    });
    this.el.pause.querySelectorAll('[data-touch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._clickSfx('toggle');
        this.state.updateSettings({ touchControlsMode: btn.getAttribute('data-touch') });
      });
    });
    this.el.pause.querySelectorAll('[data-inverty]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._clickSfx('toggle');
        this.state.updateSettings({ invertY: btn.getAttribute('data-inverty') === 'true' });
      });
    });

    const bindVol = (el, valEl, key) => {
      el.addEventListener('input', () => {
        const pct = Number(el.value);
        valEl.textContent = `${pct}%`;
        this.state.updateSettings({ [key]: pct / 100 });
        if (key === 'masterVolume' && pct > 0) this._audioMuted = false;
        this._syncQuickMuteIcon();
      });
    };
    bindVol(this.el.volMaster, this.el.volMasterVal, 'masterVolume');
    bindVol(this.el.volAmbience, this.el.volAmbienceVal, 'ambienceVolume');
    bindVol(this.el.volSfx, this.el.volSfxVal, 'sfxVolume');
    bindVol(this.el.volMusic, this.el.volMusicVal, 'musicVolume');

    this.el.camSens.addEventListener('input', () => {
      const pct = Number(this.el.camSens.value);
      this.el.camSensVal.textContent = `${pct}%`;
      this.state.updateSettings({ cameraSensitivity: pct / 100 });
    });

    this.el.btnPauseTouchEditor.addEventListener('click', () => {
      this._clickSfx('click');
      this.touchEditor.open();
    });
    this.el.btnPauseAvatar.addEventListener('click', () => {
      this._clickSfx('click');
      this._returnScreenAfterAvatar = this._returnScreenAfterPause || 'playing';
      this.state.setScreen('avatar');
    });
    this.el.btnPauseJournal.addEventListener('click', () => {
      this._clickSfx('click');
      this.state.setScreen('playing');
      this.state.toggleQuestLog(true);
    });
    this.el.btnPauseReplayIntro?.addEventListener('click', () => {
      this._clickSfx('confirm');
      this.state.setScreen('title');
      this.callbacks.onReplayIntro?.();
    });

    // Save Export / Import (uses Rust validation & native Tauri backup when available!)
    this.el.btnPauseExport.addEventListener('click', async () => {
      this._clickSfx('confirm');
      this._syncRustAndDom();
      const json = rustEngine.engine.export_save_json();
      if (this.platform?.backupSaveNative) {
        const savedPath = await this.platform.backupSaveNative(json);
        if (savedPath) {
          this.state.showToast('Native Rust backup saved to AppData + exported!');
        }
      }
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sundered-compass-save-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.state.showToast('Save backup exported!');
    });
    this.el.btnPauseImport.addEventListener('click', () => {
      this._clickSfx('click');
      this.el.inputImportSave.value = '';
      this.el.inputImportSave.click();
    });
    this.el.inputImportSave.addEventListener('change', async () => {
      const file = this.el.inputImportSave.files?.[0];
      if (!file) return;
      const text = await file.text();
      const res = this.state.importSaveJson(text);
      if (res.ok) {
        this._syncRustAndDom();
        this._clickSfx('confirm');
        this.state.showToast('Save imported cleanly!');
      } else {
        this._clickSfx('back');
        this.state.showToast(res.error || 'Invalid save file.');
      }
    });

    // Two-tap Reset Save
    this.el.btnPauseReset.addEventListener('click', () => {
      if (!this._resetArmed) {
        this._resetArmed = true;
        this.el.btnPauseReset.querySelector('span').textContent = 'Confirm Reset';
        this.state.showToast('Tap Reset Save again within 4s to erase quest progress.');
        clearTimeout(this._resetTimer);
        this._resetTimer = setTimeout(() => {
          this._resetArmed = false;
          this.el.btnPauseReset.querySelector('span').textContent = 'Reset Save';
        }, 4000);
        return;
      }
      this._resetArmed = false;
      this.el.btnPauseReset.querySelector('span').textContent = 'Reset Save';
      this._clickSfx('back');
      this.state.resetSave();
      this._syncRustAndDom();
      this.state.showToast('Save progress reset.');
    });

    // Strict Bottom Footer: Save & Quit -> Save and Quit? (Yes / No)
    this.el.btnPauseSave.addEventListener('click', async () => {
      this._clickSfx('confirm');
      this.state.save();
      this._syncRustAndDom();
      if (this.platform?.backupSaveNative) {
        await this.platform.backupSaveNative(rustEngine.engine.export_save_json());
      }
      this.state.showToast('Progress saved!');
    });
    this.el.btnPauseQuit.addEventListener('click', () => {
      this._clickSfx('click');
      this.el.modalQuitConfirm.classList.remove('hidden');
    });
    this.el.btnQuitNo.addEventListener('click', () => {
      this._clickSfx('back');
      this.el.modalQuitConfirm.classList.add('hidden');
    });
    this.el.btnQuitYes.addEventListener('click', () => {
      this._clickSfx('confirm');
      this.state.save();
      this.el.modalQuitConfirm.classList.add('hidden');
      this.state.toggleQuestLog(false);
      this.state.setDialogue(null);
      this.state.setScreen('title');
      this.state.showToast('Saved! Returned to Title Screen.');
    });

    // Seal Ceremony, Waystones & Credits
    this.el.btnSealStay.addEventListener('click', () => {
      this._clickSfx('click');
      this.el.modalSeal.classList.add('hidden');
    });
    this.el.btnSealTravel.addEventListener('click', async () => {
      this._clickSfx('confirm');
      this.el.modalSeal.classList.add('hidden');
      const nextId = this._pendingSealInfo?.unlocksMapId;
      if (nextId && this.state.setActiveMap(nextId)) {
        this._syncRustAndDom();
        await this.callbacks.onSelectMap?.(this.state.getMap(nextId));
      }
    });
    this.el.btnWaystonesClose.addEventListener('click', () => {
      this._clickSfx('back');
      this.el.modalWaystones.classList.add('hidden');
    });
    this.el.btnCreditsFreeRoam.addEventListener('click', () => {
      this._clickSfx('confirm');
      this.el.modalCredits.classList.add('hidden');
      this.state.setScreen('playing');
    });
    this.el.btnCreditsReplay.addEventListener('click', () => {
      this._clickSfx('click');
      this.el.modalCredits.classList.add('hidden');
      this.callbacks.onReplayFinale?.();
    });

    window.addEventListener('resize', () => {
      if (this.state.runtime.screen === 'avatar') this.avatarStage.resize();
      this._syncTouchControlsVisibility();
    });
  }

  _bindStateListeners() {
    this.state.on('screen', () => this._syncScreens());
    this.state.on('settings', () => {
      this._syncSettingsControls();
      this._syncTouchControlsVisibility();
    });
    this.state.on('graphics', () => this._syncGraphicsButton());
    this.state.on('touchLayout', () => this.applyTouchLayout());
    this.state.on('avatar', () => {
      this._syncRustAndDom();
      if (this.state.runtime.screen === 'avatar') this.avatarStage.syncAppearance();
    });
    this.state.on('cosmetics', () => {
      this._syncRustAndDom();
      if (this.state.runtime.screen === 'avatar') this.avatarStage.syncAppearance();
    });
    this.state.on('quests', () => this._syncRustAndDom());
    this.state.on('map', () => {
      this._syncRustAndDom();
      this._syncWaystoneButtonVisibility();
    });
    this.state.on('questLog', (open) => {
      this.el.questDrawer.classList.toggle('hidden', !open);
      if (open) this._syncRustAndDom();
      this._syncTouchControlsVisibility();
    });
    this.state.on('dialogue', (dlg) => this._renderDialogue(dlg));
    this.state.on('toast', (toast) => {
      if (!toast) {
        this.el.hudToast.classList.add('hidden');
      } else {
        this.el.hudToast.textContent = toast.message;
        this.el.hudToast.classList.remove('hidden');
      }
    });
    this.state.on('hud', (rt) => {
      if (rt.calloutBanner && rt.calloutBanner.id !== this._lastCalloutId) {
        this._lastCalloutId = rt.calloutBanner.id;
        this._showAbilityCallout(rt.calloutBanner);
      }
    });
  }

  _bindTouchControls() {
    this.input.bindTouchOverlay({
      stickZone: this.el.touchStickZone,
      stickBase: this.el.touchStickBase || this.el.touchStickZone,
      stickKnob: this.el.touchStickKnob,
      orbitZone: this.el.touchOrbitZone,
      btnAttack: this.el.touchBtnAttack,
      btnAbility: this.el.touchBtnAbility,
      btnInteract: this.el.touchBtnInteract,
      btnJump: this.el.touchBtnJump,
      btnSprint: this.el.touchBtnSprint,
      btnQuest: this.el.touchBtnQuest,
      btnDive: this.el.touchBtnDive,
      btnLamp: this.el.touchBtnLamp,
    });
    this.applyTouchLayout();
  }

  _syncAll() {
    this._syncRustAndDom();
    this._syncSettingsControls();
    this._syncGraphicsButton();
    this._syncQuickMuteIcon();
    this._syncWaystoneButtonVisibility();
    this._syncScreens();
    this.applyTouchLayout();
  }

  openSettingsFrom(fromScreen) {
    this._returnScreenAfterPause = fromScreen;
    this.el.pauseTitle.textContent = fromScreen === 'title' ? 'Settings' : 'Menu & Settings';
    this.el.btnPauseResume.querySelector('span').textContent = fromScreen === 'title' ? 'Back' : 'Resume';
    this._syncRustAndDom();
    this.state.setScreen('paused');
  }

  _setSettingsTab(tab) {
    this.activeSettingsTab = tab;
    this.el.pause.querySelectorAll('[data-settings-tab]').forEach((btn) => {
      const active = btn.getAttribute('data-settings-tab') === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    this.el.pause.querySelectorAll('[data-tab-panel]').forEach((panel) => {
      panel.classList.toggle('active', panel.getAttribute('data-tab-panel') === tab);
    });
  }

  _toggleQuickMute() {
    const s = this.state.data.settings;
    if (!this._audioMuted && s.masterVolume > 0.01) {
      this._preMuteMasterVol = s.masterVolume;
      this._audioMuted = true;
      this.state.updateSettings({ masterVolume: 0 });
    } else {
      this._audioMuted = false;
      this.state.updateSettings({ masterVolume: Math.max(0.25, this._preMuteMasterVol || 0.85) });
      this._clickSfx('toggle');
    }
    this._syncQuickMuteIcon();
  }

  _syncQuickMuteIcon() {
    const muted = this._audioMuted || this.state.data.settings.masterVolume <= 0.005;
    this.el.hudAudioIcon.innerHTML = rustEngine.renderIcon(muted ? 'audio_muted' : 'audio', 18, false);
    this.el.btnHudAudio.classList.toggle('is-muted', muted);
  }

  _syncGraphicsButton() {
    const isHigh = this.state.data.settings.graphicsQuality === 'high';
    this.el.hudGfxLabel.textContent = isHigh ? 'GFX: High' : 'GFX: Mid';
    this.el.hudGfxIcon.innerHTML = rustEngine.renderIcon(isHigh ? 'gfx_high' : 'gfx_mid', 16, false);
  }

  _syncWaystoneButtonVisibility() {
    const show = this.state.data.activeMapId === 'map_05_convergent_reach';
    this.el.btnHudWaystones.classList.toggle('hidden', !show);
  }

  _syncSettingsControls() {
    const s = this.state.data.settings;
    const mark = (sel, attr, val) => {
      this.el.pause.querySelectorAll(sel).forEach((b) => {
        b.classList.toggle('active', b.getAttribute(attr) === String(val));
      });
    };
    mark('[data-gfx]', 'data-gfx', s.graphicsQuality);
    mark('[data-atmo]', 'data-atmo', s.atmosphereMode || 'auto');
    mark('[data-fps]', 'data-fps', s.showFps);
    mark('[data-touch]', 'data-touch', s.touchControlsMode);
    mark('[data-inverty]', 'data-inverty', Boolean(s.invertY));

    const setVol = (el, valEl, v) => {
      const p = Math.round((v ?? 0.8) * 100);
      el.value = String(p);
      valEl.textContent = `${p}%`;
    };
    setVol(this.el.volMaster, this.el.volMasterVal, s.masterVolume);
    setVol(this.el.volAmbience, this.el.volAmbienceVal, s.ambienceVolume);
    setVol(this.el.volSfx, this.el.volSfxVal, s.sfxVolume);
    setVol(this.el.volMusic, this.el.volMusicVal, s.musicVolume);

    const sensPct = Math.round((s.cameraSensitivity ?? 1.0) * 100);
    this.el.camSens.value = String(sensPct);
    this.el.camSensVal.textContent = `${sensPct}%`;
  }

  _syncScreens() {
    const screen = this.state.runtime.screen;
    this.el.title.classList.toggle('hidden', screen !== 'title');
    this.el.avatar.classList.toggle('hidden', screen !== 'avatar');
    this.el.worldmap.classList.toggle('hidden', screen !== 'worldmap');
    this.el.hud.classList.toggle('hidden', screen !== 'playing');
    this.el.pause.classList.toggle('hidden', screen !== 'paused');
    if (screen !== 'paused') {
      this.el.modalQuitConfirm.classList.add('hidden');
    }

    this.el.btnTitlePlayLabel.textContent = this.state.hasExistingSave ? 'Continue Journey' : 'Embark';

    if (screen === 'avatar') {
      this._syncRustAndDom();
      this.avatarStage.start();
      this.avatarStage.syncAppearance();
    } else {
      this.avatarStage.stop();
      this.el.avatarDrawer.classList.add('hidden');
    }

    this._syncTouchControlsVisibility();
  }

  _syncTouchControlsVisibility() {
    const showTouch =
      this.state.runtime.screen === 'playing' &&
      this.state.shouldShowTouchControls() &&
      !this.state.runtime.questLogOpen &&
      !this.state.runtime.dialogue &&
      !this.touchEditor.isOpen;

    this.el.touchLayer.classList.toggle('hidden', !showTouch);
    this.el.hudCombatDock.classList.toggle('hidden', this.state.shouldShowTouchControls());
    document.body.classList.toggle('mobile-perf', this.state.shouldShowTouchControls());
  }

  applyTouchLayout() {
    const layout = this.state.getTouchLayout();
    this.el.touchLayer.style.setProperty('--touch-opacity', String(layout.opacity));
    const map = {
      stick: this.el.touchStickZone,
      attack: this.el.touchBtnAttack,
      ability: this.el.touchBtnAbility,
      interact: this.el.touchBtnInteract,
      jump: this.el.touchBtnJump,
      sprint: this.el.touchBtnSprint,
      quest: this.el.touchBtnQuest,
      dive: this.el.touchBtnDive,
      lamp: this.el.touchBtnLamp,
    };
    for (const [id, el] of Object.entries(map)) {
      const cfg = layout.controls[id];
      if (!el || !cfg) continue;
      el.style.left = `${cfg.xPct}%`;
      el.style.top = `${cfg.yPct}%`;
      el.style.setProperty('--btn-scale', String(cfg.scale));
    }
  }

  _renderDialogue(dlg) {
    const open = Boolean(dlg);
    this.el.dialogueBox.classList.toggle('hidden', !open);
    this.el.letterboxTop.classList.toggle('active', open);
    this.el.letterboxBot.classList.toggle('active', open);
    if (open) {
      this.el.dialogueSpeaker.textContent = dlg.speaker || 'Wayfarer';
      this.el.dialogueRole.textContent = dlg.role || '';
      this.el.dialogueText.textContent = dlg.text || '';
      if (dlg.questHint) {
        this.el.dialogueHint.textContent = `Objective: ${dlg.questHint}`;
        this.el.dialogueHint.classList.remove('hidden');
      } else {
        this.el.dialogueHint.classList.add('hidden');
      }
    }
    this._syncTouchControlsVisibility();
  }

  _showAbilityCallout({ heroName, line, accent }) {
    this.el.hudCalloutHero.textContent = heroName || 'Wayfarer';
    this.el.hudCalloutLine.textContent = line || '';
    this.el.hudCallout.style.setProperty('--callout-accent', accent || '#F3BA42');
    this.el.hudCallout.classList.remove('hidden');
    clearTimeout(this._calloutTimer);
    this._calloutTimer = setTimeout(() => {
      this.el.hudCallout.classList.add('hidden');
    }, 1850);
  }

  showSealCeremony(info) {
    this._pendingSealInfo = info;
    this.el.sealTitle.textContent = info?.title || 'Waygate Seal Restored!';
    this.el.sealDesc.textContent = info?.description || '';
    if (info?.colorHex) {
      this.el.sealEmblem.style.color = info.colorHex;
      this.el.sealEmblem.style.borderColor = info.colorHex;
    }
    this.el.btnSealTravel.classList.toggle('hidden', !info?.unlocksMapId);
    this.el.modalSeal.classList.remove('hidden');
  }

  showWaystoneModal(list = []) {
    this.el.waystoneList.innerHTML = '';
    for (const ws of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `waystone-card${ws.activated ? '' : ' locked'}`;
      btn.disabled = !ws.activated;
      btn.innerHTML = `
        <strong>${ws.name}</strong>
        <span>${ws.activated ? '✦ Fast Travel Ready' : '🔒 Visit to Attune'}</span>
      `;
      if (ws.activated) {
        btn.addEventListener('click', () => {
          this._clickSfx('confirm');
          this.el.modalWaystones.classList.add('hidden');
          this.callbacks.onTravelWaystone?.(ws.id);
        });
      }
      this.el.waystoneList.appendChild(btn);
    }
    this.el.modalWaystones.classList.remove('hidden');
  }

  showFinaleCredits(summary = {}) {
    this.el.creditsSubtitle.textContent = summary.subtitle || 'All Five Waygate Seals shine across Orelia.';
    this.el.creditsStats.innerHTML = `
      <span>Wayfarer: <strong>${this.state.getAvatar().name}</strong></span>
      <span>Quests: <strong>${this.state.data.completedQuestIds.length}/60</strong></span>
      <span>Shards: <strong>${this.state.data.inventory.compassShards}</strong></span>
    `;
    this.el.modalCredits.classList.remove('hidden');
  }

  /**
   * Per-frame HUD driver delegating Compass Ribbon math & dirty-checked DOM writes directly to Rust!
   */
  updateHudFrame({ headingDeg, playerPos, objectiveTarget, isUnderwater, isAlpine }) {
    const rt = this.state.runtime;
    const s = this.state.data.settings;
    const hpPct = (rt.hp / Math.max(1, rt.maxHp)) * 100;
    const stmPct = (rt.stamina / Math.max(1, rt.maxStamina)) * 100;
    const wrmPct = rt.warmth ?? 100;
    const o2Pct = (rt.oxygen / Math.max(1, rt.maxOxygen)) * 100;
    const atmo = rt.atmosphereHud || { icon: 'weather_day', label: 'DAY', timeLabel: '10:15' };
    const prompt = rt.interactionPrompt;
    const isTouch = this.state.shouldShowTouchControls();

    rustEngine.engine.update_hud_frame(
      headingDeg,
      playerPos?.x ?? 0,
      playerPos?.z ?? 0,
      Boolean(objectiveTarget),
      objectiveTarget?.x ?? 0,
      objectiveTarget?.z ?? 0,
      hpPct,
      stmPct,
      wrmPct,
      o2Pct,
      Boolean(isAlpine),
      Boolean(isUnderwater),
      Boolean(rt.waterShieldActive),
      rt.abilityCooldown ?? 0,
      atmo.icon || 'weather_day',
      atmo.label || 'DAY',
      atmo.timeLabel || '10:15',
      prompt?.label || '',
      prompt?.sublabel || '',
      Boolean(isTouch),
      Math.round(rt.fps || 60),
      Boolean(s.showFps)
    );

    // Underwater contextual touch controls (DIVE / LAMP / UP)
    if (isUnderwater !== this._lastUnderwaterUi) {
      this._lastUnderwaterUi = isUnderwater;
      this.el.touchBtnDive.classList.toggle('hidden', !isUnderwater);
      this.el.touchBtnLamp.classList.toggle('hidden', !isUnderwater);
      this.el.touchJumpLabel.textContent = isUnderwater ? 'UP' : 'JUMP';
      this.el.touchJumpIcon.innerHTML = rustEngine.renderIcon(isUnderwater ? 'swim_up' : 'jump', 18, false);
    }
    const lampBright = rt.headlampBright !== false;
    if (isUnderwater && lampBright !== this._lastLampBright) {
      this._lastLampBright = lampBright;
      this.el.touchLampIcon.innerHTML = rustEngine.renderIcon(lampBright ? 'lamp_bright' : 'lamp_dim', 18, false);
    }
  }
}
