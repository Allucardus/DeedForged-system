import assert from "node:assert/strict";
import * as U from "../scripts/ux-policy.mjs";
import * as Undo from "../scripts/undo.mjs";
import * as R from "../scripts/rules.mjs";
import fs from "node:fs/promises";
for(let h=0;h<=4;h++)for(let armor=0;armor<=3;armor++)for(const track of ["ph","mh"]){
 const r=U.recommendedDamage({successes:1,bonus:h,armor,track,damaging:true});
 assert.equal(r.damage,R.applyPacket({harmBonus:h,guard:armor,track}).damage);
 assert.equal(r.form.harm,String(h));
}
assert.equal(U.recommendedDamage({successes:0,damaging:true}),null);
assert.deepEqual(U.affordableConditions(1),["distracted"]);
assert.deepEqual(U.affordableConditions(1,{discountDisarm:true}),["distracted","disarmed"]);
assert.deepEqual(U.affordableConditions(1,{damage:true}),[]);
assert.deepEqual(U.movementBudget({speed:15,prepaid:5,actions:2}),[{n:0,feet:5},{n:1,feet:20},{n:2,feet:35}]);
assert.match(U.propertySummary({...R.emptyProps(),H:1,R:2}),/Harm 1/);
globalThis.game={user:{isGM:true},combat:{id:"a",round:1,turn:0}};
const actor={uuid:"Actor.hero",state:{system:{ph:{value:10},action:{value:2}},items:[]},toObject(){return structuredClone(this.state)},async update(p){this.state.system=structuredClone(p.system)}};
const one=Undo.capture([actor],"first");actor.state.system.ph.value=9;Undo.finish(one);assert.ok(Undo.hasUndo("first"));
await Undo.undoResolution("first");assert.equal(actor.state.system.ph.value,10);assert.equal(actor.state.system.action.value,2);
const two=Undo.capture([actor],"second");actor.state.system.ph.value=8;Undo.finish(two);actor.state.system.action.value=1;
await assert.rejects(Undo.undoResolution("second"),/changed/);assert.equal(actor.state.system.ph.value,8);
actor.state.system.action.value=2;game.combat.turn=1;await assert.rejects(Undo.undoResolution("second"),/turn changed/);
const nav=await fs.readFile(new URL("../templates/actor/navigation.hbs",import.meta.url),"utf8");
const play=await fs.readFile(new URL("../templates/actor/tabs/play.hbs",import.meta.url),"utf8");
for(const tab of ["combat","identity","skills","powers","inventory","companions","craft","advancement","notes"])assert.ok(nav.includes('data-df-nav="'+tab+'"'));
assert.ok(play.includes("data-action=\"favorite\""));assert.ok(play.includes("data-action=\"movementPreview\""));
console.log("PASS recommended damage matches core mathematics; affordable effects, movement budget, properties, guarded undo, and tab controls.");
