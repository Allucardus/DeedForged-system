// Capability tags are independent of labels and the existing weapon/effect tags.
import {STOCK_TRAIT_TAGS,STOCK_TRAIT_IDS,STOCK_REQUIREMENTS} from "./stock-tag-rules.mjs";
const norm=v=>String(v??"").trim().normalize("NFKC").toLowerCase();
const syntax=/^(?:[a-z0-9]+(?:-[a-z0-9]+)*:)?[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function parseTags(value=""){
 const parts=(Array.isArray(value)?value:String(value??"").split(/[,;\n]/)).map(norm).filter(Boolean);
 if(parts.some(t=>t.length>80||!syntax.test(t)))throw Error("Use lowercase kebab-case tags, optionally namespaced (e.g. setting:moon-magic). Separate tags with commas.");
 return [...new Set(parts)].sort();
}
export const CORE_TAGS=Object.freeze([...new Set([...Object.values(STOCK_TRAIT_TAGS).flatMap(parseTags),"claws","horns","bite"])].sort());
const names=new Map(Object.entries(STOCK_TRAIT_TAGS).map(([n,t])=>[norm(n),t]));
export function legacyStockTags(name){return parseTags(names.get(norm(name))??"");}
export function traitTags(doc){
 const s=doc?.system??{};
 if(s.mechanicalTags!==undefined)return parseTags(s.mechanicalTags);
 // Only the specific stock reference IDs are entitled to an old label's tags.
 const id=doc?.uuid?.startsWith("Compendium.deedforged.origin-traits.Item.")?doc.uuid.split(".").at(-1):null;
 return parseTags(STOCK_TRAIT_IDS[id]??"");
}
export function traitNames(system){
 const st=system?.traitState;
 return st?.version===1?{active:st.active??[],legacy:st.legacy??[]}:
 {active:[...new Set([1,2,3,4].map(n=>system?.["originTrait"+n]).filter(Boolean))],legacy:[]};
}
export function bindingsFor(system){
 if(system?.traitBindings?.version===1)return structuredClone(system.traitBindings);
 // Compatibility for existing pre-tag characters. Do not use name inference for
 // any character after its identity has been explicitly bound.
 return {version:1,entries:[...new Set([...traitNames(system).active,...traitNames(system).legacy])].map(name=>({id:"legacy:"+norm(name),name,tags:legacyStockTags(name)}))};
}
export const tagsForTrait=(s,name)=>bindingsFor(s).entries.filter(e=>norm(e.name)===norm(name)).flatMap(e=>parseTags(e.tags));
export function boundTrait(name,docs){
 const choices=docs.map(d=>({id:d.uuid,name,tags:traitTags(d)}));
 if(new Set(choices.map(c=>c.tags.join(","))).size>1)throw Error("Same-name trait entries have different tags: "+name+". Ask the GM to distinguish the entries.");
 return choices[0]??{id:"custom:"+norm(name),name,tags:[]};
}
export function activeTagSets(system){
 const state=traitNames(system), b=bindingsFor(system).entries;
 const collect=ns=>new Set(b.filter(e=>ns.some(n=>norm(n)===norm(e.name))).flatMap(e=>parseTags(e.tags)));
 return {active:collect(state.active),legacy:collect(state.legacy)};
}
export function tagRequirements(item){
 const s=item?.system??{},r=s.traitRequirements;
 if(r?.version===1)return {version:1,all:parseTags(r.all),any:parseTags(r.any),none:parseTags(r.none)};
 const stock=STOCK_REQUIREMENTS[item?.type+":"+s.key];
 if(stock)return {version:1,all:parseTags(stock.requirements.all),any:parseTags(stock.requirements.any),none:parseTags(stock.requirements.none)};
 return null; // pre-tag custom prerequisite, preserve named compatibility
}
export function requirementText(item){
 try{
 const r=tagRequirements(item);
 if(!r)return item?.system?.originTrait?"Legacy named trait: "+item.system.originTrait:"Universal";
 return [r.all.length?"All: "+r.all.join(", "):"",r.any.length?"Any: "+r.any.join(", "):"",r.none.length?"Exclude: "+r.none.join(", "):""].filter(Boolean).join(" · ")||"Universal";
 }catch{return "Invalid mechanical tag requirement (GM review)";}
}
const satisfies=(r,positive,active)=>r.all.every(t=>positive.has(t))&&(!r.any.length||r.any.some(t=>positive.has(t)))&&!r.none.some(t=>active.has(t));
export function itemTraitAccess(system,item,learned=false){
 try{
 const r=tagRequirements(item),s=item?.system??{},state=traitNames(system);
 const named=(n,old=false)=>!norm(n)||[...state.active,...(old?state.legacy:[])].some(t=>norm(t)===norm(n));
 if(!r){const live=named(s.originTrait);return {learn:live,advance:live,use:live||learned&&named(s.originTrait,true)};}
 const {active,legacy}=activeTagSets(system);
 const live=satisfies(r,active,active),retained=satisfies(r,new Set([...active,...legacy]),active);
 // Existing copies of a stock option which was previously permitted remain
 // usable, not learnable or advanceable, until they acquire the new capability.
 const stock=STOCK_REQUIREMENTS[item?.type+":"+s.key];
 const grandfather=learned&&s.traitRequirements?.version!==1&&stock&&named(s.originTrait,true)&&!r.none.some(t=>active.has(t));
 return {learn:live,advance:live,use:live||learned&&(retained||!!grandfather)};
 }catch{return {learn:false,advance:false,use:false};}
}
export function itemDependsOnTrait(system,item,name){
 try{const r=tagRequirements(item);if(!r)return norm(item?.system?.originTrait)===norm(name);
 const tags=tagsForTrait(system,name);return [...r.all,...r.any,...r.none].some(t=>tags.includes(t));}catch{return false;}
}
export function withTraitBinding(system,name,tags){
 const bindings=bindingsFor(system),old=bindings.entries.find(e=>norm(e.name)===norm(name));
 if(old){if(tags!==undefined)old.tags=parseTags(tags);}
 else bindings.entries.push({id:"gm:"+norm(name),name,tags:parseTags(tags??"")});
 return bindings;
}

// Cache verified, visible reference records for synchronous Foundry document hooks.
const sources=new Map(),sourceDocs=new Map();
export function registerTraitSources(docs){
 // A refresh replaces the visible reference snapshot, including removed items.
 sources.clear();sourceDocs.clear();
 for(const d of docs){
  if(!d.uuid)continue;
  sourceDocs.set(d.uuid,d);
  if(d.type==="originTrait")sources.set(d.uuid,d);
 }
}
export function validateBindings(system,categoryCheck){
 const b=system.traitBindings;
 if(b?.version!==1||!Array.isArray(b.entries))throw Error("Invalid trait bindings.");
 const labels=traitNames(system).active;
 if(b.entries.length!==labels.length||new Set(b.entries.map(e=>norm(e.name))).size!==labels.length)throw Error("Select one binding per active trait.");
 for(const e of b.entries){
  if(!labels.some(n=>norm(n)===norm(e.name)))throw Error("Unselected trait binding.");
  const doc=sources.get(e.id),tags=parseTags(e.tags);
  if(doc){const n=[1,2,3,4].find(n=>norm(system["originTrait"+n])===norm(e.name));
   if(norm(doc.name)!==norm(e.name)||tags.join(",")!==traitTags(doc).join(",")||!categoryCheck(doc,system,[...sourceDocs.values()]).includes(system["originSource"+n]))throw Error("Trait tags or origin do not match an approved reference: "+e.name);
  }else if(tags.length||e.id!=="custom:"+norm(e.name))throw Error("New custom trait tags require GM approval.");
 }
}
export async function setTraitTags(actor,name,tags,reason){
 if(!globalThis.game?.user?.isGM||game.combat?.started||!String(reason??"").trim())throw Error("GM approval, outside combat, and a reason are required.");
 const state=traitNames(actor.system);
 if(![...state.active,...state.legacy].some(n=>norm(n)===norm(name)))throw Error("Choose an existing trait.");
 const bindings=withTraitBinding(actor.system,name,tags);
 await actor.update({"system.traitBindings":bindings,"system.traitChangeLog":[...(actor.system.traitChangeLog??[]),{trait:name,to:state.active.some(n=>norm(n)===norm(name))?"active":"legacy",reason:"Tags updated: "+reason,at:Date.now()}]});
 return bindings;
}
export function validateStockRequirement(item){
 const s=item.system??{},stock=STOCK_REQUIREMENTS[item.type+":"+s.key];
 if(stock&&s.traitRequirements?.version===1&&JSON.stringify(tagRequirements(item))!==JSON.stringify(tagRequirements({type:item.type,system:{key:s.key}})))throw Error("Only the GM may override a stock prerequisite.");
}
