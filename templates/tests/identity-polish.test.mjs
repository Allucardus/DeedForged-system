import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {storyPreview} from "../scripts/sheet-identity.mjs";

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

test("Short stories stay visible and long previews end at a complete word where possible",()=>{
 assert.equal(storyPreview("A short story."),"");
 const preview=storyPreview("The road ran north.\n".repeat(20));
 assert.ok(preview.length<=161 && preview.endsWith("…"));
 assert.ok(!preview.includes("\n"));
 assert.equal(Array.from(storyPreview("🚀".repeat(190))).length,161);
});
