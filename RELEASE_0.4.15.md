# Deedforged v0.4.15 — Campaign-themed calendar

## Left scene toolbar
- Campaign Calendar now has a dedicated top-level left scene-control icon, visible to GMs and players. It opens the existing resizable calendar application without selecting a token. A secondary Open Calendar tool, Settings menu, and GM Desk remain available. No automatic opening on world startup is intended.
- Closing the calendar while its control group is selected returns to Token controls. This uses Foundry's documented v14 SceneControl and SceneControlTool configuration.

## Appearance
- Six included themes: Medieval fantasy, Science fiction, Gothic horror, Eastern fantasy, Steampunk, and Modern. Automatic uses the existing campaign genre (western → fantasy, cyberpunk → science fiction, post-apocalyptic → horror, superhero/mixed → modern). Any preset or Custom can override it.
- GM-only Appearance editor with live sample preview. Pick fonts, sizes, colors, texture, and corner rounding. Copy an existing preset into Custom to get started. Appearance is a separate synchronized world setting and never changes the math, current date, events, or character state.
- Optional background and logo, artwork per numbered month, and custom seasonal grouping/artwork. Use shared Foundry Data image paths. Month art takes precedence over seasonal art. No assets are downloaded or generated automatically; preset textures use CSS. Each world has its own appearance.
- General, Festival, Downtime, Quest categories with configurable icons; General color follows the selected theme. Existing events are General. Other category colors are editable, with automatic contrasting tag text.
- Optional four-phase lunar display using a repeating, GM-defined day cycle and offset. It is cosmetic (not an astronomical simulation), disabled by default.
- Export/import visual settings and calendar structure separately as versioned JSON. No calendar dates or events are exported or silently replaced. Artwork files are not embedded; copy assets into matching shared paths.

## Verification / migration
- Built on v0.4.14 main at 750f70d, which contains the programmer's existing branches. No character creation, catalog, combat, healing, point, or adventure rules were modified.
- Full Node regression tests passed (147), including secure theme inputs, custom appearance round trips, category migration, world persistence, GM-only edits, conflict checking and calendar arithmetic. All six theme Handlebars templates rendered, including player views without edit controls and escaped event names.
- Manifest targets Foundry v14.371. This is contract/template verification, not a live licensed Foundry client or multiplayer verification; confirm the scene-toolbar behavior in a real world.
- Back up Data before upgrading. Existing world dates, calendar structure, public events and character data remain intact. New visual setting defaults to automatic. No additional runtime modules are required.
