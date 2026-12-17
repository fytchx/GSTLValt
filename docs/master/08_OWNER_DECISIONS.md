# Owner Decisions (open as of 2026-12-17)

Reply with the numbers you change; everything else is adopted as recommended. **Bold = blocks phases 1-4.**

## A. Look and render
1. **World buffer width: 270 px (×4 on the A15). Rec: 270 for the world; the UI layer uses 360 (×3).** Both are whole-number scales on a 1080 px screen.
2. **Draw under the status bar, camera centred in the safe area. Rec: yes.**
3. **Class-coloured 1 px rim on heroes always on. Rec: yes** (thinner than today's outline; fixes the heavy Hunter look).
4. **Class colours: Warrior red, Paladin gold, Mage blue-violet, Hunter green. Rec: yes** (swaps today's red Paladin and tan Warrior; rewrite the Paladin "crimson zealot" line).
5. **Rogue colour. Rec: deep violet and black, with chartreuse poison `#9be34a` shared with the Hunter; Mage leans blue/cyan to stay apart.** Alternative: teal.
6. Directional FX: 8 directions (16 only for arrows if they look off). Rec: 8.
7. Weapons baked into the sprite with a rarity glint, not swapped per item. Rec: baked plus glint.
8. Showcase bursts only on class resource bursts, not Fusions. Rec: bursts only.
9. 40 ms hit-freeze on crits, elite kills and bursts. Rec: yes.
10. **Art source: Gemini plus a hand pass; add PixelLab if a set fails the checks twice. Rec: yes.**
11. Hand-fix tool: Aseprite (paid) or Pixelorama (free). Rec: Aseprite.

## B. UI and text
12. Title font: Jacquard 24 (gothic pixel), with Pixelify Sans Bold as fallback; drop Cinzel. Rec: yes.
13. Body font: Pixelify Sans; drop Plus Jakarta Sans and Georgia. Rec: yes.
14. Numbers: Silkscreen in the UI; a drawn pixel digit sheet for damage numbers. Rec: yes.
15. Uncommon rarity green brightened to `#6cff7a`, with shape cues on rarity frames. Rec: yes.
16. Damage numbers on by default with merging; setting All / Crits only / Off. Rec: yes.
17. Level-up: 3 stacked full-width cards. Rec: yes.
18. Class select: snap carousel of master-art cards plus an emblem strip. Rec: yes.
19. Mythic rarity reserved, not shipped. Rec: yes.
20. `gear-px` (44 unused pixel gear icons) becomes the base for the 32×32 gear set. Rec: yes.
21. Delete the unused painted title art. Rec: yes.

## C. Classes
22. Launch access: Warrior, Mage and Hunter free; Paladin and Rogue earned in play, with purchase only as a shortcut. Rec: yes.
23. Rogue dual-wields only while Duskblade is active. Rec: yes.
24. Rogue spec order: Venomwright Lv 0, Shadewalker Lv 5, Duskblade Lv 15. Rec: yes.
25. Pet HP 75% base, bear keeps ×1.45. Rec: yes.
26. Rename WoW-like Hunter names: Backleap, Keen Sight, Viper Barb, Quarry Mark, Solitary Draw. Rec: yes.
27. Retire the per-class talent icon set (spec trees use stat icons). Rec: yes.
28. Paladin after the level-up fix ships at the current scalar, then gets tuned. Rec: yes.

## D. Enemies and Act 1
29. Stalkers from 1:00 (thralls only before). Rec: yes.
30. Warden phases at 65% and 30% together with the arena fence; current fight until the fence exists. Rec: yes.
31. Launch Act 1 roster adds at least Gaoler Brute and Turnkey Arbalest. Rec: yes.
32. Warden damage: thorns reflect it, run modifiers don't scale it. Rec: yes.
33. Breach Ring gap colour gold, not green. Rec: yes.
34. Pyre-Keeper Vane gets fire pools instead of healing. Rec: yes.
35. Landmarks: about 3 per run instead of 4-5. Rec: yes.
36. Reaching 10:00 doesn't count as surviving for the satchel; only a Warden kill does. Rec: yes.
37. Warden HP stays 82,000 until a Sim Lab pass after the phases. Rec: yes.
38. Rewards for the 3 missing secrets: 2 AP + 150 Gold; 1 AP + 35 Scrap; 2 AP + 3 Ley Gems. Rec: yes.
39. Altar Points only on the first clear of each secret. Rec: yes.

## E. Endless
40. Enemy damage: flat in Act 1; ×(1 + 0.06 × minutes past 10:00) in Endless. Rec: yes.
41. Endless in 5-minute depths with gate bosses and satchel banking, always starting at depth 1. Rec: yes.
42. Online leaderboard after launch; a weekly seeded trial first. Rec: yes.
43. Player-entered run seeds. Rec: yes.
44. End-of-run loot follows the run seed. Rec: yes.

## F. Systems and economy
45. Penitent's Scale doubles satchel Gold, Scrap and Ley Gems, never AP. Rec: yes.
46. Forge: Reroll Affix costs +1 Ley Gem; reroll cost growth capped at ×8. Rec: yes.
47. No level requirements on gear. Rec: yes.
48. No rarity-upgrade Forge action before Act 2. Rec: yes.
49. Altar Tree shape and costs (about 24,500 Gold and 54 AP) as a first guess. Rec: adopt.
50. Altar node keeps at most 25% of satchel Gold and Scrap on death. Rec: yes.
51. The 4 undraftable shared abilities unlock through secret seals; 2-3 seals each for Paladin and Hunter. Rec: yes.
52. Act 2 material needs a new name (Ley Ember is retired) or pays in Ley Gems. Rec: new name later.
53. Weekly quests pay Ley Gems, never AP. Rec: yes.
54. A run modifier on every run, shown on the loading screen. Rec: yes.
55. Daily merchant rotation of 3 items as a Gold sink. Rec: yes.
56. Ley Gem costs (06 §23) as first guesses: a full class tree takes about 2 weeks of daily play. Rec: adopt, tune later.
