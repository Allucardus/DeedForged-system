import test from "node:test";
import assert from "node:assert/strict";
import {sidebarTabs,requestedTab,showSidebarTab,attachSidebarRecovery,sidebarDiagnostics} from "../scripts/sidebar-navigation.mjs";
import {chatComposer,refreshChatDice} from "../scripts/chat-dice.mjs";
function fixture(){
 const listeners={},calls=[];
 const root={id:"sidebar",querySelectorAll:()=>buttons,addEventListener:(n,h,o)=>{assert.equal(o.capture,true);listeners[n]=h;}};
 function button(id,extra={}){const b={dataset:{tab:id,group:"primary"},title:id,disabled:false,closest:s=>s.includes("[hidden]")?null:b,matches:()=>true,getClientRects:()=>[{}],getAttribute:()=>null,...extra};return b;}
 const buttons=[button("chat"),button("actors"),button("items"),button("settings",{disabled:true}),button("journal",{getClientRects:()=>[]}),button("secret")];
 class Sidebar{static TABS={chat:{},actors:{},items:{},settings:{},journal:{}};element=root;tabGroups={primary:"chat"};expanded=true;popouts={};changeTab(id,g){calls.push([id,g]);this.tabGroups.primary=id;}expand(){this.expanded=true;}}
 const sidebar=new Sidebar();return {sidebar,buttons,calls,listeners};
}
test("sidebar only selects visible enabled native tabs and refuses popped-out/unknown tabs",async()=>{
 const {sidebar,buttons,calls}=fixture();
 assert.deepEqual(sidebarTabs(sidebar).map(t=>t.id),["chat","actors","items"]);
 assert.equal(requestedTab({button:0,target:buttons[1]},sidebar),"actors");
 assert.equal(requestedTab({button:0,target:buttons[1],ctrlKey:true},sidebar),null);
 assert.equal(requestedTab({button:2,target:buttons[1]},sidebar),null);
 assert.equal(await showSidebarTab("secret",sidebar),false);
 assert.equal(await showSidebarTab("settings",sidebar),false);
 sidebar.popouts.items={rendered:true};assert.equal(await showSidebarTab("items",sidebar),false);
 sidebar.expanded=false;assert.equal(await showSidebarTab("actors",sidebar),true);assert.equal(sidebar.expanded,true);
 assert.deepEqual(calls,[["actors","primary"]]);
});
test("native click works first; broken navigation retries once; rapid clicks cancel older retries",async()=>{
 const {sidebar,buttons,listeners,calls}=fixture(),queued=[];
 globalThis.game={settings:{get:()=>true},modules:new Map(),system:{version:"0.4.3"}};
 attachSidebarRecovery(sidebar,{schedule:f=>queued.push(f)});attachSidebarRecovery(sidebar,{schedule:f=>queued.push(f)});
 const click=(i,opts={})=>listeners.click({button:0,target:buttons[i],...opts});
 click(1);sidebar.tabGroups.primary="actors";await queued.shift()();assert.equal(calls.length,0);
 click(2);await queued.shift()();assert.deepEqual(calls,[["items","primary"]]);
 click(0);click(1);await queued.shift()();await queued.shift()();assert.deepEqual(calls,[["items","primary"],["actors","primary"]]);
 click(1);click(3);click(2,{shiftKey:true});assert.equal(queued.length,0);
 assert.equal(sidebarDiagnostics(sidebar).activeTab,"actors");
});
test("v14 rich-text wrapper is the attachment anchor, not editor content or form",()=>{
 const wrapper={parentElement:{},querySelector:()=>null};
 const root={querySelector:q=>q==="#chat-message"?wrapper:null};
 assert.equal(chatComposer(root).host,wrapper);
 assert.equal(chatComposer(root).parent,wrapper.parentElement);
 assert.equal(chatComposer({querySelector:()=>null}),null);
});
test("late composer observed in chat root, without touching unrelated sidebar",()=>{
 let observed,removed=0;
 const root={isConnected:true,querySelector:()=>null,querySelectorAll:()=>[]};
 globalThis.ui={chat:{element:root},sidebar:{element:{querySelector(){throw Error("Sidebar must not be scanned for a chat editor");}}}};
 globalThis.MutationObserver=class{constructor(cb){this.cb=cb}observe(r,o){assert.equal(r,root);assert.equal(o.subtree,true);observed=this;}disconnect(){removed++}};
 refreshChatDice();assert.ok(observed);
 observed.cb([{target:{closest:()=>null}}]);root.isConnected=false;observed.cb([{target:{closest:()=>null}}]);assert.equal(removed,1);
 delete globalThis.MutationObserver;delete globalThis.ui;
});
