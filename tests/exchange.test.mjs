// Contract-level v14 tests with mocked document storage and two independent
// client module instances. No licensed Foundry server is used.
import assert from "node:assert/strict";
import * as R from "../scripts/rules.mjs";
import * as E from "../scripts/engine.mjs";
import * as P from "../scripts/engine.mjs?player-client";
const docs=new Map(), messages=[], replies=[], rolls=[], warnings=[], dialogs=[];
const gm={id:"gm",isGM:true,active:true};
const player={id:"pc",isGM:false,active:true};
const other={id:"other",isGM:false,active:true};
const users=[gm,player,other];users.get=id=>users.find(u=>u.id===id);users.activeGM=gm;
let evaluated=0;
const patch=(obj,fields)=>{for(const [key,val] of Object.entries(fields)){const keys=key.split(".");let parent=obj;while(keys.length>1){const part=keys.shift();parent=parent[part]??={}}const last=keys[0];if(last.startsWith("-="))delete parent[last.slice(2)];else parent[last]=structuredClone(val);}};
const wrap=obj=>Object.assign(obj,{async update(fields){patch(this,fields);return this;}});
function item(id,type,name,system={}){return wrap({id,type,name,system:{marks:0,modeMarks:0,props:R.emptyProps(),allowed:"PQH",cost:1,kind:"physical",tags:"",skill:"Melee Combat",attributes:"MIG/AGI",baseRange:5,weaponType:name,description:"",equipped:true,...system}});}
function actor(name,owner=null){
 const a=wrap({id:name,name,uuid:"Actor."+name,documentName:"Actor",type:"character",isOwner:true,
 system:{stats:Object.fromEntries(Object.keys(R.STATS).map(k=>[k,{marks:0}])),ph:{value:10,max:10},mh:{value:10,max:10},guard:{value:0,max:0,armor:"clothing"},action:{value:3,max:3,reaction:1,reserve:0,attacks:0,agileUsed:false},advance:true,movement:{marks:0},weaponMarks:{},conditions:{},opening:{},harmUsed:{},assist:{},swordUses:{},defenseBonus:0,defense:"",healingLog:{},healthMarks:{ph:0,mh:0},healthLog:{}},
 items:[],testUserPermission:u=>!!u?.isGM||u?.id===owner,
 async updateEmbeddedDocuments(type,patches){for(const p of patches){const i=this.items.get(p._id),v={...p};delete v._id;await i.update(v)}},
 async createEmbeddedDocuments(type,data){const entries=data.map((d,i)=>item("new"+this.items.length+i,d.type,d.name,d.system));this.items.push(...entries);return entries;}
 });
 a.items.get=id=>a.items.find(i=>i.id===id);docs.set(a.uuid,a);return a;
}
const a=actor("Attacker"), t=actor("Target","pc");
const dagger=item("dagger","weapon","Dagger"),skill=item("melee","skill","Melee Combat");
a.items.push(dagger,skill);
t.items.push(item("acro","skill","Acrobatics",{attributes:"AGI"}));
const combat={id:"combat",round:1,started:true,combatants:[{actor:a},{actor:t}],combatant:{actor:a}};
let uid=0;
messages.get=id=>messages.find(m=>m.id===id);
const newMessage=data=>{
 const m={...data,id:"m"+(++uid),flags:structuredClone(data.flags??{}),
  getFlag(scope,key){return this.flags[scope]?.[key]},
  async setFlag(scope,key,val){(this.flags[scope]??={})[key]=structuredClone(val);return this}
 };
 messages.push(m);return m;
};
globalThis.game={user:gm,users,combat,messages,settings:{get:()=>"scene"}};
gm.targets=new Set([{actor:t,document:{uuid:t.uuid}}]);
globalThis.ui={notifications:{info:()=>{},warn:m=>warnings.push(m)}};
globalThis.foundry={
 utils:{fromUuid:async id=>docs.get(id),deepClone:structuredClone},
 dice:{Roll:class{constructor(formula){this.formula=formula}async evaluate(){evaluated++;this.total=rolls.shift();assert.ok(Number.isInteger(this.total),"No unscripted roll");return this;}static fromJSON(s){return JSON.parse(s)}}},
 documents:{ChatMessage:{getSpeaker:({actor})=>({alias:actor.name}),create:async data=>newMessage(data)}},
 applications:{api:{DialogV2:{prompt:async data=>{dialogs.push({user:game.user.id,title:data.window.title});assert.ok(replies.length,"Unexpected dialog: "+data.window.title);return replies.shift();},confirm:async()=>true}}}
};
const status=m=>m.getFlag(E.ID,"status");
const config=()=>({stat:"MIG",track:"ph",skillId:skill.id,skillName:"Melee Combat",actions:1,reaction:false,p:null,boosts:[],distances:[5],engaged:false,range:5,cr:3,meaningful:true,agiFree:true,agile:false,visual:false,thrown:false});
const spend={damage:"on",harm:"0",bypass:"0",condition:"",note:"",extra:"0"};
// GM attacker and online player defender. The attack sends two physical dice
// immediately, with no GM defense prompt and no changes applied yet.
rolls.push(4,4);
const first=await E.declareAttack(a,dagger,config());
await E.waitForExchangeQueue();
assert.equal(first.user,gm.id);
assert.equal(E.requestAuthor(first),gm);
assert.equal(first.rolls.length,2);
assert.equal(evaluated,2);assert.equal(status(first),"pending");
assert.equal(dialogs.length,0);assert.equal(t.system.ph.value,10);
assert.equal(a.system.action.value,2);assert.equal(a.system.actionPayment.used,false);
assert.match(first.content,/Rolled • Dagger/);
assert.deepEqual(first.getFlag(E.ID,"request").attackFaces,[4,4]);
await assert.rejects(E.declareAttack(a,dagger,config()),/unresolved attack/);
assert.equal(evaluated,2);
game.user=player;rolls.push(4,3);replies.push({def:"1",agiFree:"on"});
P.dispatchExchangeMessage(first);await P.waitForExchangeQueue();
const defense=messages.at(-1);
assert.equal(defense.user,player.id);assert.equal(defense.rolls.length,2);
assert.equal(dialogs.at(-1).user,player.id);assert.match(dialogs.at(-1).title,/Defend/);
assert.equal(evaluated,4);assert.equal(t.system.action.reaction,1);
assert.equal(await P.canRespondToExchange(first,t.uuid),false);
game.user=gm;replies.push({minor:""});
E.dispatchExchangeMessage(defense);await E.waitForExchangeQueue();
assert.equal(status(first),"resolved",warnings.join("; "));assert.equal(evaluated,4);
assert.equal(t.system.action.reaction,1);assert.equal(t.system.roundDefense.score,3);assert.equal(a.system.action.value,2);
assert.equal(t.system.ph.value,10);assert.equal(a.system.actionPayment.used,true);
assert.equal(first.getFlag(E.ID,"defensePreview")[0].state.score,3);
assert.match(messages.at(-1).content,/CR 4/);
assert.equal(messages.at(-1).rolls.length,0);
assert.equal(t.items.get("acro").system.marks,1);
console.log("PASS GM immediately rolls; remote owner receives prompt and rolls; opposed CR uses same two attack dice; no duplicate roll or damage.");
// Next round, offline player: GM auto prompt. A response without reaction
// leaves target vulnerable; one packet commits. The hook and direct dispatcher
// both run; they must not double-apply damage.
player.active=false;combat.round=2;t.system.action.reaction=1;a.system.action.value=3;
rolls.push(4,1);replies.push({def:"0"},spend);
const second=await E.declareAttack(a,dagger,config());
E.dispatchExchangeMessage(second);await E.waitForExchangeQueue();
assert.equal(status(second),"resolved",warnings.join("; "));assert.equal(evaluated,6);
assert.equal(t.system.ph.value,9);assert.equal(t.system.action.reaction,1);
assert.equal(a.system.action.value,2);
assert.equal(dialogs.filter(d=>d.title==="Defend • Target"&&d.user===gm.id).length,1);
console.log("PASS offline owner / GM-only defense dialog, automatic resolution, one fixed packet.");
// No remaining reaction: no dialog to defend; auto failure. No dice rerolled.
combat.round=3;a.system.action.value=3;t.system.action.reaction=0;t.system.roundDefense={key:"combat:3",choice:null,score:null,domain:"ph",marked:false};
rolls.push(1,1);
const third=await E.declareAttack(a,dagger,config());await E.waitForExchangeQueue();
assert.equal(status(third),"resolved");assert.equal(evaluated,8);
assert.match(messages.at(-1).content,/Failure/);
assert.equal(a.system.action.value,2);assert.equal(t.system.ph.value,9);
console.log("PASS exhausted reaction skips defender prompt; failure auto-commits.");
// GM closes defense prompt, then uses the card fallback. Attacker original
// dice remain unchanged and damage is committed only once.
combat.round=4;t.system.action.reaction=1;a.system.action.value=3;
rolls.push(4,1);replies.push(null);
const fourth=await E.declareAttack(a,dagger,config());await E.waitForExchangeQueue();
assert.equal(status(fourth),"pending");assert.equal(evaluated,10);assert.equal(a.system.action.value,2);
replies.push({def:"0"},spend);
await E.queueExchangeResolution(fourth,{auto:false});await E.waitForExchangeQueue();
assert.equal(status(fourth),"resolved",warnings.join("; "));assert.equal(evaluated,10);
assert.equal(t.system.ph.value,8);assert.equal(a.system.action.value,2);
console.log("PASS dismissed dialog can resume with identical attacker dice.");
// Unauthorized response and altered results cannot resolve the pending roll.
combat.round=5;t.system.action.reaction=1;a.system.action.value=3;player.active=true;
rolls.push(4,4);
const fifth=await E.declareAttack(a,dagger,config());await E.waitForExchangeQueue();
game.user=other;await assert.rejects(P.promptDefense(fifth,t.uuid),/owner/);game.user=gm;
const bad=newMessage({user:other.id,rolls:[],flags:{[E.ID]:{defenseResponse:{requestId:fifth.id,targetUuid:t.uuid,choice:null}}}});
E.dispatchExchangeMessage(bad);await E.waitForExchangeQueue();
assert.equal(status(fifth),"pending");assert.equal(t.system.ph.value,8);assert.equal(evaluated,12);
assert.throws(()=>E.nativeFaces(fifth,fifth.getFlag(E.ID,"request").pool,[4,3]),/does not match/);
assert.deepEqual(E.nativeFaces({_source:{rolls:fifth.rolls.map(r=>JSON.stringify(r))}},fifth.getFlag(E.ID,"request").pool,[4,4]).map(d=>d.value),[4,4]);
assert.equal(warnings.length,0,warnings.join("; "));
console.log("PASS unauthorized response ignored, native roll serialization checked, altered faces rejected.");
// Player sheet entry (real configureCheck dialog, not a supplied config)
// publishes dice first; the primary GM then receives the document event.
await fifth.setFlag(E.ID,"status","cancelled");assert.equal(a.system.action.value,2);
player.active=true;t.testUserPermission=u=>u.isGM;a.testUserPermission=u=>u.isGM||u.id===player.id;
combat.round=6;t.system.action.reaction=1;a.system.action.value=3;
player.targets=gm.targets;game.user=player;
replies.push({stat:"MIG",cr:"3",skill:skill.id,actions:"1",distance0:"5",meaningful:"on",agiFree:"on"});rolls.push(4,1);
const sixth=await P.declareAttack(a,dagger);await P.waitForExchangeQueue();
assert.equal(sixth.user,player.id);assert.equal(status(sixth),"pending");assert.equal(evaluated,14);assert.equal(a.system.action.value,2);
assert.equal(dialogs.at(-1).user,player.id);
game.user=gm;replies.push({def:"0"},spend);E.dispatchExchangeMessage(sixth);
await E.waitForExchangeQueue();
assert.equal(status(sixth),"resolved",warnings.join("; "));
assert.equal(t.system.ph.value,7);assert.equal(evaluated,14);
console.log("PASS actual player attack configuration -> native attack roll -> GM document hook -> NPC defense.");
// Area activation uses one shared roll and uses one recorded pool across
// two targets without requesting impossible exhausted reactions.
const secondTarget=actor("OtherDefender");
combat.combatants.push({actor:secondTarget});combat.round=7;
t.system.action.reaction=0;secondTarget.system.action.reaction=0;a.system.action.value=3;
for(const x of [t,secondTarget])x.system.roundDefense={key:"combat:7",choice:null,score:null,domain:"ph",marked:false};
gm.targets=new Set([{actor:t,document:{uuid:t.uuid}},{actor:secondTarget,document:{uuid:secondTarget.uuid}}]);
const area=item("burst","ability","Burst",{area:true,attributes:"MIG",kind:"physical",rollSkill:"Melee Combat",baseRange:5,allowed:"H"});a.items.push(area);
rolls.push(4,4);replies.push(spend,spend);
const seventh=await E.declareAttack(a,area,{...config(),skillId:"",skillName:"Melee Combat",distances:[5,5],p:R.emptyProps()});
await E.waitForExchangeQueue();
assert.equal(status(seventh),"resolved",warnings.join("; "));
assert.equal(evaluated,16);assert.equal(t.system.ph.value,6);assert.equal(secondTarget.system.ph.value,9);
assert.equal(a.system.action.value,2);assert.equal(seventh.getFlag(E.ID,"comparison").length,2);
console.log("PASS area attack shares the actual rolled pool and resolves two independent targets.");
// Support attacks roll immediately but do not prompt a recipient to defend.
combat.round=8;a.system.action.value=3;gm.targets=new Set([{actor:t,document:{uuid:t.uuid}}]);
t.system.action.reaction=1;
const heal=item("heal","ability","Mend",{kind:"heal-ph",attributes:"REA",rollSkill:"Medicine",allowed:"V"});a.items.push(heal,item("medicine","skill","Medicine",{marks:0}));
rolls.push(4,4);
const eighth=await E.declareAttack(a,heal,{...config(),stat:"REA",track:"mh",skillId:"",skillName:"Medicine",p:R.emptyProps()});await E.waitForExchangeQueue();
assert.equal(status(eighth),"resolved",warnings.join("; "));
assert.equal(evaluated,18);assert.equal(t.system.ph.value,8);assert.equal(t.system.action.reaction,1);assert.equal(a.system.action.value,2);
console.log("PASS immediate recovery roll does not trigger a defense or spend recipient reaction.");
// Once a permitted Assist reroll is published, dismissing the effect chooser
// and retrying may not evaluate another die.
combat.round=9;a.system.action.value=3;t.system.action.reaction=0;t.system.roundDefense={key:"combat:9",choice:null,score:null,domain:"ph",marked:false};a.system.assist={key:E.roundKey(a),used:false,source:"Actor.Helper"};
rolls.push(1,1,4);replies.push({die:"0",source:"assist"},null);
const ninth=await E.declareAttack(a,dagger,config());await E.waitForExchangeQueue();
assert.equal(status(ninth),"pending");assert.equal(evaluated,21);
assert.equal(ninth.getFlag(E.ID,"rerollRecords").length,1);
replies.push(spend);
await E.queueExchangeResolution(ninth,{auto:false});await E.waitForExchangeQueue();
assert.equal(status(ninth),"resolved",warnings.join("; "));assert.equal(evaluated,21);assert.equal(a.system.assist.used,true);
assert.equal(t.system.ph.value,7);
console.log("PASS explicit Assist reroll is recorded and reused when the effect chooser is reopened.");
assert.equal(warnings.length,0,warnings.join("; "));
// Round defense: first defense is free, reroll only improves this one attack,
// same-attack reinforcement, permanent switches even on a worse result.
t.system.ph.value=10;t.system.mh.value=10;t.system.guard={value:0,max:3,armor:"clothing"};
t.system.stats.AGI.marks=75;t.items.get("acro").system.marks=30;t.items.get("acro").system.training={version:1,size:2,quantity:0};
t.system.stats.MIG.marks=25;t.items.push(item("parryskill","skill","Melee Combat",{marks:10,attributes:"MIG"}));
game.user=gm;gm.targets=new Set([{actor:t,document:{uuid:t.uuid}}]);combat.round=10;t.system.action.reaction=1;
async function roundStrike(faces,def){
 a.system.action.value=3;a.system.action.attacks=0;
 rolls.push(...faces);if(def)replies.push(def);
 const m=await E.declareAttack(a,dagger,config());await E.waitForExchangeQueue();
 assert.equal(status(m),"resolved",warnings.join("; "));return m.getFlag(E.ID,"comparison")[0];
}
const dodge={def:"1",agiFree:"on"}, parry={def:"2",agiFree:"on"};
let c=await roundStrike([1,1,5,2],dodge);
assert.equal(c.cr,6);assert.equal(t.system.roundDefense.score,5);assert.equal(t.system.action.reaction,1);
const initial=t.items.get("acro").system.marks;
c=await roundStrike([1,1,6,1],dodge);
assert.equal(c.cr,7);assert.equal(t.system.roundDefense.score,5);assert.equal(t.system.action.reaction,0);
assert.equal(t.items.get("acro").system.marks,initial+1);
c=await roundStrike([1,1]);assert.equal(c.cr,6);assert.equal(t.items.get("acro").system.marks,initial+1);
combat.round=11;t.system.action.reaction=1;
c=await roundStrike([1,1,5,2],dodge);assert.equal(c.cr,6);
c=await roundStrike([1,1,2,3],parry);assert.equal(c.cr,4);assert.equal(c.attackModifier,-1);assert.equal(t.system.roundDefense.score,3);assert.match(t.system.roundDefense.label,/Parry/);
c=await roundStrike([1,1]);assert.equal(c.cr,4);assert.equal(c.attackModifier,-1);assert.equal(t.system.action.reaction,0);
combat.round=12;t.system.action.reaction=1;
c=await roundStrike([1,1,2,3,6,2],{...dodge,reinforceFirst:"on"});
assert.equal(c.cr,7);assert.equal(t.system.roundDefense.score,3);assert.equal(t.system.action.reaction,0);
combat.round=13;t.system.action.reaction=0;
c=await roundStrike([1,1,5,2],dodge);assert.equal(c.cr,6);assert.equal(t.system.roundDefense.score,5);
assert.equal(rolls.length,0);assert.equal(replies.length,0);
console.log("PASS first free defense, temporary reinforcement, weaker permanent switch, reuse without extra Marks, first-attack reinforcement and spent-reaction first defense.");

