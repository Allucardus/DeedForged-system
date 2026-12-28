// Foundry v14 targeting adapters. Range arithmetic stays in rules.mjs.
const asDoc=t=>t?.document??t;
const sameActor=(t,a)=>asDoc(t)?.actor?.uuid===a?.uuid||t?.actor?.uuid===a?.uuid;
const tokenId=t=>asDoc(t)?.uuid??null;
const inScene=(t,canvas)=>!!t&&(!asDoc(t).parent?.id||!canvas?.scene?.id||asDoc(t).parent.id===canvas.scene.id);
export const hasTag=(i,tag)=>String(i?.system?.tags??"").toLowerCase().split(/[,;\s]+/).includes(tag);
export function isRangedWeapon(i){
 if(i?.type!=="weapon")return false;
 const s=i.system;
 return hasTag(i,"ranged")||hasTag(i,"long-range")||/bow|crossbow/i.test(s.weaponType||i.name)||s.skill==="Ranged Combat"||/projectile|throw|sling|voice/i.test(s.rangeText??"");
}
export function chooseThrown(i,distances,choice="auto"){
 if(i?.type!=="weapon")return false;
 const s=i.system,canThrow=Number(s.thrownRange)>0;
 if(choice==="thrown"){if(!canThrow)throw Error("This weapon cannot be thrown.");return true;}
 if(isRangedWeapon(i)||!canThrow||choice==="melee")return false;
 // A throwable melee weapon uses its printed melee reach first.
 return distances.some(d=>Number.isFinite(d)&&d>(s.baseRange??5));
}
export function attackLabel({item,thrown=false,ranged=false,normal=5,support=false}){
 if(item?.system?.self)return support?"Self recovery":"Self";
 if(thrown)return "Thrown (ranged)";
 if(ranged)return support?"Ranged recovery":"Ranged";
 if(support)return normal<=5?"Touch recovery":"Recovery reach";
 return normal>5?"Reach melee":item?.system?.kind==="utility"?"Touch / utility":"Melee";
}
// Never silently choose the first of several linked tokens presenting the same
// actor. In combat the current combatant identifies the acting token.
export function sourceToken(a,{canvas=globalThis.canvas,combatant=null}={}){
 if(!canvas)return null;
 const exact=a?.token;
 if(exact&&inScene(exact,canvas))return asDoc(exact);
 const controlled=(canvas.tokens?.controlled??[]).filter(t=>sameActor(t,a)&&inScene(t,canvas));
 const combatToken=combatant?.token??(combatant?.tokenId?canvas.scene?.tokens?.get?.(combatant.tokenId):null);
 if(combatToken&&sameActor(combatToken,a)&&inScene(combatToken,canvas)){
  if(controlled.length&&controlled.every(t=>tokenId(t)!==tokenId(combatToken)))throw Error("Select the active combatant's token to attack.");
  return asDoc(combatToken);
 }
 if(controlled.length===1)return asDoc(controlled[0]);
 if(controlled.length>1)throw Error("Select just one of this actor's tokens as the attacker.");
 const active=(a?.getActiveTokens?.()??[]).filter(t=>inScene(t,canvas));
 if(active.length===1)return asDoc(active[0]);
 if(active.length>1)throw Error("This actor has several tokens. Select the attacking token first.");
 return null;
}
export function feetFactor(units){
 const u=String(units??"").trim().toLowerCase().replace(/\./g,"");
 if(["","ft","ft'","foot","feet","'","′"].includes(u))return 1;
 if(["m","meter","meters","metre","metres"].includes(u))return 1/0.3048;
 if(["yd","yard","yards"].includes(u))return 3;
 if(["km","kilometer","kilometers","kilometre","kilometres"].includes(u))return 1000/0.3048;
 if(["mi","mile","miles"].includes(u))return 5280;
 return null;
}
function points(doc,grid){
 // Grid offsets include elevation in v14. Nearest occupied cell allows
 // large creatures to reach a neighbor of their footprint.
 const offsets=doc.getOccupiedGridSpaceOffsets?.()??[];
 if(offsets.length)return offsets;
 const c=doc.object?.center??doc.center;
 if(c&&Number.isFinite(c.x)&&Number.isFinite(c.y))return [{x:c.x,y:c.y,elevation:Number(doc.elevation??0)}];
 const size=doc.getSize?.();
 if(size&&Number.isFinite(doc.x)&&Number.isFinite(doc.y))return [{x:doc.x+size.width/2,y:doc.y+size.height/2,elevation:Number(doc.elevation??0)}];
 return [];
}
export function distanceBetween(from,to,{canvas=globalThis.canvas}={}){
 try{
  from=asDoc(from);to=asDoc(to);
  if(!canvas?.grid?.measurePath||!inScene(from,canvas)||!inScene(to,canvas))return null;
  if(tokenId(from)&&tokenId(from)===tokenId(to))return 0;
  const factor=feetFactor(canvas.scene?.grid?.units??canvas.grid.units);
  if(factor===null)return null;
  const a=points(from,canvas.grid),b=points(to,canvas.grid);
  if(!a.length||!b.length)return null;
  let nearest=Infinity;
  for(const x of a)for(const y of b){
   const distance=canvas.grid.measurePath([x,y]).distance;
   if(Number.isFinite(distance)&&distance>=0)nearest=Math.min(nearest,distance*factor);
   if(nearest===0)return 0;
  }
  // Don't round the range to whole feet or silently turn a miss into reach.
  return Number.isFinite(nearest)?Math.round(nearest*1e6)/1e6:null;
 }catch{return null;}
}
function threatening(doc,source,selected,opposed){
 const x=Number(source.disposition),y=Number(doc.disposition);
 const explicitOpponents=(x===1&&y===-1)||(x===-1&&y===1);
 // Neutral targets selected for an opposed strike are treated as opponents.
 // Do not infer hostility from another neutral bystander.
 const selectedOpponent=opposed&&selected.has(tokenId(doc))&&!(x!==0&&x===y)&&!(x===1&&y===1);
 return explicitOpponents||selectedOpponent;
}
export function snapshot(a,targets,{canvas=globalThis.canvas,combatant=null,gm=!!globalThis.game?.user?.isGM,opposed=true,self=false}={}){
 const source=self?null:sourceToken(a,{canvas,combatant});
 const ids=targets.map(t=>t.uuid),distances=targets.map(t=>self?0:source?distanceBetween(source,t.token,{canvas}):null);
 const selected=new Set(targets.map(t=>tokenId(t.token)).filter(Boolean));
 let engaged=false;
 if(source){
  const all=new Map();
  for(const t of [...(canvas?.tokens?.placeables??[]),...targets.map(t=>t.token).filter(Boolean)]){
   const doc=asDoc(t),id=tokenId(doc);if(id)all.set(id,doc);
  }
  for(const doc of all.values()){
   if(tokenId(doc)===tokenId(source)||!doc.actor||(!gm&&(doc.hidden||doc.object?.isVisible===false||doc.disposition===-2)))continue;
   if(doc.combatant?.defeated||doc.actor.system?.ph?.value===0||doc.actor.system?.mh?.value===0)continue;
   if(!threatening(doc,source,selected,opposed))continue;
   const d=distanceBetween(source,doc,{canvas});if(d!==null&&d<=5){engaged=true;break;}
  }
  // Some test contracts and off-canvas documents don't supply actor data on
  // the token. Real scene targets do; direct selected opponents still count.
  for(let j=0;j<targets.length&&!engaged;j++){
   const doc=asDoc(targets[j].token);
   if(!doc||(!gm&&(doc.hidden||doc.object?.isVisible===false||doc.disposition===-2))||targets[j].actor?.system?.ph?.value===0||targets[j].actor?.system?.mh?.value===0)continue;
   if(tokenId(doc)!==tokenId(source)&&distances[j]!==null&&distances[j]<=5&&threatening(doc,source,selected,opposed))engaged=true;
  }
 }
 return {sourceUuid:tokenId(source),sourceName:source?.name??a?.name??"",sceneId:canvas?.scene?.id??null,targetIds:ids,distances,engaged:source?engaged:null};
}
export const sameIds=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,j)=>x===b[j]);
export function sameMeasurement(before,after){
 return before.sourceUuid===after.sourceUuid&&before.sceneId===after.sceneId&&sameIds(before.targetIds,after.targetIds)&&sameIds(before.distances,after.distances)&&before.engaged===after.engaged;
}
