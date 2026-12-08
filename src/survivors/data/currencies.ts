// Every persistent currency the save holds. Add a new currency here (and a
// number field with the same key on SaveData) and the HUD rewards, Dev menu
// and anything else that lists currencies picks it up.

export interface CurrencyDef {
  /** Key on SaveData. */
  key: 'gold' | 'talentEssence' | 'scrap' | 'rerollTokens';
  name: string;
  glyph: string;
  color: string;
  /** Dev menu +/- step. */
  devStep: number;
  /** Hard cap (undefined = none). */
  max?: number;
}

export const CURRENCIES: CurrencyDef[] = [
  { key: 'gold', name: 'Gold', glyph: '●', color: '#e0b84a', devStep: 1000 },
  { key: 'talentEssence', name: 'Talent Essence', glyph: '✦', color: '#9e85f2', devStep: 25 },
  { key: 'scrap', name: 'Scrap', glyph: '⚙', color: '#a8b0c2', devStep: 250 },
  { key: 'rerollTokens', name: 'Reroll Tokens', glyph: '↻', color: '#6fcf97', devStep: 1, max: 5 },
];
