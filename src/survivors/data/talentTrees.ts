// Per-Spec 3-Tier Trees (Dreadspire class and spec content):
// - Every spec has its own 3-tier tree (3 Tier-1, 3 Tier-2, 2 Capstone = 8 options).
// - Tier costs: 3 / 6 / 10 Ley Gems (bought once per tier per spec; swapping inside a tier afterwards is free).
// - Tiers follow the spec's own unlock (spec 1 at Class Lv 0, spec 2 at Lv 5, spec 3 at Lv 15).
// - Under Spec Synergy (2 specs active), both specs' picks apply.
// - 100% data-driven: every option uses generic SpecHookSet entries, never special cases in the engine.

import type { ClassId, SpecHookSet } from './classes';

export type SpecTreeTier = 1 | 2 | 3;

export interface SpecTalentNode {
  id: string;
  specId: string;
  tier: SpecTreeTier;
  name: string;
  icon: string;
  tag: 'Mod' | 'Trig' | 'New';
  text: string;
  hooks: SpecHookSet;
}

/** Ley Gem cost to unlock a tier in a spec's tree (swapping picks in a bought tier is free). */
export const SPEC_TREE_TIER_COSTS: Record<SpecTreeTier, number> = {
  1: 3,
  2: 6,
  3: 10,
};

export const SPEC_TREE_TIER_LABELS: Record<SpecTreeTier, string> = {
  1: 'Tier 1',
  2: 'Tier 2',
  3: 'Capstone',
};

const opt = (
  specId: string,
  tier: SpecTreeTier,
  id: string,
  name: string,
  icon: string,
  tag: 'Mod' | 'Trig' | 'New',
  text: string,
  hooks: SpecHookSet,
): SpecTalentNode => ({ id, specId, tier, name, icon, tag, text, hooks });

