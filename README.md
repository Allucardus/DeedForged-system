> **Current playtest 0.4.17:** see [release notes](RELEASE_0.4.17.md). Older release notes below are historical.

## v0.4.17 — Simpler play, points, bosses and encounters

- Character sheets show circle markers rather than duplicate action, reaction and healing numbers. Physical armor reduction is red; Mental Armor Reduction is clearly labeled.
- Fortune and GM point spending use a compact effect picker with costs, affordability and contextual fields. Pending action references are selectable; GM approval and all existing spend limits remain.
- Boss tier/mechanic presets fill automatically; choose up to two of 12 new rollable powers. Eight additional objective/counterplay mechanics are available as editable GM notes.
- Encounter builder automatically selects current scene's player-owned heroes, or player-owned world heroes when none are present. Manual party and sample options remain available. Detailed assumptions and statistics are collapsible.
- Map counters start at one grid square; GM controls individual diameter (60–200% of grid), audience (everyone, GM only, selected players) and count. Everyone can adjust local display size via the counter toolbar button. Opening the GM manager updates legacy counter appearance in place; existing labels, counts and visibility are retained. Audience controls hide the visual display, not confidential world data.


## v0.4.16 — Personal Goals and four-source traits

- The programmer's nine-step wizard, custom power designer and coin-based equipment shop are retained. Step 5 now contains one enduring Personal Goal and four distinct traits chosen freely from ancestry, background, Personal Goal and Universal.
- Native compendiums include 16 goals (32 goal-linked traits), 12 Universal traits and the existing 11 ancestry/background traits. Owners can choose eligible custom traits with GM approval.
- Powers, specialties and character-owned mastery can require a trait; blank requirement means universal. No free abilities, extra starting slots, changes to advancement, or automatic points.
- Log recurring goal milestones through the existing Personal story goal control. The GM still awards the existing +1 shared point once per hero per adventure. Existing learned items and their Marks are not rewritten.
- [Character Goals & Traits PDF](https://github.com/Allucardus/Deedforge-PDF-s/blob/main/Deedforged_Character_Goals_and_Traits_v0.4.16.pdf).

## v0.4.15 — campaign-themed calendar

- Click the standalone **Campaign Calendar** icon in the left scene toolbar (no selected token needed). The calendar opens on demand; close it to return to your scene controls. Settings and GM Desk shortcuts remain.
- GMs: choose **Appearance** to follow the world Campaign genre, choose Fantasy, Science fiction, Gothic horror, Eastern fantasy, Steampunk or Modern, or create a custom palette and texture. Preview your changes before saving. Artwork, optional season/month images, logo, cosmetic lunar phases, and event categories are world-specific.
- Theme and calendar-structure JSON can be shared independently without overwriting dates or events. See [v0.4.15 release notes](RELEASE_0.4.15.md).

## v0.4.14 — character creation and calendar (historical)

- The nine-step character wizard from the programmer branch is now integrated. Native ancestry, background and origin-trait packs appear in the compendium browser, and visible custom origin Items can also be used.
- Open **Campaign Calendar** with the calendar icon in the left scene controls, through Settings, or from the GM desk. Everyone sees the same date. GMs can edit months, weekdays, era, date, recurring leap days and public events.
- Calendar time is a campaign reference only: it deliberately does not reset combat, healing or downtime. No extra Foundry module is required.
- See [release notes](RELEASE_0.4.14.md) and [changelog](CHANGELOG.md). Back up existing worlds before updating any system version.

# Deedforged 0.4.10 — playtest

**Boss creator and defeat:** GM Desk → Boss creator. At 0 PH or MH, heroes are incapacitated; no automatic death. Permanent PC death requires GM/player agreement. See [release notes](RELEASE_0.4.10.md). The [separate PDF library](https://github.com/Allucardus/Deedforge-PDF-s) contains the new handbooks and the consolidated defeat and recovery chapter.

## v0.4.7 balance rules

Raw Potential is d4−1 on every roll; natural dice are preserved for critical matching, RP cannot create a critical. Novice: choose one d4 attribute in the starter wizard, five trained skills and three trained powers; PH/MH 7 each. New higher-tier characters start at 8/9/10 health and 8/20/35 respective health Marks. Existing world: Settings → Deedforged playtest content → Preview actor balance conversion. Select only matching actors; backup before applying. No automatic conversion, no scene token overrides. Native compendiums are updated in place. Reimport stock encounters as new copies if needed. See RELEASE_0.4.7.md.

# Deedforged 0.4.5 — messenger and chat identities

The private messenger now has a prominent **GM only** recipient shortcut, separate GM and player sections, key-readiness indicators, and a clear empty state. The sender is not a selectable recipient; everyone still retains their own message in history. Secure language filtering and GM oversight are unchanged.

Native chat portraits now use an original per-message rendering implementation, with token/actor/player image preference, size, optional player-colored outline and player name. Hidden tokens and unauthorized messages are not decorated. The standalone dice window from 0.4.4 remains unchanged. See [release notes](RELEASE_0.4.5.md).

# Deedforged 0.4.4 — sidebar isolation test build

**Free dice:** The tray is now an independent, movable Foundry window (left token toolbar → Free dice tray). Its roll, modifier, keep-high/low, visibility and calculator controls are retained. All native chat mounting, render/activation hooks, DOM observers and automatic sidebar recovery have been removed. This is an isolation candidate for live 14.371 testing, not a confirmed live sidebar fix. See [release notes](RELEASE_0.4.4.md).

**Shared points:** Start each pool at one per player, cap twice party size, carry between sessions. Reset at new adventure/volume or a distinct GM-declared downtime event; downtime preserves claimed rewards. Player requests require GM approval. See the release notes for costs, GM spending and manual/automated effects. The two normal healing attempts have one paid Dramatic Recovery exception. Library exceptions now require an actual GM request; duplicate training requests are serialized by the primary GM.

Previous [0.4.2 release notes](RELEASE_0.4.2.md). [PDF library](https://github.com/Allucardus/Deedforge-PDF-s).

# Current release: 0.3.7

See [release notes](RELEASE_0.3.7.md). The [PDF library](https://github.com/Allucardus/Deedforge-PDF-s) is a separate repository. Older entries below are historical.

# Deedforged 0.3.4 — private compendium-only build

Stock Item data is loaded exclusively from the three native Foundry compendiums:

- Deedforged Skills & Specializations
- Deedforged Powers
- Deedforged Gear & Items

The previous JSON item catalog has been removed. Sheet library browsing, starter
creation, recipe lookups, and stock Item imports all use these packs. Existing
characters keep their independent embedded items, Marks, properties and inventory.
You do not need to import the packs into world Items just to use the sheet libraries.
If a system pack is missing, inaccessible or invalid, Deedforged reports a useful
error instead of loading a separate source. Reload Foundry after editing a stock
pack. The shipped stock packs are normally locked; custom actor-specific powers
and gear remain available through the existing sheet controls.

See [current release notes](RELEASE_0.3.4_PRIVATE.md) and the previous historical
0.3.3 notes below. This package remains private and unpublished.

# Deedforged 0.3.3 — private build

Read [the private release and verification notes](RELEASE_0.3.3_PRIVATE.md) before upgrading an existing world. No GitHub publication was performed.

# Deedforged v0.3.2 — resumable starter builds and power builder

- **Save skills & design powers** adds all five starter skills immediately, with the selected tier and attributes. Each completed power is saved separately. Cancel an unfinished power, then select **Resume starter build** to continue without choosing the saved skills again.
- A compact color-coded power form shows the required fields, a live summary, legal action cost and reach, and the missing-field checklist. Invalid saves stay open. The default starter allocation is Power; open the optional customization section to choose other legal upgrades. Companion Bond hides unneeded attack details.
- Optional Novice one-shot Marks are saved only after a valid allocation and any required power upgrades. Reopening an interrupted build never grants the bonus twice.
- Sheet controls keep scroll position, expanded entries and the active tab; returning to a previously visited tab restores its view. System-managed item, GM desk and content windows preserve their scroll on re-render.
- This release extends the contributor's compact rows, A–Z sorting and edit/delete actions without replacing them. No tabletop rule or book changes.
- Back up your Foundry world before installing. Test both GM and player ownership on a live v14 server; the included tests simulate the Foundry API rather than running a live world.

# Deedforged v0.3.1 — post-playtest rules and contributor integration

This release starts from the merged GitHub contribution c5ff2bdeecf86825523970a4e428ea548ce307a5 (merge 19046b4a2aa6418111263fa8d8ade7b3b0438daf). Its compact expandable rows, A–Z display sorting, always-visible owner edit/delete controls and description correction are retained exactly. No contributor-edited source files were changed.

- Optional Novice one-shot: GM approves 40 bonus Marks at character creation, capped at 20 per chosen skill/power and 25 per attribute. Spend no more than 40 total; no gear, movement, PH/MH or specialty Marks. Unspent points vanish. Existing pregens use the Marks editor and select pending power upgrades.
- **Current critical success (local.3):** group naturally matching retained trained faces after rerolls. For a group of n dice, add n−1 to every die in that group, then apply all other modifiers and compare with CR. If the group reaches CR, count its successful dice and add n−1 Critical Boosts; otherwise no extra full results. Raw Potential and Equipment d4 cannot join a group; no cascading matches or maximum-face cap. Initiative ignores matching. Defense retains its existing independent Perfect Defense rule; no score modifier. No automatic Harm, Recovery, extra dice, packets, actions or Marks.
- Full updated PDF rulebooks are distributed separately in the Library; the bundled book PDFs are also refreshed. Already imported journals may need re-importing from Compendiums. Back up worlds first. Automated tests are not a substitute for testing on a live Foundry server.

# Deedforged v0.3.0 — character creation & combat quality-of-life

Read [the current playtest rules](PLAYTEST_v0.3.0.md) before using the older sections below. This release introduces 25 base skills, four starter tiers, separate native compendiums, scrollable libraries, deletable sheet entries, token condition synchronization, optional die removal, stable initiative tie-breaking, and fixed round defense. Bundled PDFs are historical; current Foundry rules take precedence.

## 0.2.9 — Skill roll hotfix
Ignore non-text skill parent values in passive equipment matching.

## Current system 0.2.8 — Companion Bond

Choose **Companion Bond** in a starting ability slot (or learn it later with GM approval). Open **Companions → Create companion sheet**, choose two skills and one ability, and begin each track at Raw Potential, PH/MH 7, speed 10 ft. One active companion shares the owner’s actions and reaction. Command its own checks and powers; its Marks grow with use, along with its owner’s Bond and command skill. Legacy profiles require conversion. Use **Adjust trackers** to correct actions, PH, MH and reaction for controlled actors; on the companion use Open companion sheet. The GM adjudicates incoming companion effects and marker positioning. This update supersedes old Vitality, trick and free-companion instructions.

# DEEDFORGED — v0.2.7 • Mastery, Equipment, Forms, Notes & Six Defenses

**New in 0.2.7:** Home displays artwork using a separate HTML image layer, with an embedded backup if the local file fails. The GM may switch to the scene canvas to edit it. Open **ORC license** on Home for game rules licensing and attribution; see [ORC-NOTICE.md](ORC-NOTICE.md). The PDF books and supplied compendium journals carry the notice.


**New in 0.2.6:** Click **Info** beside a weapon, power, skill or gear entry for its read-only rules card, including live dice, action cost, range, Harm, description, traits and attack-vs-defense matchup. All six defenses are offered to creatures, with their printed preferred defense first. Base defense is retained for the round; advantage +1 or disadvantage −2 is calculated against each actual attack and shown in chat. Armor, matching typed resistance and weakness are automatically calculated when Harm is applied. Stock creature updates preserve custom values and existing notes; previously placed unlinked tokens may need to be replaced using the updated actor.

**New in 0.2.5:** The landing scene now stores its artwork on a Foundry v14 Level. Reopen it from the content menu to repair a missing image, or click **Restore landing artwork** in the Home panel’s GM controls to restore the original background without deleting the scene, campaign board or journals.

Read **QUICK_START_v0.10.md** first. The old version entries below are historical only. Current rules: v0.10.

# DEEDFORGED — v0.2.3 • Starter Rules & Combat Cleanup

**New in 0.2.3:** A four-page player guide ships as a player-readable JournalEntry compendium and printable PDF in assets/rules. The landing Quick rules button opens that guide. Bulk import includes it. End/reset combat refills all PC action trackers and reactions, clears temporary combat bookkeeping, includes participating unlinked PC tokens, and skips PCs in a different active encounter. Existing pending recovery settlement remains intact. No changes to advancement, damage or other core mechanics.

**Previous 0.2.2 improvements:** The roll window shows **Spend extra actions for boosts** before Advanced choices. Each optional boost costs one extra action, including ordinary checks, weapon attacks and normal rolled companion commands. Select Attribute or Skill die to step that die up for the roll (maximum d10); for weapons choose Harm +1 (maximum H4) or ranged Range +5 ft. Powers retain their eligible properties and can also boost the attribute die. Companion checks can boost the command or companion die. Required base and distance costs must be paid separately. These new playtest automation rules do not grant extra actions on the free first defense, reaction rolls, initiative, downtime projects or routine no-roll actions. In combat every paid action reduces the tracker immediately, even on failed rolls; a paid consumable awaits GM adjudication without a second charge. A centered round-defense CR badge is derived from the actual valid defense roll, remains through the round, updates on a switch and clears next round; reinforcement only affects that one strike. Starter creation asks for five broad skills, then opens the same freeform Add Ability builder for each remaining power. No stock-power selector; name and define each ability, review attributes, effects and range, and start with zero Marks. Canceling before the final choice leaves existing items intact.

**Previous 0.2.1 improvements:** select the acting token and target, then open a weapon or power. The system measures range, chooses a valid melee/thrown/ranged mode, applies the +1 CR per started 5 ft. beyond normal range and enforces the two-action minimum beyond 20 ft. Long Range close-threat rules use token dispositions. Measured distances cannot be edited by players; GM overrides and unmeasured-distance input are available. The Play tab shows live range hints. Character sheet navigation uses separate, directly wired section buttons rather than the core tab action. The owner can use **Edit Marks** on each tracked entry to correct advancement, including skill, specialization, power, weapon Harm, movement mode and companion Marks. Power corrections that invalidate already allocated upgrades require confirmation and reallocation. See QUICK_START.md for steps and limits.


Read **QUICK_START.md** first for the current installation and play workflow. Rule version remains v0.9. This release builds on v0.1.18 and includes tabbed sheets, native quick play, assisted/automatic combat decisions, guarded undo, GM tools, token status and optional visual effects. Older version sections below are preserved as historical change notes; superseded Guard/reaction instructions no longer apply.

# Documentation refresh - v0.1.18
The eight bundled PDF books now match Core v0.9 and the 14 revised standalone PDF editions. No combat automation changes from v0.1.17.

# Combat action tracking and map defense badges • v0.1.17
- Roll a skill, ability, or attack from a combatant's sheet: the action cost is deducted from the same per-turn counter before the dice card appears. Failed checks cost actions too. Attack declaration receipts prevent charging the same attack again on resolution. GM can cancel an invalid request, but a revealed roll does not automatically refund its cost; correct a true error manually. Older pending cards retain their original pay-on-resolution behavior. Finish any pending exchanges before updating.
- Foundry v14 native dragging and keyboard movement now use Stride actions: one per MOV allowance, rounding up when needed. Remaining distance from a paid Stride can be used in consecutive movement steps until the next non-movement action or the next turn. The sheet's Stride button lets players prepay distance and choose specialized modes or manual difficult terrain; there is no double-charge for that distance. Foundry terrain costs apply to ordinary movement. Use system setting “Spend actions on token movement” to disable automatic accounting at tables using manual Strides.
- GMs: the actor sheet's **Free move (GM)** arms one free token drag for the next 60 seconds for forced movement, free repositioning or corrections; GM movement of a non-active combatant and programmatic/config/paste/undo changes are not charged automatically. Players need their own turn and sufficient actions. Movement outside tracked combat is free. Companion tokens that are not combatants still use companion commands.
- A teal PH CR or purple MH CR badge appears at the top right of a visible combat token after its round defense is validated. A temporary reinforce affects only the attack, not the stored badge. Switching changes the badge; the next round and combat end remove it. BASE means a defense roll set no eligible CR floor.
- Dice use a fresh native Foundry digital Roll with interactive/manual, maximize and minimize options explicitly disabled. Every die is independently evaluated; locked attack dice and stored round defenses are intentionally reused only for their own resolution.
- Tests are contract simulations and code checks, not a live licensed Foundry world. Native API documentation: https://foundryvtt.com/api/v14/functions/hookEvents.preMoveToken.html and https://foundryvtt.com/api/v14/functions/hookEvents.moveToken.html.

# Combat update • v0.1.16 / rules v0.9
- Armor ratings 0–3 are flat per-hit physical reduction, not a spendable pool. Minimum one Harm on a successful damaging hit. Existing armor data is retained.
- The first attack against each target sets a free round defense. Same defense stays for the round. One reaction can reinforce just that attack (keep the higher score), or switch permanently for the round (keep new score, even lower). A first defense can also be reinforced immediately.
- The defender wins ties: CR = max(modified base CR, highest eligible face + 1). No eligible face uses base CR. Only a natural four counts for Raw Potential. No extra Marks for reusing a stored score.
- Existing worlds: back up, finish combat, replace the system folder, then Settings → Import content → Refresh combat rules. Only unchanged stock journal pages and descriptions are refreshed. See the included combat update PDF; special fictional effects, pet defenses and ally intervention remain GM-adjudicated.
- Tested with mocked Foundry v14 data/document APIs; not a live licensed installation.

# DEEDFORGED — Universal RPG
### Foundry VTT v14 | System 0.1.15 | Fantasy Playtest rules v0.8
Game design: Kurt Palmer. Standalone game system; no Trailfinder, D&D, Simple Worldbuilding, or module dependencies.

## New in 0.1.15 — Easier selection menus
- **Learn / Equip:** choose a color-coded category, optionally search by name/effect/trait/source, review alphabetized entries (14 per page), then confirm. Change search, page forward/back, or return from the preview without changing the actor. Section Browse buttons start with just that section’s content; single-type libraries offer specific subcategories.
- **Other menus:** fixed rules selections use visible radio cards, with separately labeled physical/mental attributes, skills/specializations, and basic/learned defenses. Long lists can be narrowed with a text filter. The previously selected option stays visible; filtering never changes it.
- **Character creation:** enter both starting skill and power names in text fields, with optional name suggestions. Unknown broad skills can be created first via Add Skill. New powers still use the free-form builder. Existing names and properties remain editable text/number/checkbox fields. The landing scene's character picker is a collapsible, filterable list.
- No changes to rule math, automation, saved actor data, or adventure content.

## New in 0.1.14 — Add anything from its own section
- **Add ability** opens a free-name builder: effect type, stat, actions, range, related skill and description. Optional traits and property paths are chosen with GM approval. New powers begin at Raw Potential and zero Marks.
- **Ability library** and **Browse library** search existing entries by name, category, skill, source or description. Blank search shows all relevant entries, grouped and alphabetized. The library remains optional.
- Each sheet section has Add and Browse buttons. Custom weapons/armor/gear/etc. open their normal edit sheet; armor starts unequipped.
- Starting powers can be typed: select an eligible named template using optional name suggestions, or type a new power and define its effect. Canceling the custom power wizard does not save incomplete starter choices.
- GM approval remains necessary for custom designs and catalog exceptions. Narrative effects still need adjudication. Existing items, advancement, inventory and combat are preserved.

## New in 0.1.13 — Roll attacks immediately
- Target the enemy token, click the dice beside a weapon or attacking power, choose the details and click **Roll now**. The attacker rolls native Foundry dice at once. The shared **Rolled** card records the actual individual faces; they are not yet classified until the opposed CR is known.
- An available player who owns the defender automatically gets a **Defend** dialog on their own client. They choose Dodge, Parry, Brace, an eligible named defense, or no active defense. The defense creates a separate native roll card. If the target is an NPC or has no online player owner, the primary GM receives that dialog instead. A target without an available reaction uses no active defense automatically.
- The GM automatically compares the locked attacker dice and defender result. The attack card displays the final CR and success count. Failures apply automatically; the GM still chooses permitted damage, conditions, minor benefits, healing details and special effects when applicable. Legal targeting, distances, cover, and fictional effects remain GM adjudication. Damage, action and reaction costs, armor reduction and meaningful Marks commit once when resolved.
- If a dialog was closed or a player is absent, use the original card's **Roll defense** button as an owner or **GM resolve / choose missing defenses** as GM. The GM may cancel a pending attack. One pending attack per actor/turn is allowed. After a target responds, its recorded eligible defense is reused; attacks never reroll because the dialog was reopened. Explicit permitted Opening/Assist rerolls remain separate. Old Declared cards can still be resolved by the GM, but cancel/redeclare old pending attacks before testing for the new workflow.
- The native v14 ChatMessage user field is now used to identify the real message author. No socket registration, dependencies, or new player permissions are needed. Shared combat uses an online primary GM to commit the exchange. Script and contract tests cover the new workflow; a licensed live Foundry instance was unavailable.

## New in 0.1.12 — Siltmere pregenerated heroes
- **Compendium Packs → Siltmere Pregenerated Heroes** is a dedicated Actor pack. Import a single hero or all six. Each has a complete starting sheet, five broad skills, three named abilities, starting equipment, one trained attribute and 7 PH/MH and 10 ft. MOV. Assign player ownership to the imported Actor using Foundry's Configure Ownership; then drag the linked token onto a scene.
- Alternatively, in Game Settings → Deedforged playtest content → Import content, click **Import all six Siltmere heroes** to create only missing heroes in a Siltmere Pregenerated Heroes actor folder. It recognizes existing heroes by name or stock artwork marker, including earlier adventure imports.
- The original free adventure already contains these same six characters. Use the standalone pack/import shortcut if you only need characters. Do not import duplicate heroes into a world that already has them.
- All six have newly illustrated portraits and matching round transparent-corner tokens. Stock asset paths are unchanged, so existing imported heroes using those paths receive the new art when Foundry restarts/reloads. Custom images and existing character progress are not overwritten. Use Refresh creature & hero artwork only for older stock placeholders.
- No rule or PDF changes. Version 14.371 remains the compatibility target. The native pack was compiled to LevelDB and read back, with automated rules and import tests; it was not launched in a live Foundry server.

## New in 0.1.10 — illustrated bestiary and Siltmere heroes
- 49 original creature portraits and matching circular map tokens (48 bestiary entries plus Tutorial Guardian). Six Siltmere pregenerated heroes also have matching portraits and tokens.
- New imports through the content menu use portraits on actor sheets and round WebP tokens with transparent corners on the map. The included native starter adventure includes art for all eight actors and both placed enemy tokens.
- For existing worlds: back up the world and system, replace the deedforged folder, restart, and go to Game Settings → Deedforged playtest content → **Refresh creature & hero artwork**. This opt-in action changes only default artwork on matching stock actors and their placed tokens; custom images, token coordinates/sizes, health, Marks, permissions, walls, and journals remain unchanged. Matching stock names in the original importer folders are recognized; renamed or moved actors without a provenance marker are left for manual assignment.
- All art is in `assets/creatures/portraits`, `assets/creatures/tokens`, `assets/heroes/portraits`, and `assets/heroes/tokens`. Individual WebP files can be chosen using Foundry's normal image picker (under systems/deedforged).
- No rule changes; core v0.8 stays in place. Tested with automated Foundry API mocks, not a running Foundry installation.

## New in 0.1.9 (core v0.8)
- Healing uses one health per full success plus Recovery (V), capped at +2, using the same reusable Ability Point and action boost budget. V applies once per activation and is shared across all successful recipients.
- Each recipient gets two attempts per health track in a meaningful encounter or a real recovery scene. Stop after the first successful heal. Potions use one action, one dose, and the same shared attempt limit; no Marks. Stabilization and condition-only treatment do not use this limit.
- The character sheet displays recovery status, supply counts, a consumable-use button and Character ideas. GM can record downtime care after a normal skill check. Kits, herbal supplies and antidotes must be possessed; eligible condition removal requires GM confirmation. Long rests are GM controlled.
- New healing support powers, specializations and supplies, 18 starter themes and updated rule journals. Keep existing skills, powers and Marks. After backing up and replacing the system folder, open Import game content and use **Refresh healing templates** to update matching stock healing entries, plus **Refresh Siltmere journals** for previously imported adventure journals. Custom edits are preserved. Re-import the native adventure only for a new world; existing maps and encounters remain unchanged.
- Regeneration divides a fixed recovery pool over three installments; no extra healing per round. Existing stock injuries and advancement are preserved. No live Foundry installation was available for testing.

## Installation (manual ZIP)

**Version 0.1.4 – Health and starter choices:** Retains the Foundry v14.371 compatibility target from 0.1.3. The manifest's verification target is 14.371, minimum 14, maximum generation 14. This is a playtest compatibility declaration based on API review and automated tests, not certification of a live Foundry installation. The v0.6 rules add health growth and starting skill choices; the source Item catalog and printed creature health are unchanged. This package is not published in Foundry's public Install System catalog.

### What's changed
- New characters choose five broad skills and three eligible powers at Raw Potential with zero Marks. Unlisted broad skills are still available for checks and can be learned through play. Existing characters keep their items.
- PH and MH grow independently at 8/20/35/55 hardship Marks. Each rank adds 1 maximum health (and 1 remaining health unless already at zero); the cap for a starting pool of 7 is 11. Each track earns at most one Mark per meaningful encounter/challenge. The GM must approve qualifying hardship, not simply damage or healing.
- Health progress and GM award controls appear on the actor sheet. Check dialogs have a qualifying hardship choice; award Marks only after resolution. The next encounter/challenge renews eligibility. New versioned reference journals can be imported without overwriting prior journals.
- Sheet portrait editing uses the inherited DocumentSheetV2 editImage action. Character/item sheets and import menu use ApplicationV2/HandlebarsApplicationMixin. Item rows honor native item sort order.
- Both health pools are explicitly registered for token bars. Newly created character tokens link to their actor; creature tokens are unlinked by default. Existing explicit prototype settings are preserved.
- Added per-rank progress bars to the character sheet for attributes, skills, powers, weapon Harm and movement modes; cumulative Marks and upgrade controls remain intact.
- Catalog loading uses the V14 route utility, shares concurrent loading requests, and works for hosted servers with a URL prefix. New character seeding and learning wait for the catalog.
- Initiative and ordinary rolls use V14 ChatMessage.applyMode; exchange requests/outcomes are shared for GM resolution. GM-only condition/reset/Assist grants are guarded.
- GM resolution rebuilds the dice pool from canonical actor data, validates costs, stat, skill, assigned dice and current turn, rejects stale or malformed requests, and prevents simultaneous exchanges on the primary GM client. It remains a collaborative tabletop system, not a server-side anti-cheat mechanism.
- The 14.371 security release disallows duplicate keepId document creation and reassignment of Setting keys/scopes; Deedforged performs neither. Imports create fresh IDs and skip existing same-name documents in the target folder.

Reviewed official documentation: https://foundryvtt.com/releases/14.371 ; https://foundryvtt.com/api/v14/modules/foundry.applications.sheets.html ; https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html ; https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html ; https://foundryvtt.com/article/system-data-models/ .

On Windows, open the extracted archive, then copy ONLY the folder named `deedforged` to `Data/systems` under the User Data Path shown in Foundry Setup → Configuration. The ZIP itself and its ZIP-named extraction folder do not belong inside the systems directory. The expected path is `Data/systems/deedforged/system.json`. Fully quit and restart the Foundry server after copying. Check Setup → Game Systems first; then create a world.

If registration still fails, check the server startup log in the User Data directory's Logs folder for errors involving deedforged or system.json. Report the Foundry version and the exact error.
1. Close the Foundry server or return to Setup and stop the world.
2. Locate the Foundry **User Data** directory shown in the Setup configuration, not the Foundry program installation. Open its `Data/systems/` folder.
3. Extract the ZIP into that folder. The final structure must be exactly `Data/systems/deedforged/system.json` with `scripts/`, `data/`, `templates/`, and `styles/` beside it. Avoid an extra nested folder.
4. Restart Foundry. In Setup → Game Systems, verify **Deedforged** is listed. Create a new world and select Deedforged from the filterable system list on the right (Foundry V14). Never change your existing Trailfinder world to an unrelated system.
5. Launch the new world as GM. From Game Settings → Configure Settings → **Deedforged playtest content**, click Import content. Alternatively, create a character or creature actor, open its sheet and click **Import game content** near the bottom. Select the desired libraries and confirm the import.
6. The importer creates ordinary Foundry world Actor, Item and Journal folders. Repeat imports skip existing same-name documents in the relevant folders, and do not overwrite edited documents. The source catalog is always available through Learn / Equip.

This is a local ZIP distribution, not a package published in Foundry's directory. No public manifest URL is included.

## What is included
- Character and creature sheets with PH/MH, injuries, Guard, action/reaction pools, six dice attributes, MOV, modes, skill/specialization and ability entries, weapons, armor, conditions and editable notes.
- Central v0.8 rules engine: RP plus normal dice, separate success dice, minor successes, defender score + 1, injury dice removal, action-based experience, 1+H fixed packets, per-attacker/per-target/per-round bonus, shared area bonus, temporary property amplification, movement challenge limits, healing attempt limits.
- 28 broad skills, 96 specialization templates, 95 powers and techniques (including universal archetypes), 11 weapon types, 5 armor/shield options, 7 gear and 7 movement modes.
- All 48 bestiary creatures, plus the tutorial Guardian and six Siltmere characters. Creature stats, attacks and power builds are based on the revised books. Reference journals include core rules and GM walkthrough text. The original illustrated PDFs remain separate. The optional Free Starter Adventures compendium provides the illustrated Siltmere maps, journal links, scene walls and placed creatures.
- World items can also be dragged onto sheets using the native Foundry sheet workflow. Each new embedded ability has its own marks and properties.

## Your first character
1. In Actors, create a **Character**. Unarmed is automatically seeded at 0 Marks. Click **Choose starting skills & powers** to select five distinct broad skills and three eligible named powers, each at zero Marks and Raw Potential.
2. Fill the character's name, ancestry, background, and identity. PH/MH start at 7/7, Guard 0, one chosen attribute starts at d4 (25 Marks), others RP, MOV starts 10 ft.
3. Use each section’s Add or Browse library buttons to create gear or learn additional entries during play. Choose a movement mode only after GM approval. The catalog checks prerequisite ranks; check the GM-approved exception only with permission. The game has no character classes or overall character level.
4. Create a custom entry when an ability, skill, weapon or mode is not listed. Edit its data and fiction. For a second fire spell, use the Copy button on an existing power, provide a new name, and the new ability starts with 0 Marks / RP / P0 Q0 R0 A0 D0 H0 V0.
5. Click the dice button beside a skill or General check. Choose attribute, CR, actions and whether use is meaningful. If injured, select the exact dice to keep. Face results and outcomes appear in chat.
6. All advancement is cumulative. Stat 25/75/150/250/375/525/700/900; skills, powers and weapon specializations 10/30/60/100; MOV, modes, PH and MH 8/20/35/55. PH/MH require qualifying hardship, not action spending. Reaching a threshold posts a Breakthrough card. Skills and stats update immediately after the check. Ability ranks add reusable points that may be reallocated before each use; saved effect allocations are presets.
7. Basic weapon attacks roll broad Melee Combat or Ranged Combat plus the appropriate Attribute. A matching learned weapon specialization awards one reusable Weapon Point per rank. Allocate H/R/A/D where eligible before each attack; martial techniques share one budget rather than stacking full ability and weapon ranks. The weapon itself never gains Marks. See the local.5 handoff.

## Updating an existing world
Back up your world and current system folder. Stop Foundry, replace only the deedforged system folder, then restart. Old actor items, health values and existing Marks remain intact; new health advancement fields start at zero. The starter wizard is for new characters; do not remove existing skills to force it. Import the refreshed journals to access the new rules.

## Combat walkthrough
1. Create a scene with a 5-foot grid. Drag player characters (linked tokens) and creatures (unlinked tokens) to it. Add combatants via Foundry's normal combat tools, roll initiative, and start combat. Initiative sorts by AWA + Perception successes at CR 3, then highest individual face. Exact ties are GM adjudicated. The system resets round defenses and reactions and starts each turn with three actions (or the creature's printed allowance).
2. Target a token (Foundry's normal targeting tool). Click the dice button on a weapon or attacking power. Set base CR, attribute, skill, meaningful use, actions, and any temporary boosts, then click **Roll now**. Select retained dice when injured; for area attacks assign dice to the targets before rolling. The shared **Rolled** card shows the native attacker rolls immediately.
3. The selected online defender owner is prompted to roll an eligible defense or use no defense. The primary GM handles NPCs/offline characters; a defender with no available reaction uses no defense. After defenses, the GM automatically compares the stored attack faces against the final opposed CR. Use the GM resolution button if a prompt closes; the dice remain locked. GM confirms legality and chooses any purchased effects. No sockets or external services are needed.
4. Spend successes after seeing the results. One success buys at most one packet: 1 + allocated H. Further successes may buy a justified condition, movement or other effect, but never increase damage by another full packet. The once-per-attacker/target/round H cap and single H budget across the area are enforced. Choose no packet when purchasing only a control effect. Physical attacks apply flat armor reduction on each damaging packet (minimum 1 Harm). MH bypasses armor. Armor never depletes. Zero full successes with a near miss give one legal minor benefit per activation (e.g., a reposition or an Opening); never damage or healing.
5. New attack action/reaction costs are charged before the roll card; damage, flags and experience update after resolution. The GM may cancel an unresolved declaration; actions already spent on a revealed roll stay spent. Only the active primary GM may resolve shared exchanges. Resolve one exchange at a time and cancel stale declarations. If an exchange is interrupted after document writes begin, the card is marked error; reconcile it manually instead of rerolling.
6. Use Stride, Assist, Interact, Stand, Reload or Rest controls. Stride computes the distance and records one MOV / applicable mode Mark per encounter/challenge. Drag the token; the prepaid movement allowance prevents a second charge. Use the normal Foundry turn controls. Condition durations tick at the end of the affected actor's turn; stagger reduces next-turn actions. A short rest recovers one each once per challenge, a safe night restores three each, or a full safe day restores six instead. Healing powers record a recipient/track attempt even on failure; two attempts per track per encounter or real recovery scene, stopping on the first success.
7. Outside combat, GM uses New meaningful challenge on any sheet to pace MOV and healing attempt limits across distinct scenes. Do not use that control to farm Marks. Reset resources is a manual adjudication control, not a new advancement challenge.

## Core design boundaries (intended GM adjudication)
This is a playtest implementation, not a complete tactical simulator. The GM remains responsible for legality of distances, terrain, line of sight, reach, target immunity, equipment requirements, contingent effects, social stakes, counter-reaction triggers, ally-protection reactions, exact initiative ties, learning access, and when use is meaningful. Tokens are not automatically repositioned. 
- Common effects and condition costs are handled in the exchange dialog. Swordsmanship benefits are tracked where the sword attack is identified. Special effects such as Battle Cry, specific spell conditions, manipulating an object, environmental hazards, Feint, healing stabilization, signature techniques and story effects may require a manual condition/resource edit or a note on the chat card. No automatic damage-over-time is imposed.
- Guard bypass options must be legally applicable; the GM adjudicates special tags. Confirm equipment, physical/mental injury domain, and special reaction eligibility.
- Cross-actor attack and healing automation requires an available GM. Ordinary checks are resolved by owners. Assist sent to an unowned ally posts a GM grant button.
- Health fields store **remaining** health, not damage taken; subtracting from maximum health gives damage taken. Foundry token bars display remaining PH and MH.
- Catalog entries are templates. Five starting skills, three starting powers and narrative ancestry gifts are chosen with GM guidance rather than forced. Creature attack pools are independently reproduced from their stat blocks. Place independent copies with unlinked creature tokens.
- This implementation uses one condition of a given name per target; equivalent conditions are not stacked. Complex overlapping conditions remain a GM decision.
- Player ownership grants normal Foundry edit rights; this is a collaborative tabletop tool, not an anti-cheat system. The GM can correct Marks and resources. 
- No live licensed Foundry instance was available during packaging. The system is authored against Foundry v14 ApplicationV2, document types and data models, with no claim of an actual runtime compatibility test. Save a backup before upgrading and report errors with the Foundry version and browser console details.

## Live install smoke checklist
- [ ] Use Foundry 14.371 if possible; install system 0.1.15, restart the Foundry server, and confirm its version badge and presence in the right-hand Create World system list. Do not overwrite unrelated systems or worlds.
- [ ] System appears in Setup, new world launches without red errors.
- [ ] New Character/Creature sheet opens; click portrait and select an image; create and edit a stat/skill with RP. Verify visual rank progress and token PH/MH bars.
- [ ] Join with a non-GM player, test a normal check, private or blind roll, and the GM-only exchange resolution buttons.
- [ ] Import all content; confirm 48 bestiary creatures + Guardian + 6 heroes and two journals.
- [ ] Place Tamsin and Tutorial Guardian as tokens, add them to combat.
- [ ] Roll initiative and start combat; check 3 actions/1 reaction and Guard.
- [ ] Target Guardian as Tamsin, use Warhammer, resolve once with Dodge/Brace and once without defense. Check HP, Guard, Marks, and cards.
- [ ] Temporarily set Warhammer training to 100 Marks. Test two hits: first H4 packet max 5; subsequent same-target packet 1; new round renews H.
- [ ] Use Elin's Longreach Flame and Furnace Flame; verify different Mark tracks. Set one to 9 Marks, perform a meaningful action and verify a reusable Ability Point becomes available.
- [ ] Use Stride twice in the same combat; MOV gains only one Mark. Test a movement mode. Test a failed heal followed by a retry. After a successful heal, or two failures, a third attempt on that track is blocked.
- [ ] End round and confirm the stored defense clears, reactions refresh and next turn actions reset. Test stagger and condition expiry.

- [ ] Choose five starting skills and three powers; check independent Marks for two named variants of the same spell.
- [ ] Set PH Marks to 7 and award qualifying physical hardship. Verify rank 1, maximum and remaining health each rise by one if above zero, and a second award in the same challenge is blocked. Verify MH Marks are independent, and that an award at zero does not revive the character.

## Included automated tests
With Node.js installed, run from this system folder:
```
node tests/rules.test.mjs
node tests/engine.test.mjs
node tests/v14.test.mjs
node tests/reedwater.test.mjs
node tests/landing.test.mjs
```
The first suite exhaustively enumerates two-RP probabilities and validates dice thresholds, injury, advancement, ability budgets, mitigation, H allocations and creature builds. The second exercises the real document-update and attack-resolution code with mocked Foundry APIs: active defense, H cap, Guard, healing, invalid request rejection, breakthrough, ordinary rolls, movement pacing, condition expiry, independent health growth and challenge caps. The third exercises API-shaped registration, token defaults, sheet contexts, progress, chat visibility, prefix-aware loading and importing all 306 documents twice without duplicates, and starter selection including independent power variants. None executes a licensed Foundry client/server.

## Version 0.1.5 — Range and free starter adventure

- Open **Compendium Packs → Free Starter Adventures → The Beacon at Siltmere → Import All** as GM. This adds five scenes, six hero actors, the Forest Prowler and Tutorial Guardian, and a GM walkthrough and player guide. Open the first scene and assign actor ownership. Use the keyed GM journal maps to find S (start) squares; creatures are preplaced in their encounters. Tactical maps use 160-pixel squares (5 ft.); the travel map has no grid. The adventure is optional. You do not need to import the separate catalog to use it.
- Ranged attacks beyond normal range add +1 to base CR per 5 ft. or part thereof. Beyond 20 ft. costs at least two actions; only actions above the required minimum can boost a power. Bows and crossbows are Long Range and require no hostile creature within 5 ft. unless a technique allows it. Choose Point-Blank Shot to use an equipped bow at close quarters.
- Attack dialogs estimate distance when token positions are available. Confirm actual distances, adjacent hostiles and legal movement with the GM. Enter actual distances when the estimate is not right (especially multi-square tokens and orthogonal movement). The GM confirmation lists each declared distance and range CR.
- Foundry v14.371 remains the target. Native Adventure pack was compiled and extracted with the official Foundry CLI. Automated engine tests use mocks; a real Foundry import and live player session remain to be tested.


## Version 0.1.6 — Siltmere journal layout

The native starter adventure now includes 26 redesigned GM and player journal pages. Read-aloud narration, rules, GM coaching, hazards, worked examples and advancement/transition cues have distinct colors and labels. Tables are real HTML tables; map key pages embed the existing scene art. Foundry document links connect related lessons, map scenes and references. The five scenes open their matching lesson journals.

**New world:** Import the optional Adventure from Free Starter Adventures as before.

**Already imported Siltmere:** Game Settings → Configure Settings → Deedforged → Deedforged playtest content → Import content (open the menu) → Refresh Siltmere journals. Confirm the page count. Only unmodified stock page text and layout markers are updated, retaining existing journal/page IDs, permissions, folders and other world documents. Edited, renamed, or unmatched pages are left untouched; use the updated compendium as a reference or copy the redesigned text into those pages manually. The two journal layouts are available in the Adventure; the separate reference content importer also includes the redesigned GM reference without unresolved world-document links.

Color styling is scoped to Siltmere content. Core rules v0.7, actors, mechanics and progression were unchanged in 0.1.6. Foundry v14.371 remains the target; no live licensed Foundry installation was used during testing.


## Version 0.1.7 — Illustrated Siltmere maps (Adventure v0.6)

- Replaces all five stock scene backgrounds with original realistic top-down art. Scene IDs, dimensions, 160 px / 5 ft grid, token placements, journal/page IDs, existing blocked tree and bench squares, and actor data stay the same.
- Four encounter backgrounds are gridless. The separate GM journal keys have the coordinates, starting squares, objective marks and rules; the travel map includes the six destination labels. The PDF uses the same artwork and visible keys, including the worked examples.
- New perimeter walls on the two interior scenes leave the gatehouse D1/D6 thresholds and lantern chamber D5 threshold open. Existing difficult terrain remains a GM-guided rule. Ambient lighting is part of the art; no new dynamic lighting configuration is required.
- New world: import **The Beacon at Siltmere** from **Free Starter Adventures**. Use the GM keys for token placement.
- Existing world: back up your world, close Foundry, extract the update over the deedforged system folder (not your world folder), and restart. The five stock background paths are unchanged, so existing scenes use the new art. Reload the browser or clear its asset cache if it still shows the old graphics.
- Go to Game Settings → Configure Settings → Deedforged → Deedforged playtest content → Import content (open menu) → **Refresh Siltmere journals**. This handles original flat pages and unmodified 0.1.6 color pages. Customized or renamed pages are not overwritten.
- Optional: choose **Refresh Siltmere interior walls** in the same menu to add new perimeter walls to unchanged gatehouse and chamber scenes. It never deletes existing walls, changes tokens, or replaces scenes; scenes with changed geometry, backdrop settings, or walls are skipped. If customized, add walls manually if desired.
- Foundry v14.371 remains the compatibility target. Automated tests and native Adventure pack compilation/extraction were performed; a live licensed Foundry server was not available.

## Version 0.1.8 — Campaign home and Siltmere map corrections (Adventure v0.7)
- Optional new **Deedforged • Landing Page** scene: a grid-free illustrated table, campaign board and shortcuts to player-owned character sheets, quick rules, shared campaign notes, and the Siltmere player guide if imported. No adventure scene is replaced. A native map note also opens the campaign journal.
- To install the home scene, launch the Deedforged world as GM. Open Game Settings → Configure Settings → Deedforged → Deedforged playtest content → Import content. In the menu, click **Create / open landing scene**. It opens for the GM without moving players. Click **Edit campaign board** to set the campaign name, goal, next session and notice. Click **Set as active scene** to show it to the table; confirm when prompted. The Home scene remains in the scene navigation bar. Use the panel's return button or standard scene navigation during play.
- The campaign board and campaign journal are public to the table; do not put secret GM notes there. The journal is accessible to players but editable by the GM. Character and journal shortcuts check actual ownership.
- The Washed road map now has two surviving bridge ends with the center missing. C2 is still difficult plank terrain, D2 open shallow water and E2 dry; the 5-foot grid and worked three-action route are unchanged. The overview shows a near ferry landing next to Lantern Square, the far landing opposite, and the gatehouse and signal tower just uphill of the far dock.
- Existing imported scenes using the bundled background paths receive new art on restart/reload. In the content menu, run **Refresh Siltmere journals** to update stock text and preserve edited pages. No scene geometry, actors, tokens, grid dimensions, or playtest mechanics change. New imports contain the revised maps and text. If a browser caches an older image, reload it after the server restarts.
- Optional landing scene tests verify duplicate prevention, activation safeguards, escaped board text and owner-only character access. Live Foundry testing remains a recommended install check; no licensed server was available.

## New in 0.1.11 — Seven expansion books, one rules engine
Core rules remain v0.8. Use the same three actions, one shared reaction, Raw Potential,
rank thresholds, opposed defense, fixed Harm, range taxes, PH/MH, Guard, and recovery limits
in fantasy, science fiction and horror. Expansion mechanics and genre content are optional playtest rules.

- **Compendium Packs → Deedforged Expansion Library:** open one of seven independently
  importable Adventure documents. Import its journal, catalog items and creatures (where
  relevant). Each journal has clear headings, tables, highlighted examples and a link to the
  complete illustrated PDF. The two genre journals include GM-only starter scenarios.
  Import this way **or** use Settings → Deedforged playtest content → Import content,
  not both for the same entries. Bulk import skips existing same-name entries in its own folders.
- **Seven books:** Companions and Familiars; The Artisan's Handbook; Beyond the Ordinary;
  Ancestries & Origins; Game Master's Guide; Beyond the Last Starway; Threshold of Dread.
  The original Lantern at Siltmere pack, maps, home scene, heroes, and bestiary remain included.
- **Catalog:** 526 total entries (277 additional), 69 craft project recipes, 12 companion
  profiles, 12 illustrated genre creatures. Use Learn / Equip on a hero sheet, regardless
  of whether you imported world items. Item source and optional listed coin price are shown.
- **Companion:** Before choosing starting skills & powers, add a companion with GM approval.
  The wizard exchanges one starting power for the bond and requires the command skill among
  the five starting broad skills. After creation, bonds require GM story permission.
  Activate one companion in a safe scene and keep it active throughout the challenge.
  The Companion group has Command, active profile, Marks/rank, permitted modes, and Vit.
  Commands deduct the owner's combat actions or reactions; rolled commands use the command
  die plus the companion die, with larger of owner MH or companion Vit injury penalties.
  The GM controls Tricks and Vit / care. GM selects a single target token to resolve
  Strike/Fang Strike/Pounce/Spark and opposed tricks from the hero sheet. The standard
  defender reaction, CR and fixed damage math are used; Fang shares the owner's H-use record.
  Special positioning, condition effects, the familiar's Spell Relay Touch, companion-to-hero
  defenses, temporary Guard, targeting the companion's Vit and recovery are manually adjudicated.
  When rolling a defense against an incoming strike, use the companion's posted highest eligible
  face; GM applies incoming damage via Vit / care. No second actor or initiative is needed.
  Record the learned Spark damage type when training, and choose that same type at use.
  Signature tricks and body-dependent actions require GM approval; no free amplification.
- **Artisan:** Use Browse library in Artisan projects to add a Make: recipe, then confirm price, material source,
  proper tools, appropriate skill and stat, and available work period. Set optional coins on
  hero sheet (0 by default; a campaign using the 30c starter budget sets 30 instead of a free kit).
  Work deducts materials only once, rolls stat + skill at printed CR, tracks full-success
  project points, awards 1/2 direct marks by period and one actual stat Mark. The two work
  periods are shared across projects for that hero, and an 8-hour construction period takes
  the whole day. GM uses Next downtime day only when a real new day begins. Claim awards
  one catalog item; for a custom recipe, batch, repair, masterwork, enchantment base, rentals,
  trade, and optional upkeep, GM handles final costs and adjustments and confirms completion.
  Armor produced is unequipped until equipped; weapon Harm stays with the character's training.
- **Narrative setting rules:** origin gifts and powers use normal independent power trackers.
  Crew positions, vehicle-scale distances, travel, mystery clocks, ritual conditions, gear fiction
  and contracts are adjudicated by the GM. No new ability engine, class, extra action economy,
  or separate sanity score. Read the included journal before using an unusual power.
- System v14-compatible manifest and automated checks use the existing v14 API conventions.
  Tests exercise rules, source-data agreement, item models, sheet contexts, mock imports,
  and regression compatibility; this release has not been launched in a licensed Foundry instance.

Installation: close the current Foundry world, back up both the world and Deedforged system,
replace **only** the existing Data/systems/deedforged folder with the new ZIP's deedforged folder,
then restart. Do not remove the Data/worlds folder. This is a local system update, not an online
manifest installation. There is no required change to preexisting character records or Marks.

## 0.3.5 starter adventures

See [RELEASE_0.3.5.md](RELEASE_0.3.5.md) for the two expanded adventures and install instructions.

## 0.3.6 starter adventure storytelling

See [RELEASE_0.3.6.md](RELEASE_0.3.6.md) for the revised GM backstories, player introductions, clue guides and room details.

### Multi-round Effort (local.3)
On an eligible non-reaction combat ability select **Charge instead of rolling now**. Pay its base cost and optional first-round Effort. Click the same ability on your next turn to spend 2 actions for one more eligible Effort; on the third turn spend 3 actions for one more. Click again to release by the end of your third turn; release is prepaid. Current targets/range are checked; the Attribute, Skill, required weapon and Effort are locked. Normal dice Effort limits and individual effect caps apply. Actual PH or MH Harm triggers a free CR 3 Endurance + Stamina or Presence + Resolve concentration check, respectively; failure/Minor Success, incapacitation or loss of access cancels without refund. No Marks until one meaningful release, capped at three Skill/Ability Marks. GM can cancel narrative interruptions through the ability menu.
