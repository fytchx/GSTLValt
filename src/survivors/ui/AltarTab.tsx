import React, { useState } from 'react';
import { ALTAR_SEALS, CLASSES, type AltarCost, type AltarSeal, type ClassId } from '../data/index';
import type { SaveData } from '../engine/persistence';
import { fmtTime } from './format';
import { iconFor } from './icons';
import { CURRENCY_ICONS } from './uiTheme';
import { SpritePreview } from './OrnateUI';
import { V2Button, V2Frame, V2IconButton, V2Pager, V2Popover, V2Tabs, usePaged } from './V2';

interface Props {
  save: SaveData;
  onOffer: (sealId: string) => void;
}

type AltarSubTab = 'seals' | 'milestones' | 'feats' | 'quests';

function canAfford(save: SaveData, c: AltarCost): boolean {
  return (
    save.gold >= (c.gold ?? 0) &&
    save.scrap >= (c.scrap ?? 0) &&
    save.leyGems >= (c.leyGems ?? 0)
  );
}

export const AltarTab: React.FC<Props> = ({ save, onOffer }) => {
  const [sub, setSub] = useState<AltarSubTab>('seals');
  const [inspectSeal, setInspectSeal] = useState<AltarSeal | null>(null);

  const awakened = new Set(save.awakenedSeals);
  const revealedCount = ALTAR_SEALS.filter((s) => awakened.has(s.id)).length;

  const maxTalentsInClass = Math.max(
    ...(Object.keys(CLASSES) as ClassId[]).map((c) => Object.values(save.talents[c] ?? {}).reduce((a, b) => a + b, 0)),
  );
  const maxUnlockedSpecs = Math.max(
    ...(Object.keys(CLASSES) as ClassId[]).map((c) => (save.unlockedSpecs[c] ?? []).length),
  );

  const milestones = [
    { id: 'krag', title: 'Jailer Krag Slain', desc: 'Defeat the 2:30 Champion of The Prison.', done: save.milestones.kragSlain },
    { id: 'vex', title: 'Vex Iron-Bound Slain', desc: 'Defeat the 5:00 Champion of The Prison.', done: save.milestones.vexSlain },
    { id: 'vane', title: 'Pyre-Keeper Vane Slain', desc: 'Defeat the 7:30 Champion of The Prison.', done: save.milestones.vaneSlain },
    { id: 'mimic', title: 'Vault Mimic Bested', desc: 'Survive and slay a Mimic Chest ambush.', done: save.milestones.mimicSlain },
    { id: 'warden', title: 'The Warden Defeated', desc: 'Clear Act I: The Prison at 10:00.', done: save.milestones.wardenSlain },
    { id: 'lv12', title: 'Ley-Vault Ascendant', desc: `Reach Level 12 in a single run (Best: Lv ${save.milestones.maxRunLevel}).`, done: save.milestones.maxRunLevel >= 12 },
  ];

  const achievements = [
    { id: 'firstRun', title: 'Into the Vaults', desc: 'Complete your first descent.', done: save.record.runs >= 1 },
    { id: 'firstWin', title: 'Prison Breaker', desc: 'Win a run in Act I.', done: save.record.wins >= 1 },
    { id: 'seal3', title: 'Blood Whisperer', desc: `Awaken 3 Blood Altar seals (${revealedCount}/3).`, done: revealedCount >= 3 },
    { id: 'sealAll', title: 'Codex Complete', desc: `Awaken all ${ALTAR_SEALS.length} Blood Altar seals.`, done: revealedCount >= ALTAR_SEALS.length },
    { id: 'spec2', title: 'Branching Path', desc: 'Unlock a 2nd Specialization on any hero.', done: maxUnlockedSpecs >= 2 },
    { id: 'gearPlus', title: 'Master Forger', desc: 'Enhance any piece of gear to +3 or higher.', done: save.inventory.some((i) => i.plus >= 3) },
  ];

  const quests = [
    {
      id: 'qStarter2',
      title: 'Dual Invocation',
      desc: 'Unlock your 2nd Starter Ability Slot (2 Talents in a class or 2 Runs).',
      progress: `${Math.min(2, Math.max(maxTalentsInClass, save.record.runs))}/2`,
      done: (Object.keys(CLASSES) as ClassId[]).some((c) => (save.starterSlots[c] ?? 1) >= 2),
      reward: '+1 Starter Ability Slot',
    },
    {
      id: 'qSpec2',
      title: 'Awakened Discipline',
      desc: 'Unlock a 2nd Specialization & Class Ability (Lv 10 / 150 XP / Krag).',
      progress: `${Math.min(3, maxTalentsInClass)}/3 Talents`,
      done: maxUnlockedSpecs >= 2,
      reward: 'Spec II + Class Ability II',
    },
    {
      id: 'qKrag',
      title: 'Break the Chains',
      desc: 'Defeat Jailer Krag inside Act I.',
      progress: save.milestones.kragSlain ? '1/1' : '0/1',
      done: save.milestones.kragSlain,
      reward: 'Gear Chest + Ley Gems',
    },
    {
      id: 'qAltar',
      title: 'Tithe of the Spire',
      desc: 'Awaken at least 1 seal at the Blood Altar.',
      progress: `${Math.min(1, revealedCount)}/1`,
      done: revealedCount >= 1,
      reward: 'Unlocks Hidden Kit / Lore',
    },
  ];

  const sealPage = usePaged(ALTAR_SEALS, 8);
  const milestonePage = usePaged(milestones, 5);
  const featPage = usePaged(achievements, 5);
  const questPage = usePaged(quests, 4);

  const activeInspect = inspectSeal ? ALTAR_SEALS.find((s) => s.id === inspectSeal.id) ?? null : null;
  const inspectAwakened = activeInspect ? awakened.has(activeInspect.id) : false;
  const inspectAffordable = activeInspect ? canAfford(save, activeInspect.cost) : false;

  return (
    <div className="v2-altar-inner">
      <div className="v2-altar-head">
        <div className="v2-altar-shrine">
          <SpritePreview sheet="altar" size={44} glowColor="#5fa8ff" />
        </div>
        <div className="v2-altar-head-copy">
          <b>The Blood Altar</b>
          <span>Seals: <b>{revealedCount}/{ALTAR_SEALS.length}</b> · Best: <b>{fmtTime(save.record.bestTime)}</b></span>
        </div>
      </div>

      <V2Tabs
        value={sub}
        options={[
          ['seals', 'Seals'],
          ['milestones', 'Milestones'],
          ['feats', 'Feats'],
          ['quests', 'Quests'],
        ]}
        onChange={setSub}
      />

      {sub === 'seals' && (
        <div className="v2-seals-body">
          <div className="v2-seals-grid">
            {sealPage.slice.map((seal) => {
              const isOpen = awakened.has(seal.id);
              const ok = !isOpen && canAfford(save, seal.cost);
              const icon = seal.targetId ? iconFor(seal.targetId) : null;
              return (
                <button
                  key={seal.id}
                  type="button"
                  className={`v2-medallion${isOpen ? ' v2-frame-medallion-awakened open' : ' v2-frame-medallion-locked'}${ok ? ' ready' : ''}`}
                  onClick={() => setInspectSeal(seal)}
                  title={isOpen ? seal.title : 'Sealed Whisper'}
                >
                  <span className="v2-medallion-in">
                    {isOpen && icon ? (
                      <img src={icon} alt="" draggable={false} />
                    ) : isOpen ? (
                      <span className="v2-medallion-glyph">✦</span>
                    ) : (
                      <span className="v2-medallion-glyph">{ok ? '◈' : '?'}</span>
                    )}
                  </span>
                  <span className="v2-medallion-lbl">
                    {isOpen ? seal.title : seal.kind === 'lore' ? 'Chronicle' : seal.kind === 'shared' ? 'Vault Relic' : 'Class Secret'}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="v2-muted v2-seals-hint">
            Tap any medallion to read its whisper or pay the Altar&apos;s tithe.
          </p>
          <V2Pager page={sealPage.page} pages={sealPage.pages} onPage={sealPage.setPage} />
        </div>
      )}

      {sub === 'milestones' && (
        <div className="v2-altar-list-pane">
          <div className="v2-altar-rows">
            {milestonePage.slice.map((m) => (
              <V2Frame key={m.id} frame="frame_list_row" className={`v2-altar-row${m.done ? ' done' : ''}`}>
                <span className={`v2-altar-status${m.done ? ' ok' : ''}`}>{m.done ? '✓' : '·'}</span>
                <div className="v2-altar-row-copy">
                  <b>{m.title}</b>
                  <span>{m.desc}</span>
                </div>
              </V2Frame>
            ))}
          </div>
          <V2Pager page={milestonePage.page} pages={milestonePage.pages} onPage={milestonePage.setPage} />
        </div>
      )}

      {sub === 'feats' && (
        <div className="v2-altar-list-pane">
          <div className="v2-altar-rows">
            {featPage.slice.map((a) => (
              <V2Frame key={a.id} frame="frame_list_row" className={`v2-altar-row${a.done ? ' done' : ''}`}>
                <span className={`v2-altar-status${a.done ? ' ok' : ''}`}>{a.done ? '★' : '·'}</span>
                <div className="v2-altar-row-copy">
                  <b>{a.title}</b>
                  <span>{a.desc}</span>
                </div>
              </V2Frame>
            ))}
          </div>
          <V2Pager page={featPage.page} pages={featPage.pages} onPage={featPage.setPage} />
        </div>
      )}

      {sub === 'quests' && (
        <div className="v2-altar-list-pane">
          <div className="v2-altar-rows">
            {questPage.slice.map((q) => (
              <V2Frame key={q.id} frame="frame_list_row" className={`v2-altar-row${q.done ? ' done' : ''}`}>
                <span className={`v2-altar-status${q.done ? ' ok' : ''}`}>{q.done ? '✓' : '!'}</span>
                <div className="v2-altar-row-copy">
                  <b>{q.title} <em className="v2-muted">({q.progress})</em></b>
                  <span>{q.desc}</span>
                  <span className="v2-gold">Reward: {q.reward}</span>
                </div>
              </V2Frame>
            ))}
          </div>
          <V2Pager page={questPage.page} pages={questPage.pages} onPage={questPage.setPage} />
        </div>
      )}

      <V2Popover open={!!activeInspect} onClose={() => setInspectSeal(null)}>
        {activeInspect && (
          <>
            <div className="v2-pop-head">
              <div className={`v2-medallion-sm ${inspectAwakened ? 'v2-frame-medallion-awakened' : 'v2-frame-medallion-locked'}`}>
                {inspectAwakened && activeInspect.targetId && iconFor(activeInspect.targetId) ? (
                  <img src={iconFor(activeInspect.targetId)!} alt="" />
                ) : (
                  <span>{inspectAwakened ? '✦' : '?'}</span>
                )}
              </div>
              <div>
                <div className="v2-pop-name v2-gold">
                  {inspectAwakened ? activeInspect.title : `??? · ${activeInspect.title}`}
                </div>
                <div className="v2-pop-sub">
                  {activeInspect.kind === 'lore' ? 'Chronicle' : activeInspect.kind === 'shared' ? 'Vault Relic' : 'Class Secret'}
                  {inspectAwakened ? ' · Awakened' : ' · Sealed'}
                </div>
              </div>
              <V2IconButton className="v2-pop-close" glyph="✕" onClick={() => setInspectSeal(null)} aria-label="Close" />
            </div>

            {inspectAwakened ? (
              <>
                <p className="v2-pop-lore">{activeInspect.lore}</p>
                <div className="v2-pop-reward">{activeInspect.rewardText}</div>
              </>
            ) : (
              <>
                <p className="v2-pop-whisper">&ldquo;{activeInspect.whisper}&rdquo;</p>
                <div className="v2-pop-btns">
                  <V2Button
                    size="wide"
                    tone={inspectAffordable ? 'gold' : 'dark'}
                    disabled={!inspectAffordable}
                    onClick={() => {
                      onOffer(activeInspect.id);
                    }}
                  >
                    <span>Offer Tithe</span>
                    {(activeInspect.cost.gold ?? 0) > 0 && (
                      <span className="v2-tcost">
                        <img src={CURRENCY_ICONS.gold.src} alt="" />
                        {activeInspect.cost.gold}
                      </span>
                    )}
                    {(activeInspect.cost.scrap ?? 0) > 0 && (
                      <span className="v2-tcost">
                        <img src={CURRENCY_ICONS.scrap.src} alt="" />
                        {activeInspect.cost.scrap}
                      </span>
                    )}
                    {(activeInspect.cost.leyGems ?? 0) > 0 && (
                      <span className="v2-tcost">
                        <img src={CURRENCY_ICONS.leyGems.src} alt="" />
                        {activeInspect.cost.leyGems}
                      </span>
                    )}
                  </V2Button>
                </div>
              </>
            )}
          </>
        )}
      </V2Popover>
    </div>
  );
};
