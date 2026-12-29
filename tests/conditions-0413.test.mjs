import test from "node:test";import assert from "node:assert/strict";
import {registerConditions,CONDITIONS,conditionRows,durationLabel} from "../scripts/conditions.mjs";
import {panelRows,conditionAnimation} from "../scripts/condition-panel.mjs";
import {planStockNames} from "../scripts/stock-name-migration.mjs";
test("HUD offers exactly alphabetic Deedforged conditions and keeps core IDs hidden",()=>{
 const c={statusEffects:{dead:{id:"dead",hud:true},invisible:{id:"invisible",hud:true}}};registerConditions(c);registerConditions(c);
 const hud=Object.values(c.statusEffects).filter(x=>x.hud===true).sort((a,b)=>a.order-b.order);
 assert.equal(hud.length,Object.keys(CONDITIONS).length);assert.deepEqual(hud.map(x=>x.name),hud.map(x=>x.name).sort());assert.equal(c.statusEffects.dead.hud,false);assert.equal(c.statusEffects.invisible.hud,false);
});
test("Panel describes duration and derived defeat without claiming death",()=>{
 const a={system:{conditions:{restrained:{turns:0},burning:{turns:2}},ph:{value:0},mh:{value:5}}};
 assert.equal(durationLabel({turns:0}),"Until removed");assert.equal(durationLabel({turns:1}),"1 turn remaining");assert.deepEqual(conditionRows(a).map(x=>x.name),["Burning","Restrained"]);
 assert.deepEqual(panelRows(a).map(x=>x.name),["Burning","Downed","Restrained"]);
});
test("Optional condition animations are safe registry entries only",()=>{
 const db={getPathsUnder:()=>["jb2a.fire_burst.orange","jb2a.fire_burst.loop","https://evil.example/a.webm"],entryExists:()=>true};
 assert.equal(conditionAnimation("burning",db),"jb2a.fire_burst.orange");assert.equal(conditionAnimation("restrained",db),"");assert.equal(conditionAnimation("burning",null),"");
});
test("Stock name migration preserves marks and custom labels, skips unrelated records",()=>{
 const a={type:"ability",name:"Second Wind",system:{catalog:"Second Wind",key:"second-wind",marks:30}},b={...a,name:"My breath"},c={...a,system:{key:"custom",catalog:"Second Wind"}};
 const p=planStockNames([],[a,b,c]);assert.deepEqual(p.map(x=>x.patch),[{"system.catalog":"Rally Breath",name:"Rally Breath"},{"system.catalog":"Rally Breath"}]);assert.equal(a.system.marks,30);
});
