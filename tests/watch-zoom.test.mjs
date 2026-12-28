import test from "node:test";
import assert from "node:assert/strict";
import {counterDrawing,counterChange,canManageCounter,visibleCounter,clampCounterPoint} from "../scripts/map-counters.mjs";
import {zoomFallbackAllowed,zoomTarget} from "../scripts/scene-zoom.mjs";
test("Watch data remains a supported native Drawing with distinct labels and state",()=>{
 const a=counterDrawing({label:"Fuse",value:3},{hidden:true}),b=counterDrawing({label:"Gate",value:0});
 assert.equal(a.shape.type,"e");assert.equal(a.shape.width,a.shape.height);assert.equal(a.hidden,true);assert.equal(b.hidden,false);
 assert.equal(counterChange(a.flags.deedforged.mapCounter,"plus").value,4);assert.equal(counterChange(b.flags.deedforged.mapCounter,"minus").value,0);
});
test("Watch mutations are GM only and require active scene; player hidden watch is not rendered",()=>{
 const d={parent:{id:"s"},hidden:true,getFlag:()=>({label:"Secret",value:1})};
 assert.equal(canManageCounter(d,{isGM:true},{id:"s"}),true);assert.equal(canManageCounter(d,{isGM:true},{id:"other"}),false);assert.equal(canManageCounter(d,{isGM:false},{id:"s"}),false);
 assert.equal(visibleCounter(d,{isGM:true}),true);assert.equal(visibleCounter(d,{isGM:false}),false);
 d.hidden=false;assert.equal(visibleCounter(d,{isGM:false}),true);
 assert.deepEqual(clampCounterPoint({x:999,y:-7},{x:20,y:30,width:400,height:300},100),{x:320,y:30});
});
test("Fallback permits plain unhandled player wheel only on viewed ready scene",()=>{
 const c={enabled:true,user:{isGM:false},scene:{id:"s"},ready:true,locked:false,defaultPrevented:false,modified:false,onBoard:true};
 assert.equal(zoomFallbackAllowed(c),true);
 for(const [key,value] of Object.entries({enabled:false,user:{isGM:true},scene:null,ready:false,locked:true,defaultPrevented:true,modified:true,onBoard:false,dialogOpen:true}))assert.equal(zoomFallbackAllowed({...c,[key]:value}),false,key);
 assert.ok(zoomTarget(1,-50)>1);assert.ok(zoomTarget(1,50)<1);assert.equal(zoomTarget(10,-50),10);assert.equal(zoomTarget(.1,50),.1);
});
