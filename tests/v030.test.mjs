import {readStockItems} from "./pack-fixtures.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as SK from "../scripts/skill-system.mjs";
import * as CN from "../scripts/conditions.mjs";
import * as R from "../scripts/rules.mjs";
import * as D from "../scripts/defense-rules.mjs";
import * as E from "../scripts/engine.mjs";
const json=n=>JSON.parse(fs.readFileSync(new URL("../"+n,import.meta.url)));
test("Exactly 25 nonoverlapping base skills; defense specs unlock from base",async()=>{
 const c=await readStockItems(),base=c.filter(i=>i.type==="skill"),spec=c.filter(i=>i.type==="specialization"),power=c.filter(i=>i.type==="ability");
 assert.deepEqual(base.map(i=>i.name).sort(),[...SK.BASE_SKILLS].sort());assert.equal(base.length,25);
 const names=new Set([...base,...spec].map(i=>i.name.toLowerCase()));assert.ok(power.every(i=>!names.has(i.name.toLowerCase())));
 assert.ok(!c.some(i=>SK.isGeneralCheck(i.name)));
 for(const [n,p] of Object.entries(SK.DEFENSE_SPECIALIZATIONS)){const i=spec.find(x=>x.name===n);assert.equal(i.system.parent,p);assert.equal(i.system.prereqRank,2);}
});
test("Four starter tiers and exact legal property points",()=>{
 assert.deepEqual(SK.START_TIERS.map(t=>[t.name,t.rank,t.marks,t.statMarks]),[["Novice",1,10,0],["Beginner",2,30,25],["Seasoned",3,60,75],["Veteran",4,100,150]]);
 for(const t of SK.START_TIERS){const p={...R.emptyProps(),P:t.rank};assert.ok(SK.validStartProps(p,{allowed:"PQH",kind:"physical"},t.rank));assert.ok(!SK.validStartProps({...p,H:1},{allowed:"PQH",kind:"physical"},t.rank));}
});
test("Optional dice removal and compulsory minimum",()=>{
 const pool=[R.die(0,"stat"),R.die(1,"skill"),R.die(2,"bonus")];
 assert.deepEqual(R.retain(pool,[2],0),[pool[2]]);
 assert.deepEqual(R.retain(pool,[1],1),[pool[1]]);
 assert.throws(()=>R.retain(pool,[1,1],0));assert.throws(()=>R.retain(pool,[],0));assert.throws(()=>R.retain(pool,[0,1,2],1));
});
test("Defense raw face, separate attack modifiers and shield availability",()=>{
 assert.equal(R.defenseScore([{rank:0,value:1},{rank:0,value:3}]),3);
 const d=D.effectiveDefense(3,["AGI","Dodge",""],{area:true});assert.equal(d.score,3);assert.equal(d.attackModifier,1);
 assert.equal(R.evaluate([{rank:1,value:2}],4,2).successes,1);
 assert.equal(R.evaluate([{rank:0,value:3}],4,2).successes,0);
 assert.equal(R.evaluate([{rank:0,value:4}],5,2).successes,1);
 const a={type:"character",system:{},items:[]};assert.ok(!E.defenseChoices(a,"physical").some(x=>x.key==="shield"));
 a.items.push({name:"Shield",type:"armor",system:{tags:"shield",equipped:true}});assert.ok(E.defenseChoices(a,"physical").some(x=>x.key==="shield"));
 assert.equal(D.effectiveDefense(3,["MIG","Shield Block",""],{weapon:true,physical:true}).attackModifier,-1);
 assert.equal(D.effectiveDefense(3,["MIG","Shield Block",""],{area:true}).attackModifier,1);
});
test("Initiative orders primary, second face then persistent random lot",()=>{
 const c=(id,initiative,second,lot)=>({id,initiative,flags:{deedforged:{initiativeTie:{second,lot}}}});
 const rows=[c("a",4,2,9),c("b",6,1,0),c("c",4,3,0),c("d",4,2,10),c("e",null,0,0)];
 assert.deepEqual(rows.sort(SK.initiativeOrder).map(x=>x.id),["b","c","d","a","e"]);
});
test("All ten token HUD conditions and synchronized effects",async()=>{
 const config={statusEffects:{dead:{id:"dead"}}};CN.registerConditions(config);assert.equal(Object.keys(config.statusEffects).length,11);
 assert.deepEqual(Object.keys(CN.CONDITIONS).map(CN.statusId).sort(),Object.keys(config.statusEffects).filter(x=>x!=="dead").sort());
 globalThis.game={user:{id:"gm"},combat:null};
 const a={isOwner:true,uuid:"Actor.1",system:{conditions:{prone:{turns:1}}},effects:[],async toggleStatusEffect(id,{active}){if(active)this.effects.push({id,statuses:new Set([id]),parent:this});else this.effects=this.effects.filter(e=>e.id!==id);},async update(ch){for(const [k,v] of Object.entries(ch)){const n=k.split(".").at(-1);if(n.startsWith("-="))delete this.system.conditions[n.slice(2)];else this.system.conditions[n]=v;}}};
 await CN.syncConditions(a);assert.ok(a.effects.some(e=>e.id==="df-prone"));
 const e={id:"df-frightened",statuses:new Set(["df-frightened"]),parent:a};a.effects.push(e);
 await CN.effectChanged(e,"gm");assert.equal(a.system.conditions.frightened.track,"mh");assert.equal(CN.impairment(a.system.conditions,"mh"),1);assert.equal(CN.impairment(a.system.conditions,"ph"),0);
 a.effects=a.effects.filter(x=>x!==e);await CN.effectChanged(e,"gm",{removed:true});assert.ok(!a.system.conditions.frightened);
 assert.equal(CN.proneRate(a),.5);
});
test("All companion base skills accessible at RP; three native item packs",()=>{
 const skills=SK.companionSkillList([{name:"Athletics",marks:10},{name:"Perception",marks:10}]);assert.equal(skills.length,25);assert.equal(skills.filter(s=>s.marks===0).length,23);
 const m=json("system.json");for(const n of ["skills","powers","items"]){const p=m.packs.find(p=>p.name===n);assert.equal(p.type,"Item");assert.ok(fs.existsSync(new URL("../"+p.path+"/CURRENT",import.meta.url)));}
});
