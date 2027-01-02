import test from "node:test";
import assert from "node:assert/strict";
import {skillDisplay,learnedTalents,savePool,trainingChange,syncSkillMarks} from "../scripts/sheet-growth.mjs";
import {itemGrowth} from "../scripts/growth-status.mjs";
import {rank} from "../scripts/rules.mjs";

function hero(marks, size, quantity) {
  const actor = {type:"character",isOwner:true,system:{},items:[]};
  const skill = {type:"skill",name:"Athletics",parent:actor,isOwner:true,
    system:{marks,training:{version:1,size,quantity}},
    async update(patch){ this.system.training = patch["system.training"]; }};
  actor.items.push(skill);
  return {actor,skill,view:()=>skillDisplay(actor,skill,rank(skill.system.marks),itemGrowth(actor,skill))};
}

test("A saved pool displays the dice rolled, including RP and multi-die builds",()=>{
  for (const [marks,size,qty,label] of [[0,0,0,"RP"],[10,1,0,"d4"],[100,1,3,"4d4"],[100,2,2,"3d6"],[100,3,1,"2d8"],[100,4,0,"d10"]]) {
    assert.equal(hero(marks,size,qty).view().die,label);
  }
});

test("The sheet offers only earned choices that keep the previous investment",async()=>{
  const {actor,skill,view} = hero(60,1,1);
  assert.equal(view().die,"2d4");
  assert.deepEqual(view().choices.map(c=>c.label),["2d6","3d4"]);
  await assert.rejects(savePool(actor,skill,"3:1",itemGrowth),/available/);
  await savePool(actor,skill,"2:2",itemGrowth);
  assert.equal(view().die,"2d6");
  assert.deepEqual(view().choices,[]);
  await assert.rejects(savePool(actor,skill,"1:3",itemGrowth),/available/);
});

test("A stale selection cannot spend a rank after a trait becomes Legacy",async()=>{
  const {actor,skill,view} = hero(30,1,0);
  const pick=view().choices[0].value;
  actor.system.traitState={version:1,active:[],legacy:["Scout"]};
  skill.system.originTrait="Scout";
  assert.equal(view().locked,true);
  assert.equal(view().die,"d4");
  await assert.rejects(savePool(actor,skill,pick,itemGrowth),/available/);
});

test("Observers cannot save and weapon specializations display points",async()=>{
  const {actor,skill,view} = hero(30,1,0);
  actor.isOwner=false;
  await assert.rejects(savePool(actor,skill,"2:1",itemGrowth),/owner/);
  skill.type="specialization";
  skill.name="Swordsmanship";
  assert.equal(view().die,"2 WP");
  assert.equal(view().skillPool,undefined);
  skill.name="Climbing";
  assert.equal(view().die,"2 SP");
  assert.equal(view().skillPool,undefined);
  assert.equal(itemGrowth(actor,skill).specializationPoints,2);
  assert.equal(trainingChange(skill,100),null);
});

test("Learned attribute talents remain distinct from Skill specializations",()=>{
  const talent=(name,kind)=>({name,type:"attributeTalent",system:{talentAttribute:"MIG",talentKind:kind}});
  const items=[talent("Vault","mastery"),{type:"specialization"},talent("Balance","specialization")];
  assert.deepEqual(learnedTalents(items).map(x=>[x.name,x.attribute,x.kind]),
    [["Balance","Might","Specialization"],["Vault","Might","Mastery"]]);
  assert.equal(items[0].name,"Vault");
});

test("Manual Insight corrections unlock a d4 at 10 and a choice at 30",()=>{
  const {actor,skill,view}=hero(0,0,0);
  skill.name="Insight";
  skill.system.training={};
  for (const marks of [10,30]) {
    const {training}=trainingChange(skill,marks);
    Object.assign(skill.system,{marks,training});
    assert.equal(view().die,"d4");
    assert.equal(itemGrowth(actor,skill).pending,marks===10?0:1);
  }
  assert.deepEqual(view().choices.map(c=>c.label),["d6","2d4"]);
});

test("A jump preserves trained dice, and only an incompatible reduction needs a reset",()=>{
  const {skill}=hero(60,1,1);
  assert.equal(trainingChange(skill,100).training.quantity,1);
  assert.equal(trainingChange(skill,30).training.quantity,1);
  assert.equal(trainingChange(skill,10).reset,true);
  skill.name="Swordsmanship";
  skill.type="specialization";
  assert.equal(trainingChange(skill,100),null);
  skill.type="ability";
  assert.equal(trainingChange(skill,100),null);
});

test("The pencil editor preserves the d4 on flat and nested 10 to 30 updates",()=>{
  for (const flat of [true,false]) {
    const {actor,skill,view}=hero(10,1,0);
    actor.documentName="Actor";
    skill.name="Insight";
    skill.system.training={};
    const patch=flat?{"system.marks":30}:{system:{marks:"30"}};
    syncSkillMarks(skill,patch);
    skill.system.training=flat?patch["system.training"]:patch.system.training;
    skill.system.marks=30;
    assert.deepEqual(skill.system.training,{version:1,size:1,quantity:0});
    assert.equal(itemGrowth(actor,skill).pending,1);
    assert.deepEqual(view().choices.map(c=>c.label),["d6","2d4"]);
  }
});

test("Training already provided by the engine, same-rank edits and other Items pass through",()=>{
  const {actor,skill}=hero(10,1,0);
  actor.documentName="Actor";
  const explicit={version:1,size:2,quantity:0};
  for (const update of [{system:{marks:30,training:explicit}},{"system.marks":30,"system.training.size":2},
    {"system.marks":29},{name:"Insight"}]) {
    const before=structuredClone(update);
    syncSkillMarks(skill,update);
    assert.deepEqual(update,before);
  }
  for (const item of [{...skill,parent:null},{...skill,type:"ability"},{...skill,type:"specialization",name:"Swordsmanship"},
    {...skill,parent:{documentName:"Actor",type:"creature"}}]) {
    const change={system:{marks:30}};
    syncSkillMarks(item,change);
    assert.deepEqual(change,{system:{marks:30}});
  }
});

test("Only an explicit reset can remove an invested rank",()=>{
  const {actor,skill}=hero(30,2,0);
  actor.documentName="Actor";
  assert.throws(()=>syncSkillMarks(skill,{system:{marks:10}}),/confirm/);
  const reset=trainingChange(skill,10);
  const change={system:{marks:10,training:reset.training}};
  syncSkillMarks(skill,change);
  assert.equal(change.system.training.size,1);
});