// An expensive attack spends all three actions once, even on a failure.
combat.round=14;a.system.action.value=3;t.system.roundDefense={key:"combat:14",choice:null,score:null,domain:"ph",marked:false};t.system.action.reaction=0;
const heavy=item("heavy","ability","Heavy Strike",{cost:3,kind:"physical",attributes:"MIG",rollSkill:"Melee Combat",allowed:"H"});a.items.push(heavy);
rolls.push(1,1);const last=await E.declareAttack(a,heavy,{...config(),actions:3,skillId:"",skillName:"Melee Combat",p:R.emptyProps()});
assert.equal(a.system.action.value,0);await E.waitForExchangeQueue();assert.equal(status(last),"resolved",warnings.join("; "));assert.equal(a.system.action.value,0);assert.equal(a.system.actionPayment.used,true);
console.log("PASS 3-action attack consumes all actions immediately and never charges twice.");

foundry.applications.api.DialogV2.wait=foundry.applications.api.DialogV2.prompt;
// Assisted player selection: declaration is paid; after a free or held
// defense, GM receives a recommendation and waits for the actual owner.
game.settings.get=(_id,key)=>key==="automation"?"assisted":"scene";
combat.round=15;a.system.action.value=3;t.system.ph.value=10;t.system.roundDefense={key:"combat:15",choice:null,score:null,domain:"ph",marked:false};t.system.action.reaction=0;
a.system.assist={};t.system.opening={};player.active=true;player.targets=gm.targets;
game.user=player;rolls.push(4,1);
const assisted=await P.declareAttack(a,dagger,config());await P.waitForExchangeQueue();
game.user=gm;E.dispatchExchangeMessage(assisted);await E.waitForExchangeQueue();
assert.equal(status(assisted),"pending");assert.equal(a.system.action.value,2);assert.equal(t.system.ph.value,10);
const choice=assisted.getFlag(E.ID,"quickChoice");assert.equal(choice.damage,1);assert.equal(choice.successes,1);
const stranger=newMessage({user:other.id,flags:{[E.ID]:{successChoice:{requestId:assisted.id,signature:choice.signature,choice:"damage"}}}});
E.dispatchExchangeMessage(stranger);await E.waitForExchangeQueue();assert.equal(status(assisted),"pending");assert.equal(t.system.ph.value,10);
const yes=newMessage({user:player.id,flags:{[E.ID]:{successChoice:{requestId:assisted.id,signature:choice.signature,choice:"damage"}}}});
replies.push({});E.dispatchExchangeMessage(yes);await E.waitForExchangeQueue();
assert.equal(status(assisted),"resolved",warnings.join("; "));assert.equal(t.system.ph.value,9);assert.equal(a.system.action.value,2);
assert.equal(assisted.getFlag(E.ID,"finalSummary").length,1);
console.log("PASS assisted choice waits for actual attacking owner, rejects outsider, GM confirms, one packet and no double action cost.");

