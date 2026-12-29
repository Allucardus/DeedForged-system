import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as R from "../scripts/rules.mjs";
let tests=0;
function test(name,fn){fn();tests++;console.log("PASS",name)}
test("Raw Potential natural face minus one; same CR for all checks",()=>{
 for(let cr=1;cr<=3;cr++){assert.equal(R.evaluate([{...R.die(0),value:4}],cr).successes,1);assert.equal(R.evaluate([{...R.die(0),value:cr}],cr).minor,true)}
 assert.equal(R.evaluate([{...R.die(0),value:4}],4).minor,true);
 assert.equal(R.evaluate([{...R.die(0),value:4}],5).outcome,"Failure");
 assert.equal(R.evaluate([{...R.die(1),value:3}],3).successes,1);
});
test("2 RP at CR3: 7 full, 5 minor, 4 fail out of 16",()=>{const n=[0,0,0];for(let x=1;x<=4;x++)for(let y=1;y<=4;y++){const r=R.evaluate([{rank:0,value:x},{rank:0,value:y}],3);n[r.successes?0:r.minor?1:2]++}assert.deepEqual(n,[7,5,4])});
test("defender wins ties; adjusted defense faces set CR; modifiers are attack-only",()=>{assert.equal(R.defenseScore([{rank:0,value:3}],1),2);assert.equal(R.defenseScore([{rank:0,value:1}]),0);assert.equal(R.defenseScore([{rank:0,value:4},{rank:1,value:3}],1),3);assert.equal(R.strikeCR(3,4),5);assert.equal(R.strikeCR(7,4),7);assert.equal(R.strikeCR(3,null),3)});
test("each die independent; minor never accompanies full",()=>{const r=R.evaluate([{rank:2,value:5},{rank:1,value:3},{rank:0,value:3}],3);assert.equal(r.successes,2);assert.equal(r.minor,false)});
test("injuries by exact fractions, floor one die, incapacity",()=>{assert.equal(R.injury(8,10),0);assert.equal(R.injury(7,10),1);assert.equal(R.injury(4,5),0);assert.equal(R.injury(3,5),1);assert.equal(R.injury(3,10),2);assert.equal(R.injury(0,10),Infinity);assert.equal(R.retainedCount([R.die(0),R.die(4)],2),1);assert.deepEqual(R.defaultRetain([R.die(0),R.die(4)],2),[1]);assert.throws(()=>R.retain([R.die(0),R.die(4)],[0,1],1))});
test("advancement thresholds and movement",()=>{assert.equal(R.rank(9),0);assert.equal(R.rank(10),1);assert.equal(R.rank(30),2);assert.equal(R.rank(60),3);assert.equal(R.rank(100),4);assert.equal(R.rank(24,"stat"),0);assert.equal(R.rank(75,"stat"),2);assert.equal(R.rank(250,"stat"),4);assert.equal(R.rank(55,"movement"),4);assert.equal(R.speed(4),30);assert.equal(R.mark(99,3),100)});
test("P/Q/H advancement and amplification budgets",()=>{assert.equal(R.legalProps({P:1,Q:2}),false);assert.equal(R.legalProps({P:2,Q:2,H:1}),false);assert.equal(R.legalProps({H:1},{damaging:false}),false);assert.deepEqual(R.amplify(R.emptyProps(),["P","Q"],"PQ",3,1,false),{P:1,Q:1,R:0,A:0,D:0,H:0,V:0});assert.throws(()=>R.amplify(R.emptyProps(),["Q"],"PQ",2,1,false));assert.throws(()=>R.amplify({P:0,Q:0,H:4},["H"],"PH",2,1,true));});
test("fixed H and flat armor reduction: minimum one, mental ignores armor",()=>{assert.deepEqual(R.applyPacket({harmBonus:4,guard:3,track:"ph"}),{raw:5,absorbed:3,damage:2,guard:3});assert.deepEqual(R.applyPacket({harmBonus:0,guard:3,track:"ph"}),{raw:1,absorbed:0,damage:1,guard:3});assert.deepEqual(R.applyPacket({harmBonus:2,guard:3,bypass:2}),{raw:3,absorbed:1,damage:2,guard:3});assert.deepEqual(R.applyPacket({harmBonus:4,guard:3,track:"mh"}),{raw:5,absorbed:0,damage:5,guard:3})});
test("one H budget across area and attacker-target per round",()=>{assert(R.validateAllocations([{id:"a",damage:true,bonus:3},{id:"b",damage:true,bonus:1}],4,[]));assert.throws(()=>R.validateAllocations([{id:"a",damage:true,bonus:4},{id:"b",damage:true,bonus:4}],4,[]));assert.throws(()=>R.validateAllocations([{id:"a",damage:true,bonus:1}],4,["a"]));assert.throws(()=>R.validateAllocations([{id:"a",damage:false,bonus:1}],1,[]));assert.equal(R.applyPacket({harmBonus:4}).raw+R.applyPacket({}).raw*2,7)});
test("all actor catalog powers valid; 48 core creatures, 12 expansion creatures, Guardian and six pregens",()=>{const data=JSON.parse(readFileSync(new URL("../data/actors.json",import.meta.url)));assert.equal(data.filter(x=>x.type==="creature").length,62);assert.equal(data.filter(x=>x.type==="character").length,6);let n=0;for(const a of data)for(const i of a.items){if(i.type==="ability"){const s=i.system;assert(R.legalProps(s.props??{},{budget:R.rank(s.marks??0),allowed:s.allowed,damaging:["physical","mental"].includes(s.kind)}),a.name+" / "+i.name);n++;}if(i.type==="weapon")assert((i.system.fixedH??0)<=4);}console.log("Validated embedded abilities:",n)});
console.log(tests+" rules tests passed");
test("range normal, overreach rounding, long action, and opposed CR",()=>{
 const p=R.rangePlan({base:1,distances:[20,30,65,66],normal:60,ranged:true,actions:2,longRange:true});
 assert.equal(p.minimum,2);assert.deepEqual(p.penalties,[0,0,1,2]);
 assert.equal(R.strikeCR(3+p.penalties[2],5),6);assert.equal(R.strikeCR(3+p.penalties[3],null),5);
 assert.throws(()=>R.rangePlan({base:1,distances:[25],normal:60,ranged:true,actions:1}),/at least 2/);
 assert.throws(()=>R.rangePlan({base:1,distances:[10],normal:5,actions:1}),/beyond legal reach/);
});
test("close quarters and point blank exception",()=>{
 assert.throws(()=>R.rangePlan({distances:[5],normal:60,ranged:true,actions:1,longRange:true,engaged:true}),/hostile/);
 assert.equal(R.rangePlan({distances:[5],normal:60,ranged:true,actions:1,longRange:true,engaged:true,pointBlank:true}).minimum,1);
 assert.throws(()=>R.rangePlan({distances:[25],normal:60,ranged:true,actions:1,reaction:true}),/Reaction/);
});
test("range action cannot buy boost; temporary Range reduces CR",()=>{
 const min=R.rangePlan({base:1,distances:[25],normal:10,ranged:true,actions:2}).minimum;
 assert.throws(()=>R.amplify(R.emptyProps(),["H"],"PQRH",2,min,true));
 const p=R.amplify(R.emptyProps(),["R"],"PQRH",3,min,true);
 assert.equal(R.rangePlan({base:1,distances:[25],normal:10+5*p.R,ranged:true,actions:3}).penalties[0],2);
 assert.equal(R.rangePlan({base:3,distances:[30],normal:30,ranged:true,actions:3}).minimum,3);
});

