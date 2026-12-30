import avatarsData from '../data/avatars.json' with { type: 'json' };
import mapsData from '../data/maps.json' with { type: 'json' };
import questsData from '../data/quests.json' with { type: 'json' };

const SAVE_KEY = 'sundered_compass_save_v1';

export const DEFAULT_TOUCH_LAYOUT = {
  opacity: 0.92,
  controls: {
    stick: { xPct: 11.5, yPct: 81, scale: 1.02 },
    attack: { xPct: 91, yPct: 83, scale: 1.14 },
    ability: { xPct: 87.5, yPct: 62, scale: 1.02 },
    interact: { xPct: 95, yPct: 63, scale: 0.96 },
    sprint: { xPct: 81.5, yPct: 75, scale: 0.88 },
    jump: { xPct: 82, yPct: 89, scale: 0.9 },
    quest: { xPct: 72.5, yPct: 89, scale: 0.84 },
    dive: { xPct: 72, yPct: 75, scale: 0.86 },
    lamp: { xPct: 78.5, yPct: 60, scale: 0.86 },
  },
};

export const TOUCH_LAYOUT_PRESETS = {
  default: DEFAULT_TOUCH_LAYOUT,
  compact: {
    opacity: 0.9,
    controls: {
      stick: { xPct: 11, yPct: 80, scale: 0.92 },
      attack: { xPct: 90, yPct: 83, scale: 1.06 },
      ability: { xPct: 86, yPct: 63, scale: 0.96 },
      interact: { xPct: 94, yPct: 64, scale: 0.94 },
      sprint: { xPct: 79, yPct: 75, scale: 0.86 },
      jump: { xPct: 80, yPct: 89, scale: 0.88 },
      quest: { xPct: 70, yPct: 89, scale: 0.82 },
      dive: { xPct: 69, yPct: 75, scale: 0.84 },
      lamp: { xPct: 76, yPct: 60, scale: 0.84 },
    },
  },
  claw: {
    opacity: 0.9,
    controls: {
      stick: { xPct: 13, yPct: 79, scale: 1.02 },
      attack: { xPct: 90, yPct: 81, scale: 1.14 },
      ability: { xPct: 87, yPct: 58, scale: 1.04 },
      interact: { xPct: 77, yPct: 72, scale: 0.98 },
      jump: { xPct: 88, yPct: 30, scale: 1.0 },
      sprint: { xPct: 12, yPct: 30, scale: 0.96 },
      quest: { xPct: 77, yPct: 88, scale: 0.88 },
      dive: { xPct: 78, yPct: 30, scale: 0.92 },
      lamp: { xPct: 68, yPct: 72, scale: 0.9 },
    },
  },
};

export function cloneTouchLayout(src = DEFAULT_TOUCH_LAYOUT) {
  const base = DEFAULT_TOUCH_LAYOUT;
  const incoming = src && typeof src === 'object' ? src : base;
  const controls = {};
  for (const key of Object.keys(base.controls)) {
    const c = incoming.controls?.[key] || base.controls[key];
    controls[key] = {
      xPct: Math.min(95, Math.max(5, Number(c.xPct ?? base.controls[key].xPct))),
      yPct: Math.min(93, Math.max(12, Number(c.yPct ?? base.controls[key].yPct))),
      scale: Math.min(1.45, Math.max(0.75, Number(c.scale ?? base.controls[key].scale))),
    };
  }
  const opacity = Math.min(1.0, Math.max(0.35, Number(incoming.opacity ?? base.opacity)));
  return { opacity, controls };
}

/**
 * Detect whether the current runtime is a touch/mobile device (Android/iOS/tablet)
 * so we default graphics quality to 'mid' on mobile and 'high' on desktop GPUs.
 */
export function detectIsMobileDevice() {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const smallViewport = Math.min(window.innerWidth, window.innerHeight) <= 520;
  return mobileUA || (coarsePointer && smallViewport);
}