// Automatic straightforward one-success hit, no GM form or reroll.
game.settings.get=(_id,key)=>key==="automation"?"automatic":"scene";
combat.round=16;a.system.action.value=3;t.system.roundDefense={key:"combat:16",choice:null,score:null,domain:"ph",marked:false};t.system.action.reaction=0;
const numDialogs=dialogs.length;rolls.push(4,1);
const automatic=await E.declareAttack(a,dagger,config());await E.waitForExchangeQueue();
assert.equal(status(automatic),"resolved",warnings.join("; "));assert.equal(t.system.ph.value,8);assert.equal(a.system.action.value,2);assert.equal(dialogs.length,numDialogs);
assert.equal(rolls.length,0);assert.equal(replies.length,0);
console.log("PASS automatic standard hit applies exactly one packet without an additional GM decision.");


// Weapon boosts: authoritative reconstruction, fixed Harm, action and skill Mark accounting.
combat.round=17;a.system.action.value=3;a.system.stats.MIG.marks=25;skill.system.marks=10;skill.system.training={version:1,size:1,quantity:0};a.system.weaponMarks={dagger:0};
t.system.ph.value=10;t.system.guard.max=0;t.system.action.reaction=0;t.system.roundDefense={key:"combat:17",choice:null,score:null,domain:"ph",marked:false};
rolls.push(1,6);replies.push({stat:"MIG",cr:"3",skill:skill.id,distance0:"5",meaningful:"on",agiFree:"on",boost0:"S",boost1:"H"});
const boosted=await E.declareAttack(a,dagger);assert.equal(a.system.action.value,0);
assert.equal(boosted.rolls[1].formula,"1d6");assert.match(boosted.content,/Temporary Effort/);await E.waitForExchangeQueue();
assert.equal(status(boosted),"resolved",warnings.join("; "));assert.equal(t.system.ph.value,8);assert.equal(a.system.action.value,0);assert.equal(skill.system.marks,13);assert.equal(a.system.weaponMarks.dagger,0);
console.log("PASS weapon Skill and Harm boosts, one fixed damage packet and three actions paid once.");

