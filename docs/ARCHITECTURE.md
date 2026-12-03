# ARCHITECTURE (rules for all work)

Goal: single-player now, co-op later, online later. Build so those are additions, not rewrites. Check every task against these rules. If a task would break one, stop and say so.

1. **Simulation apart from presentation.** Combat rules, cooldowns, resources, damage, enemy AI and loot are plain logic with no reads from HUD or scene paths. UI, animation, VFX and sound listen to events from the simulation. The test suite already runs it headless. Keep it that way.
2. **One damage pipeline.** All damage, healing, absorbs and status effects go through one path carrying source id, target id, ability id, amount, school and flags. Nothing applies damage directly. Pop-up text (every tick), telemetry and later server validation all hook in here.
3. **Stable ids.** Lowercase snake_case string ids for abilities, items, enemies, talent nodes, statuses and zones. Never rename a released id; add an alias. Display names (the glossary) are separate text.
4. **Data driven.** Numbers and behavior parameters live in `data/` or `@export`. A new aspect, ability, item or enemy is new data plus, at most, a small reusable behavior. If it needs a one-off code path, propose a reusable effect type instead.
5. **Effect building blocks.** Abilities are made of small reusable effects (deal damage, apply status, knockback, dash, summon, shield, change resource). Talent keystones change parameters or swap effects. They never special-case an ability id in code.
6. **Seeded randomness.** Crit, procs, loot and generation use a seeded RNG owned by the simulation. Same seed and same inputs give the same result. Cosmetic randomness may use any RNG.
7. **No gameplay state in globals.** Autoloads are services only (settings, data registry, RNG factory). Player state belongs to a player object that could exist more than once.
8. **Simulation time.** Cooldowns, casts and statuses count simulation time on fixed ticks, not frame time.
9. **Versioned saves.** Saves carry a `save_version` and migrations, hold ids and numbers (never node paths), and are separate from settings.
10. **Input becomes intent.** Touch input turns into small commands (move axis, jump, use ability id on target id). The simulation consumes intents. That is what a network would send later.
11. **Roles are tools.** Encounters require tools (interrupt, cleanse, absorb, burst window, mobility, crowd control, taunt) tagged on abilities, not on classes. Any spec can bring them and some do it best.
12. **Performance.** Pool VFX and projectiles, cap enemies and particles, use atlases. Budget is stable 60 FPS on the creator's phone.
13. **No networking code before Stage 3** (see `docs/ROADMAP.md`), but never break rules 1 to 10.

Rules that can be tested get a test (for example: the same seed gives the same fight).
