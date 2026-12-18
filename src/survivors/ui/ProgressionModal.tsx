import React from 'react';
import { CLASS_UNLOCK_MILESTONES, CLASSES, type ClassId } from '../data/index';
import { classXpProgress } from '../data/altar';
import type { SaveData } from '../engine/persistence';
import { fmtTime } from './format';

interface Props {
  save: SaveData;
  classId: ClassId;
}

/** Unified Game & Class Progression popup: milestones, class XP, and run records. */
export const ProgressionModalBody: React.FC<Props> = ({ save, classId }) => {
  const cls = CLASSES[classId];
  const xp = classXpProgress(save.classXp[classId] ?? 0);
  const rec = save.classRecords[classId] ?? { runs: 0, wins: 0, bestTime: 0, bestScore: 0, bestEndlessTime: 0 };

  return (
    <div>
      <div className="mh-sec-lbl">Account Records</div>
      <div className="mh-prog-grid">
        <div className="mh-prog-card">Total Runs <b>{save.record.runs}</b></div>
        <div className="mh-prog-card">Warden Wins <b>{save.record.wins}</b></div>
        <div className="mh-prog-card">Best Time <b>{fmtTime(save.record.bestTime)}</b></div>
        <div className="mh-prog-card">Secrets Found <b>{save.secretsFound?.length ?? 0}</b></div>
      </div>

      <div className="mh-divider" />

      <div className="mh-sec-lbl" style={{ color: cls.color }}>{cls.name} · Level {xp.level} ({xp.current}/{xp.needed} XP)</div>
      <div className="mh-prog-grid">
        <div className="mh-prog-card">Class Runs <b>{rec.runs}</b></div>
        <div className="mh-prog-card">Class Wins <b>{rec.wins}</b></div>
        <div className="mh-prog-card">Best Time <b>{fmtTime(rec.bestTime)}</b></div>
        <div className="mh-prog-card">Best Score <b>{rec.bestScore.toLocaleString()}</b></div>
      </div>

      <div className="mh-sec-lbl">{cls.name} Unlock Milestones</div>
      {CLASS_UNLOCK_MILESTONES.map((m, idx) => {
        const unlocked = xp.level >= m.level;
        return (
          <div key={idx} className={`mh-mile-row${unlocked ? ' done' : ''}`}>
            <span>
              <b style={{ color: unlocked ? '#8ce4a8' : '#e0d6c2' }}>Lv {m.level}</b> ·{' '}
              {m.kind === 'spec' ? 'Specialization Slot' : m.kind === 'manual' ? 'Manual Class Ability' : 'Spec Synergy'}
            </span>
            <span>{unlocked ? 'Unlocked' : 'Locked'}</span>
          </div>
        );
      })}
    </div>
  );
};
