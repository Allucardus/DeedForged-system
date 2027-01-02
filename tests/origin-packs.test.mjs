import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {access,cp,mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const {ClassicLevel}=createRequire(import.meta.url)(process.env.DEEDFORGED_CLASSIC_LEVEL||"classic-level");
import {actorState,browserEntries,loadBrowserOrigins} from "../scripts/compendium-browser.mjs";
import {readStockItems} from "./pack-fixtures.mjs";
const root=new URL("../",import.meta.url);

test("Native origin packs have valid Items and resolve all trait references",async()=>{
 const manifest=JSON.parse(await readFile(new URL("system.json",root),"utf8"));
 const temp=await mkdtemp(join(tmpdir(),"deedforged-origins-"));
 const index=new Map(),traits=[];
 try{
  for(const [name,type,count] of [["ancestries","ancestry",17],["backgrounds","background",16],["origin-traits","originTrait",56]]){
   const pack=manifest.packs.find(p=>p.name===name);
   assert.equal(pack.type,"Item");
   assert.equal(pack.ownership.PLAYER,"OBSERVER");
   assert.ok(Object.hasOwn(manifest.documentTypes.Item,type));
   const dest=join(temp,name);
   await cp(new URL(pack.path,root),dest,{recursive:true});
   const db=new ClassicLevel(dest,{valueEncoding:"json",createIfMissing:false});
   let rows;
   try{rows=await db.iterator().all();}finally{await db.close();}
   const docs=rows.filter(([key])=>key.startsWith("!items!"));
   assert.equal(docs.length,count);
   assert.equal(new Set(docs.map(([,x])=>x.name.toLowerCase())).size,count);
   for(const [key,x] of docs){
    assert.equal(key,"!items!"+x._id);
    assert.match(x._id,/^[a-zA-Z0-9]{16}$/);
    assert.equal(x.type,type);
    assert.ok(x.name&&x.system.description&&x.system.sourceBook);
    assert.ok(x.img.startsWith("systems/deedforged/"));
    await access(new URL(x.img.slice("systems/deedforged/".length),root));
    index.set("Compendium."+manifest.id+"."+name+".Item."+x._id,x);
    if(type==="originTrait")traits.push(x);
   }
  }
  const examples=new Map([["Keen Sense","Elf"],["Seafarer","Sailor"],["Machine Interface","Synthetic"],["Sure Footed","Mountain Guide"]]);
  for(const trait of traits){
   const links=trait.system.originUuids;
   if(trait.system.category==="goal"||trait.system.category==="universal"){assert.equal(links.length,0);continue;}
   assert.ok(links.length>0);
   assert.equal(new Set(links).size,links.length);
   for(const uuid of links)assert.ok(["ancestry","background"].includes(index.get(uuid)?.type),trait.name+" → "+uuid);
  }
  for(const [name,origin] of examples)assert.ok(traits.find(x=>x.name===name)?.system.originUuids.some(id=>index.get(id).name===origin));
 const packs=new Map();
 for(const [uuid,item] of index){
   const id=uuid.split(".").slice(1,3).join(".");
   if(!packs.has(id))packs.set(id,{rows:[],async getDocuments(){return this.rows;}});
   packs.get(id).rows.push({uuid,name:item.name,type:item.type,toObject:()=>structuredClone(item)});
 }
 const stock=await readStockItems(),origins=await loadBrowserOrigins(packs);
 const entries=browserEntries([...stock,...origins]);
 assert.equal(entries.filter(x=>x.reference).length,89);
 assert.equal(new Set(entries.map(x=>x.key)).size,entries.length);
 const find=name=>entries.find(x=>x.reference&&x.n===name);
 const keen=find("Keen Sense"),elf=find("Elf"),sailor=find("Seafarer");
 assert.ok(elf.search.includes("keen sense"));
 assert.deepEqual(keen.v.Ancestry,["Elf"]);
 assert.deepEqual(sailor.v.Background,["Sailor"]);
 assert.equal(elf.v.Source,"Ancestries & Origins");
 const actor={items:[],system:{background:"Sailor"}};
 let state=actorState(actor,entries);
 assert.ok(state.owned.has(find("Human").id));
 assert.ok(state.issue(keen));
 assert.equal(state.issue(sailor),"");
 actor.system.ancestry="Elf";
 assert.equal(actorState(actor,entries).issue(keen),"");
 Object.assign(actor.system,{originTrait1:"Seafarer",originSource1:"background",originTrait2:"Custom",originSource2:"ancestry"});
 state=actorState(actor,entries);
 assert.ok(state.owned.has(sailor.id));
 assert.equal(state.issue(keen),"");
 Object.assign(actor.system,{originTrait3:"Alertness",originSource3:"universal",originTrait4:"Athletic Training",originSource4:"universal"});
 assert.match(actorState(actor,entries).issue(keen),/slots/);
 packs.get("deedforged.ancestries").visible=false;
 assert.equal((await loadBrowserOrigins(packs)).length,72);
 }finally{await rm(temp,{recursive:true,force:true});}
});
