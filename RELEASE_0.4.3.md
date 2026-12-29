# Deedforged 0.4.3 — Foundry 14 chat and navigation repair

No game rules, documents, character data, compendium packs, or adventure assets changed. Install by fully replacing the existing `Data/systems/deedforged` directory with the new folder after stopping Foundry and backing up the old folder and world.

## Free dice
- A rewritten original chat tray targets the v14 rich-text composer wrapper `#chat-message`, including its nested editor; it is not a textarea-only installation. The compact geometric dice buttons are d4, d6, d8, d10, d12, d20 and d100.
- Left-click adds; right-click, Shift-click or the − die toggle removes. Use −/+ or enter a modifier. Keep high/low keeps one die of each selected size. Clear resets the pool. Roll sends a native Foundry roll with the selected visibility; Chat mode uses the current native setting. Calc opens a standalone arithmetic calculator with a keypad and typed formula (including bounded kh/kl).
- Free rolls do not spend Deedforged actions or award Marks. Use the character sheet for rules checks.
- The tray attaches only in chat, including its popout and late-rendered composer. It does not move or handle native sidebar buttons. The Chat dice controls client setting must be on; the panel yields to the separate Dice Tray module if it is active. A Free dice calculator button under token controls is available independently.
- Functional reference only: [Dice Tray](https://github.com/mclemente/fvtt-dice-tray). No module code, styles or assets are included.

## Sidebar
The earlier release failed to recognize v14's actual chat editor. The exact cause of the user's sidebar navigation failure has not been reproduced. This update removes the broad application render hook for chat, isolates the tray, and adds a separate conservative recovery. A normal visible, enabled native tab click is left alone; if the intended tab has not opened after the click, it is retried once using Foundry's documented native sidebar navigation API. Hidden, disabled, popped-out, modified and no-op clicks are skipped. This can be disabled in client settings. The token controls also include Open sidebar tab, an independent picker of currently available native tabs.

If it still fails:
1. Confirm the setup screen and system both show Foundry 14.371 and Deedforged 0.4.3. Reload after a full folder replacement.
2. Test with optional modules disabled in Safe Configuration. Ensure Chat dice controls is enabled.
3. Try opening a tab using the left token controls' Open sidebar tab button. In F12 Console, run `game.deedforged.sidebarDiagnostics()` and share the returned object plus any red error that appears on clicking a right sidebar tab. This reports tab IDs, hit targets, native selection, tray/editor presence and active module IDs, without game content.
4. If necessary, use the left Free dice calculator button; no chat panel is needed.

## Verification
Automated Node tests simulate the v14 rich-text wrapper, late attachment, native tab selection and recovery, the calculator, visibility, and the existing rules and native compendiums. This is a code/API contract simulation, not a licensed live Foundry 14.371 runtime test. Live UI verification by GM and player is still needed. The earlier compatibility metadata remains, but this repair has not been tested in a running instance.
