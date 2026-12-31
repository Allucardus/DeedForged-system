import {readFileSync} from "node:fs";
import assert from "node:assert/strict";

// Follow the actual entry point, not an arbitrary concatenation of partials.
// A detached or unregistered control must not satisfy a sheet regression check.
export function actorTemplate() {
 const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
 const registry = read("scripts/sheets.mjs").match(/templates:\s*\[([^\]]+)\]/)?.[1];
 assert.ok(registry, "Missing actor partial registry");
 const loaded = new Set([...registry.matchAll(/"(systems\/deedforged\/templates\/actor\/[^\"]+\.hbs)"/g)].map(m => m[1]));
 const expand = (path, ancestors = []) => {
  assert.ok(!ancestors.includes(path), `Circular actor partial: ${path}`);
  return read(path).replace(/{{>\s*"([^\"]+)"\s*}}/g, (_, partial) => {
   assert.ok(loaded.has(partial), `Unregistered actor partial: ${partial}`);
   return expand(partial.replace(/^systems\/deedforged\//, ""), [...ancestors, path]);
  });
 };
 return expand("templates/actor.hbs");
}
