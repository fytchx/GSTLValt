import React from 'react';
import { DAILY_QUEST_GEMS, dailyQuestsFor, utcDayKey } from '../data/dailyQuests';
import type { SaveData } from '../engine/persistence';

interface Props {
  save: SaveData;
  onClaimDaily: (questId: string) => void;
}

/** Daily Quests popup split cleanly into its own dedicated menu window. */
export const QuestsModalBody: React.FC<Props> = ({ save, onClaimDaily }) => {
  const day = utcDayKey();
  const sameDay = save.daily.day === day;
  const quests = dailyQuestsFor(day);

  return (
    <div>
      <div className="mh-sec-lbl">Daily Quests</div>
      {quests.map((q) => {
        const prog = sameDay ? save.daily.progress[q.id] ?? 0 : 0;
        const pct = Math.min(1, prog / Math.max(1, q.target));
        const done = prog >= q.target;
        const claimed = sameDay && save.daily.claimed.includes(q.id);
        const shown =
          q.metric === 'survive'
            ? `${Math.floor(Math.min(prog, q.target) / 60)}:${String(Math.floor(Math.min(prog, q.target) % 60)).padStart(2, '0')}`
            : Math.min(prog, q.target).toLocaleString();
        const goal =
          q.metric === 'survive'
            ? `${Math.floor(q.target / 60)}:${String(q.target % 60).padStart(2, '0')}`
            : q.target.toLocaleString();

        return (
          <div key={q.id} className={`mh-mile-row${claimed ? ' done' : ''}`} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, color: '#f3ede2' }}>{q.text}</div>
                <div style={{ fontSize: 11, color: '#a8b4c8' }}>
                  {shown} / {goal} · Reward: {q.gold}g, {DAILY_QUEST_GEMS} Ley Gems
                </div>
              </div>
              <button
                type="button"
                className="mh-quest-btn"
                disabled={!done || claimed}
                onClick={() => onClaimDaily(q.id)}
              >
                {claimed ? 'Claimed' : done ? 'Claim' : 'In Progress'}
              </button>
            </div>
            <div className="mh-xp-bar" style={{ height: 6 }}>
              <i style={{ width: `${Math.round(pct * 100)}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};
