import test from "node:test";
import assert from "node:assert/strict";
import {installThemes} from "../scripts/themes.mjs";

test("Module folders work with delayed responses, inline children and a copied settings menu", async () => {
  const settings = new Map();
  const prefs = {theme:"auto",genre:"pack.west"};
  globalThis.game = {
    modules:new Map([["pack",{active:true}],["disabled",{active:false}]]),
    settings:{settings, get:(_,key)=>prefs[key], register(ns,key,config){
      settings.set(ns+"."+key,{...config,choices:{...config.choices}});
    }}
  };
  globalThis.foundry = {utils:{getRoute:path=>"/table/"+path}};
  const styles = {};
  const host = {dataset:{},style:{setProperty:(k,v)=>styles[k]=v}};
  globalThis.document = {querySelectorAll:()=>[host]};
  const files = {
    night:{id:"fantasy",name:"Night",inherits:"pack.sky",colors:{accent:"#abcdef"}},
    sky:{name:"Sky",inherits:"horror",banner:"assets/landing/home.webp"},
    invalid:{name:"Invalid",colors:{accent:"red"}},
    outside:{name:"Outside",banner:"modules/other/banner.webp"},
    loop:{name:"Loop",inherits:"pack.loop"}
  };
  const calls = [];
  let release;
  const wait = new Promise(resolve=>{release=resolve});
  globalThis.fetch = async url=>{
    calls.push(url);
    const folder = url.split("/").at(-2);
    if (folder === "night") await wait;
    if (folder === "broken") throw new Error("offline");
    if (folder === "syntax") return new Response("{");
    return files[folder] ? Response.json(files[folder]) : new Response("",{status:404});
  };
  globalThis.Hooks = {callAll(hook,api){
    if (hook === "deedforgedRegisterGenres") {
      assert.ok(api.registerGenre({id:"pack.west",name:"West",defaultTheme:"pack.night"}));
      return;
    }
    for (const [mod,folder] of [["disabled","night"],["pack","../x"],["bad.id","x"]])
      assert.equal(api.registerThemeFolder(mod,folder),false);
    for (const folder of [...Object.keys(files),"missing","broken","syntax"])
      assert.ok(api.registerThemeFolder("pack",folder));
    assert.equal(api.registerThemeFolder("pack","night"),false);
    assert.equal(api.registerTheme({id:"pack.night",name:"Duplicate"}),false);
    assert.ok(api.registerTheme({id:"pack.child",name:"Child",inherits:"pack.night"}));
  }};
  const api = {};
  installThemes(api);
  const menu = settings.get("deedforged.theme").choices;
  assert.equal(menu.auto,"Automatic");
  assert.equal(api.currentTheme().id,"fantasy");
  assert.equal(api.registerThemeFolder("pack","late"),false);
  assert.equal(calls.length,8);
  assert.equal(calls[0],"/table/modules/pack/themes/night/theme.json");
  release();
  await api.themesReady;
  assert.deepEqual(Object.keys(menu).filter(k=>k.startsWith("pack.")).sort(),["pack.child","pack.night","pack.sky"]);
  assert.equal(api.currentTheme().id,"pack.night");
  assert.equal(api.getTheme("pack.child").colors.accent,"#abcdef");
  assert.equal(api.getTheme("pack.sky").banner,"assets/landing/home.webp");
  assert.equal(host.dataset.dfTheme,"pack.night");
  assert.equal(styles["--df-theme-banner"],'url("/table/modules/pack/themes/night/banner.webp")');
  prefs.theme="castle";
  assert.equal(api.currentTheme().id,"castle");
});
