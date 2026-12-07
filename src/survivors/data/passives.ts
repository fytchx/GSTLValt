// In-run passive cards offered in the 1-of-3 draft. Effects are applied in
// engine/statCalc.ts (runPassiveBonus).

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
};
