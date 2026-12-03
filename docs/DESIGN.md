> **REFERENCE ONLY.** This is the game design document. It is not the rulebook for how an AI should work.
> Process rules live in the root `CLAUDE.md` and win on any conflict about workflow.
> Read this file only when a request touches game design (classes, specs, items, chamber flow).

# CLAUDE.md — DSTLV: MASTER ARCHITECTURAL BLUEPRINT & AI COLLABORATION GUIDE

> **REPOSITORY STATUS:** Fresh repository (`DSTLV`). This document is the **single source of truth** for the project's architecture, gameplay mechanics, mathematical formulas, scope boundaries, and AI collaboration workflow.
>
> **CRITICAL DIRECTIVE FOR ALL AI ASSISTANTS:** Any AI reading this file—whether initializing the repository from scratch or picking up from the latest GitHub commit—must read this entire document before writing code. **NEVER guess or silently invent mechanics, UI layouts, or systems.** Whenever requirements are ambiguous or need creative input, **stop and prompt the creator with concise, plain-English Q&A options**.

---

## 1. CREATOR CONTEXT & MANDATORY AI WORKFLOW (READ FIRST)
* **Who You Are Working With:** The creator is not a professional programmer—they are a visionary game designer who uses AI brainstorming sessions to expand mechanical ideas and relies on AI coding assistants (like you) to architect and implement clean, working **Godot 4.3+ (GDScript)** code.
* **Core Collaboration Rules:**
  1. **Prompt Instead of Guessing:** If you are unsure how a mechanic, UI anchor, stat interaction, or visual asset should behave, **ask the creator first** with clear, jargon-free choices. Never make silent architectural assumptions.
  2. **One Isolated Section at a Time:** Build the repository incrementally. Never dump massive, multi-system rewrites or 15 new files at once. Implement **one isolated module at a time**, confirm it compiles cleanly, and let the creator test it before moving on.
  3. **Seamless GitHub Handoff:** Structure the repository cleanly (`scenes/`, `scripts/`, `data/`, `assets/`, `docs/`) and maintain a concise `BUILD_STATUS.md` (or update the bottom section of this file) after every completed milestone so any new AI session can pull the latest commit and immediately know what is built, what is in progress, and what is next.
  4. **Expect Pivots & Stay Data-Driven:** The creator discovers what feels fun through playtesting and Q&A. Keep all combat stats, spells, items, and specs decoupled in data files (`.tres` / `.json`) so tuning numbers or altering rules never requires rewriting core engine code.
  5. **Placeholder-First Gate:** Build and verify every new mechanic using crisp geometric shapes (`ColorRect`, `Polygon2D`, clean debug outlines) before spending time on final art or sprite polish.

---

## 2. GAME OVERVIEW & CORE VISION
* **Project Name:** **DSTLV** (*Dreadspire: The Ley-Vaults*)
* **Genre:** A direct-control, 2D side-scrolling Action RPG ("Pocket-MMO" dungeon crawler) built for vertical mobile play.
* **Design Philosophy:** Translates the soul of classic *World of Warcraft* classes, resource loops, and itemization into a tight, tactile, pocket-sized mobile platformer ARPG paired with original dark-fantasy lore and content.
* **Target Platform & Engine:**
  * **Engine:** Godot 4.3+ (GDScript, Mobile/Compatibility renderer)
  * **Orientation & Resolution:** Portrait mode (`720x1280` base resolution, responsive scaling)
  * **Build Pipeline:** Automated GitHub Actions workflow compiling debug Android APKs on push.

---

## 3. SCREEN ARCHITECTURE & MOBILE CONTROLS (65/35 SPLIT)

### A. Viewport Split (`720x1280` Portrait)
* **Top 65% (`720x832`) — Combat Viewport:** Direct-control 2D side-scrolling platformer arena. Multi-tiered dungeon chambers roughly **2x the size of a single screen** (`~20x8` to `24x10` tiles at `64px` per tile), with partial sight/fog-of-war shroud around unexplored edges so the player actively explores the instance.
* **Bottom 35% (`720x448`) — Action Console:** Ergonomic two-thumb mobile control deck.

