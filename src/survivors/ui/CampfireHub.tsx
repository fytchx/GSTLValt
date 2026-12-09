import React, { useMemo, useRef, useState } from 'react';
import {
  ABILITIES,
  CLASSES,
  MOVEMENT,
  SHOP,
  synergyForPair,
  type ClassId,
  GEAR_SLOTS,
  type GearSlot,
  type TalentNode,
} from '../data/index';
import { equippedItems, type SaveData, type SoulEchoSnapshot } from '../engine/persistence';
import { activeEnhancers, computeRunStats, gearBonus, talentBonus, type StatBonus } from '../engine/statCalc';
import { AltarTab } from './AltarTab';
import { ArmoryOverlay, type ArmoryActions } from './ArmoryOverlay';
import { CampfireScene } from './CampfireScene';
import { fmtTime } from './format';
import { iconFor, isMedallionIcon } from './icons';
import { GearIcon, UiGlyph } from './OrnateUI';
import { SettingsModal } from './SettingsModal';
import { SkillTreeModal } from './SkillTreeModal';
import {
  UiButton,
  UiDivider,
  UiInput,
  UiPanel,
  UiSlot,
  UiTopBar,
  UiWindow,
} from './UiPrimitives';
import { CURRENCY_ICONS, SUB_NAV_ITEMS, UI_PACK } from './uiTheme';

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
const LAST_CLASS_KEY = 'dreadspire.survivors.lastClassId.v1';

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
    const lastClass = localStorage.getItem(LAST_CLASS_KEY) as ClassId | null;
    if (lastClass && CLASSES[lastClass]) {
      return { classId: lastClass, starters: CLASSES[lastClass].starters.slice(0, 2) };
    }
  } catch {
    /* storage blocked: fall through */
  }
  return { classId: 'warrior', starters: CLASSES.warrior.starters.slice(0, 2) };
}

function saveSetup(s: RunPick): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    localStorage.setItem(LAST_CLASS_KEY, s.classId);
  } catch {
    /* ignore */
  }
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

