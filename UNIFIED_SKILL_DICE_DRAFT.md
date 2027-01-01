# Draft: Unified Attribute + Skill checks and independent ability effects

**Status:** Programmer review; do not merge or release yet. Design approved December 30, 2026. The branch adds a pure rules implementation and regression tests, not a switch of the live Foundry roll engine. No character, saved item, compendium or release version is changed by this foundation. The current main branch is v0.4.17; coordinate with the existing character-sheet and creation-wizard branches before wiring the UI.

## Approved rules contract

- Every ordinary check, weapon attack, healing check, defense or ability check uses the applicable **Attribute dice + relevant Skill dice**. Never add a separate ability die. For example, Fire Bolt uses REA (Reason) + Arcana, and a sword uses MIG (Might) + Melee Combat or a relevant specialization. Preserve the existing action, target, defense, trait, injury, Harm and Recovery rules.
- The player chooses the entire applicable specialization pool or entire parent Skill pool before Effort. They do not stack the two Skill pools. When a specialization is used, its parent still earns its normal Mark.
- Rank 0 is one RP die (d4−1, no critical matching). Rank 1 establishes a trained d4 automatically; the five Novice starting Skills remain d4. Each earned rank after that provides exactly one choice: increase the size of **all** dice in the Skill pool one step (maximum d10), or add one die of the current size. Skill and specialization Marks and rank caps do not change.
- Each ability retains its independent ranks and one permanent **effect** upgrade point per rank. Remove ability Power (P) and dice Quantity (Q) from new rolls and ability investment menus. Legal abilities may invest in Range (R), Area (A), Duration (D), Harm (H) or Recovery (V), subject to the existing effect and action rules. Ability ranks do not determine their accuracy or dice count. Companion Bond retains its separate relationship/companion rules.
- Effort is temporary (one extra action per legal step): raise the applicable Attribute die, raise the entire Skill pool's die size, add one Skill die at the current size, or directly improve an eligible effect property. No extra ability dice, no reaction Effort, no Effort from mandatory range cost, and never more than three actions. An untrained Skill must be trained to obtain extra dice (a temporary size step can train it for that check).
- Compare every retained die separately with the CR. Matching trained natural faces grant the existing n−1 additional successful results; RP and equipment dice remain ineligible. The first successful result is a Success, each additional result a Boost. Do not change the damage or recovery formula with this revision.
- Meaningful ability use earns separate Attribute (one Mark per check), Skill (one per paid action), and ability Marks (one per paid action); when a specialization supplies the skill pool, its parent earns its normal one Mark. Do not multiply this by the number of dice, successes, affected targets, or matches. No advancement from practice-only rolls, and preserve active trait restrictions.
- The book's Attribute progression remains Rank 0–8 (fixed second die from Rank 5; spec choices at 2/4/6, mastery at 8). Do not apply free-form Skill quantity choices to Attributes. Main's current Rank-4 Attribute schema is a separate migration prerequisite; the isolated helper handles the approved Rank-8 die pool without overwriting main's Attribute code.

| Skill rank | Cumulative Marks | Legal fully invested pools |
|---:|---:|---|
| 0 | 0 | 1d4−1 (RP) |
| 1 | 10 | 1d4 |
| 2 | 30 | 1d6 or 2d4 |
| 3 | 60 | 1d8, 2d6 or 3d4 |
| 4 | 100 | 1d10, 2d8, 3d6 or 4d4 |

Example: Reason d6, Arcana Rank 3 (2d6), and Fire Bolt Rank 2 with R1/H1. The check is 3d6, not 3d6 plus a Fire Bolt die. With natural results 4, 6, 6 vs CR 3, the roll earns three ordinary successful results plus one Critical Success result: one Success and three Boosts. Fire Bolt's effect upgrades apply only when permitted; they do not add dice.

## Compatibility and migration sequence

