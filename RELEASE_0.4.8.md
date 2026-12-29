# Deedforged 0.4.8 — Encounter builder
Private playtest package for Foundry VTT v14.371, based on the 0.4.7 package. No mandatory modules, no sidebar modification, no compendium rebuild, no character migration required.

## Open it
GM → Token controls → balance-scale icon; or Settings → Deedforged Encounter builder; or GM Desk → Encounter builder.
1. Choose actual characters (including current-scene unlinked character tokens) or a sample starting tier. Use current PH/MH or assume full tracks.
2. Add stock bestiary or existing world creature profiles; choose quantities. All actor/profile data are read-only while planning.
3. Set action reservations for each side, optional action boosts and direct healing, base attack CR (3 by default), number of trials (100–3,000) and seed.
4. Simulate. Check defeat, any hero down, average down, average rounds, unresolved results, and the difficulty rating. Export a JSON estimate if desired. Adjust the plan and rerun.
5. Optional: create one **new**, unlinked actor profile per selected enemy type, after explicit GM confirmation. Drag the listed quantity of tokens into the scene. The calculator never places tokens, changes a live combat, awards Marks, or updates actor sheets.

## Risk ratings (highest qualifying category)
* Unresolved: 10% or more still fighting at round 20.
* Extreme: party defeat at least 30%, or an average of at least 50% of heroes down.
* Dangerous: defeat at least 10%, or any hero down at least 70%.
* Challenging: defeat at least 3%, or any hero down at least 35%.
* Moderate: defeat at least 1%, or any hero down at least 10%.
* Low risk: below all of those thresholds.

These are proposed playtest labels, not a new encounter-budget rule. Displayed intervals are Wilson 95% intervals for sampling uncertainty only. The simulator's tactical assumptions also introduce uncertainty. A party is defeated if everyone has zero PH or MH; "any hero down" means at least one hero became incapacitated, not death. A 100% observed win rate never guarantees a win.

## Model and boundaries
Uses the actual rules.mjs, engine.mjs, defense-rules.mjs, and equipment helpers: RP d4−1 (including defense); trained matching dice, excluding equipment d4, add critical boosts and force a hit; highest defense face +1, ties favor defender; per-attack +1/−1 matchups; reaction reinforces only the first incoming attack; injury dice loss at 30%/70%, no actions when either track falls to zero; once per target per attacker per round H bonus, minimum 1 after armor/resistance and weakness; legal action boosts; reload action; common heavy/precise/bypass traits; current-health or full-health snapshots. Direct healing at CR 3 uses the shared recipient slot and at most two attempts per track, only actual restoration closes the slot.

Policy: initiative once using AWA + Perception, ties by secondary face then random lot. Select legal attacks and target based on estimated damage per action and target's remaining health, focus injured targets, prioritize direct healing at or below half health (when enabled), choose basic or learned defense maximizing expected score and matchup. Boost candidates are legal steps for die rank, quantity, harm, healing. Long-range and melee attacks are assumed to have legal reach. No geometry, actual movement, cover, area splitting, range penalties, conditions, points, narrative openings, progression, transformation changes during combat, regeneration, summons, pet command automation, boss phases/lair mechanics, or player tactical judgment. Area attacks are reduced to one target; special trait effects other than listed armor bypass and reload are not fully simulated. Explicitly reserve actions to represent objectives; do not treat a solo boss estimate as a guarantee.
Existing actual actors imported from native adventures are available via the world creature list. Native item/adventure compendiums remain untouched. The planner uses the existing stock actor catalog for bestiary templates; it does not reintroduce item catalog.json.

## Mathematical study
Run node tools/encounter-study.mjs 2000 from this folder. The supplied data/encounter-study.json and data/encounter-study.csv contain 43 scenarios × 2,000 trials = 86,000 simulated encounters, plus six 50,000-roll checks against exact enumerations. The study uses illustrative mixed builds matching the actual four starting tiers and actual Reedwater pregens and stock bestiary. Baseline study healing off; specified healing case enabled. Seeds are recorded. Every fight ends at 20 rounds. The private PDF report contains the analysis and recommendations.

## Other correction
Corrected a stale +2 disadvantage display string in the defense selection UI to +1; the actual defense computation was already +1/−1.

## Testing
Automated Node regression and mock Foundry API checks are included. This package has not been run in a licensed, live Foundry world. First test opening the window, selecting actual characters, creating copies, and running a simulation in a disposable world before replacing a campaign install.
