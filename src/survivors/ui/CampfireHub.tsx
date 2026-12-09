import { unlockAudio } from '../audio/sfx';
import React, { useMemo, useRef, useState } from 'react';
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
import { equippedItems, type SaveData, type SoulEchoSnapshot } from '../engine/persistence';
import { activeEnhancers, computeRunStats, gearBonus, talentBonus, type StatBonus } from '../engine/statCalc';
import { ArmoryOverlay, type ArmoryActions } from './ArmoryOverlay';
import { fmtTime } from './format';
import { iconFor, isMedallionIcon } from './icons';
import { CurrencyIcon, OrnateDivider, OrnatePanel, SpritePreview, UiGlyph } from './OrnateUI';
import { SettingsModal } from './SettingsModal';
import { ClassCrests, SkillTreeModal } from './SkillTreeModal';
import { kitBg } from './screenArt';
import { AltarTab } from './AltarTab';
import type { TalentNode } from '../data/index';

export interface RunPick {
  classId: ClassId;
  starters: string[];
  /** Chosen specialization (`spec_*`), or none. */
  specId?: string;
  /** Optional manual seed code (e.g. LEY-94K). */
  seed?: string;
}

/** Everything a run needs: the pick plus gear/talent bonuses from the save. */
export interface RunSetup extends RunPick {
  bonuses: Partial<StatBonus>[];
  enhancers: string[];
  rerollTokens: number;
  unlockedAbilities?: string[];
  /** Equipped weapon's name: picks the weapon sprite drawn in the hero's hand. */
  weaponName?: string;
  /** Optional snapshot from the last run for Soul-Echo encounters. */
  lastEcho?: SoulEchoSnapshot;
}

export type HubTab = 'hero' | 'armory' | 'altar' | 'talents' | 'settings';

const SAVE_KEY = 'dreadspire.survivors.lastSetup.v1';