1. Back up a test world. Add a versioned Skill allocation object to the existing item schema (proposed `system.training: {version: 1, size, quantity}`), without deleting old fields. Skills/specializations with missing allocations keep their old automatically trained die size (`size = legacy rank`, `quantity = 0`); new characters start Rank 1 as d4. For higher starting tiers, grant pending choices. Snapshot allocations **before** Marks cross a rank threshold, so legacy fallback does not silently spend a new choice. Rank 0→1 is automatic; ranks 2–4 leave pending choices. When manual Marks are lowered, explicitly reassign any now-invalid training instead of silently deleting choices. Add a GM-confirmed retraining route if desirable; do not grant free automatic respecs.
2. Add an explicit ability `rollSkill` field (avoid relying on its default weapon-oriented `system.skill`). Use existing parent/specialization and prerequisite metadata to suggest a linked Skill; confirm ambiguous or missing links with the GM. A linked but untrained basic Skill rolls RP and can earn Marks. For weapon-bound abilities, use the matching approved weapon Skill family. A parent/specialization choice must be validated on the GM side, not only in the dialog. Do not automatically add a prerequisite Skill's dice if it differs from the configured roll Skill. No silent blanket default to Melee Combat.
3. For each legacy ability, preserve all legal R/A/D/H/V allocations, clear P/Q in an idempotent migration after confirmation, and leave the retired investment as unspent effect choices. Example: Rank 4 P2/Q1/H1 becomes H1 + three pending upgrades, without changing Marks. For abilities with only P/Q allowed or an illegal effect allocation, flag the entry for GM/designer review and keep the old data until a legal plan exists. Do not grant arbitrary Harm, Recovery, or free rank points. Retain a backup of the old build. Update stock content, templates, pregens, companion profiles, and migration version; do not delete old user abilities or reset their ranks. Do not repurpose the existing gear inventory `quantity` field.
4. Integrate the new helper across all relevant mechanisms before enabling the change. On a test world, finish pending old exchanges or invalidate them safely before migration; stored old dice must not be resolved using new rules. Preserve undo/GM ownership/action payment, defensive score timing and anti-duplication protections. Only then remove legacy P/Q controls from active ability UI and roll contracts. Keep legacy P/Q fields during transition for safe reads.

## Integration map (existing system, intentionally left unchanged by this foundation)

- `scripts/models.mjs`, `scripts/main.mjs`, `scripts/skill-migration.mjs`, `scripts/catalog-migration.mjs`: versioned training allocation, Roll Skill link, idempotent world and imported-content migration, safe Marks edits; support rank-8 Attribute migration separately.
- `scripts/engine.mjs`: `poolFor`, `checkSkillRank`, `configureCheck`, `buildCheckIntent`, `rollBoostPlan`, `quickRangeFor`, `ordinary`, `declareAttack`, GM declaration validation, attack/support resolution, `award`, `defenseChoices`, `defenseDicePool`, `upgrade`, starter upgrades. Replace all uses of ability P/Q in check construction; use the selected Skill size for the roll and relevant Skill rank for range tax. Include dice-quantity Effort in all eligible checks; preserve existing shield bonus (one existing base Melee Combat die), not a duplicate full pool. Record Skill and ability advancement separately after resolution.
- `scripts/abilities.mjs`, `scripts/power-builder.mjs`, `scripts/starter-builder.mjs`, `scripts/starter-plan.mjs`, `scripts/starter-wizard.mjs`, `scripts/ux-policy.mjs`, `scripts/sheets.mjs`, `scripts/entry-details.mjs`, `templates/actor.hbs`, `templates/item.hbs`: replace ability die labels with Roll Skill, require a legal linked Skill in ability creation, preserve current wizard/sheet layout, show size/quantity training choices in Growth, effect upgrade selection for abilities, and keep trait-gating and prerequisites. Do not let an ability with no legal effects allocate to deleted P/Q. Preserve saved choices when changing wizard steps.
- `scripts/companion-profile.mjs`, `scripts/expansions.mjs`, `scripts/gear-actions.mjs`, `scripts/boss-design.mjs`, `scripts/encounter-math.mjs`, gear/skill/weapon and healing check callers: ensure companion abilities, defense reactions, support/healing, consumable care, NPC and boss powers use the same rule. Creature/non-advancing statblocks must receive explicit relevant Skill dice pools, not default to RP when migration removes power dice. Preserve their challenge through review rather than blindly removing training.
- Content: compendium sources and compiled packs, imported custom items, pregenerated actors, starter journal, quick-start and README; check old references to P/Q and Power dice and recompile via the existing pack build process. Update the PDF library and system-agnostic adventures after runtime and rules are reviewed. Do not claim v0.4.18+ Foundry release based only on book changes.

## Merge gate / test plan

- [x] Pure, versioned Skill allocation logic and Mark threshold tests; Rank 1 training, every fully invested legal pool, rank advancement snapshots, invalid budget rejection, temporary Skill Effort and fixed Attribute Rank-8 pool.
- [x] Pure unified Attribute + Skill pool, critical matching regression, action-budget tests, independent Mark award and effect migration tests.
- [ ] No live engine integration yet: wire all paths above, include GM-side validation and legacy attack request handling.
- [ ] Add integration tests and update previous P/Q behavior tests to the approved design; run full repository test suite, preserving unrelated test coverage.
- [ ] Test real Foundry v14 world with a new Novice, advanced Skill/Attribute, existing trained character, migrated old P/Q ability, custom ability, companion, NPC/boss, healing, defense, and an ordinary weapon attack. Verify every client sees consistent dice, CR, action cost, Marks and upgrades.
- [ ] Playtest quantity/Effort and matching-dice interaction, especially 4d4 (more chances of matching criticals) versus d10 against high CRs. Do not introduce balancing restrictions without a design decision.
- [ ] Review alongside the programmer's ongoing branch; synchronize changelogs and PDF companion documents, then bump version and publish only after approval.

