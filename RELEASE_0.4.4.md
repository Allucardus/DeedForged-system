# Deedforged 0.4.4 — sidebar isolation candidate

The user's Foundry 14.371 sidebar remained stuck on Chat in 0.4.3 even though the chat editor and dice controls worked. To isolate the reported regression, this version removes the entire native chat tray integration, including its render/activate/deactivate hooks, composer injection, mutation observer, chat-dice setting and automatic sidebar navigation recovery. The prior native sidebar navigator was also removed. No native tab state, visibility or event handlers are modified by the tray; existing chat, rules, portraits, messages, compendiums and actors remain unchanged.

The same free dice controls are now rendered in a separate nonmodal Foundry ApplicationV2 window. In the left-side Token Controls click **Free dice tray** (dice icon). The independent window remains open while using other apps and is movable via its header. Dice, modifier, keep high/low, roll visibility, clear and calculator remain intact. Free rolls do not spend actions or grant Marks. The inline chat tray is intentionally absent in this isolation build.

## Please test in this order

1. Back up your world and old system folder, stop Foundry, replace the entire `Data/systems/deedforged` directory with the archive's `deedforged` folder, and restart. Make sure the system version is 0.4.4.
2. Before opening the independent dice tray, click Actors, Items, Journal, Scenes, Combat and Settings. Then open the tray and repeat.
3. Roll public dice, then switch tabs; return to Chat and confirm the roll appears. Repeat with a player account.
4. If tabs still fail before the independent tray is opened, run the following read-only console diagnostic after clicking a failed tab:
   ```js
   console.log(JSON.stringify(game.deedforged.sidebarDiagnostics(),null,2))
   ```
   Share its output and any red error. The diagnostic reports system and Foundry versions, tab state, selected buttons/panels, hit target layout, and active module IDs; it does not collect messages, game data, or credentials.
5. Also test a world with optional modules disabled by launching it in Safe Configuration. If that works, enable modules in groups to identify the conflict.

## Verification
96 automated tests passed; they cover native compendium imports, rules, sheets, dice, visibility, the independent window contract, and the removal of sidebar/chat hooks. These are code and simulated API contracts, not a live Foundry 14.371 runtime test. The cause of the user's sidebar failure has not yet been verified. No PDF changes are necessary; programmer changes remain intact.
