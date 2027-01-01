// The calendar and point bars still read their original lookup tables.
// Keep a single source for their labels and the sheet's automatic theme.
export const POINT_THEMES = Object.create(null);
export const GENRE_THEME = Object.assign(Object.create(null), {modern:"modern", eastern:"eastern"});
const genres = new Map();
const themes = new Map();
const pending = new Map();
const warn = message => console.warn("Deedforged | " + message);
const label = value => typeof value === "string" && /^[^<>&"\x00-\x1f]{1,80}$/u.test(value) && !!value.trim();
const slug = /^[a-z0-9][a-z0-9_-]*$/;
const validId = id => typeof id === "string" && id.split(".").length <= 2 && id.split(".").every(part => slug.test(part));
const palettes = ["fantasy","horror","scifi","modern","eastern","steampunk"];

// Keep the sheet usable even if a hand-edited preset file is missing or broken.
const base = {
  id:"fantasy", name:"Fantasy", banner:"assets/landing/home.webp", bannerPosition:"right 55%", overlayOpacity:0.65,
  colors:{background:"#101e25", primary:"#172831", secondary:"#223640", accent:"#efc788",
    highlight:"#82decb", text:"#f6f2e7", muted:"#acc0c6", border:"#374a52"},
  fonts:{heading:"Georgia", body:"Arial"}
};
const fallback = {name:"Fantasy", defaultTheme:"fantasy", calendarTheme:"fantasy",
  playerPoints:"Destiny Points", gmPoints:"Doom Points", playerSymbol:"✦", gmSymbol:"◆"};

function safeBanner(path, id) {
  if (typeof path !== "string" || !/^(?:[a-z0-9_-]+\/)+[a-z0-9_-]+\.(webp|png|jpe?g|avif)$/i.test(path)) return false;
  return path.startsWith("assets/") || (id.includes(".") && path.startsWith("modules/" + id.split(".")[0] + "/"));
}

function validGroup(group, keys, pattern) {
  return group === undefined || (group && typeof group === "object" && !Array.isArray(group) &&
    Object.entries(group).every(([key,value]) => Object.hasOwn(keys,key) && typeof value === "string" && pattern.test(value)));
}

function queueTheme(t) {
  if (!validId(t.id) || t.id === "auto" || pending.has(t.id) || themes.has(t.id) || !label(t.name)) return false;
  if (t.inherits !== undefined && !validId(t.inherits)) return false;
  if (t.banner !== undefined && !safeBanner(t.banner,t.id)) return false;
  if (t.bannerPosition !== undefined && (typeof t.bannerPosition !== "string" ||
    !/^(left|center|right|100%|\d{1,2}%) (top|center|bottom|100%|\d{1,2}%)$/.test(t.bannerPosition))) return false;
  if (t.overlayOpacity !== undefined && !(Number.isFinite(t.overlayOpacity) && t.overlayOpacity >= 0 && t.overlayOpacity <= 1)) return false;
  if (!validGroup(t.colors,base.colors,/^#[a-f0-9]{6}$/i) || !validGroup(t.fonts,base.fonts,/^[\w -]{1,64}$/)) return false;
  pending.set(t.id, structuredClone(t));
  return true;
}

// A child can be registered before its parent. Only publish complete presets.
function resolveTheme(id, path = new Set()) {
  if (themes.has(id)) return themes.get(id);
  const t = pending.get(id);
  if (!t || path.has(id)) return;
  path.add(id);
  const parent = t.inherits ? resolveTheme(t.inherits,path) : id === "fantasy" ? base : themes.get("fantasy") ?? base;
  if (!parent) return;
  const theme = Object.freeze({
    id, name:t.name, banner:t.banner ?? parent.banner, bannerPosition:t.bannerPosition ?? parent.bannerPosition,
    overlayOpacity:t.overlayOpacity ?? parent.overlayOpacity,
    colors:Object.freeze({...parent.colors,...t.colors}), fonts:Object.freeze({...parent.fonts,...t.fonts})
  });
  themes.set(id,theme);
  return theme;
}

function finishThemes() {
  for (const id of pending.keys()) if (!resolveTheme(id)) warn("Missing or circular theme parent for " + id);
  pending.clear();
}

function addGenre(input) {
  const {id,name} = input;
  if (!validId(id) || genres.has(id) || !label(name)) return false;
  const defaults = genres.get("mixed") ?? fallback;
  const {defaultTheme,calendarTheme,playerPoints,gmPoints,playerSymbol,gmSymbol} = {...defaults,...input};
  const points = [playerPoints,gmPoints,playerSymbol,gmSymbol];
  if (!points.every(label) || !palettes.includes(calendarTheme) || !validId(defaultTheme)) return false;
  genres.set(id,Object.freeze({id,name,defaultTheme,calendarTheme,playerPoints,gmPoints,playerSymbol,gmSymbol}));
  POINT_THEMES[id] = Object.freeze(points);
  GENRE_THEME[id] = calendarTheme;
  return true;
}

// Load alongside the system scripts. The init hook itself must stay synchronous.
const [catalog, definitions] = await Promise.all([
  import("../assets/themes/themes.json", {with:{type:"json"}}).then(m=>m.default).catch(warn),
  import("../data/genres.json", {with:{type:"json"}}).then(m=>m.default).catch(warn)
]);
for (const [id,t] of Object.entries(catalog?.themes ?? {})) if (!queueTheme({...t,id})) warn("Invalid theme " + id);
// Fetch the built-in folders together, then register them in menu order.
// The folder name is the ID. A missing file should only affect that theme.
async function readFolder(id) {
  if (typeof id !== "string" || !slug.test(id)) {
    warn("Invalid theme folder in themes.json");
    return;
  }
  try {
    const file = await import(`../assets/themes/${id}/theme.json`, {with:{type:"json"}});
    return {banner:`assets/themes/${id}/banner.webp`, ...file.default, id};
  } catch (error) {
    warn(`Could not load ${id}/theme.json: ${error.message}`);
  }
}

const folders = Array.isArray(catalog?.folders) ? catalog.folders : [];
for (const theme of await Promise.all(folders.map(readFolder))) {
  if (theme && !queueTheme(theme)) warn("Invalid or duplicate theme " + theme.id);
}

if (!resolveTheme("fantasy")) {
  pending.set("fantasy",base);
  resolveTheme("fantasy");
}
finishThemes();
const defaultId = themes.has(catalog?.defaultTheme) ? catalog.defaultTheme : "fantasy";
for (const [id,g] of Object.entries(definitions ?? {})) if (!addGenre({...g,id})) warn("Invalid genre " + id);
if (!genres.has("fantasy")) addGenre({...fallback,id:"fantasy"});
if (!genres.has("mixed")) addGenre({...fallback,id:"mixed",name:"Mixed",calendarTheme:"modern",playerPoints:"Fortune Points",gmPoints:"Threat Points"});

const choices = map => Object.fromEntries([...map].map(([id,value])=>[id,value.name]));
export const genreChoices = () => choices(genres);

export function currentTheme() {
  const selected = game.settings.get("deedforged","theme");
  const genre = genres.get(game.settings.get("deedforged","genre"));
  // Never overwrite the GM's choice. A disabled module may return next session.
  return themes.get(selected) ?? themes.get(genre?.defaultTheme) ?? themes.get(defaultId);
}

// Module artwork lives beside its palette, even on servers with a route prefix.
async function readModuleFolder(moduleId, folder) {
  const path = `modules/${moduleId}/themes/${folder}`;
  try {
    const response = await fetch(foundry.utils.getRoute(path + "/theme.json"), {signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw new Error("HTTP " + response.status);
    const file = await response.json();
    // The module owns the ID. Copying a palette must never replace a built-in.
    return {banner:path + "/banner.webp", ...file, id:moduleId + "." + folder};
  } catch (error) {
    warn(`Could not load ${path}/theme.json: ${error.message}`);
  }
}

export function installThemes(api) {
  const requests = new Map();
  let open = true;
  function contribute(input,register) {
    try {
      const id = input?.id;
      if (open && validId(id) && id.includes(".") && game.modules.get(id.split(".")[0])?.active && register(input)) return true;
      warn("Rejected contribution " + id + ". Check the module prefix, fields, hook timing and duplicate IDs.");
    } catch (error) { warn(error); }
    return false;
  }
  function registerThemeFolder(moduleId, folder) {
    if (typeof moduleId !== "string" || !slug.test(moduleId) ||
        typeof folder !== "string" || !slug.test(folder)) {
      warn("Invalid module ID or theme folder");
      return false;
    }
    return contribute({id:moduleId + "." + folder}, ({id}) => {
      if (requests.has(id) || pending.has(id) || themes.has(id)) return false;
      requests.set(id, readModuleFolder(moduleId, folder));
      return true;
    });
  }

  // Inline themes are available to the genre hook as before. A child whose
  // parent is still downloading gets another chance once all files arrive.
  function publishAvailable() {
    if (!requests.size) return finishThemes();
    for (const id of pending.keys()) if (resolveTheme(id)) pending.delete(id);
  }

  Object.assign(api,{
    registerThemeFolder,
    registerTheme: input=>contribute(input,t=>!requests.has(t.id) && queueTheme(t)),
    registerGenre: input=>contribute(input,addGenre),
    getTheme: id=>themes.get(id), getGenre: id=>genres.get(id), currentTheme
  });
  Hooks.callAll?.("deedforgedRegisterThemes",api);
  publishAvailable();
  Hooks.callAll?.("deedforgedRegisterGenres",api);
  open = false;
  publishAvailable();
  const menu = {auto:"Automatic",...choices(themes)};
  game.settings.register("deedforged","theme",{
    name:"Interface theme", hint:"Choose a look for the character sheet, creation wizard and compendium browser.",
    scope:"world", restricted:true, config:true, type:String, default:"auto",
    choices:menu, onChange:refreshThemes
  });

  // Keep init synchronous. Publish valid choices in registration order, even
  // if the last request finishes first. Never write to the GM's saved setting.
  api.themesReady = Promise.all(requests.values()).then(files => {
    if (!files.length) return;
    for (const file of files) {
      if (file && !queueTheme(file)) warn("Invalid module theme " + file.id);
    }
    finishThemes();
    Object.assign(menu, choices(themes));
    // Foundry may keep its own copy of the setting configuration.
    const registered = game.settings.settings?.get("deedforged.theme");
    if (registered && registered.choices !== menu) Object.assign(registered.choices, menu);
    refreshThemes();
  });
}

export function applyTheme(host) {
  if (!host?.style?.setProperty || !host.dataset) return;
  const t = currentTheme();
  const path = t.banner.startsWith("assets/") ? "systems/deedforged/" + t.banner : t.banner;
  const set = (name,value)=>host.style.setProperty("--df-theme-" + name,value);
  host.dataset.dfTheme = t.id;
  for (const [key,value] of Object.entries(t.colors)) set(key,value);
  set("heading", '"' + t.fonts.heading + '", Georgia, serif');
  set("body", '"' + t.fonts.body + '", system-ui, sans-serif');
  set("banner", 'url("' + foundry.utils.getRoute(path) + '")');
  set("position",t.bannerPosition);
  set("overlay",Math.round(t.overlayOpacity * 100) + "%");
}

// Change the paint in place so the player keeps unsaved wizard choices and focus.
export function refreshThemes() {
  globalThis.document?.querySelectorAll?.("[data-df-theme]")?.forEach(applyTheme);
}
