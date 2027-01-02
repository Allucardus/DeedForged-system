import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../scripts/engine.mjs";
import * as R from "../scripts/rules.mjs";
import * as UR from "../scripts/unified-runtime.mjs";
import * as WP from "../scripts/weapon-points.mjs";
import * as AP from "../scripts/ability-points.mjs";
import * as SP from "../scripts/specialization-points.mjs";
import * as GR from "../scripts/growth-status.mjs";
import * as NR from "../scripts/next-rules.mjs";
import {companionCheckPool,advanceProfile} from "../scripts/companion-profile.mjs";
const item=(name,type,marks,system={})=>({id:name,name,type,system:{marks,...system}});
const hero=()=>{const base=item("Survival","skill",30,{training:{version:1,size:1,quantity:1}}),spec=item("Tracking","specialization",10,{parent:"Survival",training:{version:1,size:1,quantity:0}}),other=item("Foraging","specialization",100,{parent:"Survival"}),a={type:"character",system:{advance:true,stats:{AWA:{marks:75},AGI:{marks:75}},guard:{armor:"clothing"}},items:[base,spec,other]};for(const i of a.items)i.parent=a;return {a,base,spec,other}};
const sides=pool=>pool.map(d=>d.sides);
test("Awareness d6 + Survival 2d4: a novice Tracking specialization keeps the whole parent pool",()=>{
 const {a,base,spec}=hero(),before=structuredClone(spec.system);
 assert.deepEqual(sides(E.poolFor(a,"AWA",base)),[6,4,4]);
 for(const [key,expected] of [["S",[6,6,6]],["N",[6,4,4,4]]]){
  assert.deepEqual(sides(E.poolFor(a,"AWA",spec,null,{specialization:{[key]:1}})),expected);
 }
 assert.deepEqual(sides(E.poolFor(a,"AWA",spec)),[6,6,6]);
 assert.deepEqual(sides(E.poolFor(a,"AWA",spec,null,{specialization:{}})),[6,4,4]);
 assert.deepEqual(spec.system,before);
 assert.equal(UR.skillState(a,spec).skill,base);
 assert.equal(UR.migrationPatch(a,spec,{}),null);
});
test("earned rank is the only budget; no banking or stacking other specializations",async()=>{
 const {a,base,spec}=hero();
 for(const bad of [{T:1},{T:1,N:1},{T:-1},{S:1.5},{T:"1"},{H:1},[1],{N:5}])assert.throws(()=>E.poolFor(a,"AWA",spec,null,{specialization:bad}));
 assert.throws(()=>E.poolFor(a,"AWA",base,null,{specialization:{S:1}}),/earned rank/);
 assert.deepEqual(GR.itemGrowth(a,spec),{pending:0,choices:[],specializationPoints:1});
 await assert.rejects(NR.chooseSkillPool(spec,1,2),/reusable points/);
 spec.system.marks=0;assert.deepEqual(sides(E.poolFor(a,"AWA",spec)),[6,4,4]);
});
test("Effort and equipment remain independent; armor applies after boosts, and the pool caps are enforced",()=>{
 const {a,base,spec}=hero();spec.system.marks=100;
 assert.deepEqual(sides(UR.checkPool(a,"AWA",spec,{steps:{S:1,T:1},gear:{key:"S",name:"Kit"},specialization:{S:1,N:1}})),[8,10,10,10]);
 assert.throws(()=>UR.checkPool(a,"AWA",spec,{steps:{S:2},gear:{key:"S",name:"Kit"},specialization:{S:1}}),/legal dice pool/);
 a.system.guard.armor="medium";assert.deepEqual(sides(E.poolFor(a,"AGI",spec,null,{steps:{T:1},specialization:{S:1}})),[6,6,6]);
 a.system.stats.AWA.marks=375;assert.deepEqual(sides(E.poolFor(a,"AWA",spec,null,{steps:{T:1},specialization:{S:1}})),[10,6,6,6]);
 base.system.marks=100;base.system.training={version:1,size:1,quantity:3};
 assert.throws(()=>E.poolFor(a,"AWA",spec,null,{steps:{N:2},specialization:{N:1}}),/legal dice pool/);
 assert.equal(E.poolFor(a,"AWA",spec,null,{steps:{N:2}}).length,8);
});
test("ordinary powers and defenses use the same rules; weapon specialties never buy dice",()=>{
 const {a,base,spec}=hero();
 const power=item("Find quarry","ability",10,{kind:"utility",rollSkill:"Survival"});
 assert.deepEqual(sides(E.poolFor(a,"AWA",power,null,{skill:spec,specialization:{N:1}})),[6,4,4,4]);
 assert.deepEqual(sides(E.defenseDicePool(a,{stat:"AWA",item:spec},false,{S:1})),[6,6,6]);
 const melee=item("Melee Combat","skill",30,{training:{version:1,size:1,quantity:1}}),weaponSpec=item("Swordsmanship","specialization",100,{parent:"Melee Combat"});a.items.push(melee,weaponSpec);
 assert.equal(SP.pointsFor(weaponSpec),0);
 assert.deepEqual(sides(E.poolFor(a,"AWA",weaponSpec)),[6,4,4]);
 assert.throws(()=>E.poolFor(a,"AWA",weaponSpec,null,{specialization:{N:1}}));
 assert.equal(R.rank(weaponSpec.system.marks),4);
});
test("companion specializations take their parent pool and preserve obsolete training while Marks grow",()=>{
 const {base,spec}=hero(),p={stats:{AWA:75},skills:[{name:base.name,...base.system},{name:spec.name,...spec.system}],abilities:[]};
 assert.deepEqual(sides(companionCheckPool(p,"AWA",p.skills[1],{},{N:1})),[6,4,4,4]);
 const q=advanceProfile(p,{stat:"AWA",skill:1,cost:2});
 assert.equal(q.skills[1].marks,12);assert.equal(q.skills[0].marks,31);
 assert.deepEqual(q.skills[1].training,p.skills[1].training);
});


