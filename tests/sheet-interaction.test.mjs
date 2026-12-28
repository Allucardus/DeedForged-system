import assert from "node:assert/strict";
import * as R from "../scripts/rules.mjs";
const replies=[],confirmations=[];
globalThis.foundry={applications:{api:{HandlebarsApplicationMixin:Base=>class extends Base{},DialogV2:{prompt:async()=>replies.shift(),confirm:async()=>confirmations.shift()}},sheets:{ActorSheetV2:class{},ItemSheetV2:class{}}}};
globalThis.game={user:{isGM:false}};
const S=await import("../scripts/sheets.mjs");
function node(attrs,tagName="SECTION"){
 return {dataset:attrs,tagName,hidden:true,open:false,attributes:{role:"tab"},classList:{toggle(k,v){this[k]=v}},setAttribute(k,v){this.attributes[k]=v},getAttribute(k){return this.attributes[k]}};
}
const tabs=S.SHEET_SECTIONS.map(tab=>node({dfNav:tab},"BUTTON"));
const panels=S.SHEET_SECTIONS.map(tab=>node({dfTab:tab},tab==="powers"?"DETAILS":"SECTION"));
const shared=node({dfTab:"skills advancement"});
const root={dataset:{},classList:{toggle(){}},querySelector:()=>null,querySelectorAll:s=>s==="[data-df-tab]"?[...panels,shared]:s==="[data-df-nav]"?tabs:[],contains:()=>true,addEventListener:(event,cb)=>root.click=cb};
const sheet=new S.DeedActorSheet();sheet.element={querySelector:()=>root};sheet.activateUX();
assert.equal(panels[0].hidden,false);assert.equal(panels[1].hidden,true);
for(let index=0;index<tabs.length;index++){
 const button=tabs[index];
 root.click({target:{closest:()=>button},preventDefault(){},stopPropagation(){}});
 assert.equal(sheet.dfTab,S.SHEET_SECTIONS[index]);
 panels.forEach((p,j)=>assert.equal(p.hidden,j!==index));
 assert.equal(button.attributes["aria-selected"],"true");
 assert.equal(shared.hidden,!["skills","advancement"].includes(S.SHEET_SECTIONS[index]));
}
assert.equal(panels[S.SHEET_SECTIONS.indexOf("powers")].open,true);
const item=(type,marks,props=R.emptyProps())=>({id:type,name:type,type,system:{marks,modeMarks:marks,props},async update(p){this.last=p;for(const [k,v] of Object.entries(p)){this.system[k.split(".")[1]]=v;}}});
const a={isOwner:true,system:{weaponMarks:{weapon:10}},async update(p){this.last=p;}};
const skill=item("skill",9),power=item("ability",30,{...R.emptyProps(),P:1,H:1}),specialization=item("specialization",0),companion=item("companion",10),mode=item("mode",8),weapon=item("weapon",0);
replies.push({marks:"10"});await S.editEntryMarks(a,skill);assert.equal(skill.system.marks,10);assert.equal(R.rank(skill.system.marks),1);
replies.push({marks:"30"});await S.editEntryMarks(a,specialization);assert.equal(specialization.system.marks,30);
replies.push({marks:"60"});await S.editEntryMarks(a,power);assert.equal(power.system.marks,60);assert.equal(power.system.props.H,1);
replies.push({marks:"9"});confirmations.push(false);await S.editEntryMarks(a,power);assert.equal(power.system.marks,60);
replies.push({marks:"9"});confirmations.push(true);await S.editEntryMarks(a,power);assert.equal(power.system.marks,9);assert.deepEqual(power.system.props,R.emptyProps());
replies.push({marks:"20"});await S.editEntryMarks(a,mode);assert.equal(mode.system.modeMarks,20);
replies.push({marks:"30"});await S.editEntryMarks(a,companion);assert.equal(companion.system.marks,30);
await assert.rejects(()=>S.editEntryMarks(a,weapon),/Weapons do not earn Marks/);
replies.push({marks:"101"});await assert.rejects(S.editEntryMarks(a,skill),/whole number/);
await assert.rejects(S.editEntryMarks({...a,isOwner:false},skill),/do not own/);
console.log("PASS actual sheet section switch handler, all tabs, shared sections, owner Marks, rank crossings, ability correction confirmation and bounds.");
const counter={},react={},pips=Array.from({length:3},()=>node({},"SPAN"));
sheet.document={system:{action:{value:3,max:3,reaction:1}}};
const trackerRoot={querySelector:s=>s==="[data-df-actions-count]"?counter:s==="[data-df-reactions-count]"?react:null,querySelectorAll:s=>s==="[data-df-action-pip]"?pips:[]};
sheet.element={querySelector:()=>trackerRoot};
sheet.refreshActionTracker();assert.equal(counter.textContent,"3 / 3");
sheet.document.system.action.value=1;sheet.document.system.action.reaction=0;
sheet.refreshActionTracker();assert.equal(counter.textContent,"1 / 3");assert.equal(react.textContent,"0 / 1");assert.deepEqual(pips.map(x=>x.classList.on),[true,false,false]);
console.log("PASS immediate sheet action/reaction numbers and action dots refresh from the same actor document.");
