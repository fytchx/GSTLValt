// Breakable crates + power-ups (2026-12-08). Crates appear around the hero
// during a run; any area attack (or walking into one) smashes it and it drops
// a power-up that lies on the floor until grabbed. All tuning lives here.

export type PowerUpId = 'heal' | 'lure' | 'fervor' | 'wrath' | 'gold' | 'leyGemShard' | 'magnetOrb' | 'frenzyTonic';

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
  // Progression v3 (section 8)
  leyGemShard: { id: 'leyGemShard', name: 'Ley Gem Shard', text: '+1 Ley Gem at run end', color: '#6fe3ff', icon: 'leyEmber', weight: 0.6 },
  magnetOrb: { id: 'magnetOrb', name: 'Magnet Orb', text: 'Pulls in every shard and widens pickup for 20s', color: '#b48cff', icon: 'procHand', weight: 1.5 },
  frenzyTonic: { id: 'frenzyTonic', name: 'Frenzy Tonic', text: '+30% damage and a burst of speed for 8s', color: '#ff6a4a', icon: 'procVial', weight: 1.5 },
};

export const CRATE_RULES = {
  /** First crate after this many seconds, then one every `every` seconds. */
  first: 85,
  every: 75,
  maxAlive: 2,
  spawnMin: 240,
  spawnMax: 460,
  /** Crates further than this from the hero are removed (infinite map). */
  despawn: 1400,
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