export function loadLastSetup(): RunPick {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as RunPick;
      const cls = CLASSES[s.classId];
      if (cls && s.starters?.length === 2 && s.starters.every((id) => cls.starters.includes(id as never))) {
        if (s.specId && !cls.specs.some((sp) => sp.id === s.specId)) delete s.specId;
        return s;
      }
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

const MOVE_INFO: Record<string, { kind: string; desc: string }> = {
  charge: { kind: 'Manual Dash', desc: 'Invulnerable dash that slams and stuns every foe in your path.' },
  blink: { kind: 'Manual Dash', desc: 'Instant arcane warp with brief invulnerability; chills nearby foes.' },
  armsCharge: { kind: 'Manual Dash', desc: 'Invulnerable charge that slams and stuns foes for 1.0s.' },
  furyEnrage: { kind: 'Utility', desc: 'Enrage for 4s: +35% Attack Speed and +20% Move Speed.' },
  protectionBulwark: { kind: 'Defensive', desc: 'Shield Wall for 4s (+50% Defense) and knocks back nearby foes.' },
  pyromancyToggle: { kind: 'Toggle', desc: 'Ignite Pyromancy Rush: +45% Move Speed, leaving Pyre flames behind.' },
  arcanistBlink: { kind: 'Manual Dash', desc: 'Arcane warp with 1.5s invulnerability and chilling blast at arrival.' },
  cryomancyIceBlock: { kind: 'Defensive', desc: 'Encase in ice for 3s: full invulnerability while freezing foes.' },
  vindicationSprint: { kind: 'Utility', desc: 'Holy sprint for 2s: +65% Move Speed, phasing through swarms.' },
  sentinelBarrier: { kind: 'Defensive', desc: 'Sanctuary dome that absorbs up to 30% Max HP for 6s.' },
  inquisitionBlind: { kind: 'Utility', desc: 'Radiant burst that damages and blinds nearby foes for 1.0s.' },
};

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
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [infoId, setInfoId] = useState<string | null>(null);
  const swipeX = useRef(0);

  const cls = CLASSES[setup.classId];
  const spec = cls.specs.find((sp) => sp.id === setup.specId);
  const activeMoveId = spec ? spec.dashId : cls.dash.id;
  const move = MOVEMENT[activeMoveId];
  const moveInfo = MOVE_INFO[activeMoveId] ?? MOVE_INFO[cls.dash.id];

  const pickClass = (id: ClassId) => {
    if (id === setup.classId) return;
    setSetup({ classId: id, starters: CLASSES[id].starters.slice(0, 2) });
  };

  const cycleClass = (dir: number) => {
    const i = CLASS_ORDER.indexOf(setup.classId);
    pickClass(CLASS_ORDER[(i + dir + CLASS_ORDER.length) % CLASS_ORDER.length]);
    setInfoId(null);
  };
  const pickSpec = (id: string) => {
    if (id === setup.specId) {
      setSetup({ ...setup, specId: undefined });
      return;
    }
    const sp = cls.specs.find((x) => x.id === id);
    if (!sp) return;
    const lock = sp.startingAbilityId;
    const starters = setup.starters.includes(lock) ? setup.starters : [lock, ...setup.starters.filter((x) => x !== lock)].slice(0, 2);
    setSetup({ ...setup, specId: id, starters });
  };

  const toggleStarter = (id: string) => {
    if (spec && id === spec.startingAbilityId) return; // locked by the spec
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

  const moveIcon = iconFor(activeMoveId);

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
          <div className="sv-hub-view sv-hub-view-hero sv-enter-anim" key="tab-hero">
            <div
              className={`sv-splash sv-splash-compact sv-cls-${setup.classId}`}
              style={{ backgroundImage: kitBg(`splash_${setup.classId}`), '--sv-cls-color': cls.color } as React.CSSProperties}
              onTouchStart={(e) => (swipeX.current = e.touches[0].clientX)}
              onTouchEnd={(e) => {
                const dx = e.changedTouches[0].clientX - swipeX.current;
                if (Math.abs(dx) > 50) cycleClass(dx < 0 ? 1 : -1);
              }}
            >
              <div className="sv-splash-crests">
                <ClassCrests classId={setup.classId} onSelect={pickClass} />
              </div>
              <button className="sv-splash-arrow l" aria-label="Previous class" onClick={() => cycleClass(-1)}>
                ‹
              </button>
              <button className="sv-splash-arrow r" aria-label="Next class" onClick={() => cycleClass(1)}>
                ›
              </button>
              <button
                type="button"
                className="sv-help-toggle sv-splash-help"
                aria-expanded={showGuide}
                onClick={() => setShowGuide((v) => !v)}
                title="Controls & Rules"
              >
                ?
              </button>
              <div className="sv-splash-row">
                <div className="sv-splash-portrait">
                  <SpritePreview sheet={setup.classId} size={76} />
                </div>
                <div className="sv-splash-info">
                  <h2>{cls.name}</h2>
                  <div className="sv-splash-title">{cls.title}</div>
                  <div className="sv-splash-stats">
                    <span>
                      <UiGlyph name="maxHp" size={12} />
                      <b>{Math.round(effective.stats.maxHp)} HP</b>
                    </span>
                    <span>
                      <UiGlyph name="defense" size={12} />
                      <b>{Math.round(effective.stats.defense * 100)}% Armor</b>
                    </span>
                    <span>
                      <UiGlyph name="crit" size={12} />
                      <b>{Math.round(effective.stats.crit * 100)}% Crit</b>
                    </span>
                  </div>
                  <p className="sv-hero-flavor">{cls.flavor}</p>
                </div>
              </div>
            </div>

            <OrnatePanel className="sv-hero-card sv-hero-card-compact" accentColor={cls.color}>
              <div className="sv-move-row">
                <div className={`sv-ability-icon${isMedallionIcon(activeMoveId) ? ' sv-medallion' : ''}`} style={{ borderColor: move.color }}>
                  {moveIcon ? <img src={moveIcon} alt="" /> : <span>{move.name[0]}</span>}
                </div>
                <div className="sv-move-copy">
                  <div className="sv-move-head">
                    <b style={{ color: move.color }}>{move.name}</b>
                    <span className="sv-move-meta">{moveInfo.kind} · {move.cooldown}s cooldown</span>
                  </div>
                  <div className="sv-move-desc">{moveInfo.desc}</div>
                </div>
              </div>

              <div className="sv-pick-head">
                <span className="sv-pick-label">Specialization</span>
                <span className="sv-pick-count">{spec ? spec.name : 'None'}</span>
              </div>
              <div className="sv-spec-row">
                {cls.specs.map((sp) => {
                  const ok = save.unlockedAbilities[setup.classId].includes(sp.startingAbilityId);
                  return (
                    <button
                      key={sp.id}
                      className={`sv-spec${sp.id === setup.specId ? ' on' : ''}`}
                      style={{ '--sv-ab-color': cls.color } as React.CSSProperties}
                      disabled={!ok}
                      aria-pressed={sp.id === setup.specId}
                      onClick={() => pickSpec(sp.id)}
                    >
                      <span className="sv-spec-name">{sp.name}</span>
                      <span className="sv-spec-asc">{ok ? sp.ascendance.name : 'Sealed'}</span>
                    </button>
                  );
                })}
              </div>
              {spec && (
                <div className="sv-spec-desc">
                  {spec.passiveDescription} <b>{spec.ascendance.name}:</b> {spec.ascendance.description}
                </div>
              )}

              <div className="sv-pick-head">
                <span className="sv-pick-label">Choose 2 Starter Abilities</span>
                <span className="sv-pick-count">{setup.starters.length} / 2</span>
              </div>

              <div className="sv-starter-tiles">
                {cls.starters.map((id) => {
                  const a = ABILITIES[id];
                  const unlocked = save.unlockedAbilities[setup.classId].includes(id);
                  const on = unlocked && setup.starters.includes(id);
                  const img = iconFor(id);
                  return (
                    <button
                      key={id}
                      className={`sv-stile${on ? ' on' : ''}${!unlocked ? ' locked' : ''}${infoId === id ? ' info' : ''}`}
                      style={{ '--sv-ab-color': unlocked ? a.color : '#424654' } as React.CSSProperties}
                      disabled={!unlocked}
                      aria-pressed={on}
                      onClick={() => {
                        setInfoId(id);
                        toggleStarter(id);
                      }}
                    >
                      <span className="sv-stile-icon">
                        {img ? <img src={img} alt="" draggable={false} /> : <span style={{ color: a.color }}>{a.glyph}</span>}
                        {on && <span className="sv-stile-check">✓</span>}
                      </span>
                      <span className="sv-stile-name">{unlocked ? a.name : 'Sealed'}</span>
                      <span className="sv-stile-cd">{unlocked ? `${a.cooldown}s` : 'Altar'}</span>
                    </button>
                  );
                })}
              </div>
              {(() => {
                const id = infoId && cls.starters.includes(infoId as never) ? infoId : setup.starters[setup.starters.length - 1];
                const a = id ? ABILITIES[id] : null;
                return a ? (
                  <div className="sv-stile-desc">
                    <b style={{ color: a.color }}>{a.name}:</b> {a.description}
                  </div>
                ) : null;
              })()}

              <div className="sv-syn-preview">
                {syn ? (
                  <>
                    <span className="sv-syn-tag">Lv5 Synergy:</span>
                    <b style={{ color: syn.color }}>{syn.name}</b>
                    {leftover && <span className="sv-syn-rest"> - {ABILITIES[leftover].name} enters draft pool</span>}
                  </>
                ) : (
                  <span>Select two starter abilities to preview their Lv5 Synergy.</span>
                )}
              </div>
            </OrnatePanel>

            {/* Launch Dock */}
            <div className="sv-launch-dock sv-launch-dock-compact">
              <div className="sv-launch-top-row">
                <div className="sv-seed-row">
                  <label className="sv-seed-label" htmlFor="sv-seed-input">SEED</label>
                  <input
                    id="sv-seed-input"
                    className="sv-seed-input"
                    type="text"
                    maxLength={16}
                    placeholder="Random (e.g. LEY-94K)"
                    value={setup.seed ?? ''}
                    onChange={(e) => setSetup({ ...setup, seed: e.target.value.toUpperCase() })}
                  />
                  {setup.seed && (
                    <button
                      type="button"
                      className="sv-seed-clear"
                      onClick={() => setSetup({ ...setup, seed: undefined })}
                      title="Clear custom seed"
                    >
                      ×
                    </button>
                  )}
                </div>
                <button
                  className="sv-token-btn"
                  disabled={save.gold < SHOP.rerollTokenCost || save.rerollTokens >= SHOP.maxRerollTokens}
                  onClick={onBuyToken}
                  title={`Buy a Reroll Token for ${SHOP.rerollTokenCost} Gold (max ${SHOP.maxRerollTokens})`}
                >
                  <CurrencyIcon kind="rerollTokens" size={14} />
                  <span>
                    {save.rerollTokens >= SHOP.maxRerollTokens
                      ? `Max (${save.rerollTokens}/${SHOP.maxRerollTokens})`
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
                <span className="sv-launch-title">Begin Run</span>
                <span className="sv-launch-sub">
                  {save.record.runs > 0
                    ? `Best: ${fmtTime(save.record.bestTime)} · ${save.record.wins}/${save.record.runs} Wins`
                    : 'Act I · The Prison (10:00)'}
                </span>
              </button>
            </div>

            {showGuide && (
              <div className="sv-guide-modal" onClick={() => setShowGuide(false)}>
                <div className="sv-guide-box" onClick={(e) => e.stopPropagation()}>
                  <div className="sv-guide-title">How to Survive</div>
                  <p>
                    Drag anywhere (or WASD) to steer. Your drafted abilities auto-cast on cooldown. Collect Essence gems to level up, defeat Elites for Gear Chests, and vanquish the Warden at 10:00.
                  </p>
                  <button type="button" className="sv-btn sv-btn-primary" onClick={() => setShowGuide(false)}>
                    Got It
                  </button>
                </div>
              </div>
            )}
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
