// Breakable crates + power-ups (2026-12-08). Crates appear around the hero
// during a run; any area attack (or walking into one) smashes it and it drops
// a power-up that lies on the floor until grabbed. All tuning lives here.

export type PowerUpId = 'heal' | 'lure' | 'fervor' | 'wrath' | 'gold';

export interface PowerUpDef {
  id: PowerUpId;
  name: string;
  /** Short line shown in the pickup banner. */
  text: string;
  color: string;
  /** Icon id in ui/icons. */
  icon: string;
  weight: number;
}

export const POWER_UPS: Record<PowerUpId, PowerUpDef> = {
  heal: { id: 'heal', name: 'Healing Draught', text: 'Restores 30% health', color: '#e0473c', icon: 'procVial', weight: 3 },
  lure: { id: 'lure', name: 'Soul Lure', text: 'Pulls in every Essence shard', color: '#7fd6ff', icon: 'procHand', weight: 2 },
  fervor: { id: 'fervor', name: 'Fervor', text: '+40% Attack Speed and Haste for 10s', color: '#ffb347', icon: 'procStar', weight: 2 },
  wrath: { id: 'wrath', name: 'Wrath Sigil', text: 'Smites every foe nearby', color: '#fff2c2', icon: 'procSkull', weight: 1.4 },
  gold: { id: 'gold', name: 'Gold Cache', text: '+Gold', color: '#ffd147', icon: 'gold', weight: 3 },
};

export const CRATE_RULES = {
  /** First crate after this many seconds, then one every `every` seconds. */
  first: 20,
  every: 24,
  maxAlive: 4,
  spawnMin: 240,
  spawnMax: 460,
  /** Crates further than this from the hero are removed (infinite map). */
  despawn: 900,
  /** Hero walking within this radius smashes it. */
  touchRadius: 26,
  hitRadius: 14,
  /** Power-ups vanish after this long (blink in the last 3s). */
  pickupLife: 20,
  grabRadius: 24,
  heal: 0.3,
  fervorSec: 10,
  fervorBonus: 0.4,
  wrathRadius: 420,
  /** Wrath Sigil damage = base + perMin * minutes elapsed. */
  wrathBase: 60,
  wrathPerMin: 35,
  goldMin: 15,
  goldMax: 35,
};
