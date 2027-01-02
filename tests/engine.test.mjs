// Mock Foundry document APIs, actual Deedforged engine: not a substitute for a live Foundry world.
import assert from "node:assert/strict";
import * as R from "../scripts/rules.mjs";
import * as E from "../scripts/engine.mjs";
const docs=new Map(), messages=[], replies=[], rollValues=[], warns=[];
function set(o,k,v){let p=k.split(".");while(p.length>1){const q=p.shift();o=o[q]??={}}const leaf=p[0];if(leaf.startsWith("-="))delete o[leaf.slice(2)];else o[leaf]=structuredClone(v)}
function obj(o){return { ...o, async update(ch){for(const [k,v] of Object.entries(ch))set(this,k,v);return this} }}
function mkItem(id,type,name,s){return obj({id,type,name,system:{marks:0,modeMarks:0,props:R.emptyProps(),allowed:"PQH",cost:1,kind:"physical",tags:"",skill:"Melee Combat",attributes:"MIG",weaponType:name,description:"",...s}})}
function actor(name,extra={}){
 const a=obj({name,uuid:"Actor."+name,id:name,documentName:"Actor",type:"character",isOwner:true,system:{stats:Object.fromEntries(Object.keys(R.STATS).map(k=>[k,{marks:0}])),ph:{value:10,max:10},mh:{value:10,max:10},guard:{value:0,max:0,armor:"clothing"},action:{value:3,max:3,reaction:1,reserve:0,attacks:0,agileUsed:false},advance:true,movement:{marks:0},weaponMarks:{},movementLog:{},healingLog:{},conditions:{},opening:{},harmUsed:{},assist:{},swordUses:{},defenseBonus:0,defense:"",...extra},items:[],testUserPermission:()=>true,
 async updateEmbeddedDocuments(type,patches){for(const p of patches){const i=this.items.get(p._id),v={...p};delete v._id;await i.update(v)}},
 async createEmbeddedDocuments(type,data){const its=data.map((d,i)=>mkItem("new"+this.items.length+i,d.type,d.name,d.system));this.items.push(...its);return its}
 });a.items.get=id=>a.items.find(x=>x.id===id);docs.set(a.uuid,a);return a;
}
globalThis.ui={notifications:{warn:m=>warns.push(m),info:()=>{}}};
globalThis.foundry={utils:{fromUuid:async id=>docs.get(id),deepClone:structuredClone},dice:{Roll:class{constructor(f){this.formula=f}async evaluate(){this.total=rollValues.shift()??4;return this}}},documents:{ChatMessage:{applyMode:(d,mode)=>({...d,mode:mode??"public"}),getSpeaker:({actor})=>({alias:actor.name}),create:async msg=>{messages.push(msg);return msg}}},applications:{api:{DialogV2:{prompt:async()=>{const x=replies.shift();if(x===undefined)throw Error("Unscripted dialog");return x},confirm:async()=>true}}}};
const a=actor("Attacker",{weaponMarks:{longsword:100}}),t=actor("Target",{guard:{value:2,max:2,armor:"light"}});
const weapon=mkItem("sword","weapon","Longsword",{weaponType:"Longsword",tags:"parry"}),skill=mkItem("mc","skill","Melee Combat",{marks:9});a.items.push(weapon,skill,mkItem("mastery","specialization","Swordsmanship",{marks:100,parent:"Melee Combat"}));
const combat={id:"combat",round:1,started:true,combatants:[{actor:a},{actor:t}],combatant:{actor:a}};
globalThis.game={user:{id:"gm",isGM:true},combat,settings:{get:()=>"scene"},users:{get:()=>({isGM:true})}};
function message(f){let status="pending";return {id:"m"+Math.random(),author:{isGM:true},getFlag:(ns,k)=>k==="status"?status:f,setFlag:async(ns,k,v)=>{status=v}}}
function declaration(){return {actorUuid:a.uuid,itemId:weapon.id,skillId:skill.id,skillName:"Melee Combat",stat:"MIG",track:"ph",actions:1,reaction:false,p:null,boosts:[],cr:3,range:5,meaningful:true,agiFree:true,agile:false,visual:false,targets:[t.uuid],distances:[5],engaged:false,pool:E.poolFor(a,"MIG",weapon,null,{skill}),assigned:[0,0],createdRound:E.roundKey(a),createdTurn:E.currentTurnKey(a)}}
replies.push({def:"0"}, {damage:"on",harm:"4",bypass:"0",condition:"",note:"",extra:"0"});rollValues.push(4,4);
const first=message(declaration());await E.resolveRequest(first);
assert.equal(first.getFlag("deedforged","status"),"resolved",warns.join("; "));
assert.equal(a.system.action.value,2);assert.equal(t.system.ph.value,7);assert.equal(t.system.guard.value,2);assert.equal(a.system.stats.MIG.marks,1);assert.equal(skill.system.marks,10);assert.equal(a.system.harmUsed[R.slug(t.uuid)],"combat:1");
replies.push({def:"0"}, {damage:"on",harm:"0",bypass:"0",condition:"",note:"",extra:"0"});rollValues.push(4,4);
const second=message(declaration());await E.resolveRequest(second);
assert.equal(second.getFlag("deedforged","status"),"resolved",warns.join("; "));
assert.equal(t.system.ph.value,6);assert.equal(a.system.action.value,1);assert.equal(skill.system.marks,11);
combat.round=2;await E.resetRound(t,"combat:2");await E.resetRound(a,"combat:2");await E.startTurn(a,"combat:2:one");assert.equal(t.system.guard.value,2);assert.equal(a.system.action.reaction,1);assert.equal(a.system.action.value,3);
assert.equal(a.system.harmUsed[R.slug(t.uuid)],undefined);
// A meaningful ability activation counts its actions, plus attribute and parent only once.
const spell=mkItem("spell","ability","Flame",{marks:8,parent:"Melee Combat",rollSkill:"Melee Combat"}),variant=mkItem("variant","ability","Flame variant",{marks:0});a.items.push(spell,variant);
await E.award(a,"REA",spell,3);assert.equal(spell.system.marks,11);assert.equal(variant.system.marks,0);assert.equal(skill.system.marks,14);assert.equal(a.system.stats.REA.marks,1);
a.system.conditions={staggered:{turns:1}};await E.startTurn(a,"combat:2:two");assert.equal(a.system.action.value,2);await E.endTurn(a);assert.equal(a.system.conditions.staggered,undefined);
// Actual opposed roll: RP Dodge natural 4 raises CR to 4, preventing both RP/d4 attack dice from full success.
combat.round=3;await E.resetRound(a,"combat:3");await E.resetRound(t,"combat:3");await E.startTurn(a,"combat:3:one");
t.system.ph.value=10;t.items.push(mkItem("dodge","skill","Acrobatics",{attributes:"AGI"}));
replies.push({def:"1",bonus:"0",agiFree:"on"},{minor:""});rollValues.push(4,3,4,3);
const dodged=message(declaration());await E.resolveRequest(dodged);
assert.equal(dodged.getFlag(E.ID,"status"),"resolved",warns.join("; "));
assert.equal(t.system.ph.value,10);assert.equal(t.system.action.reaction,1);assert.equal(t.items.get("dodge").system.marks,1);
assert.equal(a.system.action.value,2);
assert.match(messages.at(-1).content,/CR 4/);
assert.equal(warns.length,0);
// Reject malformed or stale requests before any document mutation.
const initialActions=a.system.action.value,initialHealth=t.system.ph.value,oldError=console.error;console.error=()=>{};
for(const modify of [
 f=>{f.pool[0].sides=100}, f=>{f.actions=0}, f=>{f.stat="REA";f.track="mh"}, f=>{f.createdTurn="old-turn"}, f=>{f.assigned=[0,99]}
]){
 const f=declaration();modify(f);const m=message(f);await E.resolveRequest(m);assert.equal(m.getFlag(E.ID,"status"),"pending");assert.equal(a.system.action.value,initialActions);assert.equal(t.system.ph.value,initialHealth);
}
console.error=oldError;assert.equal(warns.length,5);warns.length=0;
console.log("PASS active Dodge, CR 5, defense advancement and five forged/stale request rejections.");
// Healing uses the same dice, does not spend defender reactions, and is limited per track.
const heal=mkItem("heal","ability","Mend",{kind:"heal-ph",attributes:"REA",rollSkill:"Medicine",reaction:false,props:R.emptyProps(),allowed:"PQR",baseRange:5});a.items.push(heal,mkItem("medicine","skill","Medicine",{marks:0}));
t.system.ph.value=7;
const recovery=()=>({actorUuid:a.uuid,itemId:heal.id,skillId:"",skillName:"Medicine",stat:"REA",track:"mh",actions:1,reaction:false,p:R.emptyProps(),boosts:[],cr:3,range:5,meaningful:true,agiFree:true,agile:false,visual:false,targets:[t.uuid],distances:[5],engaged:false,pool:E.poolFor(a,"REA",heal),assigned:[0,0],createdRound:E.roundKey(a),createdTurn:E.currentTurnKey(a)});
rollValues.push(4,4);const recovered=message(recovery());await E.resolveRequest(recovered);assert.equal(recovered.getFlag(E.ID,"status"),"resolved",warns.join("; "));assert.equal(t.system.ph.value,9);assert.equal(heal.system.marks,1);
console.error=()=>{};const limited=message(recovery());await E.resolveRequest(limited);console.error=oldError;assert.equal(limited.getFlag(E.ID,"status"),"pending");assert.match(warns.pop(),/Already healed/);
assert.equal(warns.length,0);
// Ordinary skill check, tracked action and stat; use current player's message visibility.
game.user.isGM=false;const previousMarks=skill.system.marks;
replies.push({stat:"MIG",cr:"3",actions:"1",track:"auto",meaningful:"on",agiFree:"on"});rollValues.push(4,4);
await E.ordinary(a,skill);assert.equal(a.system.action.value,0);assert.equal(skill.system.marks,previousMarks+1);
assert.equal(messages.at(-1).mode,"public");game.user.isGM=true;
// Movement rank breakthrough, but no extra Marks from repeated strides within the same challenge.
a.system.action.value=3;a.system.movement.marks=7;
const swim=mkItem("swim","mode","Swimming",{modeMarks:7});a.items.push(swim);
replies.push({mode:swim.id,n:"1",meaningful:"on"},{mode:swim.id,n:"1",meaningful:"on"});
await E.move(a);assert.equal(a.system.movement.marks,8);assert.equal(swim.system.modeMarks,8);
await E.move(a);assert.equal(a.system.movement.marks,8);assert.equal(swim.system.modeMarks,8);assert.equal(a.system.action.value,1);
assert.match(messages.at(-1).content,/15 ft/);
console.log("PASS player ordinary check and per-challenge movement/mode pacing.");
assert.equal(warns.length,0);console.log("PASS mock document integration: opposed strike, shared H cap, Guard, breakthrough, turn reset, condition expiry, independent variant.");