### B. Left Thumb: Movement & Spec Feel
* **Floating 360° Virtual Joystick (Default):** Smooth analog movement and jumping. Must remain active and **hover smoothly over other UI elements** if the player keeps their thumb held down and drags outside the joystick's initial boundary frame.
* **Alternative Input Option:** Toggleable directional Arrow Keys / D-Pad mode.
* **Spec Movement Profiles:** Character velocity scales smoothly with the `movement_speed` stat, and specs can define lightweight movement modifiers in data (e.g., an agile build gets snappier jump takeoff/air acceleration, while a heavy tank spec feels more grounded).

### C. Right Thumb: `1x2x3` Staircase Hotbar & Overlays
* **Staircase Active Hotbar (`1x2x3`):** Up to **6 Active Abilities** arranged in an ergonomic right-thumb staircase:
  * Bottom row: 3 buttons (`Slot 1`, `Slot 2`, `Slot 3`)
  * Middle row: 2 buttons (`Slot 4`, `Slot 5`)
  * Top row: 1 button (`Slot 6`)
* **Strict Active vs. Passive Separation:** Every slot on the `1x2x3` staircase hotbar **must** be an activated skill (attacks, heals, defensive cooldowns, mobility). All passive abilities, buffs, and on-hit proc effects live inside a separate **Passives & Effects Overlay Menu** (plus a clean quick-trigger if an active Trinket is equipped).
* **Future-Proof Modular UI:** Structure UI nodes with clean containers/anchors so a full **HUD Layout Editor** (drag, resize, left/right mirror flip saved to JSON) can be layered in cleanly post-slice.

---

## 4. COMBAT MECHANICS, TARGETING & FORMULAS

### A. Targeting System
* **Auto-Target Default:** Combat revolves around smart automatic targeting (nearest/highest-priority enemy in front of the player within range) so classes play smoothly on mobile without tedious tapping.
* **Manual Facing Toggle:** Players can toggle auto-targeting off in settings/HUD, causing directional spells and attacks to fire straight in the direction the character is currently facing. Positioning, high ground, and dodging telegraphs carry primary tactical weight.

### B. Weapon Auto-Attack Engine (Separate from Class Spells)
Every equipped weapon has its own built-in auto-attack independent of hotbar abilities, defined in data by:
* `damage_min` / `damage_max` (base damage range)
* `aps` (base Attacks Per Second)
* `range_tiles` (converted to pixels via `64px` tile scale)
* `damage_school` (`Physical`, `Fire`, `Frost`, `Arcane`, `Shadow`, `Holy`, `Nature`)
* `is_ranged` (`bool`)

**Movement & Auto-Attack Rules:**
* **Melee Auto-Attacks (`is_ranged == false`):** Swing freely while moving and jumping.
* **Ranged Auto-Attacks (`is_ranged == true`):** Require the player to **stop moving (`velocity == Vector2.ZERO`)** to fire, creating classic kiting and stutter-step depth.
* **Casting Lockout:** Auto-attack swing timers pause while actively casting a spell with a cast bar.

