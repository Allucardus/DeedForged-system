import * as E from "./engine.mjs";
import * as R from "./rules.mjs";
// Actorless scene marker: the companion remains an Item on its owner.
export async function placeCompanion(a,i){
 E.requireGM();if((i?.type!=="companion"&&!(i?.type==="ability"&&i.system.kind==="bond"&&i.system.companionProfile?.name))||a.system.activeCompanion!==i.id)throw Error("Activate this companion first.");
 if(!canvas.scene)throw Error("Open a scene.");
 const existing=canvas.scene.tokens.find(t=>t.getFlag(E.ID,"companionMarker")?.owner===a.id&&t.getFlag(E.ID,"companionMarker")?.item===i.id);
 if(existing){ui.notifications.info("Companion marker already on this scene.");return;}
 const owner=a.getActiveTokens?.()[0];if(!owner)throw Error("Place the owner's token first.");
 const offset=canvas.grid.size??100;
 await canvas.scene.createEmbeddedDocuments("Token",[{name:i.system.companionProfile?.name??i.name,actorId:null,actorLink:false,x:owner.document.x+offset,y:owner.document.y,width:1,height:1,disposition:1,texture:{src:i.img||"icons/svg/pawprint.svg"},flags:{[E.ID]:{companionMarker:{owner:a.id,item:i.id}}}}]);
 ui.notifications.info("Linked marker placed. GM moves it after the owner's Command → Stride. Do not add a separate combatant.");
}
export function findMarker(a,i){return globalThis.canvas?.scene?.tokens?.find(t=>t.getFlag(E.ID,"companionMarker")?.owner===a.id&&t.getFlag(E.ID,"companionMarker")?.item===i.id);}
const plans=new Map();
function linked(doc){
 const f=doc.getFlag?.(E.ID,"companionMarker");if(!f)return null;
 const a=game.actors.get(f.owner),i=a?.items.get(f.item);
 return {a,i};
}
export function preCompanionMove(doc,m){
 const link=linked(doc);if(!link)return;
 const {a,i}=link;if(!a||!i){ui.notifications.warn("Companion link missing. Remove this marker.");return false;}
 if(!E.combatFor(a)||!["dragging","keyboard"].includes(m.method))return;
 if(!game.user.isGM||!E.activeTurn(a)||a.system.activeCompanion!==i.id){ui.notifications.warn("Companion movement is controlled by the GM during its owner's turn.");return false;}
 const p=i.system.companionMove??{},cost=x=>Number(Math.max(x?.distance??0,x?.cost??0)),distance=cost(m.passed)+cost(m.pending);
 const key=doc.uuid+":"+m.id,previous=plans.get(key);
 if(!Number.isFinite(distance)||p.key!==E.currentTurnKey(a)||distance>(previous?.budget??p.remaining??0)+1e-7){ui.notifications.warn("Command → Stride first; this marker has no sufficient prepaid movement.");return false;}
 if(!previous)plans.set(key,{budget:p.remaining,processed:0,turn:p.key,queue:Promise.resolve()});
}
export function companionMoved(doc,m,_o,user){
 if(user?.id!==game.user.id)return;
 const link=linked(doc),key=doc.uuid+":"+m.id,p=plans.get(key);if(!link||!p)return;
 const {a,i}=link,passed=Math.max(m.passed?.distance??0,m.passed?.cost??0),delta=Math.max(0,passed-p.processed);p.processed=Math.max(p.processed,passed);
 p.queue=p.queue.catch(E.warn).then(async()=>{if(delta&&p.turn===E.currentTurnKey(a))await i.update({"system.companionMove.remaining":Math.max(0,i.system.companionMove.remaining-delta)});});
 if(plans.size>100)plans.delete(plans.keys().next().value);
}
export function rejectCompanionCombatant(c,data){
 const token=c.token??globalThis.canvas?.scene?.tokens?.get(data.tokenId);
 if(token?.getFlag?.(E.ID,"companionMarker")){ui.notifications.warn("Companions share their owner's turn; do not add the marker as a second combatant.");return false;}
}
