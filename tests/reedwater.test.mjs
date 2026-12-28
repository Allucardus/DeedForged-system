import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {planReedwaterRefresh,normalizeJournalHTML,refreshReedwaterJournals} from "../scripts/reedwater.mjs";
const read=n=>fs.readFile(new URL("../data/"+n,import.meta.url),"utf8").then(JSON.parse);
const layout=await read("reedwater-journal-layout.json");
const adv=await read("reedwater-adventure.json");
const ref=(await read("journals.json")).find(j=>j.name.includes("Reedwater"));
const gm=adv.journal[0],player=adv.journal[1];
assert.equal(gm.pages.length,24);assert.equal(player.pages.length,6);
assert.ok(gm.pages.some(p=>p.name.includes("Points and reward")));assert.ok(player.pages.some(p=>p.name.includes("personal goal")));
assert.equal(gm.ownership.default,0);assert.equal(player.ownership.default,2);
const allIds=new Set(adv.journal.flatMap(j=>j.pages.map(p=>"JournalEntry."+j._id+".JournalEntryPage."+p._id)));
const sceneIds=new Set(adv.scenes.map(s=>"Scene."+s._id));
for(const s of adv.scenes)assert.ok(gm.pages.some(p=>p._id===s.journalEntryPage));
for(const j of adv.journal)for(const p of j.pages){
 const h=p.text.content;
 assert.ok(h.includes('df-reedwater-journal'));
 assert.ok(!h.includes('<script')&&!h.includes('onclick='));
 for(const [,uuid] of h.matchAll(/@UUID\[([^\]]+)\]/g)){
  assert.ok(allIds.has(uuid)||sceneIds.has(uuid),uuid);
  if(j===player)assert.ok(!uuid.startsWith("JournalEntry."+gm._id),"Player guide must not link to GM pages");
 }
 for(const [,path] of h.matchAll(/<img src="([^"]+)"/g))await fs.access(new URL("../"+path.replace("systems/deedforged/",""),import.meta.url));
}
for(const p of ref.pages)assert.ok(!p.text.content.includes('@UUID['));
assert.equal(normalizeJournalHTML("<p>one<br />two</p>"),normalizeJournalHTML("<p>one<br>two</p>"));
const legacy=layout.journals.map((j,i)=>({
 name:j.names[0],id:"worldJournal"+i,ownership:structuredClone(adv.journal[i].ownership),
 pages:j.pages.map((p,k)=>({id:"worldPage"+i+"x"+k,name:p.name,type:"text",text:{content:p.previous.replace(/<br>/g,"<br />"),format:1}}))
}));
const scenes=layout.scenes.map((s,i)=>({name:s.name,id:"worldScene"+i}));
legacy[0].pages[2].text.content+="<p>My campaign notes.</p>";
legacy[0].pages[3].name="Custom square";
legacy[0].pages.push({id:"personal",name:"My notes",type:"text",text:{content:"<p>Keep this.</p>"}});
const plan=planReedwaterRefresh(layout,legacy,scenes);
assert.equal(plan.count,24);assert.equal(plan.custom.length,1);assert.equal(plan.missing.length,1);
assert.ok(plan.records[0].updates[0]["text.content"].includes("@UUID[JournalEntry.worldJournal0.JournalEntryPage.worldPage0x1]"));
assert.ok(plan.records[0].updates[0]["text.content"].includes("@UUID[JournalEntry.worldJournal1.JournalEntryPage.worldPage1x0]"));
assert.ok(plan.records[0].updates.some(x=>x["text.content"].includes("@UUID[Scene.worldScene1]")));
assert.ok(plan.records[0].updates.every(x=>x._id!=="personal"));
const original=structuredClone(legacy.map(j=>j.ownership));
globalThis.game={user:{isGM:true},journal:legacy,scenes};
globalThis.foundry={utils:{getRoute:p=>"/prefix/"+p},applications:{api:{DialogV2:{confirm:async()=>true}}}};
globalThis.ui={notifications:{info:()=>{}}};
globalThis.fetch=async path=>{assert.equal(path,"/prefix/systems/deedforged/data/reedwater-journal-layout.json");return {ok:true,json:async()=>layout}};
for(const j of legacy)j.updateEmbeddedDocuments=async(type,updates)=>{
 assert.equal(type,"JournalEntryPage");for(const update of updates){
  const page=j.pages.find(p=>p.id===update._id);page.text.content=update["text.content"];
  page.flags={deedforged:{reedwaterJournalLayout:update["flags.deedforged.reedwaterJournalLayout"]}};
 }
};
const updated=await refreshReedwaterJournals();assert.equal(updated.updated,24);
assert.deepEqual(legacy.map(j=>j.ownership),original);
assert.ok(legacy[0].pages[2].text.content.includes("My campaign notes"));
assert.equal(legacy[0].pages[3].name,"Custom square");
assert.equal(legacy[0].pages.at(-1).text.content,"<p>Keep this.</p>");
assert.equal(planReedwaterRefresh(layout,legacy,scenes).count,0);
globalThis.game.user.isGM=false;
await assert.rejects(refreshReedwaterJournals,/GM only/);
console.log("PASS 26 journal pages, native UUID links, GM privacy, embedded art, safe refresh, preserved edits, and repeat refresh.");

