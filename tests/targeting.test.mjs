import assert from "node:assert/strict";
import * as T from "../scripts/targeting.mjs";
import * as R from "../scripts/rules.mjs";
import * as E from "../scripts/engine.mjs";
const scene={id:"map",grid:{units:"ft"}};
const grid={measurePath:([a,b])=>({distance:5*Math.max(Math.abs(a.i-b.i),Math.abs(a.j-b.j),Math.abs(a.k-b.k))})};
const actor=(id)=>({name:id,uuid:"Actor."+id,isOwner:true,system:{ph:{value:10,max:10},mh:{value:10,max:10},stats:Object.fromEntries(Object.keys(R.STATS).map(k=>[k,{marks:0}])),action:{value:3,max:3,reaction:1},conditions:{},guard:{armor:"clothing"}},items:[]});
const hero=actor("Hero"),enemy=actor("Enemy"),adjacent=actor("Near");
hero.items.get=id=>hero.items.find(i=>i.id===id);
const makeToken=(a,id,i,j,k=0,disposition=-1)=>({uuid:"Scene.map.Token."+id,name:id,actor:a,parent:scene,disposition,getOccupiedGridSpaceOffsets:()=>[{i,j,k}]});
const source=makeToken(hero,"Hero",0,0,0,1),target=makeToken(enemy,"Enemy",0,13),near=makeToken(adjacent,"Near",1,0);
const doc=t=>({uuid:t.uuid,actor:t.actor,token:t});
globalThis.canvas={scene,grid,tokens:{controlled:[{document:source,actor:hero}],placeables:[{document:source},{document:target}]}};
globalThis.game={user:{isGM:false,targets:new Set([{document:target,actor:enemy}])},combat:null,settings:{get:()=>"test"}};
const replies=[];
globalThis.foundry={applications:{api:{DialogV2:{prompt:async()=>replies.shift()}}}};
const makeItem=(name,system)=>({id:name,type:"weapon",name,system:{kind:"physical",cost:1,marks:0,baseRange:5,thrownRange:0,skill:"Melee Combat",attributes:"MIG/AGI",tags:"",...system}});
const sword=makeItem("Longsword",{}),spear=makeItem("Spear",{baseRange:10,thrownRange:20,tags:"reach"}),dagger=makeItem("Dagger",{thrownRange:15}),bow=makeItem("Longbow",{baseRange:60,skill:"Ranged Combat",attributes:"AGI",tags:"long-range ranged"});
const shootSkill={id:"shoot",name:"Ranged Combat",type:"skill",system:{marks:10,parent:""}};
hero.items.push(sword,spear,dagger,bow,shootSkill);
const response={stat:"MIG",cr:"3",skill:"",meaningful:"on",agiFree:"on",attackMode:"auto"};
async function configure(item,extra={}){replies.push({...response,...extra});return E.configureCheck(hero,item,{attack:true});}
assert.equal(T.distanceBetween(source,target),65);
let f=await configure(bow,{stat:"AGI",skill:"shoot"});
assert.deepEqual(f.distances,[65]);assert.deepEqual(f.rangePenalties,[1]);assert.equal(f.actions,2);assert.equal(f.attackType,"Ranged");assert.equal(f.targeting.mode,"automatic");
assert.match(E.attackRangeHint(hero,bow).text,/65 ft.*2 action.*\+1 CR/);
await assert.rejects(configure(sword),/beyond legal reach/);
f=await configure(dagger);assert.equal(f.thrown,true);assert.equal(f.stat,"AGI");assert.equal(f.skillId,"shoot");assert.equal(f.range,15);assert.deepEqual(f.rangePenalties,[10]);
const short=makeToken(enemy,"Enemy",0,2);
game.user.targets=new Set([{document:short,actor:enemy}]);canvas.tokens.placeables=[{document:source},{document:short}];
f=await configure(spear);assert.equal(f.thrown,false);assert.equal(f.attackType,"Reach melee");assert.equal(f.actions,1);
f=await configure(dagger);assert.equal(f.thrown,true);assert.equal(f.attackType,"Thrown (ranged)");
const close=makeToken(enemy,"Enemy",0,1);
game.user.targets=new Set([{document:close,actor:enemy}]);canvas.tokens.placeables=[{document:source},{document:close}];
f=await configure(dagger);assert.equal(f.thrown,false);
await assert.rejects(configure(bow,{stat:"AGI"}),/blocks this Long Range shot/);
game.user.targets=new Set([{document:target,actor:enemy}]);canvas.tokens.placeables=[{document:source},{document:target},{document:near}];
await assert.rejects(configure(bow,{stat:"AGI"}),/blocks this Long Range shot/);
near.hidden=true;
f=await configure(bow,{stat:"AGI",distance0:"5"});assert.deepEqual(f.distances,[65]);assert.equal(f.engaged,false); // player cannot falsify measured range
game.user.isGM=true;
f=await configure(bow,{stat:"AGI",rangeOverride:"on",distance0:"60"});assert.equal(f.targeting.mode,"gm-override");assert.deepEqual(f.distances,[60]);assert.deepEqual(f.rangePenalties,[0]);
game.user.isGM=false;
const big={...source,getOccupiedGridSpaceOffsets:()=>[{i:0,j:0,k:0},{i:0,j:12,k:0}]};
assert.equal(T.distanceBetween(big,target),5);
const high=makeToken(enemy,"High",0,0,4);assert.equal(T.distanceBetween(source,high),20);
const gridless={scene:{id:"map",grid:{units:"ft"}},grid:{measurePath:([a,b])=>({distance:Math.hypot(a.x-b.x,a.y-b.y,a.elevation-b.elevation)})}};
const at=(t,x,y,elevation=0)=>({...t,getOccupiedGridSpaceOffsets:()=>[],object:{center:{x,y}},elevation});
assert.equal(T.distanceBetween(at(source,0,0),at(target,3,4),{canvas:gridless}),5);
assert.equal(T.distanceBetween(at(source,0,0),at(target,3,4),{canvas:{...gridless,scene:{...gridless.scene,grid:{units:"m"}}}}),16.404199);
assert.equal(T.distanceBetween(source,target,{canvas:{...canvas,scene:{...scene,grid:{units:"squares"}}}}),null);
assert.equal(T.sameMeasurement(T.snapshot(hero,[doc(target)]),T.snapshot(hero,[doc(short)])),false);
assert.equal(T.chooseThrown(spear,[10]),false);assert.equal(T.chooseThrown(spear,[15]),true);assert.equal(T.chooseThrown(bow,[5]),false);
assert.equal(R.strikeCR(3+1,5),6);
assert.throws(()=>R.rangePlan({distances:[25],normal:60,ranged:true,reaction:true,actions:1}),/Reaction/);
console.log("PASS native-grid adapter, gridless/units, reach, throws, long range, automatic costs, hidden/adjacent enemies, manual override and range CR.");


// Boosted ranged weapons may buy range and reduce the overreach CR but cannot
// turn a melee hit into a ranged hit, or use the required second action as a boost.
game.user.targets=new Set([{document:target,actor:enemy}]);canvas.tokens.placeables=[{document:source},{document:target}];
f=await configure(bow,{stat:"AGI",skill:"shoot",boost0:"R"});assert.equal(f.actions,3);assert.equal(f.range,65);assert.deepEqual(f.rangePenalties,[0]);
await assert.rejects(configure(bow,{stat:"AGI",boost0:"R",boost1:"H"}),/exceeds three actions/);
game.user.targets=new Set([{document:close,actor:enemy}]);canvas.tokens.placeables=[{document:source},{document:close}];
await assert.rejects(configure(sword,{boost0:"R"}),/cannot use Range/);
hero.system.stats.MIG.marks=250;
await assert.rejects(configure(sword,{boost0:"T"}),/at its maximum/);
console.log("PASS ranged boost covers 5 ft., range tax is not a boost, melee cannot buy reach, d10 cap.");
