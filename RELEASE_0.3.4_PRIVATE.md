# Deedforged 0.3.4 — private compendium-only release

This is a focused update to private 0.3.3. Main and the programmer's branch
refactor/compendium-integration were reviewed read-only and remain unchanged.
No GitHub writes, commits, merges, pushes or uploads were made.

## Source of truth
The programmer's compendium-first loader and item data model remain intact.
This update eliminates the runtime catalog.json fallback and removes that file
from the installable system. Character creation, library menus, template
selection, crafting and world stock-item import read the three native Item packs.
Other unrelated reference data (for example actors and journals) remains as before.

| Native pack | Documents |
|---|---:|
| Deedforged Skills & Specializations | 182 |
| Deedforged Powers | 169 |
| Deedforged Gear & Items | 226 |
| Total | 577 |

No pack database content, document IDs, item names, mechanics, images, or existing
world documents were changed. Existing embedded items remain independent copies.
The system retains normal item library search/filtering and custom power design.

If a pack is missing, incomplete, inaccessible or malformed, the loader fails
clearly and retries when next requested; it does not switch to another catalog
or publish a partial set. Stock pack changes become visible after Foundry reload.
Custom world-created Items and separate GM-made packs are not automatically added
to the system's stock library browser. They remain separate from shipped content.

## Development tests
Install the development dependency with npm install, then run npm test, or set
DEEDFORGED_CLASSIC_LEVEL to an existing classic-level module location and run
node --test tests/*.test.mjs. Tests open temporary copies of the real native
LevelDB packs, not an exported JSON mirror. This dependency is for local
development tests only; Foundry does not require npm install to run the system.

## Local installation
Back up your test world and old system folder, close Foundry, then replace the
entire deedforged system folder with the folder from this ZIP. Do not extract over
the existing folder: that would leave the obsolete catalog.json behind, though
the new loader would not use it. Restart Foundry and open Compendium Packs.
There is no new PDF rules revision because no rules changed.

This release has automated verification but has not been launched on a live
licensed Foundry server.

## Verified for this build
57 automated tests passed, 0 failed. The suite includes real-pack item loading,
failure/retry when a compendium is missing, no request for a JSON catalog,
independent item creation data, character creation, repeated world import,
catalog search, rules and combat regression coverage. Native pack directory
bytes and all bundled art/PDF assets were compared with v0.3.3 and are unchanged.
