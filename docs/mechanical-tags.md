# Mechanical tags — playtest branch
Mechanical capabilities are independent of a trait's display name, ancestry, and language. Origin traits still require a valid ancestry/background link, personal goal, or universal category. A selected trait is an access key, not a power, extra rank, attack, or free bonus.

## Creating content
1. Create an ancestry or background reference, then an Origin Trait. Link eligible origins as before.
2. In the trait's Mechanical tags field, enter GM-approved comma-separated capabilities. Shared identifiers are lowercase kebab-case; an extension may use a namespace such as `moon-setting:lunar-cycle`. Tags are case-normalized and deduplicated; do not localize identifiers. Review the shared vocabulary exported as `game.deedforged.mechanicalTags.core`.
3. In a power, specialization or Attribute talent's GM item sheet, set All (AND), Any (OR), or Excluded (NOT) tags. All and Any may be combined; an empty list imposes no restriction. Exclusions check active tags. Custom power creation can use a capability selected from a trait; old untagged named custom requirements remain compatible.
4. Selecting a trait in the starter wizard snapshots its reference UUID and approved mechanical tags. Same-name references with conflicting tags require the GM to distinguish them. Tags from ancestry, equipment, abilities, or unselected reference items do not satisfy a trait gate.

| Fictional trait | Example tags |
|---|---|
| Catfolk: Retractable Claws | natural-weapon, claws |
| Minotaur: Horns | natural-weapon, horns |
| Goblin: Sharp Teeth | natural-weapon, bite |
| Moonbound | shapeshifting |
| Bioengineered hybrid | natural-weapon, shapeshifting, claws |

A power that requires `natural-weapon` accepts the first three. Beast Shape requires `shapeshifting`, regardless of how the ability is explained. Neither natural weapons nor shapeshifting is a free power. Shape limitations, learned movement modes, action costs, skills, and other effect restrictions still apply. The new Shapeshifting universal trait can represent lineage, study, mutation, supernatural gifts or appropriate technology. See [power audit](mechanical-tag-audit.md).

## Active & Legacy
Only active traits qualify for learning and advancement. Already learned entries can use the union of active and legacy tags, provided no active exclusion applies. A second active trait with the same tag keeps access open. Marks and earned choices are not reset. A Legacy-linked skill can also pause advancement of a dependent power. GMs can approve tags when adding a campaign trait and edit a selected trait's tags outside combat with a recorded reason. Use `game.deedforged.mechanicalTags.setTraitTags(actor, name, tags, reason)` as the equivalent GM API.

## Data contract / developer handoff
* Item/Origin system: `mechanicalTags` is a text list. It is not the existing `system.tags` weapon/property field.
* Learnable Item system: `traitRequirements: {version:1, all:"...", any:"...", none:"..."}`. Explicit version 1 overrides named compatibility. The stock mapping is keyed by item type + immutable system key, not item display name.
* Actor system: leave existing `traitState: {version:1, active:[name], legacy:[name]}` and four origin fields in place. New `traitBindings: {version:1, entries:[{id, name, tags:[...]}]}` stores a stable source UUID or explicit custom binding ID and tag snapshot. Source labels are for display and existing state compatibility, not prerequisite comparison. Reference renames don't mutate saved snapshots. The Identity sheet continues to use the current layout; tags are a small extension to existing rows, not a replacement sheet.
* Older characters without a binding record use known stock names only as a compatibility bridge. Unknown custom names supply no tags without GM approval. Existing learned stock entries formerly eligible under the actual embedded item's old prerequisite (including an intentionally unrestricted grant) are grandfathered for use when a replacement requirement is unmet, but not for learning or advancement. New catalog copies must pass the new rule. Shipped pregenerated actors retain their previously unrestricted, GM-authored powers as explicit per-copy universal grants; the stock catalog remains gated. Existing pre-tag imported copies retain use under the compatibility bridge; their growth follows the active new requirement until a GM approves an exception. Existing custom named gates remain readable until a GM explicitly replaces them. No silent on-load rewrite of actor items.
* The old pack maintenance command delegates to the mechanical-tag updater. Native stock document IDs are preserved. The updater also syncs expansion definitions, adventure and standalone character grants, and the concentration source templates. Re-run `node tools/update-mechanical-tags.mjs` when maintaining the stock packs, and update the stable mapping when adding gates.
* GM approval hooks protect normal Foundry document operations. This is not server-side anti-cheat security.

## Review before merging
Install this branch in a **copied** Foundry v14 world, not the live campaign. Verify custom ancestry/reference selection, GM approval, stock power learning, previously learned Beast Shape, retirement/reactivation, custom power editing, direct compendium drag/drop, Attribute talent selection, and that the Play tab's form behavior remains unchanged. Coordinate with Jack's character-sheet work before merging. The published rulebook and releases stay unchanged during this playtest.
