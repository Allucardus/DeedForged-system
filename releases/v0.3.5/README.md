# Deedforged v0.3.5 — Foundry playtest release

**Download all four numbered parts** (they are raw segments of the one standard ZIP, not independent ZIP files):

- [deedforged-system-v0.3.5.zip.part00](./deedforged-system-v0.3.5.zip.part00)
- [deedforged-system-v0.3.5.zip.part01](./deedforged-system-v0.3.5.zip.part01)
- [deedforged-system-v0.3.5.zip.part02](./deedforged-system-v0.3.5.zip.part02)
- [deedforged-system-v0.3.5.zip.part03](./deedforged-system-v0.3.5.zip.part03)

Download [Join-Deedforged.ps1](./Join-Deedforged.ps1) into the same directory, review it, then run it in PowerShell. Or open Command Prompt in that folder and run:

```bat
copy /b deedforged-system-v0.3.5.zip.part00+deedforged-system-v0.3.5.zip.part01+deedforged-system-v0.3.5.zip.part02+deedforged-system-v0.3.5.zip.part03 deedforged-system-v0.3.5.zip
```

Linux/macOS: `cat deedforged-system-v0.3.5.zip.part0* > deedforged-system-v0.3.5.zip`. Verify SHA-256: `cfe02759698ea0392f1e71cb1b236a902c298bcd752d7cca23f466d1d92126bc`. On Windows use `Get-FileHash deedforged-system-v0.3.5.zip`.

The joined archive contains the complete system source, native Item and Adventure compendiums, art, all 17 updated books, and the unchanged official ORC license. The two 36-page expanded adventures each include four tactical maps and six pregenerated heroes. The root source checkout remains v0.3.2; the full v0.3.5 source is inside this release archive. This layout is necessary because the upload connection cannot accept the whole 43.4 MB file at once.

Foundry v14. Manifest verified version 14.371; automated tests 57/57 passed. Live multiplayer Foundry testing is still needed. Back up your world, close Foundry, extract the joined ZIP, replace the existing `Data/systems/deedforged` folder with the extracted one, then restart. Import the new adventures from Free Starter Adventures. No catalog.json fallback. The programmer branch is unchanged.

## Books and artwork review

All 17 game books and the full official ORC License are individually downloadable in [books](./books/).

- [The Silent Signal](./books/Deedforged_The_Silent_Signal.pdf) (36 pages)
- [The Museum After Midnight](./books/Deedforged_The_Museum_After_Midnight.pdf) (36 pages)
- [Artwork and licensing audit](./audit/Deedforged_Artwork_and_Licensing_Audit.pdf)
- [Page-by-page artwork inventory](./audit/Deedforged_Artwork_Inventory.csv)

The audit covers the images in the current 17 books, not every Foundry asset. No obvious identifying third-party marks were found; this is not legal clearance. See the report for provenance gaps and a recommended review of the survey-probe artwork.
