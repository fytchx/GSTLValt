import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ABILITIES,
  CLASSES,
  GEAR_SLOTS,
  MOVEMENT,
  RARITY,
  SHOP,
  SLOT_NAMES,
  synergyForPair,
  type ClassId,
  type GearSlot,
  type GearStat,
  type TalentNode,
} from '../data/index';
import type { GearItem } from '../engine/lootAndCraft';
import { equippedItems, type SaveData, type SoulEchoSnapshot } from '../engine/persistence';
import {
  activeEnhancers,
  compareItemStats,
  computeRunStats,
  enhancedValue,
  estimateItemPower,
  gearBonus,
  talentBonus,
  type StatBonus,
} from '../engine/statCalc';
import { AltarTab } from './AltarTab';
import { ArmoryOverlay, type ArmoryActions } from './ArmoryOverlay';
import { CampfireScene } from './CampfireScene';
import { fmtDelta, fmtStat, fmtTime } from './format';
import { classBanner, iconFor } from './icons';
import { GearIcon, UiGlyph } from './OrnateUI';
import { SettingsModal } from './SettingsModal';
import { SkillTreeModal } from './SkillTreeModal';
import {
  UiBadge,
  UiButton,
  UiCard,
  UiDivider,
  UiHeader,
  UiInput,
  UiPanel,
  UiSlot,
  UiTopBar,
  UiWindow,
} from './UiPrimitives';
import { CURRENCY_ICONS, SUB_NAV_ITEMS, UI_PACK } from './uiTheme';
import { MerchantTab } from './MerchantTab';

export interface RunPick {
  classId: ClassId;
  starters: string[];
  /** Chosen specialization (`spec_*`), or none. */
  specId?: string;
  /** Decoupled movement / class ability (`charge`, `blink`, `furyEnrage`, etc.). */
  dashId?: string;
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

export type HubTab = 'hero' | 'armory' | 'altar' | 'merchant' | 'settings';
type ArmorySub = 'gear' | 'forge';
type AltarSub = 'talents' | 'seals' | 'ascendance';

/** Small segmented switch for a tab's sub-screens. */
function SubTabs<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="ui-subtabs" role="tablist">
      {options.map(([id, label]) => (
        <UiButton key={id} variant={id === value ? 'gold' : 'dark'} className="ui-subtab" aria-selected={id === value} onClick={() => onChange(id)}>
          {label}
        </UiButton>
      ))}
    </div>
  );
}

const TAB_TITLE: Record<HubTab, string> = { hero: 'Campfire', armory: 'Armory', altar: 'Altar', merchant: 'Merchant', settings: 'Settings' };

const SAVE_KEY = 'dreadspire.survivors.lastSetup.v1';
const LAST_CLASS_KEY = 'dreadspire.survivors.lastClassId.v1';

export function loadLastSetup(): RunPick {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as RunPick;
      const cls = CLASSES[s.classId];
      if (cls && s.starters?.length >= 1 && s.starters.length <= 2 && s.starters.every((id) => cls.starters.includes(id as never))) {
        if (s.specId && !cls.specs.some((sp) => sp.id === s.specId)) delete s.specId;
        const validMoves = new Set<string>([cls.dash.id, ...cls.specs.map((sp) => sp.dashId)]);
        if (s.dashId && !validMoves.has(s.dashId)) delete s.dashId;
        return s;
      }
    }
    const lastClass = localStorage.getItem(LAST_CLASS_KEY) as ClassId | null;
    if (lastClass && CLASSES[lastClass]) {
      return {
        classId: lastClass,
        starters: CLASSES[lastClass].starters.slice(0, 1),
        specId: CLASSES[lastClass].specs[0]?.id,
        dashId: CLASSES[lastClass].dash.id,
      };
    }
  } catch {
    /* storage blocked: fall through */
  }
  return {
    classId: 'warrior',
    starters: CLASSES.warrior.starters.slice(0, 1),
    specId: CLASSES.warrior.specs[0]?.id,
    dashId: CLASSES.warrior.dash.id,
  };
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

