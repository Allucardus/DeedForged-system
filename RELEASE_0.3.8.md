# Deedforged 0.3.8 — Foundry v14 playtest

## Changes
- Integrates the programmer's native compendium browser, preserving all 577 stock entries, compendium IDs, and the catalog refactor. Six source/test files are identical to the reviewed feature/compendium-browser commit b242307f9c657e59a6d4f4780b7bfe7495d931f5.
- The GM can create multiple labeled watch counters using the Map counters / countdowns scene tool. Watches have on-map +/- controls, direct drag, GM-only hide/reveal, and persistent scene Drawing data. Old rectangles become watches when edited with the manager. Hidden counters are not displayed to players; native Drawing data is not a secret storage mechanism.
- Player mouse-wheel zoom fallback works only on the viewed board, when native wheel handling did not consume the event. World setting allows the GM to disable it; known camera restriction modules are respected. No scene access or ownership permission is changed.
- 100 additional transparent character tokens, 160 total across fantasy, horror, science fiction, western, post-apocalyptic genres. Organized by ancestry with existing token picker filters.
- New native **Scaling Adventures** compendium: five adventures, 55 actors, 20 scene maps and 10 journals. Import an adventure from the pack as GM. See GM journal for encounter setup and player-facing handouts. Scene maps are supplied without preplaced tokens, walls or lighting; the GM places figures using keyed locations and can add walls. Some maps are scene-guide scale, not exact architectural grids.
- Standalone PDF adventures are in https://github.com/Allucardus/Deedforge-PDF-s (not bundled in the system). Five new 32-page guides and creature-token appendices for Silent Signal and Museum After Midnight.

| Adventure | Genre | Profile |
| --- | --- | --- |
| The Bell of the Broken Pass | Fantasy | Novice |
| Last Train to Sundown | Western | Beginner |
| Water Beneath the Ashes | Post-apocalyptic | Seasoned |
| The Quiet Orbit | Science fiction | Veteran |
| The City of Glass | Superhero | Veteran with earned advancement (stress test, not a fifth starting tier) |

## Installation
Back up the old system folder and world. Shut down Foundry. Extract the release ZIP so that `Data/systems/deedforged/system.json` exists. Replace the complete previous system folder, never mix versions. Restart Foundry and open a test copy of the world first. No destructive actor or world migration has been added.

## Testing and limitations
75 automated Node tests pass, including actual native pack records, branch browser tests, permission contracts, token alpha/file paths, and scaling profiles. No live licensed Foundry server or multiplayer clients were available. Confirm direct drag across grid, GM controls/hide/reveal after reconnect, native zoom and fallback on player accounts, permissions, and adventure import and combat in a copied world before using in a campaign. All new illustrations are original generated work; existing fantasy/sci-fi/Victorian generated atlas art was reused for tokens. No external copyrighted assets are intentionally included in this update; the ORC notice continues to reserve the Deedforged brand, original artwork and stories.
