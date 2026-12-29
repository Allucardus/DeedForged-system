// Patch stock creature data once, without overwriting custom ratings, gear, Marks or notes.
import * as E from "./engine.mjs";
let referencePromise;
export function referenceUpdates(){
 if(!referencePromise)referencePromise=fetch(foundry.utils.getRoute("systems/deedforged/data/creature-reference-updates.json")).then(r=>{if(!r.ok)throw Error("Cannot load creature reference update.");return r.json()}).catch(e=>{referencePromise=null;throw e});
 return referencePromise;
}
const itemList=a=>Array.from(a.items??[]);
export function planCreatureReference(a,data){
 if(a.type!=="creature")return null;
 const candidates=data.profiles?.[a.name]??(a.name==="Moundbound Shade"?data.profiles?.["Barrow Wight"]:null)??[],items=itemList(a);
 if(!candidates.length)return null;
 // Require matching stock attack or power; do not identify a creature by name alone.
 const score=p=>p.items.filter(u=>["weapon","ability"].includes(u.type)&&items.some(i=>i.type===u.type&&i.name===u.name&&(!u.fields?.description||[u.fields.description.old,u.fields.description.new].includes(i.system.description??"")))).length;
 const p=candidates.map(x=>({x,score:score(x)})).sort((u,v)=>v.score-u.score)[0];
 if(!p?.score)return null;
 const profile=p.x,actor={},updates=[],creates=[];
 if(a.system.defense===profile.defense.old&&profile.defense.new!==profile.defense.old)actor["system.defense"]=profile.defense.new;
 for(const k of ["resistances","weaknesses"]){
  const old=a.system[k]??{},newRatings={...old};
  for(const [key,value] of Object.entries(profile[k]??{}))if(!Object.hasOwn(old,key))newRatings[key]=value;
  if(Object.keys(newRatings).length!==Object.keys(old).length)actor["system."+k]=newRatings;
 }
 for(const c of profile.items){
  const i=items.find(i=>i.type===c.type&&i.name===c.name);
  if(!i){if(c.create&&a.system.defense===profile.defense.old){const copy=structuredClone(c.create);delete copy._id;creates.push(copy);}continue;}
  const patch={_id:i.id};
  for(const [key,{old,new:next}] of Object.entries(c.fields??{}))if((i.system[key]??"")===old&&next!==old)patch["system."+key]=next;
  if(Object.keys(patch).length>1)updates.push(patch);
 }
 return {actor,updates,creates};
}
export async function migrateCreatureReference(a){
 if(a.type!=="creature"||a.getFlag?.(E.ID,"creatureReferenceVersion")===1)return;
 const data=await referenceUpdates(),plan=planCreatureReference(a,data);
 if(!plan)return;
 if(plan.creates.length)await a.createEmbeddedDocuments("Item",plan.creates);
 if(plan.updates.length)await a.updateEmbeddedDocuments("Item",plan.updates);
 if(Object.keys(plan.actor).length)await a.update(plan.actor);
 await a.setFlag(E.ID,"creatureReferenceVersion",1);
}