// Independent health tracks: thresholds, unchanged damage, cap by challenge and no resurrection.
a.system.healthMarks={ph:7,mh:19};a.system.healthLog={};a.system.ph={value:3,max:10};a.system.mh={value:6,max:11};game.combat=null;
let challenge="hardship1";game.settings.get=()=>challenge;
assert.equal(await E.awardHealth(a,"ph"),true);
assert.deepEqual(a.system.ph,{value:4,max:11});assert.equal(a.system.healthMarks.ph,8);assert.equal(a.system.healthMarks.mh,19);
assert.equal(await E.awardHealth(a,"ph"),false);
assert.equal(await E.awardHealth(a,"mh"),true);assert.equal(a.system.healthMarks.mh,20);assert.deepEqual(a.system.mh,{value:7,max:12});
assert.equal(await E.awardHealth(a,"mh"),false);
challenge="hardship2";assert.equal(await E.awardHealth(a,"ph",{meaningful:false}),false);assert.equal(a.system.healthMarks.ph,8);
a.system.healthMarks.ph=19;a.system.ph={value:0,max:11};assert.equal(await E.awardHealth(a,"ph"),true);assert.deepEqual(a.system.ph,{value:0,max:12});
challenge="hardship3";a.system.advance=false;assert.equal(await E.awardHealth(a,"mh"),false);a.system.advance=true;
a.system.healthMarks.mh=55;assert.equal(await E.awardHealth(a,"mh"),false);
challenge="hardship1";assert.equal(await E.awardHealth(a,"ph"),false); // returning to a prior challenge does not reset its cap
// Qualifying failure still awards a health mark in ordinary check; ordinary unqualified roll does not.
challenge="hardship4";a.system.ph={value:12,max:12};a.system.mh={value:10,max:10};a.system.healthMarks.mh=0;
replies.push({stat:"MIG",cr:"3",actions:"1",track:"auto",meaningful:"on",agiFree:"on",healthMark:"mh"});rollValues.push(1,1);
await E.ordinary(a,skill);assert.equal(a.system.healthMarks.mh,1);
replies.push({stat:"MIG",cr:"3",actions:"1",track:"auto",meaningful:"on",agiFree:"on"});rollValues.push(4,4);
await E.ordinary(a,skill);assert.equal(a.system.healthMarks.mh,1);
console.log("PASS independent health Marks, 1/challenge cap, breakthroughs, zero remains zero, failure qualifies, NPC advancement disabled.");
// Range checks use real declaration validation and opposed resolver.
const rangedSkill=mkItem("archery","skill","Ranged Combat",{attributes:"AGI"});
const longbow=mkItem("longbow","weapon","Longbow",{weaponType:"Longbow",skill:"Ranged Combat",attributes:"AGI",baseRange:60,tags:"ranged long-range",equipped:true});
a.items.push(rangedSkill,longbow);
game.combat=combat;combat.round=10;await E.resetRound(a,"combat:10");await E.resetRound(t,"combat:10");await E.startTurn(a,"combat:10:one");
t.system.ph.value=10;t.system.mh.value=10;a.system.ph.value=10;a.system.mh.value=10;a.system.guard={value:0,max:0,armor:"clothing"};
t.system.guard={value:0,max:0,armor:"clothing"};
const rangedDeclaration=()=>({...declaration(),itemId:longbow.id,skillId:rangedSkill.id,skillName:"Ranged Combat",stat:"AGI",actions:2,distances:[65],engaged:false,pool:E.poolFor(a,"AGI",longbow,null,{skill:rangedSkill}),range:60});
let rr=rangedDeclaration();assert.deepEqual(E.validateDeclaration(a,longbow,rr).rangePenalties,[1]);
assert.throws(()=>E.validateDeclaration(a,longbow,{...rr,actions:1}),/at least 2/);
assert.throws(()=>E.validateDeclaration(a,longbow,{...rr,engaged:true}),/hostile/);
replies.push({def:"0"},{damage:"on",harm:"0",bypass:"0",condition:"",note:"",extra:"0"});rollValues.push(4,4);
const shot=message(rr);await E.resolveRequest(shot);assert.equal(shot.getFlag(E.ID,"status"),"resolved",warns.join("; "));assert.equal(a.system.action.value,1);assert.equal(rangedSkill.system.marks,2);assert.equal(a.system.weaponMarks.longbow,undefined);assert.match(messages.at(-1).content,/CR 4/);
console.log("PASS real exchange: range CR applied, 2 actions and 2 direct Marks, engaged and underpaid attacks rejected.");