### C. Spell Cast-While-Moving Rules
* Every spell resource includes `can_cast_while_moving: bool`:
  * `true`: Can be cast on the run (e.g., Fire Mage's *Scorch*—lower damage, used while kiting to ramp up procs).
  * `false`: Roots the player during the cast bar (e.g., Fire Mage's *Fireball*—longer cast time, high damage).

### D. Universal Haste Formula (Zero Manual Tuning)
All time-based combat mechanics scale automatically from a single multiplicative Haste percentage (`haste_pct`, e.g., `0.25` for 25% Haste):
* $\text{Effective APS} = \text{Base APS} \times (1.0 + \text{Haste})$
* $\text{Effective Cast Time} = \frac{\text{Base Cast Time}}{1.0 + \text{Haste}}$
* $\text{Effective GCD} = \max\left(0.75,\ \frac{\text{Base GCD}}{1.0 + \text{Haste}}\right)$
* $\text{Effective Spell Cooldown} = \frac{\text{Base CD}}{1.0 + \text{Haste}}$ *(applied automatically to any spell flagged with `haste_reduces_cd = true`)*

---

## 5. CLASS, SPEC & RESOURCE BREAKDOWN

### A. Universal Class Rules
* Every class has a shared pool of **Core Class Spells & Effects** available across all Aspects, plus **3 Aspects (Specializations)** that each grant unique **Aspect Spells** and alter playstyle.
* **Loadout Cap:** Players can equip up to **6 Active Abilities** (`1x2x3` hotbar) and **6 Passive Effects** (Overlay menu), scaling up as they level.
* **Spellbook Swapping:** Players freely swap unlocked active and passive skills outside combat with virtually zero penalty at early levels, introducing a modest respec cost only at higher levels.

### B. Full Class & Resource Roster
1. **Warrior** *(In Playable Slice: **Guardian** Aspect; Future Aspects: Arms, Fury)*
   * **Resource:** **Rage** (0–100; generated by dealing and taking damage; decays out of combat).
   * **Guardian Playstyle:** 1H weapon + Shield frontline defender; high mitigation, interrupts, stuns, short-range cleaves, mobile melee auto-attacks.
2. **Mage** *(In Playable Slice: **Fire / Pyromancer** Aspect; Future Aspects: Frost, Arcane)*
   * **Resource:** **Mana** (regenerates over time) + **Aspect Points** (shown as **Omens** pips).
   * **Fire Playstyle:** 2H Staff or 1H Wand/Dagger/Sword + Spell Tome; weaves mobile *Scorch* casts and crits to build **Heating Up / Aspect Points**, spending them on empowered or instant-cast heavy finishers (*Fireball* / *Pyroblast*).
3. **Paladin** *(Post-Slice Planned — 3 Aspects)*
   * **Resource:** **Mana** + **Holy Power** (Aspect Points system).
4. **Rogue** *(Post-Slice Planned — 3 Aspects)*
   * **Resource:** **Energy** (fast-regenerating) + **Aspect Points** (combo system).
5. **Hunter** *(Post-Slice Planned — 3 Aspects)*
   * **Resource:** **Focus** + **Companion/Pet System** (do NOT build pet logic during the playable slice).

---

## 6. ITEMIZATION, SLOTS & ART RIG STANDARDS

### A. Standardized `128x128` Universal Humanoid Rig
* Every visible wearable asset (`Helm`, `Chest`, `Legs`, `Cloak`, `MainHand`, `OffHand`) uses a unified **`128x128` transparent PNG canvas** centered on an invariant humanoid skeleton origin `(64, 64)`.
* Any armor or weapon combination layers cleanly with zero manual pixel offsets.
* Target visual aesthetic: Dark gothic hand-inked fantasy, crisp dark silhouettes, top-left directional lighting, 3-color palette discipline (dark iron/steel base, muted cloth/leather accent, single magical school glow).

### B. Equipment Slots & Stat Budgets (*WoW*-Inspired)
* **Visible Armor Slots (4):** `Helm`, `Chest`, `Legs`, `Cloak`
  * Carry: `Armor`, `Stamina (Max HP)`, 1 **Spec-Adaptive Primary Stat** (`Strength` for Warrior, `Intellect` for Mage, `Agility` for Rogue/Hunter later), and up to **2 Secondary Stats** (`Haste`, `Crit`, `Mastery`, `Movement Speed`).
* **Non-Visual Jewelry & Utility Slots (4):**
  * **2 Rings:** Pure Secondary/Utility stats (`Haste`, `Crit`, `Mastery`, `Elemental Resistances`, `Movement Speed`; **zero Primary Stats**).
  * **1 Amulet:** High Secondary Stats + `+1 Rank` modifiers to specific class/spec active or passive skills.
  * **1 Trinket:** Rule-breaker utility slot reserved for special **On-Use Effects** or **Internal-Cooldown Procs** (leaving room for future item bonus/set effects).

### C. Weapon & Off-Hand Categories
* **1H Weapons:** `Dagger`, `Mace`, `Sword`, `Gun`, `Wand`
* **2H Weapons:** `Mace`, `Sword`, `Bow`, `Gun`, `Staff`
* **Off-Hands:** `Shield`, `Spell Tome`, `Quiver`, `Dual Wield` (second 1H weapon)
* **Spec Restrictions:** Enforced via class/spec data definitions:
  * *Guardian Warrior:* 1H `Sword`, `Mace`, or `Dagger` + `Shield`
  * *Fire Mage:* 2H `Staff`, or 1H `Wand`, `Dagger`, or `Sword` + `Spell Tome`

---

## 7. TOWER CHAMBER PROGRESSION (TWO-PHASE LOOP)
1. **Phase 1 — The Scripted Gatekeeper Run:**
   * Each Tower Chamber begins as a handcrafted, scripted `2x`-screen multi-tiered instance (`~20x8` to `24x10` tiles) with partial sight/shroud around unexplored areas.
   * Introduces that chamber's specific enemy archetypes and hazards, culminating in a **Power-Check Boss**.
   * If the player cannot defeat the Power-Check Boss yet, the feedback is unmistakable: retry to improve execution/positioning, or return to earlier cleared chambers to farm better gear and XP.
2. **Phase 2 — Procedural Exploration Mode:**
   * Defeating a chamber's Power-Check Boss unlocks both the **next Tower Chamber** and **Exploration Mode** for the cleared chamber.
   * Exploration Mode stitches together randomly generated modular **Cells** (`5x4` or `10x4` tile chunks with guaranteed entry/exit sockets) using that chamber's visual theme, enemy pool, and loot tables—including items with unique build-defining effects.

---

## 8. FIRST PLAYABLE SLICE: STRICT SCOPE & DELIVERABLES
Do NOT implement Paladin, Rogue, Hunter, pets, or procedural cell stitching until this playable slice is built, tested, and verified fun:

1. **Repository Skeleton & CI:** Clean Godot 4.3+ folder structure (`scenes/`, `scripts/`, `data/`, `assets/`, `docs/`), `720x1280` portrait project settings, and GitHub Actions Android APK workflow.
2. **Controls & HUD (Grey-Box First):**
   * 65% Combat Viewport / 35% Bottom Console.
   * Floating left movement joystick (hovers outside bounds while held, plus arrow-key toggle) + `1x2x3` right staircase hotbar (up to 6 active skills) + Passives/Effects Overlay menu + Auto-Target / Manual-Facing toggle.
3. **Two Playable Specs Only:**
   * **Guardian Warrior:** Rage generation/spending, 1H + Shield, mobile melee auto-attacks, core defensive/cleave/interrupt active skills + passives.
   * **Fire Mage:** Mana + *Heating Up* combo charges, 2H Staff (or Wand + Tome), stationary-only ranged auto-attacks, mobile *Scorch* filler ramping into stationary *Fireball* / instant finisher bursts.
4. **Equipment & Haste System:** Working gear equipping across all 10 slots (`Helm`, `Chest`, `Legs`, `Cloak`, `MainHand`, `OffHand`, `2 Rings`, `1 Amulet`, `1 Trinket`) with spec weapon restrictions and universal Haste scaling.
5. **Chamber 1 (Scripted Gatekeeper Instance):** One handcrafted `2x`-screen instance with partial sight/shroud, 2–3 starter enemy types, basic gear drops, and **Chamber 1's Power-Check Boss**.

---

## 9. LONG-TERM ROADMAP (POST-SLICE)
1. **Procedural Exploration Mode:** Modular Cell stitcher for cleared Tower Chambers + unique item bonus/set effects.
2. **Full HUD Customization Mode:** Drag, resize, and mirror controls saved to user config.
3. **Full Class & Spec Roster:** Unlock remaining 2 specs for Warrior and Mage, then add **Paladin**, **Rogue**, and **Hunter** (with companion/pet system).

---

## 10. INITIALIZATION PROTOCOL FOR THIS NEW REPO (`DSTLV`)
When the creator uploads this `CLAUDE.md` to start the empty `DSTLV` repository:
1. **Do NOT generate the entire game in one response.**
2. Acknowledge the full vision briefly, propose the clean **initial directory structure + Milestone 1 plan** (Project setup, `720x1280` portrait configuration, and the grey-box **65/35 HUD + Floating Joystick + `1x2x3` Staircase** test scene), and **ask 2–3 focused Q&A questions** to confirm details before writing the first batch of files.
3. Maintain a living `BUILD_STATUS.md` file in the repo root updated at the end of every milestone so any future AI session can pick up seamlessly from the latest GitHub commit.