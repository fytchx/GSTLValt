# ROADMAP (gates, not dates)

Do not start a stage until the previous exit is met. Long-term design lives in `docs/DESIGN.md` and the design bible.

**Stage 1: Vertical slice (now).** Guardian and Fire kits, arena, five enemies, controls and settings, stable performance, telemetry. Exit: 20 minutes of play is fun, and the architecture audit (T31) has no blocking items.

**Stage 2: Framework proof.** Abilities, resources, statuses and talent nodes fully data driven. A 6-slot loadout you can swap outside combat. Four-piece armor sets with three tiers. A seeded generated Ward. A third aspect with a different resource (Rogue Assassination, Energy and combo points). Exit: adding an aspect is mostly data.

**Stage 3: Co-op.** Two players in one Ward through a headless Godot server. Intents, lag handling, shared seeds. Exit: two phones finish a Ward.

**Stage 4: Online services.** Accounts, Covenants, economy, world bosses, creator tools. Needs a backend budget.

Suggested aspect order after the first three: Paladin Templar, Mage Frost, Warrior Wrath, Mage Stormcaller, Rogue Shadow, then the rest. Hunter pets come last. Holy and other support-heavy aspects only matter once co-op exists.
