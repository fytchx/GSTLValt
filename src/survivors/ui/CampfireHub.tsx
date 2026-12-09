import { unlockAudio } from '../audio/sfx';
import React, { useMemo, useState } from 'react';
import {
  ABILITIES,
  CLASSES,
  CLASS_ORDER,
  ENHANCERS,
  MOVEMENT,
  SHOP,
  synergyForPair,
  type ClassId,
} from '../data/index';
import { equippedItems, type SaveData } from '../engine/persistence';
import { activeEnhancers, computeRunStats, gearBonus, talentBonus, type StatBonus } from '../engine/statCalc';
import { ArmoryOverlay, type ArmoryActions } from './ArmoryOverlay';
import { fmtTime } from './format';
import { iconFor } from './icons';
import { CurrencyIcon, HeroPortrait, OrnateDivider, OrnatePanel, SpritePreview, UiGlyph } from './OrnateUI';
import { SettingsModal } from './SettingsModal';
import { SkillTreeModal } from './SkillTreeModal';
import { AltarTab } from './AltarTab';
import type { TalentNode } from '../data/index';

export interface RunPick {
  classId: ClassId;
  starters: string[];
}

/** Everything a run needs: the pick plus gear/talent bonuses from the save. */
export interface RunSetup extends RunPick {
  bonuses: Partial<StatBonus>[];
  enhancers: string[];
  rerollTokens: number;
  unlockedAbilities?: string[];
}

export type HubTab = 'hero' | 'armory' | 'altar' | 'talents' | 'settings';

const SAVE_KEY = 'dreadspire.survivors.lastSetup.v1';

export function loadLastSetup(): RunPick {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as RunPick;
      const cls = CLASSES[s.classId];
      if (cls && s.starters?.length === 2 && s.starters.every((id) => cls.starters.includes(id as never))) return s;
    }
  } catch {
    /* storage blocked: fall through */
  }
  return { classId: 'warrior', starters: CLASSES.warrior.starters.slice(0, 2) };
}

function saveSetup(s: RunPick): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

interface HubProps {
  save: SaveData;
  initialTab?: HubTab;
  onBackTitle: () => void;
  onStart: (s: RunPick) => void;
  armory: ArmoryActions;
  onRankTalent: (classId: ClassId, node: TalentNode) => void;
  onRefundTalents: (classId: ClassId) => void;
  onOfferAltar: (sealId: string) => void;
  onBuyToken: () => void;
  onDev?: () => void;
}

