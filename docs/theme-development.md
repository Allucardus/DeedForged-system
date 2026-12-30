# Deedforged interface themes

## GM settings

Set **Interface theme** to **Automatic** to follow **Campaign genre**. A manual choice takes priority until you switch back to Automatic. For example, Science fiction with a Cyberpunk override keeps the Science fiction point labels and calendar.

| Campaign genre | Automatic theme | Theme ID |
| --- | --- | --- |
| Fantasy | Cartographer’s Study | `cartographers-study` |
| Science fiction | Space Opera | `space-opera` |
| Horror | Haunted Mansion | `horror-haunted_mansion` |
| Superhero | Superhero | `superhero` |
| Western | Western | `western` |
| Post-apocalyptic | Post-apocalyptic | `postapocalyptic` |
| Steampunk | Steampunk | `steampunk` |
| Cyberpunk | Cyberpunk | `cyberpunk` |
| Mixed | Stargate | `stargate` |

## Editing built-in themes

Each theme folder contains `theme.json` and normally `banner.webp`. Cartographer’s Study reuses `assets/landing/home.webp` directly. Castle remains selectable in Interface theme. The folder name supplies the theme ID. To change a color, edit just that theme's JSON file and reload the client. Keep the six-digit hex format.

- `background`, `primary`, and `secondary` set the canvas, panels, and raised controls.
- `text` and `muted` cover headings, labels, and supporting text.
- `accent` marks the active tab and primary buttons. `highlight` marks secondary actions and focus. `border` separates surfaces.
- Check legibility on all three surfaces and with dark lettering on primary buttons. Health, action and reaction colors retain their gameplay meaning.

To add a built-in theme, copy a folder, replace its artwork, and change its display name and colors. Add the new folder name to `folders` in `assets/themes/themes.json` in the desired menu order. Use lowercase letters, numbers, underscores or hyphens. A folder alone does not register a theme. To make it automatic for a genre, set that genre's `defaultTheme` in `data/genres.json`. Manual themes can be shared across genres.

The loader supplies the banner path from the folder name. An explicit `banner` path can override it. The parent supplies omitted colors, fonts and overlay settings. The original Fantasy, Science Fiction and Horror entries remain inline for old saves and module inheritance. A missing or invalid folder is skipped with a console warning. Fantasy is the system fallback.

The setting affects the actor header and palette, character creation wizard and compendium browser. Existing health and action indicators keep their gameplay colors. Calendar controls, rules, saved actors and content filters retain their existing behavior. Adding a genre does not add a content collection.

## Register a folder from a Foundry module

Extract the example ZIP into Data/modules. Check that Data/modules/deedforged-theme-example/module.json exists, restart Foundry and enable Deedforged — Eldritch Theme Example. Version 2 keeps the original IDs. The module includes its own art.

List register.mjs in your module manifest's esmodules array. In register.mjs, listen at the top level so registration happens during system initialization.

```js
Hooks.once("deedforgedRegisterThemes", api => {
  api.registerThemeFolder("deedforged-theme-example", "eldritch");
});
```

This reads `modules/deedforged-theme-example/themes/eldritch/theme.json` and uses the adjacent `banner.webp`. The resulting ID is `deedforged-theme-example.eldritch`. Add a call per folder. No edits to the system catalog are needed. Copy this minimal palette to get started.

```json
{
  "name": "Eldritch Horror",
  "inherits": "horror",
  "bannerPosition": "center 50%",
  "overlayOpacity": 0.56,
  "colors": {"accent": "#d6afff", "highlight": "#97efc5"}
}
```

The same fields work in built-in folders. The loader supplies the ID even if the JSON includes one. A banner override can reference system assets or your own module. Keep the module ID and folder name stable to preserve saved selections.

Registration returns true when the request is queued. Call it synchronously. After initialization, `await game.deedforged.themesReady` before inspecting downloaded themes with `game.deedforged.getTheme(id)`. A failed download, a 15-second timeout or an invalid palette produces a warning and skips that entry. Banner images load separately, so check their paths if the palette works but the artwork is missing.

To use a folder automatically for a new genre, pass the full theme ID as defaultTheme in the genre hook. Skip that hook for a purely cosmetic module.

## Inline themes and optional genres

Use the active module ID as the prefix. An ID stays the same when you rename the displayed label.

```js
Hooks.once("deedforgedRegisterThemes", api => {
  api.registerTheme({
    id: "my-module.frontier",
    name: "Frontier",
    inherits: "scifi",
    banner: "modules/my-module/assets/banner.webp",
    bannerPosition: "right 55%",
    overlayOpacity: 0.7,
    colors: {accent: "#ffbd85"}
  });
});

Hooks.once("deedforgedRegisterGenres", api => {
  api.registerGenre({
    id: "my-module.space-western",
    name: "Space Western",
    defaultTheme: "my-module.frontier",
    calendarTheme: "scifi",
    playerPoints: "Grit Points",
    gmPoints: "Threat Points",
    playerSymbol: "★",
    gmSymbol: "◆"
  });
});
```

- A module can supply either or both. Use lowercase letters, numbers, underscores and hyphens, with one dot separating module ID and local ID.
- Inheritance merges individual colors and fonts. A theme with no parent uses Fantasy defaults. Duplicate IDs, invalid entries, missing parents and inheritance loops produce console warnings. A successful registerTheme call queues a definition. Parent resolution follows the hook.
- Choose six-digit hex values for background, primary, secondary, accent, highlight, text, muted and border. Use light text and accents on dark surfaces. Font keys are heading and body. Fonts must already be available on each client. Georgia and system UI are fallbacks.
- Banners use system-relative assets/ paths or modules/your-module-id/ paths. Use simple filenames with letters, numbers, hyphens or underscores and webp, png, jpg, jpeg or avif extensions. Position takes horizontal then vertical keywords or whole percentages. Overlay opacity ranges from 0 to 1.
- Genre point labels and symbols default to Mixed. Calendar palettes are fantasy, scifi, horror, modern, eastern and steampunk. Manual calendar choices still win.
- After startup use game.deedforged.currentTheme(), getTheme(id) or getGenre(id) on the same API. If a theme disappears the interface tries the genre default and then the system default. The resolver never writes settings.

## Visual checks in a test world

1. Leave Interface theme on Automatic. Switch Campaign genre from Fantasy to Science fiction. Check the actor banner, wizard and browser accents, point labels and automatic calendar.
2. Keep Science fiction and select Cyberpunk under Interface theme. Verify the art changes while the points still say Resolve and Entropy. Check that health colors remain recognizable.
3. With the example enabled choose Weird West and Automatic. Look for purple accents, Grit and Dread. Check that an open wizard keeps its draft when switching themes.
4. Disable the module and reload. Confirm the sheet opens with a built-in look. Re-enable the module to check its choices return.