Run the isolated regression tests with `node --test tests/unified-skill-rules.test.mjs`. This does not demonstrate Foundry runtime integration or live-world compatibility.

## Phase 2 — rules consistency audit (December 30)
Reviewed main `72e9150f1f3d3142fe51026d606bc6324491b99a` and the original draft `047ef00d1d45c08513374bdb04e73ed379720c18`. Both are v0.4.17; the new tabletop rules are not the released system.

Added read-only `scripts/unified-consistency.mjs` with actual Attribute threshold/mark calculations, linked-Skill check preview (including selection of the entire specialization pool), consistent Success/Boost outcome, legacy allocation and NPC preset preview, context-limited Attribute talent CR, Active/Legacy Trait access and once-per-hero/adventure goal reward checks. `tools/review-unified-actors.mjs` reads JSON exports and writes a review plan to stdout only. It cannot change a world. Sample stock run:

```sh
node tools/review-unified-actors.mjs data/actors.json data/reedwater-heroes.json > migration-review.json
node --test tests/unified-skill-rules.test.mjs tests/unified-consistency.test.mjs
```

74 actors, 192 skill/specialization entries, 96 non-Bond ability entries; 96 need explicit roll Skill assignment; 130 old P/Q points would return to unspent choices. One hundred percent of previewed ability entries require designer/GM review. This is **not** a count of all native packs or user-world actors. No stock data was changed. All 24 focused tests pass. The package baseline ran 127 tests successfully; 14 test files cannot load because `classic-level` is not installed in this environment. Repeat full native pack tests in the programmer's dev environment.

### Integration blockers by subsystem
| Area | Current main behavior | Required review / coordinated integration |
|---|---|---|
| Data/schema | `models.mjs` stat tally max 250; ability props contain P/Q; default `skill` is weapon-oriented | Add Attribute max 900 and separate talent selections; add optional Skill allocation + explicit ability rollSkill; preserve legacy fields until migrated. |
| Checks/attack/defense | `engine.mjs` poolFor uses P/Q; checkSkillRank chooses max single rank; quickRangeFor uses P; rollBoostPlan exposes P/Q | Consolidate calls through unified pool helper and validate entire Skill pool choice, marks, Effort, range and retention. Include ordinary/attack/defense/reaction/healing/GM/socket validation. |
| Advancement | `award` caps stats and advances old automatic Skill dice; `upgrade` uses old property list | Snapshot training before new Mark; grant pending choices; effect-only upgrades; reject Legacy-gated advancement while allowing learned use. |
| Creation and sheets | `starter-wizard.mjs`, `starter-builder.mjs`, `sheets.mjs`, templates reflect legacy P/Q | Keep programmer's existing 9-step wizard and checkout; add size/quantity options, linked Skill, Attribute rank 8 choices and Active/Legacy controls in current UI after programmer review. |
| Companion, boss and encounter | `companion-profile.mjs`, `boss-builder.mjs`, `encounter-builder.mjs`, encounter math, stock compendia use old pools | Preserve preset encounter accuracy, convert all stock profiles with GM/designer review, extend companion pools and testers together. |
| Text | `rules.mjs` outcomes Standard/Enhanced/etc; builder and chat use pre-roll boost/P/Q | Adopt Success + Boost and pre-roll Effort, keep mechanical result counts stable and update locale strings, tooltips and tutorials. |
| Traits/goal | Existing origin/goal wizard and shared pool ledger; only four starting slots in actor schema | Keep four freely assigned starting traits and one long goal; support eight Active and unlimited Legacy, learned use versus advancement, once-per-hero/adventure milestone ledger. |
| Existing correct rules | Physical/Mental Health, reduction, range cost, per-round defense, critical trained matches, minimum Harm, healing slots | Keep regression coverage; inspect first-incoming-attack defense timing, area H and equipment interaction in a world. Equipment design change deferred. |

**Release gate:** programmer signs off on schema and UI ownership; back up a disposable test world; assign roll Skills to stock abilities; run native compendium and all regression tests; test multiplayer player/GM exchange, reaction, defense and injury retention, companion, boss, encounters, rank-up/trait migration, and existing checkout. Only then coordinate a release, synchronize PDFs and changelogs, and bump manifest. Main, other developer branches, live settings and world documents are unchanged by this phase.
