import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {watchPreviews,readStory} from "../scripts/sheet-identity.mjs";

const template = file => readFileSync(new URL("../templates/actor/"+file+".hbs",import.meta.url),"utf8");
const tab = template("tabs/identity");

test("Languages follow Appearance and existing biography stays escaped",()=>{
 const center = tab.split('data-df-scroll-key="description"')[1].split('data-df-scroll-key="story"')[0];
 assert.ok(center.includes("identityView.appearance"));
 assert.ok(center.indexOf("languagePractice") > center.indexOf("identityView.appearance"));
 assert.ok(center.includes('class="df-id-biography">{{sys.biography}}</div>'));
 assert.ok(center.includes('data-action="notesOpen"'));
 assert.ok(!template("header").includes('data-df-nav="identity"'));
});

test("Both trait groups keep accessible controls and combat restrictions",()=>{
 const groups = tab.split('class="df-trait-tools"').slice(1);
 assert.equal(groups.length,2);
 for(const group of groups){
  const buttons = group.split("</div>")[0].match(/<button [^>]+>/g);
  for(const button of buttons){
   assert.match(button,/aria-label=/);
   assert.match(button,/title=/);
   if(button.includes("changeTrait"))assert.match(button,/traitsPanel.inCombat/);
  }
 }
});

test("Previews follow visible line overflow when a column changes width",t=>{
 let resize;
 const button={hidden:false};
 const target={clientWidth:0,clientHeight:54,scrollHeight:54,parentElement:{querySelector:()=>button}};
 const previous=globalThis.ResizeObserver;
 t.after(()=>{if(previous)globalThis.ResizeObserver=previous;else delete globalThis.ResizeObserver;});
 globalThis.ResizeObserver=class {constructor(callback){resize=()=>callback([{target}]);} observe(row){assert.equal(row,target);}};
 watchPreviews({querySelectorAll:()=>[target]});
 resize();
 assert.equal(button.hidden,false);
 target.clientWidth=260;
 resize();
 assert.equal(button.hidden,true);
 target.scrollHeight=72;
 resize();
 assert.equal(button.hidden,false);
});

test("The reading window rejects unknown fields before reading private data",async()=>{
 await assert.rejects(readStory({},"constructor"),/Unknown narrative/);
});

test("Each narrative keeps an independent edit and read action",()=>{
 assert.equal(tab.match(/data-action="readStory"/g).length,2);
 assert.equal(tab.match(/data-action="editStory"/g).length,2);
 assert.ok(tab.includes("Character Background"));
 assert.ok(!tab.includes("df-id-more"));
});
