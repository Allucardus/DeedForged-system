import test from "node:test";import assert from "node:assert/strict";import * as R from "../scripts/rules.mjs";
test("Natural trained matching dice grant bonus successes without modifying faces",()=>{
 const d=(r,value,label="")=>({...R.die(r,label),value});
 assert.equal(R.evaluate([d(1,4)],3).critical,false);
 const a=R.evaluate([d(1,2),d(2,2),d(1,2),d(3,5),d(4,5)],11,-1);assert.equal(a.criticalBoost,3);assert.equal(a.successes,3);assert.ok(a.faces.some(v=>v.forcedCritical));
 const b=R.evaluate([d(1,2),d(2,2),d(3,3)],3);assert.equal(b.criticalBoost,1);assert.equal(b.successes,2);
 assert.equal(R.evaluate([d(0,4),d(1,4),d(1,4,"Equipment d4")],3).critical,false);
 assert.equal(R.evaluate([d(1,1),d(1,1)],4,0,{allowCritical:false}).critical,false);
 assert.equal(R.evaluate([d(1,1),d(1,2)],4,1).critical,false);
 assert.equal(R.criticalBudget(2,4,3),2);assert.equal(R.criticalBudget(1,2,3),1);
});
test("Novice one-shot allocation limits",()=>{assert(R.validateStarterBonus([20,20],[0]));assert(R.validateStarterBonus([15],[25]));assert.throws(()=>R.validateStarterBonus([21],[0]));assert.throws(()=>R.validateStarterBonus([20],[25]));assert.throws(()=>R.validateStarterBonus([0],[26]));assert.throws(()=>R.validateStarterBonus([-1],[0]));assert.throws(()=>R.validateStarterBonus([1.5],[]));});
