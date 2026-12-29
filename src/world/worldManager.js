/**
 * Regional World Manager supporting clean live map switching, disposal,
 * and on-demand dynamic code-splitting across Orelia's 5 sequential regions
 * (strictly enforcing 100% previous-map completion + Seal unlocks).
 */
const MAP_LOADERS = {
  map_01_briarhaven: () => import('./maps/briarhavenMap.js').then((m) => m.BriarhavenMap),
  map_02_ironpeak: () => import('./maps/ironpeakMap.js').then((m) => m.IronpeakMap),
  map_03_solis_cay: () => import('./maps/solisCayMap.js').then((m) => m.SolisCayMap),
  map_04_abyssal_shelf: () => import('./maps/abyssalShelfMap.js').then((m) => m.AbyssalShelfMap),
  map_05_convergent_reach: () => import('./maps/convergentReachMap.js').then((m) => m.ConvergentReachMap),
};

export class WorldManager {
  constructor(gameScene, state, questEngine, hooks = {}) {
    this.gameScene = gameScene;
    this.state = state;
    this.quests = questEngine;
    this.hooks = hooks;

    this.currentMapId = null;
    this.currentWorld = null;
    this._loading = false;
  }

  isMapBuilt(mapId) {
    return Boolean(MAP_LOADERS[mapId]);
  }

  async loadMap(mapId, { player, graphics, ambience } = {}) {
    if (this._loading) return this.currentWorld;
    if (!this.state.isMapUnlocked(mapId)) {
      this.state.showToast('This region is still sealed by Drift Mist! Complete 100% of the previous map first.');
      return this.currentWorld;
    }

    if (!this.isMapBuilt(mapId)) {
      const def = this.state.getMap(mapId);
      this.state.showToast(`${def?.name || mapId} is unlocked and ready for the next build phase!`);
      return this.currentWorld;
    }

    if (this.currentMapId === mapId && this.currentWorld) {
      return this.currentWorld;
    }

    this._loading = true;
    try {
      if (this.currentWorld?.dispose) {
        this.currentWorld.dispose();
      }

      const mapDef = this.state.getMap(mapId);
      const loader = MAP_LOADERS[mapId] || MAP_LOADERS.map_01_briarhaven;
      const MapClass = await loader();
      const world = new MapClass(this.gameScene, this.state, this.quests, this.hooks);

      await world.populate();
      this.currentWorld = world;
      this.currentMapId = mapId;

      this.gameScene.applyBiomeEnvironment(mapDef);
      if (graphics) {
        world.applyQuality(graphics.preset);
      }
      if (ambience) {
        ambience.setBiome(mapId, 1.0);
        ambience.setSpatialEmitters(world.getSpatialAudioEmitters());
      }
      if (player) {
        player.setWorld(world);
      }

      const av = this.state.getAvatar();
      this.state.runtime.warmth = 100;
      this.state.runtime.oxygen = av?.baseStats?.maxOxygenSeconds || 45;
      this.state.runtime.maxOxygen = this.state.runtime.oxygen;
      this.state.runtime.isSailing = false;
      this.state.runtime.isUnderwater = Boolean(world.isUnderwaterMap);
      return world;
    } finally {
      this._loading = false;
    }
  }
}
