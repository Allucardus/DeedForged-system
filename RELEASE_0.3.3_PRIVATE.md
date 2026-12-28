# Deedforged 0.3.3 — private playtest release and verification

**Owner:** Kurt Palmer. **Status:** candidate for a local Foundry v14 playtest, not a published release.

## Repository boundary
Main and programmer branch were reviewed read-only. Main at `fd5dda…`, programmer branch at `1e8031de…` (one commit ahead). The programmer's compendium-first loader, fallback behavior and tests were preserved; the 577 catalog keys and original stock pack IDs remain intact. No GitHub writes, commits, pushes, merges, uploads or branch changes were made. The release ZIP is a private working copy.

## Implemented
- Encounter healing: separate PH and MH counters; one actual recovery per track, no more than two attempts. Failed roll counts as an attempt, not a success. Full-health targets are not eligible. A potion that restores health uses the same slot. Revalidation at declaration and resolution; healing indicators on sheets/tokens; GM correction with reason. Regeneration installments are one original successful healing application.
- Native item library: 182 skill/specialization entries, 169 powers, 226 equipment/project/mode entries. All 577 unique canonical item keys match the compendium source. 112 extra named stock variants/creature actions have individual icons. No genuine canonical key duplicates were found. Mechanical variants remain; these are not interchangeable records.
- GM Settings → Deedforged content → Preview safe library migration. Preview exact same-world stock entries; download world actor/item/folder JSON and confirm. Archive exact world stock duplicates, retaining UUIDs; refresh unchanged stock artwork. Actor-owned items, variants, existing quantities, Marks and properties are not deduplicated or merged. Back up the full world separately before upgrade. This is conservative: copies in unrelated folders, modified descriptions/effects, or differing flags are skipped. Legacy auto-conversion on existing-world startup was disabled where it could rewrite or remove items without consent; older-than-0.3.0 worlds may require a separate reviewed migration, not covered by the duplicate preview. Native Foundry compendium imports performed manually multiple times by the GM are outside the bulk import idempotence guarantee.
- 24 individual transparent 256px WebP portraits from the existing atlases, grouped by genre and ancestry. Character sheet → Token art. May replace portrait, prototype token, or controlled token; does not silently replace unrelated placed tokens. 12 fantasy, 12 science fiction. No new horror atlas; the token picker currently has these two genres.
- Original native chat tools. Image hover: permitted actor portrait or public token image, no automatic external URL loads. Share image: public chat, local raster paths or HTTPS links; external image requests require a click; upload/paste/drop limited to allowed MIME and 5 MB, requires Foundry upload permission. Files in Foundry's public file area are not private ACL attachments. Private image links can be encrypted in messenger, but the file itself is not encrypted.
- Dice tray: d4/d6/d8/d10/d12/d20/d100, plus/minus count, modifier, public/GM/blind/self. Native Roll and message-mode handling. Generic rolls do not consume actions, award Marks or adjudicate combat; use sheet for Deedforged checks.
- Messenger: left token toolbar, multi-user selection, reply-all contact selection, last 50 messages, unread indicator/toast, IC/OOC, custom actor languages at Notes. Users need assigned characters. Recipient language knowledge comes from assigned character or their published language list. All GMs receive a readable copy. Each authorized recipient receives a separately wrapped AES-GCM key via RSA-OAEP, and the chat document does not include the original text or image path. Unknowing recipients receive a random mask, while nonrecipients are excluded via Foundry whispers and membership checks. The sender must have a key for each clear recipient; no insecure fallback. Key registration requires HTTPS/localhost, Web Crypto and browser IndexedDB. A new browser or cleared storage can lose access to history; registering a new browser replaces the public key for future messages. Identity relies on trusted Foundry user records; language lists, senders, recipient IDs, language labels and other metadata are not secret. No claim of protection against a malicious GM/server, compromised browser, active key substitution, or another authorized reader copying plaintext. This is not an independent security audit. History updates when reopened or after sending.
- New Universal Core, Mounts and Vehicles, Silent Signal (sci-fi), Museum After Midnight (horror). The new adventures are journal walkthroughs with routes, stat blocks, and PDF links; not ready-made tactical maps or actor packs. Mounts/vehicles use a manual optional creature/companion-sheet implementation, not an automated vehicle document or a new action economy.

