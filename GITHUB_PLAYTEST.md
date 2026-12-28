# Deedforged 0.3.7 — current Foundry release

This is the complete Foundry system **without PDF books**. Get game books separately from [the Deedforged PDF library](https://github.com/Allucardus/Deedforge-PDF-s). The repository root is retained as the earlier source snapshot; the current installable system is the versioned package here. Do not install the old root with Code → Download ZIP.

## Download and install
Download all three archive parts using the **Download raw file** button in GitHub:
- [deedforged-system-v0.3.7.zip.part00](releases/v0.3.7/deedforged-system-v0.3.7.zip.part00)
- [deedforged-system-v0.3.7.zip.part01](releases/v0.3.7/deedforged-system-v0.3.7.zip.part01)
- [deedforged-system-v0.3.7.zip.part02](releases/v0.3.7/deedforged-system-v0.3.7.zip.part02)

Put the parts in the same folder. Open Windows Command Prompt in that folder and run:

```bat
copy /b deedforged-system-v0.3.7.zip.part00+deedforged-system-v0.3.7.zip.part01+deedforged-system-v0.3.7.zip.part02 deedforged-system-v0.3.7.zip
```

macOS/Linux: `cat deedforged-system-v0.3.7.zip.part* > deedforged-system-v0.3.7.zip`.

SHA-256 of the combined ZIP: `11846dd7b770fc5ef75210d8a84f64eab7e8cbf22fc363e21f708fd4f7a9b5c0`.

Back up your world and old system folder; close Foundry. Extract ZIP and copy the extracted `deedforged` folder into `Data/systems`. Replace the old system folder rather than merging. Restart Foundry v14. For existing worlds, open the system Content menu and use **Refresh old PDF links in world journals** to replace obsolete bundled book links with external links.

# Deedforged 0.3.7 — Foundry v14

- Native chat portraits and controlled-token IC speaker; explicit OOC and slash commands retain native behavior. Only locally safe images load automatically. Nonrecipient and hidden-token checks prevent revealing private portrait assets.
- Identity section plus first step of the starter wizard: custom ancestry and background, two origin traits each linked to one of those origins, Common + ancestry language (Human by default), and editable additional languages. Origin traits only permit linked powers; they do not grant powers, stat bonuses, actions, or rank. The power builder lets a player choose one of their eligible traits as a power prerequisite. A lost prerequisite locks the power without deleting Marks or upgrades.
- 60 individually indexed transparent tokens (36 new); fantasy, science fiction and horror. Filters by genre and ancestry.
- GM's Map counters / countdowns tool in the left Token controls. Create labeled native Drawing counters on the current scene. +/− count manually, rename, reset, hide/show or delete. Use Move and drag with Drawing controls. No automatic countdown or additional module.
- Every defense die uses at least a normal d4 on both roll and GM validation; higher trained dice keep their size. This is not a permanent rank change. Highest raw face remains the defense, and the existing defense reaction and attacker modifiers are unchanged.
- Standalone PDF books now live at https://github.com/Allucardus/Deedforge-PDF-s. Native journals, maps, adventure documents, art and compendiums remain installed locally. Open the system Content menu and click Refresh old PDF links to repair the previous stock paths in imported journals. No PDFs are packaged here.
- Before updating, back up your Foundry world and old system folder. Install the full new folder (do not combine files from different versions). No automatic destructive migration; actor data, embedded copies, Marks and upgrades preserved. No changes to the programmer's branch.

Automated tests are contract tests using Foundry v14 API simulations, real native pack records and pure rules, not a live licensed Foundry server. GM-selected chat and native Drawing interactions require a live playtest.


**Validation:** 66 automated checks passed. The zip was verified to open, contains the complete 1,116-file system, 60 indexed token images, native Item compendiums, and zero PDFs. Live Foundry v14 interactions have not been tested by the authoring environment.
