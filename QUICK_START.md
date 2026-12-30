## v0.4.16 — Goals & Traits

In the existing character creation wizard, after Background choose an enduring Personal Goal, then select four distinct traits in any combination from ancestry, background, goal and Universal. Each goal offers two trait options, not two free traits. You still choose five skills and three powers. An entry marked Universal has no trait requirement; a trait-locked entry also needs its standard prerequisites. Use the Personal story goal button by the shared points to record progress and choose an adventure milestone; only the GM may approve the existing once-per-hero-per-adventure award.

## Current defeat rules (0.4.10)

At 0 PH a hero is Downed; at 0 MH they are Overwhelmed. Either prevents normal actions, reactions or active defense. Stabilization does not restore health. Both tracks must rise above 0 to act. No automatic death, death saves or death clock. Permanent player-character death requires GM and player agreement.

**v0.4.7:** RP is d4−1 for all checks, attack, defense and initiative. Choose one trained d4 attribute; 7 PH and 7 MH at Novice. See README for legacy world conversion.

## Current system 0.2.8 — Companion Bond

Choose **Companion Bond** in a starting ability slot (or learn it later with GM approval). Open **Companions → Create companion sheet**, choose two skills and one ability, and begin each track at Raw Potential, PH/MH 7, speed 10 ft. One active companion shares the owner’s actions and reaction. Command its own checks and powers; its Marks grow with use, along with its owner’s Bond and command skill. Legacy profiles require conversion. Use **Adjust trackers** to correct actions, PH, MH and reaction for controlled actors; on the companion use Open companion sheet. The GM adjudicates incoming companion effects and marker positioning. This update supersedes old Vitality, trick and free-companion instructions.

# Current release: v0.2.7

**New in 0.2.7:** Home displays artwork using a separate HTML image layer, with an embedded backup if the local file fails. The GM may switch to the scene canvas to edit it. Open **ORC license** on Home for game rules licensing and attribution; see [ORC-NOTICE.md](ORC-NOTICE.md). The PDF books and supplied compendium journals carry the notice.


**Info:** Use the Info button next to any learned entry. Read its action cost, dice, range, Harm, description, traits and defense matchup without entering edit mode. Defender advantage and disadvantage are calculated on the actual attack. Armor and matching resistance or weakness are calculated on damaging hits.

**Blank Home background?** As GM, open Home and click **Restore landing artwork**. Or reopen Home from Deedforged playtest content → Import content → Create / open landing scene. Your board and journals stay in place.

See **QUICK_START_v0.10.md** for the new rules and installation. The following earlier instructions are historical and are superseded wherever they conflict.

# Deedforged v0.2.3 — Quick Play
**Foundry VTT 14 (manifest target 14.371), rules v0.9.**
Game design: Kurt Palmer. Existing books, maps, actor packs, art, adventure journals, and character data are retained. No module dependencies. This release adds action-based roll boosts as a playtest rules extension; the existing core rules remain in place.

## New in v0.2.3
- In **Compendium Packs → Deedforged Starter Rules**, open the player-readable journal. Its final page is the printable PDF; the first page links to the same file. The landing scene's Quick rules shortcut also opens it. The Settings content menu offers the PDF and bulk journal import.
- Ending or resetting combat refills the Actions Remaining tracker of every PC to its maximum (normally 3), restores the reaction and clears old combat-only defense and movement bookkeeping. PCs in a different active combat are not reset. Health, Marks, powers and items do not change; pending regeneration continues to settle as before.

## Install or upgrade
1. Back up the Foundry user data folder, especially existing worlds. Finish/cancel unresolved combat exchanges first. Close Foundry completely.
2. Extract this ZIP into the Foundry user data **Data/systems** folder. The result must be **Data/systems/deedforged/system.json**, not a double-nested folder. Replace the old system folder, not a world folder.
3. Restart Foundry, check Deedforged version 0.2.3 on Game Systems, and open a test world. Existing Deedforged worlds keep their actor IDs, items, and scenes. Do not delete your world.
4. Under Configure Settings → System Settings, set Combat resolution to Assisted (default). Optional ruler color and compact token status can be disabled independently. No modules need installation.
5. In the Token Controls (left toolbar), the die opens Quick Play for a selected owned token. The GM's clipboard opens the GM desk. The desk is also a System Settings menu.