## Rules and PDF review
All 13 previous PDF titles were scanned, checked for healing wording, current mechanics and ORC notices; clarification and Section III notice pages added, original pages and links preserved. Used the uploaded Starter Rules as source. A stale quick-range line on Starbound page 11 and Pulse Pistol description were corrected. New books use a setting-neutral core and existing dice, progression, damage, health, defense, starter, critical and range rules. Optional one-shot bonus Marks stay optional. A new rank can occur during a fight after its exchange. The unchanged official ORC_LicenseFINAL.pdf is bundled separately, not reconstructed or modified. Brand, original artwork, setting, characters and story material remain reserved. This is not a legal opinion.

| Title | Pages | PDF bookmarks |
|---|---:|---:|
| Deedforged_Ancestries_and_Origins.pdf | 29 | 25 |
| Deedforged_Bestiary_and_Creature_Creation.pdf | 59 | 53 |
| Deedforged_Beyond_the_Ordinary.pdf | 31 | 27 |
| Deedforged_Combat_Update_v0.9.pdf | 13 | 9 |
| Deedforged_Companions_and_Familiars.pdf | 32 | 25 |
| Deedforged_Equipment_Traits_and_Mastery_v0.10.pdf | 14 | 5 |
| Deedforged_Fantasy_Playtest_Rulebook.pdf | 64 | 59 |
| Deedforged_Game_Masters_Guide.pdf | 30 | 26 |
| Deedforged_Mounts_and_Vehicles.pdf | 5 | 5 |
| Deedforged_Shadows_in_the_Dark_Horror.pdf | 31 | 27 |
| Deedforged_Starbound_Horizons_Science_Fiction.pdf | 32 | 28 |
| Deedforged_Starter_Rules.pdf | 9 | 5 |
| Deedforged_The_Artisans_Handbook.pdf | 48 | 43 |
| Deedforged_The_Lantern_at_Reedwater.pdf | 49 | 45 |
| Deedforged_The_Museum_After_Midnight.pdf | 6 | 6 |
| Deedforged_The_Silent_Signal.pdf | 6 | 6 |
| Deedforged_Universal_Core_Rules.pdf | 11 | 11 |

17 books; 469 pages total (exclusive of official license). Existing historical version labels and examples remain in the original books; the new authoritative sections govern. Fifth-grade wording was the aim for the new sections, but a full independent sentence-level readability assessment of all 469 pages was not done.

## Verification actually performed
- Node test suite: 56 passed, 0 failed, including 8 new focused tests: healing boundaries, failed retry, independent tracks, language recipient policy, crypto decrypt and rejection, URL sanitization, image permission fallback, dice tray formula, conservative duplicate plan and icon/index paths. Existing v14 shim, compendium loader, action/reset, targeting, character creation and repeated import tests pass (the bulk import creates 656 documents exactly once in simulation).
- All seven LevelDB compendiums reopened; 697 records verified. Item catalog key/ID alignment and uniqueness verified; compendiums first, JSON only as complete fallback.
- All 577 stock icons and 24 indexed token paths exist. All 24 tokens are 256x256 RGBA WebP with transparent corners. 112 distinct additional creature and variant icons.
- 17 PDFs opened and their links/bookmarks counted; six representative pages rendered and inspected. The official ORC PDF is byte-for-byte identical to the uploaded source. SHA256: `3fffe0fe69781b7115bccbfa0f51489e0a073c211772f5ebcd84d34f88f19b29`.
- No live licensed Foundry server or multi-client browser session was available. The runtime UI, actual file upload, key registration, permission behavior and token rendering still need a real GM + two-player acceptance run. In particular test different-language recipients, private/GM/blind messages, HTTPS registration, on-by-default hidden token permission, and world backup/restore before putting this build into production. Version 14.371 compatibility metadata is inherited from the previous build, not a new live verification.

## Local installation (do not overwrite your only copy)
1. Back up your entire Foundry Data directory/world. Close Foundry.
2. Extract the ZIP; place the top-level `deedforged` directory in `Data/systems/`. Rename/archive the old directory outside `systems`.
3. Restart Foundry, make a new test world, import a single adventure or use the Settings content menu. Check the seven compendiums and Starter Rules links.
4. In a copy of an existing world, use the preview migration and confirm only after downloading the JSON and backing up the full world. Re-run the preview; it should show no newly eligible changes.
5. Set up assigned characters and languages, log in as GM + 2 players in secure browser sessions; use the test checklist above.

No publication authorization has been assumed. Keep this ZIP private until the developer merge/review and live acceptance are complete.
