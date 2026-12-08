# Dreadspire: The Ley-Vaults — UI & Flow Overhaul

A complete dark-fantasy UI polish and navigation overhaul that introduces an atmospheric Title Screen, reorganizes the Campfire Hub around a four-tab bottom navigation bar, weaves existing ornate gold-and-iron vector frames and custom icons across every menu and in-run HUD element, adds animated sprite previews and flow safeguards, and upgrades the Developer Menu.

## User Review & Critical Decisions

> [!IMPORTANT] All key design and flow directions below were confirmed during interactive clarification and govern the implementation.

- **Confirmed Decision 1 — Entry Flow**: Launch into a dedicated atmospheric Title Screen (*"Enter Campfire"*) that transitions into the tabbed Campfire Hub.
- **Confirmed Decision 2 — Hub Navigation**: Fixed bottom navigation bar switching seamlessly between **Hero**, **Armory**, **Talents**, and **Settings**, with a sticky top wallet/record strip.
- **Confirmed Decision 3 — Visual Direction**: Full ornate dark-fantasy pass across all menus, modals, and the in-run HUD using the project's aged-gold filigree borders, header plaques, custom bar frames, and ability/stat icons.
- **Confirmed Decision 4 — Flow & Dev Tools**: Include animated hero sprite and ability icon previews, run records/best time banner, quick-start control hints for first-time players, inline Abandon Run confirmation, smooth compositor transitions, and an upgraded, always-visible Dev Menu.

---

## 1. Overview & Core Concept

- **What It Does**: Transforms the functional prototype screens into a cohesive, tactile dark-fantasy action-roguelite interface. Players enter through a moody Title Screen, prepare their Legend in a structured Campfire Hub (selecting class, starter pair, gear, talents, and controls), launch smoothly into the 10-minute Prison survival run with an ornate, high-contrast HUD, and return cleanly through Level-Up drafts and Run Summary modals.
- **Target Audience / Persona**: Portrait mobile touch players and desktop keyboard players who want immediate clarity, thumb-friendly bottom navigation, and unmistakable dark-fantasy atmosphere without cluttering the combat canvas.
- **Key Value**: Eliminates the cramped single-scroll hub, replaces placeholder ASCII symbols with dedicated game icons and vector frames, prevents accidental run abandonment, and makes every meta-progression system (Armory, Talents, Rerolls) feel rewarding and effortless to navigate.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Title Screen → Campfire Hub**:
   - Launching opens an atmospheric Title Screen featuring a flickering brazier/ember glow, the *Dreadspire* title plaque, *The Prison of the Ley-Vaults* subtitle, an animated preview of the Warrior and Mage sprites flanking the campfire, a quiet Best Run banner (when at least 1 run is recorded), and a primary **"Enter Campfire"** CTA alongside quick corner triggers for **Settings** and **Dev**.
   - Tapping **"Enter Campfire"** transitions smoothly (`opacity` + subtle `translateY`, ≤200ms) into the Campfire Hub.
2. **Campfire Hub (4-Tab Thumb Navigation)**:
   - **Persistent Top Bar**: Displays the four persistent currencies (Gold, Talent Essence, Scrap, Reroll Tokens) with crisp custom icons and tabular numerals, plus a compact Best Time / Wins readout and the **Dev** chip.
   - **Tab 1 — Hero (Loadout & Launch)**:
     - Class selector tabs (Warrior / Mage) with animated live canvas sprite preview (cycling walk/attack frames from the sprite atlas), effective stats summary (class base + equipped gear + talents), and a concise movement skill showcase (Charge / Blink with ability icon).
     - Interactive **2-of-3 Starter Ability** cards showing high-res ability icons, descriptions, and active synergy preview.
     - First-run **Quick-Start Guide** callout (automatically shown when total runs = 0, collapsible anytime) explaining drag-to-move, auto-casting, and the manual dash trigger.
     - Anchored **"Begin Run"** primary CTA just above the bottom nav bar, plus a quick Reroll Token purchase button when affordable.
   - **Tab 2 — Armory**:
     - Four equipped gear slots (Weapon, Armor, Relic, Ring) rendered with ornate slot frames and slot-specific icons, rarity-tinted borders, and enhancement badges (`+1`..`+5`).
     - Selected-item inspection plaque with stat comparison deltas (`+` green / `-` red), Legendary class-enhancer callouts, and clear Equip / Unequip / Enhance / Salvage actions.
     - Armory Cache purchase action with instant highlight of the newly rolled item, plus sorted inventory grid.
   - **Tab 3 — Talents**:
     - Class selector sync (edit talents for the active Legend or switch between Warrior and Mage) with Talent Essence balance, 3-tier node progression cards, clear unlock thresholds, orange-gold Keystone framing, and a two-tap safe **Refund All** control.
   - **Tab 4 — Settings**:
     - Reuses and styles the full Joystick, Display, and Gameplay controls cleanly inside the hub frame (and accessible mid-run from the Pause modal), with segmented dark-iron controls and gold toggles.