export function detectHasTouchSupport() {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches)
  );
}

function createDefaultSave() {
  const isMobile = detectIsMobileDevice();
  const defaultAvatar = avatarsData.avatars[0];
  const firstMap = mapsData.maps[0];
  const firstQuest = questsData.quests.find((q) => q.mapId === firstMap.id && q.order === 1);

  return {
    saveVersion: 1,
    avatarId: defaultAvatar.id,
    cosmetics: { ...defaultAvatar.defaultCosmetics },
    activeMapId: firstMap.id,
    unlockedMapIds: [firstMap.id],
    unlockedSealIds: [],
    completedQuestIds: [],
    activeQuestId: firstQuest ? firstQuest.id : null,
    activeQuestProgress: {},
    activatedWaystones: ['ws_outpost'],
    discoveredLoreIds: [],
    epilogueUnlocked: false,
    inventory: {
      compassShards: 0,
      items: {},
    },
    settings: {
      graphicsQuality: isMobile ? 'mid' : 'high',
      masterVolume: 0.85,
      ambienceVolume: 0.75,
      sfxVolume: 0.85,
      musicVolume: 0.65,
      touchControlsMode: 'auto', // 'auto' | 'on' | 'off'
      touchLayout: cloneTouchLayout(DEFAULT_TOUCH_LAYOUT),
      atmosphereMode: 'auto', // 'auto' | 'day' | 'dusk' | 'night' | 'storm'
      showFps: false,
      cameraSensitivity: 1.0,
      invertY: false,
    },
  };
}

class GameStateStore {
  constructor() {
    this.avatarsData = avatarsData;
    this.mapsData = mapsData;
    this.questsData = questsData;

    this._listeners = new Map();
    this.hasExistingSave = false;

    const loaded = this._loadFromStorage();
    this.data = loaded;

    // Runtime transient UI & gameplay HUD state (not persisted)
    this.runtime = {
      screen: 'title', // 'title' | 'avatar' | 'worldmap' | 'playing' | 'paused'
      questLogOpen: false,
      settingsOpen: false,
      dialogue: null, // { speaker, role, text, questHint? }
      toast: null,
      hp: 100,
      maxHp: 100,
      waterShieldActive: false,
      abilityCooldown: 0,
      abilityMaxCooldown: 7.0,
      basicAttackCooldown: 0,
      calloutBanner: null,
      stamina: 100,
      maxStamina: 100,
      warmth: 100,
      oxygen: 45,
      maxOxygen: 45,
      compassHeadingDeg: 0,
      atmosphereHud: { icon: 'weather_day', label: 'DAY', timeLabel: '10:00' },
      interactionPrompt: null, // { label, sublabel }
      fps: 60,
      frameTimeMs: 16.6,
    };
  }

