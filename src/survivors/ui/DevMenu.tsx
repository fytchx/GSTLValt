// Developer menu. On in local dev builds. On the Pages test build it is hidden
// unless this device opened the game once with ?dev=1 (remembered in
// localStorage; ?dev=0 turns it off). Set DEV_MENU = false for a public release.

import React, { useState } from 'react';
import {
  ABILITIES,
  AFFIXES,
  CLASSES,
  CURRENCIES,
  ENEMIES,
  GEAR_SLOTS,
  MAX_ABILITY_LEVEL,
  MAX_PLUS,
  PASSIVES,
  RARITIES,
  RARITY,
  SHOP,
  SLOT_NAMES,
  SPEC_TALENT_TREES,
  type AffixId,
  type ClassId,
  type EnemyKind,
  type GearSlot,
  type Rarity,
} from '../data/index';
import { generateGear } from '../engine/lootAndCraft';
import { itemId, newSave, type SaveData } from '../engine/persistence';
import type { SurvivorsSim } from '../engine/sim';
import { fmtTime } from './format';
import { CurrencyIcon, HeaderPlaque, OrnatePanel } from './OrnateUI';

function devUnlocked(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const q = new URLSearchParams(window.location.search).get('dev');
    if (q === '1') localStorage.setItem('dstlv_dev', '1');
    if (q === '0') localStorage.removeItem('dstlv_dev');
    return import.meta.env.DEV || localStorage.getItem('dstlv_dev') === '1';
  } catch {
    return !!import.meta.env.DEV;
  }
}

export const DEV_MENU = devUnlocked();

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="sv-dev-block">
    <div className="sv-dev-section">{title}</div>
    <div className="sv-dev-grid">{children}</div>
  </div>
);

