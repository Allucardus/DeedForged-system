# Local.2 quality assurance — 30 December 2026
190/190 regression tests passed. The tested engine uses the current local rules. The full log and actual numerical results are included, as are the reproducible simulation scripts under tools/. Run them from the system directory with Node; generated JSON goes in its parent directory. These are deterministic rule enumeration and seeded combat models, not live Foundry.

## Main finding
At rank-1 Attribute d4 and rank-4 4d4 Skill, five trained d4s guarantee a match, and therefore at least one full Success even at CR 11. At rank-4 Attribute d10, CR 7 success for d10, 2d8, 3d6, 4d4 is 70%, 81.25%, 83.33%, 98.13% respectively. In hypothetical tests requiring at least one normal success before awarding Critical Boosts, these become 64%, 66.25%, 40%, 40%. Recommend review, NOT a balance change made here.

55 permanent dice configurations; 20 Effort configurations; 12 opposed cases; 36 injury/alternative configurations; 40 Harm packet cases; 5,400 boss trials (18 tests × 300, seed 71247). The boss simulation excludes actual map geometry, special phases, lair and narrative tactics. Results condition on modeled action policy. In a four-hero party, baseline boss fights averaged 2.5, 3.3, 3.9 rounds at Novice, Seasoned, Veteran; all sampled four-/five-hero parties won, but reserving actions increased hero-down risk. No global balance values changed.

## Verified Google Drive review documents
- Ability prerequisites & governing skills: https://docs.google.com/document/d/1RwGivKgiJXJqYnCY80XM_p8s-V0OG44Sl5xxomeGQoA/edit
- Themed equipment & SEP: https://docs.google.com/document/d/1ewZLMEEozrdF6dh-l6W_XVLlTrEbsxKWSSS9psrJRzk/edit
- Authoritative local playtest rules: https://docs.google.com/document/d/1p_RFE7Slv4VUI8LVmiUIgziSr-43Tyn_E5eh2PTlWa0/edit
- Critical mechanics simulation and QA: https://docs.google.com/document/d/1Z11vD60F1l371SZNtdUNsiwy7nDIba7vPjHyvOi4emg/edit

## Runtime changes
- Growth status derived from earned ranks, eligible upgrades and Attribute talent slots; no separate persisted entitlement.
- Legacy lock checks parent/prerequisite/governing Skill; only legal choices shown.
- Talent requests reuse existing GM acquisition approval; revalidate Trait, rank, and slot before embedded item creation.
- Corrected two mismatched governing skills in native Museum adventure; synced record with JSON source.
- Default boss secondary named Dreadful challenge to avoid conflict with a special named Dread command.
- Sheet Attribute marks max corrected to 900.
- Origin confirmation catches missing goal or four traits before any write.
- Local-only interim presentation changes; Jack owns his final sheet/wizard code. No GitHub push.

## Live test
Use a new/copied world. Test a complete wizard build and hybrid SEP, meaningful awards at thresholds 9→10 and 29→30, legal allocation and Trait gating, first-attack defense, MH/PH armor and heal slots, four Attribute talent thresholds and GM approval, and actual party sizes in Boss Builder. Test live before merger. Exact high-rank Attribute thresholds and resource-level budgets remain playtest defaults.
