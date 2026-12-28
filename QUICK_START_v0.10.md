> **v0.3.0 playtest update:** Read [PLAYTEST_v0.3.0.md](PLAYTEST_v0.3.0.md) first. It supersedes older starter, initiative, skill and defense instructions.

## Current system 0.2.8 — Companion Bond

Choose **Companion Bond** in a starting ability slot (or learn it later with GM approval). Open **Companions → Create companion sheet**, choose two skills and one ability, and begin each track at Raw Potential, PH/MH 10, speed 10 ft. One active companion shares the owner’s actions and reaction. Command its own checks and powers; its Marks grow with use, along with its owner’s Bond and command skill. Legacy profiles require conversion. Use **Adjust trackers** to correct actions, PH, MH and reaction for controlled actors; on the companion use Open companion sheet. The GM adjudicates incoming companion effects and marker positioning. This update supersedes old Vitality, trick and free-companion instructions.

# Deedforged v0.2.7 — Rules v0.10

**New in 0.2.7:** Home displays artwork using a separate HTML image layer, with an embedded backup if the local file fails. The GM may switch to the scene canvas to edit it. Open **ORC license** on Home for game rules licensing and attribution; see [ORC-NOTICE.md](ORC-NOTICE.md). The PDF books and supplied compendium journals carry the notice.

Back up the current Foundry Data/systems/deedforged folder and your world. Shut Foundry down. Extract this ZIP into Data/systems so the single deedforged folder contains system.json. Restart Foundry. Do not make a new world unless desired. On the GM's first load, character weapon Marks are copied into matching specialties (the higher old total is kept; Marks are not added together), martial H allocations are returned to the Growth budget, and stock monster defenses are populated when absent. Review custom abilities and equipment on existing actors after migration.
**Info:** Use the Info button next to any learned entry. Read its action cost, dice, range, Harm, description, traits and defense matchup without entering edit mode. Defender advantage and disadvantage are calculated on the actual attack. Armor and matching resistance or weakness are calculated on damaging hits.

**Blank Home background?** As GM, open Home and click **Restore landing artwork**. Or reopen Home from Deedforged playtest content → Import content → Create / open landing scene. Your board and journals stay in place.


## Quick play
- Target a token and roll from the sheet. The attacker pays actions immediately. On the first attack each round, choose Dodge, Parry, Brace, Counter, Read Intent, or Defy. The stored base score stays for the round. The actual attack automatically receives +1 advantage or −2 disadvantage. Any of the six can oppose any attack. One reaction may reinforce for this attack or switch for the rest of the round. The token shows the base CR.
- Weapons show damage type, derived mastery Harm and trait badges. Hover a badge for the rule. Edit the weapon or power to set the damage type, matching mastery and traits. Gear does not earn Marks.
- Notes / GM → Edit resistances / weaknesses (GM). Damage automation uses armor, matching resistance and weakness, minimum 1.
- Quick range is 20 ft. plus 5 ft. per relevant skill or power die rank. Shots farther than that require at least 2 actions. The printed normal range and its +1 CR per extra 5 ft. still apply.
- Gear: equip an appropriate tool to gain its automatic matching die step. Select one exceptional item; use its action/charge controls where applicable. Permissions such as gliding, moving on walls and memories still need GM adjudication.
- Notes / GM: Save form to set a named form and token image; edit a power's Form only value to match the name. Change form or select Normal. Named utility powers may transform on full success when Transform into saved form is set. The token appearance changes for linked actor tokens in the viewed scene and prototype; use the GM if token permissions prevent updates. Health/action/Marks remain shared.
- Notes / GM → Add note; name the section. Open any note to read or edit in a larger window. Existing biography is retained. GM creature details, forms and conditions also open in larger windows.
- Compendium Packs → Deedforged Starter Rules → Equipment, Traits & Mastery v0.10. The player journal has weapon and other trait tables, type references, crafting, forms, named notes and defense matchups. The separate starter journal remains available. Expansion Library → Artisan's Handbook includes stock gear and crafting projects. For previously imported copies, import the updated journals and stock items only when desired; existing user-edited content is not overwritten.
- 3 actions and 1 reaction; no action-economy level-ups. Extra actions would create a training and damage imbalance. This release does not add them.
- Reviewed via Node automated rules, Foundry API mocks and static package verification; real Foundry v14 world testing is still required. Creature Werewolf uses Dire Wolf stats/art as temporary art.