3. **In-Run HUD, Drafts & End Flow**:
   - **Top Combat HUD**: Compact, non-obstructive top cluster using the ornate HP bar frame and XP progress frame, tabular countdown timer (`10:00` → `THE WARDEN`), current wave name, kills/gold/TE/chests with crisp icons and dark text outlines, and an ornate Pause button.
   - **Bottom Combat Controls**: Cooldown-sweeping ability chips with ability icons and level tags on one side, and the circular manual **Charge / Blink** button with icon + radial/vertical cooldown fill on the opposite thumb corner (respecting left-handed mode).
   - **Level-Up Draft Modal**: Ornate modal frame with gold corner filigree, three large touch-friendly ability/passive cards displaying full ability icons, level badges, synergy path hints, glowing red-gold highlight for synergy-completing choices, and a Reroll button.
   - **Pause & Abandon Safeguard**: Shows current active build (abilities + unlocked synergies), Resume, Settings, Dev Menu, and **Abandon Run** with a two-step inline confirmation (*"Confirm Abandon?"* / *"Cancel"*) to prevent accidental loss of progress.
   - **Run Summary Modal**: Victory (*"The Warden Falls"*) or Defeat (*"You Have Fallen"*) plaque, 2×2 tabular stat summary, earned Gold / Talent Essence / unlocked Gear Chest items with rarity framing, unlocked synergies list, and **Run Again** / **Campfire** actions.
4. **Upgraded Dev Menu**:
   - Always visible via the corner `DEV` trigger (Title, Campfire, and Pause/Run).
   - Styled with the same ornate iron-and-gold modal system, clear segmented tabs, one-tap testing presets (e.g., *Test Wealth Pack*, *Full Legendary Loadout*, *Jump to Boss / Next Event*, *Max Build*), and two-tap safety for *Wipe All Progress*.

### Visual Identity & Theme

- **Aesthetic Direction**: Dark-iron, weathered bronze, and aged gold gothic dungeon UI—tactile RPG plaques and carved stone recesses rather than generic SaaS cards.
- **Color Palette & Mood (60-30-10)**:
  - *60% Dominant Canvas*: Abyssal obsidian (`#0b0c10`) and warm ember-lit radial vignette (`#14100d` → `#3a1d0c`) at the campfire.
  - *30% Structural Surfaces*: Carved charcoal iron (`#16171d` / `#1d1e25`) with subtle inner borders (`#424654`) and bronze framing (`#8c6330`).
  - *10% Focal Accents*: Aged gold (`#d99947`) and burnished highlight (`#ffd147`) reserved for primary CTAs, active tabs, and keystones; semantic Crimson (`#cf3f34`) for HP, Arcane Blue (`#7fd6ff`) for XP, Violet (`#b9a2ff`) for Talent Essence, and strict rarity colors.
- **Typography & Hierarchy**:
  - *Display Headings*: `Cinzel` (600–800) with subtle letter-spacing and balanced line wrapping.
  - *Body & Controls*: `Plus Jakarta Sans` (500–700) with optical weight compensation for dark backgrounds and single-line button/tab labels.
  - *Timers & Telemetry*: `JetBrains Mono` with `tabular-nums` on all countdowns, HP/XP readouts, currency counts, and stat deltas.
- **Component Styling & Spatial Math**:
  - Consistent touch targets `≥ 44px` (`≥ 48px` for primary CTAs).
  - Desktop/tablet responsive containment (comfortable centered game shell up to `540px`–`960px` wide with atmospheric side vignette on wide desktop monitors, rather than stretching mobile grids awkwardly or collapsing into a tiny box).
  - Fixed top bar + bottom navigation stay compact (under 15% aggregate mobile viewport height) with `safe-area-inset` padding.
  - Zero-pill metadata: currency counts, wave names, and stats use clean inline icons and typographic separators (`·`) rather than rounded pill badges.

### Interactive Feedback & Motion

- Compositor-only (`transform`, `opacity`) modal entrances, tab switches, and button presses settling in `≤ 180ms` (`cubic-bezier(0.16, 1, 0.3, 1)`), with `@media (prefers-reduced-motion: reduce)` disabling animations.
- Live animated canvas sprite widget on Title and Hero screens drawing directly from the preloaded sprite atlas (`warrior` / `mage` idle/walk cadence).

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Persistent Tabbed Hub Shell vs. Overlay Drawers**:
  - *Chosen Approach*: Promote Armory, Skill Tree, and Settings from pop-up full-screen overlays into first-class tabs inside the Campfire Hub shell (while retaining Settings as a modal overlay when opened mid-run from Pause).
  - *Why*: Eliminates jarring stacked overlays in the lobby, keeps the player's currency wallet visible while browsing Armory/Talents, and matches portrait thumb ergonomics.
  - *Alternatives Considered*: Keeping modal overlays triggered from a row of buttons; passed over because it feels fragmented and hides persistent currency feedback.
