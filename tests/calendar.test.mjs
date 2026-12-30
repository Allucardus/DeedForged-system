import test from "node:test";
import assert from "node:assert/strict";
import * as C from "../scripts/calendar-rules.mjs";
const config=()=>{
 const state=C.defaultCalendar();
 return C.reconfigureCalendar(state,{...state,name:"Siltmere reckoning",era:"AR",weekdays:["Flame","Tide","Stone","Sky","Rest"],
   months:[{name:"Raincall",days:20},{name:"Sunswell",days:10},{name:"Frostfall",days:15}],firstWeekday:3,leapEvery:4,leapMonth:2,leapDays:2});
};
test("custom week, calendar names, month lengths, epoch and simple leap interval",()=>{
 const c=config();
 assert.equal(C.formatDate(c,c.date),"Stone, Raincall 1, 1 AR");
 assert.equal(C.daysInMonth(c,3,2),10);assert.equal(C.daysInMonth(c,4,2),12);
 assert.equal(C.weekdayIndex(c,{year:1,month:1,day:1}),2);
 assert.deepEqual(C.shiftDays(c,{year:3,month:3,day:15},1),{year:4,month:1,day:1});
 assert.deepEqual(C.shiftDays(c,{year:4,month:2,day:10},2),{year:4,month:2,day:12});
 assert.deepEqual(C.shiftDays(c,{year:4,month:2,day:12},1),{year:4,month:3,day:1});
 assert.deepEqual(C.shiftDays(c,{year:5,month:1,day:1},-1),{year:4,month:3,day:15});
});
test("round-trip large dates and weekly jumps, no invalid day or epoch",()=>{
 const c=config();
 for(const n of [0,1,6,19,20,29,30,44,45,179,180,181,182,1234567,40000000]){
  const d=C.ordinalDate(c,n);assert.equal(C.dateOrdinal(c,d),n);
 }
 assert.deepEqual(C.shiftDays(c,{year:1,month:1,day:18},5),{year:1,month:2,day:3});
 assert.deepEqual(C.shiftMonth(c,{year:4,month:1,day:20},1),{year:4,month:2,day:12});
 assert.throws(()=>C.shiftDays(c,c.date,-1),/Calendar day/);
 assert.throws(()=>C.validateDate(c,{year:1,month:2,day:11}),/Day/);
 assert.throws(()=>C.calendarConfig({...c,weekdays:["Same","same"]}),/different/);
});
test("public event on correct cell and invalid month edits cannot silently relocate date or events",()=>{
 let c=config();
 c=C.addCalendarEvent(c,{id:"one",title:"Ferry festival",date:{year:1,month:1,day:18}});
 let cells=C.calendarGrid(c,c.date);assert.equal(cells.length%c.weekdays.length,0);assert.equal(cells.filter(x=>x.blank).length,5);assert.equal(cells.find(x=>x.today).day,1);assert.equal(cells.find(x=>x.day===18).events[0].title,"Ferry festival");
 assert.throws(()=>C.reconfigureCalendar(c,{...c,months:[{name:"Raincall",days:17},...c.months.slice(1)]}),/Ferry festival/);
 c=C.reconfigureCalendar(c,{...c,name:"New calendar",months:[{name:"Spring",days:20},...c.months.slice(1)]});
 assert.equal(c.events.length,1);assert.equal(c.events[0].date.day,18);
 c=C.updateCalendarEvent(c,"one",{title:"Rescheduled festival",date:{year:1,month:2,day:2}});assert.equal(c.events[0].id,"one");assert.equal(c.events[0].date.month,2);
 assert.throws(()=>C.addCalendarEvent(c,{id:"one",title:"Duplicate",date:c.date}),/already exists/);
});
test("calendar system writes only for GM; stale edits rejected; serialized changes and world persistence",async()=>{
 class App {async _prepareContext(){return {}}render(){this.rendered=true;return this;}}
 globalThis.foundry={applications:{api:{ApplicationV2:App,HandlebarsApplicationMixin:B=>class extends B{}}}};
 const {mutateCalendar,currentCalendar,calendarControl,registerCampaignCalendar,CampaignCalendar}=await import("../scripts/campaign-calendar.mjs");
 let stored=null,writes=0;const registrations=[],menus=[];
 const settings={get:()=>stored,set:async(ns,key,v)=>{stored=structuredClone(v);writes++;},register:(...args)=>registrations.push(args),registerMenu:(...args)=>menus.push(args)};
 const gm={isGM:true},player={isGM:false};
 globalThis.game={settings,user:gm};
 registerCampaignCalendar();assert.equal(registrations[0][2].scope,"world");assert.equal(menus[0][2].restricted,false);
 await assert.rejects(mutateCalendar(c=>c,{settings,user:player}),/Only the GM/);assert.equal(writes,0);
 await Promise.all([1,2,3].map(()=>mutateCalendar(c=>({...c,date:C.shiftDays(c,c.date,1)}),{settings,user:gm})));
 assert.equal(writes,3);assert.equal(currentCalendar(settings).date.day,4);assert.equal(stored.revision,3);
 await assert.rejects(mutateCalendar(c=>c,{settings,user:gm,expectedRevision:0}),/changed/);
 assert.equal(writes,3);
 const toolbar={tokens:{tools:{}}};calendarControl(toolbar);assert.equal(toolbar.tokens.tools.deedCalendar.visible,true);
 globalThis.game.user=player;const context=await new CampaignCalendar()._prepareContext({});assert.equal(context.gm,false);assert.match(context.dateLabel,/January 4/);
 globalThis.game.user=gm;assert.equal((await new CampaignCalendar()._prepareContext({})).gm,true);
});
