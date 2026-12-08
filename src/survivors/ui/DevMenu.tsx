// Developer menu. Visible to everyone for now; set DEV_MENU = false (or gate
// it on `import.meta.env.DEV`) before a public release.
//
// Everything here is generated from the data registries, never hand-listed:
//   currencies  <- data/currencies.ts CURRENCIES
//   gear        <- CLASSES, GEAR_SLOTS, RARITIES, ENHANCERS (+ engine generateGear)
//   talents     <- TALENT_TREES
//   abilities   <- the class's starters + extras (data/classes.ts)
//   passives    <- PASSIVES
//   enemies     <- ENEMIES (bosses flagged)
//   elites      <- the current act's `elites`, affixes <- AFFIXES
//   time jumps  <- the current act's `timeline`
// So new classes, abilities, gear, currencies, acts and events show up here
// with no edits to this file.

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
  TALENT_TREES,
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

export const DEV_MENU = true;

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <>
    <div className="sv-dev-section">{title}</div>
    <div className="sv-dev-grid">{children}</div>
  </>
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
  const act = (fn: () => void) => () => {
    fn();
    force((n) => n + 1);
  };
  const [affix, setAffix] = useState<AffixId | 'random'>('random');
  const [autoPick, setAutoPick] = useState(true);
  const [count, setCount] = useState(10);
  const owned = new Map(sim.abilities.map((a) => [a.def.id, a.level]));
  const pool = [...new Set([...sim.cls.starters, ...sim.cls.extras])];
  const jumps = [...new Set(sim.act.timeline.map((e) => e.at))].sort((a, b) => a - b);

  return (
    <div className="sv-modal sv-dev">
      <h2>Dev Menu</h2>
      <div className="sv-dev-info">
        {sim.act.name} · {fmtTime(sim.time)} · {sim.wave.name} · Lv {sim.level} · {sim.enemies.length} foes
      </div>
      <Tabs tabs={['Run', 'Build', 'Spawn'] as RunTab[]} value={tab} onChange={setTab} />

      {tab === 'Run' && (
        <>
          <Section title="Player">
            <button className={`sv-btn ${sim.devGod ? 'sv-dev-on' : ''}`} onClick={act(() => (sim.devGod = !sim.devGod))}>
              God mode {sim.devGod ? 'ON' : 'OFF'}
            </button>
            <button className="sv-btn" onClick={act(() => sim.devHeal())}>Full heal</button>
            <button className="sv-btn" onClick={act(() => sim.devKillAll())}>Kill all</button>
            <button className="sv-btn" onClick={act(() => (sim.goldFound += 100))}>+100 run Gold</button>
            <button className="sv-btn" onClick={act(() => (sim.talentFound += 5))}>+5 run TE</button>
            <button className="sv-btn" onClick={act(() => sim.dropChest(sim.px + 40, sim.py))}>Drop Gear Chest</button>
          </Section>
          <Section title="Jump to (timeline)">
            {jumps.map((t) => (
              <button key={t} className="sv-btn" disabled={sim.time >= t} onClick={act(() => sim.devJumpTo(t))}>
                {fmtTime(t)}
              </button>
            ))}
            <button className="sv-btn" onClick={act(() => sim.devJumpTo(sim.time + 30))}>+30 s</button>
          </Section>
        </>
      )}

      {tab === 'Build' && (
        <>
          <Section title={`Level (now ${sim.level})`}>
            {[1, 5, 10].map((n) => (
              <button key={n} className="sv-btn" onClick={act(() => sim.devAddLevels(n, autoPick))}>+{n} level{n > 1 ? 's' : ''}</button>
            ))}
            <button className={`sv-btn ${autoPick ? 'sv-dev-on' : ''}`} onClick={() => setAutoPick(!autoPick)}>
              Auto-pick {autoPick ? 'ON' : 'OFF'}
            </button>
          </Section>
          <Section title="Abilities (tap = Lv max)">
            <button className="sv-btn" onClick={act(() => sim.devMaxAbilities())}>Max all owned</button>
            {pool.map((id) => (
              <button key={id} className={`sv-btn ${owned.has(id) ? 'sv-dev-on' : ''}`} onClick={act(() => sim.setAbilityLevel(id, MAX_ABILITY_LEVEL))}>
                {ABILITIES[id]?.name ?? id}{owned.has(id) ? ` Lv${owned.get(id)}` : ''}
              </button>
            ))}
          </Section>
          <Section title="Passives (+1 rank)">
            {Object.values(PASSIVES).map((p) => (
              <button key={p.id} className="sv-btn" onClick={act(() => sim.devApply('passive', p.id))}>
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
              <button key={n} className={`sv-btn ${count === n ? 'sv-dev-on' : ''}`} onClick={() => setCount(n)}>x{n}</button>
            ))}
            {(Object.keys(ENEMIES) as EnemyKind[]).map((k) => (
              <button key={k} className="sv-btn" onClick={act(() => sim.devSpawn(k, ENEMIES[k].boss ? 1 : count))}>
                {ENEMIES[k].name}{ENEMIES[k].boss ? ' (boss)' : ''}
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
          <Section title={`Elites (${sim.act.name})`}>
            {Object.values(sim.act.elites).map((d) => (
              <button key={d.id} className="sv-btn" style={{ color: d.color }} onClick={act(() => sim.spawnElite(d, affix === 'random' ? undefined : affix))}>
                {d.name}
              </button>
            ))}
          </Section>
        </>
      )}

      <button className="sv-btn sv-btn-primary" onClick={onClose}>Close</button>
    </div>
  );
};

// ---------------------------------------------------------------- campfire

interface HubProps {
  save: SaveData;
  update: (fn: (s: SaveData) => void) => void;
  onClose: () => void;
}

type HubTab = 'Currency' | 'Gear' | 'Talents' | 'Save';

export const HubDevMenu: React.FC<HubProps> = ({ save, update, onClose }) => {
  const [tab, setTab] = useState<HubTab>('Currency');
  const classIds = Object.keys(CLASSES) as ClassId[];
  const [cls, setCls] = useState<ClassId>(classIds[0]);
  const [slot, setSlot] = useState<GearSlot | 'any'>('any');
  const [rarity, setRarity] = useState<Rarity>(RARITIES[RARITIES.length - 1]);
  const [plus, setPlus] = useState(0);
  const [wipeArmed, setWipeArmed] = useState(false);

  const addGear = (n: number) =>
    update((s) => {
      for (let i = 0; i < n && s.inventory.length < SHOP.inventoryCap; i++) {
        const it = generateGear(itemId(s), Math.random, { classId: cls, rarity, slot: slot === 'any' ? undefined : slot });
        it.plus = plus;
        s.inventory.push(it);
      }
    });

  return (
    <div className="sv-modal sv-dev">
      <h2>Dev Menu</h2>
      <Tabs tabs={['Currency', 'Gear', 'Talents', 'Save'] as HubTab[]} value={tab} onChange={setTab} />

      {tab === 'Currency' &&
        CURRENCIES.map((c) => (
          <Section key={c.key} title={`${c.glyph} ${c.name}: ${save[c.key]}`}>
            <button className="sv-btn" onClick={() => update((s) => void (s[c.key] = Math.max(0, s[c.key] - c.devStep)))}>−{c.devStep}</button>
            <button className="sv-btn" onClick={() => update((s) => void (s[c.key] = Math.min(c.max ?? Infinity, s[c.key] + c.devStep)))}>+{c.devStep}</button>
            <button className="sv-btn" onClick={() => update((s) => void (s[c.key] = 0))}>Set 0</button>
            <button className="sv-btn" onClick={() => update((s) => void (s[c.key] = c.max ?? s[c.key] + c.devStep * 10))}>
              {c.max !== undefined ? `Max (${c.max})` : `+${c.devStep * 10}`}
            </button>
          </Section>
        ))}

      {tab === 'Gear' && (
        <>
          <Section title="Class">
            {classIds.map((id) => (
              <button key={id} className={`sv-btn ${cls === id ? 'sv-dev-on' : ''}`} onClick={() => setCls(id)}>{CLASSES[id].name}</button>
            ))}
          </Section>
          <Section title="Slot">
            {(['any', ...GEAR_SLOTS] as (GearSlot | 'any')[]).map((id) => (
              <button key={id} className={`sv-btn ${slot === id ? 'sv-dev-on' : ''}`} onClick={() => setSlot(id)}>{id === 'any' ? 'Any' : SLOT_NAMES[id]}</button>
            ))}
          </Section>
          <Section title="Rarity">
            {RARITIES.map((r) => (
              <button key={r} className={`sv-btn ${rarity === r ? 'sv-dev-on' : ''}`} style={{ color: RARITY[r].color }} onClick={() => setRarity(r)}>{cap(r)}</button>
            ))}
          </Section>
          <Section title={`Enhancement +${plus}`}>
            <button className="sv-btn" onClick={() => setPlus(Math.max(0, plus - 1))}>−1</button>
            <button className="sv-btn" onClick={() => setPlus(Math.min(MAX_PLUS, plus + 1))}>+1</button>
          </Section>
          <Section title={`Inventory ${save.inventory.length} / ${SHOP.inventoryCap}`}>
            <button className="sv-btn sv-btn-primary" onClick={() => addGear(1)}>Add 1</button>
            <button className="sv-btn" onClick={() => addGear(GEAR_SLOTS.length)}>Add {GEAR_SLOTS.length}</button>
            <button className="sv-btn" onClick={() => update((s) => {
              const keep = new Set(Object.values(s.equipped).flatMap((e) => Object.values(e)));
              s.inventory = s.inventory.filter((it) => keep.has(it.id));
            })}>Clear unequipped</button>
          </Section>
        </>
      )}

      {tab === 'Talents' &&
        classIds.map((id) => {
          const spent = Object.values(save.talents[id] ?? {}).reduce((a, b) => a + b, 0);
          return (
            <Section key={id} title={`${CLASSES[id].name}: ${spent} ranks`}>
              <button className="sv-btn" onClick={() => update((s) => {
                s.talents[id] = Object.fromEntries(TALENT_TREES[id].map((n) => [n.id, n.maxRank]));
              })}>Max all</button>
              <button className="sv-btn" onClick={() => update((s) => void (s.talents[id] = {}))}>Reset</button>
            </Section>
          );
        })}

      {tab === 'Save' && (
        <Section title={`Runs ${save.record.runs} · Wins ${save.record.wins} · Best ${fmtTime(save.record.bestTime)}`}>
          <button className="sv-btn" onClick={() => update((s) => void (s.record = { runs: 0, wins: 0, bestTime: 0 }))}>Reset records</button>
          <button
            className={`sv-btn ${wipeArmed ? 'sv-dev-danger' : ''}`}
            onClick={() => {
              if (!wipeArmed) return setWipeArmed(true);
              update((s) => Object.assign(s, newSave()));
              setWipeArmed(false);
            }}
          >
            {wipeArmed ? 'Tap again to wipe' : 'Wipe all progress'}
          </button>
        </Section>
      )}

      <button className="sv-btn sv-btn-primary" onClick={onClose}>Close</button>
    </div>
  );
};
