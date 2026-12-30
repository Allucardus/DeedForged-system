// One world setting controls new purchases. A saved checkout keeps its
// original budget if the GM changes the setting while a build is resuming.
export const DEFAULT_COINS = 40;

export function startingCoins() {
  const amount = game.settings.get("deedforged", "startingCoins");
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > 999999) {
    throw Error("Ask the GM to set Starting Coins to a whole number from 0 to 999999.");
  }
  return amount;
}

export const shopKey = item => item.type + ":" + item.system.key;
export const priced = price => Number.isSafeInteger(price) && price > 0;

// A draft only holds keys and quantities. Never take prices or item data
// from browser storage. The catalog uses a unique key within each type.
export function quote(cart, catalog, budget) {
  const stock = new Map(catalog.filter(x => ["weapon","armor","gear"].includes(x.type))
    .map(item => [shopKey(item), item]));
  let spent = 0;
  const lines = [];
  for (const [key, quantity] of Object.entries(cart)) {
    const item = stock.get(key);
    if (!item || !priced(item.system.price) || item.name === "Unarmed")
      throw Error("An item is unavailable. Clear the cart and choose equipment again.");
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 9999)
      throw Error("Choose between 1 and 9999 of each item.");
    const cost = item.system.price * quantity;
    lines.push({key, quantity, cost, item});
    spent += cost;
  }
  return {lines, spent, remaining: budget - spent};
}

export function checkout(hero, catalog) {
  const budget = startingCoins();
  if (hero.budget !== budget) throw Error("Starting Coins changed. Reopen the builder to review the new budget.");
  const {remaining, lines} = quote(hero.cart, catalog, budget);
  if (remaining < 0) throw Error("Sell equipment to stay within your starting budget.");
  return {budget, remaining, cart: Object.fromEntries(lines.map(x => [x.key, x.quantity]))};
}

export async function deliverEquipment(actor, order, catalog) {
  const {remaining, lines} = quote(order.cart, catalog, order.budget);
  if (remaining < 0 || remaining !== order.remaining)
    throw Error("Equipment prices changed during checkout. Ask the GM to review the saved build.");

  // Foundry can save the items before the final actor update succeeds.
  // On retry, skip only this order's deliveries, never the hero's own gear.
  const delivered = () => new Set(actor.items.map(x => x.flags?.deedforged?.starterPurchase));
  const existing = delivered();
  const purchases = [];
  for (const {key, quantity, item} of lines) {
    // Supplies stack. Weapons and armor need independent equip controls.
    const stack = item.type === "gear";
    for (let i = 0; i < (stack ? 1 : quantity); i++) {
      const id = key + "/" + i;
      if (existing.has(id)) continue;
      const data = foundry.utils.deepClone(item);
      delete data._id;
      data.system.quantity = stack ? quantity : 1;
      data.system.equipped = false;
      data.flags = {deedforged:{starterPurchase:id}};
      purchases.push(data);
    }
  }
  if (purchases.length) {
    await actor.createEmbeddedDocuments("Item", purchases);
    const saved = delivered();
    if (purchases.some(x => !saved.has(x.flags.deedforged.starterPurchase)))
      throw Error("Some equipment was not saved. Reopen the starter build to finish.");
  }
}
