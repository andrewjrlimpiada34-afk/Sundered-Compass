import './ui/styles.css';
import { GameLoop } from './core/loop.js';
import { gameState, detectIsMobileDevice } from './core/state.js';
import { rustEngine } from './core/rustEngine.js';
import { InputManager } from './core/input.js';
import { SoundManager } from './audio/sound.js';
import { AmbienceManager } from './audio/ambience.js';
import { SfxManager } from './audio/sfx.js';
import { VoiceManager } from './audio/voices.js';
import { GameScene } from './rendering/scene.js';
import { ThirdPersonCamera } from './rendering/camera.js';
import { GraphicsQualityManager } from './rendering/graphics.js';
import { AtmosphereSystem } from './rendering/atmosphere.js';
import { QuestEngine } from './simulation/questEngine.js';
import { WorldManager } from './world/worldManager.js';
import { PlayerController } from './world/player.js';
import { CombatSystem } from './world/combatSystem.js';
import { AbilitySystem } from './world/abilitySystem.js';
import { RustUIBridge } from './ui/rustUiBridge.js';
import { IntroCinematic } from './ui/introCinematic.js';
import { ClocktowerChimePuzzle } from './ui/chimePuzzle.js';
import { MirrorSunPuzzle } from './ui/mirrorPuzzle.js';
import { SundialShadowPuzzle } from './ui/sundialPuzzle.js';
import { AstrolabePuzzle } from './ui/astrolabePuzzle.js';
import { PlatformBridge } from './platform/platform.js';

