import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import * as R from "../scripts/rules.mjs";
import {profile,profileSummary,sampleParty,tierHero,simulate,makeSimulation,exactChance,exactHitChance,rate,fight,seededRandom,interval} from "../scripts/encounter-math.mjs";
const data=JSON.parse(await fs.readFile(new URL("../data/actors.json",import.meta.url),"utf8"));
const raw=name=>structuredClone(data.find(a=>a.name===name));
const g=profile(raw("Goblin Scout")),party=sampleParty("Novice",4).map(x=>profile(x));
test("exact natural trained matches, RP and matchup probabilities",()=>{
 assert.equal(exactChance([R.die(0),R.die(1)],3).hit,10/16);
 assert.equal(exactChance([R.die(1),R.die(1)],5).hit,1/16);
 assert.equal(exactChance([R.die(2),R.die(2)],7).hit,1/36);
 assert.equal(exactChance([R.die(4),R.die(4),R.die(4)],11).critical,29/1000);
 assert.equal(exactChance([R.die(1),R.die(1,"Equipment d4")],5).hit,0);
 assert.equal(exactChance([R.die(1),R.die(1)],4,1).hit,13/16);
});
test("exact large-pool hit model counts only groups that qualify, including CR 11 and RP/gear",()=>{
 for(const pool of [[R.die(1),R.die(1),R.die(1),R.die(1),R.die(1)],[R.die(4),R.die(2),R.die(2),R.die(0)],[R.die(1),R.die(1),R.die(1,"Equipment d4"),R.die(0)]]){
  for(const cr of [3,5,7,9,11])for(const mod of [-1,0,1])assert.ok(Math.abs(exactHitChance(pool,cr,mod)-exactChance(pool,cr,mod).hit)<1e-10);
 }
 assert.equal(exactHitChance(Array.from({length:8},()=>R.die(1)),12),0);
});
test("every stock creature has a modelable attack, without mutating content",()=>{
 for(const a of data.filter(x=>x.type==="creature")){
  const before=JSON.stringify(a),p=profile(a);
  assert.ok(p.attacks.length,a.name);assert.equal(JSON.stringify(a),before);
  assert.ok(p.defenses.length,a.name);
  assert.ok(profileSummary(p).attacks.length);
 }
});
test("actual health, health assumptions, current tier and actions",()=>{
 const a=tierHero("Novice");a.system.ph.value=3;a.system.action.max=2;
 assert.equal(profile(a).ph.value,3);assert.equal(profile(a,{full:true}).ph.value,7);
 assert.equal(profile(a).actions,2);
 assert.deepEqual(["Novice","Beginner","Seasoned","Veteran"].map(t=>profile(tierHero(t)).ph.max),[7,8,9,10]);
 assert.equal(profile(raw("Cave Rat")).reaction,false);assert.equal(profile(raw("Cave Rat")).actions,2);
});
test("seeded simulation reproducible even with different batch sizes",()=>{
 const opts={trials:40,seed:815},a=simulate(party,[g,g,g],opts),s=makeSimulation(party,[g,g,g],opts);
 while(s.step(7)<s.n){}assert.deepEqual(s.result(),a);
 assert.equal(a.win+a.loss+a.timeout,1);assert.ok(a.rounds>=1&&a.rounds<=20);
 assert.equal(a.actions.heroes,12);assert.equal(a.actions.enemies,9);
 assert.ok(a.downCI[0]<=a.anyDown&&a.downCI[1]>=a.anyDown);
 const rng=seededRandom(4);for(let i=0;i<100;i++)assert.ok(rng()>=0&&rng()<1);
});
test("packet H only once per attacker and target each round, armor floor and typed resistance",()=>{
 const attacker=profile(raw("Dire Wolf"),{boosts:false});
 attacker.attacks=attacker.attacks.filter(x=>x.name==="Bite");attacker.defenses=[];
 const target=profile(raw("Giant Ape"),{boosts:false});target.attacks=[];target.defenses=[];
 const r=fight([attacker],[target],{maxRounds:1},()=>.99);
 // H2 once, then two ordinary hits. Three strikes at d6 max.
 assert.equal(r.final[1].ph,13);
 assert.equal(r.attacks,3);
 const rawTarget=raw("Giant Ape");rawTarget.system.guard.max=3;rawTarget.system.resistances={piercing:3};
 const armored=profile(rawTarget,{boosts:false});armored.defenses=[];armored.attacks=[];
 assert.equal(fight([attacker],[armored],{maxRounds:1},()=>.99).final[1].ph,15);
 rawTarget.system.weaknesses={piercing:2};rawTarget.system.resistances={};rawTarget.system.guard.max=0;
 const weak=profile(rawTarget,{boosts:false});weak.defenses=[];weak.attacks=[];
 assert.equal(fight([attacker],[weak],{maxRounds:1},()=>.99).final[1].ph,7);
});
test("healing uses one successful slot, failed attempts remain available",()=>{
 const healer=tierHero("Novice","mental");healer.system.ph={max:10,value:1};healer.items=[{name:"Test Heal",type:"ability",system:{attributes:"PRE",kind:"heal-ph",self:true,cost:1,rollSkill:"Medicine",allowed:"V",props:{V:1}}}];
 let h=profile(healer,{boosts:false}),target=profile(raw("Giant Ape"));target.attacks=[];target.defenses=[];
 let r=fight([h],[target],{maxRounds:4,healing:true},()=>.99);
 assert.equal(r.healAttempts,1);assert.equal(r.healSuccesses,1);assert.equal(r.final[0].heals.ph.success,true);
 healer.system.stats.PRE.marks=0;healer.items[0].system.props.P=0;
 h=profile(healer,{boosts:false});r=fight([h],[target],{maxRounds:5,healing:true},()=>0);
 // At CR 3, RP is not guaranteed to fail, so the policy attempts the heal.
 assert.ok(r.healAttempts>2);assert.equal(r.healSuccesses,0);assert.equal(r.final[0].heals.ph.success,false);
});
test("GM risk categories include attrition and timeout, not victory alone",()=>{
 assert.equal(rate({loss:0,anyDown:0,meanDown:0,timeout:0}),"Low risk");
 assert.equal(rate({loss:0,anyDown:.2,meanDown:.05,timeout:0}),"Moderate");
 assert.equal(rate({loss:0,anyDown:.5,meanDown:.2,timeout:0}),"Challenging");
 assert.equal(rate({loss:0,anyDown:.8,meanDown:.3,timeout:0}),"Dangerous");
 assert.equal(rate({loss:.3,anyDown:.8,meanDown:.3,timeout:0}),"Extreme");
 assert.equal(rate({loss:0,anyDown:0,meanDown:0,timeout:.1}),"Unresolved");
 assert.ok(interval(0,2000)[1]<.002);
 assert.throws(()=>makeSimulation([], [g]),/Choose/);
});
test("GM-only application, existing GM Desk, native catalog and scoped CSS",async()=>{
 const script=await fs.readFile(new URL("../scripts/encounter-builder.mjs",import.meta.url),"utf8"),template=await fs.readFile(new URL("../templates/encounter-builder.hbs",import.meta.url),"utf8"),play=await fs.readFile(new URL("../scripts/play-tools.mjs",import.meta.url),"utf8");
 assert.match(script,/E.requireGM\(\)/);assert.match(script,/E.confirmation/);assert.match(script,/actorLink:false/);assert.match(script,/createDocuments\(data\)/);
 assert.match(script,/makeSimulation/);assert.match(template,/Any hero falls/);assert.match(template,/95% simulation intervals/);assert.match(play,/encounter:safe\(openEncounterBuilder\)/);assert.match(play,/EncounterBuilder,restricted:true/);
 const css=await fs.readFile(new URL("../styles/deedforged.css",import.meta.url),"utf8");assert.match(css,/\.df-encounter-builder \.df-enc-meter/);
});
