// Contract simulation of the native v14 movement, action, badge, and roll APIs.
import assert from "node:assert/strict";
import {randomInt} from "node:crypto";
import * as E from "../scripts/engine.mjs";
import * as M from "../scripts/movement.mjs";
import * as B from "../scripts/defense-badge.mjs";
import * as R from "../scripts/rules.mjs";
const warns=[],messages=[],replies=[],forced=[];
const gm={id:"gm",isGM:true},pc={id:"pc",isGM:false},other={id:"other",isGM:false};
function change(obj,patch){for(const [k,v] of Object.entries(patch)){const keys=k.split(".");let node=obj;while(keys.length>1){const piece=keys.shift();node=node[piece]??={};}const last=keys[0];if(last.startsWith("-="))delete node[last.slice(2)];else node[last]=structuredClone(v);}}
function actor(id){
 const a={id,uuid:"Actor."+id,name:id,isOwner:true,type:"character",system:{advance:true,stats:Object.fromEntries(Object.keys(R.STATS).map(x=>[x,{marks:0}])),ph:{value:10,max:10},mh:{value:10,max:10},guard:{armor:"clothing",max:0,value:0},action:{value:3,max:3,reaction:1},movement:{marks:0},movementLog:{},conditions:{},healingLog:{},healthMarks:{ph:0,mh:0},healthLog:{},assist:{},weaponMarks:{},stride:{},roundDefense:{},actionPayment:{}},items:[],
 async update(p){change(this,p);return this;},
 async updateEmbeddedDocuments(_type,entries){for(const entry of entries){const i=this.items.get(entry._id),p={...entry};delete p._id;change(i,p);}}
 };a.items.get=id=>a.items.find(i=>i.id===id);return a;
}
function item(id,type,system){return {id,name:id,type,system:{marks:0,modeMarks:0,attributes:"MIG",kind:"utility",allowed:"PQ",props:R.emptyProps(),cost:1,self:true,...system},async update(p){change(this,p);return this;}};}
const a=actor("Hero"),npc=actor("NPC"),skill=item("Climb","skill",{}),power=item("Utility","ability",{cost:2,kind:"utility",rollSkill:"Climb"});
a.items.push(skill,power);
const swim=item("Swimming","mode",{modeMarks:20});a.items.push(swim);
const token={id:"t1",uuid:"Scene.s.Token.t1",actor:a},npcToken={id:"t2",uuid:"Scene.s.Token.t2",actor:npc};
const c1={id:"one",actor:a,tokenId:token.id},c2={id:"two",actor:npc,tokenId:npcToken.id},combat={id:"fight",round:1,started:true,combatants:[c1,c2],combatant:c1};
globalThis.game={user:pc,combat,messages,settings:{get:(id,key)=>key==="trackMovement"?true:"test"}};
globalThis.ui={notifications:{warn:m=>warns.push(m),info:()=>{}}};
let rollCount=0;const instances=new Set();let lastOptions=[];
globalThis.foundry={utils:{deepClone:structuredClone},dice:{Roll:class{
 constructor(formula){this.formula=formula;instances.add(this)}
 async evaluate(o){assert.deepEqual(o,{allowInteractive:false,maximize:false,minimize:false});lastOptions.push(o);rollCount++;this.total=forced.length?forced.shift():randomInt(1,Number(this.formula.slice(2))+1);return this;}
 }},documents:{ChatMessage:{getSpeaker:({actor})=>({alias:actor.name}),applyMode:d=>d,create:async d=>{messages.push(d);return d}}},applications:{api:{DialogV2:{prompt:async()=>{assert.ok(replies.length,"Unexpected dialog");return replies.shift()},confirm:async()=>true}}}};
