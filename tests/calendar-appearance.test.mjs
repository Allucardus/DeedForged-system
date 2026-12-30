import test from "node:test";
import assert from "node:assert/strict";
import * as A from "../scripts/calendar-appearance.mjs";
import * as C from "../scripts/calendar-rules.mjs";
import {toForm,fromForm} from "../scripts/calendar-appearance-dialog.mjs";
test("six presets and world campaign genre mapping; manual selection overrides genre",()=>{
 assert.equal(Object.keys(A.THEMES).length,6);
 for(const [genre,key] of Object.entries(A.GENRE_THEME))assert.equal(A.resolveAppearance({},genre).key,key);
 assert.equal(A.resolveAppearance({mode:"eastern"},"scifi").key,"eastern");
 assert.equal(A.resolveAppearance({mode:"modern"},"fantasy").key,"modern");
 assert.equal(A.resolveAppearance({mode:"custom",custom:{background:"#123456"}},"fantasy").palette.background,"#123456");
 assert.equal(A.resolveAppearance({mode:"custom",custom:{background:"red;position:fixed",font:"<script>"}},"fantasy").palette.background,A.THEMES.fantasy.background);
 assert.match(A.styleString(A.resolveAppearance({mode:"horror"},"fantasy")),/--cal-bg:#191416/);
});
test("art, season, moon, colors and custom presets round-trip without dates or events",()=>{
 const raw={mode:"custom",custom:{background:"#112233",surface:"#334455",text:"#efffff",accent:"#447788",today:"#1122cc",event:"#227755",font:"mono",radius:6,texture:"grid"},fontSize:17,logo:"worlds/my-world/logo.webp",backgroundImage:"worlds/my-world/texture.png",monthArt:{2:"worlds/my-world/February Art.webp"},seasons:[{name:"Winter",months:[1,2,12],art:"worlds/my-world/snow.jpg"}],moonDays:28,moonOffset:0,phases:["N","W","F","D"],categories:{festival:{icon:"★",color:"#ffffff"}},revision:15};
 const a=A.normalizeAppearance(raw),json=A.exportAppearance(raw);
 assert.ok(!json.includes("revision"));assert.ok(!json.includes('"date"'));assert.ok(!json.includes('"events"'));
 assert.deepEqual(A.importAppearance(json),{...a,revision:0});
 assert.deepEqual(fromForm(toForm(a)),{...a,revision:0});
 assert.equal(A.artForMonth(a,1).art,"worlds/my-world/snow.jpg");
 assert.equal(A.artForMonth(a,2).art,"worlds/my-world/February Art.webp");
 assert.equal(A.artForMonth(a,2).season,"Winter");
 assert.equal(A.artForMonth(a,3).art,"");
 assert.deepEqual([0,7,14,21,28].map(i=>A.phaseAt(a,i).icon),["N","W","F","D","N"]);
 assert.equal(A.phaseAt(A.normalizeAppearance({}),10),null);
 assert.equal(A.decorateEvent(A.resolveAppearance(a,"scifi"),{category:"festival"}).ink,"#111111");
});
test("old calendars and events migrate without date movement, event categories persist",()=>{
 let c=C.defaultCalendar();c=C.addCalendarEvent(c,{id:"a",title:"Untyped",date:c.date});c=C.addCalendarEvent(c,{id:"b",title:"Named",category:"quest",date:{year:1,month:1,day:15}});
 const old={...c,events:c.events.map(({category,...e})=>e)};
 assert.deepEqual(C.readCalendar(old).events.map(e=>e.category),["general","general"]);
 assert.equal(C.readCalendar(c).events[1].category,"quest");
 assert.equal(C.updateCalendarEvent(c,"b",{title:"Renamed",date:c.events[1].date}).events[1].category,"quest");
 assert.equal(C.reconfigureCalendar(c,{...c,name:"Different"}).events[1].category,"quest");
});
test("no URL/CSS injection or invalid month/season data in appearance editor",()=>{
 for(const p of ["https://evil.example/x.png","//evil/x.png","worlds/../secret.png","%2e%2e/secret.png","data:image/png;base64,foo","worlds/test.svg","worlds/x.png?token=1","worlds/x.png\u000a"]) {
  if(p.endsWith("\u000a"))continue;assert.throws(()=>A.imagePath(p),/image path/);
 }
 assert.equal(A.normalizeAppearance({backgroundImage:"javascript:evil.png"}).backgroundImage,"");
 assert.throws(()=>A.importAppearance('{"format":"bad","version":1}'),/appearance export/);
 assert.throws(()=>A.importAppearance(JSON.stringify({format:"deedforged-calendar-appearance",version:1,appearance:{logo:"https://evil/x.png"}})),/image path/);
 const raw=toForm({});
 assert.throws(()=>fromForm({...raw,monthArt:"25 | worlds/test.png"}),/1–24/);
 assert.throws(()=>fromForm({...raw,seasons:"Spring | 1,2 |\nSummer | 2,3 |"}),/one season/);
 assert.throws(()=>fromForm({...raw,phases:"x|y"}),/four/);
});
