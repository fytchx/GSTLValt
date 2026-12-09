# Dreadspire: The Ley-Vaults — Seeded Runs, Tactical AI, Events & Game Feel Spec

**Implementation Protocol:**
Build and verify this update in **4 isolated, testable chunks**:
1. **Chunk 1:** Deterministic Seeded PRNG (`rng.ts`) + Centralized Balance Table (`balanceConfig.ts`) + `Banish` & `Pin` Draft Controls.
2. **Chunk 2:** Clever, Telegraphed Enemy AI Steering (`Thrall`, `Stalker`, `Hexer`) + Seeded Formation Waves.
3. **Chunk 3:** Seeded Run Events, Interactive Landmarks (`Blood Shrine`, `Cursed Anvil`, `Shattered Reliquary`), Choice-Based Mini-Boss Chests, `Iron Mimics`, and `Soul-Echo` Ghost Encounters.
4. **Chunk 4:** Game Feel & Portrait Polish (Micro Hit-Stop, Ascending XP Audio Pitch Ramp, Off-Screen Edge Chevrons) + Final Pacing/Loot Tuning Pass.

## Chunk 1: Seeded PRNG, Balance Config & Draft Controls
- `src/survivors/engine/rng.ts`: Mulberry32 deterministic PRNG split into independent sub-streams (`spawnRng`, `eventRng`, `lootRng`, `draftRng`, `combatRng`) + 6-character readable seed codes (e.g., `LEY-94K`).
- `src/survivors/data/balanceConfig.ts`: Centralized XP curve (`Base + (L * Step) + floor(L^1.15)`), class scalars, enemy curves, and drop weights.
- `Banish` (2 charges per run) & `Pin` (1 active slot frozen across rerolls) in `sim.ts` + `LevelUpModal.tsx`.

## Chunk 2: Clever, Telegraphed Enemy AI & Formation Waves
- Thrall: Seek + soft Boids separation.
- Stalker: Predictive intercept + `0.45s` crimson ground claw-line telegraph before lunge.
- Hexer: `240px` orbit ring, `0.85s` purple floor rune telegraph, backpedal under `120px`.
- Seeded formation waves every ~75s: Breach Ring (illuminated 70° gap) + Stalker Phalanx.

## Chunk 3: Run Events, Landmarks, Tactical Chests & Soul-Echoes
- Seeded Floor Mutator at descent start (*Surcharged Ley-Veins*, *Iron Tithe*, *Blood-Haze*).
- 2–3 Interactive Arena Landmarks (*Blood Shrine*, *Cursed Anvil*, *Shattered Reliquary*).
- Mini-Boss Reliquary Chests (3 tactical choices: *Empowerment*, *Awakening*, *Spoils*) + *Iron Mimics*.
- Asynchronous *Soul-Echo* ghost encounters from past runs past minute 3.

## Chunk 4: Game Feel Polish & Portrait Mobile UX
- Micro Hit-Stop (`25–35ms`, `0.4s` cooldown).
- Ascending XP audio pitch ramp (`+0.02` per gem in `1.0s` chain, cap `+0.40`).
- Off-screen edge chevrons (Mini-Bosses Crimson, Chests Gold, Landmarks Violet, Soul-Echoes Cyan).
