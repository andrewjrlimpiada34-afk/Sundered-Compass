use crate::data::{catalog, QuestDef};
use crate::state::{GameState, QuestAdvanceResult};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QuestSummaryView {
    pub id: String,
    pub map_id: String,
    pub order: u32,
    pub title: String,
    pub kind: String,
    pub description: String,
    pub hint: String,
    pub progress: u32,
    pub target_count: u32,
    pub completed: bool,
    pub is_active: bool,
    pub unlocks_seal: bool,
    pub reward_shards: u32,
}

pub struct QuestEngine;

impl QuestEngine {
    pub fn list_for_map(state: &GameState, map_id: &str) -> Vec<QuestSummaryView> {
        let active_id = state.active_quest().map(|q| q.id.as_str());
        catalog()
            .quests_for_map(map_id)
            .into_iter()
            .map(|q: &QuestDef| {
                let completed = state.data.completed_quest_ids.iter().any(|c| c == &q.id);
                let progress = if completed {
                    q.target_count
                } else {
                    *state.data.active_quest_progress.get(&q.id).unwrap_or(&0)
                };
                QuestSummaryView {
                    id: q.id.clone(),
                    map_id: q.map_id.clone(),
                    order: q.order,
                    title: q.title.clone(),
                    kind: q.kind.clone(),
                    description: q.description.clone(),
                    hint: q.hint.clone(),
                    progress,
                    target_count: q.target_count,
                    completed,
                    is_active: active_id == Some(q.id.as_str()),
                    unlocks_seal: q.unlocks_seal,
                    reward_shards: q.reward.compass_shards,
                }
            })
            .collect()
    }

    pub fn can_unlock_seal_quest(state: &GameState, map_id: &str) -> bool {
        let qs = catalog().quests_for_map(map_id);
        qs.iter()
            .filter(|q| !q.unlocks_seal)
            .all(|q| state.data.completed_quest_ids.iter().any(|c| c == &q.id))
    }

    pub fn advance(state: &mut GameState, quest_id: &str, delta: u32) -> QuestAdvanceResult {
        state.advance_quest_progress(quest_id, delta)
    }
}
