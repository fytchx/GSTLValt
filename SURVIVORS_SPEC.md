# Survivors pivot: locked design (first playable slice)

Source: Zane, 2026-12-07.

1. Strip RPG bloat for Slice 1: hide gear, loot drops, inventory/forge overlays
   and talent trees in the survivors flow. Keep the files dormant/gated so
   existing tests keep passing until cleanup.
2. Two legends: Warrior (spec: Guardian) and Mage (spec: Pyromancer). Data
   keeps room for more specs per legend; 1 selectable spec each in Slice 1.
3. Loop: open game > campfire scene with both legends > pick legend > pick
   spec > Confirm > minimal hub with an Outland-style portal > walking into
   the portal starts a run.
4. First map, The Prison: 10-minute survival run, Warden spawns at 10:00.
   - Chain Thrall (swarmer): slow melee horde unit, pack pressure.
   - Cell Stalker (rusher): fast flanker, punishes standing still.
   - Ash Hexer (ranged/hazard): keeps distance, slow telegraphed shots/hazards.
   - The Warden (boss): 2-3 telegraphed attacks (slam/cleave lane,
     shockwave/add call), enrage below ~35% HP.
5. In-run progression: player only moves, abilities auto-fire on cooldowns.
   XP gems magnetize on proximity; level-up pauses for Pick 1 of 3.
6. Meta-progression: none in Slice 1 (run stats/timer only).
