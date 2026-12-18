import React, { useEffect, useMemo, useState } from 'react';
import {
  ABILITIES,
  CLASS_ORDER,
  CLASSES,
  MOVEMENT,
  type ClassId,
  type SpecTalentNode,
} from '../data/index';
import { unlockLevelFor } from '../data/classes';
import { classXpProgress } from '../data/altar';
import { activeSpecIds, type SaveData, type SoulEchoSnapshot } from '../engine/persistence';
import type { StatBonus } from '../engine/statCalc';
import { AltarTab } from './AltarTab';
import { ArmoryOverlay, type ArmoryActions } from './ArmoryOverlay';
import { DEV_MENU } from './DevMenu';
import { iconFor } from './icons';
import { MerchantTab } from './MerchantTab';
import { ProgressionModalBody } from './ProgressionModal';
import { QuestsModalBody } from './QuestsModal';
import { SettingsModal } from './SettingsModal';
import { TalentsV2 } from './TalentsV2';
import { UI_PACK } from './uiTheme';
import { V2Button, V2Tabs } from './V2';
import './mainHub.css';

export interface RunPick {
  classId: ClassId;
  starters: string[];
  specId?: string;
  specIds?: string[];
  dashId?: string;
  seed?: string;
  endless?: boolean;
}

export interface RunSetup extends RunPick {
  bonuses: Partial<StatBonus>[];
  enhancers: string[];
  rerollTokens: number;
  unlockedAbilities?: string[];
  specTalents?: SpecTalentNode[];
  weaponName?: string;
  lastEcho?: SoulEchoSnapshot;
}

export type HubTab = 'hero' | 'armory' | 'altar' | 'merchant' | 'settings';
type PopupId = null | 'armory' | 'tree' | 'altar' | 'progression' | 'quests' | 'shop' | 'settings' | 'descent';
type ArmorySub = 'gear' | 'forge';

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
        s.specIds = (Array.isArray(s.specIds) ? s.specIds : s.specId ? [s.specId] : []).filter((id) =>
          cls.specs.some((sp) => sp.id === id),
        );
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
    /* storage blocked */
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

const BACKDROP_BY_CLASS: Record<string, string> = {
  warrior: '/assets/class-bg/warrior.webp',
  mage: '/assets/class-bg/mage.webp',
  paladin: '/assets/class-bg/paladin.webp',
  hunter: '/assets/class-bg/hunter.webp',
  rogue: '/assets/class-bg/rogue.webp',
};

const EMBLEM_BY_CLASS: Record<string, string> = {
  warrior: '/assets/emblems/warrior.webp',
  mage: '/assets/emblems/mage.webp',
  paladin: '/assets/emblems/paladin.webp',
  hunter: '/assets/emblems/hunter.webp',
  rogue: '/assets/emblems/rogue.webp',
};

const PORTRAIT_BY_CLASS: Record<string, string> = {
  warrior: '/assets/heroes-menu/hero_warrior.webp',
  mage: '/assets/heroes-menu/hero_mage.webp',
  paladin: '/assets/heroes-menu/hero_paladin.webp',
  hunter: '/assets/heroes-menu/hero_hunter.webp',
  rogue: '/assets/heroes-menu/hero_rogue.webp',
};

const CLASS_BLURB: Record<string, string> = {
  warrior: 'Relentless iron vanguard built to cleave through swarms head-on.',
  mage: 'Arcane conduit channeling fire, frost, and volatile ley energy.',
  paladin: 'Inquisitor of the spire wielding radiant shields and zealotry.',
  hunter: 'Stalking ranger paired with loyal beasts, snares, and piercing bolts.',
  rogue: 'Shadowed blade-dancer striking swiftly with frost-forged daggers.',
};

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

