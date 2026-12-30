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