## Player: making a new character
Choose **Create your starter build**. First choose five broad skills, then create each starting ability using the same form as **Add Ability**: name, effect type, attribute, action cost, range, description and optional traits. A starting companion still replaces one ability choice. All new skills and powers start at Raw Potential and zero Marks. Each ability is independent, even if two represent related magic. No catalog power-name selection is required; use Character ideas for inspiration. Nothing is saved until the final required ability is complete.

## Player: what to do in combat
- **Spend extra actions for boosts** is directly on the roll window. For an ordinary roll, boost Attribute or Skill one die step; for weapon attacks, also choose +1 Harm (max H4) or +5 ft. range for a ranged/thrown weapon. Powers can boost their eligible properties or the attribute die. A rolled companion command can boost the command skill or companion die. Each boost costs one extra action, up to three total, and each die remains capped at d10. The range tax beyond 20 ft. still costs one extra action and does not grant a boost. You can see the new dice, range, Harm, and actions left before rolling.
- In an active combat encounter, actions are deducted when used, even if the roll misses or fails. The first defense each round is free and reinforces or switches use the separate reaction; initiative and downtime checks use their existing rules, not the combat-action pool. The large PH/MH CR badge overlays the top of the token image once the actual defense is rolled, disappears at the next round and changes when defense switches. Reinforcement does not overwrite the round badge.
- Open **Play** on your character sheet. Health, remaining actions/reaction, movement and base round defense stay visible. The star favorites an action; search across learned entries. Other tabs contain skills, powers, gear, companions, crafting, advancement, and notes; Edit details reveals manual edits.
- Select your own token and target an enemy (or target a recipient for recovery). Play shows the measured range, attack kind, extra CR and minimum actions next to each eligible weapon or power. Open Roll to review and confirm. You do not need to enter a distance on a normal map.
- A melee weapon uses printed reach. A thrown weapon automatically throws when the enemy is beyond melee reach (Agility + Ranged Combat). A bow stays ranged, even nearby. Powers use their range and traits; a melee-only strike outside reach is blocked. Ranged attacks beyond normal range add +1 CR per started 5 ft. Attacks beyond 20 ft. cost at least two actions. Long Range weapons cannot shoot if a hostile creature is within 5 ft. unless Point Blank applies.
- The system measures with the scene grid's native distance settings, using nearest occupied grid spaces on gridded maps and centers on gridless maps. Use feet or a recognized distance unit. Set enemy tokens to Hostile and allies to Friendly for reliable nearby-threat detection; hidden and neutral bystanders need GM review. Cover and sight remain GM decisions. Unknown distances are blank, not guessed; enter a measured distance for GM review. The GM can override measurement and engagement in Advanced choices. Moving tokens or changing targets during the attack setup requires reopening it.
- **Correct Marks:** open Skills & stats, Powers, Gear, or Companions and click Edit Marks beside a tracker. Enter the cumulative number, not the number of new Marks. Rank and progress update immediately. If lowering a power's Marks below its allocated upgrades, explicitly confirm resetting its properties; choose earned upgrades again in Growth. No action or roll is spent for a correction.
- The defender chooses one free defense the first time they are attacked in the round. Later, Keep uses the same score without a reaction. Reinforce spends one reaction for the current attack only; Switch replaces the round defense and spends one reaction. Remember a preferred first-defense choice if desired, without auto-spending a reaction.
- In Assisted mode a standard single-target damaging hit can offer **Use standard damage** or **Choose special effects with GM** on the attack card. The GM confirms a standard damage suggestion or selects custom effects. Multi-target attacks, sword techniques, special bypass effects, control, minor successes, and other complex effects retain GM decisions. Full successes, actual armor reduction, Harm caps, and the PC's actual dice remain authoritative.
- Automatic mode resolves routine one-success basic weapon hits and chooses an eligible default for NPCs without spending their reaction. Other meaningful choices still require approval or the appropriate decision. Manual mode retains the original full adjudication dialog.
- Drag an active token to use movement. Use Move budget to see distance and actions before moving; Stride may prepay movement. A configured ruler colors planned path segments where Foundry supplies measurements. Verify the actual movement cost shown by the system.
- End turn requests GM approval for non-GMs, or advances as GM after pending attacks finish. Actions already spent on a revealed attack remain spent if canceled.
- Growth tab highlights unspent power upgrades. Each named power variant progresses independently. Breakthrough alerts and history in chat show earned rank changes; the party snapshot reports cumulative Marks.