test("specialization budgets cannot buy Attribute boosts; ordinary Effort still can",()=>{
 const {a,base,spec}=hero();spec.system.marks=100;
 assert.deepEqual(SP.KEYS,["S","N"]);
 assert.doesNotMatch(E.specializationFields(),/name="sp_T"/);
 assert.throws(()=>E.specializationChoice({specMode:"manual",sp_T:"1"},spec),/cannot boost the Attribute/);
 assert.deepEqual(sides(E.poolFor(a,"AWA",spec,null,{specialization:{T:0,S:1}})),[6,6,6]);
 // At the Skill cap, unused points can buy new Skill dice but never step the Attribute.
 base.system.marks=100;base.system.training={version:1,size:4,quantity:0};
 assert.deepEqual(sides(E.poolFor(a,"AWA",spec)),[6,10,10,10,10,10]);
 assert.deepEqual(sides(E.poolFor(a,"AWA",spec,null,{steps:{T:1},specialization:{N:1}})),[8,10,10]);
 for(const weapon of [{type:"weapon",system:{kind:"physical",tags:""}}]){
  assert.throws(()=>WP.validate(weapon,1,{T:1}),/Invalid effect allocation/);
 }
 assert.throws(()=>AP.validateAllocation(a,{type:"ability",system:{kind:"utility",marks:10}},{T:1}),/Invalid Ability Point allocation/);
 assert.throws(()=>E.defenseDicePool(a,{stat:"AWA",item:spec},false,{T:1}),/cannot boost the Attribute/);
 const p={stats:{AWA:75},skills:[{name:base.name,...base.system},{name:spec.name,...spec.system}],abilities:[]};
 assert.throws(()=>companionCheckPool(p,"AWA",p.skills[1],{},{T:1}),/cannot boost the Attribute/);
});
