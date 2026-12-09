# Guardrails (read before changing anything)

For any AI or person working on Dreadspire. Not hard rules, just things that have bitten us or will.

## Before you commit
- Run `npx tsc --noEmit`, `npm test`, `npx vite build`. All three green, every time.
- `class parity` test must stay identical. If a change touches RNG order in the sim (extra `rand()` calls, reordered spawns), expect it to fail; only update the fixture when the gameplay change is intended, and say so in the commit.
- Small commits, one feature each. Update `AI_HANDOFF.md` with what changed and what is next.

## Where things live
- Design truth: `docs/CLASS_ITEM_ECONOMY_SPEC.md`, then `docs/TARGETING_AGITATION_SPEC.md`. Don't invent systems that contradict them; add a note to the spec instead.
- Tuning is data: `src/survivors/data/*`. Put numbers there, not inline in `engine/sim.ts` or the renderer.
- The sim (`engine/`) must stay free of DOM, canvas, audio and React. It runs headless in tests. Renderer and UI only read sim state and drain its queues (`sfxQueue`, `vfxEvents`).
- New ability/class content should work by adding data (abilities, `data/vfx.ts`, icons). If you need an `if (id === 'x')` in the engine, there's probably a hook missing.

## Performance (mid-range Android is the target)
- No per-frame allocation in hot loops (enemies, shots, fx). Use the pools that exist.
- Keep caps: fx 90, shots 180, vfx 48. Don't raise them casually.
- Draw sprites from atlases; never load images per entity or per frame.
- `sim.ts` is ~2,600 lines. Add new systems as their own files in `engine/` and call into them.

## Art and audio
- Generated art: one character per image, magenta background, cut and packed with `scripts/art/*`. Don't hand-edit generated files (`atlasData.ts`, `vfxData.ts`); rerun the script.
- No copied assets from other games. Paladin uses our white spire emblem, never a WoW crest.
- Only commit the sounds/VFX actually used, plus their license note. Big packs stay out of the repo.
- Feel: soft sounds, glowing (not cartoony) effects, old-school Diablo mood.

## Saves
- Persistent data (Gold, TE, Scrap, gear, trees, tokens) lives in the save. Any shape change needs a `migrate()` step and a test. Never wipe a save to fix a bug.
- Runs always start fresh.

## Release checks
- `DEV_MENU = false` in `ui/DevMenu.tsx`.
- Test on a real phone: touch controls, portrait layout, frame rate with a full screen of enemies.
