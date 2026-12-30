# Deedforged changelog

**Kurt Palmer · Through 0.4.17 · December 29, 2026**

This history covers the tabletop rules, Foundry VTT system, books and adventures. Private builds and draft decisions are labeled where documented. Later entries supersede earlier rules. The latest Foundry compatibility target is **14.371**.

[0.4 series](#04-series) · [0.3 series](#03-series) · [Early development](#early-development) · [Verification](#verification)

## 0.4 series

### 0.4.17 — Character sheet and GM tools

*December 29, 2026 · Foundry only*

**Improvements**

- Color-coded physical armor reduction red and mental armor reduction teal. Simplified action, reaction and healing counters while keeping manual corrections and accessible counts.
- The point picker shows costs and affordability, then asks only for details the selected effect needs.
- The boss creator fills in tier and mechanic presets. The encounter builder starts with the current party and defaults to 500 simulation trials.
- GMs can resize map counters and choose who sees each one. Players can scale their own view independently.

**Data Updates**

- Added 12 optional boss powers and eight GM-run mechanics with warnings, costs and counterplay.

**Changes**

- New counters start at about one grid square. Opening the GM manager updates older counters while preserving their centers, values and audiences. Visibility settings do not protect confidential data.

### 0.4.16 — Personal goals and traits

*December 29, 2026*

**Changes**

- New heroes choose one personal goal and four distinct traits from ancestry, background, personal goal or Universal options. There are no quotas by source.
- A goal makes two traits available to choose. Players still select five skills and three powers and use the equipment shop integrated before this update.
- Existing heroes can fill new slots voluntarily. Losing a prerequisite preserves earned Marks.

**Improvements**

- Players can record milestones before an adventure starts. The GM still approves the shared point award once per hero per adventure.

**Data Updates**

- Added 16 goals, 32 goal-linked traits and 12 Universal traits, bringing the trait pack to 55. Added trait requirements to 62 powers and specialties.

**Bug Fixes**

- Corrected obsolete two-trait instructions and adventure reward wording in 34 PDFs.

### 0.4.15 — Calendar themes

**Improvements**

- Added a dedicated calendar toolbar button, six presets, automatic genre matching and a GM appearance editor with live preview.
- Added seasonal and monthly artwork, optional lunar phases and event categories.
- GMs can share calendar structure and appearance separately without copying dates or events.

### 0.4.14 — Character creation and campaign calendar

**Improvements**

- Integrated gryvon’s nine-step character creation wizard. Existing heroes retain their items and Marks.
- Added a shared calendar with custom months, weekdays, eras and leap years. Everyone can browse. Only GMs can change dates and public events.
- The wizard recognizes eligible world items and custom compendium origins, including same-name copies linked by UUID.

**Data Updates**

- Added native packs for 17 ancestries, 16 backgrounds and 11 origin traits.

### 0.4.13 — Conditions and renamed content

*December 29, 2026 · Published across all three repositories*

**Improvements**

- Added system conditions to the token HUD and a panel showing definitions and remaining turns. Visual effects are optional.

**Data Updates**

- Added an alphabetical condition and trait reference. Revised book, setting, power and creature names, replaced selected portraits and updated ORC notices.
- Published 13 system-neutral adventures separately.

**Changes**

- Stock renames preserve identifiers and advancement. Back up existing worlds and review the GM migration preview before confirming. Imported scenes and journals stay unchanged.

### 0.4.12 — Defense, movement and recovery

*December 29, 2026 · Private playtest candidate*

**Changes**

- Measure movement cumulatively, including diagonals, then round to the nearest 5 feet. Round ties up.
- Shield Block adds a base Melee Combat die. Perfect Defense can negate one hit’s Harm per round while leaving other effects intact.
- Area attacks use one roll against each target’s defenses. Each area upgrade adds 5 feet of radius.
- Capped Recovery at 2 for base training, 3 for a relevant specialization and 4 for mastery. Removed the separate Stabilize action.
- Adopted Fortune and Threat as the generic player and GM pool names. Genre-specific labels remain available.

**Improvements**

- Encounter estimates now account for clustered targets and shared area attack rolls.

### 0.4.11 — Criticals, armor and healing

*Private rules review*

**Changes**

- Each extra matching trained die grants one bonus success, even below the challenge rating. Raw Potential and equipment dice do not qualify.
- Initiative defaults to Awareness + Perception. GMs can approve a relevant opening check instead.
- Damaging hits deal at least 1 Harm. Armor ratings range from 0 to 3. Mental armor uses the highest applicable rating.
- Failed healing checks can be retried. Each target can receive one successful physical heal and one successful mental heal per encounter. Potions restore 1 plus successes, capped by dose.
- Added language training at 10 Marks and clarified companion commands and vehicle checks.

**Data Updates**

- Updated stock descriptions, rule journals and reference tables while retaining compendium IDs.

### 0.4.10 — Rulebook consolidation

**Data Updates**

- Merged defeat and recovery into the core and themed rulebooks. Removed duplicate PDF editions and updated starter journals and GM Desk links.

**Improvements**

- Added a GM tool to refresh old PDF links.

### 0.4.9 — Boss creator and defeat

**Improvements**

- Added editable Solo boss presets and guidance for warning players and countering boss abilities.

**Changes**

- Zero physical health causes Downed. Zero mental health causes Overwhelmed. Heroes need both tracks above zero to act again. Permanent character death requires GM and player agreement.

**Data Updates**

- Expanded the reference books, settings and travel material.

### 0.4.8 — Encounter builder

*Private playtest*

**Improvements**

- GMs can simulate encounters, compare difficulty and defeat risk, adjust the party and export estimates.

**Bug Fixes**

- Corrected the defense disadvantage display from +2 to +1. Rolls already used +1.

### 0.4.7 — Starting characters and balance

*Private balance playtest*

**Changes**

- Raw Potential became d4−1 on all rolls, including initiative and defense.
- Novices start with 7 physical and mental health, one trained attribute, five trained skills and three trained powers. Higher starting tiers receive 8, 9 or 10 health on each track.
- Companions start with 7 health per track, two trained skills and one trained power. Mobs have no reaction.

**Data Updates**

- Reviewed 139 stock profiles and revised maximum health on 128.

### 0.4.6 — Combat feedback

*Private playtest*

**Improvements**

- Added critical feedback to ordinary skill checks and color-coded actions, reactions, movement and healing.
- Owners and GMs can correct action and reaction counters. Healing displays show attempts and remaining eligibility separately.
- Added a reproducible combat simulator for balance testing.

### 0.4.5 — Chat portraits and messaging

*Test build*

**Improvements**

- Added a GM-only recipient shortcut and configurable chat portraits. Plain chat uses the controlled, owned token while preserving explicit chat commands.

### 0.4.4 — Sidebar diagnostics

*Diagnostic build*

**Changes**

- Moved the free dice tray into a separate window to isolate the sidebar issue. A fresh test world worked, but the original world remained affected.

### 0.4.3 — Foundry 14 chat

**Bug Fixes**

- Fixed dice tray detection for Foundry 14’s rich-text chat editor, including popouts and editors that load late.

### 0.4.2 — Free dice controls

**Improvements**

- Added a compact dice tray with editable formulas, a calculator, modifiers and Foundry roll visibility controls.

### 0.4.1 — Shared points and approvals

**Changes**

- Both pools start at one point per player and cap at twice the party size. Points carry across sessions and reset at adventure boundaries or distinct downtime. Removed Helping Hand and clarified spending and reward limits.

**Improvements**

- Added GM approval requests, spending history and safeguards against overlapping acquisitions for the same actor.

**Data Updates**

- Added steampunk and cyberpunk point labels.

### 0.4.0 — Criticals, shared points and enemy roles

**Changes**

- Matching trained dice initially boosted rolls. Version 0.4.11 later replaced the boost with bonus successes.
- Introduced shared player and GM point pools, Mob, Encounter and Solo enemy roles, and advance warnings for boss effects.
- This build required Sequencer and JB2A for visual effects.

**Data Updates**

- Expanded boss and campaign material across genres.

## 0.3 series

### 0.3.9 — Crafting and combat effects

*Private playtest*

**Changes**

- Defense advantage applies −1 to the attacker and disadvantage applies +1. Stored defense stays unchanged.
- Advanced projects require appropriate Crafting, specialization and knowledge ranks.

**Improvements**

- Added optional attack effects, a campaign memory preview and GM access to defense and healing status.

### 0.3.8 — Compendium browser and scaling adventures

**Improvements**

- Integrated gryvon’s searchable native compendium browser. Added draggable map counters and fallback mouse-wheel zoom for players.

**Data Updates**

- Added 100 tokens for a total of 160, plus five scaling adventures with 55 actors, 20 scenes and 10 journals.

### 0.3.7 — Character identity and map tools

**Improvements**

- Added ancestry, background, two origin traits and starting languages to character creation. Added token-based chat portraits and labeled map countdowns.

**Changes**

- Set the defense die minimum to d4 for this build. Version 0.4.7 later revised Raw Potential.
- Moved standalone books to the separate PDF library.

**Data Updates**

- Expanded the transparent token library to 60.

### 0.3.6 — Adventure storytelling

**Data Updates**

- Expanded both new starter adventures with GM backstories, secrets, clues, read-aloud scenes and keyed rooms. Updated Foundry journals while preserving existing IDs.

### 0.3.5 — Starter adventures

**Data Updates**

- Expanded *The Silent Signal* and *The Museum After Midnight* with tactical maps, pregenerated heroes, creatures and separate GM and player journals.

### 0.3.4 — Native item catalog

*Private playtest*

**Changes**

- Removed the runtime `catalog.json` fallback. Character creation, learning, crafting and stock imports now read the native item compendiums.

### 0.3.3 — Compendiums and communication

*Private playtest*

**Data Updates**

- Added 577 stock entries across three item packs and 24 transparent tokens.

**Improvements**

- Added a GM migration preview, image sharing, private messaging, language support and a dice tray.

**Changes**

- Tracked physical and mental healing separately with a two-attempt limit per track. Version 0.4.11 removed the failed-attempt limit.

### 0.3.2 — Resumable character creation

**Improvements**

- Starter builds save skills and completed powers separately so players can resume an interrupted build.
- The power builder shows a live summary and missing fields. Sheets remember the active tab, expanded entries and scroll position.

**Bug Fixes**

- Resuming a starter build no longer grants the optional one-shot Marks twice.

### 0.3.1 — Character sheet and one-shot play

**Improvements**

- Integrated gryvon’s compact, expandable skill and power rows, alphabetical lists and visible edit and delete controls for owners.

**Changes**

- GMs could grant Novice heroes up to 40 bonus Marks for one-shot games.
- A trained die rolling its natural maximum and passing the check could trigger a critical. Version 0.4.0 later introduced matching dice.

### 0.3.0 — Playtest baseline

**Data Updates**

- Documented starting tiers, five base skills, three powers and the rules for initiative and round defense.

## Early development

- Established classless advancement through use, three actions per turn, separate physical and mental health, and independent power progression.
- Introduced opposed checks, round defense, reactions, armor, movement progression, specializations, mastery, crafting and companions.
- Revised starting training and optional one-shot Marks after early playtests. Added Foundry sheets, automated combat, maps and compendiums.
- Adopted the ORC notice for open rules and reserved the Deedforged name, artwork and original stories.

## Verification

These figures come from the original build reports. Automated checks do not establish live multiplayer compatibility.

| Version | Reported automated tests passed | Additional checks |
| --- | ---: | --- |
| 0.4.17 | 154 | Sheet and builder templates compiled |
| 0.4.16 | 150 | Edited PDF pages inspected |
| 0.4.15 | 147 | Six calendar views rendered |
| 0.4.14 | 143 | Combined wizard and calendar build |
| 0.4.13 | 136 | 49 PDFs opened |
| 0.4.12 | 132 | Document and native pack fixtures |

## Maintaining this changelog

- Add the newest version first. Include the date when known, affected content, migration steps and verification status. Label drafts and private tests.
- Use **Bug Fixes**, **Improvements**, **Data Updates** and **Changes** only where relevant. Preserve earlier decisions when later rules replace them.
- Record corrections here and keep matching copies in the Foundry system, PDF library and system-agnostic adventure repositories.