export const SPEC_TALENT_TREES: Record<string, SpecTalentNode[]> = {
  // ── MAGE ────────────────────────────────────────────────────────────────────
  spec_pyromancy: [
    opt('spec_pyromancy', 1, 'twin_embers', 'Twin Embers', 'fireDamage', 'Mod',
      '+1 Fireball per cast, each 25% weaker.',
      { abilityMods: { fireball: { countAdd: 1, damageMul: -0.25 } } }),
    opt('spec_pyromancy', 1, 'wide_blast', 'Wide Blast', 'aoeRange', 'Mod',
      'Fireball explosion radius +40%.',
      { abilityMods: { fireball: { radiusMul: 0.4 } } }),
    opt('spec_pyromancy', 1, 'slow_burn', 'Slow Burn', 'mastery', 'Mod',
      'Burn lasts 60% longer.',
      { statBonuses: { burnDuration: 0.6 } }),

    opt('spec_pyromancy', 2, 'cinder_rain', 'Cinder Rain', 'fireDamage', 'Trig',
      'Every 5th spell also casts a free Cinder Ring at 80%.',
      { extraEveryNthCasts: [{ n: 5, speedType: 'spell', abilityId: 'cinderRing', scale: 0.8 }] }),
    opt('spec_pyromancy', 2, 'wildfire', 'Wildfire', 'elementDamage', 'Mod',
      'Crit-triggered Fireballs hit at 90% instead of 50%.',
      { onCritOverride: { scale: 0.9 } }),
    opt('spec_pyromancy', 2, 'ashen_vigor', 'Ashen Vigor', 'lifeOnKill', 'Trig',
      'Each kill heals 0.6% Max HP.',
      { statBonuses: { killHeal: 0.006 } }),

    opt('spec_pyromancy', 3, 'meteor_surge', 'Meteor Surge', 'mastery', 'Mod',
      'Ley-Surge casts one Fireball with 3x damage and double radius.',
      { resourceBurstMod: { collapseExtraCastsToSingle: { abilityId: 'fireball', damageMul: 3, radiusMul: 2 } } }),
    opt('spec_pyromancy', 3, 'phoenix_mantle', 'Phoenix Mantle', 'maxHp', 'New',
      'Once per run, a killing blow leaves you at 25% HP and ignites every enemy on screen for 6s.',
      { deathSave: { healPct: 0.25, burnSec: 6 } }),
  ],

  spec_cryomancy: [
    opt('spec_cryomancy', 1, 'wide_frost', 'Wide Frost', 'aoeRange', 'Mod',
      'Frost Nova radius +35%.',
      { abilityMods: { frostNova: { radiusMul: 0.35 } } }),
    opt('spec_cryomancy', 1, 'double_nova', 'Double Nova', 'frostDamage', 'Mod',
      'Frost Nova fires twice, 0.4s apart, each at 70%.',
      { abilityMods: { frostNova: { echoDelay: 0.4, echoScale: 0.7 } } }),
    opt('spec_cryomancy', 1, 'deep_chill', 'Deep Chill', 'frostDamage', 'Mod',
      'Chill lasts 50% longer and slows 15% more.',
      { statBonuses: { chillSlow: 0.15 }, chillDurationMul: 0.5 }),

    opt('spec_cryomancy', 2, 'glacial_pulse', 'Glacial Pulse', 'frostDamage', 'Trig',
      'Every 4th spell also casts a free Frost Nova at 60%.',
      { extraEveryNthCasts: [{ n: 4, speedType: 'spell', abilityId: 'frostNova', scale: 0.6 }] }),
    opt('spec_cryomancy', 2, 'icicle_crits', 'Icicle Crits', 'critChance', 'Trig',
      'Crits cast a free Ice Lance at 60% (0.6s limit).',
      { extraOnCrits: [{ abilityId: 'iceLance', scale: 0.6, icd: 0.6 }] }),
    opt('spec_cryomancy', 2, 'ice_barrier', 'Ice Barrier', 'armor', 'New',
      'Frost Nova grants a shield worth 8% Max HP (6s cooldown).',
      { absorbShieldOnCast: { abilityId: 'frostNova', pctMaxHp: 0.08, cooldown: 6 } }),

    opt('spec_cryomancy', 3, 'absolute_zero', 'Absolute Zero', 'frostDamage', 'Mod',
      'Ley-Surge Novas freeze every enemy they hit for 2s.',
      { resourceBurstMod: { abilityFreezeSec: { abilityId: 'frostNova', sec: 2 } } }),
    opt('spec_cryomancy', 3, 'frozen_heart', 'Frozen Heart', 'resist', 'New',
      'While 3 or more enemies near you are Chilled, take 20% less damage.',
      { nearbyStatusDr: { status: 'chill', count: 3, radius: 220, dr: 0.2 } }),
  ],

  spec_arcanist: [
    opt('spec_arcanist', 1, 'orbital_pair', 'Orbital Pair', 'multicast', 'Mod',
      '+1 Arcane Orb, each lasting 25% shorter.',
      { abilityMods: { arcaneOrb: { countAdd: 1, durationMul: -0.25 } } }),
    opt('spec_arcanist', 1, 'resonant_zap', 'Resonant Zap', 'aoeRange', 'Mod',
      'Arcane Orb zap radius +40%.',
      { abilityMods: { arcaneOrb: { zapRadiusMul: 0.4 } } }),
    opt('spec_arcanist', 1, 'long_orbit', 'Long Orbit', 'haste', 'Mod',
      'Arcane Orbs last 60% longer.',
      { abilityMods: { arcaneOrb: { durationMul: 0.6 } } }),

    opt('spec_arcanist', 2, 'spell_echo', 'Spell Echo', 'multicast', 'Trig',
      'Every 6th spell also casts a free Chain Lightning at 90%.',
      { extraEveryNthCasts: [{ n: 6, speedType: 'spell', abilityId: 'chainLightning', scale: 0.9 }] }),
    opt('spec_arcanist', 2, 'ley_siphon', 'Ley Siphon', 'haste', 'Mod',
      'Ley-Charges fill every 2nd spell instead of every 3rd.',
      { resourceGainMod: { everyDelta: -1 } }),
    opt('spec_arcanist', 2, 'blink_orb', 'Blink Orb', 'pull', 'Trig',
      'Blink leaves an Arcane Orb where you started.',
      { dashArriveAbility: { abilityId: 'arcaneOrb', scale: 1 } }),

    opt('spec_arcanist', 3, 'arcane_torrent', 'Arcane Torrent', 'multicast', 'Mod',
      'Ley-Surge casts 5 times instead of 3, with no cooldown refund.',
      { resourceBurstMod: { extraCastsOverride: 4, cooldownRefundOverride: 0 } }),
    opt('spec_arcanist', 3, 'spellweaver', 'Spellweaver', 'mastery', 'New',
      'A Multi-Cast copy can roll Multi-Cast again at half the chance (1 extra roll max).',
      { chainedMulticast: { factor: 0.5, maxExtra: 1 } }),
  ],

  // ── WARRIOR ─────────────────────────────────────────────────────────────────
  spec_arms: [
    opt('spec_arms', 1, 'overhead_blow', 'Overhead Blow', 'critDamage', 'Mod',
      'Heroic Strike +35% damage, 25% slower.',
      { abilityMods: { heroicStrike: { damageMul: 0.35, cooldownMul: 0.25 } } }),
    opt('spec_arms', 1, 'cleaving_follow_through', 'Cleaving Follow-through', 'aoeRange', 'Mod',
      'Heroic Strike splash radius +50%.',
      { abilityMods: { heroicStrike: { radiusMul: 0.5 } } }),
    opt('spec_arms', 1, 'long_reach', 'Long Reach', 'aoeRange', 'Mod',
      'Heroic Strike range +40%.',
      { abilityMods: { heroicStrike: { rangeMul: 0.4 } } }),

    opt('spec_arms', 2, 'colossus_smash', 'Colossus Smash', 'crit', 'Trig',
      'Every 5th melee cast also casts a free Heroic Strike at 250% that breaks armor (+25% damage taken for 4s).',
      { extraEveryNthCasts: [{ n: 5, tag: 'melee', abilityId: 'heroicStrike', scale: 2.5, armorBreakSec: 4, armorBreakBonus: 0.25 }] }),
    opt('spec_arms', 2, 'executioners_resolve', "Executioner's Resolve", 'critChance', 'Mod',
      'Execute bonus-damage threshold rises from 30% to 40% HP.',
      { executeOverride: { belowPct: 0.4 } }),
    opt('spec_arms', 2, 'second_wind', 'Second Wind', 'lifeOnKill', 'Trig',
      'Each kill heals 0.8% Max HP.',
      { statBonuses: { killHeal: 0.008 } }),

    opt('spec_arms', 3, 'mortal_strike', 'Mortal Strike', 'critDamage', 'Mod',
      'Bloodrage makes the next Heroic Strike hit 3 times at +50% damage and break armor.',
      { resourceBurstMod: { abilityMultiHit: { abilityId: 'heroicStrike', hits: 3, damageBonus: 0.5, armorBreakSec: 4, armorBreakBonus: 0.25 } } }),
    opt('spec_arms', 3, 'deathblow', 'Deathblow', 'haste', 'New',
      "Killing an enemy under 30% HP refunds half of Heroic Strike's cooldown.",
      { killCooldownRefund: { abilityId: 'heroicStrike', belowPct: 0.3, refundFraction: 0.5 } }),
  ],

  spec_fury: [
    opt('spec_fury', 1, 'wide_sweep', 'Wide Sweep', 'aoeRange', 'Mod',
      'Cleave arc +35% and range +35%.',
      { abilityMods: { cleave: { arcMul: 0.35, rangeMul: 0.35 } } }),
    opt('spec_fury', 1, 'whirl', 'Whirl', 'aoeRange', 'Mod',
      'Cleave hits all the way around you.',
      { abilityMods: { cleave: { fullCircle: true } } }),
    opt('spec_fury', 1, 'hemorrhage', 'Hemorrhage', 'crit', 'New',
      'Cleave applies one Bleed stack to every enemy hit.',
      { abilityMods: { cleave: { applyBleed: true } } }),

    opt('spec_fury', 2, 'rending_blows', 'Rending Blows', 'crit', 'Mod',
      'Rend stacks to 8 instead of 5 and bleeds last 25% longer.',
      { bleedMaxStacksAdd: 3, bleedDurationMul: 0.25 }),
    opt('spec_fury', 2, 'throwing_frenzy', 'Throwing Frenzy', 'multicast', 'Trig',
      'Every 4th melee cast also hurls a free Throwing Axe.',
      { extraEveryNthCasts: [{ n: 4, tag: 'melee', abilityId: 'throwingAxe', scale: 1 }] }),
    opt('spec_fury', 2, 'rampage', 'Rampage', 'haste', 'Mod',
      'Fury from casting rises from 8 to 12.',
      { resourceGainMod: { onCastAmountOverride: 12 } }),

    opt('spec_fury', 3, 'crimson_tide', 'Crimson Tide', 'critDamage', 'Mod',
      'During Bloodrage, bleeds tick at double speed.',
      { resourceBurstMod: { burstDotTickMult: 2 } }),
    opt('spec_fury', 3, 'open_veins', 'Open Veins', 'crit', 'New',
      'When a bleeding enemy dies, its Bleed stacks spread to nearby enemies.',
      { spreadStatusOnDeath: { status: 'bleed', radius: 130 } }),
  ],

  spec_protection: [
    opt('spec_protection', 1, 'wide_clap', 'Wide Clap', 'aoeRange', 'Mod',
      'Thunder Clap radius +35%.',
      { abilityMods: { thunderClap: { radiusMul: 0.35 } } }),
    opt('spec_protection', 1, 'concussive_clap', 'Concussive Clap', 'armor', 'Mod',
      'Thunder Clap stuns for 0.6s.',
      { abilityMods: { thunderClap: { stunSec: 0.6 } } }),
    opt('spec_protection', 1, 'reverberation', 'Reverberation', 'multicast', 'Mod',
      'Thunder Clap repeats 0.5s later at 60%.',
      { abilityMods: { thunderClap: { repeatDelay: 0.5, repeatScale: 0.6 } } }),

    opt('spec_protection', 2, 'spiked_plate', 'Spiked Plate', 'thorns', 'Mod',
      'Thorns Thunder Clap hits for 100% instead of 60% (0.8s limit).',
      { onHurtOverride: { scale: 1.0, icd: 0.8 } }),
    opt('spec_protection', 2, 'hold_the_line', 'Hold the Line', 'haste', 'Trig',
      "Each hit you take cuts Charge's cooldown by 0.3s (0.5s limit).",
      { extraOnHurtCdrs: [{ abilityId: '_dash', seconds: 0.3, icd: 0.5 }] }),
    opt('spec_protection', 2, 'iron_resolve', 'Iron Resolve', 'maxHp', 'New',
      'Shield Wall also heals 10% Max HP.',
      { healOnDashPct: 0.1 }),

    opt('spec_protection', 3, 'last_stand', 'Last Stand', 'maxHp', 'New',
      'Once per run, a killing blow leaves you at 30% HP with +30% damage for 8s.',
      { deathSave: { healPct: 0.3, damageBonus: 0.3, damageDur: 8 } }),
    opt('spec_protection', 3, 'unbreakable', 'Unbreakable', 'armor', 'New',
      'Bloodrage also grants a shield worth 15% Max HP.',
      { absorbShieldOnBurst: { pctMaxHp: 0.15 } }),
  ],

  // ── PALADIN ─────────────────────────────────────────────────────────────────
  spec_vindication: [
    opt('spec_vindication', 1, 'crushing_blow', 'Crushing Blow', 'critDamage', 'Mod',
      "Zealot's Strike +35% damage, 20% slower.",
      { abilityMods: { zealotStrike: { damageMul: 0.35, cooldownMul: 0.2 } } }),
    opt('spec_vindication', 1, 'holy_splash', 'Holy Splash', 'aoeRange', 'Mod',
      "Zealot's Strike splash radius +50%.",
      { abilityMods: { zealotStrike: { radiusMul: 0.5 } } }),
    opt('spec_vindication', 1, 'second_blow', 'Second Blow', 'multicast', 'Mod',
      "Zealot's Strike hits twice, the second at 50%.",
      { abilityMods: { zealotStrike: { echoDelay: 0.12, echoScale: 0.5 } } }),

    opt('spec_vindication', 2, 'righteous_verdict', 'Righteous Verdict', 'critDamage', 'Mod',
      'Crit-called Judgments hit at 100% instead of 60%.',
      { onCritOverride: { scale: 1.0 } }),
    opt('spec_vindication', 2, 'zeal_strike', 'Zeal Strike', 'elementDamage', 'Trig',
      'Every 3rd Strike also casts a free Brand of Faith.',
      { extraEveryNthCasts: [{ n: 3, abilityMatch: 'zealotStrike', abilityId: 'brandOfFaith', scale: 1 }] }),
    opt('spec_vindication', 2, 'zeal_surge', 'Zeal Surge', 'critChance', 'New',
      'Each crit grants 1 Zeal.',
      { resourceOnCrit: 1 }),

    opt('spec_vindication', 3, 'wrath_of_the_spire', 'Wrath of the Spire', 'multicast', 'Mod',
      'Zealotry also calls down 5 Judgment hammers at 50% each.',
      { resourceBurstMod: { bonusProjectiles: { abilityId: 'judgment', count: 5, scale: 0.5 } } }),
    opt('spec_vindication', 3, 'divine_hammer', 'Divine Hammer', 'critDamage', 'Trig',
      'Every 5th Strike is a 300% smite that stuns for 1s.',
      { extraEveryNthCasts: [{ n: 5, abilityMatch: 'zealotStrike', abilityId: 'judgment', scale: 3, stunSec: 1 }] }),
  ],

  spec_inquisition: [
    opt('spec_inquisition', 1, 'broad_wave', 'Broad Wave', 'aoeRange', 'Mod',
      'Purging Flame arc +40%, range +25%.',
      { abilityMods: { purgingFlame: { arcMul: 0.4, rangeMul: 0.25 } } }),
    opt('spec_inquisition', 1, 'twin_waves', 'Twin Waves', 'multicast', 'Mod',
      'A second Purging Flame wave rolls out behind you.',
      { abilityMods: { purgingFlame: { reverseWave: true } } }),
    opt('spec_inquisition', 1, 'cinder_edge', 'Cinder Edge', 'fireDamage', 'Trig',
      'Each Purging Flame cast also drops Hallowed Ground at 40%.',
      { extraEveryNthCasts: [{ n: 1, abilityMatch: 'purgingFlame', abilityId: 'hallowedGround', scale: 0.4 }] }),

    opt('spec_inquisition', 2, 'searing_brand', 'Searing Brand', 'elementDamage', 'Mod',
      'Burn and bleed bonus rises from 35% to 60%.',
      { dotTickRateMultOverride: 1.6 }),
    opt('spec_inquisition', 2, 'purging_pulse', 'Purging Pulse', 'mastery', 'Trig',
      'Every 4th spell also casts a free Blessed Banner pulse at 60%.',
      { extraEveryNthCasts: [{ n: 4, speedType: 'spell', abilityId: 'blessedBanner', scale: 0.6 }] }),
    opt('spec_inquisition', 2, 'zealots_feast', "Zealot's Feast", 'lifeOnKill', 'Mod',
      'Kill healing rises from 0.5% to 1% Max HP.',
      { onKillHealPctOverride: 0.01 }),

    opt('spec_inquisition', 3, 'pyre_of_the_faithful', 'Pyre of the Faithful', 'fireDamage', 'Mod',
      'Zealotry drops 3 Hallowed Grounds around you instead of 1.',
      { resourceBurstMod: { bonusCount: 3 } }),
    opt('spec_inquisition', 3, 'searing_ward', 'Searing Ward', 'elementDamage', 'New',
      'Enemies standing on Hallowed Ground are branded and take 20% more damage from all sources for 4s.',
      { groundDebuff: { abilityId: 'hallowedGround', damageTakenBonus: 0.2, dur: 4 } }),
  ],

  spec_sentinel: [
    opt('spec_sentinel', 1, 'heavy_hammer', 'Heavy Hammer', 'critDamage', 'Mod',
      'Judgment smite damage +35%.',
      { abilityMods: { judgment: { damageMul: 0.35 } } }),
    opt('spec_sentinel', 1, 'twin_hammers', 'Twin Hammers', 'multicast', 'Mod',
      '+1 Judgment hammer.',
      { abilityMods: { judgment: { countAdd: 1 } } }),
    opt('spec_sentinel', 1, 'consecrated_reach', 'Consecrated Reach', 'aoeRange', 'Mod',
      'Judgment smite radius +40%.',
      { abilityMods: { judgment: { radiusMul: 0.4 } } }),

    opt('spec_sentinel', 2, 'retribution', 'Retribution', 'thorns', 'Trig',
      'Getting hit casts a free Judgment at 50% (1.5s limit).',
      { extraOnHurts: [{ abilityId: 'judgment', scale: 0.5, icd: 1.5 }] }),
    opt('spec_sentinel', 2, 'long_barrier', 'Long Barrier', 'armor', 'Mod',
      'The Barrier dash lasts 50% longer.',
      { dashMod: { durationMul: 0.5 } }),
    opt('spec_sentinel', 2, 'mending_faith', 'Mending Faith', 'maxHp', 'New',
      'When Zeal fills, heal 15% Max HP.',
      { healOnBurstPct: 0.15 }),

    opt('spec_sentinel', 3, 'zealous_bulwark', 'Zealous Bulwark', 'thorns', 'New',
      'Zealotry grants a shield worth 20% Max HP and doubles thorns for 5s.',
      { absorbShieldOnBurst: { pctMaxHp: 0.2, doubleThornsSec: 5 } }),
    opt('spec_sentinel', 3, 'immovable', 'Immovable', 'resist', 'New',
      'After standing still for 1s, take 25% less damage and cast Judgment 25% faster.',
      { standingStillBuff: { delay: 1, dr: 0.25, abilityId: 'judgment', hasteBonus: 0.25 } }),
  ],

  // =================================================================== HUNTER
  spec_beastmaster: [
    opt('spec_beastmaster', 1, 'second_hound', 'Second Hound', 'multicast', 'New',
      '+1 pet, each inheriting 15% less damage.',
      { abilityMods: { companionHound: { petCountAdd: 1, petDamageInheritDelta: -0.15 } } }),
    opt('spec_beastmaster', 1, 'alpha_hound', 'Alpha Hound', 'damage', 'Mod',
      'One pet that inherits 90% damage and 70% HP and is 25% larger.',
      { abilityMods: { companionHound: { petDamageInherit: 0.90, petHpInherit: 0.70, petScale: 1.25 } } }),
    opt('spec_beastmaster', 1, 'rending_bite', 'Rending Bite', 'bleedDamage', 'New',
      'Pet attacks apply Bleed.',
      { petApplyBleed: true }),
    opt('spec_beastmaster', 2, 'hunters_command', "Hunter's Command", 'attackSpeed', 'New',
      'Every 5th shot orders your pets to leap for a free slam at 150%.',
      { petCommandNth: { n: 5, tag: 'projectile', scale: 1.5 } }),
    opt('spec_beastmaster', 2, 'pack_tactics', 'Pack Tactics', 'crit', 'New',
      '+8% Crit Chance for each living pet.',
      { perPetCrit: 0.08 }),
    opt('spec_beastmaster', 2, 'fast_recall', 'Fast Recall', 'haste', 'Mod',
      'A dead pet returns after 4s instead of 10s.',
      { abilityMods: { companionHound: { petRespawnSec: 4 } } }),
    opt('spec_beastmaster', 3, 'stampede', 'Stampede', 'fury', 'New',
      "Eagle's Eye also summons 3 temporary beasts for 6s.",
      { tempSummonOnBurst: { count: 3, duration: 6, damageInherit: 0.45 } }),
    opt('spec_beastmaster', 3, 'spirit_bond', 'Spirit Bond', 'maxHp', 'New',
      'While your pet lives you take 15% less damage; when it dies you deal 20% more for 5s.',
      { livingPetDr: 0.15, onPetDeathDamageBuff: { bonus: 0.20, duration: 5 } }),
  ],
  spec_marksman: [
    opt('spec_marksman', 1, 'piercing_barb', 'Piercing Barb', 'crit', 'Mod',
      'Aimed Shot gains +2 pierce.',
      { abilityMods: { aimedShot: { pierceAdd: 2 } } }),
    opt('spec_marksman', 1, 'heavy_draw', 'Heavy Draw', 'damage', 'Mod',
      'Aimed Shot +40% damage, 25% slower.',
      { abilityMods: { aimedShot: { damageMul: 1.40, cooldownMul: 1.25 } } }),
    opt('spec_marksman', 1, 'twin_shot', 'Twin Shot', 'multicast', 'Mod',
      '+1 Aimed Shot arrow in a narrow fan.',
      { abilityMods: { aimedShot: { countAdd: 1 } } }),
    opt('spec_marksman', 2, 'chain_shot', 'Chain Shot', 'attackSpeed', 'Trig',
      'Crits cast a free Multi-Shot at 60% (0.6s limit).',
      { extraOnCrits: [{ abilityId: 'multiShot', scale: 0.60, icd: 0.6 }] }),
    opt('spec_marksman', 2, 'steady_aim', 'Steady Aim', 'mastery', 'New',
      'Standing still for 1s grants +20% damage.',
      { standingStillBuff: { delay: 1.0, damageBonus: 0.20 } }),
    opt('spec_marksman', 2, 'hunters_mark', "Hunter's Mark", 'crit', 'New',
      'The first arrow to hit an enemy marks it, and marked enemies take 15% more damage for 6s.',
      { markOnHit: { bonusDamage: 0.15, duration: 6, firstHitOnly: true } }),
    opt('spec_marksman', 3, 'kill_zone', 'Kill Zone', 'crit', 'Mod',
      "During Eagle's Eye, the next 5 shots always crit and pierce everything.",
      { burstGuaranteedCrit: { charges: 5, pierceAll: true } }),
    opt('spec_marksman', 3, 'snipers_patience', "Sniper's Patience", 'crit', 'Mod',
      "Aimed Shot's cooldown is 30% longer, and it always crits.",
      { abilityMods: { aimedShot: { cooldownMul: 1.30, alwaysCrit: true } } }),
  ],
  spec_trapwright: [
    opt('spec_trapwright', 1, 'wider_snare', 'Wider Snare', 'aoeRange', 'Mod',
      'Trap radius +40%.',
      { abilityMods: { snareTrap: { radiusMul: 1.40 } } }),
    opt('spec_trapwright', 1, 'double_trap', 'Double Trap', 'multicast', 'Mod',
      'Each cast drops 2 traps about 90 px apart.',
      { abilityMods: { snareTrap: { trapCount: 2 } } }),
    opt('spec_trapwright', 1, 'fast_arming', 'Fast Arming', 'haste', 'Mod',
      'Arming time 0.6s to 0.2s, cooldown 20% shorter.',
      { abilityMods: { snareTrap: { trapArmMul: 0.333, cooldownMul: 0.80 } } }),
    opt('spec_trapwright', 2, 'mine_roll', 'Mine Roll', 'moveSpeed', 'Mod',
      'Trap Roll drops a trap at both the start and the end of the roll.',
      { dashDropsTrapAtDest: true }),
    opt('spec_trapwright', 2, 'burning_residue', 'Burning Residue', 'fireDamage', 'New',
      'Detonated traps leave burning ground for 3s.',
      { trapBurnGround: { duration: 3, scale: 0.45 } }),
    opt('spec_trapwright', 2, 'lingering_snare', 'Lingering Snare', 'aoeRange', 'Mod',
      'Enemies hit by a trap stay slowed by 50% for 3s.',
      { abilityMods: { snareTrap: { trapSlow: 0.50, trapSlowSec: 3 } } }),
    opt('spec_trapwright', 3, 'minefield', 'Minefield', 'fury', 'Mod',
      "Eagle's Eye instantly drops 6 traps around you.",
      { trapDropOnBurst: { count: 6, radius: 130 } }),
    opt('spec_trapwright', 3, 'chain_detonation', 'Chain Detonation', 'damage', 'New',
      'A detonating trap sets off traps within 120 px, each link adding 30% damage.',
      { trapChain: { range: 120, damageStep: 0.30 } }),
  ],
};