// Test stock v0.1.6 pages, including pre-existing customization.
const styled=layout.journals.map((j,i)=>({
 id:j.id,name:j.names[0],
 pages:j.pages.map(p=>({id:p.id,name:p.name,type:"text",flags:{deedforged:{reedwaterJournalLayout:2}},text:{content:p.previousStyled}}))
}));
const originals=styled.map(j=>structuredClone(j));
const expectedUpdates=layout.journals.flatMap(j=>j.pages).filter(p=>p.content!==p.previousStyled).length;
assert.ok(expectedUpdates>=7);
assert.equal(planReedwaterRefresh(layout,styled,layout.scenes.map(s=>({id:s.id,name:s.name}))).count,expectedUpdates);
const modifiedPage=styled[0].pages.find(p=>p.name==="Map 2 • Washed road key");
modifiedPage.text.content+="<p>Custom flood notes.</p>";
const styledPlan=planReedwaterRefresh(layout,styled,layout.scenes.map(s=>({id:s.id,name:s.name})));
assert.equal(styledPlan.count,expectedUpdates-1);
assert.ok(styledPlan.custom.some(x=>x.includes(modifiedPage.name)));
assert.equal(styled[0].pages.find(p=>p.id===modifiedPage.id).text.content.endsWith("Custom flood notes.</p>"),true);
const {planReedwaterSceneRefresh,refreshReedwaterSceneBoundaries}=await import("../scripts/reedwater.mjs");
const roomScenes=layout.scenes.filter(s=>s.addedWalls.length).map(s=>({
 id:s.id,name:s.name,width:s.width,height:s.height,padding:0,grid:structuredClone(s.grid),
 background:{src:s.background},walls:structuredClone(s.previousWalls),
 tokens:[{name:"Keep me"}]
}));
const wallPlan=planReedwaterSceneRefresh(layout,roomScenes);
assert.equal(wallPlan.records.length,2);
assert.equal(wallPlan.records.reduce((n,r)=>n+r.additions.length,0),11);
for(const rec of wallPlan.records) {
 const bottom=rec.additions.filter(w=>w.c[1]===rec.scene.height&&w.c[3]===rec.scene.height);
 assert.ok(bottom.every(w=>!(w.c[0]<560&&w.c[2]>560)),"South doorway remains open");
}
const changed=structuredClone(roomScenes);
changed[0].walls.push({_id:"extra",c:[320,320,480,320]});
assert.equal(planReedwaterSceneRefresh(layout,changed).custom.length,1);
globalThis.game.user.isGM=true;globalThis.game.scenes=roomScenes;
for(const sc of roomScenes)sc.createEmbeddedDocuments=async(type,adds,options)=>{
 assert.equal(type,"Wall");assert.equal(options.keepId,true);sc.walls.push(...structuredClone(adds));
};
globalThis.fetch=async()=>({ok:true,json:async()=>layout});
const wallResult=await refreshReedwaterSceneBoundaries();
assert.equal(wallResult.updated,2);assert.equal(wallResult.walls,11);
assert.ok(roomScenes.every(s=>s.tokens[0].name==="Keep me"));
assert.equal(planReedwaterSceneRefresh(layout,roomScenes).records.length,0);
assert.equal(planReedwaterSceneRefresh(layout,roomScenes).current.length,2);
globalThis.game.user.isGM=false;await assert.rejects(refreshReedwaterSceneBoundaries,/GM only/);
console.log("PASS 0.1.6 journal migration, custom-page protection, map geometry, 11 perimeter walls, repeat-safe refresh.");

// Upgrade the last illustrated edition without erasing campaign edits.
const v3=layout.journals.map(j=>({id:j.id,name:j.names[0],pages:j.pages.map(p=>({id:p.id,name:p.name,type:"text",flags:{deedforged:{reedwaterJournalLayout:3}},text:{content:p.previousStyled3}}))}));
const v3Scenes=layout.scenes.map(s=>({id:s.id,name:s.name}));
const v3count=layout.journals.flatMap(j=>j.pages).filter(p=>p.content!==p.previousStyled3).length;
assert.equal(planReedwaterRefresh(layout,v3,v3Scenes).count,v3count);
const route=v3[0].pages.find(p=>p.name==="Map 1 • Overview");
route.text.content+="<p>My own ferry schedule.</p>";
const v3plan=planReedwaterRefresh(layout,v3,v3Scenes);
assert.equal(v3plan.count,v3count-1);
assert.ok(v3plan.custom.some(x=>x.includes(route.name)));
assert.ok(route.text.content.endsWith("My own ferry schedule.</p>"));
console.log("PASS 0.1.7 map-text migration; custom ferry schedule preserved.");
