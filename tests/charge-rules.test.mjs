import test from "node:test";import assert from "node:assert/strict";import * as C from "../scripts/charge-rules.mjs";import * as R from "../scripts/rules.mjs";
const c=C.beginCharge({id:"charge",combat:"combat",round:1,itemId:"fire",stat:"REA",skillId:"arcana",minimum:1,boosts:["S","H"],ph:7,mh:7});
const f={chargeId:c.id,itemId:c.itemId,stat:c.stat,skillId:c.skillId,boosts:c.boosts,actions:3,reaction:false};
const combat=round=>({id:"combat",round});
test("one charge, exact escalating payments, third-round expiry and no increased range tax",()=>{
 assert(C.validateCharge(c,combat(1),f,1));assert.throws(()=>C.validateCharge(c,combat(1),f,2));
 assert.throws(()=>C.addChargeBoost(c,combat(1),"H",3));assert.throws(()=>C.addChargeBoost(c,combat(2),"H",1));
 const d=C.addChargeBoost(c,combat(2),"H",2);assert.throws(()=>C.addChargeBoost(d,combat(2),"H",3));
 const e=C.addChargeBoost(d,combat(3),"H",3);assert.deepEqual(e.paid,[3,2,3]);assert.equal(C.spentChargeActions(e),8);assert.equal(C.chargeMarkActions(e),3);
 assert(C.validateCharge(e,combat(3),{...f,boosts:e.boosts,actions:5},1));assert.throws(()=>C.validateCharge(e,combat(2),{...f,boosts:e.boosts,actions:5},1));
 assert(!C.currentCharge(e,combat(4)));assert.throws(()=>C.addChargeBoost(e,combat(4),"H",3));
 assert.throws(()=>C.validateCharge(e,combat(3),{...f,boosts:["H","H","H","S"],actions:5},1));
});
test("only actual decreased health triggers concentration and usual caps persist",()=>{
 assert.deepEqual(C.harmTracks(c,{ph:{value:7},mh:{value:8}}),[]);assert.deepEqual(C.harmTracks(c,{ph:{value:6},mh:{value:6}}),["ph","mh"]);
 assert(C.concentrationBlocked({ph:{value:0},mh:{value:7}},{type:"ability",system:{kind:"physical"}}));
 assert(!C.eligibleCharge({type:"weapon",system:{kind:"physical"}}));assert(!C.eligibleCharge({type:"ability",system:{kind:"defense"}}));
 assert.throws(()=>R.actionBoosts(["H","H","H"],{actions:4,minimum:1,allowed:["H"]}));
 assert.equal(R.actionBoosts(["H","H","H"],{actions:4,minimum:1,allowed:["H"],charged:true}).H,3);
 assert.throws(()=>R.amplify({...R.emptyProps(),H:3},["H","H"],"H",3,1,true,2,true));
});