export const CampfireHub: React.FC<HubProps> = ({
  save,
  initialTab = 'hero',
  onBackTitle,
  onStart,
  armory,
  onRankTalent,
  onRefundTalents,
  onOfferAltar,
  onBuyToken,
  onDev,
}) => {
  const [setup, setSetup] = useState<RunPick>(loadLastSetup);
  const [tab, setTab] = useState<HubTab>(initialTab);
  const [showGuide, setShowGuide] = useState<boolean>(() => save.record.runs === 0);

  const cls = CLASSES[setup.classId];
  const move = MOVEMENT[cls.movement];

  const pickClass = (id: ClassId) => {
    if (id === setup.classId) return;
    setSetup({ classId: id, starters: CLASSES[id].starters.slice(0, 2) });
  };

  const toggleStarter = (id: string) => {
    const has = setup.starters.includes(id);
    let next = has ? setup.starters.filter((x) => x !== id) : [...setup.starters, id];
    if (next.length > 2) next = next.slice(next.length - 2);
    setSetup({ ...setup, starters: next });
  };

  const ready = setup.starters.length === 2;
  const syn = ready ? synergyForPair(setup.starters[0], setup.starters[1]) : undefined;
  const leftover = cls.starters.find((id) => !setup.starters.includes(id));

  const effective = useMemo(() => {
    const items = equippedItems(save, setup.classId);
    const stats = computeRunStats(cls, gearBonus(items), talentBonus(setup.classId, save.talents[setup.classId]));
    const enhancers = activeEnhancers(items, setup.classId);
    return { stats, enhancers };
  }, [save, setup.classId, cls]);

  const moveIcon = iconFor(cls.movement);

  return (
    <div className="sv-screen sv-hub">
      {/* Persistent Top Header & Wallet */}
      <header className="sv-hub-top">
        <button className="sv-hub-brand" onClick={onBackTitle} title="Return to Title Screen">
          <span className="sv-hub-brand-back" aria-hidden="true">‹</span>
          <span>Dreadspire</span>
        </button>

        <div className="sv-wallet-bar" aria-label="Currencies">
          <span className="sv-wallet-item sv-cur-gold" title="Gold">
            <CurrencyIcon kind="gold" size={14} />
            <span>{save.gold.toLocaleString()}</span>
          </span>
          <span className="sv-wallet-item sv-cur-te" title="Talent Essence">
            <CurrencyIcon kind="talentEssence" size={14} />
            <span>{save.talentEssence}</span>
          </span>
          <span className="sv-wallet-item sv-cur-scrap" title="Scrap">
            <CurrencyIcon kind="scrap" size={14} />
            <span>{save.scrap.toLocaleString()}</span>
          </span>
          <span className="sv-wallet-item sv-cur-tok" title="Reroll Tokens">
            <CurrencyIcon kind="rerollTokens" size={14} />
            <span>{save.rerollTokens}</span>
          </span>
        </div>

        {onDev && (
          <button className="sv-dev-chip sv-dev-chip-inline" onClick={onDev}>
            DEV
          </button>
        )}
      </header>

      {/* Scrollable Active Tab Content */}
      <main className="sv-hub-body">
        {tab === 'hero' && (
          <div className="sv-hub-view sv-enter-anim" key="tab-hero">
            <div className="sv-class-tabs" role="tablist" aria-label="Select Legend">
              {CLASS_ORDER.map((id) => {
                const c = CLASSES[id];
                const active = id === setup.classId;
                return (
                  <button
                    key={id}
                    role="tab"
                    aria-selected={active}
                    className={`sv-class-tab${active ? ' on' : ''}`}
                    style={{ '--sv-cls-color': c.color } as React.CSSProperties}
                    onClick={() => pickClass(id)}
                  >
                    <span className="sv-class-tab-name">{c.name}</span>
                    <span className="sv-class-tab-sub">{c.title}</span>
                  </button>
                );
              })}
            </div>

            <OrnatePanel className="sv-hero-card" accentColor={cls.color}>
              <div className="sv-hero-top">
                <div className="sv-hero-portrait">
                  <HeroPortrait classId={setup.classId} size={88} glowColor={cls.color} />
                </div>
                <div className="sv-hero-info">
                  <div className="sv-hero-name-row">
                    <h2 style={{ color: cls.color }}>{cls.name}</h2>
                    <button
                      type="button"
                      className="sv-help-toggle"
                      aria-expanded={showGuide}
                      onClick={() => setShowGuide((v) => !v)}
                      title="Controls & Rules"
                    >
                      ?
                    </button>
                  </div>
                  <p className="sv-hero-flavor">{cls.flavor}</p>
                  <div className="sv-hero-stats">
                    <span>
                      <UiGlyph name="heart_plus" size={14} />
                      <b>{Math.round(effective.stats.maxHp)}</b> HP
                    </span>
                    <span className="sv-sep" aria-hidden="true">·</span>
                    <span>
                      <UiGlyph name="armor_shield" size={14} />
                      <b>{Math.round(effective.stats.defense * 100)}%</b> Def
                    </span>
                    <span className="sv-sep" aria-hidden="true">·</span>
                    <span>
                      <UiGlyph name="crit_star" size={14} />
                      <b>{Math.round(effective.stats.crit * 100)}%</b> Crit
                    </span>
                    {effective.stats.haste > 0 && (
                      <>
                        <span className="sv-sep" aria-hidden="true">·</span>
                        <span>
                          <UiGlyph name="lightning" size={14} />
                          <b>+{Math.round(effective.stats.haste * 100)}%</b> Haste
                        </span>
                      </>
                    )}
                    {effective.stats.mastery > 0 && (
                      <>
                        <span className="sv-sep" aria-hidden="true">·</span>
                        <span>
                          <UiGlyph name="crossed_swords" size={14} />
                          <b>+{Math.round(effective.stats.mastery * 100)}%</b> Mastery
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {effective.enhancers.length > 0 && (
                <div className="sv-hero-enhancers">
                  {effective.enhancers.map((id) => (
                    <div key={id} className="sv-enh-line">
                      <b>{ENHANCERS[id].name}:</b> {ENHANCERS[id].description}
                    </div>
                  ))}
                </div>
              )}

              {showGuide && (
                <div className="sv-guide-box">
                  <div className="sv-guide-title">How to Survive</div>
                  <p>
                    Drag anywhere (or WASD) to steer. Your drafted abilities auto-cast on cooldown. Collect Essence gems to level up, defeat Elites for Gear Chests, and vanquish the Warden at 10:00.
                  </p>
                </div>
              )}

              <OrnateDivider />

              <div className="sv-move-row">
                <div className="sv-ability-icon" style={{ borderColor: move.color }}>
                  {moveIcon ? <img src={moveIcon} alt="" /> : <span>{move.name[0]}</span>}
                </div>
                <div className="sv-move-copy">
                  <div className="sv-move-head">
                    <b style={{ color: move.color }}>{move.name}</b>
                    <span className="sv-move-meta">Manual Dash · {move.cooldown}s cooldown</span>
                  </div>
                  <div className="sv-move-desc">
                    {cls.movement === 'charge'
                      ? 'Invulnerable dash that slams and stuns every foe in your path.'
                      : 'Instant arcane warp with brief invulnerability; leaves a chilling frost image.'}
                  </div>
                </div>
              </div>

              <div className="sv-pick-head">
                <span className="sv-pick-label">Choose 2 Starter Abilities</span>
                <span className="sv-pick-count">{setup.starters.length} / 2</span>
              </div>

              <div className="sv-starters">
                {cls.starters.map((id) => {
                  const a = ABILITIES[id];
                  const unlocked = save.unlockedAbilities[setup.classId].includes(id);
                  const on = unlocked && setup.starters.includes(id);
                  const img = iconFor(id);
                  return (
                    <button
                      key={id}
                      className={`sv-starter${on ? ' on' : ''}${!unlocked ? ' sv-card-disabled' : ''}`}
                      style={{ '--sv-ab-color': unlocked ? a.color : '#424654' } as React.CSSProperties}
                      disabled={!unlocked}
                      aria-pressed={on}
                      onClick={() => toggleStarter(id)}
                    >
                      <span className="sv-starter-icon" style={{ borderColor: on ? a.color : '#424654' }}>
                        {img ? <img src={img} alt="" /> : <span style={{ color: a.color }}>{a.glyph}</span>}
                      </span>
                      <span className="sv-starter-body">
                        <span className="sv-starter-top">
                          <span className="sv-starter-name">{unlocked ? a.name : '??? · Sealed at Altar'}</span>
                          <span className="sv-starter-cd">{a.cooldown}s</span>
                        </span>
                        <span className="sv-starter-text">{unlocked ? a.description : 'Awaken this oath at the Blood Altar.'}</span>
                      </span>
                      <span className={`sv-starter-check${on ? ' on' : ''}`} aria-hidden="true">
                        {on ? '✓' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="sv-syn-preview">
                {syn ? (
                  <>
                    <span className="sv-syn-tag">Lv5 Synergy</span>
                    <b style={{ color: syn.color }}>{syn.name}</b>
                    {leftover && <span className="sv-syn-rest"> · {ABILITIES[leftover].name} enters draft pool</span>}
                  </>
                ) : (
                  <span>Select two starter abilities to preview their Lv5 Synergy.</span>
                )}
              </div>
            </OrnatePanel>

            {/* Launch Dock */}
            <div className="sv-launch-dock">
              <div className="sv-launch-meta">
                <span>
                  {save.record.runs > 0
                    ? `Best ${fmtTime(save.record.bestTime)} · ${save.record.wins}/${save.record.runs} wins`
                    : 'Act I · The Prison (10:00)'}
                </span>
                <button
                  className="sv-token-btn"
                  disabled={save.gold < SHOP.rerollTokenCost || save.rerollTokens >= SHOP.maxRerollTokens}
                  onClick={onBuyToken}
                  title={`Buy a Reroll Token for ${SHOP.rerollTokenCost} Gold (max ${SHOP.maxRerollTokens})`}
                >
                  <CurrencyIcon kind="rerollTokens" size={14} />
                  <span>
                    {save.rerollTokens >= SHOP.maxRerollTokens
                      ? `Rerolls Max (${save.rerollTokens}/${SHOP.maxRerollTokens})`
                      : `+1 Reroll · ${SHOP.rerollTokenCost}g`}
                  </span>
                </button>
              </div>
              <button
                className="sv-btn sv-btn-primary sv-btn-launch"
                disabled={!ready}
                onClick={() => {
                  saveSetup(setup);
                  onStart(setup);
                }}
              >
                Begin Run
              </button>
            </div>
          </div>
        )}

        {tab === 'armory' && (
          <div className="sv-hub-view sv-enter-anim" key="tab-armory">
            <ArmoryOverlay
              embedded
              save={save}
              classId={setup.classId}
              onSelectClass={pickClass}
              actions={armory}
            />
          </div>
        )}

        {tab === 'altar' && (
          <div className="sv-hub-view sv-enter-anim" key="tab-altar">
            <AltarTab save={save} onOffer={onOfferAltar} />
          </div>
        )}

        {tab === 'talents' && (
          <div className="sv-hub-view sv-enter-anim" key="tab-talents">
            <SkillTreeModal
              embedded
              save={save}
              classId={setup.classId}
              onSelectClass={pickClass}
              onRank={(n) => onRankTalent(setup.classId, n)}
              onReset={() => onRefundTalents(setup.classId)}
            />
          </div>
        )}

        {tab === 'settings' && (
          <div className="sv-hub-view sv-enter-anim" key="tab-settings">
            <SettingsModal embedded />
          </div>
        )}
      </main>

      {/* Fixed Bottom 4-Tab Navigation */}
      <nav className="sv-bottom-nav" aria-label="Campfire Navigation">
        {(
          [
            { id: 'hero', label: 'Hero', icon: 'nav_character' },
            { id: 'armory', label: 'Armory', icon: 'nav_inventory' },
            { id: 'altar', label: 'Altar', icon: 'nav_powers' },
            { id: 'talents', label: 'Talents', icon: 'nav_skilltree' },
            { id: 'settings', label: 'Settings', icon: 'nav_settings' },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              className={`sv-nav-btn${active ? ' on' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => setTab(item.id)}
            >
              <UiGlyph name={item.icon} size={22} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
