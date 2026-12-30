import test from "node:test";
import assert from "node:assert/strict";
import {installThemes,genreChoices,GENRE_THEME,POINT_THEMES,applyTheme} from "../scripts/themes.mjs";

const prefs = {theme:"auto",genre:"fantasy"};
let setting;
globalThis.game = {
  modules:new Map([["sample",{active:true}]]),
  settings:{register:(_,key,options)=>{assert.equal(key,"theme");setting=options},get:(_,key)=>prefs[key]}
};
const api = {};
const results = [];
globalThis.Hooks = {callAll(hook,a){
  if (hook === "deedforgedRegisterThemes") {
    const child = {id:"sample.test",name:"Test",inherits:"sample.parent",colors:{accent:"#abcdef"}};
    results.push(a.registerTheme(child),a.registerTheme({...child,id:"sample.parent",inherits:"scifi",banner:"modules/sample/banner.webp",overlayOpacity:0}));
    for (const patch of [{},{id:"fantasy"},{id:"inactive.test"},{id:"sample.bad",colors:{accent:"red;"}},{id:"sample.path",banner:"modules/sample/../x.png"},{id:"sample.url",banner:"https://example.org/test.png"}]) {
      results.push(a.registerTheme({...child,...patch}));
    }
    a.registerTheme({...child,id:"sample.loop",inherits:"sample.loop"});
    a.registerTheme({...child,id:"sample.orphan",inherits:"unknown"});
  } else if (hook === "deedforgedRegisterGenres") {
    a.registerGenre({id:"sample.west",name:"West",defaultTheme:"sample.test",calendarTheme:"steampunk",gmPoints:"Risk"});
  }
}};
installThemes(api);

test("Built-in labels, calendar palettes and world setting survive registration",()=>{
  assert.equal(Object.keys(genreChoices()).length,10);
  assert.deepEqual(POINT_THEMES.fantasy,["Destiny Points","Doom Points","✦","◆"]);
  assert.equal(GENRE_THEME.western,"fantasy");
  assert.equal(GENRE_THEME.eastern,"eastern");
  assert.equal(setting.scope,"world");
  assert.equal(setting.default,"auto");
  assert.equal(setting.restricted,true);
  assert.equal(setting.choices["sample.test"],"Test");
  assert.equal(GENRE_THEME["sample.west"],"steampunk");
  assert.equal(POINT_THEMES["sample.west"][1],"Risk");
});

test("Forward references resolve, invalid contributions stay out of the picker",()=>{
  assert.deepEqual(results,[true,true,false,false,false,false,false,false]);
  assert.equal(api.getTheme("sample.test").colors.highlight,"#65f5ed");
  assert.equal(api.getTheme("sample.test").overlayOpacity,0);
  assert.ok(Object.isFrozen(api.getTheme("sample.test").colors));
  assert.equal(setting.choices["sample.loop"],undefined);
  assert.equal(api.getTheme("sample.orphan"),undefined);
  assert.equal(api.registerGenre({id:"sample.late",name:"Late"}),false);
});

test("Explicit themes leave genre intact, missing settings fall back without a write",()=>{
  prefs.genre="sample.west";
  assert.equal(api.currentTheme().id,"sample.test");
  prefs.theme="horror";
  assert.equal(api.currentTheme().id,"horror");
  assert.equal(prefs.genre,"sample.west");
  prefs.theme="gone.theme";
  assert.equal(api.currentTheme().id,"sample.test");
  prefs.genre="gone.genre";
  assert.equal(api.currentTheme().id,"fantasy");
  assert.equal(prefs.theme,"gone.theme");
});

test("Refresh updates the existing host, including a prefixed banner URL",()=>{
  const host={dataset:{},style:{setProperty(k,v){this[k]=v}}};
  globalThis.foundry={utils:{getRoute:p=>"/prefix/"+p}};
  globalThis.document={querySelectorAll:()=>[host]};
  prefs.theme="sample.test";
  applyTheme(host);
  assert.equal(host.style["--df-theme-banner"],'url("/prefix/modules/sample/banner.webp")');
  prefs.theme="auto";
  prefs.genre="fantasy";
  setting.onChange();
  assert.equal(host.dataset.dfTheme,"castle");
  assert.equal(host.style["--df-theme-banner"],'url("/prefix/systems/deedforged/assets/themes/castle/banner.webp")');
});

test("Automatic selects the matching banner for each built-in genre", async () => {
  const {access} = await import("node:fs/promises");
  const defaults = {
    fantasy:"castle", scifi:"space-opera", horror:"horror-haunted_mansion",
    superhero:"superhero", western:"western", postapocalyptic:"postapocalyptic",
    steampunk:"steampunk", cyberpunk:"cyberpunk", mixed:"stargate"
  };
  const saved = {...prefs};
  try {
    prefs.theme = "auto";
    for (const [genre,id] of Object.entries(defaults)) {
      prefs.genre = genre;
      const theme = api.currentTheme();
      assert.equal(theme.id,id,genre);
      assert.equal(setting.choices[id],theme.name);
      assert.equal(theme.banner,"assets/themes/" + id + "/banner.webp");
      await access(new URL("../" + theme.banner,import.meta.url));
    }

    // The GM can borrow another genre's look without changing the campaign.
    prefs.genre = "scifi";
    prefs.theme = "cyberpunk";
    assert.equal(api.currentTheme().id,"cyberpunk");
    assert.equal(GENRE_THEME[prefs.genre],"scifi");
    assert.equal(POINT_THEMES[prefs.genre][0],"Resolve Points");
    prefs.theme = "disabled.missing";
    assert.equal(api.currentTheme().id,"space-opera");
    assert.equal(prefs.theme,"disabled.missing");
  } finally {
    Object.assign(prefs,saved);
  }
});
