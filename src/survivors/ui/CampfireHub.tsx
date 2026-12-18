import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ABILITIES,
  CLASS_ORDER,
  CLASSES,
  CLASS_UNLOCK_MILESTONES,
  GEAR_SLOTS,
  MOVEMENT,
  RARITY,
  SHOP,
  SLOT_NAMES,
  type ClassId,
  type GearSlot,
  type GearStat,
  type SpecTalentNode,
} from '../data/index';
import { unlockLevelFor } from '../data/classes';
import { classXpProgress } from '../data/altar';
import type { GearItem } from '../engine/lootAndCraft';
import { activeSpecIds, activeSpecTalentNodes, canEquip, equippedItems, type SaveData, type SoulEchoSnapshot } from '../engine/persistence';
import { specSynergyFor } from '../data/specSynergies';
import {
  activeEnhancers,
  compareItemStats,
  computeRunStats,
  enhancedValue,
  estimateItemPower,
  gearBonus,
  specHookStatBonus,
  specTalentBonus,
  type StatBonus,
} from '../engine/statCalc';
import { AltarTab } from './AltarTab';
import { ArmoryOverlay, type ArmoryActions } from './ArmoryOverlay';
import { CampfireLiveScene } from './CampfireLiveScene';
import { ClassSelectorBar } from './ClassSelectorBar';
import { DEV_MENU } from './DevMenu';
import { fmtDelta, fmtStat, fmtTime } from './format';
import { classBanner, iconFor } from './icons';
import { GearIcon, UiGlyph } from './OrnateUI';
import { SettingsModal } from './SettingsModal';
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
import { TalentsV2 } from './TalentsV2';
import { V2Button, V2Frame, V2IconButton, V2ItemSquare, V2Popover, V2Sheet, V2Tabs } from './V2';

export interface RunPick {
  classId: ClassId;
  starters: string[];
  /** Primary spec (`spec_*`): mirrors specIds[0]. */
  specId?: string;
  /** Spec selection order, most recent last (SAVE_VERSION 4). The run uses the
   *  last one, or the last two with Spec Synergy. */
  specIds?: string[];
  /** Decoupled movement / class ability (`charge`, `blink`, `furyEnrage`, etc.). */
  dashId?: string;
  /** Optional manual seed code (e.g. LEY-94K). */
  seed?: string;
  /** Endless Descent (unlocks after the first Warden kill). */
  endless?: boolean;
}

/** Everything a run needs: the pick plus gear/talent bonuses from the save. */
export interface RunSetup extends RunPick {
  bonuses: Partial<StatBonus>[];
  enhancers: string[];
  rerollTokens: number;
  unlockedAbilities?: string[];
  specTalents?: SpecTalentNode[];
  /** Equipped weapon's name: picks the weapon sprite drawn in the hero's hand. */
  weaponName?: string;
  /** Optional snapshot from the last run for Soul-Echo encounters. */
  lastEcho?: SoulEchoSnapshot;
}

export type HubTab = 'hero' | 'armory' | 'altar' | 'merchant' | 'settings';
type ArmorySub = 'gear' | 'forge';

const TAB_TITLE: Record<HubTab, string> = { hero: 'Campfire', armory: 'Armory', altar: 'Altar', merchant: 'Merchant', settings: 'Settings' };

const SAVE_KEY = 'dreadspire.survivors.lastSetup.v1';
const LAST_CLASS_KEY = 'dreadspire.survivors.lastClassId.v1';