// Display the defender's real native roll before the primary GM resolves damage.
const B=await import("../scripts/defense-badge.mjs");
combat.round=18;a.system.action.value=3;t.system.action.reaction=1;t.system.ph.value=10;t.system.roundDefense={key:"",choice:null,score:null};player.active=true;t.testUserPermission=u=>u.isGM||u.id===player.id;
game.user=gm;rolls.push(1,1);
const pending=await E.declareAttack(a,dagger,config());await E.waitForExchangeQueue();assert.equal(status(pending),"pending");
game.user=player;replies.push({def:"1",agiFree:"on"});rolls.push(5,2);
const defenseForBadge=await P.promptDefense(pending,t.uuid);assert.ok(defenseForBadge);assert.equal(status(pending),"pending");
assert.equal(B.badgeState(t).text,"PH DEF 5");assert.equal(t.system.roundDefense.key,"");
game.user=gm;E.dispatchExchangeMessage(defenseForBadge);await E.waitForExchangeQueue();
assert.equal(status(pending),"resolved",warnings.join("; "));assert.equal(B.badgeState(t).text,"PH DEF 5");
combat.round=19;assert.equal(B.badgeState(t),null);
console.log("PASS round defense badge from validated native response before GM resolution, then clears next round.");

// Consumable action is charged when declared by a player, not again when the GM confirms the dose.
combat.round=20;a.system.action.value=3;a.system.ph.value=7;a.system.healingLog={};player.targets=new Set();
const potion=item("potion","gear","Healing Potion",{tags:"potion-ph-2",quantity:1});a.items.push(potion);
game.user=player;await P.declareConsumable(a,potion);
const drink=messages.findLast(m=>m.getFlag(E.ID,"request")?.itemId==="potion");assert.ok(drink);
assert.equal(a.system.action.value,2);assert.equal(potion.system.quantity,1);assert.equal(status(drink),"pending");
a.items.push(item("care-medicine","skill","Medicine",{marks:10}));game.user=gm;rolls.push(4,4);await E.resolveRequest(drink);
assert.equal(status(drink),"resolved",warnings.join("; "));assert.equal(a.system.action.value,2);assert.equal(potion.system.quantity,0);assert.equal(a.system.ph.value,9);
console.log("PASS player consumable payment reduces Actions immediately, GM consumes receipt without double charging.");

