import {assertNativeAdventure} from "./native-adventure-fixture.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {createRequire} from "node:module";
import {mkdtemp, cp, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
const require=createRequire(import.meta.url);
const {ClassicLevel}=require(process.env.DEEDFORGED_CLASSIC_LEVEL || "classic-level");
test("Native starter adventures include private GM secrets, public openings and all four keyed room descriptions",async()=>{
 const temp=await mkdtemp(join(tmpdir(),"deedforged-stories-"));
 const p=join(temp,"starter-adventures");
 await cp(fileURLToPath(new URL("../packs/starter-adventures",import.meta.url)),p,{recursive:true});
 const db=new ClassicLevel(p,{valueEncoding:"json"});
 try{
  await db.open();
  for(const [k,id] of [["silent","61a541cdb2ba334a"],["museum","f191bae12edd3c61"]]){
   const a=await db.get("!adventures!"+id);
   const src=JSON.parse(await fs.readFile(new URL("../data/"+k+"-starter-adventure.json",import.meta.url),"utf8"));
   assertNativeAdventure(a,src);
   const [gm,pl]=a.journal;
   assert.equal(gm.ownership.default,0);assert.equal(pl.ownership.default,2);
   assert.ok(gm.pages.some(p=>p.name.includes("What really happened")));
   assert.ok(gm.pages.some(p=>p.name.includes("Secrets and clues")));
   assert.ok(gm.pages.some(p=>p.name==="Opening scene • read aloud"));
   assert.ok(pl.pages.some(p=>p.name==="Opening scene"));
   assert.ok(pl.pages.every(p=>!p.name.includes("Secrets")&&!p.text.content.includes("The true chain of events")));
   assert.equal(a.scenes.length,4);assert.equal(a.actors.filter(x=>x.type==="character").length,6);
   for(const sc of a.scenes){
    const page=gm.pages.find(x=>x._id===sc.journalEntryPage);
    assert.ok(page);
    for(const heading of ["Read aloud","Room layout and entrances","What is happening","Leaving the room"])assert.ok(page.text.content.includes(heading));
   }
  }
 } finally{await db.close();await rm(temp,{recursive:true,force:true});}
});
