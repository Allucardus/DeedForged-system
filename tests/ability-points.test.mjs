import test from "node:test";import assert from "node:assert/strict";
import * as A from "../scripts/ability-points.mjs";import * as C from "../scripts/charge-rules.mjs";import * as K from "../scripts/concentration-rules.mjs";
const actor={type:"character",system:{advance:true}},power={type:"ability",system:{kind:"physical",marks:60,allowed:"RADH",baseRange:10,props:{R:1,H:2}}};
test("reusable allocations are independent per activation, validated and capped",()=>{
 const opt={allowed:"RADH"};assert.equal(A.pointsFor(power),3);
 assert.deepEqual(A.validateAllocation(actor,power,{A:3},opt),{R:0,A:3,D:0,H:0,V:0});
 assert.deepEqual(A.validateAllocation(actor,power,{R:1,H:2},opt),{R:1,A:0,D:0,H:2,V:0});
 assert.throws(()=>A.validateAllocation(actor,power,{H:4},opt));assert.throws(()=>A.validateAllocation(actor,power,{R:-1},opt));assert.throws(()=>A.validateAllocation(actor,power,{P:1},opt));assert.throws(()=>A.validateAllocation(actor,power,{H:1},{...opt,mastery:true}));
 assert.equal(A.normalAbilityRange(power),5);assert.equal(A.normalAbilityRange({...power,system:{...power.system,tags:"inherent-range"}}),10);
});
test("custom separated squares and discounted templates",()=>{
 assert.equal(A.areaPlan({points:2,cells:["0,0","0,5"]}).distinct,2);
 assert.throws(()=>A.areaPlan({points:1,cells:["0,0","0,5"]}));
 assert.throws(()=>A.areaPlan({points:3,shape:"cone"}));
 assert.equal(A.areaPlan({points:4,shape:"burst"}).label,"20-ft-diameter burst");
 assert.equal(A.areaPlan({points:4,shape:"cone"}).area,true);
});
test("late Effort cannot buy Duration or modify first-round sustained plan",()=>{
 const c=C.beginCharge({id:"c",combat:"x",round:1,itemId:"i",stat:"REA",minimum:1,boosts:["D"],ph:7,mh:7,allocation:{D:1}});
 assert.throws(()=>C.addChargeBoost(c,{id:"x",round:2},"D",3));
 const n=C.addChargeBoost(c,{id:"x",round:2},"H",3);
 assert.deepEqual(C.firstRoundBoosts(n),["D"]);assert.deepEqual(n.boosts,["D","H"]);
 assert.throws(()=>C.validateCharge({...n,pending:[{}]},{id:"x",round:2},{},1));
 assert.equal(C.eligibleCharge({...power,system:{...power.system,tags:"conc-disrupt-magic-mh-0"}}),false);
});
test("concentration wards and pressure bounded, no stacking; domains match",()=>{
 assert.equal(K.concentrationCR({ward:99}),2);assert.equal(K.concentrationCR({pressure:2,modifier:2,ward:1}),4);
 assert.equal(K.concentrationCR({pressure:99}),5);assert.equal(K.chargeDomain({system:{rollSkill:"Arcana"}}),"magic");
 assert.equal(K.wardBonus([{system:{tags:"conc-ward-mh"}},{system:{tags:"conc-ward-magic"}}],"mh","magic"),1);
 assert.deepEqual(K.intervention({system:{tags:"conc-disrupt-magic-mh-2 ranged"}}),{kind:"disrupt",scope:"magic",track:"mh",modifier:2});
});