// Charge the same native ability over three turns, then resolve exactly once.
// No roll, Harm, resource refund or Marks until release.
const newPower=item("charge-power","ability","Charged Strike",{attributes:"MIG",rollSkill:"Melee Combat",allowed:"H",baseRange:5});
a.items.push(newPower,item("sta","skill","Stamina",{marks:10}),item("resolve","skill","Resolve",{marks:10}));a.system.stats.END.marks=25;a.system.stats.PRE.marks=25;
combat.round=21;a.system.action.value=3;a.system.ph.value=10;a.system.mh.value=10;t.system.ph.value=10;t.system.action.reaction=0;t.system.roundDefense={key:"combat:21",choice:null,score:null,domain:"ph",marked:false};
game.user=gm;player.active=false;
const prevRolls=evaluated,prevMarks=newPower.system.marks;
replies.push({stat:"MIG",cr:"3",skill:skill.id,distance0:"5",meaningful:"on",agiFree:"on",boost0:"H",boost1:"S",startCharge:"on"});
await E.declareAttack(a,newPower);assert.equal(a.system.action.value,0);assert.equal(evaluated,prevRolls);assert.equal(newPower.system.marks,prevMarks);assert.equal(t.system.ph.value,10);assert.ok(a.system.chargedAbility.id);
a.system.ph.value=9;rolls.push(4,1);await E.checkChargeConcentration(a);assert.ok(a.system.chargedAbility.id);assert.equal(a.system.chargedAbility.ph,9);assert.equal(a.items.get("sta").system.marks,10);
combat.round=22;a.system.action.value=3;replies.push({choice:"H"});await E.declareAttack(a,newPower);assert.equal(a.system.action.value,1);assert.deepEqual(a.system.chargedAbility.paid,[3,2,0]);
combat.round=23;a.system.action.value=3;t.system.roundDefense={key:"combat:23",choice:null,score:null,domain:"ph",marked:false};replies.push({choice:"H"});await E.declareAttack(a,newPower);assert.equal(a.system.action.value,0);assert.deepEqual(a.system.chargedAbility.paid,[3,2,3]);
replies.push({choice:"release"},{cr:"3",distance0:"5",meaningful:"on",agiFree:"on"},{...spend,harm:"3"});rolls.push(1,6);
const chargedRelease=await E.declareAttack(a,newPower);await E.waitForExchangeQueue();
assert.equal(status(chargedRelease),"resolved",warnings.join("; "));assert.equal(a.system.action.value,0);assert.equal(a.system.chargedAbility.id,"");assert.equal(a.system.actionPayment.used,true);assert.equal(t.system.ph.value,6);assert.equal(newPower.system.marks,prevMarks+3);assert.equal(evaluated,prevRolls+4);assert.equal(rolls.length,0);assert.equal(replies.length,0);
console.log("PASS three-round charge: 3+2+3 actions, physical concentration, zero-cost release, one roll and one capped advancement award.");

