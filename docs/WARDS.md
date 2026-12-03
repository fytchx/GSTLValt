# WARDS (draft: terms, generation, test map)

Not in the current task queue. Do not implement from this file unless a task names a section. This is Stage 2 material (see `docs/ROADMAP.md`).

## Units
- **Tile:** 64 px.
- **Piece:** a 5x4 or 10x4 tile cluster (platform group, set dressing) that fills part of a cell.
- **Cell:** 12x12 tiles (768x768 px). About one screen wide at the current view.
- **Room:** cells fused together: 12x12, 24x12 (wide hall), 12x24 (shaft), 24x24 (set piece), 36x24 (hub).
- **Socket:** a fixed doorway slot on a cell edge, 2 tiles wide and 3 tall. Side sockets on the ground row plus two upper ledge rows. Shaft sockets on fixed columns. Fixed positions mean any matching cells connect.
- **Ward:** a dungeon instance: rooms joined through sockets.
- **Blueprint:** the data that describes one Ward (rooms, connections, encounters).
- **Seed:** the number that produces one generated Blueprint.
- **Recipe:** the rules a generator follows (room count, required rooms, difficulty curve).
- **Threshold:** a doorway into a Ward from the hub, or from one Ward to a deeper one.
- **Vestibule:** the hub and test map where Thresholds are found.

## Generation (when built)
- **Graph first.** Make the path from start to exit, with optional side rooms, locks and a set piece, then assign hand-built room templates to each node by socket shape and tags (theme, depth, size). Seeded dressing adds props, enemy groups and loot.
- **Validator.** Every generated Ward is checked with the real movement numbers (jump apex 144 px, enemy hop 160 px, ledge tiers at most 128 px apart, gaps at most 96 px). All sockets must be reachable. A test runs 1000 seeds.
- **Same seed, same Ward** for every player (needed for co-op).
- Hand-built room templates are the atoms for both handmade and generated Wards, so tools built for one improve the other.
- Variation knobs: theme (Wing), Depth, enemy pools, modifiers, loot tables.

## Test map: Ward select (draft)
Opening the build shows a selection screen with three options. Only one Ward is loaded at a time and they do not connect to each other. No hub is needed for the test build (the Vestibule can wait).

All three Wards share the same footprint: 4 cells in a T shape, 3 wide and 2 tall (36x24 tiles, 2304x1536 px):

```
. A .
B C D
```
- A sits centered above C. B, C, D are the bottom row.
- C is a junction with three exits: left to B, right to D, up to A.
- Suggested path: start in B, cross C, climb the shaft into A (goal, set piece or perch). D is an optional side branch (treasure, tougher group, or a dead end to test).
- Vertical link A to C is a shaft socket with ledges inside; horizontal links B-C and C-D are ground-row sockets.

The three options:
1. **Handcrafted:** the creator builds all four cells by hand. Purpose: improve the building process and test design skill.
2. **Sandbox:** the same footprint, blank, with dev tools on (spawn, god mode, reset) for chaos.
3. **Generated:** the same footprint filled from a seed. Fixed layout, so the generator only has to pick and dress cells that match sockets. Shows the seed, with reroll and enter-seed in the dev panel.

Later: varying the footprint itself, bigger Wards, and a Vestibule hub with Thresholds.
