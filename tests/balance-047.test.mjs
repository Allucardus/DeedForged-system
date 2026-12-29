import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../scripts/rules.mjs";
import * as SK from "../scripts/skill-system.mjs";
import * as SB from "../scripts/starter-builder.mjs";
import {candidate,healthPatch} from "../scripts/balance-047.mjs";
import * as E from "../scripts/engine.mjs";
const die=(rank,value,label="")=>({...R.die(rank,label),value});
test("Unified RP faces in checks and defense; trained faces stay natural",()=>{
 assert.deepEqual([1,2,3,4].map(v=>R.dieFace(die(0,v))),[0,1,2,3]);
 assert.equal(R.defenseScore([die(0,1)]),0);
 assert.equal(R.strikeCR(3,0),3);
 assert.equal(R.defenseScore([die(0,4),die(1,4)]),4);
 assert.equal(R.evaluate([die(0,4)],4).minor,true);
 assert.equal(R.evaluate([die(0,3)],3,1).successes,1);
 assert.equal(R.evaluate([die(0,4)],3,-1).minor,true);
 const crit=R.evaluate([die(0,3),die(1,2),die(1,2)],3);
 assert.equal(crit.criticalBoost,1);assert.equal(crit.faces[0].adjusted,3);
 assert.equal(R.evaluate([die(0,4),die(0,4)],10).critical,false);
});
test("Health starts at seven, advances independently; trained attribute chosen once",()=>{
 assert.deepEqual([0,1,2,3,4].map(r=>R.healthMaximum(r)),[7,8,9,10,11]);
 assert.deepEqual(SK.START_TIERS.map(t=>t.healthMarks),[0,8,20,35]);
 assert.deepEqual(SK.START_TIERS.map(t=>t.health),[7,8,9,10]);
 const novice=SK.startTier("Novice");
 assert.equal(SK.startingStatMarks(novice,"MIG","MIG"),25);
 assert.equal(SK.startingStatMarks(novice,"MIG","AWA"),0);
 assert.equal(SK.startingStatMarks(novice,"MIG","MIG",75),75);
 const t=SK.startTier("Seasoned"),initial=SK.startingHealth(t,{max:7,value:5},0);
 assert.deepEqual(initial,{marks:20,max:9,value:7});
 assert.deepEqual(SK.startingHealth(t,initial,initial.marks),initial);
 const choices=SK.BASE_SKILLS.slice(0,5),available=choices.map(name=>({name})),raw=Object.fromEntries(choices.map((n,i)=>["skill"+i,n]));
 assert.ok(SB.validateSkills(raw,{existing:[],available}).errors.length);
 assert.equal(SB.validateSkills({...raw,startingStat:"AWA"},{existing:[],available}).errors.length,0);
});
test("Existing actor conversion preserves injury, custom maximum, earned marks and life",()=>{
 assert.deepEqual(healthPatch({ph:{max:10,value:8},mh:{max:10,value:10}},[7,7]),{"system.ph.max":7,"system.ph.value":5,"system.mh.max":7,"system.mh.value":7});
 assert.equal(healthPatch({ph:{max:10,value:1},mh:{max:10,value:10}},[7,7]),null);
 const a={type:"character",name:"Test",system:{ph:{max:11,value:10},mh:{max:10,value:10},healthMarks:{ph:8,mh:0},starterChosen:true,startingTier:"Novice"}};
 const p=candidate(a,[]);assert.deepEqual(p.maxima,[8,7]);assert.equal(p.selectStat,true);
 a.system.ph.max=15;assert.equal(candidate(a,[]),null);
});
test("Mob round reset retains zero reaction; ordinary foes keep one",async()=>{
 let last;const a={type:"creature",system:{guard:{max:0},creatureRole:"Mob"},update:async p=>{last=p}};
 await E.resetRound(a,"x");assert.equal(last["system.action.reaction"],0);
 a.system.creatureRole="Encounter";await E.resetRound(a,"y");assert.equal(last["system.action.reaction"],1);
});
