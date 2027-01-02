import {legacyStockTags,tagRequirements} from "../scripts/mechanical-tags.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {GOALS,UNIVERSAL_TRAITS,makeGoal,appendMilestone} from "../scripts/character-goals.mjs";
import * as I from "../scripts/identity.mjs";
import {identityFor} from "../scripts/starter-plan.mjs";
import {readStockItems} from "./pack-fixtures.mjs";
import * as E from "../scripts/engine.mjs";
const elf={type:"ancestry",name:"Elf",uuid:"a",system:{}},sailor={type:"background",name:"Sailor",uuid:"b",system:{}};
const origins=[elf,sailor,{name:"Keen Sense",type:"originTrait",system:{originUuids:["a"]}},{name:"Seafarer",type:"originTrait",system:{originUuids:["b"]}},
 ...GOALS.flatMap(g=>g.traits.map(name=>({name,type:"originTrait",system:{category:"goal",goalIds:[g.id]}}))),
 ...UNIVERSAL_TRAITS.map(([name])=>({name,type:"originTrait",system:{category:"universal"}}))];
for(const t of origins)if(t.type==="originTrait")t.system.mechanicalTags=legacyStockTags(t.name).join(",");
const hero={ancestry:"Elf",background:"Sailor",goal:{id:"wealth"},traits:["Keen Sense","Seafarer","Entrepreneur","Quick Reflexes"],custom:[],requireIdentity:true};
test("four sources, four slots, no quotas and no free goal traits",()=>{
 const s=identityFor(hero,origins);
 assert.deepEqual(I.originTraits(s).map(x=>x.source),["ancestry","background","goal","universal"]);
 assert.equal(s.personalGoal.title,"Accumulate Wealth");assert.equal(I.traitAllowed(s,"DEAL BROKER"),false);
 assert.throws(()=>identityFor({...hero,traits:["Keen Sense","Seafarer","Entrepreneur"]},origins),/four distinct/);
 assert.throws(()=>identityFor({...hero,traits:[...hero.traits,"Alertness"]},origins),/four/);
 assert.throws(()=>identityFor({...hero,traits:["Keen Sense","Seafarer","Entrepreneur","entrepreneur"]},origins),/distinct/i);
 assert.throws(()=>identityFor({...hero,goal:{id:"protect"}},origins),/origin for/);
 const all=identityFor({...hero,traits:["Quick Reflexes","Martial Training","Field Medicine","Alertness"]},origins);
 assert.equal(I.originTraits(all).every(t=>t.source==="universal"),true);
});
test("all default goal and universal traits have a stock unlock; universal options stay accessible",async()=>{
 const items=await readStockItems(),locked=items.filter(x=>tagRequirements(x)),system=identityFor(hero,origins);
 for(const name of [...GOALS.flatMap(g=>g.traits),...UNIVERSAL_TRAITS.map(x=>x[0])])assert.ok(locked.some(i=>{const r=tagRequirements(i);return [...r.all,...r.any].some(t=>legacyStockTags(name).includes(t));}),name);
 assert.equal(locked.length,79);
 const get=n=>items.find(i=>i.name===n);
 assert.equal(I.traitReason({system},get("Keen Senses")),"");
 assert.equal(I.traitReason({system},get("Commerce")),"");
 assert.match(I.traitReason({system},get("Spiritbinding")),/spirit-communication/);
 assert.equal(I.traitReason({system},get("Flame Bolt")),"");
 assert.equal(I.traitReason({system},get("Swordsmanship")),"");
 const mastery={...get("Dual Wielding"),system:{...get("Dual Wielding").system,marks:30}};
 const item={type:"ability",system:{kind:"physical",masterySkill:"Dual Wielding"}},a={type:"character",system,items:[mastery]};
 assert.equal(E.masteryItem(a,item),mastery);
 a.system={...system,originTrait4:""};
 assert.equal(E.masteryItem(a,item),null);assert.equal(mastery.system.marks,30);
});
test("persistent goals allow repeated meaningful milestones without automatic rewards",()=>{
 const wealth=makeGoal("wealth"),one=appendMilestone(wealth,"Earned a shipping contract"),two=appendMilestone(one,"Bought a warehouse");
 assert.deepEqual(wealth.progress,[]);assert.equal(two.id,wealth.id);assert.deepEqual(two.progress,["Earned a shipping contract","Bought a warehouse"]);
 assert.equal(makeGoal("custom","Restore my home","Build lasting prosperity").title,"Restore my home");
 assert.equal(makeGoal("custom","", "" ),null);
 assert.throws(()=>appendMilestone(wealth," "),/milestone/);
});
