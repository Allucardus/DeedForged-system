// The actor condition tracker is authoritative. The HUD is a synchronized
// projection of it, and manual HUD changes update the tracker in turn.
export const CONDITIONS={
 prone:{name:"Prone",img:"icons/svg/falling.svg",text:"Crawl at double movement cost. Spend one action to stand.",track:"ph"},
 restrained:{name:"Restrained",img:"icons/svg/net.svg",text:"No voluntary movement. One action, suitable stat + skill, CR 3 success to escape.",track:"ph"},
 disarmed:{name:"Disarmed",img:"icons/svg/sword.svg",text:"Held weapon drops; armed attacks unavailable until one Interact retrieves it.",track:"ph"},
 impaired:{name:"Impaired",img:"icons/svg/downgrade.svg",text:"Remove one die from the affected track; at least one remains.",track:"ph"},
 staggered:{name:"Staggered",img:"icons/svg/daze.svg",text:"Lose one action next turn.",track:"ph"},
 distracted:{name:"Distracted",img:"icons/svg/daze.svg",text:"Narrative distraction only unless a specific power sets a penalty.",track:"mh"},
 obscured:{name:"Obscured / blinded",img:"icons/svg/blind.svg",text:"Visually aimed active checks have +1 CR; impossible sight-only checks need another approach.",track:"ph"},
 frightened:{name:"Frightened",img:"icons/svg/terror.svg",text:"Remove one mental die; does not stack with mental Impaired.",track:"mh"},
 poisoned:{name:"Poisoned",img:"icons/svg/poison.svg",text:"GM sets hazard check, duration, fixed Harm if relevant, and remedy; no automatic repeating attack.",track:"ph"},
 burning:{name:"Burning",img:"icons/svg/fire.svg",text:"GM sets hazard check, duration, fixed Harm if relevant, and remedy; no automatic repeating attack.",track:"ph"}
};
export const statusId=k=>"df-"+k;
export function registerConditions(config){
 const additions=Object.entries(CONDITIONS).sort((a,b)=>a[1].name.localeCompare(b[1].name)).map(([k,v],n)=>({id:statusId(k),name:v.name,img:v.img,description:v.text,hud:true,order:100+n,statuses:[statusId(k)]}));
 const old=config.statusEffects??{};
 // Keep Foundry special statuses addressable for core/modules, but hide them
 // from Assign Status Effects. Only the ten rules-backed entries are offered.
 if(Array.isArray(old))config.statusEffects=[...old.filter(x=>!additions.some(y=>y.id===x.id)).map(x=>({...x,hud:false})),...additions];
 else {for(const [id,entry] of Object.entries(old))if(!additions.some(x=>x.id===id))old[id]={...entry,hud:false};
 for(const entry of additions)old[entry.id]=entry;config.statusEffects=old;}
}
export const durationLabel=v=>Number(v?.turns)>0?Number(v.turns)+" turn"+(Number(v.turns)===1?"":"s")+" remaining":"Until removed";
export const conditionTitle=(k)=>CONDITIONS[k]?.name??k;
export const conditionRows=(a)=>Object.entries(a?.system?.conditions??{}).filter(([k])=>Object.hasOwn(CONDITIONS,k)).map(([k,v])=>({key:k,name:conditionTitle(k),img:CONDITIONS[k].img,text:CONDITIONS[k].text,duration:durationLabel(v),track:v.track??CONDITIONS[k].track,turns:v.turns})).sort((a,b)=>a.name.localeCompare(b.name));
export const impairment=(c,track)=>Number(!!(c?.impaired&&(!c.impaired.track||c.impaired.track===track)||c?.frightened&&track==="mh"));
export const visualPenalty=(a,visual,auto=false)=>Number(!!(visual||auto&&a.system.conditions?.obscured));
export const proneRate=a=>a.system.conditions?.prone?0.5:1;
export const blockedWeapon=(a,i)=>!!a.system.conditions?.disarmed&&i?.type==="weapon"&&!/\bunarmed\b|\bfist\b|\bkick\b|\bbite\b|\bclaw[s]?\b|\bbeak\b|\btail\b|\bhorn[s]?\b|\bsting\b/i.test((i.name??"")+" "+(i.system?.weaponType??""));
const syncing=new WeakSet();
const keys=effect=>[...(effect?.statuses??effect?._source?.statuses??[])].filter(x=>typeof x==="string"&&x.startsWith("df-")).map(x=>x.slice(3)).filter(k=>Object.hasOwn(CONDITIONS,k));
const actorOf=e=>e?.parent?.system?.conditions!==undefined?e.parent:null;
const active=(a,k)=>Array.from(a.effects??[]).some(e=>!e.disabled&&keys(e).includes(k))||a.statuses?.has?.(statusId(k));
export async function syncConditions(a){
 if(!a?.toggleStatusEffect||!a.isOwner||syncing.has(a))return;
 syncing.add(a);try{for(const k of Object.keys(CONDITIONS)){const want=!!a.system.conditions?.[k];if(want!==!!active(a,k))await a.toggleStatusEffect(statusId(k),{active:want});}}finally{syncing.delete(a)}
}
export async function effectChanged(effect,userId,{removed=false}={}){
 const a=actorOf(effect);if(!a?.isOwner||syncing.has(a)||userId&&userId!==game.user.id)return;
 const patch={};for(const k of keys(effect)){
  const enabled=!removed&&!effect.disabled;
  if(enabled&&!a.system.conditions?.[k])patch["system.conditions."+k]={track:CONDITIONS[k].track,turns:1,source:"token HUD",skipTurn:game.combat?.combatant?.actor?.uuid===a.uuid?a.system.turnKey??"":""};
  if(!enabled&&a.system.conditions?.[k]&&!Array.from(a.effects??[]).some(e=>e.id!==effect.id&&!e.disabled&&keys(e).includes(k)))patch["system.conditions.-="+k]=null;
 }
 if(Object.keys(patch).length)await a.update(patch);
}
export function wireConditionHooks(Hooks,warn){
 const guard=fn=>(...args)=>Promise.resolve(fn(...args)).catch(warn);
 Hooks.on("createActiveEffect",guard((e,o,u)=>effectChanged(e,u)));
 Hooks.on("updateActiveEffect",guard((e,c,o,u)=>effectChanged(e,u)));
 Hooks.on("deleteActiveEffect",guard((e,o,u)=>effectChanged(e,u,{removed:true})));
 // Actor updates also cover automatic paid conditions, cleansing, stand and expiry.
 Hooks.on("updateActor",guard((a,c,o,u)=>{if((!u||u===game.user.id)&&a.isOwner&&(c.system?.conditions!==undefined||Object.keys(c).some(k=>k.startsWith("system.conditions"))))return syncConditions(a);}));
 // Synthetic (unlinked) actor deltas may be updated through the token.
 Hooks.on("updateActorDelta",guard((delta,c,o,u)=>{if(!u||u===game.user.id){const a=delta.syntheticActor??delta.parent?.actor;if(a?.isOwner&&a.system?.conditions)return syncConditions(a);}}));
}
