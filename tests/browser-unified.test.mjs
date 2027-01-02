import test from "node:test";
import assert from "node:assert/strict";
import {browserEntries,actorState} from "../scripts/compendium-browser.mjs";
import {acquisitionIssue} from "../scripts/engine.mjs";

const item=(type,name,system={})=>({type,name,system:{key:name,marks:0,...system}});
const daggers=item("specialization","Daggers",{parent:"Melee Combat"});
const actor=(items=[],active=[],legacy=[])=>({type:"character",items,system:{
  starterChosen:true,traitState:{version:1,active,legacy}
}});

test("Powers list their governing skill separately from prerequisites",()=>{
  const power=item("ability","Frost",{rollSkill:"Arcana",prerequisite:"Lore",prereqRank:1,baseRange:10});
  const [entry]=browserEntries([power]);
  assert.equal(entry.v["Governing skill"],"Arcana");
  assert.match(entry.v.Requires,/Lore/);
  assert.equal(entry.v.Range,"5 ft");
  assert.match(entry.search,/arcana/);
  assert.equal(power.system.baseRange,10);
});
test("Custom powers without skills and companion bonds are distinct",()=>{
  const [missing,bond]=browserEntries([item("ability","Custom",{catalog:"Custom power"}),item("ability","Bond",{kind:"bond"})]);
  assert.equal(missing.v["Governing skill"],"GM assignment needed");
  assert.equal(bond.v["Governing skill"],"—");
});
test("Weapon Points and Skill Specialization Points have separate filters",()=>{
  const [wp,skill,weapon]=browserEntries([daggers,item("specialization","Herbalism",{parent:"Medicine"}),item("weapon","Dagger",{thrownRange:20})]);
  assert.equal(wp.v.Grants,"Weapon Points");
  assert.equal(skill.v.Grants,"Specialization Points");
  assert.equal(weapon.v.Specialization,"Daggers");
  assert.match(weapon.search,/thrown weapons/);
});
test("Browser agrees with the engine at the training threshold and while the parent is Legacy",()=>{
  const entries=browserEntries([daggers]);
  for(const [marks,legacy,blocked] of [[29,false,true],[30,false,false],[30,true,true]]){
    const hero=actor([item("skill","Melee Combat",{marks,originTrait:legacy?"Fighter":""})],[],["Fighter"]);
    const reason=actorState(hero,entries).issue(entries[0]);
    assert.equal(reason,acquisitionIssue(hero,daggers));
    assert.equal(!!reason,blocked);
  }
});
test("An owned Legacy power remains visible but cannot grant a new copy",()=>{
  const power=item("ability","Watch",{originTrait:"Alertness"});
  const entries=browserEntries([power]);
  const state=actorState(actor([power],[],["Alertness"]),entries);
  assert.ok(state.owned.has(0));
  assert.match(state.issue(entries[0]),/Requires origin trait/);
});
test("Campaign traits distinguish a Legacy entry, an open fifth slot and a full roster",()=>{
  const entry=browserEntries([{...item("originTrait","Alertness",{category:"universal"}),uuid:"Item.test"}])[0];
  const reason=(n,legacy=[])=>actorState(actor([],Array.from({length:n},(_,j)=>"Trait "+j),legacy),[entry]).issue(entry);
  assert.match(reason(4,["Alertness"]),/reactivate/);
  assert.equal(reason(4),"");
  assert.match(reason(8),/eight/);
});