combat.round=24;a.system.action.value=3;replies.push({stat:"MIG",cr:"3",skill:skill.id,distance0:"5",meaningful:"on",agiFree:"on",startCharge:"on"});await E.declareAttack(a,newPower);
a.system.mh.value=9;rolls.push(1,1);await E.checkChargeConcentration(a);assert.equal(a.system.chargedAbility.id,"");assert.equal(a.system.action.value,2);assert.equal(a.items.get("resolve").system.marks,10);
console.log("PASS failed mental concentration cancels without refunds or advancement.");

// Online charging player receives the check, not the GM rolling silently.
// Pending prompts lock the charge; valid native response is adjudicated once.
const CH=await import("../scripts/charge-rules.mjs");
combat.round=25;combat.combatant={actor:t};player.active=true;t.system.ph.value=10;t.system.mh.value=10;t.system.action.value=3;
const playerPower=item("charge-online","ability","Online Charge",{rollSkill:"Arcana",attributes:"REA",allowed:"RDH"});
t.items.push(playerPower,item("sta-online","skill","Stamina",{marks:10}),item("res-online","skill","Resolve",{marks:10}));
t.system.stats.END.marks=25;t.system.stats.PRE.marks=25;
t.system.chargedAbility=CH.beginCharge({id:"online",combat:combat.id,round:combat.round,itemId:playerPower.id,stat:"REA",skillId:"",minimum:1,boosts:[],ph:10,mh:10});
game.user=gm;t.system.ph.value=9;const oldRoll=evaluated;
await E.checkChargeConcentration(t);
assert.equal(evaluated,oldRoll);assert.equal(t.system.chargedAbility.pending.length,1);
const concRequest=messages.findLast(m=>m.getFlag(E.ID,"concentrationRequest"));
assert.ok(concRequest);assert.equal(concRequest.getFlag(E.ID,"concentrationStatus"),"pending");
game.user=other;assert.equal(await P.canRespondConcentration(concRequest),false);
game.user=player;replies.push({});rolls.push(4,4);P.dispatchConcentration(concRequest);await P.waitForConcentrationQueue();
const concResponse=messages.findLast(m=>m.getFlag(E.ID,"concentrationResponse"));assert.equal(concResponse.user,player.id);
game.user=gm;E.dispatchConcentration(concResponse);await E.waitForConcentrationQueue();
assert.equal(concRequest.getFlag(E.ID,"concentrationStatus"),"maintained",warnings.join("; "));assert.equal(t.system.chargedAbility.id,"online");assert.equal(t.system.chargedAbility.pending.length,0);assert.equal(t.system.action.value,3);
await E.checkChargeConcentration(t,{kind:"pressure",scope:"magic",track:"mh",modifier:2});
assert.equal(t.system.chargedAbility.pressure,2);
t.system.mh.value=9;await E.checkChargeConcentration(t);assert.equal(t.system.chargedAbility.pending[0].cr,5);
const secondConcentration=messages.findLast(m=>m.getFlag(E.ID,"concentrationRequest"));
game.user=player;replies.push({});rolls.push(1,1);P.dispatchConcentration(secondConcentration);await P.waitForConcentrationQueue();
game.user=gm;E.dispatchConcentration(messages.findLast(m=>m.getFlag(E.ID,"concentrationResponse")));await E.waitForConcentrationQueue();
assert.equal(secondConcentration.getFlag(E.ID,"concentrationStatus"),"lost",warnings.join("; "));assert.equal(t.system.chargedAbility.id,"");assert.equal(t.system.mh.value,9);assert.equal(t.system.ph.value,9);assert.equal(t.system.action.value,3);assert.equal(t.items.get("res-online").system.marks,10);
console.log("PASS owner concentration dialog, independently validated native response, pressure and loss without additional penalty.");