async function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const uiRoot = document.getElementById('ui-root');

  // Initialize compiled Rust/WASM Core & Cinematic UI Engine FIRST!
  await rustEngine.init(detectIsMobileDevice(), gameState.data);

  const loop = new GameLoop();
  const input = new InputManager(canvas, gameState);
  const sound = new SoundManager(gameState);
  const platform = new PlatformBridge(gameState, input, sound);
  const ambience = new AmbienceManager(sound);
  const sfx = new SfxManager(sound);
  const voices = new VoiceManager(sound);
  const quests = new QuestEngine(gameState);
  const gameScene = new GameScene(canvas);
  const cameraController = new ThirdPersonCamera(window.innerWidth / Math.max(window.innerHeight, 1));
  const graphics = new GraphicsQualityManager(gameScene, cameraController.camera);
  const atmosphere = new AtmosphereSystem(gameScene, gameState, ambience);
  const combat = new CombatSystem(gameScene.scene, gameState, { sfx });
  const abilities = new AbilitySystem(gameScene.scene, gameState, { combat, sfx, voices });

  let ui = null;
  let intro = null;
  let chimePuzzle = null;
  let mirrorPuzzle = null;
  let sundialPuzzle = null;
  let astrolabePuzzle = null;

  const worldManager = new WorldManager(gameScene, gameState, quests, {
    sfx,
    ambience,
    onOpenChimePuzzle: (onSolved) => chimePuzzle?.open(onSolved),
    onOpenMirrorPuzzle: (onSolved) => mirrorPuzzle?.open(onSolved),
    onOpenSundialPuzzle: (onSolved) => sundialPuzzle?.open(onSolved),
    onOpenAstrolabePuzzle: (onSolved) => astrolabePuzzle?.open(onSolved),
    onSealCeremony: (info) => ui?.showSealCeremony(info),
    onOpenWaystones: (list) => ui?.showWaystoneModal(list),
    onShowFinaleCredits: (summary) => ui?.showFinaleCredits(summary),
  });

  const player = new PlayerController(gameScene.scene, gameState, null, sfx);

  const getActiveWorld = () => worldManager.currentWorld;
  const anyPuzzleOpen = () =>
    Boolean(chimePuzzle?.isOpen || mirrorPuzzle?.isOpen || sundialPuzzle?.isOpen || astrolabePuzzle?.isOpen);

  let activeDialogueNpcPos = null;
  const handleInteract = () => {
    if (gameState.runtime.screen !== 'playing' || anyPuzzleOpen()) return;
    if (gameState.runtime.dialogue) {
      activeDialogueNpcPos = null;
      gameState.setDialogue(null);
      return;
    }
    const prompt = gameState.runtime.interactionPrompt;
    if (prompt?.target) {
      activeDialogueNpcPos = prompt.target.position || null;
      player.triggerInteractAnim();
      prompt.target.onInteract?.();
    } else {
      sfx.playCompassPulse(player.position);
      getActiveWorld()?.spawnPulseRing(player.position, '#FFD15C');
    }
  };

  const handleAttack = () => {
    if (gameState.runtime.screen !== 'playing' || anyPuzzleOpen() || gameState.runtime.dialogue || gameState.runtime.questLogOpen) return;
    abilities.triggerBasicAttack(player, cameraController, getActiveWorld());
  };

  const handleAbility = () => {
    if (gameState.runtime.screen !== 'playing' || anyPuzzleOpen() || gameState.runtime.dialogue || gameState.runtime.questLogOpen) return;
    abilities.triggerSignatureAbility(player, cameraController, getActiveWorld());
  };

  const loadRegionWithEncounters = async (mapId) => {
    await worldManager.loadMap(mapId, { player, graphics, ambience });
    atmosphere.onBiomeChanged();
    abilities.clearTransient();
    await combat.loadForMap(mapId, worldManager.currentWorld);
  };

  ui = new RustUIBridge(uiRoot, gameState, input, {
    sfx,
    platform,
    onEmbark: () => {
      sound.unlock();
      player.applyAppearance();
    },
    onSelectMap: async (mapDef) => {
      await loadRegionWithEncounters(mapDef.id);
    },
    onInteractClick: handleInteract,
    onAttackClick: handleAttack,
    onAbilityClick: handleAbility,
    onCompassPulse: () => {
      if (gameState.runtime.screen === 'playing') {
        sfx.playCompassPulse(player.position);
        getActiveWorld()?.spawnPulseRing(player.position, '#FFD15C');
        gameState.showToast('Compass Pulse: Follow the golden diamond on your compass ribbon.');
      }
    },
    onPreviewVoice: (avatarId) => {
      sound.unlock();
      voices.playAbilityCallout(avatarId);
    },
    onSelectHeroVoice: (avatarId) => {
      sound.unlock();
      voices.playHeroGreeting(avatarId);
    },
    onReplayIntro: () => {
      sound.unlock();
      gameState.setScreen('title');
      intro?.play();
    },
    onOpenWaystones: () => {
      const world = getActiveWorld();
      if (typeof world?.getWaystoneTravelList === 'function') {
        ui?.showWaystoneModal(world.getWaystoneTravelList());
      }
    },
    onTravelWaystone: (waystoneId) => {
      const world = getActiveWorld();
      const dest = world?.travelToWaystone?.(waystoneId);
      if (dest) player.teleportTo(dest);
    },
    onReplayFinale: () => {
      const world = getActiveWorld();
      if (world?.mapId === 'map_05_convergent_reach' && typeof world._triggerGrandCompassFinale === 'function') {
        world._triggerGrandCompassFinale();
      }
    },
  });
  chimePuzzle = new ClocktowerChimePuzzle(uiRoot, gameState, sound);
  mirrorPuzzle = new MirrorSunPuzzle(uiRoot, gameState, sfx);
  sundialPuzzle = new SundialShadowPuzzle(uiRoot, gameState, sfx);
  astrolabePuzzle = new AstrolabePuzzle(uiRoot, gameState, sfx);
  intro = new IntroCinematic(uiRoot, {
    sound,
    sfx,
    voices,
    onComplete: () => {
      gameState.setScreen('title');
    },
  });

  // Wire GraphicsQualityManager & milestone audio hooks
  graphics.onQualityChange((cfg) => {
    getActiveWorld()?.applyQuality(cfg);
    atmosphere.applyQuality(cfg);
  });
  gameState.on('graphics', (presetId) => {
    graphics.applyPreset(presetId);
  });
  gameState.on('avatar', () => {
    abilities.abilityCooldown = 0;
    abilities.abilityMaxCooldown = gameState.getAvatar()?.ability?.cooldownSec || 7.0;
    gameState.updateHud({ abilityCooldown: 0, abilityMaxCooldown: abilities.abilityMaxCooldown });
    player.applyAppearance();
  });
  gameState.on('cosmetics', () => player.applyAppearance());
  gameState.on('map', async (mapDef) => {
    await loadRegionWithEncounters(mapDef.id);
  });
  gameState.on('questComplete', () => {
    sfx.playQuestComplete();
    platform.hapticImpact('LIGHT');
  });
  gameState.on('sealUnlocked', () => {
    sfx.playWaygateSealUnlock();
    platform.hapticImpact('HEAVY');
  });

  // Wire global keyboard / touch impulse actions
  input.onAction('pause', () => {
    const s = gameState.runtime.screen;
    if (ui?.touchEditor?.isOpen) {
      ui.touchEditor.close(false);
      return;
    }
    const confirmQuit = uiRoot.querySelector('#modal-quit-confirm');
    if (confirmQuit && !confirmQuit.classList.contains('hidden')) {
      confirmQuit.classList.add('hidden');
      return;
    }
    if (chimePuzzle?.isOpen) {
      chimePuzzle.close();
      return;
    }
    if (mirrorPuzzle?.isOpen) {
      mirrorPuzzle.close();
      return;
    }
    if (sundialPuzzle?.isOpen) {
      sundialPuzzle.close();
      return;
    }
    if (astrolabePuzzle?.isOpen) {
      astrolabePuzzle.close();
      return;
    }
    const waystoneModal = uiRoot.querySelector('#modal-waystones');
    if (waystoneModal && !waystoneModal.classList.contains('hidden')) {
      waystoneModal.classList.add('hidden');
      ui?._syncTouchControlsVisibility();
      return;
    }
    const finaleModal = uiRoot.querySelector('#modal-finale-credits');
    if (finaleModal && !finaleModal.classList.contains('hidden')) {
      finaleModal.classList.add('hidden');
      ui?._syncTouchControlsVisibility();
      return;
    }
    if (s === 'playing') {
      if (gameState.runtime.dialogue) {
        activeDialogueNpcPos = null;
        gameState.setDialogue(null);
      } else if (gameState.runtime.questLogOpen) {
        gameState.toggleQuestLog(false);
      } else {
        ui?.openSettingsFrom('playing');
      }
    } else if (s === 'paused') {
      gameState.setScreen(ui?._returnScreenAfterPause || 'playing');
    } else if (s === 'avatar' || s === 'worldmap') {
      gameState.setScreen('title');
    }
  });

  input.onAction('questLog', () => {
    if (gameState.runtime.screen === 'playing') {
      gameState.toggleQuestLog();
    }
  });

  input.onAction('worldmap', () => {
    if (gameState.runtime.screen === 'playing') {
      gameState.setScreen('worldmap');
    }
  });

  input.onAction('interact', handleInteract);
  input.onAction('attack', handleAttack);
  input.onAction('ability', handleAbility);

  input.onAction('headlamp', () => {
    if (gameState.runtime.screen === 'playing' && getActiveWorld()?.isUnderwaterMap) {
      player.toggleHeadlamp();
    }
  });

  input.onAction('waystones', () => {
    const world = getActiveWorld();
    if (gameState.runtime.screen === 'playing' && typeof world?.getWaystoneTravelList === 'function') {
      ui?.showWaystoneModal(world.getWaystoneTravelList());
    }
  });

  input.onAction('pulse', () => {
    if (gameState.runtime.screen === 'playing') {
      sfx.playCompassPulse(player.position);
      getActiveWorld()?.spawnPulseRing(player.position, '#FFD15C');
      gameState.showToast('Compass Pulse: Follow the golden objective arrow on your compass.');
    }
  });

  // Load clouds, player rig, and active unlocked map cleanly
  const initialMapId = worldManager.isMapBuilt(gameState.data.activeMapId) && gameState.isMapUnlocked(gameState.data.activeMapId)
    ? gameState.data.activeMapId
    : 'map_01_briarhaven';
  gameState.data.activeMapId = initialMapId;

  await Promise.all([gameScene.populateClouds(), player.init()]);
  await loadRegionWithEncounters(initialMapId);
  graphics.applyPreset(gameState.data.settings.graphicsQuality);
  await platform.init();

  // Handle window / orientation resize cleanly
  const handleResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    cameraController.setAspect(w, h);
    graphics.resize(w, h);
  };
  window.addEventListener('resize', handleResize);
  handleResize();

  // FPS telemetry callback (read cleanly inside Rust dirty-checked update_hud_frame!)
  loop.onFpsUpdate = (fps, ms) => {
    gameState.runtime.fps = fps;
    gameState.runtime.frameTimeMs = ms;
  };

  // Main fixed/clamped update & render tick (skips 3D render while full-screen modal pauses play to save mobile battery/heat!)
  let wasFrozenModal = false;
  loop.subscribe((dt, elapsed) => {
    const screen = gameState.runtime.screen;
    const isPlaying = screen === 'playing';
    const isPaused = screen === 'paused';
    const isModalFreeze =
      isPaused ||
      screen === 'avatar' ||
      screen === 'worldmap' ||
      Boolean(ui?.touchEditor?.isOpen);

    input.update();

    const world = getActiveWorld();
    if (!isModalFreeze && world) {
      wasFrozenModal = false;
      player.update(dt, {
        input,
        cameraController,
        canControl:
          isPlaying &&
          !gameState.runtime.dialogue &&
          !gameState.runtime.questLogOpen &&
          !anyPuzzleOpen() &&
          !world.finale?.active,
        elapsed,
      });
      world.update(dt, elapsed, player.position, {
        isCrouching: player.isCrouching,
        headlampBright: player.headlampBright,
        onFrostRespawn: (safePos) => player.teleportTo(safePos),
        onEagleSpotted: (coverPos) => player.teleportTo(coverPos),
        onOxygenRespawn: (safePos) => player.teleportTo(safePos),
        onAnglerSpotted: (safePos) => player.teleportTo(safePos),
        onTeleportPlayer: (destPos) => player.teleportTo(destPos),
      });
      // Dynamic Day/Night astronomical cycle, Rain/Snow & Lightning/Thunder physics!
      const activeMap = gameState.getMap();
      const isSubmerged = Boolean(world.isUnderwaterMap || activeMap?.environment?.underwaterMode);
      if (isPlaying) {
        abilities.update(dt, elapsed, { player, world, isUnderwater: isSubmerged });
        combat.update(dt, elapsed, { player, world, abilitySystem: abilities, isUnderwater: isSubmerged });
      }
      atmosphere.update(dt, elapsed, {
        world,
        playerPos: player.position,
        mapId: activeMap?.id,
        isUnderwater: isSubmerged,
      });
      gameScene.update(dt, elapsed, player.position);
      const dlgActive = Boolean(isPlaying && gameState.runtime.dialogue);
      cameraController.update(dt, {
        mode: isPlaying ? 'playing' : 'title',
        targetPos: player.position,
        isSprinting: player.isSprinting,
        input,
        getGroundHeight: (x, z) => world.getWalkableHeight(x, z),
        isUnderwater: Boolean(world.isUnderwaterMap),
        cinematicOverride: world.finale?.active ? world.finale : null,
        dialogueFocus: dlgActive ? { active: true, npcPos: activeDialogueNpcPos } : null,
      });

      // Subtle camera micro-shake during Ironpeak Rockfall Tremors
      if (world.tremorShake > 0.01) {
        const s = world.tremorShake * 0.14;
        cameraController.camera.position.x += (Math.random() - 0.5) * s;
        cameraController.camera.position.y += (Math.random() - 0.5) * s;
      }

      // Feed live state directly into Rust Cinematic HUD (Picture-2 Compass Ribbon + Gauges + Prompts!)
      const objPos = world.getTrackedObjectivePosition();
      const camDeg = cameraController.getCompassHeadingDeg();
      gameState.runtime.atmosphereHud = atmosphere.getHudTelemetry(isSubmerged);
      if (isPlaying) {
        ui.updateHudFrame({
          headingDeg: camDeg,
          playerPos: player.position,
          objectiveTarget: objPos,
          isUnderwater: isSubmerged,
          isAlpine: activeMap?.id === 'map_02_ironpeak' || player.position.y >= 14.5,
        });
      }

      // Spatial 3D audio listener sync, crossfading biome ambience & gentle acoustic cues
      sound.updateListener(cameraController.camera);
      ambience.update(dt, elapsed, {
        playerPos: player.position,
        waterLevel: world.waterLevel,
        isUnderwaterMap: isSubmerged,
      });
      sfx.updateMusic(dt, activeMap.id);
      graphics.render();
    } else if (!wasFrozenModal) {
      // Render 1 final clean frame behind paused modal, then idle GPU until resumed!
      wasFrozenModal = true;
      graphics.render();
    }
  });

  loop.start();

  // Play the animated Grand Compass logo & skippable 4-scene Story Clip before Title Page!
  intro.play();

  // Expose lightweight runtime handle for verification & debugging
  window.__sunderedCompass = {
    rust: rustEngine,
    intro,
    state: gameState,
    atmosphere,
    combat,
    abilities,
    voices,
    quests,
    graphics,
    player,
    worldManager,
    get world() {
      return worldManager.currentWorld;
    },
    camera: cameraController,
    chimePuzzle,
    mirrorPuzzle,
    loop,
    audio: { sound, ambience, sfx },
  };
}

bootstrap().catch((err) => {
  console.error('Failed to bootstrap The Sundered Compass:', err);
});
