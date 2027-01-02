Roadmap for Character Sheet Refinements

# Design Principles
* **Contextual Visibility**: Hide controls that have no relevance to the character.
* **One function, one obvious location**: Eliminate Redundant Controls.
* **Theme awareness**: Avoid hard-coded presentation colors.
* **Progressive disclosure**: Keep more relevant/frequently-used information visible and secondary information expandable.
* **Minimal scrolling**
* **Preserve Existing Mechanics**: Coordinate any necessary rules changes with Allucardus.
* **Incremental Testing**: Run relevant tests after every phase and complete suite during regression testing.
* **Redundant Visual Cues**: Never rely on color alone to communicate mechanically relevant information. Use a combination of distinct iconography, color, labels, and shapes to improve accessibility for players with diverse visual and cognitive needs, including those with color vision deficiencies or dyslexia.
* **Consistent Iconography**: Use the same icons to represent the same mechanics throughout the system, regardless of theme or setting. Players should be able to recognize familiar mechanics without having to relearn visual conventions.

## Iconography and Style Guide (Subject to Revision)

| Mechanic        | Icon | Font Awesome            | Color    | Hex       |
|:----------------|:----:|:------------------------|:---------|:---------:|
| Action          | ◆    | fa-diamond              | Gold     | `#E3BD75` |
| Reaction        | ↶    | fa-reply                | Purple   | `#B49AE8` |
| Free Action     | ⚡   | fa-bolt                 | Silver   | `#C0C0C0` |
| Physical Health | ♥    | fa-heart-pulse          | Coral    | `#CA7568` |
| Mental Health   | 👁   | fa-eye                  | Teal     | `#7EBBB8` |
| Armor           | 🛡   | fa-shield-halved        | Gold     | `#EFC788` |
| Movement        | 👣   | fa-shoe-prints          | Blue     | `#79A7E2` |
| Healing         | ✚    | fa-plus                 | Green    | `#92D5A6` |
| Conditions      | ⚠    | fa-triangle-exclamation | Amber    | `#F0AD4E` |
| Recovery        | ☾    | fa-moon                 | Lavender | `#C7B6EA` |

> **Theme Compatibility:** The colors listed above represent the
> recommended default palette. Themes may override these colors to
> maintain aesthetic consistency and sufficient contrast. Mechanical
> iconography and visual distinctions must remain consistent across
> all themes.

# Deferred Enhancements
* Companion Ownership and Management
* Advancement Wizard
* Journal-style Campaign Notes
* Standalone Equipment Shop
* Shared SEP Management Interface.

# Phase 1: Header, Banner, Sidebar
☑ "Correct Healing Slots" is not intuitive. Perhaps change to a small edit button next to the slots.
➜ "Round defense" column isn't very intuitive, either. Needs rethinking. (**Deffered to phase 2**)
☑ Add a sidebar, have attributes display vertically.

# Phase 2: Play Tab
☑ Move Round Defense from the header into the Play tab.
☑ Hide Round Defense outside combat.
☑ Move combat actions from Notes / GM into Common Actions.
☑ Move Conditions from Notes / GM into Play.
☑ Move Forms into Play, with contextual visibility for shapeshifting characters.
☑ Refine the Weapons & Powers layout.
☑ Improve visual distinction between available and unavailable actions.
☑ Review action costs and contextual tooltips.
☑ Minimize scrolling during combat.
☑ Evaluate whether General Check remains necessary. -> **Not necessary - remove from anywhere it appears.**
☑ Review Recovery controls and their placement.

# Phase 3: Identity Tab
☐ Personal Goals should be linked to the compendium entry.
☐ Languages section needs severe polishing.