function Tabs<T extends string>({ tabs, value, onChange }: { tabs: T[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="sv-dev-tabs">
      {tabs.map((t) => (
        <button key={t} className={`sv-dev-tab ${t === value ? 'sv-dev-on' : ''}`} onClick={() => onChange(t)}>
          {t}
        </button>
      ))}
    </div>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- in run

interface RunProps {
  sim: SurvivorsSim;
  onClose: () => void;
}

type RunTab = 'Run' | 'Build' | 'Spawn';

export const RunDevMenu: React.FC<RunProps> = ({ sim, onClose }) => {
  const [tab, setTab] = useState<RunTab>('Run');
  const [, force] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const act = (fn: () => void, note?: string) => () => {
    fn();
    if (note) setToast(note);
    force((n) => n + 1);
  };
  const [affix, setAffix] = useState<AffixId | 'random'>('random');
  const [autoPick, setAutoPick] = useState(true);
  const [count, setCount] = useState(10);
  const owned = new Map(sim.abilities.map((a) => [a.def.id, a.level]));
  const pool = [...new Set([...sim.cls.starters, ...sim.cls.extras])];
  const jumps = [...new Set(sim.act.timeline.map((e) => e.at))].sort((a, b) => a - b);

  return (
    <div className="sv-modal sv-dev-wrap">
      <OrnatePanel className="sv-modal-box sv-dev sv-enter-anim">
        <div className="sv-dev-head">
          <HeaderPlaque>
            <h2 className="sv-plaque-h2">Run Dev Tools</h2>
          </HeaderPlaque>
          <button className="sv-x" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="sv-dev-info">
          {sim.act.name} · {fmtTime(sim.time)} · {sim.wave.name} · Lv {sim.level} · {Math.ceil(sim.hp)}/{sim.maxHp} HP ·{' '}
          {sim.enemies.length} foes
        </div>
        {toast && <div className="sv-dev-toast">{toast}</div>}

        <Tabs tabs={['Run', 'Build', 'Spawn'] as RunTab[]} value={tab} onChange={setTab} />

        <div className="sv-dev-scroll">
          {tab === 'Run' && (
            <>
              <Section title="Quick Combat Controls">
                <button
                  className={`sv-btn ${sim.devGod ? 'sv-dev-on' : ''}`}
                  onClick={act(() => (sim.devGod = !sim.devGod), `God Mode ${!sim.devGod ? 'ON' : 'OFF'}`)}
                >
                  God mode {sim.devGod ? 'ON' : 'OFF'}
                </button>
                <button className="sv-btn" onClick={act(() => sim.devHeal(), 'Restored full HP')}>
                  Full heal
                </button>
                <button className="sv-btn" onClick={act(() => sim.devKillAll(), 'Cleared active enemies')}>
                  Kill all foes
                </button>
                <button
                  className="sv-btn"
                  onClick={act(() => {
                    for (const id of sim.cls.starters) sim.setAbilityLevel(id, MAX_ABILITY_LEVEL);
                  }, 'Maxed all starter abilities & synergies')}
                >
                  Max Starters
                </button>
              </Section>

              <Section title="Run Loot">
                <button className="sv-btn" onClick={act(() => (sim.goldFound += 100), '+100 Gold')}>
                  +100 run Gold
                </button>
                <button className="sv-btn" onClick={act(() => (sim.leyGemsFound += 5), '+5 Ley Gems (run)')}>
                  +5 run TE
                </button>
                <button
                  className="sv-btn"
                  onClick={act(() => sim.dropChest(sim.px + 40, sim.py), 'Dropped Gear Chest nearby')}
                >
                  Drop Gear Chest
                </button>
                <button className="sv-btn" onClick={act(() => sim.grantLevel(), 'Granted level-up draft')}>
                  Grant Level Up
                </button>
              </Section>

              <Section title="Timeline Jumps">
                {jumps.map((t) => (
                  <button
                    key={t}
                    className="sv-btn"
                    disabled={sim.time >= t}
                    onClick={act(() => sim.devJumpTo(t), `Jumped to ${fmtTime(t)}`)}
                  >
                    {fmtTime(t)}
                  </button>
                ))}
                <button className="sv-btn" onClick={act(() => sim.devJumpTo(sim.time + 30), '+30s forward')}>
                  +30 s
                </button>
                <button
                  className="sv-btn sv-btn-primary"
                  disabled={sim.wardenSpawned}
                  onClick={act(() => sim.devJumpTo(sim.act.duration), 'Spawned The Warden')}
                >
                  Spawn Warden
                </button>
              </Section>
            </>
          )}

          {tab === 'Build' && (
            <>
              <Section title={`Level (now ${sim.level})`}>
                {[1, 5, 10].map((n) => (
                  <button
                    key={n}
                    className="sv-btn"
                    onClick={act(() => sim.devAddLevels(n, autoPick), `+${n} level(s)`)}
                  >
                    +{n} level{n > 1 ? 's' : ''}
                  </button>
                ))}
                <button className={`sv-btn ${autoPick ? 'sv-dev-on' : ''}`} onClick={() => setAutoPick(!autoPick)}>
                  Auto-pick {autoPick ? 'ON' : 'OFF'}
                </button>
              </Section>
              <Section title="Abilities (tap = Lv max)">
                <button className="sv-btn" onClick={act(() => sim.devMaxAbilities(), 'Maxed all owned abilities')}>
                  Max all owned
                </button>
                {pool.map((id) => (
                  <button
                    key={id}
                    className={`sv-btn ${owned.has(id) ? 'sv-dev-on' : ''}`}
                    onClick={act(
                      () => sim.setAbilityLevel(id, MAX_ABILITY_LEVEL),
                      `${ABILITIES[id]?.name ?? id} -> Lv ${MAX_ABILITY_LEVEL}`,
                    )}
                  >
                    {ABILITIES[id]?.name ?? id}
                    {owned.has(id) ? ` Lv${owned.get(id)}` : ''}
                  </button>
                ))}
              </Section>
              <Section title="Passives (+1 rank)">
                {Object.values(PASSIVES).map((p) => (
                  <button
                    key={p.id}
                    className="sv-btn"
                    onClick={act(() => sim.devApply('passive', p.id), `${p.name} +1`)}
                  >
                    {p.name} {sim.passives[p.id] ? `(${sim.passives[p.id]})` : ''}
                  </button>
                ))}
              </Section>
            </>
          )}

          {tab === 'Spawn' && (
            <>
              <Section title="Enemies">
                {[1, 10, 50].map((n) => (
                  <button key={n} className={`sv-btn ${count === n ? 'sv-dev-on' : ''}`} onClick={() => setCount(n)}>
                    x{n}
                  </button>
                ))}
                {(Object.keys(ENEMIES) as EnemyKind[]).map((k) => (
                  <button
                    key={k}
                    className="sv-btn"
                    onClick={act(
                      () => sim.devSpawn(k, ENEMIES[k].boss ? 1 : count),
                      `Spawned ${ENEMIES[k].boss ? 1 : count} ${ENEMIES[k].name}`,
                    )}
                  >
                    {ENEMIES[k].name}
                    {ENEMIES[k].boss ? ' (boss)' : ''}
                  </button>
                ))}
              </Section>
              <Section title="Elite affix">
                {(['random', ...Object.keys(AFFIXES)] as (AffixId | 'random')[]).map((id) => (
                  <button key={id} className={`sv-btn ${affix === id ? 'sv-dev-on' : ''}`} onClick={() => setAffix(id)}>
                    {id === 'random' ? 'Random' : AFFIXES[id].name}
                  </button>
                ))}
              </Section>
              <Section title="Random Events (Chunk 6)">
                <button
                  className="sv-btn"
                  style={{ color: '#d48cff' }}
                  onClick={act(() => sim.devSpawnMimic(), 'Spawned Mimic Chest')}
                >
                  Mimic Chest
                </button>
                <button
                  className="sv-btn"
                  style={{ color: '#9c7bff' }}
                  onClick={act(() => sim.devSpawnTrader(), 'Spawned Dark Trader')}
                >
                  Dark Trader
                </button>
              </Section>
              <Section title={`Elites (${sim.act.name})`}>
                {Object.values(sim.act.elites).map((d) => (
                  <button
                    key={d.id}
                    className="sv-btn"
                    style={{ color: d.color }}
                    onClick={act(
                      () => sim.spawnElite(d, affix === 'random' ? undefined : affix),
                      `Spawned ${d.name}`,
                    )}
                  >
                    {d.name}
                  </button>
                ))}
              </Section>
            </>
          )}
        </div>

        <button className="sv-btn sv-btn-primary" onClick={onClose}>
          Resume
        </button>
      </OrnatePanel>
    </div>
  );
};

// ---------------------------------------------------------------- campfire

interface HubProps {
  save: SaveData;
  update: (fn: (s: SaveData) => void) => void;
  onClose: () => void;
}

type HubTab = 'Presets' | 'Currency' | 'Gear' | 'Talents' | 'Save';

export const HubDevMenu: React.FC<HubProps> = ({ save, update, onClose }) => {
  const [tab, setTab] = useState<HubTab>('Presets');
  const classIds = Object.keys(CLASSES) as ClassId[];
  const [cls, setCls] = useState<ClassId>(classIds[0]);
  const [slot, setSlot] = useState<GearSlot | 'any'>('any');
  const [rarity, setRarity] = useState<Rarity>(RARITIES[RARITIES.length - 1]);
  const [plus, setPlus] = useState(0);
  const [wipeArmed, setWipeArmed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const addGear = (n: number) => {
    update((s) => {
      for (let i = 0; i < n && s.inventory.length < SHOP.inventoryCap; i++) {
        const it = generateGear(itemId(s), Math.random, {
          classId: cls,
          rarity,
          slot: slot === 'any' ? undefined : slot,
        });
        it.plus = plus;
        s.inventory.push(it);
      }
    });
    setToast(`Added ${n} ${cap(rarity)} item(s)`);
  };

  const equipLegendarySet = (targetCls: ClassId) => {
    update((s) => {
      for (const sl of GEAR_SLOTS) {
        if (s.inventory.length >= SHOP.inventoryCap) break;
        const it = generateGear(itemId(s), Math.random, { classId: targetCls, rarity: 'legendary', slot: sl });
        it.plus = 3;
        s.inventory.push(it);
        s.equipped[targetCls][sl] = it.id;
      }
    });
    setToast(`Equipped +3 Legendary set for ${CLASSES[targetCls].name}`);
  };

  return (
    <div className="sv-modal sv-dev-wrap">
      <OrnatePanel className="sv-modal-box sv-dev sv-enter-anim">
        <div className="sv-dev-head">
          <HeaderPlaque>
            <h2 className="sv-plaque-h2">Hub Dev Tools</h2>
          </HeaderPlaque>
          <button className="sv-x" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="sv-dev-wallet">
          <span className="sv-wallet-item sv-cur-gold">
            <CurrencyIcon kind="gold" size={14} /> {save.gold.toLocaleString()}
          </span>
          <span className="sv-wallet-item sv-cur-te">
            <CurrencyIcon kind="leyGems" size={14} /> {save.leyGems}
          </span>
          <span className="sv-wallet-item sv-cur-scrap">
            <CurrencyIcon kind="scrap" size={14} /> {save.scrap.toLocaleString()}
          </span>
          <span className="sv-wallet-item sv-cur-tok">
            <CurrencyIcon kind="rerollTokens" size={14} /> {save.rerollTokens}
          </span>
        </div>

        {toast && <div className="sv-dev-toast">{toast}</div>}

        <Tabs tabs={['Presets', 'Currency', 'Gear', 'Talents', 'Save'] as HubTab[]} value={tab} onChange={setTab} />

        <div className="sv-dev-scroll">
          {tab === 'Presets' && (
            <>
              <Section title="Quick Test Kits">
                <button
                  className="sv-btn sv-btn-primary"
                  onClick={() => {
                    update((s) => {
                      s.gold += 5000;
                      s.leyGems += 100;
                      s.scrap += 1000;
                      s.rerollTokens = SHOP.maxRerollTokens;
                    });
                    setToast('Granted +5,000 Gold, +100 TE, +1,000 Scrap, Max Rerolls');
                  }}
                >
                  Wealth Pack
                </button>
                <button
                  className="sv-btn"
                  onClick={() => {
                    update((s) => {
                      for (const id of classIds) {
                        for (const sp of CLASSES[id].specs) {
                          const nodes = SPEC_TALENT_TREES[sp.id] ?? [];
                          const picks: Record<number, string> = {};
                          for (const tier of [1, 2, 3] as const) {
                            const first = nodes.find((n) => n.tier === tier);
                            if (first) picks[tier] = first.id;
                          }
                          s.specTrees[sp.id] = { boughtTiers: [1, 2, 3], picks };
                        }
                      }
                    });
                    setToast('Maxed all talents for every Legend');
                  }}
                >
                  Max All Talents
                </button>
                {classIds.map((id) => (
                  <button key={id} className="sv-btn" onClick={() => equipLegendarySet(id)}>
                    +3 Leg Set ({CLASSES[id].name})
                  </button>
                ))}
              </Section>
              <Section title="Record & Bag">
                <button
                  className="sv-btn"
                  onClick={() => {
                    update((s) => {
                      s.record.runs = Math.max(1, s.record.runs + 1);
                      s.record.wins += 1;
                      s.record.bestTime = Math.max(s.record.bestTime, 600);
                    });
                    setToast('Recorded a 10:00 Victory');
                  }}
                >
                  Simulate Win
                </button>
                <button
                  className="sv-btn"
                  onClick={() => {
                    update((s) => {
                      const keep = new Set(Object.values(s.equipped).flatMap((e) => Object.values(e)));
                      s.inventory = s.inventory.filter((it) => keep.has(it.id));
                    });
                    setToast('Cleared unequipped items');
                  }}
                >
                  Clear Unequipped
                </button>
              </Section>
            </>
          )}

          {tab === 'Currency' &&
            CURRENCIES.map((c) => (
              <Section key={c.key} title={`${c.name}: ${save[c.key]}`}>
                <button
                  className="sv-btn"
                  onClick={() => update((s) => void (s[c.key] = Math.max(0, s[c.key] - c.devStep)))}
                >
                  −{c.devStep}
                </button>
                <button
                  className="sv-btn"
                  onClick={() => update((s) => void (s[c.key] = Math.min(c.max ?? Infinity, s[c.key] + c.devStep)))}
                >
                  +{c.devStep}
                </button>
                <button className="sv-btn" onClick={() => update((s) => void (s[c.key] = 0))}>
                  Set 0
                </button>
                <button
                  className="sv-btn"
                  onClick={() => update((s) => void (s[c.key] = c.max ?? s[c.key] + c.devStep * 10))}
                >
                  {c.max !== undefined ? `Max (${c.max})` : `+${c.devStep * 10}`}
                </button>
              </Section>
            ))}

          {tab === 'Gear' && (
            <>
              <Section title="Class">
                {classIds.map((id) => (
                  <button
                    key={id}
                    className={`sv-btn ${cls === id ? 'sv-dev-on' : ''}`}
                    onClick={() => setCls(id)}
                  >
                    {CLASSES[id].name}
                  </button>
                ))}
              </Section>
              <Section title="Slot">
                {(['any', ...GEAR_SLOTS] as (GearSlot | 'any')[]).map((id) => (
                  <button
                    key={id}
                    className={`sv-btn ${slot === id ? 'sv-dev-on' : ''}`}
                    onClick={() => setSlot(id)}
                  >
                    {id === 'any' ? 'Any' : SLOT_NAMES[id]}
                  </button>
                ))}
              </Section>
              <Section title="Rarity">
                {RARITIES.map((r) => (
                  <button
                    key={r}
                    className={`sv-btn ${rarity === r ? 'sv-dev-on' : ''}`}
                    style={{ color: RARITY[r].color }}
                    onClick={() => setRarity(r)}
                  >
                    {cap(r)}
                  </button>
                ))}
              </Section>
              <Section title={`Enhancement +${plus}`}>
                <button className="sv-btn" onClick={() => setPlus(Math.max(0, plus - 1))}>
                  −1
                </button>
                <button className="sv-btn" onClick={() => setPlus(Math.min(MAX_PLUS, plus + 1))}>
                  +1
                </button>
              </Section>
              <Section title={`Inventory ${save.inventory.length} / ${SHOP.inventoryCap}`}>
                <button className="sv-btn sv-btn-primary" onClick={() => addGear(1)}>
                  Add 1
                </button>
                <button className="sv-btn" onClick={() => addGear(GEAR_SLOTS.length)}>
                  Add {GEAR_SLOTS.length}
                </button>
                <button
                  className="sv-btn"
                  onClick={() => {
                    update((s) => {
                      const keep = new Set(Object.values(s.equipped).flatMap((e) => Object.values(e)));
                      s.inventory = s.inventory.filter((it) => keep.has(it.id));
                    });
                    setToast('Cleared unequipped items');
                  }}
                >
                  Clear unequipped
                </button>
              </Section>
            </>
          )}

          {tab === 'Talents' &&
            classIds.map((id) => {
              const bought = CLASSES[id].specs.reduce((sum, sp) => sum + (save.specTrees[sp.id]?.boughtTiers.length ?? 0), 0);
              return (
                <Section key={id} title={`${CLASSES[id].name}: ${bought} tiers`}>
                  <button
                    className="sv-btn"
                    onClick={() => {
                      update((s) => {
                        for (const sp of CLASSES[id].specs) {
                          const nodes = SPEC_TALENT_TREES[sp.id] ?? [];
                          const picks: Record<number, string> = {};
                          for (const tier of [1, 2, 3] as const) {
                            const first = nodes.find((n) => n.tier === tier);
                            if (first) picks[tier] = first.id;
                          }
                          s.specTrees[sp.id] = { boughtTiers: [1, 2, 3], picks };
                        }
                      });
                      setToast(`Maxed ${CLASSES[id].name} spec trees`);
                    }}
                  >
                    Max all
                  </button>
                  <button
                    className="sv-btn"
                    onClick={() => {
                      update((s) => {
                        for (const sp of CLASSES[id].specs) delete s.specTrees[sp.id];
                      });
                      setToast(`Reset ${CLASSES[id].name} spec trees`);
                    }}
                  >
                    Reset
                  </button>
                </Section>
              );
            })}

          {tab === 'Save' && (
            <Section title={`Runs ${save.record.runs} · Wins ${save.record.wins} · Best ${fmtTime(save.record.bestTime)}`}>
              <button
                className="sv-btn"
                onClick={() => {
                  update((s) => void (s.record = { runs: 0, wins: 0, bestTime: 0 }));
                  setToast('Reset run records');
                }}
              >
                Reset records
              </button>
              <button
                className={`sv-btn ${wipeArmed ? 'sv-dev-danger' : ''}`}
                onClick={() => {
                  if (!wipeArmed) return setWipeArmed(true);
                  update((s) => Object.assign(s, newSave()));
                  setWipeArmed(false);
                  setToast('Wiped all save progress');
                }}
              >
                {wipeArmed ? 'Confirm Wipe?' : 'Wipe all progress'}
              </button>
            </Section>
          )}
        </div>

        <button className="sv-btn sv-btn-primary" onClick={onClose}>
          Close
        </button>
      </OrnatePanel>
    </div>
  );
};
