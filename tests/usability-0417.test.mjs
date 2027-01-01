import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {counterDrawing,counterState,counterChange,counterResizePatch,counterDiameter,visibleCounter,counterAudience} from "../scripts/map-counters.mjs";
import {bossSource,bossDefaults,BOSS_POWERS,BOSS_MECHANICS} from "../scripts/boss-design.mjs";
import {profile} from "../scripts/encounter-math.mjs";
import {legalProps,rank} from "../scripts/rules.mjs";
import {pointChoices,validatePointDraft} from "../scripts/point-dialog.mjs";
test("Counter diameter, audience, movement and count are independent",()=>{
 const s=counterState({label:" Gate ",value:4,start:8,size:125,audience:"selected",viewers:["p1","p1",null,"p2"]});
 const raw=counterDrawing(s,{grid:100,x:40,y:50,userId:"gm"});
 const doc={...raw,getFlag:()=>s};
 assert.equal(raw.shape.width,125);assert.equal(raw.hidden,true);assert.equal(raw.textAlpha,0);
 assert.equal(visibleCounter(doc,{id:"p1"}),true);assert.equal(visibleCounter(doc,{id:"p3"}),false);assert.equal(visibleCounter(doc,{isGM:true}),true);
 assert.deepEqual(counterChange(s,"minus"),{...s,value:3});
 const patch=counterResizePatch(doc,{...s,size:75,audience:"everyone",viewers:[]},100);
 assert.equal(patch.shape.width,75);assert.equal(patch.x,65);assert.equal(patch.y,75);assert.equal(patch.hidden,false);
 assert.equal(counterDiameter(100),100);assert.equal(counterDiameter(100,1000),200);
 const old={hidden:true,getFlag:()=>({label:"Old",value:9,start:10})};
 assert.equal(counterAudience(old),"gm");assert.equal(visibleCounter(old,{id:"p1"}),false);
});
test("All eighteen selectable boss special powers are legal and modeled",()=>{
 assert.equal(BOSS_POWERS.length,18);assert.ok(BOSS_MECHANICS.length>=13);
 for(const power of BOSS_POWERS)for(const tier of ["Novice","Advanced Veteran"]){
  const source=bossSource({...bossDefaults(tier),power:power.key});
  const item=source.items.find(i=>i.name===power.name);assert.equal(item.type,"ability");
  assert.ok(legalProps(item.system.props,{budget:rank(item.system.marks),allowed:item.system.allowed,damaging:["physical","mental"].includes(power.kind)}));
  const p=profile(source);assert.ok([...p.attacks,...p.heals].some(a=>a.name===power.name),power.name);
 }
 assert.equal(bossSource({...bossDefaults(),power:"shockwave",power2:"terror"}).items.length,5);
 assert.throws(()=>bossSource({...bossDefaults(),power:"shockwave",power2:"shockwave"}),/different/);
});
test("Point picker hides irrelevant context and validates affordability and real pending actions",()=>{
 const args={side:"player",choices:pointChoices("player",1),actors:[{uuid:"Actor.a",name:"Hero"}],exchanges:[{id:"abc",rerollEligible:true},{id:"foe",rerollEligible:false}]};
 const raw={effect:"insight",reason:"Find a clue",consent:"on"};
 assert.deepEqual(validatePointDraft(raw,args).errors,[]);
 assert.equal(validatePointDraft({...raw,context:"unused"},args).value.context,"");
 assert.ok(validatePointDraft({...raw,effect:"recovery"},args).errors.some(e=>e.field==="effect"));
 assert.equal(validatePointDraft({...raw,effect:"secondChance",pending:"abc"},args).value.context,"abc");
 assert.ok(validatePointDraft({...raw,effect:"secondChance",pending:"foe"},args).errors.length);
 assert.equal(validatePointDraft({...raw,effect:"secondChance"}, {...args,exchange:{id:"chat"}}).value.context,"chat");
 const rich={...args,choices:pointChoices("player",2)};
 assert.equal(validatePointDraft({...raw,effect:"recovery",pending:"manual",context:"r2 heal",actor:"Actor.a",track:"heal-ph"},rich).errors.length,0);
 assert.ok(validatePointDraft({...raw,effect:"recovery",pending:"manual",context:"r2 heal",actor:"Actor.a",track:"oops"},rich).errors.length);
 assert.ok(validatePointDraft({...raw,consent:""},args).errors.length);
});
test("Character sheet retains accessible counts and correction actions",()=>{
 const t=fs.readFileSync(new URL("../templates/actor/trackers.hbs",import.meta.url),"utf8");
 // Numeric counts are now visible as well as announced on updates.
 for(const name of ["actions-count","reactions-count"]){
  assert.ok(t.includes('data-df-'+name+' aria-live="polite"'),name);
 }
 const health=fs.readFileSync(new URL("../templates/actor/health.hbs",import.meta.url),"utf8");
 assert.match(health,/data-df-heal-count aria-live="polite"/);
 assert.match(health,/Mental armor reduction/);assert.match(health,/df-armor-ph/);assert.match(t,/data-action="adjustActionTracker"/);assert.match(health,/data-action="resetHealingSlot"/);
});