  _loadFromStorage() {
    const fallback = createDefaultSave();
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;
      this.hasExistingSave = true;

      const quality =
        parsed.settings?.graphicsQuality === 'mid' || parsed.settings?.graphicsQuality === 'high'
          ? parsed.settings.graphicsQuality
          : fallback.settings.graphicsQuality;

      return {
        ...fallback,
        ...parsed,
        activatedWaystones: Array.isArray(parsed.activatedWaystones)
          ? Array.from(new Set(['ws_outpost', ...parsed.activatedWaystones]))
          : ['ws_outpost'],
        discoveredLoreIds: Array.isArray(parsed.discoveredLoreIds) ? parsed.discoveredLoreIds : [],
        epilogueUnlocked: Boolean(parsed.epilogueUnlocked),
        cosmetics: { ...fallback.cosmetics, ...(parsed.cosmetics || {}) },
        inventory: {
          compassShards: parsed.inventory?.compassShards ?? 0,
          items: { ...(parsed.inventory?.items || {}) },
        },
        settings: {
          ...fallback.settings,
          ...(parsed.settings || {}),
          graphicsQuality: quality,
          touchLayout: cloneTouchLayout(parsed.settings?.touchLayout),
        },
      };
    } catch {
      return fallback;
    }
  }

  save() {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
      this.hasExistingSave = true;
      this.emit('save', this.data);
      return true;
    } catch {
      return false;
    }
  }

  resetSave() {
    try {
      window.localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore storage failure
    }
    const prevQuality = this.data.settings.graphicsQuality;
    const prevTouch = this.data.settings.touchControlsMode;
    const prevLayout = cloneTouchLayout(this.data.settings.touchLayout);
    const prevFps = this.data.settings.showFps;
    this.data = createDefaultSave();
    this.data.settings.graphicsQuality = prevQuality;
    this.data.settings.touchControlsMode = prevTouch;
    this.data.settings.touchLayout = prevLayout;
    this.data.settings.showFps = prevFps;
    this.hasExistingSave = false;
    this.save();
    this.emit('reset', this.data);
    this.emit('avatar', this.getAvatar());
    this.emit('cosmetics', this.data.cosmetics);
    this.emit('quests', this.data);
  }

  on(event, fn) {
    if (!this._listeners.has(event)) this._listeners.set(event, new Set());
    this._listeners.get(event).add(fn);
    return () => this._listeners.get(event)?.delete(fn);
  }

  emit(event, payload) {
    const set = this._listeners.get(event);
    if (!set) return;
    for (const fn of set) fn(payload);
  }

  // --- Selectors ---

  getAvatar(avatarId = this.data.avatarId) {
    return (
      this.avatarsData.avatars.find((a) => a.id === avatarId) || this.avatarsData.avatars[0]
    );
  }

  getMap(mapId = this.data.activeMapId) {
    return this.mapsData.maps.find((m) => m.id === mapId) || this.mapsData.maps[0];
  }

  getQuestsForMap(mapId = this.data.activeMapId) {
    return this.questsData.quests.filter((q) => q.mapId === mapId);
  }

  getActiveQuest() {
    const q = this.questsData.quests.find((item) => item.id === this.data.activeQuestId);
    if (q && q.mapId === this.data.activeMapId) return q;
    const mapQuests = this.getQuestsForMap(this.data.activeMapId);
    return (
      mapQuests.find((item) => !this.data.completedQuestIds.includes(item.id)) || mapQuests[0]
    );
  }

  getMapProgress(mapId) {
    const mapQuests = this.getQuestsForMap(mapId);
    const completed = mapQuests.filter((q) => this.data.completedQuestIds.includes(q.id)).length;
    const total = mapQuests.length;
    return {
      completed,
      total,
      percent: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  }

  /**
   * Strict sequential unlock check matching docs/game-specs.md:
   * Map N unlocks ONLY when Map N-1 has 100% quest completion AND its seal earned.
   */
  isMapUnlocked(mapId) {
    const map = this.getMap(mapId);
    if (!map) return false;
    if (map.unlockRule.unlockedByDefault) return true;
    const prevId = map.unlockRule.requiredMapId;
    const prevProgress = this.getMapProgress(prevId);
    const hasSeal = this.data.unlockedSealIds.includes(map.unlockRule.requiredSealId);
    return prevProgress.percent >= map.unlockRule.requiredCompletionPercent && hasSeal;
  }

  shouldShowTouchControls() {
    const mode = this.data.settings.touchControlsMode;
    if (mode === 'on') return true;
    if (mode === 'off') return false;
    // 'auto': show on Android/touch screens OR narrow mobile viewports (e.g. 390x844 & 844x390)
    const mobileViewport = Math.min(window.innerWidth, window.innerHeight) <= 460;
    return detectHasTouchSupport() || detectIsMobileDevice() || mobileViewport;
  }

  // --- Mutators ---

  setScreen(screen) {
    if (this.runtime.screen === screen) return;
    this.runtime.screen = screen;
    if (screen !== 'playing') {
      this.runtime.dialogue = null;
    }
    this.emit('screen', screen);
  }

  setAvatar(avatarId, applyDefaults = true) {
    const avatar = this.getAvatar(avatarId);
    if (!avatar) return;
    this.data.avatarId = avatar.id;
    if (applyDefaults) {
      this.data.cosmetics = { ...avatar.defaultCosmetics };
      this.emit('cosmetics', this.data.cosmetics);
    }
    this.runtime.maxStamina = avatar.baseStats.maxStamina;
    this.runtime.stamina = avatar.baseStats.maxStamina;
    this.runtime.maxOxygen = avatar.baseStats.maxOxygenSeconds;
    this.runtime.oxygen = avatar.baseStats.maxOxygenSeconds;
    this.save();
    this.emit('avatar', avatar);
  }

  setCosmetic(slot, id) {
    if (!['tintId', 'hatId', 'backpackId'].includes(slot)) return false;
    if (!this.isCosmeticUnlocked(slot, id)) {
      const hint = this.getCosmeticUnlockRequirement(slot, id);
      this.showToast(`Locked cosmetic — ${hint}`);
      return false;
    }
    this.data.cosmetics[slot] = id;
    this.save();
    this.emit('cosmetics', this.data.cosmetics);
    return true;
  }

  _getCosmeticItem(slot, id) {
    const key = slot === 'tintId' ? 'tints' : slot === 'hatId' ? 'hats' : 'backpacks';
    return (this.avatarsData.cosmetics[key] || []).find((item) => item.id === id) || null;
  }

  /**
   * Enforces quest & Waygate Seal unlock progression from avatars.json.
   * All cosmetics unlock automatically once Free-Roam Epilogue is achieved.
   */
  isCosmeticUnlocked(slot, id) {
    const item = this._getCosmeticItem(slot, id);
    if (!item) return false;
    if (item.unlockedByDefault || this.data.epilogueUnlocked) return true;
    const src = item.unlockSource;
    if (!src) return true;
    if (src.startsWith('seal_')) {
      return this.data.unlockedSealIds.includes(src);
    }
    return this.data.completedQuestIds.includes(src);
  }

  getCosmeticUnlockRequirement(slot, id) {
    const item = this._getCosmeticItem(slot, id);
    if (!item || !item.unlockSource) return 'Unlocked';
    const src = item.unlockSource;
    if (src.startsWith('seal_')) {
      const map = this.mapsData.maps.find((m) => m.rewardSeal?.id === src);
      return map ? `Claim ${map.rewardSeal.name} (${map.name})` : `Claim Seal ${src}`;
    }
    const q = this.questsData.quests.find((x) => x.id === src);
    if (q) {
      const map = this.getMap(q.mapId);
      return `Complete "${q.title}" (${map?.name || q.mapId})`;
    }
    return `Unlock via ${src}`;
  }

  exportSaveJson() {
    return JSON.stringify(
      {
        app: 'The Sundered Compass',
        saveVersion: this.data.saveVersion || 1,
        exportedAt: new Date().toISOString(),
        data: this.data,
      },
      null,
      2
    );
  }

  importSaveJson(rawText) {
    try {
      const parsed = JSON.parse(rawText);
      const incoming = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;
      if (!incoming || typeof incoming !== 'object' || !Array.isArray(incoming.completedQuestIds)) {
        return { ok: false, error: 'Invalid Sundered Compass save file format.' };
      }
      const fallback = createDefaultSave();
      const quality =
        incoming.settings?.graphicsQuality === 'mid' || incoming.settings?.graphicsQuality === 'high'
          ? incoming.settings.graphicsQuality
          : this.data.settings.graphicsQuality;

      this.data = {
        ...fallback,
        ...incoming,
        activatedWaystones: Array.isArray(incoming.activatedWaystones)
          ? Array.from(new Set(['ws_outpost', ...incoming.activatedWaystones]))
          : ['ws_outpost'],
        discoveredLoreIds: Array.isArray(incoming.discoveredLoreIds) ? incoming.discoveredLoreIds : [],
        epilogueUnlocked: Boolean(incoming.epilogueUnlocked),
        cosmetics: { ...fallback.cosmetics, ...(incoming.cosmetics || {}) },
        inventory: {
          compassShards: Number(incoming.inventory?.compassShards) || 0,
          items: { ...(incoming.inventory?.items || {}) },
        },
        settings: {
          ...fallback.settings,
          ...(incoming.settings || {}),
          graphicsQuality: quality,
          touchLayout: cloneTouchLayout(incoming.settings?.touchLayout || this.data.settings.touchLayout),
        },
      };

      // Validate equipped cosmetics against imported unlock state
      for (const slot of ['tintId', 'hatId', 'backpackId']) {
        if (!this.isCosmeticUnlocked(slot, this.data.cosmetics[slot])) {
          this.data.cosmetics[slot] = this.getAvatar().defaultCosmetics[slot];
        }
      }

      this.save();
      this.emit('avatar', this.getAvatar());
      this.emit('cosmetics', this.data.cosmetics);
      this.emit('graphics', this.data.settings.graphicsQuality);
      this.emit('settings', this.data.settings);
      this.emit('quests', this.data);
      this.emit('map', this.getMap(this.data.activeMapId));
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not parse save JSON file.' };
    }
  }

  getTouchLayout() {
    return cloneTouchLayout(this.data.settings.touchLayout);
  }

  updateTouchLayout(layout) {
    this.data.settings.touchLayout = cloneTouchLayout(layout);
    this.save();
    this.emit('touchLayout', this.data.settings.touchLayout);
    this.emit('settings', this.data.settings);
  }

  resetTouchLayout(presetName = 'default') {
    const preset = TOUCH_LAYOUT_PRESETS[presetName] || DEFAULT_TOUCH_LAYOUT;
    this.updateTouchLayout(preset);
  }

  setGraphicsQuality(preset) {
    if (preset !== 'mid' && preset !== 'high') return;
    if (this.data.settings.graphicsQuality === preset) return;
    this.data.settings.graphicsQuality = preset;
    this.save();
    this.emit('graphics', preset);
    this.emit('settings', this.data.settings);
  }

  updateSettings(partial) {
    const prevQuality = this.data.settings.graphicsQuality;
    Object.assign(this.data.settings, partial);
    if (
      this.data.settings.graphicsQuality !== 'mid' &&
      this.data.settings.graphicsQuality !== 'high'
    ) {
      this.data.settings.graphicsQuality = prevQuality;
    }
    this.save();
    if (this.data.settings.graphicsQuality !== prevQuality) {
      this.emit('graphics', this.data.settings.graphicsQuality);
    }
    this.emit('settings', this.data.settings);
  }

  setActiveMap(mapId) {
    if (!this.isMapUnlocked(mapId)) return false;
    this.data.activeMapId = mapId;
    const firstPending = this.getQuestsForMap(mapId).find(
      (q) => !this.data.completedQuestIds.includes(q.id)
    );
    if (firstPending) {
      this.data.activeQuestId = firstPending.id;
    }
    this.save();
    this.emit('map', this.getMap(mapId));
    this.emit('quests', this.data);
    return true;
  }

  advanceQuestProgress(questId, delta = 1) {
    const quest = this.questsData.quests.find((q) => q.id === questId);
    if (!quest || this.data.completedQuestIds.includes(questId)) return false;

    const current = this.data.activeQuestProgress[questId] || 0;
    const next = Math.min(quest.targetCount, current + delta);
    this.data.activeQuestProgress[questId] = next;

    if (next >= quest.targetCount) {
      this.data.completedQuestIds.push(questId);
      this.data.inventory.compassShards += quest.reward?.compassShards || 0;
      let earnedSeal = false;
      if (quest.unlocksSeal && quest.sealId && !this.data.unlockedSealIds.includes(quest.sealId)) {
        this.data.unlockedSealIds.push(quest.sealId);
        earnedSeal = true;
        const map = this.getMap(quest.mapId);
        if (map?.rewardSeal?.unlocksMapId) {
          const nextMapId = map.rewardSeal.unlocksMapId;
          if (!this.data.unlockedMapIds.includes(nextMapId)) {
            this.data.unlockedMapIds.push(nextMapId);
          }
        }
      }
      // Track next incomplete quest in current map
      const nextQuest = this.getQuestsForMap(quest.mapId).find(
        (q) => !this.data.completedQuestIds.includes(q.id)
      );
      if (nextQuest) this.data.activeQuestId = nextQuest.id;
      this.showToast(`Quest Completed: ${quest.title} (+${quest.reward?.compassShards || 0} Shards)`);
      this.emit('questComplete', quest);
      if (earnedSeal) this.emit('sealUnlocked', quest.sealId);
    } else {
      this.showToast(`${quest.title}: ${next}/${quest.targetCount}`);
    }

    this.save();
    this.emit('quests', this.data);
    return true;
  }

  addInventoryItem(itemId, count = 1) {
    this.data.inventory.items[itemId] = (this.data.inventory.items[itemId] || 0) + count;
    this.save();
    this.emit('inventory', this.data.inventory);
  }

  activateWaystone(waystoneId) {
    if (!this.data.activatedWaystones.includes(waystoneId)) {
      this.data.activatedWaystones.push(waystoneId);
      this.save();
      this.emit('waystones', this.data.activatedWaystones);
      return true;
    }
    return false;
  }

  unlockLore(loreId) {
    if (!this.data.discoveredLoreIds.includes(loreId)) {
      this.data.discoveredLoreIds.push(loreId);
      this.save();
      this.emit('lore', this.data.discoveredLoreIds);
      return true;
    }
    return false;
  }

  unlockEpilogue() {
    this.data.epilogueUnlocked = true;
    if (!this.data.unlockedSealIds.includes('seal_05_true_north')) {
      this.data.unlockedSealIds.push('seal_05_true_north');
    }
    this.save();
    this.emit('epilogue', true);
    this.emit('quests', this.data);
  }

  /**
   * Free-Roam Epilogue helper: allows replaying any completed quest cleanly
   * while preserving all earned Waygate Seals, Cosmetics, and Epilogue unlock.
   */
  replayQuest(questId) {
    const q = this.questsData.quests.find((item) => item.id === questId);
    if (!q) return false;
    this.data.completedQuestIds = this.data.completedQuestIds.filter((id) => id !== questId);
    this.data.activeQuestProgress[questId] = 0;
    this.data.activeQuestId = questId;
    this.save();
    this.emit('questReplay', q);
    this.emit('quests', this.data);
    this.showToast(`Replaying Quest: ${q.title}`);
    return true;
  }

  setActiveQuest(questId) {
    this.data.activeQuestId = questId;
    this.save();
    this.emit('quests', this.data);
  }

  toggleQuestLog(force) {
    this.runtime.questLogOpen = typeof force === 'boolean' ? force : !this.runtime.questLogOpen;
    this.emit('questLog', this.runtime.questLogOpen);
  }

  setDialogue(dialogue) {
    this.runtime.dialogue = dialogue;
    this.emit('dialogue', dialogue);
  }

  showToast(message, durationMs = 2800) {
    this.runtime.toast = { message, id: Date.now() };
    this.emit('toast', this.runtime.toast);
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.runtime.toast = null;
      this.emit('toast', null);
    }, durationMs);
  }

  updateHud(partial) {
    Object.assign(this.runtime, partial);
    this.emit('hud', this.runtime);
  }
}

export const gameState = new GameStateStore();