export function loadLastSetup(): RunPick {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as RunPick;
      const cls = CLASSES[s.classId];
      if (cls) {
        if (!Array.isArray(s.starters)) s.starters = cls.starters.slice(0, 1);
        if (s.specId && !cls.specs.some((sp) => sp.id === s.specId)) delete s.specId;
        s.specIds = (Array.isArray(s.specIds) ? s.specIds : s.specId ? [s.specId] : []).filter((id) => cls.specs.some((sp) => sp.id === id));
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
  disengage: { kind: 'Manual Dash', desc: 'Leap backward ~200 px with brief invulnerability to escape danger.' },
  packRush: { kind: 'Utility', desc: 'Surge forward with your pack: +30% Move Speed for 2s.' },
  trapRoll: { kind: 'Manual Dash', desc: 'Invulnerable tumble that drops an armed Snare Trap at your destination.' },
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
  onRankTalent: (classId: ClassId, node: SpecTalentNode) => void;
  onRefundTalents: (specId: string) => void;
  onOfferAltar: (sealId: string) => void;
  onBuyToken: () => void;
  onClaimDaily: (questId: string) => void;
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
  onClaimDaily,
  onDev,
}) => {
  const [setup, setSetup] = useState<RunPick>(loadLastSetup);
  const [tab, setTab] = useState<HubTab>(initialTab);
  const [armorySub, setArmorySub] = useState<ArmorySub>('gear');
  const [lockedIn, setLockedIn] = useState<boolean>(false);
  const kitRef = React.useRef<HTMLDivElement>(null);
  const [showSettings, setShowSettings] = useState<boolean>(initialTab === 'settings');
  const [quickSlot, setQuickSlot] = useState<GearSlot | null>(null);
  const [showActModal, setShowActModal] = useState<boolean>(false);
  const [selectedMode, setSelectedMode] = useState<"act1" | "act2" | "act3" | "endless">("act1");

  const cls = CLASSES[setup.classId];
  const unlockedSpecs = save.unlockedSpecs[setup.classId] ?? [];
  const unlockedMoves = save.unlockedMoves[setup.classId] ?? [cls.dash.id];
  const synergyOpen = !!save.synergyUnlocked?.[setup.classId];
  const activeSpecs = activeSpecIds(save, setup.classId, setup.specIds ?? (setup.specId ? [setup.specId] : undefined));

  // Keep the manual ability valid for this class's unlocks
  useEffect(() => {
    const nextDash = setup.dashId && unlockedMoves.includes(setup.dashId) ? setup.dashId : cls.dash.id;
    if (nextDash !== setup.dashId) setSetup((prev) => ({ ...prev, dashId: nextDash }));
  }, [setup.classId, unlockedMoves]); // eslint-disable-line react-hooks/exhaustive-deps

  const spec = cls.specs.find((sp) => sp.id === activeSpecs[activeSpecs.length - 1]);
  const specSyn = activeSpecs.length === 2 ? specSynergyFor(activeSpecs[0], activeSpecs[1]) : undefined;
  const [specInfo, setSpecInfo] = useState<string | null>(null);
  const [showRecords, setShowRecords] = useState(false);
  const [showSkillTree, setShowSkillTree] = useState(false);
  const allClassMoves = useMemo(
    // the base dash is the manual ability only until the first one unlocks (Lv 5)
    () => Array.from(new Set([cls.dash.id, ...cls.specs.map((sp) => sp.dashId)])),
    [cls, unlockedMoves],
  );
  const activeMoveId =
    setup.dashId && unlockedMoves.includes(setup.dashId) ? setup.dashId : unlockedMoves[0] ?? cls.dash.id;
  const move = MOVEMENT[activeMoveId as keyof typeof MOVEMENT] ?? MOVEMENT[cls.dash.id];
  const moveInfo = MOVE_INFO[activeMoveId] ?? MOVE_INFO[cls.dash.id] ?? { kind: 'Manual Ability', desc: move.name };

  const pickClass = (id: ClassId) => {
    if (id === setup.classId) return;
    const nextCls = CLASSES[id];
    const specIds = activeSpecIds(save, id, undefined);
    const next: RunPick = {
      classId: id,
      starters: nextCls.starters.slice(0, 1),
      specIds,
      specId: specIds[0],
      dashId: nextCls.dash.id,
      seed: setup.seed,
    };
    setSetup(next);
    saveSetup(next);
    setSpecInfo(null);
    setQuickSlot(null);
  };

  /** Tap a spec: it becomes active. With Spec Synergy the last two picked are active. */
  const pickSpec = (id: string) => {
    if (!unlockedSpecs.includes(id)) return;
    setSpecInfo(id);
    const prev = activeSpecs.filter((x) => x !== id);
    const specIds = synergyOpen ? [...prev, id].slice(-2) : [id];
    const next = { ...setup, specIds, specId: specIds[0] };
    setSetup(next);
    saveSetup(next);
  };

  const pickMove = (id: string) => {
    if (!unlockedMoves.includes(id)) return;
    setSetup({ ...setup, dashId: id });
  };

  const ready = activeSpecs.length >= 1;

  const effective = useMemo(() => {
    const items = equippedItems(save, setup.classId).map((i) => (i && canEquip(save, setup.classId, i) ? i : null));
    const specBonuses = activeSpecs.map((sid) => {
      const sp = cls.specs.find((x) => x.id === sid);
      return sp ? specHookStatBonus(sp.passiveHooks) : {};
    });
    const treeBonus = specTalentBonus(activeSpecTalentNodes(save, activeSpecs));
    const synBonus = activeSpecs.length === 2 ? specSynergyFor(activeSpecs[0], activeSpecs[1])?.statBonuses ?? {} : {};
    const stats = computeRunStats(cls, gearBonus(items), treeBonus, ...specBonuses, synBonus);
    const enhancers = activeEnhancers(items, setup.classId);
    return { stats, enhancers, items };
  }, [save, setup.classId, activeSpecs.join(','), cls]); // eslint-disable-line react-hooks/exhaustive-deps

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

  const bgClass =
    tab === 'armory'
      ? armorySub === 'forge'
        ? 'v2-bg-forge'
        : 'v2-bg-reliquary'
      : tab === 'altar'
        ? 'v2-bg-altar'
        : tab === 'merchant'
          ? 'v2-bg-merchant'
          : 'v2-bg-campfire';

  const dock: { id: HubTab; label: string; icon: string }[] = [
    { id: 'hero', label: 'Campfire', icon: UI_PACK.ornaments.wallDecor.torchBlueFlame },
    ...SUB_NAV_ITEMS.map((n) => ({ id: n.id as HubTab, label: n.label, icon: n.icon })),
  ];

  const xpProg = classXpProgress(save.classXp[setup.classId] ?? 0);
  const rec = save.classRecords[setup.classId] ?? { runs: 0, wins: 0, bestTime: 0, bestScore: 0, bestEndlessTime: 0 };
  const pctS = (v: number) => `${Math.round(v * 100)}%`;
  const st = effective.stats;
  const cardStats: [string, string, string][] = [
    ['maxHp', 'HP', `${Math.round(st.maxHp)}`],
    ['armor', 'Armor', `${st.armor} (${pctS(st.armorDr)})`],
    ['attackSpeed', 'Atk Spd', pctS(st.attackSpeed)],
    ['haste', 'Haste', pctS(st.haste)],
    ['crit', 'Crit', pctS(st.crit)],
    ['mastery', 'Mastery', pctS(st.mastery)],
    ['moveSpeed', 'Move', pctS(st.speed / cls.speed - 1)],
    ['multicast', 'Multi', pctS(st.multicast)],
  ];
  const specLockText = (sid: string) => {
    const lv = unlockLevelFor(cls, sid);
    return lv ? `Class Lv ${lv}` : 'Locked';
  };

  return (
    <div className={`sv-screen sv-hub v2-hub ${bgClass}${tab === "hero" || tab === "settings" ? " cf-live-hub" : ""}`}>
      <UiTopBar
        title={TAB_TITLE[tab === 'settings' ? 'hero' : tab]}
        onBack={handleBack}
        backLabel={tab === 'hero' ? 'Return to Title' : 'Return to Campfire'}
        currencies={{
          gold: save.gold,
          scrap: save.scrap,
          leyGems: save.leyGems,
        }}
        rightSlot={
          <>
            <button
              type="button"
              className={`ui-topbar-gear${showSettings ? ' on' : ''}`}
              aria-label="Settings"
              onClick={() => setShowSettings(true)}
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

      <main className={tab === 'hero' || tab === 'settings' ? 'cf-live-main' : 'v2-body'}>
        {(tab === 'hero' || tab === 'settings') && (
          <CampfireLiveScene
            selectedClass={setup.classId}
            classXp={save.classXp}
            onSelectClass={pickClass}
            onLockIn={(id) => {
              if (id !== setup.classId) pickClass(id);
              setLockedIn(true);
            }}
            onStation={(station) => {
              if (station === 'portal') setShowActModal(true);
              else if (station === 'merchant') setTab('merchant');
              else if (station === 'forge') {
                setArmorySub('forge');
                setTab('armory');
              } else if (station === 'altar') setTab('altar');
            }}
          />
        )}

        {tab === 'armory' && (
          <div className="v2-view sv-enter-anim" key="tab-armory">
            <V2Tabs value={armorySub} options={[['gear', 'Gear', '/assets/ui-pixel/icon_gear.png'], ['forge', 'Forge', '/assets/ui-pixel/icon_forge.png']]} onChange={setArmorySub} />
            <ArmoryOverlay embedded mode={armorySub} save={save} classId={setup.classId} specIds={activeSpecs} onSelectClass={pickClass} actions={armory} />
          </div>
        )}

        {tab === 'altar' && (
          <div className="v2-view sv-enter-anim" key="tab-altar">
            <V2Frame frame="frame_window_thin" className="v2-window v2-seals">
              <AltarTab save={save} onOffer={onOfferAltar} />
            </V2Frame>
          </div>
        )}

        {tab === 'merchant' && (
          <div className="v2-view sv-enter-anim" key="tab-merchant">
            <MerchantTab save={save} classId={setup.classId} buyCache={armory.buyCache} onBuyToken={onBuyToken} onClaimDaily={onClaimDaily} />
          </div>
        )}
      </main>

      {tab !== "hero" && tab !== "settings" && (
      <nav className="v2-dock v2-dock-strip" aria-label="Campfire stations">
        {dock.map((d) => {
          const on = d.id === tab;
          return (
            <button key={d.id} type="button" className={`v2-dock-btn${on ? ' on' : ''}`} onClick={() => setTab(d.id)}>
              <img src={d.icon} alt="" aria-hidden="true" />
              <span>{d.label}</span>
            </button>
          );
        })}
      </nav>
      )}

      {lockedIn && (tab === "hero" || tab === "settings") && (
        <div className="cf-loadout-backdrop" onClick={() => setLockedIn(false)}>
          <div className="cf-loadout-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="cf-loadout-head">
              <span className="v2-sheet-lbl" style={{ margin: 0, color: cls.color }}>{cls.name} Loadout</span>
              <V2IconButton className="v2-pop-close" glyph="✕" aria-label="Close Loadout" onClick={() => setLockedIn(false)} />
            </div>
            <V2Frame frame="frame_window_thin" className="mn-camp-kit">
              <div className="mn-class-meta">
                <div className="mn-class-head">
                  <b style={{ color: cls.color }}>{cls.name}</b>
                  <span className="mn-class-sub">{specSyn ? specSyn.name : spec ? `${spec.name} · ${cls.title}` : cls.title}</span>
                  <span className="mn-class-lv">Lv {xpProg.level}</span>
                </div>
                <div className="v2-cc-xp" title={`${xpProg.current} / ${xpProg.needed} Class XP`}>
                  <i style={{ width: `${Math.round(xpProg.pct * 100)}%` }} />
                  <span>
                    Lv {xpProg.level} · {xpProg.current}/{xpProg.needed} XP
                  </span>
                </div>
              </div>
              <div className="mn-camp-scroll" ref={kitRef}>
                <div className="v2-sheet-lbl mn-lbl-row">
                  <span>Specialization · {synergyOpen ? 'Synergy: last 2 picked' : 'pick 1'}</span>
                  <span className="mn-lbl-actions">
                    <button type="button" className="mn-tree-btn" onClick={() => setShowSkillTree(true)}>
                      <img src="/assets/ui-pixel/icon_talents.png" alt="" aria-hidden="true" />
                      <span>Skill Tree{Object.values(save.talents[setup.classId] ?? {}).reduce((a, b) => a + b, 0) > 0 ? ` (${Object.values(save.talents[setup.classId] ?? {}).reduce((a, b) => a + b, 0)})` : ''}</span>
                    </button>
                    <button type="button" className="mn-rec-btn" onClick={() => setShowRecords(true)}>Records &amp; Stats</button>
                  </span>
                </div>
                <div className="sv-spec-row">
                  {cls.specs.map((sp) => {
                    const ok = unlockedSpecs.includes(sp.id);
                    const on = activeSpecs.includes(sp.id);
                    const art = iconFor('specart_' + sp.id.slice(5));
                    const info = specInfo === sp.id;
                    return (
                      <div key={sp.id} className={`mn-spec-wrap${info ? ' info' : ''}`}>
                        <UiButton
                          variant={on ? 'gold' : 'dark'}
                          className={`ui-spec-btn mn-spec${on ? ' on' : ''}${ok ? '' : ' locked'}${art ? ' has-art' : ''}`}
                          style={art ? { backgroundImage: `url(${art})` } : undefined}
                          disabled={!ok}
                          onClick={() => pickSpec(sp.id)}
                        >
                          <span className="sv-spec-name">
                            {!ok ? <UiBadge kind="lock" size={11} className="ui-inline-lock" /> : iconFor(sp.id) && !art ? <img className="mn-spec-emb" src={iconFor(sp.id)!} alt="" /> : null}
                            {sp.name}
                          </span>
                          <span className="sv-spec-asc">{ok ? ABILITIES[sp.startingAbilityId]?.name ?? '' : specLockText(sp.id)}</span>
                        </UiButton>
                        {ok && (
                          <button type="button" className="mn-spec-tab" aria-label={`${sp.name} details`} onClick={() => setSpecInfo(info ? null : sp.id)}>
                            i
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                {(() => {
                  const sp = cls.specs.find((x) => x.id === (specInfo ?? spec?.id));
                  if (!sp) return null;
                  const st = ABILITIES[sp.startingAbilityId];
                  return (
                    <div className="mn-spec-info">
                      <div className="mn-spec-info-h">
                        <b>{sp.name}</b>
                        {activeSpecs.includes(sp.id) ? <span className="mn-spec-on">Active</span> : null}
                      </div>
                      <div><span className="mn-k">Bonus</span> {sp.passiveDescription}</div>
                      {st && (
                        <div>
                          <span className="mn-k">Starter</span> <b style={{ color: st.color }}>{st.name}</b>: {st.description}
                        </div>
                      )}
                    </div>
                  );
                })()}
                {synergyOpen && (
                  <div className={`mn-syn${specSyn ? ' on' : ''}`} style={specSyn ? { borderColor: specSyn.color } : undefined}>
                    {specSyn ? (
                      <>
                        <div className="mn-syn-h">
                          <span className="mn-k">Synergy</span> <b style={{ color: specSyn.color }}>{specSyn.name}</b>
                        </div>
                        <div>{specSyn.description}</div>
                      </>
                    ) : (
                      <div>Pick a second spec to awaken a Synergy.</div>
                    )}
                  </div>
                )}
                {!synergyOpen && unlockedSpecs.length >= 2 && (
                  <div className="mn-syn-hint">Spec Synergy at class Lv 25: run two specs at once.</div>
                )}

                <div className="v2-sheet-lbl">
                  Manual Class Ability · pick 1 (Lv {CLASS_UNLOCK_MILESTONES.filter((m) => m.kind === 'manual').map((m) => m.level).join(' / ')})
                </div>
                <div className="ui-move-selector">
                  <div className="ui-move-slots">
                    {allClassMoves.map((mid) => {
                      const unlocked = unlockedMoves.includes(mid);
                      const on = mid === activeMoveId;
                      const mDef = MOVEMENT[mid as keyof typeof MOVEMENT];
                      const img = iconFor(mid);
                      return (
                        <V2ItemSquare
                          key={mid}
                          rarity={on ? 'legendary' : unlocked ? 'rare' : null}
                          selected={on}
                          check={on}
                          badge={!unlocked ? '🔒' : undefined}
                          title={unlocked ? `${mDef?.name ?? mid} (${mDef?.cooldown ?? 0}s)` : `Unlocks at class Lv ${unlockLevelFor(cls, mid) ?? '?'}`}
                          onClick={unlocked ? () => pickMove(mid) : undefined}
                        >
                          {img ? <img src={img} alt={mDef?.name ?? mid} style={!unlocked ? { opacity: 0.45 } : undefined} /> : <span>{(mDef?.name ?? mid)[0]}</span>}
                        </V2ItemSquare>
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

                {DEV_MENU && (
                  <>
                    <div className="v2-sheet-lbl">Run Seed</div>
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
                  </>
                )}
              </div>
            </V2Frame>
            <div className="cf-loadout-actions">
              <V2Button size="wide" tone="gold" disabled={!ready} onClick={() => { setLockedIn(false); setShowActModal(true); }}>DESCENT PORTAL</V2Button>
            </div>
          </div>
        </div>
      )}

      <V2Sheet open={showSettings} onClose={() => setShowSettings(false)} title="Settings">
        <SettingsModal embedded />
      </V2Sheet>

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
    
      <V2Popover open={showSkillTree} onClose={() => setShowSkillTree(false)} className="v2-tree-pop">
        <div className="v2-pop-head">
          <div className="v2-pop-name" style={{ color: cls.color }}>
            {cls.name} · Spec Tree
          </div>
          <span className="mn-class-lv" style={{ marginLeft: 'auto', marginRight: 6 }}>Lv {xpProg.level}</span>
          <V2IconButton className="v2-pop-close" glyph="✕" aria-label="Close" onClick={() => setShowSkillTree(false)} />
        </div>
        <TalentsV2
          embedded
          save={save}
          classId={setup.classId}
          activeSpecIds={activeSpecs}
          onSelect={(n) => onRankTalent(setup.classId, n)}
          onResetSpec={(specId) => onRefundTalents(specId)}
        />
      </V2Popover>

    {showRecords && (
      <div className="ui-quickswap-backdrop" onClick={() => setShowRecords(false)}>
        <div onClick={(e) => e.stopPropagation()}>
          <UiCard variant="ornate" className="ui-act-modal-card mn-rec-card">
            <div className="ui-qs-head">
              <UiHeader variant="goldGlow" className="ui-subscreen-banner">{cls.name} · Records</UiHeader>
              <UiButton variant="close" onClick={() => setShowRecords(false)} aria-label="Close" />
            </div>
            <div className="mn-camp-stats">
              <div className="v2-cc-records">
                <span>Runs <b>{rec.runs}</b></span>
                <span>Wins <b>{rec.wins}</b></span>
                <span>Best <b>{fmtTime(rec.bestTime)}</b></span>
                <span>Score <b>{rec.bestScore.toLocaleString()}</b></span>
              </div>
              <div className="v2-sheet-lbl">Stats with this loadout</div>
              <div className="v2-cc-stats">
                {cardStats.map(([k, label, val]) => (
                  <span key={label}>
                    <UiGlyph name={k} size={11} /> {label} <b>{val}</b>
                  </span>
                ))}
              </div>
            </div>
          </UiCard>
        </div>
      </div>
    )}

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
                {
                  id: 'endless' as const,
                  title: 'Endless Descent',
                  sub: save.record.wins > 0 ? 'Act I past 10:00 · elites every 1:30 · +1 Ley Gem per 3:00' : 'Locked — Slay the Warden',
                  unlocked: save.record.wins > 0,
                },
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

            {DEV_MENU && (
              <>
                <UiDivider variant="ironBar" />
                <UiInput
                  type="text"
                  maxLength={16}
                  placeholder="Optional Run Seed (e.g. LEY-94K)"
                  value={setup.seed ?? ''}
                  onChange={(e) => setSetup({ ...setup, seed: e.target.value.toUpperCase() })}
                />
              </>
            )}

            <V2Button
              size="wide"
              tone="gold"
              className="v2-begin-btn"
              onClick={() => {
                const finalPick: RunPick = {
                  ...setup,
                  specIds: activeSpecs,
                  specId: activeSpecs[0],
                  dashId: activeMoveId,
                  endless: selectedMode === 'endless',
                };
                saveSetup(finalPick);
                setShowActModal(false);
                onStart(finalPick);
              }}
            >
              BEGIN DESCENT
            </V2Button>
          </UiCard>
        </div>
      </div>
    )}

    </div>
  );
};
