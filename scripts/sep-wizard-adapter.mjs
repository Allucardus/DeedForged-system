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
export function quoteCart(cart,stock,config){const selections={},cashCart={};for(const [key,quantity] of Object.entries(cart??{})){const match=key.match(/^(sep|coins):(.+)$/);if(!match)throw Error('Previous coin cart needs review. Clear it and choose starting equipment.');(match[1]==='sep'?selections:cashCart)[match[2]]=quantity;}const q=N.quoteSEP({...config,selections,cashCart,catalog:stock});return {...q,remaining:q.budget-q.spent,lines:q.lines.map(l=>({...l,quantity:l.qty,cost:l.qty*(l.mode==='sep'?l.item.system.sepCost:l.item.system.price)})),selections,cashCart};}
export function makeOrder(actor,hero,stock){const config=settings(actor),q=quoteCart(hero.cart,stock,config);return {version:2,orderId:'starter-'+actor.id,config,selections:q.selections,cashCart:q.cashCart,coins:q.coins};}
export async function deliverSEP(actor,order,stock){if(!actor.isOwner&&!game.user.isGM)throw Error('Actor ownership required.');const current=settings(actor);if(JSON.stringify(current)!==JSON.stringify(order.config))throw Error('Starting resource settings changed; GM review required.');return N.finalizeSEP(actor,{...current,orderId:order.orderId,selections:order.selections,cashCart:order.cashCart},stock,{validatedOwner:true});}