## GM desk
- Request a check from assigned heroes (preselected attribute, task, base CR and skill). Players click their own Roll button. Group challenge records a GM-confirmed running total; it does not award Marks or invent progress rules.
- Create a hero or basic creature, plan an encounter by bestiary Threat totals, import stock content, give loot and coins, open campaign landing page, or use the first-session guide. The encounter planner creates unlinked creature profiles; place the indicated number of tokens yourself. GM validates creature customization and difficulty.
- Record downtime recovery, hardship, rest, and new challenges using the established rules. Advance artisan downtime only after a new game day.
- Review pending exchanges in the inbox. GM can resolve missing defenses, apply approved standard damage or customize special effects. Unresolved encounters should be resolved or canceled before advancing.
- Undo outcome is available only for the last fully resolved combat exchange in the active primary GM session, if no affected actor/item or turn changed afterward. It restores the pre-resolution document state (including applicable Marks, health and defenses), not an already spent declaration action. It is not a persistent transaction log. Correct partially committed or stale outcomes manually; use a world backup if needed.
- For an active companion, the GM may place an actorless linked marker from the Companions tab. It has no independent character sheet or turn. Command → Stride prepays its movement during the owner's turn, then GM moves marker. Its owner's command and companion Marks use the existing rules. Companion attacks, incoming attacks and special tricks still have GM-adjudicated portions; the marker is not an autonomous second combatant.
- Genre settings preselect a library scope; choose All genres to see everything. Content stays available across settings. Rules are unchanged.

## Optional add-ons
Use Setup → Add-on Modules → Install Module, then enable in the world. Check Optional modules in the GM desk to see what is installed/enabled.
- Dice So Nice!, Quick Insert, Carousel Combat Tracker, Chat Portrait: try individually; no dependency. Deedforged has its own compact free-dice controls below chat; the separate Dice Tray module is optional and takes precedence if enabled.
- Monk's Active Tile Triggers and FXMaster: use to enhance scenes; they must not bypass action/check rules.
- Sequencer + JB2A Free or Eskie Effects Free: enable **Optional Sequencer animations** in System Settings. Open a weapon or ability's item sheet, expand Optional animation, pick a local WebM or enter a valid Sequencer database key, and choose target or projectile. A successful resolved attack can play this optional visual. No linked visual asset means no effect; effects never alter dice or damage.
- Health Estimate can use the PH token attribute; native PH/MH bars remain the authoritative health. Token Magic FX is optional visual enhancement.
- Item Piles and Token Action HUD require separate Deedforged adapters; they are not hard dependencies and are not advertised as working integration. Use the native GM loot and Quick Play tools instead.
- The implementation has not been launched in a licensed Foundry v14 server here. Test optional modules one at a time. No module was installed or enabled remotely. Third-party updates can change API behavior.

## Suggested smoke tests in a new test world
1. Verify all tabs, search, favorite, edit mode, and direct stat/skill checks; resize the sheet and test on a second player client.
2. Try melee, ranged beyond 20 ft., ranged beyond normal range, an unknown unmeasured distance, an injured actor, and an unloaded weapon. Compare the preview with the actual validated action cost.
3. Start combat as GM with two player accounts. Verify first free defense, hold, reinforcement (one attack), switch (round-long), action payment on failure and no duplicate roll. Assisted: choose regular damage as player; GM confirms; verify the same native dice and one packet.
4. Automatic mode: basic one-success weapon hit and NPC free defense. Change to Manual mode and ensure control, area, and minor effects still use existing rules.
5. Use Undo outcome before any later actor/turn change; verify state restores but declaration cost remains. After another change, ensure undo refuses.
6. Check bars, status labels, defense badge, prepaid movement, specialized mode and difficult terrain; optionally toggle ruler decoration. Companion marker: command Stride, move within prepaid budget, reject extra movement, do not add separate combatant.
7. Test each optional module separately, particularly Dice So Nice visibility and Sequencer effects. Disable them and check game works identically.
8. Open original adventure scenes and journals, pregens and expansion compendiums. Check that custom world data is unchanged.