// Weapon points choose a two-square sweep without the old specialty dice.
combat.round=26;combat.combatant={actor:a};player.active=false;
a.system.action.value=3;a.system.ph.value=10;a.system.mh.value=10;a.system.stats.MIG.marks=25;
skill.system.marks=10;skill.system.training={version:1,size:1,quantity:0};
const greatsword=item("greatsword","weapon","Greatsword",{tags:"cleave",baseRange:5});
const swordsmanship=item("sword-spec","specialization","Swordsmanship",{marks:60,parent:"Melee Combat",training:{version:1,size:3,quantity:0}});
a.items.push(greatsword,swordsmanship);
for(const x of [t,secondTarget]){x.system.ph.value=10;x.system.mh.value=10;x.system.action.reaction=0;x.system.roundDefense={key:"combat:26",choice:null,score:null,domain:"ph",marked:false};}
gm.targets=new Set([{actor:t,document:{uuid:t.uuid}},{actor:secondTarget,document:{uuid:secondTarget.uuid}}]);
replies.push({stat:"MIG",cr:"3",skill:skill.id,distance0:"5",distance1:"5",meaningful:"on",agiFree:"on",wp_H:"1",wp_A:"2",wp_R:"0",wp_D:"0"},spend,spend);
rolls.push(4,4);
const sweep=await E.declareAttack(a,greatsword);await E.waitForExchangeQueue();
assert.equal(status(sweep),"resolved",warnings.join("; "));
assert.equal(sweep.rolls[1].formula,"1d4");assert.equal(sweep.getFlag(E.ID,"request").p.H,1);
assert.equal(sweep.getFlag(E.ID,"request").p.A,2);
assert.equal(t.system.ph.value,8);assert.equal(secondTarget.system.ph.value,8);
assert.equal(a.system.action.value,2);assert.equal(skill.system.marks,11);assert.equal(swordsmanship.system.marks,61);
console.log("PASS weapon sweep: reusable allocation, broad dice, single payment, independent targets and one award to each progression track.");
