import React, { useState } from 'react';
import { ABILITIES, CLASSES, CLASS_ORDER, MOVEMENT, SHOP, synergyForPair, type ClassId } from '../data/index';
import type { SaveData } from '../engine/persistence';
import type { StatBonus } from '../engine/statCalc';

export interface RunPick {
  classId: ClassId;
  starters: string[];
}

/** Everything a run needs: the pick plus gear/talent bonuses from the save. */
export interface RunSetup extends RunPick {
  bonuses: Partial<StatBonus>[];
  enhancers: string[];
  rerollTokens: number;
}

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

/** Campfire: pick a class, then 2 of its 3 starter abilities. */
interface HubProps {
  save: SaveData;
  onStart: (s: RunPick) => void;
  onArmory: (classId: ClassId) => void;
  onTree: (classId: ClassId) => void;
  onSettings: () => void;
  onBuyToken: () => void;
  /** Dev menu (absent = hidden). */
  onDev?: () => void;
}

export const CampfireHub: React.FC<HubProps> = ({ save, onStart, onArmory, onTree, onSettings, onBuyToken, onDev }) => {
  const [setup, setSetup] = useState<RunPick>(loadLastSetup);
  const cls = CLASSES[setup.classId];
  const move = MOVEMENT[cls.movement];

  const pickClass = (id: ClassId) => {
    if (id === setup.classId) return;
    setSetup({ classId: id, starters: CLASSES[id].starters.slice(0, 2) });
  };
  const toggle = (id: string) => {
    const has = setup.starters.includes(id);
    let next = has ? setup.starters.filter((x) => x !== id) : [...setup.starters, id];
    if (next.length > 2) next = next.slice(next.length - 2); // keep the 2 most recent
    setSetup({ ...setup, starters: next });
  };
  const ready = setup.starters.length === 2;
  const syn = ready ? synergyForPair(setup.starters[0], setup.starters[1]) : undefined;
  const left = cls.starters.find((id) => !setup.starters.includes(id));

  return (
    <div className="sv-title">
      <div className="sv-fire" aria-hidden />
      {onDev && <button className="sv-dev-chip" onClick={onDev}>DEV</button>}
      <h1>Dreadspire</h1>
      <p className="sv-sub">The Prison of the Ley-Vaults</p>

      <div className="sv-wallet">
        <span className="sv-cur-gold">● {save.gold}</span>
        <span className="sv-cur-te">✦ {save.talentEssence}</span>
        <span className="sv-cur-scrap">⚙ {save.scrap}</span>
        <span className="sv-cur-tok">↻ {save.rerollTokens}</span>
      </div>

      <div className="sv-class-tabs" role="tablist">
        {CLASS_ORDER.map((id) => (
          <button
            key={id}
            role="tab"
            aria-selected={id === setup.classId}
            className={`sv-class-tab${id === setup.classId ? ' on' : ''}`}
            style={{ borderColor: CLASSES[id].color }}
            onClick={() => pickClass(id)}
          >
            {CLASSES[id].name}
          </button>
        ))}
      </div>

      <div className="sv-legend">
        <div className="sv-legend-name" style={{ color: cls.color }}>{cls.name}</div>
        <div className="sv-legend-title">{cls.title} · {cls.maxHp} HP · {Math.round(cls.defense * 100)}% Defense</div>
        <p className="sv-legend-flavor">{cls.flavor}</p>
        <div className="sv-move">
          <b>{move.name}</b> (you trigger it, {move.cooldown}s): {cls.movement === 'charge'
            ? 'invulnerable dash that stuns everything you pass through.'
            : 'instant warp with brief invulnerability; leaves a frost afterimage that chills.'}
        </div>
        <div className="sv-pick-label">Pick 2 starters ({setup.starters.length}/2)</div>
        <div className="sv-starters">
          {cls.starters.map((id) => {
            const a = ABILITIES[id];
            const on = setup.starters.includes(id);
            return (
              <button
                key={id}
                className={`sv-starter${on ? ' on' : ''}`}
                style={{ borderColor: on ? a.color : '#424654' }}
                aria-pressed={on}
                onClick={() => toggle(id)}
              >
                <span className="sv-starter-glyph" style={{ color: a.color }}>{a.glyph}</span>
                <span className="sv-starter-name">{a.name}</span>
                <span className="sv-starter-text">{a.description}</span>
              </button>
            );
          })}
        </div>
        <div className="sv-syn-preview">
          {syn ? (
            <>Both at Lv5: <b style={{ color: syn.color }}>{syn.name}</b>. {left && <>{ABILITIES[left].name} can still be drafted.</>}</>
          ) : (
            'Pick two to see their synergy.'
          )}
        </div>
      </div>

      <div className="sv-camp-row">
        <button className="sv-btn" onClick={() => onArmory(setup.classId)}>Armory</button>
        <button className="sv-btn" onClick={() => onTree(setup.classId)}>Skill Tree</button>
        <button className="sv-btn" onClick={onSettings}>Settings</button>
        {onDev && <button className="sv-btn sv-dev-btn" onClick={onDev}>Dev</button>}
        <button
          className="sv-btn"
          disabled={save.gold < SHOP.rerollTokenCost || save.rerollTokens >= SHOP.maxRerollTokens}
          onClick={onBuyToken}
        >
          Reroll ↻ {SHOP.rerollTokenCost}●
        </button>
      </div>

      <button
        className="sv-btn sv-btn-primary"
        disabled={!ready}
        onClick={() => {
          saveSetup(setup);
          onStart(setup);
        }}
      >
        Begin Run
      </button>
      <p className="sv-hint">Move: drag anywhere / WASD · {move.name}: button / Space</p>
    </div>
  );
};
