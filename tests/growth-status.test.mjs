import test from "node:test";
import assert from "node:assert/strict";
import * as GR from "../scripts/growth-status.mjs";
import * as NR from "../scripts/next-rules.mjs";
import * as U from "../scripts/unified-skill-rules.mjs";
import * as R from "../scripts/rules.mjs";
import {readFileSync} from "node:fs";
const catalog=JSON.parse(readFileSync(new URL("../data/attribute-talents.json",import.meta.url)));
const actor=(marks=0)=>({type:"character",system:{stats:{MIG:{marks}},traitState:{version:1,active:["Martial Training"],legacy:["Arcane Study"]}},items:[]});
const skill=(name,marks,training,originTrait="")=>({id:name,name,type:"skill",system:{marks,training,originTrait}});
test("a meaningful breakthrough exposes only monotonic final Skill pool choices; selection persists and clears",async()=>{
 const a=actor(),i=skill("Arcana",30,U.advanceSkillTraining(1,2,{version:1,size:1,quantity:0}));i.parent=a;i.isOwner=true;i.update=async p=>{i.system.training=p["system.training"];};a.items.push(i);
 assert.equal(GR.itemGrowth(a,i).pending,1);assert.deepEqual(GR.itemGrowth(a,i).choices.map(x=>x.label),["d6","2×d4"]);
 globalThis.game={user:{isGM:false}};await NR.chooseSkillPool(i,1,2);assert.equal(GR.itemGrowth(a,i).pending,0);
 i.system.marks=60;assert.deepEqual(GR.itemGrowth(a,i).choices.map(x=>x.label),["2×d6","3×d4"]);
 await assert.rejects(NR.chooseSkillPool(i,3,1),/cannot be removed/);
});
test("Ability ranks supply reusable points instead of pending permanent selections",()=>{
 const a=actor(),i={type:"ability",name:"Bolt",system:{kind:"physical",marks:30,props:{H:1,P:1},rollSkill:"Arcana"}};
 assert.deepEqual(GR.itemGrowth(a,i,{allowed:"RH"}),{pending:0,choices:[],abilityPoints:2});
 assert.equal(GR.itemGrowth(a,i,{allowed:""}).pending,0);
 a.items.push(skill("Arcana",30,undefined,"Arcane Study"));
 assert.equal(GR.itemGrowth(a,i,{allowed:"RH"}).pending,0);
});
test("Attribute rank 2/4/6 slots, rank 8 mastery, active prerequisites and automatic slot clearing",async()=>{
 const a=actor(900);a.items=[];const slots=GR.talentGrowth(a,catalog);
 assert.equal(slots.find(s=>s.kind==="specialization").open,3);assert.equal(slots.find(s=>s.kind==="mastery").open,1);
 assert.ok(slots.every(s=>s.choices.every(t=>!t.system.originTrait||t.system.originTrait==="Martial Training")));
 globalThis.game={user:{isGM:true}};a.createEmbeddedDocuments=async(_type,items)=>items.map(t=>{const i={...t,id:t.system.key};a.items.push(i);return i;});
 await NR.learnTalent(a,slots.find(s=>s.kind==="mastery").choices[0]);
 assert.equal(GR.talentGrowth(a,catalog).some(s=>s.kind==="mastery"),false);
 await assert.rejects(NR.learnTalent(a,slots.find(s=>s.kind==="mastery").choices[1]),/slot/);
 for(const [m,n] of [[25,0],[75,1],[250,2],[525,3]]){const b=actor(m);assert.equal(GR.talentGrowth(b,catalog).find(s=>s.kind==="specialization")?.open??0,n);}
});
test("Five trained d4s cannot automatically overcome CR 11; RP never matches",()=>{
 const pool=[R.die(1,"Attribute"),...U.skillDice(4,NR.trainingForPool(4,1,4))];
 for(let q=0;q<1024;q++){let k=q;const dice=pool.map(d=>{const value=k%4+1;k>>=2;return {...d,value};});assert.equal(R.evaluate(dice,11).successes,0);}
 assert.equal(R.evaluate([R.die(0),R.die(0)].map(d=>({...d,value:4})),11).critical,false);
});