## Verification
All 18 included Node contract test files and JavaScript syntax checks passed at packaging. Simulated two-client tests cover assisted ownership, unauthorized choices, one-packet automatic hits, damage floor, unchanged dice, and action accounting. New tests cover movement budget and undo safety. These are mock/API-contract tests, not live Foundry or browser UI tests. Ruler appearance, module integration, token marker placement, and dialog rendering need actual v14 playtest verification. Range and sheet navigation/Marks contract tests cover source/target selection, grid distance, reach, throwing, ranged CR, adjacent threats, all eight tabs, and owner corrections.

## v0.4.15: Create a hero and use the calendar

Open a new hero's sheet and choose the starter build. Follow the nine steps through Review. Your draft is saved on this browser and device until you apply it. Choose five base skills, three powers, and (for a Novice) one trained attribute; the GM sets the tier and optional one-shot Marks. Origin traits are access keys, never extra powers. A gear wishlist is a note for the GM, not a free purchase. An unfinished character that already saved skills or powers resumes through the original starter dialogs. Existing heroes are not rebuilt.

**Campaign Calendar:** open the standalone Calendar icon in the left scene toolbar or the Campaign Calendar entry in Settings. The GM can also open it from the GM desk.

1. **Edit**: name the calendar and era. Write one weekday name per line. Write each month on its own line as `Name | Days`, such as `Raincall | 20`. Enter the number of the weekday on the very first day of Year 1. Optionally add leap days every N years (0 turns that off).
2. **Set date**: choose year, month and day. **+ Day**, **− Day**, **+ Week**, and **− Week** move the shared game date.
3. **Previous / Next** and **Today** change the view only. They never advance campaign time. Players may browse freely.
4. **Add event** places a public note on a date; the GM can edit or remove it. Do not put GM secrets in these notes.
5. Date changes do not trigger rest, healing, crafting, or point resets. Use the existing gameplay tools for those.

A shortened or removed month cannot silently move an existing event or the current date. Correct the date or edit affected events first.

### Calendar appearance

1. Open Calendar → **Appearance** (GM only). Automatic follows the campaign genre in Settings; manually choose any of the six included presets or choose Custom. Use **Copy current preset to Custom** as a starting point.
2. Edit colors, typography, texture, and font size. The preview updates while you edit; Save applies the appearance to everyone. Cancel leaves the world unchanged.
3. Optionally enter shared Foundry Data image paths for a logo/background, month art (`month number | path`), and seasons (`Name | month numbers | optional path`). Month images override season images. Example: `Winter | 1,2,12 | worlds/my-world/winter.webp`. Custom calendars can assign their own seasons; none are assumed.
4. Choose an event category when adding an event. The GM configures its icon and color (General uses the selected theme). Optional lunar cycle length and icon set are visual only; enter 0 days to hide moons.
5. Use Import / export under Appearance to copy theme JSON, or under Edit to copy structure JSON. Paste into the matching editor, load, then Save. The current date and public events are not exported or overwritten. Image assets must be present at the same paths in the destination world.


## v0.4.17 — Quick play controls

- **Character sheet:** colored armor reduction amounts correspond to PH (red) and MH (teal). Actions, reaction and healing slots show filled/empty circles; use the small adjustment or reset buttons for a correction.
- **Shared points:** open a point spend button on the shared pool bar; choose an affordable effect, complete only the fields shown, then spend (GM) or request approval (players). For a pending roll, use its chat button or choose it by name. A table-only check still needs a unique action reference to prevent repeat spends.
- **GM Desk → Boss creator:** choose a tier, portrait, up to two special powers and a mechanic. Preset stats and mechanic notes update automatically on selection; expand the customization sections to change them. Estimate against the detected party or a sample; then create the actor. Power items use ordinary rolls; special objectives/phases and warnings are managed by the GM. The estimate excludes unmodeled hazards and phases.
- **GM Desk → Encounter builder:** the current player-owned scene party is selected automatically (fallback: player-owned world heroes, then a sample). Choose opposition and quantities, estimate difficulty, then create actor copies. Use current party again to recalculate selection; customize the party or assumptions if needed. No existing actor is overwritten and no tokens are placed.
- **Token toolbar → Map counters:** GM creates a label, starting number, diameter and audience. To show only chosen players, choose Selected players, check their accounts and save. GM may drag or adjust the count; players only view. Both can use My display size to scale their local view independently. Opening the GM manager updates legacy counter visuals; visibility remains unchanged. This is not a secure/secret storage mechanism.
