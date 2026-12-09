import React, { useState } from 'react';
import { ALTAR_SEALS, CLASSES, type AltarCost, type ClassId } from '../data/index';
import type { SaveData } from '../engine/persistence';
import { fmtTime } from './format';
import { UiBadge, UiButton, UiCard, UiDivider, UiHeader, UiPanel, UiWindow } from './UiPrimitives';
import { CURRENCY_ICONS } from './uiTheme';
import { SpritePreview } from './OrnateUI';

interface Props {
  save: SaveData;
  onOffer: (sealId: string) => void;
}

type AltarSubTab = 'lore' | 'milestones' | 'achievements' | 'quests';

function canAfford(save: SaveData, c: AltarCost): boolean {
  return (
    save.gold >= (c.gold ?? 0) &&
    save.scrap >= (c.scrap ?? 0) &&
    save.talentEssence >= (c.talentEssence ?? 0)
  );
}

export const AltarTab: React.FC<Props> = ({ save, onOffer }) => {
  const [sub, setSub] = useState<AltarSubTab>('lore');
  const awakened = new Set(save.awakenedSeals);
  const sealed = ALTAR_SEALS.filter((s) => !awakened.has(s.id));
  const revealed = ALTAR_SEALS.filter((s) => awakened.has(s.id));
  const hasAffordableSeal = sealed.some((s) => canAfford(save, s.cost));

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
    { id: 'seal3', title: 'Blood Whisperer', desc: `Awaken 3 Blood Altar seals (${revealed.length}/3).`, done: revealed.length >= 3 },
    { id: 'sealAll', title: 'Codex Complete', desc: `Awaken all ${ALTAR_SEALS.length} Blood Altar seals.`, done: revealed.length >= ALTAR_SEALS.length },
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
      desc: 'Unlock a 2nd Specialization & Class Ability (3 Talents, 150 XP, or Krag).',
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
      reward: 'Gear Chest + Talent Essence',
    },
    {
      id: 'qAltar',
      title: 'Tithe of the Spire',
      desc: 'Awaken at least 1 seal at the Blood Altar.',
      progress: `${Math.min(1, revealed.length)}/1`,
      done: revealed.length >= 1,
      reward: 'Unlocks Hidden Kit / Lore',
    },
  ];

  return (
    <div className="sv-altar">
      <UiWindow variant="default" corners="ornateGoldGem" className="ui-subscreen-win">
        <UiHeader variant="bronze" className="ui-subscreen-banner">The Blood Altar</UiHeader>

        <UiPanel variant="dark" className="ui-altar-intro-panel">
          <div className="ui-altar-shrine">
            <SpritePreview sheet="altar" size={92} glowColor="#5fa8ff" />
          </div>
          <p className="ui-altar-intro">
            Secrets stir in the dark as you climb. Pay the Altar&apos;s tithe to break a seal early,
            or track your milestones, achievements, and active quests.
          </p>
          <div className="ui-altar-tally">
            <span>Seals Awakened: <b>{revealed.length}/{ALTAR_SEALS.length}</b></span>
            <span>Best Time: <b>{fmtTime(save.record.bestTime)}</b></span>
          </div>
        </UiPanel>

        {/* 4 Unified Sub-Tabs */}
        <div className="ui-altar-tabs" role="tablist" aria-label="Altar Sections">
          <UiButton
            variant={sub === 'lore' ? 'gold' : 'dark'}
            className="ui-altar-tab-btn"
            onClick={() => setSub('lore')}
          >
            <span>Lore</span>
            {hasAffordableSeal && <UiBadge kind="alert" size={14} />}
          </UiButton>
          <UiButton
            variant={sub === 'milestones' ? 'gold' : 'dark'}
            className="ui-altar-tab-btn"
            onClick={() => setSub('milestones')}
          >
            <span>Milestones</span>
          </UiButton>
          <UiButton
            variant={sub === 'achievements' ? 'gold' : 'dark'}
            className="ui-altar-tab-btn"
            onClick={() => setSub('achievements')}
          >
            <span>Feats</span>
          </UiButton>
          <UiButton
            variant={sub === 'quests' ? 'gold' : 'dark'}
            className="ui-altar-tab-btn"
            onClick={() => setSub('quests')}
          >
            <span>Quests</span>
            {quests.some((q) => q.done) && <UiBadge kind="orbRed" size={12} />}
          </UiButton>
        </div>

        <UiDivider variant="ornateScroll" />

        {sub === 'lore' && (
          <div className="ui-altar-pane">
            {sealed.length > 0 && (
              <div className="sv-altar-section">
                <h3 className="ui-card-h3">Sealed Whispers</h3>
                <div className="sv-altar-list">
                  {sealed.map((seal) => {
                    const ok = canAfford(save, seal.cost);
                    return (
                      <UiCard key={seal.id} variant="medium" className="ui-altar-card">
                        <div className="sv-altar-card-top">
                          <span className="sv-altar-title">??? · {seal.title}</span>
                          <span className="sv-altar-tag">
                            {seal.kind === 'lore' ? 'Chronicle' : seal.kind === 'shared' ? 'Vault Relic' : 'Class Secret'}
                          </span>
                        </div>
                        <p className="sv-altar-whisper">&ldquo;{seal.whisper}&rdquo;</p>
                        <UiButton
                          variant={ok ? 'gold' : 'dark'}
                          className="ui-altar-offer-btn"
                          disabled={!ok}
                          onClick={() => onOffer(seal.id)}
                        >
                          <span>Offer</span>
                          {(seal.cost.gold ?? 0) > 0 && (
                            <span className="sv-trader-cost">
                              <img src={CURRENCY_ICONS.gold.src} alt="" width={13} height={13} className="ui-px" />
                              {seal.cost.gold}
                            </span>
                          )}
                          {(seal.cost.scrap ?? 0) > 0 && (
                            <span className="sv-trader-cost">
                              <img src={CURRENCY_ICONS.scrap.src} alt="" width={13} height={13} className="ui-px" />
                              {seal.cost.scrap}
                            </span>
                          )}
                          {(seal.cost.talentEssence ?? 0) > 0 && (
                            <span className="sv-trader-cost">
                              <img src={CURRENCY_ICONS.talentEssence.src} alt="" width={13} height={13} className="ui-px" />
                              {seal.cost.talentEssence}
                            </span>
                          )}
                        </UiButton>
                      </UiCard>
                    );
                  })}
                </div>
              </div>
            )}

            {revealed.length > 0 && (
              <div className="sv-altar-section">
                <h3 className="ui-card-h3">Awakened Codex</h3>
                <div className="sv-altar-list">
                  {revealed.map((seal) => (
                    <UiCard key={seal.id} variant="ornate" className="ui-altar-card">
                      <div className="sv-altar-card-top">
                        <span className="sv-altar-title">{seal.title}</span>
                        <span className="sv-altar-tag sv-altar-tag-open">
                          <UiBadge kind="check" size={12} /> Awakened
                        </span>
                      </div>
                      <p className="sv-altar-lore">{seal.lore}</p>
                      <div className="sv-altar-reward">{seal.rewardText}</div>
                    </UiCard>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {sub === 'milestones' && (
          <div className="ui-altar-pane">
            {milestones.map((m) => (
              <UiCard key={m.id} variant="thin" className="ui-altar-check-card">
                <UiBadge kind={m.done ? 'check' : 'lock'} size={18} />
                <div className="ui-altar-check-copy">
                  <div className="ui-altar-check-title">{m.title}</div>
                  <div className="ui-altar-check-desc">{m.desc}</div>
                </div>
              </UiCard>
            ))}
          </div>
        )}

        {sub === 'achievements' && (
          <div className="ui-altar-pane">
            {achievements.map((a) => (
              <UiCard key={a.id} variant="thin" className="ui-altar-check-card">
                <UiBadge kind={a.done ? 'star' : 'lock'} size={18} />
                <div className="ui-altar-check-copy">
                  <div className="ui-altar-check-title">{a.title}</div>
                  <div className="ui-altar-check-desc">{a.desc}</div>
                </div>
              </UiCard>
            ))}
          </div>
        )}

        {sub === 'quests' && (
          <div className="ui-altar-pane">
            {quests.map((q) => (
              <UiCard key={q.id} variant="medium" className="ui-altar-check-card">
                <UiBadge kind={q.done ? 'check' : 'alert'} size={18} />
                <div className="ui-altar-check-copy">
                  <div className="ui-altar-check-title">
                    {q.title} <span className="ui-quest-prog">({q.progress})</span>
                  </div>
                  <div className="ui-altar-check-desc">{q.desc}</div>
                  <div className="sv-altar-reward">Reward: {q.reward}</div>
                </div>
              </UiCard>
            ))}
          </div>
        )}
      </UiWindow>
    </div>
  );
};
