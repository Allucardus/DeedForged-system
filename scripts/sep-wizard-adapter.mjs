// Thin bridge between Jack's existing shop and the new pure quote contract.
import * as N from './next-rules.mjs';
export function settings(actor){
 const level=game.settings.get('deedforged','resourceLevel')||'standard',rate=game.settings.get('deedforged','sepRate')??5,genre=game.settings.get('deedforged','genre')||'fantasy',party=game.settings.get('deedforged','sepParty')??{};
 const id=actor?.id;
 if(party.version===1&&party.members.includes(id)){
  const override=party.budgets[id];return {level:party.level,rate:party.rate,genre:party.genre,override,budget:override,protectedSEP:party.protectedSEP,sharedSEP:party.grants[id],party:true};
 }
 if(!party.version&&game.actors?.filter?.(a=>a.type==="character"&&!a.system.starterChosen&&!a.system.sepReceipt?.completed)?.length>1)throw Error("GM: allocate the shared party SEP budget before starting character creation (System Settings > Import Content > Starting party resources).");
 if(party.version===1)throw Error('GM: this hero is not included in the starting party resource plan.');
 // A solo campaign has exactly one participant. Require group configuration
 // before shared checkout in a multiplayer world.
 return {level,rate,genre,override:null,budget:N.resourceBudget(level),protectedSEP:Math.ceil(N.resourceBudget(level)/2),sharedSEP:Math.floor(N.resourceBudget(level)/2),party:false};
}
// The same item may be bought with both currencies. Keep the two lines
// separate so selling one always refunds the correct currency.
export function quoteCart(cart, stock, config) {
  const selections = {}, cashCart = {};
  for (const [key, quantity] of Object.entries(cart ?? {})) {
    const match = key.match(/^(sep|coins):(.+)$/);
    if (!match || match[2] === "__proto__") throw Error("Clear the old cart and choose starting equipment again.");
    const target = match[1] === "sep" ? selections : cashCart;
    target[match[2]] = quantity;
  }

  const quote = N.quoteSEP({...config, selections, cashCart, catalog: stock});
  const remaining = quote.budget - quote.spent;
  const lines = quote.lines.map(line => ({
    ...line,
    quantity: line.qty,
    cost: line.qty * (line.mode === "sep" ? line.item.system.sepCost : line.item.system.price)
  }));
  // Coin purchases have already claimed some of the unspent SEP. Only
  // whole points can go back toward a new SEP purchase.
  return {...quote, remaining, spendable: Math.floor(quote.coins / quote.rate),
    cashSpent: remaining * quote.rate - quote.coins, lines, selections, cashCart};
}

// Keep this snapshot in the open window only. It never sets prices or budgets.
export function reviewKey(quote) {
  const lines = quote.lines.map(l => [l.mode, l.key, l.quantity, l.cost]);
  return JSON.stringify([quote.genre, quote.budget, quote.rate, quote.coins, lines]);
}

export function makeOrder(actor, hero, stock) {
  const config = settings(actor);
  const q = quoteCart(hero.cart, stock, config);
  if (hero.sepReview != null && hero.sepReview !== reviewKey(q)) {
    throw Error("Starting resources changed. Reopen the wizard and review Equipment before applying.");
  }
  return {version:2, orderId:"starter-"+actor.id, config, selections:q.selections, cashCart:q.cashCart, coins:q.coins};
}

export async function deliverSEP(actor, order, stock) {
  if (!actor.isOwner && !game.user.isGM) throw Error("Actor ownership required.");
  const current = settings(actor);
  if (Object.keys(current).some(key => current[key] !== order.config?.[key])) {
    throw Error("Starting resource settings changed. Ask the GM to review this order.");
  }
  return N.finalizeSEP(actor, {...current, orderId:order.orderId,
    selections:order.selections, cashCart:order.cashCart}, stock, {validatedOwner:true});
}
