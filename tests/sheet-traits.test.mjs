import test from "node:test";
import assert from "node:assert/strict";
import {traitPanel, changeTrait, affectedEntries} from "../scripts/sheet-traits.mjs";
import {traitAccess, advancementAllowed} from "../scripts/next-rules.mjs";

const approved = {approved:"on",reason:"Completed apprenticeship"};
function setup(...answers) {
  globalThis.game={user:{isGM:true},combat:null};
  globalThis.foundry={applications:{api:{DialogV2:{wait:async options=>{
    assert.ok(answers.length,"Unexpected dialog");
    const answer=answers.shift();
    return typeof answer==="function" ? answer(options) : answer;
  }}}}};
  return {name:"Test hero",type:"character",items:[
    {name:"Tracking",type:"skill",system:{originTrait:"Hunter",marks:30}},
    {name:"Trace",type:"ability",system:{rollSkill:"Tracking",marks:10}}
  ],system:{starterChosen:true,background:"Ranger",originTrait1:"Hunter",originSource1:"background",
    traitState:{version:1,active:["Hunter"],legacy:["Scout"]}},
    async update(data){for (const [k,v] of Object.entries(data)) this.system[k.slice(7)]=v;}
  };
}

test("Retiring and restoring a trait preserves Marks, source and learned use",async()=>{
  const a=setup(approved,approved);
  assert.deepEqual(affectedEntries(a,"Hunter","legacy"),["Trace","Tracking"]);
  await changeTrait(a,"retire","Hunter");
  assert.deepEqual(traitAccess(a.system,"Hunter",true),{use:true,learn:false,advance:false});
  assert.equal(advancementAllowed(a,a.items[1]),false);
  assert.equal(traitPanel(a).legacy[0].origin,"Ranger");
  assert.equal(a.items[0].system.marks,30);
  await changeTrait(a,"restore","Hunter");
  assert.equal(advancementAllowed(a,a.items[1]),true);
  assert.deepEqual(traitPanel(a).history.map(x=>x.destination),["Active","Legacy"]);
  assert.equal(a.system.traitChangeLog[0].reason,approved.reason);
});

test("Old characters read the four original fields until an approved change",async()=>{
  const a=setup({...approved,trait:"Custom trait"});
  delete a.system.traitState;
  assert.equal(traitPanel(a).active[0].name,"Hunter");
  assert.equal(a.system.traitState,undefined);
  await changeTrait(a,"add");
  assert.deepEqual(a.system.traitState.active,["Hunter","Custom trait"]);
  assert.equal(a.system.originTrait1,"Hunter");
});

test("Missing reasons, approvals and canceled dialogs leave no history",async()=>{
  const a=setup({...approved,reason:"  "},{reason:"test"},null);
  await changeTrait(a,"retire","Hunter");
  assert.deepEqual(a.system.traitState.active,["Hunter"]);
  assert.equal(a.system.traitChangeLog,undefined);
});

test("Only the GM can change traits outside combat or see the history panel",async()=>{
  const a=setup(approved);
  await changeTrait(a,"restore","Scout");
  game.user.isGM=false;
  assert.deepEqual(traitPanel(a).history,[]);
  await assert.rejects(changeTrait(a,"retire","Hunter"),/GM/);
  game.user.isGM=true;game.combat={started:true};
  await assert.rejects(changeTrait(a,"retire","Hunter"),/combat/);
});

test("Capacity, duplicate names, and invalid destinations cannot bypass the rules",async()=>{
  const a=setup({...approved,trait:" hUnTer "},{...approved,trait:"SCOUT"},null);
  await changeTrait(a,"add");
  assert.equal(a.system.traitChangeLog,undefined);
  a.system.traitState.active=Array.from("ABCDEFGH");
  assert.equal(traitPanel(a).full,true);
  await assert.rejects(changeTrait(a,"restore","Scout"),/Legacy/);
  await assert.rejects(changeTrait(a,"retire","Unknown"),/list changed/);
});

test("A stale dialog cannot overwrite another GM's change",async()=>{
  const a=setup(()=>{a.system.traitState.active.push("Alchemist");return approved;});
  await assert.rejects(changeTrait(a,"retire","Hunter"),/Traits changed/);
  assert.deepEqual(a.system.traitState.active,["Hunter","Alchemist"]);
});

test("An unfinished build keeps its starting fields instead of campaign controls",async()=>{
  const a=setup();
  a.system.starterChosen=false;a.system.starterDraft={originSaved:true};
  assert.equal(traitPanel(a).managed,false);
  await assert.rejects(changeTrait(a,"add"),/completed/);
});
