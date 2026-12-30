# Deedforged v0.4.17 — Play usability
December 29, 2026 · Foundry VTT 14.371 compatibility target

This Foundry-only update builds on v0.4.16. No tabletop rule changes or changes to the programmer's character creation, trait selection, equipment checkout or native content packs.

### Sheets and points
- Mental Armor Reduction; red PH armor reduction and teal MH reduction.
- Actions, reaction and healing slots keep circle markers and correction controls; redundant visible numbers are removed (accessible live counts remain).
- Point spending: compact selection cards with cost, disabled unaffordable effects, selected-effect explanation and contextual inputs. Context can use a named pending action or a table-check reference. Existing GM approval, consent, limits and ledger are unchanged.

### Builders
- Automatic boss tier and mechanic presets; optional advanced sections for stats, attacks, counterplay and simulation. Choose up to two distinct special powers, generated as ordinary ability items at the selected training rank: Shockwave, Firestorm, Glacial Lance, Chain Lightning, Terror Pulse, Sonic Rupture, Venom Spit, Mind Fracture, Radiant Beam, Emergency Restoration, Rallying Resolve, Gravity Crush.
- Eight new GM-run mechanics: Breakable Armor Plates, Gravity Well, Energy Tether, Regeneration Source, Mirror Decoys, Shifting Battlefield, Contested Ritual, Marked Prey. They include telegraphs, action costs, counterplay and alternate objectives.
- Encounter builder starts from current player-owned scene heroes or world heroes, falling back to a sample party. Custom party selection, advanced assumptions, reports and full detailed results remain available. Quick estimates use 500 trials by default. Creation is still non-destructive and does not place tokens.

### Map counters
- New counters default to one grid square rather than 1.75 grid squares (with a small minimum). Per-counter GM diameter: 60–200% of grid. Each client can independently choose a personal display scale.
- GMs choose everyone, GM only, or selected player accounts per counter. Counter updates, positions and audience persist in scene Drawing documents. Existing counters are normalized when the GM opens the manager, retaining labels, counts, center and visibility.
- Visibility is a presentation control, not a secure data-access boundary: native scene documents may be inspectable through developer tools. Keep confidential information outside counter labels.

### Verification
All 154 automated Node regression and contract tests passed; character, boss, and encounter templates compiled, and builder form controls checked for unique names. Live Foundry UI and multiplayer smoke testing still required. Back up your world before updating.