# Phase 4: Skills & Stats Tab
☐ Remove attributes, they are now on the sidebar.
☐ 'Ability Library' button is now obsolete (funcationality is replaced by Compendium Browser via 'Learn/Equip' button) this button can be removed, as well as any underlying code.
☐ "Learn/Equip" button is redundant to "Browse Library" buttons and can be removed.
☐ "Character Ideas" should be relocated to Character Creation Wizard.
☐ "Movement Modes" needs to be theme-aware.
☐ Could perhaps incorporate "movement modes" into the Movement section in attributes. Needs expirimentation.
☐ "General Check" isn't needed. This can be removed from the sheet, as well as any underlying code. 

# Phase 5: Powers Tab
☐ "General Check" can be removed.
☐ "Learn/Equip" is redundant to "Browse Library" and can be removed.
☐ "Ability Library" is redundant to "Browse Library" and can be removed.
☐ "Character Ideas" can be removed (will be relocated to Character Creation Wizard).

# Phase 6: Gear Tab
☐ Remove General Check, +Add Ability, Ability library, Learn/Equip and Character ideas buttons (see notes above).
☐ Clean up interface for "coin purse".
☐ Move Downtime functions to Craft Tab (see Craft Tab notes).

# Phase 7: Companions Tab
☐ Remove General Check, +Add Ability, Ability library, Learn/Equip and Character ideas buttons (see notes above).
☐ Hide all companion options unless a "Bond" power is selected. Instead, display text showing that no companion is available without a bond power.
☐ Add functionality and presentation to activate a single companion (only one companion can be active at a time.)
☐ How companion tokens will be handled still needs consideration.

# Phase 8: Craft Tab -> Downtime Tab
☐ Rename "Craft" tab to "Downtime Tab"
☐ Remove General Check, +Add Ability, Ability library, Learn/Equip and Character ideas buttons (see notes above).
☐ Move Downtime functions from Gear Tab to Craft Tab.

# Phase 9: Growth Tab
☐ Remove Attributes column - these will be on the sidebar.
* Later consideration: Incorporate Character Creation Wizard to handle growth/advancement for user friendliness.

# Phase 10: Notes / GM Tab
☐ The action buttons (Stride, assist, interact, etc.) should be moved to the Play Tab.
☐ Conditions should be move to the Play Tab.
☐ Forms should be moved to the Play Tab, and hidden unless the PC has a shapeshift-enabling ability.
☐ GM functions (Add Hardship Mark, Grant Assist Reroll, etc) should be on the top, and only visible to those with Game Master role.
☐ Below, expand player note fields:
  * Appearance
  * Pronouns
  * Age
  * Origin Story
  * Personality

* For Later Consideration: Allow journal-like entries for "Campaign Notes"

# Phase 11: Regression Testing
☐ Run the complete automated test suite.
☐ Update tests affected by intentional interface changes.
☐ Verify all existing character functionality remains accessible.
☐ Verify compatibility with existing characters.
☐ Test GM, Owner and Observer permissions.
☐ Test all built-in themes and third-party theme registration.
☐ Test character and creature sheets.
☐ Test multiplayer synchronization.
☐ Test sheet resizing and browser refreshes.
☐ Verify sidebar navigation remains functional.
☐ Verify no unexpected console errors.

# Phase 12: Final Polish
☐ Standardize typography, spacing and alignment.
☐ Standardize button sizes and iconography.
☐ Review tooltips and instructional text.
☐ Review terminology for consistency with the rulebooks.
☐ Review empty states and contextual visibility.
☐ Eliminate unnecessary scrolling.
☐ Remove obsolete CSS and unused code.
☐ Update documentation and changelog.
☐ Perform final visual inspection across themes.

## Phase 12 Notes:
- The search placeholder is getting truncated. Perhaps simply “Search weapons & powers…”
- The healing controls could use slightly more breathing room.
- The disabled End Turn button could be visually quieter.
- The companion health values could benefit from miniature progress bars.
- We should standardize title capitalization throughout the remaining interface.
- Remove "Identity and Languages" Link on the banner.
- Prettify the "Round Defense" of the play tab, also make more compact.