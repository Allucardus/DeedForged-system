# Deedforged 0.4.7 — private balance playtest

**Rules**

- Raw Potential (RP) = natural d4 minus 1 on all rolls, including initiative and round defense. Adjusted 0 is valid. Keep natural roll faces for trained doubles; RP does not form a critical. Strict opposed CR and the +1/-1 attack-only matchups are unchanged.
- New Novice characters: 7 PH, 7 MH, one chosen d4 (25 Marks) attribute, five rank-1 base skills, three rank-1 powers. Remaining attributes stay RP. Movement, actions, reaction and optional one-shot Marks are unchanged.
- Health track Marks remain 0/8/20/35/55 with maxima 7/8/9/10/11. Higher-tier NEW starter packages give 8/9/10 PH and MH and matching health Marks. Earned Veteran stress-test pregens use 11 and 55 Marks. Advancing a character in a campaign never gives this package for free.
- Companion starting PH/MH are 7 each, with two trained skills, one trained power and all RP attributes; separate mount/vehicle profiles remain as printed.
- 139 stock profiles reviewed (38 pregens; 128 profiles have changed max health). The two Porcelain Watcher versions remain distinct. Bestiary, native starter/adventure/hero/expansion packs, and older import reference JSON were updated. Item compendiums, document IDs, artwork, maps, and owned item/Mark data are preserved.
- Mob profiles have no reaction. Encounters keep normal action budgets. Solo bosses retain their mechanics; ten printed bosses and sixteen printed path Encounter creatures received health updates. Scenario final guardians have updated pools and objective guidance. Boss arena planning scenes include revised health and phase notes; they are not full automated encounters.

**Installation / existing worlds**

Use a new world or back up an existing one. End combat before updating. Replace the deedforged system folder, restart Foundry, then verify 0.4.7. Use Settings → Deedforged playtest content → Preview actor balance conversion for selected old world actors. Review names and health, optionally select a missing Novice attribute, download backup, confirm. Changed/custom health and actors that would be knocked out are skipped. This does not auto-update unlinked token overrides or old companion sheets. Edit these individually or import fresh stock copies. Never delete an existing actor just to update its health.

**Combat lab — reproducible, not live Foundry**

Run node tools/balance-047-simulator.mjs 2500 4712026. Shipping pure rule functions; one simulated first-hit reinforcement per target per round. Approximate physical boss profiles, no tactical AI, range, healing, shared points, actual lair/goal success, or animation. The pressure model reserves two party actions per round, allows two boss attacks and a small hazard. Results are calibration, not encounter guarantees.

| Boss | Old PH | New PH | Old rounds | New rounds | Pressure rounds | Pressure downs |
|---|---:|---:|---:|---:|---:|---:|
| Gate Ram | 12 | 20 | 2.54 | 3.76 | 4.28 | 0.22 |
| Rail Horror | 14 | 20 | 3.18 | 4.25 | 4.85 | 0.29 |
| The Unwritten | 14 | 28 | 2.06 | 3.55 | 4.02 | 0.10 |
| Reactor Avatar | 16 | 32 | 2.07 | 3.41 | 3.78 | 0.04 |
| Observatory Sentinel | 18 | 34 | 2.50 | 4.09 | 4.52 | 0.07 |

| Tier | 2 foes: rounds | 3 foes: rounds / win | 4 foes: rounds / win | 4 foes: downs |
|---|---:|---:|---:|---:|
| Novice | 2.48 | 3.90 / 97.4% | 5.50 / 76.3% | 1.93 |
| Beginner | 1.83 | 2.39 / 100.0% | 3.39 / 99.8% | 0.54 |
| Seasoned | 2.23 | 3.24 / 100.0% | 4.59 / 99.3% | 0.76 |
| Veteran | 2.21 | 3.20 / 100.0% | 4.35 / 99.8% | 0.62 |
| Earned Veteran | 2.45 | 3.68 / 100.0% | 5.28 / 98.6% | 0.86 |

For four Novices, two standard foes: easier; three standard foes: substantial; four: dangerous. All high-tier examples are intended initial targets, not fixed estimates. Pressure fights almost always won in this simple model; actual boss hazards and objectives must create decisions rather than unlimited damage.

**QA**

- 110 automated tests passed in the Node mock/native pack test environment. No live Foundry client playtest claimed.
- Before and after: main 55e609b4df5684ab815462898d906e935f1b0203; programmer feature/compendium-browser 0 commits ahead, 5 behind; branch unchanged. No GitHub publication.
- 29 books reviewed; direct text edits and linked v0.4.7 update pages. Original examples that could not be safely edited are superseded by current page references. Original ORC license PDFs unchanged; images preserved. Spot-check layout and test actual sessions before commercial release.