/** Helper: list all nodes in a spec's tree. */
export function specTreeNodes(specId: string): SpecTalentNode[] {
  return SPEC_TALENT_TREES[specId] ?? [];
}

/** Helper: find a node across all spec trees by id (and optional specId). */
export function findSpecTalentNode(nodeId: string, specId?: string): SpecTalentNode | undefined {
  if (specId) return SPEC_TALENT_TREES[specId]?.find((n) => n.id === nodeId);
  for (const list of Object.values(SPEC_TALENT_TREES)) {
    const found = list.find((n) => n.id === nodeId);
    if (found) return found;
  }
  return undefined;
}

/** Legacy v1/v2 talent cost lookup kept for migration refunds. */
export const LEGACY_TALENT_COST: Record<string, number> = {
  might: 1, skin: 1, stride: 1, tempo: 2, pull: 2, vigor: 2, mastery: 3, dash: 3, keystone: 6,
};

/** @deprecated Kept empty-safe for any legacy references; use SPEC_TALENT_TREES. */
export const TALENT_TREES: Record<ClassId, SpecTalentNode[]> = {
  warrior: [
    ...SPEC_TALENT_TREES.spec_arms,
    ...SPEC_TALENT_TREES.spec_fury,
    ...SPEC_TALENT_TREES.spec_protection,
  ],
  mage: [
    ...SPEC_TALENT_TREES.spec_pyromancy,
    ...SPEC_TALENT_TREES.spec_cryomancy,
    ...SPEC_TALENT_TREES.spec_arcanist,
  ],
  paladin: [
    ...SPEC_TALENT_TREES.spec_vindication,
    ...SPEC_TALENT_TREES.spec_inquisition,
    ...SPEC_TALENT_TREES.spec_sentinel,
  ],
  hunter: [
    ...SPEC_TALENT_TREES.spec_beastmaster,
    ...SPEC_TALENT_TREES.spec_marksman,
    ...SPEC_TALENT_TREES.spec_trapwright,
  ],
};
