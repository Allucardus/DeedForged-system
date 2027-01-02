import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../scripts/mechanical-tags.mjs";
import {STOCK_REQUIREMENTS} from "../scripts/stock-tag-rules.mjs";
import {readStockItems,readPackRows} from "./pack-fixtures.mjs";
import {identityFor} from "../scripts/starter-plan.mjs";
import {traitCategories} from "../scripts/character-goals.mjs";
import {advancementAllowed} from "../scripts/next-rules.mjs";
const req=(all="",any="",none="")=>({version:1,all,any,none});
const power=(all,any,none)=>({type:"ability",system:{traitRequirements:req(all,any,none)}});
const char=(name,tags,legacy=false)=>({traitState:{version:1,active:legacy?[]:[name],legacy:legacy?[name]:[]},traitBindings:{version:1,entries:[{id:"Item.ref",name,tags}]}});
test("different custom names qualify for the same tag, not for unrelated shape powers",()=>{
 const attack=power("natural-weapon"),shape=power("shapeshifting");
 for(const [name,tags] of [["Retractable Claws",["natural-weapon","claws"]],["Horns",["natural-weapon","horns"]],["Sharp Teeth",["natural-weapon","bite"]]]){
  assert.equal(T.itemTraitAccess(char(name,tags),attack).learn,true);
  assert.equal(T.itemTraitAccess(char(name,tags),shape).learn,false);
 }
 assert.equal(T.itemTraitAccess(char("Moonbound",["shapeshifting"]),shape).learn,true);
 assert.equal(T.itemTraitAccess(char("Natural Weapons",[]),attack).learn,false);
});
test("all/any/exclusion, deduplication and namespaced extension",()=>{
 const a=char("Bioengineered",["natural-weapon","setting:bio-tech","claws"]);
 assert.deepEqual(T.parseTags("Natural-Weapon, natural-weapon, setting:bio-tech"),["natural-weapon","setting:bio-tech"]);
 assert.equal(T.itemTraitAccess(a,power("natural-weapon","bite,claws","horns")).learn,true);
 assert.equal(T.itemTraitAccess(a,power("natural-weapon","bite,claws","claws")).learn,false);
 assert.equal(T.itemTraitAccess(a,power("natural-weapon,shapeshifting")).learn,false);
 assert.throws(()=>T.parseTags("bad tag"));
 assert.equal(T.itemTraitAccess(a,power("bad tag")).learn,false);
});
test("legacy traits preserve use and prevent learning and advancement",()=>{
 const a=char("Moonbound",["shapeshifting"],true),p=power("shapeshifting");
 assert.deepEqual(T.itemTraitAccess(a,p,true),{learn:false,advance:false,use:true});
 assert.deepEqual(T.itemTraitAccess(a,p,false),{learn:false,advance:false,use:false});
 assert.equal(advancementAllowed({system:a,items:[]},p),false);
});
test("character creation binds real reference tags; source rename doesn't alter saved access",()=>{
 const ancestry={type:"ancestry",name:"Catfolk",uuid:"Item.cat",system:{}};
 const trait={type:"originTrait",name:"Retractable Claws",uuid:"Item.claw",system:{originUuids:["Item.cat"],mechanicalTags:"natural-weapon,claws"}};
 const hero={ancestry:"Catfolk",background:"",traits:[trait.name],custom:[]};
 const s=identityFor(hero,[ancestry,trait]);
 assert.equal(T.itemTraitAccess(s,power("natural-weapon")).learn,true);
 trait.name="Feline Talons";assert.equal(T.itemTraitAccess(s,power("natural-weapon")).learn,true);
 assert.throws(()=>identityFor(hero,[ancestry,{...trait,name:"Retractable Claws",uuid:"Item.2",system:{...trait.system,mechanicalTags:"shapeshifting"}},{...trait,name:"Retractable Claws"}]),/Same-name/);
});
test("approved source validation rejects forged tags and wrong ancestry",()=>{
 const ancestry={type:"ancestry",name:"Catfolk",uuid:"Item.cat",system:{}};
 const trait={type:"originTrait",name:"Claws",uuid:"Item.claws",system:{originUuids:["Item.cat"],mechanicalTags:"natural-weapon"}};
 T.registerTraitSources([ancestry,trait]);
 const s=identityFor({ancestry:"Catfolk",background:"",traits:["Claws"],custom:[]},[ancestry,trait]);
 assert.doesNotThrow(()=>T.validateBindings(s,traitCategories));
 s.traitBindings.entries[0].tags=["shapeshifting"];assert.throws(()=>T.validateBindings(s,traitCategories),/approved reference/);
});
test("stock form gate migration, all 183 audited powers and all 133 gated keys",async()=>{
 const catalog=await readStockItems(),talents=(await readPackRows("attribute-talents")).filter(([k])=>k.startsWith("!items!")).map(([,v])=>v);
 assert.equal(catalog.filter(i=>i.type==="ability").length,183);
 const all=[...catalog,...talents],origins=(await readPackRows("origin-traits")).filter(([k])=>k.startsWith("!items!")).map(([,v])=>v);
 assert.equal(origins.length,56);
 const defined=new Set(origins.flatMap(t=>T.parseTags(t.system.mechanicalTags)));
 for(const [key,rule] of Object.entries(STOCK_REQUIREMENTS)){
  const item=all.find(i=>i.type+":"+i.system.key===key);assert.ok(item,key);assert.equal(item.system.traitRequirements.version,1,key);
  const r=T.tagRequirements(item);assert.ok([...r.all,...r.any,...r.none].every(t=>defined.has(t)),key);
 }
 assert.equal(Object.keys(STOCK_REQUIREMENTS).length,133);
 for(const n of ["Beast Shape","Shapechanging","Transformation","Borrowed Features","Tiny Shape","Giant Reach","Skyborne Form"]){
  const p=catalog.find(i=>i.name===n);assert.deepEqual(T.tagRequirements(p).all,["shapeshifting"],n);
 }
 const beast=catalog.find(i=>i.name==="Beast Shape");assert.equal(beast.system.originTrait,"");
 const old={...beast,system:{...beast.system,traitRequirements:{},originTrait:"Natural Weapons"}};
 const natural={originTrait1:"Natural Weapons"};
 assert.deepEqual(T.itemTraitAccess(natural,old,true),{learn:false,advance:false,use:true});
 assert.equal(T.itemTraitAccess(natural,old).learn,false);
 assert.equal(T.itemTraitAccess({originTrait1:"Shapeshifting"},beast).learn,true);
});

