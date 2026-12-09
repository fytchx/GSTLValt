// Daily Quests (Progression v3, section 8): 3 quests a day, picked from this
// pool by the UTC date, each paying Gold + Ley Gems. Progress is fed by
// engine/persistence.ts recordDailyProgress() after every run.

import { LEY_GEM_SOURCES } from './currencies';

export type QuestMetric = 'kills' | 'elites' | 'runs' | 'survive' | 'wins' | 'gold' | 'level';

export interface DailyQuestDef {
  id: string;
  text: string;
  metric: QuestMetric;
  /** Kills/elites/runs/wins/gold add up across runs; survive/level take the best single run. */
  target: number;
  gold: number;
}

export const DAILY_QUEST_POOL: DailyQuestDef[] = [
  { id: 'kills500', text: 'Slay 500 enemies', metric: 'kills', target: 500, gold: 120 },
  { id: 'kills1500', text: 'Slay 1,500 enemies', metric: 'kills', target: 1500, gold: 220 },
  { id: 'elites3', text: 'Defeat 3 elites', metric: 'elites', target: 3, gold: 160 },
  { id: 'runs3', text: 'Finish 3 descents', metric: 'runs', target: 3, gold: 120 },
  { id: 'survive5', text: 'Survive 5:00 in one run', metric: 'survive', target: 300, gold: 140 },
  { id: 'survive8', text: 'Survive 8:00 in one run', metric: 'survive', target: 480, gold: 200 },
  { id: 'win1', text: 'Slay the Warden', metric: 'wins', target: 1, gold: 260 },
  { id: 'gold300', text: 'Collect 300 Gold in runs', metric: 'gold', target: 300, gold: 100 },
  { id: 'level20', text: 'Reach level 20 in one run', metric: 'level', target: 20, gold: 150 },
];

export const DAILY_QUEST_COUNT = 3;
export const DAILY_QUEST_GEMS = LEY_GEM_SOURCES.dailyQuest;

/** UTC day key, e.g. "2026-12-10". */
export function utcDayKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** The 3 quests for a UTC day: same for everyone, stable all day. */
export function dailyQuestsFor(day: string): DailyQuestDef[] {
  let h = 2166136261;
  for (let i = 0; i < day.length; i++) h = Math.imul(h ^ day.charCodeAt(i), 16777619) >>> 0;
  const pool = [...DAILY_QUEST_POOL];
  const out: DailyQuestDef[] = [];
  while (out.length < DAILY_QUEST_COUNT && pool.length) {
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    const pick = pool.splice(h % pool.length, 1)[0];
    // never two quests on the same metric
    if (!out.some((q) => q.metric === pick.metric)) out.push(pick);
  }
  return out;
}
