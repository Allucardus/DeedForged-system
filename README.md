# Deedforged for Foundry VTT

Deedforged is a classless tabletop RPG by Kurt Palmer. Characters grow through what they do. A scout who sneaks past a sentry earns Marks toward better Stealth. A swordsman who talks his way out of a duel can improve his Persuasion.

**Playtest · Foundry VTT 14** · [System version and compatibility](system.json) · [Rulebooks and adventures](https://github.com/Allucardus/Deedforge-PDF-s) · [Changelog](CHANGELOG.md)

## What's included

### Character Creation and Advancement

- Guided Character Creation Wizard with GM-configurable starting tiers and resources.
- Ancestries, Backgrounds and Traits.
- Flexible Skill advancement through die size and quantity.
- Attribute Specializations and Masteries.
- Starting equipment purchases and party resource allocation.

### Character Sheets

- Modular character sheets with campaign-specific themes.
- Integrated health, armor, movement and action tracking.
- Searchable Skills, Powers and equipment.
- Interactive advancement and Trait management.

### Gameplay

- Unified Attribute and Skill checks.
- Reusable Ability Points and Weapon Points.
- Integrated, detachable dice tray with Challenge Rating resolution and Critical Boosts.
- Support for Accumulating Effort across rounds, concentration and customizable effects.

### Compendiums and Content

- Searchable Compendium Browser with contextual filters and bookmarks.
- Genre-specific equipment catalogs.
- Native Foundry VTT compendiums.
- Starter adventures, pregenerated heroes and rules references.

### Game Master Tools

- Encounter and boss creation tools.
- Campaign calendars and map countdowns.
- Configurable starting resources and equipment allocations.
- Character migration and advancement management.

### Themes and Customization

Deedforged supports multiple genres through customizable visual themes.
Campaign themes can change banners, color palettes and interface styling
across supported applications.

Third-party Foundry modules can register additional themes without
modifying the underlying system.

## Install from GitHub

If you're joining someone else's game, the host handles installation.

1. On the [repository’s main branch](https://github.com/Allucardus/DeedForged-system/tree/main), select **Code → Download ZIP**.
2. Close Foundry and extract the ZIP. Find the folder containing `system.json`, `scripts` and `packs`.
3. Rename that folder `deedforged` and move it into `Data/systems/` inside your Foundry User Data folder.
4. Restart Foundry. Confirm **Deedforged** appears under **Game Systems**, then create a world using it.

If the system doesn’t appear, check that the manifest is at `Data/systems/deedforged/system.json`. An extra folder level can prevent Foundry from finding it.

**Updating an existing installation?** Back up your worlds and any custom system files first. With Foundry closed, replace the previous system folder. Test the update on a copy of your world before resuming play.

**Optional visual effects** use Sequencer and the free JB2A module. You can play without either.

## Report a problem

[Open a GitHub issue](https://github.com/Allucardus/DeedForged-system/issues) with your Foundry and Deedforged versions, active modules and whether you were playing as a GM or player. Include the steps to reproduce the problem, what you expected and what happened. Mention whether the world was new or upgraded.

## Contribute

Read the [development guide](AGENTS.md) for project responsibilities and testing expectations. From the repository root, run `npm install` followed by `npm test` to run the automated checks.

## Licensing and attribution

See the [ORC notice](ORC-NOTICE.md) for game rules, attribution, reserved material and the scope of the license. The [full ORC license](ORC_LicenseFINAL.pdf) is included in this repository.
