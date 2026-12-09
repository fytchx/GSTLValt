// Every persistent currency the save holds. Add a new currency here (and a
// number field with the same key on SaveData) and the HUD rewards, Dev menu
// and anything else that lists currencies picks it up.

export interface CurrencyDef {
  /** Key on SaveData. */
  key: 'gold' | 'scrap' | 'rerollTokens' | 'leyGems';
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
  { key: 'scrap', name: 'Scrap', glyph: '⚙', color: '#a8b0c2', devStep: 250 },
  { key: 'leyGems', name: 'Ley Gems', glyph: '◆', color: '#5fc8ff', devStep: 10 },
  { key: 'rerollTokens', name: 'Reroll Tokens', glyph: '↻', color: '#6fcf97', devStep: 1, max: 5 },
];

/**
 * Ley Gems (SAVE_VERSION 3, replaces Ley Embers and Talent Essence): the
 * premium currency for the class tree, Legendary enchant rerolls and seals.
 * First-guess amounts.
 */
export const LEY_GEM_SOURCES = {
  /** Act clear: Act 1 pays actClear, Act 2+ pays actClearLater. */
  actClear: 3,
  actClearLater: 4,
  /** Survival milestones on a run that was not won (seconds -> gems). */
  survival: [
    { at: 300, gems: 1 },
    { at: 480, gems: 1 },
  ],
  /** Chance per Act Elite kill / per Vault Mimic kill. */
  eliteChance: 0.35,
  mimicChance: 0.5,
  /** Salvaging a Legendary (plus >= 3 pays the higher amount). */
  legendarySalvage: 2,
  legendarySalvagePlus3: 3,
  altarDiscovery: 2,
  dailyQuest: 1,
  /** +1 per this many seconds survived past `endlessFrom`. */
  endlessMilestone: 1,
  endlessEvery: 180,
  endlessFrom: 600,
  /** The Ley Crystal Vein landmark. */
  crystalVein: 1,
};