const SLOT_LABELS: Record<GearSlot, string> = {
  helm: 'Helm',
  armor: 'Armor',
  boots: 'Boots',
  weapon: 'Weapon',
  ring: 'Ring',
  relic: 'Relic',
};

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
  const [lockedIn, setLockedIn] = useState<boolean>(false);
  const [infoId, setInfoId] = useState<string | null>(null);
  const drawerTouchY = useRef<number | null>(null);

  const cls = CLASSES[setup.classId];
  const spec = cls.specs.find((sp) => sp.id === setup.specId);
  const activeMoveId = spec ? spec.dashId : cls.dash.id;
  const move = MOVEMENT[activeMoveId];
  const moveInfo = MOVE_INFO[activeMoveId] ?? MOVE_INFO[cls.dash.id];

  const pickClass = (id: ClassId) => {
    if (id === setup.classId) return;
    const next: RunPick = { classId: id, starters: CLASSES[id].starters.slice(0, 2) };
    setSetup(next);
    saveSetup(next);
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
    const starters = setup.starters.includes(lock)
      ? setup.starters
      : [lock, ...setup.starters.filter((x) => x !== lock)].slice(0, 2);
    setSetup({ ...setup, specId: id, starters });
  };

  const toggleStarter = (id: string) => {
    if (spec && id === spec.startingAbilityId) return;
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
    return { stats, enhancers, items };
  }, [save, setup.classId, cls]);

  const moveIcon = iconFor(activeMoveId);

  const handleBack = () => {
    if (tab !== 'hero') {
      setTab('hero');
      return;
    }
    if (lockedIn) {
      setLockedIn(false);
      return;
    }
    onBackTitle();
  };

  return (
    <div className="sv-screen sv-hub">
      {/* Persistent Top Bar on ALL Screens */}
      <UiTopBar
        title={tab === 'hero' ? (lockedIn ? cls.name : 'Campfire') : tab.toUpperCase()}
        onBack={handleBack}
        backLabel={tab === 'hero' ? (lockedIn ? 'Change Hero at Campfire' : 'Return to Title') : 'Return to Campfire'}
        currencies={{
          gold: save.gold,
          talentEssence: save.talentEssence,
          scrap: save.scrap,
          rerollTokens: save.rerollTokens,
        }}
        rightSlot={
          onDev ? (
            <button className="sv-dev-chip sv-dev-chip-inline" onClick={onDev}>
              DEV
            </button>
          ) : undefined
        }
      />

      {/* Main Content */}
      <main className={`sv-hub-body${tab === 'hero' ? ' ui-hub-hero-mode' : ''}`}>
        {tab === 'hero' && (
          <div className="ui-campfire-shell sv-enter-anim" key="tab-hero">
            <CampfireScene
              selectedClass={setup.classId}
              lockedIn={lockedIn}
              onSelectClass={pickClass}
              onLockIn={() => setLockedIn(true)}
            />

            {/* Slide-Up Character Loadout Drawer (Swipe-Down to Dismiss) */}
            {lockedIn && (
              <div
                className="ui-drawer-sheet"
                onTouchStart={(e) => {
                  drawerTouchY.current = e.touches[0].clientY;
                }}
                onTouchEnd={(e) => {
                  if (drawerTouchY.current === null) return;
                  const dy = e.changedTouches[0].clientY - drawerTouchY.current;
                  drawerTouchY.current = null;
                  if (dy > 48) setLockedIn(false);
                }}
              >
                <UiWindow variant="default" corners="ornateGoldGem" className="ui-drawer-window">
                  <div className="ui-drawer-handle" onClick={() => setLockedIn(false)} title="Swipe down to change hero">
                    <span />
                  </div>

                  {/* Class Nameplate + Compact Stats */}
                  <UiPanel variant="nameplate" className="ui-drawer-nameplate">
                    <div className="ui-drawer-np-row">
                      <div>
                        <div className="ui-drawer-cls-name" style={{ color: cls.color }}>{cls.name}</div>
                        <div className="ui-drawer-cls-sub">{cls.title}</div>
                      </div>
                      <div className="ui-drawer-stats">
                        <span><UiGlyph name="maxHp" size={12} /><b>{Math.round(effective.stats.maxHp)}</b></span>
                        <span><UiGlyph name="defense" size={12} /><b>{Math.round(effective.stats.defense * 100)}%</b></span>
                        <span><UiGlyph name="crit" size={12} /><b>{Math.round(effective.stats.crit * 100)}%</b></span>
                        <span><UiGlyph name="haste" size={12} /><b>+{Math.round(effective.stats.haste * 100)}%</b></span>
                      </div>
                    </div>
                  </UiPanel>

                  {/* 6 Equipment Slots framed with item_rarity */}
                  <div className="ui-drawer-gear-row">
                    {GEAR_SLOTS.map((slot, i) => {
                      const it = effective.items[i];
                      return (
                        <UiSlot
                          key={slot}
                          frame={{ type: 'rarity', rarity: it?.rarity ?? null }}
                          size={44}
                          title={it ? `${it.name} (${SLOT_LABELS[slot]})` : `Empty ${SLOT_LABELS[slot]}`}
                          onClick={() => setTab('armory')}
                        >
                          {it ? (
                            <GearIcon slot={slot} seedKey={it.name} size={28} />
                          ) : (
                            <span className="ui-slot-empty-lbl">{SLOT_LABELS[slot][0]}</span>
                          )}
                        </UiSlot>
                      );
                    })}
                  </div>

                  <UiDivider variant="ornateScroll" />

                  {/* Spec Movement / Utility Ability */}
                  <div className="sv-move-row">
                    <div className={`sv-ability-icon${isMedallionIcon(activeMoveId) ? ' sv-medallion' : ''}`}>
                      {moveIcon ? <img src={moveIcon} alt="" /> : <span>{move.name[0]}</span>}
                    </div>
                    <div className="sv-move-copy">
                      <div className="sv-move-head">
                        <b style={{ color: move.color }}>{move.name}</b>
                        <span className="sv-move-meta">{moveInfo.kind} · {move.cooldown}s</span>
                      </div>
                      <div className="sv-move-desc">{moveInfo.desc}</div>
                    </div>
                  </div>

                  {/* Specializations */}
                  <div className="sv-spec-row">
                    {cls.specs.map((sp) => {
                      const ok = save.unlockedAbilities[setup.classId].includes(sp.startingAbilityId);
                      const on = sp.id === setup.specId;
                      return (
                        <UiButton
                          key={sp.id}
                          variant={on ? 'gold' : 'dark'}
                          className={`ui-spec-btn${on ? ' on' : ''}`}
                          disabled={!ok}
                          onClick={() => pickSpec(sp.id)}
                        >
                          <span className="sv-spec-name">{sp.name}</span>
                          <span className="sv-spec-asc">{ok ? sp.ascendance.name : 'Sealed'}</span>
                        </UiButton>
                      );
                    })}
                  </div>

                  {/* Starters */}
                  <div className="ui-starter-row">
                    {cls.starters.map((id) => {
                      const a = ABILITIES[id];
                      const unlocked = save.unlockedAbilities[setup.classId].includes(id);
                      const on = unlocked && setup.starters.includes(id);
                      const img = iconFor(id);
                      return (
                        <UiSlot
                          key={id}
                          frame={{ type: 'square', state: on ? 'goldGem' : unlocked ? 'blueGlow' : 'grayDisabled' }}
                          size={48}
                          badge={on ? 'check' : !unlocked ? 'lock' : null}
                          disabled={!unlocked}
                          title={unlocked ? `${a.name}: ${a.description}` : 'Sealed (Altar)'}
                          onClick={() => {
                            setInfoId(id);
                            toggleStarter(id);
                          }}
                        >
                          {img ? <img src={img} alt={a.name} /> : <span style={{ color: a.color }}>{a.glyph}</span>}
                        </UiSlot>
                      );
                    })}
                    <div className="ui-starter-summary">
                      {(() => {
                        const id = infoId && cls.starters.includes(infoId as never) ? infoId : setup.starters[setup.starters.length - 1];
                        const a = id ? ABILITIES[id] : null;
                        return a ? (
                          <div><b style={{ color: a.color }}>{a.name}:</b> {a.description}</div>
                        ) : null;
                      })()}
                      {syn && (
                        <div className="ui-syn-line">
                          Lv5 Synergy: <b style={{ color: syn.color }}>{syn.name}</b>
                          {leftover ? ` · ${ABILITIES[leftover].name} in draft` : ''}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Seed + Reroll Token */}
                  <div className="ui-seed-reroll-row">
                    <UiInput
                      wrapClassName="ui-seed-field"
                      type="text"
                      maxLength={16}
                      placeholder="Seed (e.g. LEY-94K)"
                      value={setup.seed ?? ''}
                      onChange={(e) => setSetup({ ...setup, seed: e.target.value.toUpperCase() })}
                    />
                    <UiButton
                      variant="dark"
                      className="ui-reroll-buy"
                      disabled={save.gold < SHOP.rerollTokenCost || save.rerollTokens >= SHOP.maxRerollTokens}
                      onClick={onBuyToken}
                    >
                      <img src={CURRENCY_ICONS.rerollTokens.src} alt="" width={14} height={14} className="ui-px" />
                      <span>
                        {save.rerollTokens >= SHOP.maxRerollTokens
                          ? `Max (${save.rerollTokens})`
                          : `+1 (${SHOP.rerollTokenCost}g)`}
                      </span>
                    </UiButton>
                  </div>
                </UiWindow>

                {/* Primary START Button */}
                <UiButton
                  variant="red"
                  className="ui-start-btn"
                  disabled={!ready}
                  onClick={() => {
                    saveSetup(setup);
                    onStart(setup);
                  }}
                >
                  <span className="ui-start-title">START</span>
                  <span className="ui-start-sub">
                    {save.record.runs > 0
                      ? `Best: ${fmtTime(save.record.bestTime)} · ${save.record.wins}/${save.record.runs} Wins`
                      : 'Act I · The Prison (10:00)'}
                  </span>
                </UiButton>

                {/* 4 Sub-Screen Navigation Buttons */}
                <nav className="ui-subnav-row" aria-label="Campfire Navigation">
                  {SUB_NAV_ITEMS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="ui-subnav-btn"
                      onClick={() => setTab(item.id)}
                    >
                      <img src={UI_PACK.frames.squareStates.blueGlow} alt="" aria-hidden="true" className="ui-subnav-frame" />
                      <img src={item.icon} alt="" aria-hidden="true" className="ui-subnav-icon" />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </nav>
              </div>
            )}

            {/* Open Campfire Sub-Nav Footer when no hero is locked in */}
            {!lockedIn && (
              <nav className="ui-subnav-row ui-subnav-open" aria-label="Campfire Navigation">
                {SUB_NAV_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="ui-subnav-btn"
                    onClick={() => setTab(item.id)}
                  >
                    <img src={UI_PACK.frames.squareStates.blueGlow} alt="" aria-hidden="true" className="ui-subnav-frame" />
                    <img src={item.icon} alt="" aria-hidden="true" className="ui-subnav-icon" />
                    <span>{item.label}</span>
                  </button>
                ))}
              </nav>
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
    </div>
  );
};
