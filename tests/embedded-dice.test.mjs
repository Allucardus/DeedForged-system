import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createDock,findComposer,registerDock} from "../scripts/embedded-dice.mjs";

function fixture() {
  const frames=[];
  let mounts=0;
  const anchor={
    isConnected:true, parentElement:{closest:()=>null}, closest:()=>null,
    before(panel){mounts++;this.previousElementSibling=panel;}
  };
  const doc={getElementById(id){assert.equal(id,"chat-message");return anchor;}};
  const build=async()=>({remove(){if(anchor.previousElementSibling===this)anchor.previousElementSibling=null;}});
  const dock=createDock({doc,build,paint:()=>{},schedule:fn=>frames.push(fn)});
  async function flush(){while(frames.length){frames.shift()();await Promise.resolve();}}
  return {dock,anchor,doc,flush,mounts:()=>mounts};
}

test("Chat rerenders coalesce and the composer stays in place",async()=>{
  const {dock,anchor,flush,mounts}=fixture();
  const original=anchor.parentElement;
  dock.enable(true);
  for(let i=0;i<10;i++)dock.queue();
  await flush();
  dock.queue();await flush();
  assert.equal(mounts(),1);
  assert.equal(anchor.parentElement,original);
  dock.enable(false);
  assert.equal(anchor.previousElementSibling,null);
});

test("Notification overlay has no tray and returning to chat restores the same controls",async()=>{
  const {dock,anchor,flush}=fixture();
  dock.enable(true);await flush();
  const first=anchor.previousElementSibling;
  anchor.closest=q=>q.includes("#chat-notifications")?{}:null;
  dock.queue();await flush();
  assert.equal(anchor.previousElementSibling,null);
  anchor.closest=()=>null;
  dock.queue();await flush();
  assert.equal(anchor.previousElementSibling,first);
});

test("The floating window takes over until it closes",async()=>{
  const {dock,anchor,flush}=fixture();
  dock.enable(true);await flush();
  const first=anchor.previousElementSibling;
  dock.pop(true);dock.queue();await flush();
  assert.equal(anchor.previousElementSibling,null);
  dock.pop(false);await flush();
  assert.ok(anchor.previousElementSibling);
  assert.notEqual(anchor.previousElementSibling,first);
});

test("Closing during an in-flight template load does not resurrect the tray",async()=>{
  const {doc,anchor}=fixture();
  let release;
  const dock=createDock({doc,build:()=>new Promise(resolve=>{release=resolve}),paint:()=>{},schedule:fn=>fn()});
  dock.enable(true);dock.pop(true);release({});await Promise.resolve();
  assert.equal(anchor.previousElementSibling,undefined);
});

test("Missing, disconnected and rich-text composers are handled without changing editor content",()=>{
  const {doc,anchor}=fixture();
  assert.equal(findComposer({getElementById:()=>null}),null);
  anchor.isConnected=false;assert.equal(findComposer(doc),null);
  anchor.isConnected=true;
  const outer={parentElement:anchor.parentElement};
  anchor.closest=q=>q.includes("prose-mirror")?outer:null;
  assert.equal(findComposer(doc),outer);
});

test("Only chat input, chat log and our own window receive render hooks",()=>{
  const hooks=[];
  registerDock({once:n=>hooks.push(n),on:n=>hooks.push(n)});
  assert.deepEqual(hooks,["init","ready","renderChatInput","renderChatLog","renderDeedforgedDiceTray","closeDeedforgedDiceTray"]);
});

test("Manifest loads the tray and its template contains only non-submit buttons",async()=>{
  const read=path=>readFile(new URL("../"+path,import.meta.url),"utf8");
  const manifest=JSON.parse(await read("system.json"));
  assert.ok(manifest.esmodules.includes("scripts/embedded-dice.mjs"));
  assert.ok(manifest.styles.includes("styles/embedded-dice.css"));
  const html=await read("templates/embedded-dice.hbs");
  for(const key of ["fold","face","pop","clear","mode","roll","calculator","formula","keep","mod","mod-step"])
    assert.ok(html.includes("data-"+key),key);
  for(const view of ["embedded","free"]){
    const source=await read("templates/"+view+"-dice.hbs");
    assert.doesNotMatch(source,/data-remove/);
    assert.ok(source.includes('for="df-'+view+'-modifier"'));
    assert.ok(source.includes('id="df-'+view+'-modifier"'));
  }
  assert.doesNotMatch(html,/<button(?! type="button")|data-action=|data-tab=|<form/);
});
