// In-run passive cards offered in the 1-of-3 draft and DevMenu.
// Effects are applied in engine/sim.ts (choose, recompute, hurtEnemy, killEnemy).

export const MAX_PASSIVE_LEVEL = 5;

export interface PassiveDef {
  id: string;
  name: string;
  glyph: string;
  color: string;
  description: string;
}

export const PASSIVES: Record<string, PassiveDef> = {
  vitality: { id: 'vitality', name: 'Vitality', glyph: '+', color: '#cf3f34', description: '+20 max health and heal 20.' },
  swiftness: { id: 'swiftness', name: 'Swiftness', glyph: '»', color: '#6fd182', description: '+8% move speed.' },
  greed: { id: 'greed', name: 'Essence Pull', glyph: '◇', color: '#9e85f2', description: '+35% Essence pickup radius.' },
  fury: { id: 'fury', name: 'Battle Fury', glyph: '!', color: '#d45238', description: '+10% damage with all abilities.' },
  vampiricTouch: { id: 'vampiricTouch', name: 'Vampiric Touch', glyph: '♥', color: '#e05368', description: 'Kills restore 0.4% Max HP per rank.' },
  leyPrism: { id: 'leyPrism', name: 'Ley-Prism', glyph: '◈', color: '#7fd6ff', description: '+1 projectile on projectile skills (ranks 1, 3, 5) and +8% projectile damage per rank.' },
  echoingStrikes: { id: 'echoingStrikes', name: 'Echoing Strikes', glyph: '◎', color: '#f0b849', description: '+12% AoE radius and +6% Mastery per rank.' },
  rimeGlass: { id: 'rimeGlass', name: 'Rime-Glass', glyph: '❄', color: '#8fe3ff', description: 'Chilled or Frozen foes shatter on death for 25% Max HP AoE damage per rank.' },
  bloodthirst: { id: 'bloodthirst', name: 'Bloodthirst', glyph: '⚔', color: '#eb5757', description: '+1% Attack Speed per 15 kills (up to +10% per rank).' },
  ironVow: { id: 'ironVow', name: 'Iron Vow', glyph: '⛨', color: '#d8a84a', description: '+15% Damage and +4% Defense per rank while below 60% HP.' },
  quickening: { id: 'quickening', name: 'Quickening', glyph: '⚡', color: '#64b5f6', description: '+8% Haste per rank.' },
  precision: { id: 'precision', name: 'Precision', glyph: '✦', color: '#ffd147', description: '+6% Crit Chance per rank.' },
};