const SLOT_LABELS: Record<GearSlot, string> = SLOT_NAMES;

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
  const [armorySub, setArmorySub] = useState<ArmorySub>('gear');
  const [altarSub, setAltarSub] = useState<AltarSub>('talents');
  const [lockedIn, setLockedIn] = useState<boolean>(false);
  const [infoId, setInfoId] = useState<string | null>(null);
  const [quickSlot, setQuickSlot] = useState<GearSlot | null>(null);
  const [showActModal, setShowActModal] = useState<boolean>(false);
  const [selectedMode, setSelectedMode] = useState<"act1" | "act2" | "act3" | "endless">("act1");
  const drawerTouchY = useRef<number | null>(null);

  const cls = CLASSES[setup.classId];
  const unlockedSpecs = save.unlockedSpecs[setup.classId] ?? [cls.specs[0].id];
  const unlockedMoves = save.unlockedMoves[setup.classId] ?? [cls.dash.id];
  const maxStarters = Math.max(1, Math.min(2, save.starterSlots[setup.classId] ?? 1));

  // Keep setup synchronized with save unlocks & starter slot cap
  useEffect(() => {
    const validStarters = setup.starters.filter((id) => cls.starters.includes(id as never)).slice(0, maxStarters);
    const nextStarters = validStarters.length > 0 ? validStarters : cls.starters.slice(0, 1);
    const nextSpec = setup.specId && unlockedSpecs.includes(setup.specId) ? setup.specId : undefined;
    const nextDash = setup.dashId && unlockedMoves.includes(setup.dashId) ? setup.dashId : unlockedMoves[0] ?? cls.dash.id;
    if (
      nextStarters.length !== setup.starters.length ||
      nextStarters.some((id, idx) => id !== setup.starters[idx]) ||
      nextSpec !== setup.specId ||
      nextDash !== setup.dashId
    ) {
      setSetup((prev) => ({
        ...prev,
        starters: nextStarters,
        specId: nextSpec,
        dashId: nextDash,
      }));
    }
  }, [setup.classId, maxStarters, unlockedSpecs, unlockedMoves]); // eslint-disable-line react-hooks/exhaustive-deps

  const spec = cls.specs.find((sp) => sp.id === setup.specId && unlockedSpecs.includes(sp.id));
  const allClassMoves = useMemo(
    () => Array.from(new Set([cls.dash.id, ...cls.specs.map((sp) => sp.dashId)])),
    [cls],
  );
  const activeMoveId =
    setup.dashId && unlockedMoves.includes(setup.dashId) ? setup.dashId : unlockedMoves[0] ?? cls.dash.id;
  const move = MOVEMENT[activeMoveId as keyof typeof MOVEMENT] ?? MOVEMENT[cls.dash.id];
  const moveInfo = MOVE_INFO[activeMoveId] ?? MOVE_INFO[cls.dash.id];

  const pickClass = (id: ClassId) => {
    if (id === setup.classId) return;
    const nextCls = CLASSES[id];
    const slots = Math.max(1, Math.min(2, save.starterSlots[id] ?? 1));
    const uSpecs = save.unlockedSpecs[id] ?? [nextCls.specs[0].id];
    const uMoves = save.unlockedMoves[id] ?? [nextCls.dash.id];
    const next: RunPick = {
      classId: id,
      starters: nextCls.starters.slice(0, slots),
      specId: uSpecs[0],
      dashId: uMoves[0] ?? nextCls.dash.id,
      seed: setup.seed,
    };
    setSetup(next);
    saveSetup(next);
    setInfoId(null);
    setQuickSlot(null);
  };

  const pickSpec = (id: string) => {
    if (!unlockedSpecs.includes(id)) return;
    if (id === setup.specId) {
      setSetup({ ...setup, specId: undefined });
      return;
    }
    const sp = cls.specs.find((x) => x.id === id);
    if (!sp) return;
    // Spec and Movement Ability are decoupled: only ensure spec's starting ability is included if unlocked
    const lock = sp.startingAbilityId;
    const abilUnlocked = save.unlockedAbilities[setup.classId]?.includes(lock);
    const starters =
      abilUnlocked && !setup.starters.includes(lock)
        ? [lock, ...setup.starters.filter((x) => x !== lock)].slice(0, maxStarters)
        : setup.starters.slice(0, maxStarters);
    setSetup({ ...setup, specId: id, starters });
  };

  const pickMove = (id: string) => {
    if (!unlockedMoves.includes(id)) return;
    setSetup({ ...setup, dashId: id });
  };

  const toggleStarter = (id: string) => {
    if (maxStarters === 1) {
      setSetup({ ...setup, starters: [id] });
      return;
    }
    if (spec && id === spec.startingAbilityId && setup.starters.includes(id)) return;
    const has = setup.starters.includes(id);
    let next = has ? setup.starters.filter((x) => x !== id) : [...setup.starters, id];
    if (next.length === 0) next = [id];
    if (next.length > maxStarters) next = next.slice(next.length - maxStarters);
    setSetup({ ...setup, starters: next });
  };

  const activeStarters = setup.starters.slice(0, maxStarters);
  const ready = activeStarters.length >= 1;
  const syn = activeStarters.length === 2 ? synergyForPair(activeStarters[0], activeStarters[1]) : undefined;
  const leftover = cls.starters.find((id) => !activeStarters.includes(id));

  const effective = useMemo(() => {
    const items = equippedItems(save, setup.classId);
    const stats = computeRunStats(cls, gearBonus(items), talentBonus(setup.classId, save.talents[setup.classId]));
    const enhancers = activeEnhancers(items, setup.classId);
    return { stats, enhancers, items };
  }, [save, setup.classId, cls]);

  // Quick-Swap data for selected gear slot
  const quickSwapData = useMemo(() => {
    if (!quickSlot) return null;
    const slotIdx = GEAR_SLOTS.indexOf(quickSlot);
    const equipped = slotIdx >= 0 ? effective.items[slotIdx] : null;
    const equippedPower = estimateItemPower(equipped);
    const candidates = save.inventory
      .filter((it) => it.slot === quickSlot && it.id !== equipped?.id)
      .map((item) => ({
        item,
        power: estimateItemPower(item),
        deltas: compareItemStats(item, equipped),
      }))
      .sort((a, b) => b.power - a.power)
      .slice(0, 3);
    return { slot: quickSlot, equipped, equippedPower, candidates };
  }, [quickSlot, effective.items, save.inventory]);

  const handleBack = () => {
    if (showActModal) {
      setShowActModal(false);
      return;
    }
    if (quickSlot) {
      setQuickSlot(null);
      return;
    }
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
        title={tab === 'hero' ? (lockedIn ? cls.name : 'Campfire') : TAB_TITLE[tab]}
        onBack={handleBack}
        backLabel={tab === 'hero' ? (lockedIn ? 'Change Hero at Campfire' : 'Return to Title') : 'Return to Campfire'}
        currencies={{
          gold: save.gold,
          talentEssence: save.talentEssence,
          scrap: save.scrap,
          leyEmbers: save.leyEmbers,
        }}
        rightSlot={
          <>
            <button
              type="button"
              className={`ui-topbar-gear${tab === 'settings' ? ' on' : ''}`}
              aria-label="Settings"
              onClick={() => setTab(tab === 'settings' ? 'hero' : 'settings')}
            >
              <img src={UI_PACK.icons.nav.settings} alt="" />
            </button>
            {onDev && (
              <button className="sv-dev-chip sv-dev-chip-inline" onClick={onDev}>
                DEV
              </button>
            )}
          </>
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
                  if (dy > 48 && !quickSlot) setLockedIn(false);
                }}
              >
                <UiWindow variant="default" corners="ornateGoldGem" className="ui-drawer-window">
                  <div
                    className="ui-drawer-handle"
                    onClick={() => {
                      setQuickSlot(null);
                      setLockedIn(false);
                    }}
                    title="Swipe down to change hero"
                  >
                    <span />
                  </div>

                  {/* Class Nameplate + Compact Stats */}
                  <div className="ui-class-banner ui-drawer-nameplate" style={{ backgroundImage: classBanner(setup.classId) }}>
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
                  </div>

                  {/* 8 Equipment Slots (Tap to Quick-Swap Top 3 Stash Items) */}
                  <div className="ui-drawer-gear-row">
                    {GEAR_SLOTS.map((slot, i) => {
                      const it = effective.items[i];
                      const active = quickSlot === slot;
                      return (
                        <UiSlot
                          key={slot}
                          frame={{ type: 'rarity', rarity: it?.rarity ?? null }}
                          size={36}
                          className={active ? 'ui-slot-active' : ''}
                          title={it ? `${it.name} (${SLOT_LABELS[slot]}) — Tap to Quick-Swap` : `Empty ${SLOT_LABELS[slot]} — Tap to Equip`}
                          onClick={() => setQuickSlot(active ? null : slot)}
                        >
                          {it ? (
                            <GearIcon slot={slot} seedKey={it.name} size={22} />
                          ) : (
                            <span className="ui-slot-empty-lbl">{SLOT_LABELS[slot][0]}</span>
                          )}
                        </UiSlot>
                      );
                    })}
                  </div>

                  <UiDivider variant="ornateScroll" />

                  {/* Decoupled Class / Movement Ability Selector */}
                  <div className="ui-move-selector">
                    <div className="ui-move-slots">
                      {allClassMoves.map((mid) => {
                        const unlocked = unlockedMoves.includes(mid);
                        const on = mid === activeMoveId;
                        const mDef = MOVEMENT[mid as keyof typeof MOVEMENT];
                        const img = iconFor(mid);
                        return (
                          <UiSlot
                            key={mid}
                            frame={{ type: 'square', state: on ? 'goldGem' : unlocked ? 'blueGlow' : 'grayDisabled' }}
                            size={38}
                            badge={!unlocked ? 'lock' : on ? 'check' : null}
                            disabled={!unlocked}
                            title={unlocked ? `${mDef?.name ?? mid} (${mDef?.cooldown ?? 0}s)` : 'Locked — Unlock via Talents or Bosses'}
                            onClick={() => pickMove(mid)}
                          >
                            {img ? <img src={img} alt={mDef?.name ?? mid} /> : <span>{(mDef?.name ?? mid)[0]}</span>}
                          </UiSlot>
                        );
                      })}
                    </div>
                    <div className="sv-move-copy">
                      <div className="sv-move-head">
                        <b style={{ color: move.color }}>{move.name}</b>
                        <span className="sv-move-meta">{moveInfo.kind} · {move.cooldown}s</span>
                      </div>
                      <div className="sv-move-desc">{moveInfo.desc}</div>
                    </div>
                  </div>

                  {/* Specializations (1st Unlocked, 2nd & 3rd Locked via Progression) */}
                  <div className="sv-spec-row">
                    {cls.specs.map((sp) => {
                      const ok = unlockedSpecs.includes(sp.id);
                      const on = sp.id === setup.specId;
                      return (
                        <UiButton
                          key={sp.id}
                          variant={on ? 'gold' : 'dark'}
                          className={`ui-spec-btn${on ? ' on' : ''}`}
                          disabled={!ok}
                          onClick={() => pickSpec(sp.id)}
                        >
                          <span className="sv-spec-name">
                            {!ok && <UiBadge kind="lock" size={11} className="ui-inline-lock" />}
                            {sp.name}
                          </span>
                          <span className="sv-spec-asc">{ok ? sp.ascendance.name : 'Locked'}</span>
                        </UiButton>
                      );
                    })}
                  </div>

                  {/* Starter Run Abilities (1 Base -> 2 Unlockable Slots) */}
                  <div className="ui-starter-row">
                    {cls.starters.map((id) => {
                      const a = ABILITIES[id];
                      const unlocked = save.unlockedAbilities[setup.classId].includes(id);
                      const on = unlocked && activeStarters.includes(id);
                      const img = iconFor(id);
                      return (
                        <UiSlot
                          key={id}
                          frame={{ type: 'square', state: on ? 'goldGem' : unlocked ? 'blueGlow' : 'grayDisabled' }}
                          size={44}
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
                    {maxStarters < 2 && (
                      <UiSlot
                        frame={{ type: 'square', state: 'grayDisabled' }}
                        size={44}
                        badge="lock"
                        disabled
                        title="2nd Starter Slot unlocks at 2 Talents or 2 Runs"
                      >
                        <span className="ui-slot-empty-lbl">+1</span>
                      </UiSlot>
                    )}
                    <div className="ui-starter-summary">
                      <div className="ui-starter-cap">
                        Starter Slots: <b>{activeStarters.length}/{maxStarters}</b>
                        {maxStarters < 2 && <span className="ui-slot-unlock-hint"> · 2nd at 2 Talents/Runs</span>}
                      </div>
                      {(() => {
                        const id = infoId && cls.starters.includes(infoId as never) ? infoId : activeStarters[activeStarters.length - 1];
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

                  </div>
                </UiWindow>

                {/* Gear Quick-Swap Popover (Over Drawer) */}
                {quickSwapData && (
                  <div className="ui-quickswap-backdrop" onClick={() => setQuickSlot(null)}>
                    <div onClick={(e) => e.stopPropagation()}>
                      <UiCard variant="ornate" className="ui-quickswap-card">
                        <div className="ui-qs-head">
                          <div>
                            <div className="ui-qs-title">{SLOT_LABELS[quickSwapData.slot]} Quick-Swap</div>
                            <div className="ui-qs-sub">Top 3 Stash Items by Item Power</div>
                          </div>
                          <UiButton variant="close" onClick={() => setQuickSlot(null)} aria-label="Close Quick-Swap" />
                        </div>

                        {/* Currently Equipped */}
                        <div className="ui-qs-equipped">
                          <UiSlot
                            frame={{ type: 'rarity', rarity: quickSwapData.equipped?.rarity ?? null }}
                            size={40}
                          >
                            {quickSwapData.equipped ? (
                              <GearIcon slot={quickSwapData.slot} seedKey={quickSwapData.equipped.name} size={24} />
                            ) : (
                              <span className="ui-slot-empty-lbl">{SLOT_LABELS[quickSwapData.slot][0]}</span>
                            )}
                          </UiSlot>
                          <div className="ui-qs-eq-info">
                            {quickSwapData.equipped ? (
                              <>
                                <div className="ui-qs-item-name" style={{ color: RARITY[quickSwapData.equipped.rarity].color }}>
                                  {quickSwapData.equipped.name}
                                  {quickSwapData.equipped.plus > 0 ? ` +${quickSwapData.equipped.plus}` : ''}
                                  <span className="ui-qs-pwr"> · Pwr {quickSwapData.equippedPower}</span>
                                </div>
                                <div className="ui-qs-stats-line">
                                  {quickSwapData.equipped.stats
                                    .slice(0, 3)
                                    .map((st) => fmtStat(st.stat, enhancedValue(st.value, quickSwapData.equipped!.plus)))
                                    .join(' · ')}
                                </div>
                              </>
                            ) : (
                              <div className="ui-qs-empty">Empty Slot (Power 0)</div>
                            )}
                          </div>
                        </div>

                        <UiDivider variant="ironBar" />

                        {/* Top 3 Stash Candidates */}
                        <div className="ui-qs-list">
                          {quickSwapData.candidates.length === 0 ? (
                            <div className="ui-qs-none">
                              No other {SLOT_LABELS[quickSwapData.slot]} items in your stash.
                            </div>
                          ) : (
                            quickSwapData.candidates.map(({ item, power, deltas }: {
                              item: GearItem;
                              power: number;
                              deltas: { stat: keyof StatBonus; delta: number }[];
                            }) => {
                              const pDiff = power - quickSwapData.equippedPower;
                              return (
                                <div key={item.id} className="ui-qs-row">
                                  <UiSlot frame={{ type: 'rarity', rarity: item.rarity }} size={38}>
                                    <GearIcon slot={item.slot} seedKey={item.name} size={22} />
                                  </UiSlot>
                                  <div className="ui-qs-row-info">
                                    <div className="ui-qs-item-name" style={{ color: RARITY[item.rarity].color }}>
                                      {item.name}{item.plus > 0 ? ` +${item.plus}` : ''}
                                      <span className={`ui-qs-pdiff ${pDiff >= 0 ? 'pos' : 'neg'}`}>
                                        {' '}Pwr {power} ({pDiff >= 0 ? `+${pDiff}` : pDiff})
                                      </span>
                                    </div>
                                    <div className="ui-qs-deltas">
                                      {deltas.slice(0, 3).map(({ stat, delta }) => (
                                        <span key={stat} className={delta >= 0 ? 'pos' : 'neg'}>
                                          {fmtDelta(stat as GearStat, delta)}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                  <UiButton
                                    variant="gold"
                                    className="ui-qs-equip-btn"
                                    onClick={() => {
                                      armory.equip(setup.classId, item);
                                      setQuickSlot(null);
                                    }}
                                  >
                                    {quickSwapData.equipped ? 'Swap' : 'Equip'}
                                  </UiButton>
                                </div>
                              );
                            })
                          )}
                        </div>

                        <div className="ui-qs-foot">
                          <UiButton
                            variant="dark"
                            className="ui-qs-armory-btn"
                            onClick={() => {
                              setQuickSlot(null);
                              setTab('armory');
                            }}
                          >
                            Open Full Armory
                          </UiButton>
                        </div>
                      </UiCard>
                    </div>
                  </div>
                )}


                {/* Act / Mode Selection Modal */}
                {showActModal && (
                  <div className="ui-quickswap-backdrop" onClick={() => setShowActModal(false)}>
                    <div onClick={(e) => e.stopPropagation()}>
                      <UiCard variant="ornate" className="ui-act-modal-card">
                        <div className="ui-qs-head">
                          <UiHeader variant="goldGlow" className="ui-subscreen-banner">Select Descent</UiHeader>
                          <UiButton variant="close" onClick={() => setShowActModal(false)} aria-label="Close" />
                        </div>

                        <div className="ui-act-list">
                          {[
                            { id: 'act1' as const, title: 'Act I · The Prison', sub: '10:00 Descent · Boss: The Warden', unlocked: true },
                            { id: 'act2' as const, title: 'Act II · The Ley-Cistern', sub: 'Locked — Coming Soon', unlocked: false },
                            { id: 'act3' as const, title: 'Act III · Dreadspire Core', sub: 'Locked — Clear Act II', unlocked: false },
                            { id: 'endless' as const, title: 'Endless Mode', sub: 'Locked — Clear Act III', unlocked: false },
                          ].map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              disabled={!m.unlocked}
                              className={`ui-act-option${selectedMode === m.id ? ' selected' : ''}${!m.unlocked ? ' locked' : ''}`}
                              onClick={() => m.unlocked && setSelectedMode(m.id)}
                            >
                              <div>
                                <div className="ui-act-opt-title">{m.title}</div>
                                <div className="ui-act-opt-sub">{m.sub}</div>
                              </div>
                              <UiBadge kind={m.unlocked ? (selectedMode === m.id ? 'check' : 'star') : 'lock'} size={18} />
                            </button>
                          ))}
                        </div>

                        <UiDivider variant="ironBar" />

                        <UiInput
                          type="text"
                          maxLength={16}
                          placeholder="Optional Run Seed (e.g. LEY-94K)"
                          value={setup.seed ?? ''}
                          onChange={(e) => setSetup({ ...setup, seed: e.target.value.toUpperCase() })}
                        />

                        <UiButton
                          variant="red"
                          className="ui-begin-descent-btn ui-btn-start-art"
                          onClick={() => {
                            const finalPick: RunPick = {
                              ...setup,
                              starters: activeStarters,
                              dashId: activeMoveId,
                            };
                            saveSetup(finalPick);
                            setShowActModal(false);
                            onStart(finalPick);
                          }}
                        >
                          BEGIN DESCENT
                        </UiButton>
                      </UiCard>
                    </div>
                  </div>
                )}

                {/* Primary START Button -> Opens Act / Mode Selection Modal */}
                <UiButton
                  variant="gold"
                  className="ui-start-btn"
                  disabled={!ready}
                  onClick={() => setShowActModal(true)}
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
            <SubTabs value={armorySub} options={[['gear', 'Gear'], ['forge', 'Forge']]} onChange={setArmorySub} />
            <ArmoryOverlay
              embedded
              mode={armorySub}
              save={save}
              classId={setup.classId}
              onSelectClass={pickClass}
              actions={armory}
            />
          </div>
        )}

        {tab === 'altar' && (
          <div className="sv-hub-view sv-enter-anim" key="tab-altar">
            <SubTabs value={altarSub} options={[['talents', 'Talents'], ['seals', 'Seals'], ['ascendance', 'Ascendance']]} onChange={setAltarSub} />
            {altarSub === 'talents' && (
              <SkillTreeModal
                embedded
                save={save}
                classId={setup.classId}
                onSelectClass={pickClass}
                onRank={(n) => onRankTalent(setup.classId, n)}
                onReset={() => onRefundTalents(setup.classId)}
              />
            )}
            {altarSub === 'seals' && <AltarTab save={save} onOffer={onOfferAltar} />}
            {altarSub === 'ascendance' && (
              <UiWindow variant="default" corners="ornateGoldGem" className="ui-subscreen-win">
                <UiHeader variant="bronze" className="ui-subscreen-banner">Ascendance · {cls.name}</UiHeader>
                <div className="ui-subscreen-sub">Each specialization charges its own Ascendance from kills during a run.</div>
                {cls.specs.map((sp) => {
                  const ok = save.unlockedSpecs[setup.classId].includes(sp.id);
                  return (
                    <UiCard key={sp.id} variant="medium" className={`ui-asc-card${ok ? '' : ' locked'}`}>
                      <div className="ui-asc-head">
                        <b>{sp.ascendance.name}</b>
                        <span>{sp.name}{ok ? '' : ' · Locked'}</span>
                      </div>
                      <div className="ui-asc-desc">{sp.ascendance.description}</div>
                      <div className="ui-asc-meta">
                        {sp.ascendance.duration}s · charges from {sp.ascendance.charge.amount} {sp.ascendance.charge.source}
                      </div>
                    </UiCard>
                  );
                })}
              </UiWindow>
            )}
          </div>
        )}

        {tab === 'merchant' && (
          <div className="sv-hub-view sv-enter-anim" key="tab-merchant">
            <MerchantTab save={save} classId={setup.classId} buyCache={armory.buyCache} onBuyToken={onBuyToken} />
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