const INITIAL_POPUP: Record<HubTab, PopupId> = {
  hero: null,
  armory: 'armory',
  altar: 'altar',
  merchant: 'shop',
  settings: 'settings',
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
  onClaimDaily,
  onDev,
}) => {
  const [setup, setSetup] = useState<RunPick>(loadLastSetup);
  const [popup, setPopup] = useState<PopupId>(INITIAL_POPUP[initialTab] ?? null);
  const [armorySub, setArmorySub] = useState<ArmorySub>('gear');
  const [selectedMode, setSelectedMode] = useState<'act1' | 'endless'>('act1');

  const cls = CLASSES[setup.classId];
  const unlockedSpecs = save.unlockedSpecs[setup.classId] ?? [];
  const unlockedMoves = save.unlockedMoves[setup.classId] ?? [cls.dash.id];
  const synergyOpen = !!save.synergyUnlocked?.[setup.classId];
  const activeSpecs = activeSpecIds(save, setup.classId, setup.specIds ?? (setup.specId ? [setup.specId] : undefined));
  const activeSpec = cls.specs.find((sp) => sp.id === activeSpecs[activeSpecs.length - 1]);
  const xpProg = classXpProgress(save.classXp[setup.classId] ?? 0);

  useEffect(() => {
    const nextDash = setup.dashId && unlockedMoves.includes(setup.dashId) ? setup.dashId : cls.dash.id;
    if (nextDash !== setup.dashId) setSetup((prev) => ({ ...prev, dashId: nextDash }));
  }, [setup.classId, unlockedMoves]); // eslint-disable-line react-hooks/exhaustive-deps

  const allClassMoves = useMemo(
    () => Array.from(new Set([cls.dash.id, ...cls.specs.map((sp) => sp.dashId)])),
    [cls],
  );
  const activeMoveId =
    setup.dashId && unlockedMoves.includes(setup.dashId) ? setup.dashId : unlockedMoves[0] ?? cls.dash.id;
  const activeMove = MOVEMENT[activeMoveId as keyof typeof MOVEMENT] ?? MOVEMENT[cls.dash.id];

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
  };

  const pickSpec = (id: string) => {
    if (!unlockedSpecs.includes(id)) return;
    const prev = activeSpecs.filter((x) => x !== id);
    const specIds = synergyOpen ? [...prev, id].slice(-2) : [id];
    const next = { ...setup, specIds, specId: specIds[0] };
    setSetup(next);
    saveSetup(next);
  };

  const pickMove = (id: string) => {
    if (!unlockedMoves.includes(id)) return;
    const next = { ...setup, dashId: id };
    setSetup(next);
    saveSetup(next);
  };

  const beginDescent = () => {
    const finalPick: RunPick = {
      ...setup,
      specIds: activeSpecs,
      specId: activeSpecs[0],
      dashId: activeMoveId,
      endless: selectedMode === 'endless',
    };
    saveSetup(finalPick);
    setPopup(null);
    onStart(finalPick);
  };

  const backdropUrl = BACKDROP_BY_CLASS[setup.classId] ?? BACKDROP_BY_CLASS.warrior;
  const emblemUrl = EMBLEM_BY_CLASS[setup.classId];
  const portraitUrl = PORTRAIT_BY_CLASS[setup.classId];

  const POPUP_TITLE: Record<Exclude<PopupId, null>, string> = {
    armory: 'Armory',
    tree: `${cls.name} · Skill Tree`,
    altar: 'Altar of Seals',
    progression: 'Progression',
    quests: 'Daily Quests',
    shop: 'Shop',
    settings: 'Settings',
    descent: 'Select Descent',
  };

  return (
    <div className="mh-root" style={{ '--mh-cls-color': cls.color } as React.CSSProperties}>
      {/* Full-bleed class-specific moody backdrop */}
      <div className="mh-backdrop" style={{ backgroundImage: `url('${backdropUrl}')` }} aria-hidden="true" />

      {/* Oversized reusable class emblem positioned slightly off the left edge */}
      {emblemUrl && <img src={emblemUrl} alt="" className="mh-big-emblem" draggable={false} aria-hidden="true" />}

      {/* Large full-body hero portrait overlapping the emblem */}
      {portraitUrl && <img src={portraitUrl} alt={cls.name} className="mh-big-portrait" draggable={false} />}

      {/* Minimal Top Bar */}
      <header className="mh-top">
        <div className="mh-top-left">
          <button type="button" className="mh-icon-btn" aria-label="Back to Title" onClick={onBackTitle}>
            ←
          </button>
          <div className="mh-currencies">
            <span className="mh-cur gold"><img src="/assets/hud-gothic/ic_gold.webp" alt="" />{save.gold}</span>
            <span className="mh-cur scrap"><img src="/assets/hud-gothic/ic_scrap.webp" alt="" />{save.scrap}</span>
            <span className="mh-cur gem"><img src="/assets/hud-gothic/ic_leygem.webp" alt="" />{save.leyGems}</span>
          </div>
        </div>
        <div className="mh-top-left">
          {onDev && (
            <button type="button" className="sv-dev-chip sv-dev-chip-inline" onClick={onDev}>
              DEV
            </button>
          )}
          <button type="button" className="mh-icon-btn" aria-label="Settings" onClick={() => setPopup('settings')}>
            <img src={UI_PACK.icons.nav.settings} alt="" />
          </button>
        </div>
      </header>

      {/* Top-Right Vertical Icon Strip: Progression / Quests / Shop */}
      <aside className="mh-side-strip" aria-label="Quick menus">
        <button type="button" className="mh-strip-btn" title="Progression" aria-label="Progression" onClick={() => setPopup('progression')}>
          <img src="/assets/menu-gothic/ic_progression.webp" alt="" />
        </button>
        <button type="button" className="mh-strip-btn" title="Quests" aria-label="Quests" onClick={() => setPopup('quests')}>
          <img src="/assets/menu-gothic/ic_quests.webp" alt="" />
        </button>
        <button type="button" className="mh-strip-btn" title="Shop" aria-label="Shop" onClick={() => setPopup('shop')}>
          <img src="/assets/menu-gothic/ic_shop.webp" alt="" />
        </button>
      </aside>

      {/* Overlapping ~85%-Opacity Class Card on the right */}
      <main className="mh-card-wrap">
        <section className="mh-class-card">
          <div className="mh-cls-head">
            <h1 className="mh-cls-name">{cls.name}</h1>
            <span className="mh-cls-lv">Lv {xpProg.level}</span>
          </div>
          <p className="mh-cls-desc">{CLASS_BLURB[setup.classId] ?? cls.title}</p>

          <div className="mh-xp-bar" title={`${xpProg.current} / ${xpProg.needed} XP`}>
            <i style={{ width: `${Math.round(xpProg.pct * 100)}%` }} />
          </div>

          <div className="mh-sec-lbl">Specialization</div>
          <div className="mh-spec-row">
            {cls.specs.map((sp) => {
              const ok = unlockedSpecs.includes(sp.id);
              const on = activeSpecs.includes(sp.id);
              return (
                <button
                  key={sp.id}
                  type="button"
                  disabled={!ok}
                  className={`mh-spec-btn${on ? ' on' : ''}`}
                  title={ok ? sp.passiveDescription : `Unlocks at Class Lv ${unlockLevelFor(cls, sp.id) ?? '?'}`}
                  onClick={() => pickSpec(sp.id)}
                >
                  {sp.name}
                </button>
              );
            })}
          </div>
          {activeSpec && (
            <div className="mh-spec-desc">
              <b style={{ color: cls.color }}>{activeSpec.name}</b> — {activeSpec.passiveDescription}
              {ABILITIES[activeSpec.startingAbilityId] && (
                <div style={{ marginTop: 2, opacity: 0.92 }}>
                  Starter: <b>{ABILITIES[activeSpec.startingAbilityId].name}</b>
                </div>
              )}
            </div>
          )}

          <div className="mh-sec-lbl">Manual Ability</div>
          <div className="mh-move-row">
            {allClassMoves.map((mid) => {
              const unlocked = unlockedMoves.includes(mid);
              const on = mid === activeMoveId;
              const img = iconFor(mid);
              const mDef = MOVEMENT[mid as keyof typeof MOVEMENT];
              return (
                <button
                  key={mid}
                  type="button"
                  disabled={!unlocked}
                  className={`mh-move-slot${on ? ' on' : ''}`}
                  title={unlocked ? `${mDef?.name ?? mid} (${mDef?.cooldown ?? 0}s)` : `Lv ${unlockLevelFor(cls, mid) ?? '?'}`}
                  onClick={() => pickMove(mid)}
                >
                  {img ? <img src={img} alt={mDef?.name ?? mid} /> : <span>{(mDef?.name ?? mid)[0]}</span>}
                </button>
              );
            })}
          </div>
          <div className="mh-move-info">
            <b style={{ color: activeMove.color }}>{activeMove.name}</b> · {activeMove.cooldown}s cooldown
          </div>
        </section>
      </main>

      {/* Bottom Stack: Large PLAY -> 3-Button Class Bar -> Emblem-Only Sliding Selector */}
      <footer className="mh-bottom-dock">
        <div className="mh-play-row">
          <button type="button" className="mh-play-btn" disabled={activeSpecs.length < 1} onClick={() => setPopup('descent')}>
            PLAY
          </button>
        </div>

        <nav className="mh-class-bar" aria-label="Class menus">
          <button type="button" className="mh-bar-btn" onClick={() => setPopup('armory')}>Armory</button>
          <button type="button" className="mh-bar-btn" onClick={() => setPopup('tree')}>Skill Tree</button>
          <button type="button" className="mh-bar-btn" onClick={() => setPopup('altar')}>Altar</button>
        </nav>

        <div className="mh-tray" role="tablist" aria-label="Classes">
          {CLASS_ORDER.map((cid) => {
            const c = CLASSES[cid];
            const on = cid === setup.classId;
            const em = EMBLEM_BY_CLASS[cid];
            return (
              <button
                key={cid}
                type="button"
                role="tab"
                aria-selected={on}
                aria-label={c.name}
                className={`mh-emblem-slot${on ? ' on' : ''}`}
                style={{ '--mh-cls-color': c.color } as React.CSSProperties}
                onClick={() => pickClass(cid)}
              >
                {em ? <img src={em} alt={c.name} draggable={false} /> : <span>{c.name[0]}</span>}
              </button>
            );
          })}
        </div>
      </footer>

      {/* Unified Gothic Popup Modal (Non-warped clean border frame) */}
      {popup && (
        <div className="mh-modal-bg" onClick={() => setPopup(null)}>
          <div className="mh-modal-win" onClick={(e) => e.stopPropagation()}>
            <div className="mh-modal-head">
              <h2>{POPUP_TITLE[popup]}</h2>
              <button type="button" className="mh-modal-close" aria-label="Close" onClick={() => setPopup(null)} />
            </div>
            <div className="hg-divider" />

            <div className="mh-modal-body">
              {popup === 'armory' && (
                <>
                  <V2Tabs
                    value={armorySub}
                    options={[
                      ['gear', 'Gear', '/assets/ui-pixel/icon_gear.png'],
                      ['forge', 'Forge', '/assets/ui-pixel/icon_forge.png'],
                    ]}
                    onChange={setArmorySub}
                  />
                  <ArmoryOverlay
                    embedded
                    mode={armorySub}
                    save={save}
                    classId={setup.classId}
                    specIds={activeSpecs}
                    onSelectClass={pickClass}
                    actions={armory}
                  />
                </>
              )}

              {popup === 'tree' && (
                <TalentsV2
                  embedded
                  save={save}
                  classId={setup.classId}
                  activeSpecIds={activeSpecs}
                  onSelect={(n) => onRankTalent(setup.classId, n)}
                  onResetSpec={(specId) => onRefundTalents(specId)}
                />
              )}

              {popup === 'altar' && <AltarTab save={save} onOffer={onOfferAltar} />}

              {popup === 'progression' && <ProgressionModalBody save={save} classId={setup.classId} />}

              {popup === 'quests' && <QuestsModalBody save={save} onClaimDaily={onClaimDaily} />}

              {popup === 'shop' && (
                <MerchantTab
                  save={save}
                  classId={setup.classId}
                  buyCache={armory.buyCache}
                  onBuyToken={onBuyToken}
                  onClaimDaily={onClaimDaily}
                />
              )}

              {popup === 'settings' && <SettingsModal embedded />}

              {popup === 'descent' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    className={`mh-mile-row${selectedMode === 'act1' ? ' done' : ''}`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedMode('act1')}
                  >
                    <div>
                      <b style={{ color: '#f6eedc' }}>Act I · The Prison</b>
                      <div style={{ fontSize: 11.5, color: '#a8b4c8' }}>10:00 Descent · Boss: The Warden</div>
                    </div>
                    <span>{selectedMode === 'act1' ? 'Selected' : ''}</span>
                  </div>

                  <div
                    className={`mh-mile-row${selectedMode === 'endless' ? ' done' : ''}`}
                    style={{ cursor: save.record.wins > 0 ? 'pointer' : 'not-allowed', opacity: save.record.wins > 0 ? 1 : 0.45 }}
                    onClick={() => save.record.wins > 0 && setSelectedMode('endless')}
                  >
                    <div>
                      <b style={{ color: '#f6eedc' }}>Endless Descent</b>
                      <div style={{ fontSize: 11.5, color: '#a8b4c8' }}>
                        {save.record.wins > 0 ? 'Past 10:00 · Elites every 1:30' : 'Locked — Slay the Warden first'}
                      </div>
                    </div>
                    <span>{selectedMode === 'endless' ? 'Selected' : save.record.wins > 0 ? '' : 'Locked'}</span>
                  </div>

                  {DEV_MENU && (
                    <input
                      type="text"
                      maxLength={16}
                      placeholder="Optional Run Seed (e.g. LEY-94K)"
                      value={setup.seed ?? ''}
                      onChange={(e) => setSetup({ ...setup, seed: e.target.value.toUpperCase() })}
                      style={{
                        width: '100%',
                        padding: '7px 10px',
                        borderRadius: 4,
                        border: '1px solid #485060',
                        background: '#090b10',
                        color: '#f3ede2',
                        fontSize: 12,
                      }}
                    />
                  )}

                  <V2Button size="wide" tone="gold" onClick={beginDescent}>
                    BEGIN DESCENT
                  </V2Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