// Recovery retry and V boost through real GM exchange resolution.
game.combat=combat;combat.id="recovery-test";combat.round=11;await E.resetRound(a,"combat:11");await E.resetRound(t,"combat:11");await E.startTurn(a,"combat:11:one");
t.system.ph.value=6;a.system.ph.value=10;a.system.mh.value=10;
heal.system.props=R.emptyProps();heal.system.marks=0;
rollValues.push(1,1);const failedHeal=message(recovery());await E.resolveRequest(failedHeal);assert.equal(failedHeal.getFlag(E.ID,"status"),"resolved",warns.join("; "));assert.equal(t.system.ph.value,6);assert.equal(E.healingState(t,"heal-ph").attempts,1);
rollValues.push(4,4);const boostedHeal=message({...recovery(),actions:2,p:{...R.emptyProps(),V:1},boosts:["V"]});await E.resolveRequest(boostedHeal);assert.equal(boostedHeal.getFlag(E.ID,"status"),"resolved",warns.join("; "));assert.equal(t.system.ph.value,9);assert.equal(E.healingState(t,"heal-ph").success,true);
assert.equal(E.healingState(t,"heal-mh").attempts,0);
console.log("PASS failed healing retry, boosted V on success, independent PH/MH limits.");

// A real ordinary check with the existing Foundry mocks spends no extra action
// for specialization points, and records the specialization and parent Marks.
a.system.action.value=3;a.system.stats.AWA.marks=75;
const survival=mkItem("survival","skill","Survival",{marks:30,training:{version:1,size:1,quantity:1}}),tracking=mkItem("tracking","specialization","Tracking",{parent:"Survival",marks:10,training:{version:1,size:1,quantity:0}});a.items.push(survival,tracking);
replies.push({stat:"AWA",cr:"3",track:"auto",meaningful:"on",specMode:"manual",sp_N:"1"});rollValues.push(4,4,4,4);
await E.ordinary(a,tracking);
assert.equal(a.system.action.value,2);
assert.equal(tracking.system.marks,11);assert.equal(survival.system.marks,31);assert.equal(a.system.stats.AWA.marks,76);
assert.deepEqual(tracking.system.training,{version:1,size:1,quantity:0});
console.log("PASS specialization rank points on real ordinary roll; one action and cumulative Marks preserved.");
// Power declaration revalidation reconstructs its parent pool and allocation.
const medicine=a.items.get("medicine");medicine.system.marks=30;medicine.system.training={version:1,size:1,quantity:1};
const herbalism=mkItem("herbalism","specialization","Herbalism",{parent:"Medicine",marks:10});a.items.push(herbalism);
const specializedHeal={...recovery(),skillId:herbalism.id,skillName:herbalism.name,specialization:{S:1},pool:E.poolFor(a,"REA",heal,null,{skill:herbalism,specialization:{S:1}}),assigned:[0,0,0]};
assert.deepEqual(E.validateDeclaration(a,heal,specializedHeal).pool,specializedHeal.pool);
assert.throws(()=>E.validateDeclaration(a,heal,{...specializedHeal,specialization:{S:2}}),/earned rank/);
assert.throws(()=>E.validateDeclaration(a,heal,{...specializedHeal,specialization:{T:1}}),/cannot boost the Attribute/);
assert.throws(()=>E.validateDeclaration(a,heal,{...specializedHeal,specialization:{N:1}}),/Pool changed|Illegal declared pool/);
console.log("PASS GM declaration revalidation rejects forged specialization spending and mismatched dice.");
