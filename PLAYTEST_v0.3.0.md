# Deedforged v0.3.1 — post-playtest rules and contributor integration

This release starts from the merged GitHub contribution c5ff2bdeecf86825523970a4e428ea548ce307a5 (merge 19046b4a2aa6418111263fa8d8ade7b3b0438daf). Its compact expandable rows, A–Z display sorting, always-visible owner edit/delete controls and description correction are retained exactly. No contributor-edited source files were changed.

- Optional Novice one-shot: GM approves 40 bonus Marks at character creation, capped at 20 per chosen skill/power and 25 per attribute. Spend no more than 40 total; no gear, movement, PH/MH or specialty Marks. Unspent points vanish. Existing pregens use the Marks editor and select pending power upgrades.
- **Standard critical success:** a trained die shows its natural maximum and passes the adjusted CR. RP, initiative and defense do not trigger criticals. Use final dice after any reroll. One activation can earn one extra H or V within H4/V2 and the existing shared budget/recipient limits, or a small story benefit or task progress. No exploding dice, extra success, extra packet, extra action, extra Mark. The engine increases the available shared H/V budget by one when eligible; if the extra budget is not used, choose a narrative benefit with the GM. Ordinary skill checks show the critical reminder in chat. Existing armor, resistance and weakness still apply.
- Full updated PDF rulebooks are distributed separately in the Library; the bundled book PDFs are also refreshed. Already imported journals may need re-importing from Compendiums. Back up worlds first. Automated tests are not a substitute for testing on a live Foundry server.

# Deedforged v0.3.0 — Foundry playtest rules

These rules replace older instructions about starter ranks, initiative and round defense in the bundled books. The full historical PDFs remain unchanged. The starter journals include this update.

## Create a hero
Choose five different broad skills from the 25 base skills and three distinct powers. No specialties are offered here. Every other base skill can be used at Raw Potential; meaningful checks add Marks. Once a base skill reaches rank 2, learn approved specializations at Raw Potential. A specialization uses at least its parent's die size and advances through meaningful use. Powers are distinct from skills, including mundane defenses. Name each independent version of a power differently.

| Tier | Chosen skill and power rank | Marks each | Starting attribute rank |
|---|---:|---:|---:|
| Novice | 1 (d4) | 10 | 0 (RP) |
| Beginner | 2 (d6) | 30 | 1 (d4) |
| Seasoned | 3 (d8) | 60 | 2 (d6) |
| Veteran | 4 (d10) | 100 | 3 (d8) |

Spend one property point per starting power rank. Default is Power (die size); other legal properties are available. A Companion Bond gains rank but has no power properties. Health starts at 10 PH and 10 MH, speed at 10 feet, three actions and one reaction at every tier. The GM should pick a shared tier for the party.

## Combat
Initiative: highest actual face first, then second-highest face, then a random tie draw stored for that initiative roll. No extra 100 points for a natural four.

On your first incoming attack of a round, choose a defense. Its highest actual die is the defense score, even if it is Raw Potential 1–3. Attacks must beat it and meet the task CR. The badge shows the score. Matchups add -1 or +1 to each attack die for that attack only; they never change the defender's round score. Raw Potential still needs a natural four for full success. One reaction can reinforce a single attack or switch the round defense. 

| Defense | Attribute | Base skill |
|---|---|---|
| Dodge | Agility | Acrobatics |
| Parry | Might | Melee Combat |
| Brace | Endurance | Stamina |
| Counter | Reason | Investigation |
| Read Intent | Awareness | Insight |
| Defy | Presence | Resolve |
| Shield Block (equipped shield) | Might | Melee Combat |

Shield Block adds an equipment d4. Against a single physical weapon attack, attacker dice get -1. Against area or mental attacks, attacker dice get +2. Learn each named defense as a specialization later. Use the roll window's Remove additional dice choice for manual penalties. Keep at least one die.

## Conditions
Right-click a token and use its status icons. Deedforged condition icons update the actor condition tracker, and vice versa. Default new icon duration is one turn; the GM can change duration or track on the sheet.
- Prone: crawling costs double movement; spend an action to stand.
- Restrained: no voluntary movement; spend an action and succeed at CR 3 to escape.
- Disarmed: held weapon attacks unavailable; Interact to retrieve an accessible weapon.
- Impaired: remove one die on the affected track.
- Staggered: lose one action next turn.
- Frightened: remove one mental die, not stacked with mental Impaired.
- Obscured / blinded: +1 CR for visually aimed checks; some tasks are not possible without sight.
- Distracted: narrative unless a specific effect defines a penalty.
- Poisoned and Burning: the GM sets hazard checks, duration, any fixed Harm and cure. No automatic repeated attacks.

## Companions and sheets
Choose two rank-1 skills and one rank-1 power for a new companion. All other base skills are available at RP and can gain Marks. Specializations unlock from rank 2 in the parent. Companions share their owner's actions and reaction. 
Use the trash icon to remove an entry after confirmation. The skill, power and item libraries are separately available in Compendiums. Long lists and dialogs scroll. 

## Existing worlds
Back up the world and finish pending attacks before replacing the package. Retired broad skills and old basic-defense powers on PCs convert to related specializations; old entries are backed up in actor flags before replacement. General Check is removed. Existing builds are not reset or granted free ranks. Existing imported starter heroes are not automatically rebuilt; freshly imported pregens start at Novice. Review old custom entries and re-import new reference journals if necessary.
