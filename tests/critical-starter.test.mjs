import test from "node:test";import assert from "node:assert/strict";import * as R from "../scripts/rules.mjs";
test("Natural trained matching dice adjust the group and grant extra Boosts only once it reaches CR",()=>{
 const d=(r,value,label="")=>({...R.die(r,label),value});
 assert.equal(R.evaluate([d(1,4)],3).critical,false);
 const a=R.evaluate([d(1,2),d(2,2),d(1,2),d(3,5),d(4,5)],11,-1);assert.equal(a.criticalBoost,0);assert.equal(a.successes,0);assert.deepEqual(a.faces.map(x=>x.adjusted),[3,3,3,5,5]);assert.equal(a.matchGroups.length,2);
 const b=R.evaluate([d(1,2),d(2,2),d(3,3)],3);assert.equal(b.criticalBoost,1);assert.equal(b.successes,4);assert.deepEqual(b.faces.map(x=>x.value),[2,2,3]);
 assert.equal(R.evaluate([d(0,4),d(1,4),d(1,4,"Equipment d4")],3).critical,false);
 assert.equal(R.evaluate([d(1,1),d(1,1)],4,0,{allowCritical:false}).critical,false);
 assert.equal(R.evaluate([d(1,1),d(1,2)],4,1).critical,false);
 assert.equal(R.criticalBudget(2,4,3),2);assert.equal(R.criticalBudget(1,2,3),1);
});
test("Matching groups cannot cascade, borrow RP/gear dice, or exceed challenges without sufficient modifier",()=>{
 const d=(r,v,label="")=>({...R.die(r,label),value:v});
 const mixed=R.evaluate([d(1,3),d(1,3),d(2,4),d(2,4),d(0,4),d(1,4,"Equipment d4")],5);
 assert.deepEqual(mixed.faces.map(x=>x.adjusted),[4,4,5,5,3,4]);assert.equal(mixed.successes,3);assert.equal(mixed.criticalBonus,1);
 assert.equal(R.evaluate([d(1,3),d(1,3)],5).minor,true);
 assert.equal(R.evaluate([d(1,3),d(1,3)],5,1).successes,3);
 assert.equal(R.evaluate([d(1,4),d(1,4)],5,-1).successes,0);
 const hard=R.evaluate([d(4,10),d(4,10)],11);assert.equal(hard.successes,3);assert.equal(hard.faces[0].adjusted,11);
 assert.equal(R.defenseScore([d(4,10),d(4,10)]),10);assert.equal(R.defenseCritical([d(4,10),d(4,10)]),true);
});
test("Novice one-shot allocation limits",()=>{assert(R.validateStarterBonus([20,20],[0]));assert(R.validateStarterBonus([15],[25]));assert.throws(()=>R.validateStarterBonus([21],[0]));assert.throws(()=>R.validateStarterBonus([20],[25]));assert.throws(()=>R.validateStarterBonus([0],[26]));assert.throws(()=>R.validateStarterBonus([-1],[0]));assert.throws(()=>R.validateStarterBonus([1.5],[]));});
