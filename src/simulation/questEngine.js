/**
 * Unified Modular Quest & Progression Engine (src/simulation/questEngine.js)
 * Shared across all 5 regions of Orelia (60 total quests).
 *
 * Enforces:
 *   - Strict 100% prior-quest completion before unlocking each map's Capstone Seal quest
 *   - Strict 100% previous-map completion + Seal award before unlocking the next region
 *   - Overhead '!' / '?' NPC quest marker resolution
 *   - Automatic Shard/Item/Cosmetic rewards & localStorage persistence
 */
export class QuestEngine {
  constructor(state) {
    this.state = state;
  }

  getQuest(questId) {
    return this.state.questsData.quests.find((q) => q.id === questId) || null;
  }

  isCompleted(questId) {
    return this.state.data.completedQuestIds.includes(questId);
  }

  getProgress(questId) {
    const q = this.getQuest(questId);
    if (!q) return 0;
    if (this.isCompleted(questId)) return q.targetCount;
    return this.state.data.activeQuestProgress[questId] || 0;
  }

  arePriorQuestsComplete(mapId = this.state.data.activeMapId) {
    const mapQuests = this.state.getQuestsForMap(mapId);
    return mapQuests
      .filter((q) => !q.requiresAllPriorInMap)
      .every((q) => this.isCompleted(q.id));
  }

  getPriorCompletedCount(mapId = this.state.data.activeMapId) {
    const mapQuests = this.state.getQuestsForMap(mapId).filter((q) => !q.requiresAllPriorInMap);
    const done = mapQuests.filter((q) => this.isCompleted(q.id)).length;
    return { done, total: mapQuests.length };
  }

  isQuestUnlocked(questId) {
    const q = this.getQuest(questId);
    if (!q) return false;
    if (!q.requiresAllPriorInMap) return true;
    return this.arePriorQuestsComplete(q.mapId);
  }

  getNpcMarker(npcId, mapId = this.state.data.activeMapId, extraReadyCheck = null) {
    const npcQuests = this.state.getQuestsForMap(mapId).filter((q) => q.npcId === npcId);
    let hasInProgress = false;
    let hasAvailable = false;

    for (const q of npcQuests) {
      if (this.isCompleted(q.id)) continue;
      if (!this.isQuestUnlocked(q.id)) continue;
      const prog = this.getProgress(q.id);
      if (extraReadyCheck && extraReadyCheck(q.id)) {
        return '?';
      }
      if (prog > 0) {
        hasInProgress = true;
      } else {
        hasAvailable = true;
      }
    }

    if (hasInProgress) return '?';
    if (hasAvailable) return '!';
    return null;
  }

  advance(questId, delta = 1) {
    const q = this.getQuest(questId);
    if (!q) return false;
    if (!this.isQuestUnlocked(questId)) {
      const prior = this.getPriorCompletedCount(q.mapId);
      const mapName = this.state.getMap(q.mapId)?.name || 'this region';
      this.state.showToast(
        `Complete all ${mapName} quests first (${prior.done}/${prior.total}) to awaken the Waygate Seal.`
      );
      return false;
    }

    const ok = this.state.advanceQuestProgress(questId, delta);
    if (ok && this.isCompleted(questId)) {
      if (q.reward?.item) {
        this.state.addInventoryItem(q.reward.item, 1);
      }
      // Auto-focus capstone Seal quest as soon as all prior regional quests finish
      if (!q.requiresAllPriorInMap && this.arePriorQuestsComplete(q.mapId)) {
        const capstone = this.state
          .getQuestsForMap(q.mapId)
          .find((item) => item.requiresAllPriorInMap);
        if (capstone && !this.isCompleted(capstone.id)) {
          this.state.setActiveQuest(capstone.id);
          this.state.showToast(`All regional quests complete! ${capstone.title} is now awakened.`);
        }
      }
    }
    return ok;
  }

  complete(questId) {
    const q = this.getQuest(questId);
    if (!q || this.isCompleted(questId)) return false;
    const remaining = Math.max(1, q.targetCount - this.getProgress(questId));
    return this.advance(questId, remaining);
  }
}

// Keep backward-compatible alias for any callers importing QuestManager
export { QuestEngine as QuestManager };