test("Recovery V: cap 2 even with boosts; one bonus on success only",()=>{
 assert.equal(R.healingAmount(0,2),0);assert.equal(R.healingAmount(1,2),3);assert.equal(R.healingAmount(3,2),5);
 assert(R.legalProps({P:1,V:2},{allowed:"PQV",damaging:false}));assert(!R.legalProps({V:3},{allowed:"PQV",damaging:false}));
 assert.throws(()=>R.amplify({V:2},["V"],"PQV",3,2,false));assert.deepEqual(R.splitRecovery(5),[2,2,1]);
});
test("Shared recipient limit: failed first retry, success locks, two failures lock",()=>{
 let s=R.healingState(null,"combatA");assert(R.canHeal(s));s=R.nextHealing(s,false);assert(R.canHeal(s));assert(!R.canHeal(R.nextHealing(s,true)));assert(!R.canHeal(R.nextHealing(s,false)));assert(!R.canHeal(R.healingState("combatA","combatA")));assert(R.canHeal(R.healingState(s,"combatB")));
});

for(let h=0;h<=4;h++)for(let armor=0;armor<=3;armor++){const p=R.applyPacket({harmBonus:h,guard:armor});assert.equal(p.damage,Math.max(1,h+1-armor));assert.equal(p.guard,armor);}
console.log("PASS every Harm/armor combination, at least 1 PH, no depletion.");
