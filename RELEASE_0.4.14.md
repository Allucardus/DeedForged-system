# Deedforged v0.4.14 — Character Creation & Campaign Calendar

## Programmer integration
- Preserves all seven commits from gryvon's feature/character-creation-wizard branch (b498766), the previous compendium browser, 577 canonical catalog records, and 44 native origin reference Items.
- Nine-step starter wizard: identity, ancestry, portrait, background, origin traits, skills, powers, gear wishlist, review. The GM sets starting tier and optional one-shot Marks. Local draft remains on that device; previous partially saved builds still resume.
- Native origin Items support linked sources by UUID. World Items and visible custom Item compendiums are now discovered without importing the unrelated catalog. Same-name copies remain distinct browser entries; the wizard uses matching names, so give genuinely different origins different names.
- Origin approval is still GM adjudication, and the equipment wishlist is not an automatic inventory purchase. No new character creation economics or trait bonuses have been imposed.

## Campaign calendar
- Shared world setting, native Foundry application; open through the token tools, Settings or GM desk.
- GM controls calendar/era names, 1–14 weekdays, 1–24 months, 1–120 days per month, date, epoch weekday, and optional simple leap year interval. Default 12 months and seven days; no leap rule until configured.
- All users can browse months and see public events. Only GMs can set or change dates, structure and public events. Events have no private mode; use a GM journal for secrets.
- Advance/reverse days or weeks; month arrows and Today only change the view. The calendar does not automatically advance crafting downtime, rest, health, combat, or shared points.
- Editing calendar structure keeps numbered dates in place; invalidated dates block the change rather than silently moving events.

## Verification
The original programmer branch passed 137 automated tests. The combined release passed 143, including native LevelDB origin pack data, four starting tiers, character build validation, custom origins, calendar rollovers, public event validation, GM-only writes and stale-form rejection. Foundry v14.371 is the manifest target; these are automated contract tests and not a live Foundry multiplayer test. The calendar Handlebars template was also rendered and checked for GM-only controls and escaped public event names. A full browser/Foundry GUI test remains outstanding.

## Installation and migration
Back up Foundry Data first. Extract the system folder to Data/systems/deedforged, replacing the old system directory (not world data). Existing characters and Marks are not reset. New campaign calendar data is stored in a world setting. No additional module or dependency is required at runtime. The separate PDF and system-agnostic libraries retain v0.4.13 content; no tabletop rules changed in this release.
