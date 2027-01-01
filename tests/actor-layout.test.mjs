import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("The actor sheet preloads each partial it uses", () => {
  // A misspelled path can go unnoticed until a player opens the first sheet.
  const layout = read("templates/actor.hbs");
  const script = read("scripts/sheets.mjs");
  const registry = script.match(/templates:\s*\[([^\]]+)\]/)?.[1];
  assert.ok(registry, "Missing actor template list");
  const loaded = [...registry.matchAll(/"(systems\/deedforged\/templates\/actor\/[^"]+\.hbs)"/g)].map(m => m[1]);
  const used = [...layout.matchAll(/{{>\s*"([^"]+)"\s*}}/g)].map(m => m[1]);
  assert.ok(used.length);
  assert.deepEqual(loaded.sort(), used.sort());
  for (const path of used) assert.ok(read(path.replace(/^systems\/deedforged\//, "")).trim(), path);
});

test("All nine tabs remain available with Play as the initial view", () => {
  const buttons = read("templates/actor/navigation.hbs");
  const tabs = [...buttons.matchAll(/data-df-nav="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(tabs.sort(), ["advancement","combat","companions","craft","identity","inventory","notes","powers","skills"]);
  assert.match(read("templates/actor/tabs/play.hbs"), /<section data-df-tab="combat">/);
});

test("Sheet layout styles follow the shared controls", () => {
  const {styles} = JSON.parse(read("system.json"));
  const base = styles.indexOf("styles/deedforged.css");
  assert.ok(base >= 0 && styles.indexOf("styles/character-sheet.css") > base);
  assert.match(read("styles/character-sheet.css"), /\.df-actor-layout/);
});

import {wireSidebar, railRows, markUpdate, injuryText, defenseView, turnLabel} from "../scripts/sheet-sidebar.mjs";

test("Attribute and movement edits respect their separate caps and document paths", () => {
  assert.deepEqual(markUpdate("AGI","900"), {"system.stats.AGI.marks":900});
  assert.deepEqual(markUpdate("MOV",55), {"system.movement.marks":55});
  for (const invalid of ["",null,-1,56,1.5]) assert.throws(() => markUpdate("MOV",invalid));
  assert.throws(() => markUpdate("AGI",901));
  assert.throws(() => markUpdate("unknown",0));
  const [stat, speed] = railRows([{rank:2,stage:25,stageMax:50}],{stage:0,stageMax:8},5);
  assert.equal(stat.percent,50);
  assert.equal(speed.die,"5 ft.");
  assert.equal(speed.percent,0);
});

test("Injury penalties appear only when they affect the character", () => {
  assert.deepEqual([10,8,7,3,0].map(value => injuryText({value,max:10})),
    ["","","1 die removed","2 dice removed","No actions"]);
});

test("Defense distinguishes an unrolled check from a zero score", () => {
  assert.equal(defenseView(null,false,1).state,"Outside combat");
  assert.equal(defenseView(null,true,1).state,"Not rolled");
  assert.equal(defenseView({score:null},true,1).state,"Base CR");
  const rolled = defenseView({score:0,domain:"mh",label:"Resolve"},true,0);
  assert.equal(rolled.state,"CR 1");
  assert.equal(rolled.label,"Mental · Resolve");
  assert.match(rolled.help,/Reaction spent/);
});

test("Play visibly distinguishes waiting and active turns", () => {
  assert.equal(turnLabel(null,false),"Outside combat");
  assert.equal(turnLabel({round:2},false),"Waiting · Round 2");
  assert.equal(turnLabel({round:2},true),"Your turn · Round 2");
  assert.ok(read("templates/actor/tabs/play.hbs").includes('data-action="endTurn" {{#unless activeTurn}}disabled{{/unless}}'));
});

test("Sidebar remembers the local user's choice across sheet renders", t => {
  const stored = new Map();
  const old = Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  t.after(() => {
    if (old) Object.defineProperty(globalThis,"localStorage",old);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
    getItem:key=>stored.get(key), setItem:(key,value)=>stored.set(key,value)
  }});
  function render(user) {
    const button = {dataset:{},setAttribute(k,v){this[k]=v},addEventListener(k,fn){this[k]=fn}};
    wireSidebar({querySelector:()=>button,classList:{toggle(){}}},user);
    return button;
  }
  const first = render("a");
  first.click();
  assert.equal(render("a")["aria-expanded"],"false");
  assert.equal(render("b")["aria-expanded"],"true");
});
