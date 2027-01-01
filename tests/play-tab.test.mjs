import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

globalThis.foundry={applications:{
 api:{HandlebarsApplicationMixin:Base=>class extends Base{}},
 sheets:{ActorSheetV2:class{},ItemSheetV2:class{}}
}};
globalThis.game={user:{isGM:false}};
const {playFeatures, playCost, DeedActorSheet}=await import("../scripts/sheets.mjs");
const power=system=>({type:"ability",system});
const read=name=>readFileSync(new URL("../templates/actor/"+name+".hbs",import.meta.url),"utf8");

test("Only relevant powers open the Forms panel",()=>{
 for(const catalog of ["Transformation","Shapechanging","Beast Shape","Tiny Shape"]){
  assert.ok(playFeatures({},[power({catalog})],[]).showForms);
 }
 for(const ability of [{transformForm:"Wolf"},{tags:"other, Transformation"}]){
  assert.ok(playFeatures({},[power(ability)],[]).showForms);
 }
 assert.equal(playFeatures({},[power({catalog:"Fire Magic"}),{type:"gear",system:{tags:"transformation"}}],[]).playExtras,false);
});

test("Legacy forms remain accessible after a power is removed",()=>{
 assert.ok(playFeatures({activeForm:"Fox"},[],[]).showForms);
 assert.ok(playFeatures({forms:{wolf:{name:"Wolf"}}},[],[]).showForms);
});

test("A bond exposes the panel, but only a configured active companion gets commands",()=>{
 const inactive={profile:true,active:false}, active={profile:true,active:true};
 const setup=playFeatures({},[],[inactive]);
 assert.ok(setup.playExtras);
 assert.equal(setup.playCompanion,undefined);
 assert.equal(playFeatures({},[],[{active:true,profile:false}]).playCompanion,undefined);
 assert.equal(playFeatures({},[],[inactive,active]).playCompanion,active);
});

test("Play owns action controls and round defense",()=>{
 const play=read("tabs/play"), notes=read("tabs/notes")+read("tabs/notes-actions");
 for(const name of ["formOpen","formSave","formChange","condition","conditionsOpen","stride","rest","initiative"]){
  assert.ok(play.includes('data-action="'+name+'"'),name);
  assert.ok(!notes.includes('data-action="'+name+'"'),name);
 }
 assert.ok(!read("trackers").includes("Round defense"));
 assert.ok(play.includes("data-df-defense"));
 assert.ok(play.includes('data-action="companionCommandNew"'));
});

test("An open sheet follows combat start, turn changes and combat end",()=>{
 const sheet=new DeedActorSheet();
 const a=sheet.document={uuid:"Actor.a",isOwner:true,system:{action:{value:2,max:3,reaction:1}}};
 const defense={},rest={},end={},recovery={open:true};
 const nodes={"[data-df-defense]":defense,'[data-action="rest"]':rest,"[data-action=endTurn]":end,".df-recovery":recovery};
 sheet.element={querySelector:()=>({querySelector:key=>nodes[key],querySelectorAll:()=>[]})};
 sheet.refreshActionTracker();
 assert.ok(defense.hidden && !rest.disabled && end.disabled);
 const actor={actor:a};
 game.combat={started:true,combatants:[actor],combatant:actor,round:1};
 sheet.refreshActionTracker();
 assert.ok(!defense.hidden && rest.disabled && !recovery.open && !end.disabled);
 recovery.open=true;
 game.combat.combatant={actor:{uuid:"Actor.other"}};
 sheet.refreshActionTracker();
 assert.ok(end.disabled && recovery.open);
 game.combat=null;
 sheet.refreshActionTracker();
 assert.ok(defense.hidden && !rest.disabled && recovery.open && end.disabled);
});

test("Action costs use a count of diamonds, reactions a different symbol",()=>{
 for(const n of [1,2,3]){
  const cost=playCost(power({cost:n}));
  assert.equal(cost.actions.length,n);
  assert.equal(cost.label,n===1?"1 action":n+" actions");
 }
 assert.deepEqual(playCost(power({reaction:true,cost:2})),{reaction:true,label:"1 reaction"});
 const trackers=read("trackers");
 assert.match(trackers,/data-df-action-pip.*<svg/);
 assert.match(trackers,/data-df-reaction-pip.*<svg/);
 assert.match(read("health"),/data-df-heal-pip.*<svg/);
});

test("Turn controls precede defense and work independently of Common Actions",()=>{
 const play=read("tabs/play");
 const defense=play.indexOf("data-df-defense");
 for(const action of ["initiative","endTurn"]){
  const index=play.indexOf('data-action="'+action+'"');
  assert.ok(index>=0 && index<defense);
  assert.equal(play.lastIndexOf('data-action="'+action+'"'),index);
 }
 assert.ok(defense<play.indexOf("Common Actions"));
});

test("Standalone General Check stays off the sheet without losing item rolls",()=>{
 const play=read("tabs/play");
 assert.doesNotMatch(play+read("shared/item-actions"),/general check|data-action="roll"/i);
 assert.ok(play.includes('data-action="{{quickAction}}"'));
 assert.ok(read("shared/item-groups").includes('data-action="roll"'));
 assert.ok(play.includes('data-df-view-key="play-{{id}}"'));
});

test("An initiative of zero is displayed before combat starts",()=>{
 const sheet=new DeedActorSheet(),label={},button={setAttribute(){}};
 const actor=sheet.document={uuid:"Actor.zero",system:{action:{value:3,max:3,reaction:1}}};
 const nodes={'[data-action="initiative"]':button,'[data-df-initiative]':label};
 sheet.element={querySelector:()=>({querySelector:key=>nodes[key],querySelectorAll:()=>[]})};
 game.combat={started:false,combatants:[{actor,initiative:0}]};
 sheet.refreshActionTracker();
 assert.equal(label.textContent,"Initiative 0");
 game.combat=null;
 sheet.refreshActionTracker();
 assert.equal(label.textContent,"Initiative");
});