const abilityReply={stat:"MIG",cr:"3",actions:"2",track:"auto",meaningful:"on",agiFree:"on"};
const skillReply={...abilityReply,actions:"1"};
// Actual ordinary check paths: loss on failure, multi-action power, refusal at
// zero, and cancellation before a roll leaves action counter unchanged.
forced.push(1,1);replies.push(skillReply);await E.ordinary(a,skill);
assert.equal(a.system.action.value,2);assert.equal(skill.system.marks,1);assert.match(messages.at(-1).content,/2\/3 actions remaining/);
replies.push(abilityReply);forced.push(4,3);await E.ordinary(a,power);assert.equal(a.system.action.value,0);assert.equal(power.system.marks,2);assert.equal(skill.system.marks,3);
const count=rollCount;await assert.rejects(E.ordinary(a,skill),/Not enough actions/);assert.equal(rollCount,count);
combat.round++;await E.startTurn(a,E.currentTurnKey(a));replies.push(null);await E.ordinary(a,skill);assert.equal(a.system.action.value,3);assert.equal(rollCount,count);
console.log("PASS failures spend one action, two-action abilities spend two, zero blocks rolls and canceled forms cost nothing.");
// General skill check boosts use the real configured dice and consume both extra actions.
a.system.stats.MIG.marks=25;skill.system.marks=10;skill.system.training={version:1,size:1,quantity:0};
replies.push({...skillReply,boost0:"T",boost1:"S"});forced.push(6,6);await E.ordinary(a,skill);
assert.equal(a.system.action.value,0);assert.equal(skill.system.marks,13);assert.equal(a.system.stats.MIG.marks,26);
assert.equal(messages.at(-1).rolls[0].formula,"1d6");assert.equal(messages.at(-1).rolls[1].formula,"1d6");
assert.match(messages.at(-1).content,/Temporary Effort/);
combat.round++;await E.startTurn(a,E.currentTurnKey(a));
console.log("PASS skill and attribute boosts, three-action payment and temporary ranks.");
function path(id,passed,pending=0,method="dragging",costs=null){return {id,method,passed:{distance:passed,cost:costs?.[0]??passed},pending:{distance:pending,cost:costs?.[1]??pending}};}
async function drag(d,id,dist,method="dragging",cost=dist){const before=path(id,0,dist,method,[0,cost]);const allow=M.preMoveToken(d,before);if(allow===false)return false;await M.movedToken(d,path(id,dist,0,method,[cost,0]),{},game.user);return true;}
assert.equal(await drag(token,"short-1",5,"keyboard"),true);assert.equal(a.system.action.value,2);assert.equal(E.strideState(a).remaining,5);
assert.equal(await drag(token,"short-2",5,"keyboard"),true);assert.equal(a.system.action.value,2);assert.equal(E.strideState(a).remaining,0);
assert.equal(await drag(token,"long",15),true);assert.equal(a.system.action.value,0);assert.equal(E.strideState(a).remaining,5);
assert.equal(await drag(token,"too-much",10),false);assert.match(warns.at(-1),/Not enough actions/);
assert.equal(await drag(token,"remaining",5),true);assert.equal(a.system.action.value,0);
assert.equal(await drag(token,"zero",5),false);
assert.equal(a.system.movement.marks,1); // one meaningful Mark per encounter
// Stride button prepays a whole move; no duplicate spend. A normal action
// expires balance and subsequent movement buys a fresh Stride.
combat.round++;await E.startTurn(a,E.currentTurnKey(a));replies.push({n:"1",mode:"",meaningful:"on"});await E.move(a);
assert.equal(a.system.action.value,2);assert.equal(E.strideState(a).remaining,10);
assert.equal(await drag(token,"prepaid",5),true);assert.equal(a.system.action.value,2);
await E.simpleAction(a,"interact");assert.equal(a.system.action.value,1);assert.equal(E.strideState(a).remaining,0);
assert.equal(await drag(token,"after-act",5),true);assert.equal(a.system.action.value,0);
// Native terrain multiplier, heavy armor, special movement mode.
combat.round++;await E.startTurn(a,E.currentTurnKey(a));a.system.guard.armor="heavy";
assert.equal(await drag(token,"terrain",5,"dragging",10),true);assert.equal(a.system.action.value,1);
replies.push({mode:swim.id,n:"1",meaningful:"on"});await E.move(a);assert.equal(a.system.action.value,0);
assert.equal(E.strideState(a).remaining,15);assert.equal(await drag(token,"swim-prepaid",15),true);assert.equal(a.system.action.value,0);
a.system.guard.armor="clothing";
// Each move ID may publish cumulative checkpoints; duplicate delivery and
// messages on other clients never double-charge.
combat.round++;await E.startTurn(a,E.currentTurnKey(a));
assert.notEqual(M.preMoveToken(token,path("checkpoints",5,10)),false);
await M.movedToken(token,path("checkpoints",5,10),{},pc);assert.equal(a.system.action.value,2);
assert.notEqual(M.preMoveToken(token,path("checkpoints",15,0)),false);
await M.movedToken(token,path("checkpoints",15,0),{},pc);assert.equal(a.system.action.value,1);
await M.movedToken(token,path("checkpoints",15,0),{},pc);assert.equal(a.system.action.value,1);
await M.movedToken(token,path("checkpoints",15,0),{},other);assert.equal(a.system.action.value,1);
assert.equal(await drag(npcToken,"wrong-turn",5),false);
game.user=gm;assert.equal(await drag(npcToken,"forced-other",15),true);assert.equal(npc.system.action.value,3);
M.grantFreeMove(a);assert.equal(await drag(token,"forced-active",100),true);assert.equal(a.system.action.value,1);
combat.started=false;assert.equal(await drag(token,"explore",100),true);assert.equal(a.system.action.value,1);combat.started=true;
console.log("PASS native movement: path costs, direct drag, keyboard fragments, prepaid Stride, next action expiration, modes, armor, terrain, checkpoints, duplicates, GM override, and outside combat.");
// Real badge rendering code against lightweight Pixi API doubles.
class Container{constructor(){this.children=[];this.parent=null;this.width=0;this.height=0;}addChild(...xs){for(const x of xs){x.parent=this;this.children.push(x);this.width=Math.max(this.width,x.width??0);this.height=Math.max(this.height,x.height??0);}return xs[0];}removeChild(x){this.children=this.children.filter(y=>y!==x);x.parent=null;}destroy(){this.destroyed=true;}}
class Text{constructor(t,s){this.text=t;this.width=t.length*s.fontSize*.6;this.height=s.fontSize;}}
class Graphics{lineStyle(){return this}beginFill(){return this}drawRoundedRect(x,y,w,h){this.width=w;this.height=h;return this}endFill(){return this}}
globalThis.PIXI={VERSION:"7.4.3",Container,Text,Graphics};
const t=Object.assign(new Container(),{actor:a,document:{hidden:false},isVisible:true,w:100,h:100});
globalThis.canvas={tokens:{placeables:[t]}};
const rd=(score,domain="ph")=>({key:E.roundKey(a),choice:["AGI","Acrobatics",""],score,domain,label:"Dodge"});
a.system.roundDefense=rd(4);B.refreshDefenseBadge(t);assert.equal(t.children[0].children[1].text,"PH DEF 4");
a.system.roundDefense=rd(6,"mh");B.refreshDefenseBadge(t);assert.equal(t.children.length,1);assert.equal(t.children[0].children[1].text,"MH DEF 6");
const preview={getFlag:(_ns,key)=>key==="status"?"pending":key==="defensePreview"?[{actorUuid:a.uuid,state:rd(3)}]:null};
messages.push(preview);assert.equal(B.badgeState(a).text,"PH DEF 3");B.refreshDefenseBadge(t);assert.equal(t.children[0].children[1].text,"PH DEF 3");messages.pop();
B.refreshDefenseBadge(t);assert.equal(t.children[0].children[1].text,"MH DEF 6");
game.user=pc;t.document.hidden=true;B.refreshDefenseBadge(t);assert.equal(t.children.length,0);t.document.hidden=false;B.refreshDefenseBadge(t);assert.equal(t.children.length,1);
combat.round++;B.refreshAllDefenseBadges();assert.equal(t.children.length,0);a.system.roundDefense=rd(2);B.refreshAllDefenseBadges();assert.equal(t.children.length,1);
combat.started=false;B.refreshAllDefenseBadges();assert.equal(t.children.length,0);
console.log("PASS visible defense CR badge, switch, pending roll preview/cancel, hidden token privacy, and round/combat cleanup.");
// The test RNG is Node crypto.randomInt; this tests independent Roll objects
// and option wiring, not the proprietary Foundry RNG itself. Wide frequency
// tolerances catch fixed/cached results without introducing flaky tests.
const initial=rollCount;lastOptions=[];
for(const rank of [0,1,2,3,4]){
 const d=R.die(rank,"test"),counts=Array(d.sides).fill(0);
 for(let n=0;n<800;n++){const r=await E.rollPool([d]);assert.equal(r.rolls.length,1);counts[r.dice[0].value-1]++;}
 for(const c of counts)assert.ok(c>20&&c<350,"Non-varying die results");
}
assert.equal(rollCount-initial,4000);assert.equal(instances.size,rollCount);assert.equal(lastOptions.length,4000);
console.log("PASS 4,000 independent digital Roll evaluations, all legal faces observed; no manual/min/max options.");
