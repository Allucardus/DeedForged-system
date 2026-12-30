# Deedforged interface themes

## GM settings

Set **Interface theme** to **Automatic** to follow **Campaign genre**. A manual choice takes priority until you switch back to Automatic. For example, Science fiction with a Cyberpunk override keeps the Science fiction point labels and calendar.

| Campaign genre | Automatic theme | Theme ID |
| --- | --- | --- |
| Fantasy | Castle | `castle` |
| Science fiction | Space Opera | `space-opera` |
| Horror | Haunted Mansion | `horror-haunted_mansion` |
| Superhero | Superhero | `superhero` |
| Western | Western | `western` |
| Post-apocalyptic | Post-apocalyptic | `postapocalyptic` |
| Steampunk | Steampunk | `steampunk` |
| Cyberpunk | Cyberpunk | `cyberpunk` |
| Mixed | Stargate | `stargate` |

Each genre points to a theme ID through `defaultTheme` in `data/genres.json`. Register the matching preset in `assets/themes/themes.json` and put the banner in `assets/themes/<theme-id>/banner.webp`. Adding a folder alone does not register a theme.

These nine presets inherit their previous genre colors and fonts. The original Fantasy, Science Fiction and Horror themes remain selectable for saved worlds and available as module parents. Fantasy remains the system fallback when neither the selected theme nor the genre default is available.

The setting affects the actor header and palette, character creation wizard and compendium browser. Existing health and action indicators keep their gameplay colors. Calendar controls, rules, saved actors and content filters retain their existing behavior. Adding a genre does not add a content collection.

## Add a theme from a Foundry module

The optional sample ZIP extracts into Data/modules. Check that Data/modules/deedforged-theme-example/module.json exists, restart Foundry, then enable Deedforged — Eldritch Theme Example under Manage Modules.

Listen at the top level of the module's ES module. Deedforged calls these hooks synchronously during init, before registering the settings choices. Waiting for ready or fetching data inside the callback is too late. Use the active module ID as the prefix. An ID stays the same when you rename the displayed label.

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
- Built-in definitions live in assets/themes/themes.json and data/genres.json. Their object keys supply the IDs. Modules use the same fields with explicit IDs.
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
