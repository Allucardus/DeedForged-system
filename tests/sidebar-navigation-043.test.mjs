import test from "node:test";
import assert from "node:assert/strict";
import * as sidebarModule from "../scripts/sidebar-navigation.mjs";
import * as dice from "../scripts/chat-dice.mjs";
import fs from "node:fs/promises";
test("sidebar diagnostic is read-only and exposes no activation or recovery functions",()=>{
 const button={dataset:{tab:"actors",group:"primary",action:"tab"},matches:()=>true,getClientRects:()=>[{}],classList:{contains:()=>false},getBoundingClientRect:()=>({left:0,top:0,width:10,height:10}),contains:()=>true};
 button.ownerDocument={elementFromPoint:()=>button,defaultView:{getComputedStyle:()=>({display:"block",visibility:"visible"})}};
 const root={id:"sidebar",querySelectorAll:s=>s.startsWith("nav")?[button]:[],querySelector:()=>null,addEventListener(){throw Error("Diagnostic attached a listener");}};
 const sidebar={element:root,tabGroups:{primary:"chat"},expanded:true,changeTab(){throw Error("Diagnostic changed tab");},expand(){throw Error("Diagnostic expanded the sidebar");}};
 globalThis.game={system:{version:"0.4.4"},modules:new Map(),version:"14.371"};
 globalThis.ui={chat:{element:{querySelector:()=>null}},sidebar};
 assert.deepEqual(Object.keys(sidebarModule),["sidebarDiagnostics"]);
 const r=sidebarModule.sidebarDiagnostics();assert.equal(r.activeTab,"chat");assert.equal(r.tabs[0].id,"actors");assert.equal(r.tabs[0].clickReachesButton,true);assert.equal(r.inlineDiceTray,false);
 delete globalThis.ui;delete globalThis.game;
});
test("independent tray template and entrypoint have no sidebar DOM injection or tab hook",async()=>{
 const source=await fs.readFile(new URL("../scripts/chat-dice.mjs",import.meta.url),"utf8");
 const main=await fs.readFile(new URL("../scripts/main.mjs",import.meta.url),"utf8");
 const tpl=await fs.readFile(new URL("../templates/free-dice.hbs",import.meta.url),"utf8");
 for(const token of ["MutationObserver","renderSidebar","renderChatLog","activateChatLog","deactivateChatLog","renderApplicationV2","insertAdjacentElement","chat-message","ui.sidebar","ui.chat"])assert.ok(!source.includes(token),token);
 for(const token of ["registerSidebarNavigation","registerSidebarSettings","refreshChatDice"])assert.ok(!main.includes(token),token);
 assert.ok(tpl.includes("df-detached-dice-panel")&&tpl.includes("data-roll")&&tpl.includes("data-face"));
 assert.equal(typeof dice.openDiceTray,"function");
});
