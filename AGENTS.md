# Deedforged development guide

These instructions apply throughout the Deedforged Foundry VTT system. gryvon and Allucardus work in parallel, often with separate coding assistants. Use the responsibilities below to decide who should lead a change and what the other developer needs to know.

## Who owns what

**gryvon leads presentation and player workflows.** He owns the character sheet, character creation wizard, starting equipment shop, Compendium Browser, themes, and module-facing theme support.

**Allucardus leads game rules, data, and content.** He owns roll resolution, advancement, validation, permissions, data models, migrations, balance, stock compendiums, pregenerated characters, and rules text.

Ownership follows the behavior being changed. Both developers work in JavaScript, and some files serve both parts of the system.

| Area | gryvon | Allucardus |
| --- | --- | --- |
| Character sheet | Layout, navigation, trackers, controls, and display of calculated values | Resource limits, costs, recovery, defense, and legal actions |
| Character creation | Wizard steps, selections, draft and resume experience, and confirmation | Starting tier rules, legal choices, prerequisites, and character initialization |
| Starting equipment | Catalog browsing, cart, buy and sell controls, checkout, delivery, and remaining balance | Starting wealth policy, prices, equipment definitions, and any grants or kits |
| Skills and powers | Dice pool choices, linked Skill display, upgrade controls, and roll dialog layout | Dice pools, governing Skills, Effort, Marks, effect upgrades, and legacy conversions |
| Attribute specializations and mastery | Selection and activation controls, eligibility feedback, and sheet display | Definitions, storage, unlocks, stacking, approval, and application to rolls |
| Active and Legacy Traits | Display, selection, and transition controls | Storage, eligibility, transition validation, and separate rules for use, learning, and advancement |
| Compendiums and rules | Search, filters, previews, links, and reference windows | Authoritative entries, rules wording, content corrections, and balance |
| Genres and themes | Theme registration, artwork placement, colors, typography, and responsive layout | Setting content, terminology, and any mechanical differences between genres |

## Before changing a shared feature

1. Check the current branch, working changes, relevant open pull requests, and existing tests. Compare intended behavior as well as filenames. Two branches can change different files and still disagree about the same rule.
2. Trace the feature from the control through its handler to the stored data. Look for existing helpers before adding new calculations or fields.
3. For changes crossing responsibilities, agree on the field or function name, inputs, outputs, default values, permission checks, and how old characters or unfinished builds will behave. Record the agreement in the issue or pull request.
4. If a decision is unresolved, identify the question and who owns it. Continue independent work and avoid silently settling the question in code.

For example, when a power needs a governing Skill, Allucardus defines how the link is stored, validated, and migrated. gryvon uses that same link in the wizard, browser, and sheet. Agree on what a missing link means before displaying a roll preview or awarding Marks.

## Working agreements

- Treat draft rules and experimental branches as proposals until their integration is agreed. Check what the running system actually imports and calls. A passing test for an isolated helper does not establish that Foundry uses it.
- Keep rule calculations and authoritative validation in shared system code. The UI can explain why an action is unavailable. The underlying action must also enforce the restriction.
- Preserve existing actions, owner and GM controls, accessibility labels, and saved data during visual refactors. Keep changes to mechanics separate and explicit.
- In the modular sheet, keep `templates/actor.hbs` as the entry point. Edit the relevant partial under `templates/actor/`. When adding or renaming a partial, update the sheet's template list in `scripts/sheets.mjs` and include the file in the commit.
- Use `styles/character-sheet.css` for sheet layout and scope selectors to the sheet. Reuse theme variables, support module themes and built-in fallbacks, and preserve recognizable resource colors. Keep Foundry's sidebar and other applications outside sheet styling.
- Use the existing compendium and catalog APIs for stock entries. Preserve custom content. Keep the shop's budget tied to the GM setting and prices tied to catalog data. Test interrupted checkout so retries cannot duplicate purchases.
- Distinguish new characters from legacy characters when applying defaults. A migration that preserves an older character's dice must not silently spend a new character's choices. Make migrations safe to rerun and report ambiguous cases for review.
- Write short, plain-language comments explaining why a rule, workaround, or compatibility check exists. Follow nearby code conventions and avoid unrelated formatting changes.

## Testing and handoff

Run relevant tests while working and `npm test` for the full suite when available. The suite uses Node's test runner and the repository's development dependencies. Check `system.json` for the supported Foundry version.

Choose live checks that fit the change.

- **Sheet and themes** — Open a character and a creature. Check owner, observer, and GM views, narrow windows, tab changes, rerenders, and theme fallback with a module disabled.
- **Wizard and shop** — Create and resume a build. Check affected tiers, custom entries, exact and insufficient funds, inventory delivery, and remaining coins.
- **Rules and migration** — Use a backed-up test world. Compare previews with real rolls, action costs, and Marks. Check both new and existing actors, then repeat the migration to verify stability.

Review the final diff for unrelated files, especially Foundry-generated pack database changes. Include intentional content changes separately where practical. Respect the developer's requested delivery method and leave commits, pushes, merges, and releases to them unless explicitly requested.

In the handoff, list what changed, what was tested, what still needs live verification, and any decisions or follow-up work for gryvon or Allucardus. Flag changes to saved data, public module APIs, or shared behavior prominently.