test("old learned copies respect their own original prerequisite, never grant new access",()=>{
 const stock={type:"ability",system:{key:"tumble"}};
 assert.ok(STOCK_REQUIREMENTS["ability:tumble"]);
 assert.deepEqual(T.itemTraitAccess({},stock,true),{learn:false,advance:false,use:true});
 assert.deepEqual(T.itemTraitAccess({},stock,false),{learn:false,advance:false,use:false});
 const gated={...stock,system:{...stock.system,originTrait:"Old Acrobatics"}};
 assert.deepEqual(T.itemTraitAccess({},gated,true),{learn:false,advance:false,use:false});
 assert.deepEqual(T.itemTraitAccess({originTrait1:"Old Acrobatics"},gated,true),{learn:false,advance:false,use:true});
});
test("deleted or hidden source references do not qualify after browser refresh",()=>{
 const origin={type:"ancestry",name:"Catfolk",uuid:"Item.cat",system:{}};
 const trait={type:"originTrait",name:"Claws",uuid:"Item.claws",system:{originUuids:[origin.uuid],mechanicalTags:"natural-weapon"}};
 const s=identityFor({ancestry:"Catfolk",background:"",traits:["Claws"],custom:[]},[origin,trait]);
 T.registerTraitSources([origin,trait]);
 assert.doesNotThrow(()=>T.validateBindings(s,traitCategories));
 T.registerTraitSources([origin]);
 assert.throws(()=>T.validateBindings(s,traitCategories),/GM approval/);
 assert.equal(T.itemTraitAccess(s,power("natural-weapon")).learn,true,"saved character snapshots remain valid");
});
test("shipped pregenerated grants retain learned use and growth without weakening the stock catalog",async()=>{
 let count=0;
 const review=(actor,item)=>{
  if(!STOCK_REQUIREMENTS[item.type+":"+item.system?.key])return;
  assert.deepEqual(item.system.traitRequirements,req(),actor.name+" / "+item.name);
  assert.deepEqual(T.itemTraitAccess(actor.system,item,true),{learn:true,advance:true,use:true},actor.name+" / "+item.name);
  assert.throws(()=>T.validateStockRequirement(item),/Only the GM/);
  count++;
 };
 for(const pack of ["starter-adventures","scaling-adventures"]){
  for(const [k,v] of await readPackRows(pack))if(k.startsWith("!adventures!"))for(const actor of v.actors)for(const item of actor.items)review(actor,item);
 }
 const heroes=await readPackRows("reedwater-heroes"),actors=new Map(heroes.filter(([k])=>k.startsWith("!actors!")).map(([k,v])=>[k.slice(8),v]));
 for(const [k,item] of heroes)if(k.startsWith("!actors.items!"))review(actors.get(k.slice(14).split(".")[0]),item);
 assert.equal(count,20);
});
