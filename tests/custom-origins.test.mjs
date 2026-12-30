import test from "node:test";
import assert from "node:assert/strict";
import {loadBrowserOrigins,browserEntries} from "../scripts/compendium-browser.mjs";
import {identityFor} from "../scripts/starter-plan.mjs";
const doc=(name,type,uuid,links=[])=>({name,type,uuid,visible:true,img:"systems/deedforged/assets/icons/skill/lore.webp",toObject:()=>({system:{description:name,sourceBook:"",originUuids:links}})});
test("world and custom compendium origins use native UUIDs and images without loading hidden or unrelated items",async()=>{
 const stock=doc("Elf","ancestry","Compendium.deedforged.ancestries.Item.elf");
 const sailor=doc("Sailor","background","Item.sailor"),hidden={...doc("Secret","background","Item.secret"),visible:false};
 const custom=doc("Seafarer","originTrait","Compendium.world.origins.Item.seafarer",["Item.sailor"]);
 let fetched=[];
 const packs=new Map([["deedforged.ancestries",{getDocuments:async()=>[stock]}],
 ["world.origins",{documentName:"Item",visible:true,metadata:{label:"Custom origins"},getIndex:async()=>new Map([["trait",{_id:"trait",type:"originTrait"}],["gear",{_id:"gear",type:"gear"}]]),getDocument:async id=>{fetched.push(id);return custom;}}],
 ["world.hidden",{documentName:"Item",visible:false,getIndex:async()=>{throw Error("Should not load");}}]]);
 const origins=await loadBrowserOrigins(packs,[sailor,hidden]);
 assert.deepEqual(fetched,["trait"]);assert.equal(origins.length,3);assert.ok(origins.every(x=>x.img));assert.equal(origins.find(x=>x.name==="Seafarer").location,"Custom origins");
 const entries=browserEntries(origins);assert.deepEqual(entries.find(x=>x.n==="Seafarer").v.Background,["Sailor"]);
 assert.equal(identityFor({ancestry:"Human",background:"Sailor",traits:["Seafarer"],custom:[]},origins).originSource1,"background");
 assert.throws(()=>identityFor({ancestry:"Elf",background:"",traits:["Seafarer"],custom:[]},origins),/Review the origin/);
});
test("same-name origin copies remain distinct references and legitimate linked origin is accepted",async()=>{
 const a=doc("Human","ancestry","Item.human"),b=doc("Scholar","background","Item.scholar");
 const trait1=doc("Lorekeeper","originTrait","Item.one",["Item.human"]),trait2=doc("Lorekeeper","originTrait","Item.two",["Item.scholar"]);
 const origins=await loadBrowserOrigins(new Map(),[a,b,trait1,trait2]);
 assert.equal(origins.length,4);assert.equal(new Set(browserEntries(origins).map(x=>x.key)).size,4);
 const identity=identityFor({ancestry:"Elf",background:"Scholar",traits:["Lorekeeper"],custom:[]},origins);
 assert.equal(identity.originSource1,"background");
});
