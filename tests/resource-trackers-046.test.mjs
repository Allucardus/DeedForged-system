import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../scripts/rules.mjs";
import * as T from "../scripts/resource-trackers.mjs";
import * as E from "../scripts/engine.mjs";
import {readFileSync} from "node:fs";
test("Action and reaction corrections are bounded and independent",()=>{
 const a={value:2,max:3,reaction:1};
 assert.deepEqual(T.actionAdjustment(a,"actions",1),{key:"system.action.value",value:3,changed:true});
 assert.equal(T.actionAdjustment({...a,value:3},"actions",1).changed,false);
 assert.equal(T.actionAdjustment({...a,value:0},"actions",-1).changed,false);
 assert.deepEqual(T.actionAdjustment(a,"reaction",-1),{key:"system.action.reaction",value:0,changed:true});
 assert.equal(T.actionAdjustment(a,"reaction",1).changed,false);
 assert.throws(()=>T.actionAdjustment(a,"reaction",2));
});
test("Healing slots change only on success and reset independently",()=>{
 const s={key:"encounter",attempts:0,success:false};
 const first=R.nextHealing(s,false);
 assert.equal(T.healPip(first,"heal-ph").value,1);
 for(const kind of ["heal-ph","heal-mh"]){
  const ready=T.healPip(s,kind);
  assert.equal(ready.status,"Available");
  assert.equal(ready.resettable,false);
  assert.deepEqual(T.healPip(first,kind),ready);
  assert.deepEqual(T.healPip({...first,attempts:12},kind),ready);
  const used=T.healPip(R.nextHealing(first,true),kind);
  assert.equal(used.resettable,true);
  assert.equal(used.value,0);
 }
 assert.equal(T.healPip(R.nextHealing(first,false),"heal-ph").value,1);
 assert.equal(T.healPip(R.nextHealing(first,true),"heal-ph").value,0);
 assert.equal(T.healPip(s,"heal-mh").value,1);
 assert.equal(T.healPip({...first,extra:true,attempts:2},"heal-ph").value,1);
 assert.deepEqual(T.healResetPatch("heal-ph","encounter"),{"system.healingLog.heal-ph":{key:"encounter",attempts:0,success:false,extra:false}});
 assert.throws(()=>T.healResetPatch("harm","encounter"));
});
test("Ordinary check critical banner and notification report natural matches, not raw potential",()=>{
 const dice=(r,value,label)=>({...R.die(r,label),value});
 const crit=R.evaluate([dice(1,2),dice(2,2),dice(1,2)],4);
 assert.equal(crit.criticalBoost,2);
 assert.equal(crit.successes,5);
 assert.match(E.criticalMessage(crit),/Critical success! \+2/);
 assert.match(E.showDice(crit),/df-critical-result/);assert.match(E.showDice(crit),/2 → 4/);
 const noCrit=R.evaluate([dice(0,4),dice(1,4),dice(1,4,"Equipment d4")],3);
 assert.equal(noCrit.critical,false);
 assert.match(E.showDice(noCrit),/did not qualify/);
 assert.doesNotMatch(E.showDice(crit,{critical:false}),/df-critical-result/);
 const saved=globalThis.ui,notes=[];
 try{globalThis.ui={notifications:{info:x=>notes.push(x)}};E.announceCritical(crit,"Athletics");E.announceCritical(noCrit,"Athletics");assert.equal(notes.length,1);assert.match(notes[0],/Athletics — Critical success/);}finally{globalThis.ui=saved;}
});
test("Sheet contains all five resource controls and owned adjustment buttons",()=>{
 const h=readFileSync(new URL("../templates/actor/trackers.hbs",import.meta.url),"utf8");
 assert.match(h,/data-df-reaction-pip/);
 assert.match(h,/data-action="adjustActionTracker"/);
 const health=readFileSync(new URL("../templates/actor/health.hbs",import.meta.url),"utf8");
 assert.match(health,/data-action="resetHealingSlot"/);
 assert.ok(health.includes('data-df-heal-pip="{{slot.kind}}"'));
 assert.match(health,/data-action="correctHealing"/);
 assert.doesNotMatch(health,/data-df-heal-attempts|attemptText/);
 assert.match(readFileSync(new URL("../templates/actor/sidebar.hbs",import.meta.url),"utf8"),/df-rule-movement/);
});
