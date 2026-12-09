Dreadspire UI Pack v2: compact, no-scroll portrait menus

Context: this is the same Dreadspire game and the same art style as the UI pack you already made for me (dark forged iron, bronze and gold trim, small blue ley-crystal gems, gothic thorn and skull details). Keep that style exactly. The game is portrait-only on Android phones. The current menus are too big and every screen scrolls. v2 has to make every screen fit on one phone screen with no scrolling, stay readable, and look as clean as the reference screenshots I'm attaching (the Reliquary gear screen and the skull-topped Main-Hand slot).

THE TARGET SCREEN
• Design canvas 1080 x 2400 px (my phone is about 390 x 860 in CSS px). The whole menu must also fit on 1080 x 1920.
• Fixed zones on every menu screen: top bar 132 px tall, content in the middle, bottom dock 190 px tall. Nothing scrolls. When a list is longer than its space, it pages with arrows and dots.
• Borders must be THIN. Frame borders 12 to 24 px at 1080 width. The current frames eat too much room.

LAYOUT FOR EACH SCREEN (please make one full-screen mockup of each, 1080 x 2400, as a guide)
1. Campfire (hero select): the three heroes sit around the campfire in the top 55%. Under them, a nameplate with a portrait well, the hero name and spec (like the Ember Priest header I attached). Then one row of 4 small ability icons, a wide START button, and the dock. The full loadout (specs, starter abilities, dash, seed) opens as a bottom sheet instead of sitting on the screen.
2. Armory, Gear tab: Reliquary layout. A nameplate at the top. The hero stands on a lit pedestal under a stone arch in the middle. Slots: Helm, Armor, Gloves and Boots stack in the left column. Ring and Relic sit at the top of the right column. Weapon and Offhand stand on two plinths on either side of the hero, like Main-Hand and Off-Hand in my reference. That makes 8 slots. Each slot has a skull-topped frame with a name plaque under it. Under that, one power line (tap it for full stats), a row with Bag 31/60, Sort and Salvage, then a 6-wide bag grid with 3 rows and paging.
3. Armory, Forge tab: the selected item sits large in the centre on an anvil, with its stat lines in a list panel. Each line has a small reforge button, then Enhance and Salvage buttons. The paged bag grid sits under it.
4. Altar: three sub-tabs (Talents, Seals, Ascendance). Talents is one screen of nodes, paged by tier. Seals is a 4-wide grid of seal medallions. Ascendance is three tall cards side by side.
5. Merchant: a merchant behind a counter in the top third, then three shelf rows (Armory Cache, Reroll Token, Daily Quests), each with a price button.
6. Settings: a bottom sheet with toggle rows.
7. In-run screens: the level-up draft (3 cards), pause, and run results, each fitting one screen.

ASSETS TO MAKE (transparent PNG, no text baked in, crisp edges, same palette)
Name each file exactly as listed and keep the folders.

v2/frames/
• frame_window_thin.png (600 x 600): main content window, 9-slice, 20 px border, dark inner fill.
• frame_sheet_bottom.png (1080 x 900): bottom-sheet frame with an ornate top edge and a grab handle, 9-slice.
• frame_nameplate_portrait.png (1000 x 170): nameplate with a square portrait well on the left (140 x 140) and a wide text area, gothic crest on top, like my Ember Priest reference.
• frame_slot_skull.png (190 x 230): equipment slot with a small skull on top and a name plaque under the square (the square is 150 x 150). Make one per rarity: _common, _uncommon, _rare, _epic, _legendary, _empty.
• frame_item_sq.png (150 x 150): bag item square with a small level badge corner at the bottom right. Same rarity suffixes as above, plus _selected.
• frame_list_row.png (900 x 110): a row for stat lines and shop shelves, 9-slice.
• frame_card_tall.png (320 x 520): tall card for draft cards and Ascendance, 9-slice. Make _common, _rare, _epic, _legendary.
• frame_popover.png (700 x 500): tooltip and item-inspect popover with a small pointer notch, 9-slice.
• frame_medallion.png (180 x 180): round seal medallion, with _locked and _awakened versions.

v2/bars/
• topbar_strip.png (1080 x 132): thin top bar background. It holds a back button on the left, title text, and 4 currency pills plus a settings gear on the right.
• dock_strip.png (1080 x 190): bottom dock background with 4 station sockets.
• currency_pill.png (190 x 64): very slim pill for an icon and a number, 9-slice.
• tab_pill_on.png and tab_pill_off.png (330 x 96): sub-tab segmented buttons, 9-slice.
• page_dot_on.png and page_dot_off.png (24 x 24), page_arrow_left.png and page_arrow_right.png (72 x 72).

v2/buttons/
• btn_start.png (900 x 170): the big START button, gold, with ley gems. Make _pressed and _disabled versions.
• btn_wide.png (600 x 120) and btn_small.png (240 x 96): standard buttons, 9-slice. Each needs _gold, _dark, _red, and _disabled.
• btn_icon_round.png (110 x 110): round icon button for settings, sort, close, and the reforge arrow socket.
• dock_station_on.png and dock_station_off.png (230 x 160): dock socket buttons that I'll put the station icons into.

v2/backdrops/ (painted full-screen backgrounds, 1080 x 2400, darker at the top and bottom so the bars read)
• bg_campfire.png: a ruined vault camp at night with a stone circle around the fire and room for three heroes.
• bg_reliquary.png: a stone hall with a central arch, a lit round pedestal in the middle, wall torches, and a red banner, like my reference.
• bg_forge.png: an anvil and forge glow in the centre, with tools on the walls.
• bg_altar.png: a blood altar shrine with candles and runes.
• bg_merchant.png: a hooded merchant behind a counter in the top third, with an empty counter and shelves below.

v2/ornaments/
• divider_thin.png (900 x 28), corner_thin.png (48 x 48), and plaque_label.png (200 x 52) for slot names.

PACKAGING
• Work in batches: 1) mockups, 2) frames, 3) bars and buttons, 4) backdrops, 5) ornaments.
• At the end, give me one zip with the v2 folder and a manifest.csv with these columns: path, width, height, slice_left, slice_top, slice_right, slice_bottom (slice values in px for 9-slice files, 0 for others), and notes.
• Every PNG needs a real alpha channel: no checkerboard, no white or magenta matte, and no soft halo on the edges.
• Inner content areas must be dark and flat enough that white and gold text stays readable.
