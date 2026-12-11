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
import { CLASS_UNLOCK_MILESTONES, unlockLevelFor } from '../data/classes';
import { classXpProgress } from '../data/altar';
import type { GearItem } from '../engine/lootAndCraft';
import { canEquip, equippedItems, type SaveData, type SoulEchoSnapshot } from '../engine/persistence';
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
import { CampfireShowcase } from './CampfireScene';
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
import { HeroNameplate, TalentsV2 } from './TalentsV2';
import { V2Button, V2Frame, V2ItemSquare, V2Sheet, V2Tabs } from './V2';

export interface RunPick {
  classId: ClassId;
  starters: string[];
  /** Chosen specialization (`spec_*`), or none. */
  specId?: string;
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
  /** Equipped weapon's name: picks the weapon sprite drawn in the hero's hand. */
  weaponName?: string;
  /** Optional snapshot from the last run for Soul-Echo encounters. */
  lastEcho?: SoulEchoSnapshot;
}

export type HubTab = 'hero' | 'armory' | 'altar' | 'merchant' | 'settings';
type ArmorySub = 'gear' | 'forge';
type AltarSub = 'talents' | 'seals';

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
  const [altarSub, setAltarSub] = useState<AltarSub>('talents');
  const [lockedIn, setLockedIn] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(initialTab === 'settings');
  const [infoId, setInfoId] = useState<string | null>(null);
  const [quickSlot, setQuickSlot] = useState<GearSlot | null>(null);
  const [showActModal, setShowActModal] = useState<boolean>(false);
  const [selectedMode, setSelectedMode] = useState<"act1" | "act2" | "act3" | "endless">("act1");

  const cls = CLASSES[setup.classId];
  const unlockedSpecs = save.unlockedSpecs[setup.classId] ?? [];
  const unlockedMoves = save.unlockedMoves[setup.classId] ?? [cls.dash.id];
  const maxStarters = Math.max(1, Math.min(3, save.starterSlots[setup.classId] ?? 1));

  // Keep setup synchronized with save unlocks & starter slot cap
  useEffect(() => {
    // One starting slot (Lv 0 default): the class's first starter, chosen automatically.
    const unlockedA = save.unlockedAbilities[setup.classId] ?? [];
    const validStarters =
      maxStarters === 1
        ? [cls.starters[0]]
        : setup.starters.filter((id) => cls.starters.includes(id as never) && (id === cls.starters[0] || unlockedA.includes(id))).slice(0, maxStarters);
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
    // the base dash is the manual ability only until the first one unlocks (Lv 5)
    () => Array.from(new Set([...(unlockedMoves.includes(cls.dash.id) ? [cls.dash.id] : []), ...cls.specs.map((sp) => sp.dashId)])),
    [cls, unlockedMoves],
  );
  const activeMoveId =
    setup.dashId && unlockedMoves.includes(setup.dashId) ? setup.dashId : unlockedMoves[0] ?? cls.dash.id;
  const move = MOVEMENT[activeMoveId as keyof typeof MOVEMENT] ?? MOVEMENT[cls.dash.id];
  const moveInfo = MOVE_INFO[activeMoveId] ?? MOVE_INFO[cls.dash.id];

  const pickClass = (id: ClassId) => {
    if (id === setup.classId) return;
    const nextCls = CLASSES[id];
    const slots = Math.max(1, Math.min(3, save.starterSlots[id] ?? 1));
    const uSpecs = save.unlockedSpecs[id] ?? [];
    const uMoves = save.unlockedMoves[id] ?? [nextCls.dash.id];
    const next: RunPick = {
      classId: id,
      starters: nextCls.starters.slice(0, 1).concat(slots > 1 ? nextCls.starters.slice(1, slots).filter((x) => (save.unlockedAbilities[id] ?? []).includes(x)) : []),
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
    // Spec, manual ability and starters are independent picks (SAVE_VERSION 3).
    setSetup({ ...setup, specId: id });
  };

  const pickMove = (id: string) => {
    if (!unlockedMoves.includes(id)) return;
    setSetup({ ...setup, dashId: id });
  };

  const toggleStarter = (id: string) => {
    // One slot: the first starter is locked in automatically.
    if (maxStarters === 1) return;
    if (id !== cls.starters[0] && !(save.unlockedAbilities[setup.classId] ?? []).includes(id)) return;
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
    const items = equippedItems(save, setup.classId).map((i) => (i && canEquip(save, setup.classId, i) ? i : null));
    const specBonus = cls.specs.find((sp) => sp.id === setup.specId)?.passiveHooks.statBonuses ?? {};
    const stats = computeRunStats(cls, gearBonus(items), talentBonus(setup.classId, save.talents[setup.classId]), specBonus);
    const enhancers = activeEnhancers(items, setup.classId);
    return { stats, enhancers, items };
  }, [save, setup.classId, setup.specId, cls]);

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
    ['defense', 'Def', pctS(st.defense)],
    ['attackSpeed', 'Atk Spd', pctS(st.attackSpeed)],
    ['haste', 'Haste', pctS(st.haste)],
    ['crit', 'Crit', pctS(st.crit)],
    ['mastery', 'Mastery', pctS(st.mastery)],
    ['moveSpeed', 'Move', pctS(st.speed / cls.speed - 1)],
    ['multicast', 'Multi', pctS(st.multicast)],
  ];
  const nextMilestone = CLASS_UNLOCK_MILESTONES.find((m) => m.level > xpProg.level);
  const nextUnlock = nextMilestone
    ? `Lv ${nextMilestone.level}: ${nextMilestone.kind === 'spec' ? cls.specs[nextMilestone.index].name : MOVEMENT[cls.specs[nextMilestone.index].dashId as keyof typeof MOVEMENT]?.name ?? 'Manual ability'}`
    : '';

  return (
    <div className={`sv-screen sv-hub v2-hub ${bgClass}`}>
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

      <main className="v2-body">
        {(tab === 'hero' || tab === 'settings') && (
          <div className="v2-camp sv-enter-anim" key="tab-hero">
            <CampfireShowcase selectedClass={setup.classId} onSelectClass={pickClass} onOpen={() => setLockedIn(true)} />
            <div className="v2-camp-panel">
              <HeroNameplate
                classId={setup.classId}
                sub={spec ? `${spec.name} · ${cls.title}` : cls.title}
                onSelectClass={pickClass}
                right={<span className="v2-lv">Lv {xpProg.level}</span>}
              />
              <V2Frame frame="frame_list_row" className="v2-class-card">
                <div className="v2-cc-xp" title={`${xpProg.current} / ${xpProg.needed} Class XP`}>
                  <i style={{ width: `${Math.round(xpProg.pct * 100)}%` }} />
                  <span>
                    Lv {xpProg.level} · {xpProg.current}/{xpProg.needed} XP
                  </span>
                </div>
                <div className="v2-cc-records">
                  <span>Runs <b>{rec.runs}</b></span>
                  <span>Wins <b>{rec.wins}</b></span>
                  <span>Best <b>{fmtTime(rec.bestTime)}</b></span>
                  <span>Score <b>{rec.bestScore.toLocaleString()}</b></span>
                </div>
                <div className="v2-cc-stats">
                  {cardStats.map(([k, label, val]) => (
                    <span key={label}>
                      <UiGlyph name={k} size={11} /> {label} <b>{val}</b>
                    </span>
                  ))}
                </div>
                <div className="v2-cc-loadout" onClick={() => setLockedIn(true)}>
                  {Array.from({ length: 3 }, (_, i) => {
                    const id = activeStarters[i];
                    const a = id ? ABILITIES[id] : undefined;
                    const img = id ? iconFor(id) : undefined;
                    const locked = i >= maxStarters;
                    return (
                      <V2ItemSquare key={'st' + i} rarity={a ? 'rare' : null} title={a?.name ?? (locked ? 'Vault Arsenal (Class Tree)' : 'Empty')}>
                        {a ? img ? <img src={img} alt="" /> : <span style={{ color: a.color }}>{a.glyph}</span> : <span className="v2-lock">{locked ? <img src={iconFor('locked') ?? ''} alt="Locked" /> : '+'}</span>}
                      </V2ItemSquare>
                    );
                  })}
                  <span className="v2-cc-sep" />
                  <V2ItemSquare rarity="epic" title={move.name}>
                    {iconFor(activeMoveId) ? <img src={iconFor(activeMoveId) ?? undefined} alt="" /> : <span>{move.name[0]}</span>}
                  </V2ItemSquare>
                  <V2ItemSquare rarity={spec ? 'legendary' : null} title={spec?.name ?? (unlockedSpecs.length ? 'No spec' : 'Spec unlocks at Lv 10')}>
                    {spec ? <span>{spec.name[0]}</span> : <span className="v2-lock">{unlockedSpecs.length ? '–' : <img src={iconFor('locked') ?? ''} alt="Locked" />}</span>}
                  </V2ItemSquare>
                  <div className="v2-cc-loadout-copy">
                    <b style={{ color: move.color }}>{move.name}</b>
                    <br />
                    <span className="v2-cc-next">{spec ? spec.name : nextUnlock && !nextUnlock.endsWith(move.name) ? `Next · ${nextUnlock}` : 'No spec yet'}</span>
                  </div>
                  <V2Button tone="dark" onClick={() => setLockedIn(true)}>
                    Loadout
                  </V2Button>
                </div>
              </V2Frame>
              <button type="button" className="v2-start" disabled={!ready} onClick={() => setShowActModal(true)}>
                <span className="v2-start-title">START</span>
                <span className="v2-start-sub">
                  {save.record.runs > 0
                    ? `Best ${fmtTime(save.record.bestTime)} · ${save.record.wins}/${save.record.runs} wins`
                    : 'Act I · The Prison (10:00)'}
                </span>
              </button>
            </div>
          </div>
        )}

        {tab === 'armory' && (
          <div className="v2-view sv-enter-anim" key="tab-armory">
            <V2Tabs value={armorySub} options={[['gear', 'Gear'], ['forge', 'Forge']]} onChange={setArmorySub} />
            <div className="v2-scroll">
              <ArmoryOverlay embedded mode={armorySub} save={save} classId={setup.classId} onSelectClass={pickClass} actions={armory} />
            </div>
          </div>
        )}

        {tab === 'altar' && (
          <div className="v2-view sv-enter-anim" key="tab-altar">
            <V2Tabs value={altarSub} options={[['talents', 'Talents'], ['seals', 'Seals']]} onChange={setAltarSub} />
            <div className="v2-scroll">
            {altarSub === 'talents' && (
              <TalentsV2
                save={save}
                classId={setup.classId}
                onSelectClass={pickClass}
                onRank={(n) => onRankTalent(setup.classId, n)}
                onReset={() => onRefundTalents(setup.classId)}
              />
            )}
            {altarSub === 'seals' && (
              <V2Frame frame="frame_window_thin" className="v2-window v2-seals">
                <AltarTab save={save} onOffer={onOfferAltar} />
              </V2Frame>
            )}
            </div>
          </div>
        )}

        {tab === 'merchant' && (
          <div className="v2-view sv-enter-anim" key="tab-merchant">
            <div className="v2-scroll">
              <MerchantTab save={save} classId={setup.classId} buyCache={armory.buyCache} onBuyToken={onBuyToken} onClaimDaily={onClaimDaily} />
            </div>
          </div>
        )}
      </main>

      <nav className="v2-dock v2-dock-strip" aria-label="Campfire stations">
        {dock.map((d) => {
          const on = d.id === tab || (d.id === 'hero' && tab === 'settings');
          return (
            <button key={d.id} type="button" className={`v2-dock-btn${on ? ' on' : ''}`} onClick={() => setTab(d.id)}>
              <img src={d.icon} alt="" aria-hidden="true" />
              <span>{d.label}</span>
            </button>
          );
        })}
      </nav>

      <V2Sheet open={lockedIn} onClose={() => { setQuickSlot(null); setLockedIn(false); }} title={`Loadout · ${cls.name}`} className="v2-loadout">
      <div className="v2-sheet-lbl">Manual Class Ability · pick 1 (Lv 5 / 18 / 22)</div>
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
                title={unlocked ? `${mDef?.name ?? mid} (${mDef?.cooldown ?? 0}s)` : `Unlocks at class Lv ${unlockLevelFor(cls, mid) ?? '?'}`}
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

      <div className="v2-sheet-lbl">Specialization · pick 1 (Lv 10 / 15 / 20)</div>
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
              <span className="sv-spec-asc">{ok ? sp.passiveDescription : `Unlocks at Lv ${unlockLevelFor(cls, sp.id) ?? '?'}`}</span>
            </UiButton>
          );
        })}
      </div>

      <div className="v2-sheet-lbl">Starters · {maxStarters} slot{maxStarters > 1 ? 's' : ''}</div>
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

        <div className="ui-starter-summary">
          <div className="ui-starter-cap">
            Starter Slots: <b>{activeStarters.length}/{maxStarters}</b>
            {maxStarters < 3 && <span className="ui-slot-unlock-hint"> · more via Vault Arsenal (Class Tree)</span>}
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
      </V2Sheet>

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

            <UiDivider variant="ironBar" />

            <UiInput
              type="text"
              maxLength={16}
              placeholder="Optional Run Seed (e.g. LEY-94K)"
              value={setup.seed ?? ''}
              onChange={(e) => setSetup({ ...setup, seed: e.target.value.toUpperCase() })}
            />

            <V2Button
              size="wide"
              tone="gold"
              className="v2-begin-btn"
              onClick={() => {
                const finalPick: RunPick = {
                  ...setup,
                  starters: activeStarters,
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
