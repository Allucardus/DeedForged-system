import test from "node:test";import assert from "node:assert/strict";
import {POINT_EFFECTS,resetPointPools,spendEffect,authorizeExtraHeal} from "../scripts/point-rules.mjs";
import {pointPools} from "../scripts/point-pools.mjs";
import {healingState,nextHealing,canHeal} from "../scripts/rules.mjs";
import {withAcquisitionLock} from "../scripts/acquisition-lock.mjs";
test("downtime resets both pools exactly once, keeps claims and Defy limits",()=>{
 const p=pointPools({size:4,player:7,gm:1,claimed:["event"],defied:["hero:round"],epoch:1},"horror");
 const q=resetPointPools(p,"downtime","rest-at-inn","Inn");
 assert.deepEqual([q.player,q.gm,q.epoch],[4,4,2]);assert.deepEqual(q.claimed,["event"]);assert.deepEqual(q.defied,["hero:round"]);
 assert.throws(()=>resetPointPools(q,"downtime","rest-at-inn","Inn"),/already/);
 assert.throws(()=>spendEffect(q,{id:"x",effect:"insight",epoch:1,reason:"clue"}),/expired/);
});
test("fixed costs, one effect per action, no Helping Hand, no duplicate spending",()=>{
 const p=pointPools({size:4},"fantasy"),q=spendEffect(p,{id:"a",effect:"unbreakable",epoch:0,context:"strike1",reason:"hit"});
 assert.equal(q.player,2);assert.equal(q.gm,4);assert.equal(Object.keys(POINT_EFFECTS).length,14);assert.ok(!Object.values(POINT_EFFECTS).some(x=>x.name==="Helping Hand"));
 assert.throws(()=>spendEffect(q,{id:"a",effect:"insight",epoch:0,reason:"clue"}),/already/);
 assert.throws(()=>spendEffect(q,{id:"b",effect:"surge",epoch:0,context:"strike1",reason:"boost"}),/already/);
 assert.equal(spendEffect(q,{id:"b",effect:"lair",epoch:0,reason:"lair"}).gm,2);
});
test("Dramatic Recovery is one extra attempt after two failures; success still closes slot",()=>{
 let s=healingState(null,"abc");assert.throws(()=>authorizeExtraHeal(s));s=nextHealing(nextHealing(s,false),false);assert.ok(!canHeal(s));
 s=authorizeExtraHeal(s);assert.ok(canHeal(s));assert.throws(()=>authorizeExtraHeal(s));assert.equal(healingState(s,"abc").extra,true);
 s=nextHealing(s,false);assert.equal(s.attempts,3);assert.ok(!canHeal(s));assert.equal(healingState(s,"next").attempts,0);
 assert.throws(()=>authorizeExtraHeal({key:"abc",attempts:2,success:true}));
});
test("actor-specific acquisition queue rechecks duplicates and survives a rejection",async()=>{
 const a={uuid:"Actor.one"},b={uuid:"Actor.two"},items=[];let unblock;const gate=new Promise(r=>unblock=r);
 const first=withAcquisitionLock(a,"skill","Combat",async()=>{await gate;items.push("one")});
 const second=withAcquisitionLock(a,"skill","combat",async()=>{if(items.includes("one"))throw Error("already learned");items.push("duplicate")});
 await withAcquisitionLock(b,"skill","Combat",async()=>items.push("two"));assert.deepEqual(items,["two"]);unblock();await first;await assert.rejects(second,/already learned/);
 await withAcquisitionLock(a,"skill","combat",async()=>items.push("later"));assert.deepEqual(items,["two","one","later"]);
});
