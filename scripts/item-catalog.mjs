// The engine expects plain Item creation data, never a live pack document or its ID.
export const ITEM_PACKS = Object.freeze({
  "deedforged.skills": ["skill", "specialization"],
  "deedforged.powers": ["ability"],
  "deedforged.items": ["armor", "gear", "mode", "project", "weapon"]
});

async function readPack(collection, id, types) {
  const pack = collection.get(id);
  if (!pack) throw new Error("Missing or inaccessible compendium: " + id);
  const docs = await pack.getDocuments();
  if (!Array.isArray(docs) || !docs.length || (pack.index?.size > 0 && docs.length !== pack.index.size)) {
    throw new Error("Empty or incomplete pack: " + id);
  }

  const seen = new Set();
  const missing = new Set(types);
  const entries = docs.map(doc => {
    const {name, type, img, system} = doc.toObject(true);
    if (!types.includes(type) || typeof name !== "string" || !name.trim() || typeof system?.key !== "string" || !system.key.trim()) {
      throw new Error("Invalid item in " + id + ": " + doc.id);
    }
    const key = type + ":" + system.key;
    if (seen.has(key)) throw new Error("Duplicate " + key + " in " + id);
    seen.add(key);
    missing.delete(type);
    return {name, type, img, system};
  });
  if (missing.size) throw new Error(id + " missing types: " + [...missing].join(", "));
  return entries;
}

// The three native Item compendiums are the sole stock item source.
export async function loadItemCatalog(collection) {
  if (!collection?.get) throw new Error("Deedforged Item compendiums are unavailable. Check that the system is installed and the three Item packs are visible, then reload Foundry.");
  try {
    const groups = await Promise.all(Object.entries(ITEM_PACKS).map(
      ([id, types]) => readPack(collection, id, types)
    ));
    const items = groups.flat();
    items.sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
    console.info("Deedforged | Loaded " + items.length + " items from system compendiums.");
    return items;
  } catch (error) {
    throw new Error("Deedforged could not load its Item compendiums: " + (error?.message ?? String(error)) + ". Check pack permissions or reinstall the complete system; no substitute catalog was used.", {cause: error});
  }
}
