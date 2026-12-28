import {readPackFixtures} from "./pack-fixtures.mjs";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
// Run the actual registered combat hooks with a minimal Foundry contract.
const hooks=new Map(),warnings=[],changed=[];
globalThis.Hooks={on:(k,f)=>{if(!hooks.has(k))hooks.set(k,[]);hooks.get(k).push(f);},once:(k,f)=>{if(!hooks.has(k))hooks.set(k,[]);hooks.get(k).push(f);},callAll:(k,a)=>{if(k==="deedforgedActionsChanged")changed.push(a.uuid);}};
globalThis.ui={notifications:{warn:m=>warnings.push(m),info:()=>{}}};
class Dummy {}
class Field {constructor(o){this.options=o}}
globalThis.foundry={
 documents:{Combat:Dummy,Actor:Dummy,Item:Dummy},
 applications:{api:{ApplicationV2:Dummy,HandlebarsApplicationMixin:B=>class extends B{}},sheets:{ActorSheetV2:Dummy,ItemSheetV2:Dummy},apps:{DocumentSheetConfig:{registerSheet:()=>{}}}},
 abstract:{TypeDataModel:Dummy},data:{fields:Object.fromEntries(["StringField","NumberField","BooleanField","SchemaField","ObjectField","ArrayField"].map(k=>[k,Field]))},
 utils:{getRoute:p=>p,deepClone:structuredClone}
};
function character(uuid,type="character",action=0){
 const a={uuid,name:uuid,type,isOwner:true,system:{action:{value:action,max:3,reaction:0,reserve:1,attacks:2,agileUsed:true},guard:{value:0,max:2},ph:{value:5,max:10},mh:{value:6,max:10},conditions:{},roundDefense:{key:"old",score:4,choice:"Dodge"},roundKey:"old",turnKey:"old",stride:{key:"old",remaining:5,modeId:"swim"},actionPayment:{id:"receipt",used:false},recoveryPending:{},healthMarks:{ph:2,mh:3},weaponMarks:{sword:8},stats:{MIG:{marks:4}},harmUsed:{foe:"old"},opening:{key:"old"},assist:{key:"old"},defenseBonus:1}};
 a.update=async patch=>{for(const [k,v] of Object.entries(patch)){let where=a;const paths=k.split(".");for(const p of paths.slice(0,-1))where=where[p]??=( {} );where[paths.at(-1)]=structuredClone(v);}return a;};
 return a;
}
const hero=character("Actor.hero"),reserve=character("Actor.reserve"),synthetic=character("Scene.test.Token.abc.Actor.hero"),creature=character("Actor.creature","creature"),busy=character("Actor.busy"),boss=character("Actor.boss","creature");
creature.system.recoveryPending={ph:{amounts:[1,1]}};
hero.system.recoveryPending={mh:{amounts:[1]}};
function combat(id,actors,round=1){return {id,round,turn:0,started:round>0,combatant:{id:id+"first",actor:actors[0]},combatants:actors.map((a,i)=>({id:id+i,actor:a}))};}
const ended=combat("ended",[hero,synthetic,hero,creature]),other=combat("other",[busy,boss]);
const worldActors=[hero,reserve,busy,boss];
globalThis.game={packs:await readPackFixtures(),user:{id:"gm",isGM:true},users:{activeGM:{id:"gm"}},actors:worldActors,combats:[ended,other],combat:ended,system:{version:"0.2.3"},settings:{get:()=>false,register:()=>{},registerMenu:()=>{}}};
globalThis.fetch=async path=>({ok:true,json:async()=>JSON.parse(await fs.readFile(new URL("../data/"+path.split("/").at(-1),import.meta.url),"utf8"))});
await import("../scripts/main.mjs");
const emit=async(k,...args)=>{for(const h of hooks.get(k)??[])await h(...args)};
await emit("ready");
// Native End Combat deletes the combat. All PC sheets, including a reserve
// and a synthetic actor, reset. Another encounter and creature actions do not.
game.combats=[other];game.combat=other;
await emit("deleteCombat",ended);
for(const a of [hero,reserve,synthetic]){
 assert.equal(a.system.action.value,3,a.name);assert.equal(a.system.action.reaction,1);
 assert.equal(a.system.roundDefense.score,null);assert.equal(a.system.stride.remaining,0);
 assert.equal(a.system.actionPayment.used,true);assert.equal(a.system.ph.value,5);
 assert.deepEqual(a.system.healthMarks,{ph:2,mh:3});assert.equal(a.system.weaponMarks.sword,8);assert.equal(a.system.stats.MIG.marks,4);
}
assert.equal(hero.system.mh.value,7,"preexisting pending healing settled");
assert.equal(creature.system.ph.value,7,"creature healing settled");assert.equal(creature.system.action.value,0);
assert.equal(busy.system.action.value,0);assert.equal(boss.system.action.value,0);
assert.deepEqual(changed.sort(),[hero.uuid,reserve.uuid,synthetic.uuid].sort());
assert.equal(warnings.length,0);
// A reset of round/turn without deletion also refills everyone, after queued
// turn changes. This includes characters whose turn had not arrived yet.
const reset=combat("reset",[hero,synthetic],0);
game.combats=[reset,other];game.combat=reset;
hero.system.action.value=0;reserve.system.action.value=1;synthetic.system.action.value=0;
reset.started=true;reset.round=1;
const active=hooks.get("updateCombat")[0](reset,{round:1});
reset.started=false;reset.round=0;
await emit("updateCombat",reset,{round:0});await active;
assert.equal(hero.system.action.value,3);assert.equal(reserve.system.action.value,3);assert.equal(synthetic.system.action.value,3);
assert.equal(busy.system.action.value,0);
// Non-primary GM/client never resets world documents.
game.user.id="second-gm";reserve.system.action.value=1;
await emit("deleteCombat",reset);assert.equal(reserve.system.action.value,1);
assert.equal(warnings.length,0);
console.log("PASS native delete/reset combat hooks: all PCs refresh, synthetic participants, queued turns, no duplicate linked actors, recovery settlement, no changes to Marks or other active combat.");
