# Deedforged 0.4.6 — private playtest build
- Ordinary skill checks announce qualifying natural trained-die matches with an orange result card and informational toast. Existing critical math is unchanged. Raw Potential and Equipment d4 do not trigger criticals. Defense and initiative remain ineligible.
- Owners and GMs can directly adjust actions and reaction within their usual bounds. Reaction is a violet pip. Gold actions, blue ground movement, red PH healing and teal MH healing appear together.
- Separate healing eligibility pips and attempt counts use the existing encounter log. One successful heal per track; normally two attempts. A failed roll does not spend the successful-heal slot; exhausted attempts still block healing. Situational reset requires a reason and affirmation of GM agreement and posts a chat record. It does not restore health. GM retains full correction dialog.
- Shared semantic palette in data/rule-colors.json. Existing native compendiums, compendium browser, detached dice tray, chat portrait and private messenger preserved.
- Combat simulator: `node tools/combat-simulator.mjs 6000 20261228 > simulation.json`. Research only; never uses Foundry's live dice or changes actors. See separate simulation results.
- Automated tests are not an interactive Foundry validation. Back up your world and test in a new/test world before replacing the live system.