- **Decision 2 — Reuse Existing Vector UI & Atlas Assets vs. External UI Kits**:
  - *Chosen Approach*: Build lightweight ornate wrapper components (`OrnateFrame`, `PlaqueHeader`, `SpritePreview`, `GameIcon`) directly around the project's existing SVG filigree borders, custom UI icons, ability icons, and sprite atlas.
  - *Why*: Zero new runtime dependencies, instant offline loading, and guaranteed visual unity between the canvas game world and the React UI.
  - *Alternatives Considered*: Installing Tailwind/component libraries or generating external raster textures; passed over to preserve the lean Vite + CSS setup and keep HUD rendering blazing fast on mobile.
- **Decision 3 — Inline Confirmation for Destructive/Exit Actions**:
  - *Chosen Approach*: Two-tap inline confirmation on *Abandon Run* (Pause modal), *Refund All Points* (Talents), and *Wipe All Progress* (Dev Menu).
  - *Why*: Prevents accidental taps on mobile touchscreens without introducing browser `window.confirm` popups (blocked in iframe sandboxes).

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```text
┌──────────────────────────────────────────────────────────────────────┐
│  App Root & Persistent Save State (localStorage + RunSetup builder)  │
└──────────────────────────┬───────────────────────────────────────────┘
                           │ screen state: 'title' | 'hub' | 'run'
         ┌─────────────────┼──────────────────────┐
         ▼                 ▼                      ▼
┌─────────────────┐ ┌───────────────────────────┐ ┌────────────────────┐
│  Title Screen   │ │    Campfire Hub Shell     │ │   Run Screen       │
│                 │ │                           │ │                    │
│ • Brazier Hero  │ │ ┌───────────────────────┐ │ │ • Canvas Game Loop │
│ • Dual Sprites  │ │ │ Top Wallet & Records  │ │ │ • Ornate Top HUD   │
│ • Best Record   │ │ └───────────┬───────────┘ │ │ • Ability Chips &  │
│ • Enter CTA     │ │             ▼             │ │   Charge/Blink Btn │
│ • Dev / Config  │ │ ┌───────────────────────┐ │ │                    │
└─────────────────┘ │ │ Active Tab Viewport:  │ │ │ Modals:            │
                    │ │ • Hero Loadout        │ │ │ • Level-Up Draft   │
                    │ │ • Armory Forge        │ │ │ • Pause (+ Confirm │
                    │ │ • Skill Tree          │ │ │   Abandon Run)     │
                    │ │ • Settings            │ │ │ • Run Summary      │
                    │ └───────────┬───────────┘ │ │ • In-Run Dev Menu  │
                    │             ▼             │ └────────────────────┘
                    │ ┌───────────────────────┐ │
                    │ │ Bottom 4-Tab Nav Bar  │ │
                    │ └───────────────────────┘ │
                    └───────────────────────────┘
```

### Data Model & State

- **Screen Flow State**: Top-level state transitions cleanly between `'title'`, `'hub'` (with active tab `'hero' | 'armory' | 'talents' | 'settings'`), and `'run'` (keyed per run instance for clean restarts).
- **Persistent Meta State**: Continues using the existing `SaveData` schema (`gold`, `talentEssence`, `scrap`, `rerollTokens`, `inventory`, `equipped`, `talents`, `record`) and `Settings` store—preserving 100% compatibility with existing unit tests and saved progress.
- **Computed Display State**: Hero tab computes live combined stats (`class base + equipped gear + active talents`) via `statCalc` so players immediately see the impact of their Armory and Talent choices before starting a run.

### Interactive Component & State Mapping

- **Title Screen → Campfire**: Clicking *"Enter Campfire"* transitions to `'hub'` (`hero` tab). Corner Settings opens a Settings sheet; corner Dev opens the Hub Dev Menu.
- **Hero Tab**: Class tabs switch `classId` and update the animated `<SpritePreview>` canvas + starter pool + movement card; tapping starters toggles the 2-of-3 selection and updates the synergy preview; tapping *"Begin Run"* persists last setup and transitions to `'run'`.
- **Armory Tab**: Supports switching active class inspection, equipping/unequipping into the 4 ornate slots, enhancing (`+1`..`+5` deducting Gold + Scrap), salvaging unused gear into Scrap, buying Armory Caches, and buying Reroll Tokens—all updating `SaveData` immediately with visual feedback banners.
- **Talents Tab**: Displays 3 tiers × 3 nodes for the selected class, unlocks tiers based on points spent below, ranks up nodes with Talent Essence, and provides a two-step *"Refund All"* confirmation.
- **Run HUD & Modals**: Direct-DOM frame updates remain untouched for 60–120fps performance while wrapping HP/XP bars, chips, Pause, Level-Up, Run End, and Dev Menu in the new ornate visual system and adding inline Abandon Run confirmation.
- **Dev Menu**: Upgrades both Hub and Run Dev panels with quick-test preset buttons (*Wealth Pack*, *Full Legendary Gear*, *Next Wave/Boss Jump*, *Unlock Synergies*), clean segmented tabs, and two-tap Wipe confirmation.
