import assert from "node:assert/strict";
import test from "node:test";
import {loadItemCatalog} from "../scripts/item-catalog.mjs";

function fixture() {
  const packs = new Map();
  function add(id, types) {
    const docs = types.map(type => ({
      _id: type, type, name: type, img: "icon.svg", system: {key: type}, folder: "pack-only",
      toObject(source) {
        assert.equal(source, true);
        const {toObject, ...data} = this;
        return structuredClone(data);
      }
    }));
    packs.set("deedforged." + id, {docs, index: {size: docs.length}, getDocuments: async () => docs});
  }
  add("skills", ["skill", "specialization"]);
  add("powers", ["ability"]);
  add("items", ["weapon", "gear", "armor", "project", "mode"]);
  return packs;
}

test("returns independent Item creation data from all system packs", async () => {
  const packs = fixture();
  const source = packs.get("deedforged.powers").docs[0];
  source.name = "Pack-only power";
  const items = await loadItemCatalog(packs);
  assert.equal(items.length, 8);
  const power = items.find(i => i.type === "ability");
  assert.deepEqual(power, {name: source.name, img: source.img, system: source.system, type: source.type});
  power.system.marks = 10;
  assert.equal(source.system.marks, undefined);
});

for (const [reason, change] of Object.entries({
  missing: packs => packs.delete("deedforged.items"),
  denied: (_, pack) => { pack.getDocuments = async () => { throw Error("denied"); }; },
  empty: (_, pack) => { pack.docs.length = 0; },
  partial: (_, pack) => { pack.index.size++; },
  duplicate: (_, pack) => pack.docs.push(pack.docs[0]),
  invalid: (_, pack) => { delete pack.docs[0].system.key; }
})) {
  test(reason + " pack rejects without mixing or falling back", async () => {
    const packs = fixture();
    change(packs, packs.get("deedforged.skills"));
    await assert.rejects(loadItemCatalog(packs), /could not load its Item compendiums/);
  });
}

test("unavailable collection fails with an actionable message", async()=>{await assert.rejects(loadItemCatalog(undefined), /Item compendiums are unavailable/);});
