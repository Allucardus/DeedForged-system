import test from "node:test";
import assert from "node:assert/strict";
import {diceFormula,changeCount,countDice,validateFormula,keypadEdit,normalizeMode,rollGeneric,isChatApplication,chatComposer,externalTrayActive,openCalculator} from "../scripts/chat-dice.mjs";

test("compact tray increments, decrements and caps the retained pool",()=>{
 let c={};c=changeCount(c,4,1);c=changeCount(c,4,1);c=changeCount(c,6,1);
 assert.equal(diceFormula(c,-2),"2d4 + 1d6 - 2");
 c=changeCount(c,4,-1);assert.equal(countDice(c),2);c=changeCount(c,4,-1);c=changeCount(c,4,-1);assert.equal(c[4],0);
 assert.equal(changeCount({4:30},4,1)[4],30);
 assert.equal(changeCount({4:30,6:30,8:30,10:10},10,1)[10],10);
 assert.throws(()=>changeCount(c,7,1),/Invalid/);
});
test("calculator allows only simple bounded dice and arithmetic",()=>{
 assert.equal(validateFormula("2d6+(d4 - 2)*3"),"2d6 + ( 1d4 - 2 ) * 3");
 assert.equal(validateFormula("10 / (2+3)"),"10 / ( 2 + 3 )");
 for(const f of ["","0d6","31d4","30d4+30d6+30d8+11d10","1d3","1d40","1d20kh2","1d6!", "@actor","Math.random()", "2d6;alert(1)", "(2d6", "2 3","1+","1d4d8","10001","(((((((((1)))))))))"])assert.throws(()=>validateFormula(f),undefined,f);
 assert.equal(validateFormula("D20"),"1d20");
 assert.equal(validateFormula("2d20kh1 + 3d6kl2"),"2d20kh1 + 3d6kl2");
 assert.equal(diceFormula({4:1,20:2},3,"high"),"1d4 + 2d20kh1 + 3");
});
test("keypad builds valid sums and replaces the selected text",()=>{
 let r=keypadEdit("",0,0,"2");r=keypadEdit(r.value,r.cursor,r.cursor,"d6");assert.equal(r.value,"2d6");
 r=keypadEdit(r.value,r.cursor,r.cursor,"d4");assert.equal(r.value,"2d6 + 1d4");
 assert.equal(keypadEdit(r.value,0,r.value.length,"d8").value,"1d8");
 assert.equal(keypadEdit("5 + 2",5,5,"back").value,"5 + ");
 assert.equal(keypadEdit("1d4",3,3,"clear").value,"");
});
test("chat-only mount refuses unrelated forms and yields to external module",()=>{
 assert.equal(isChatApplication({id:"chat"}),true);assert.equal(isChatApplication({id:"chat-log-popout"}),true);
 class ChatLog{static tabName="chat"}assert.equal(isChatApplication(new ChatLog()),true);
 for(const id of ["sidebar","combat","actors","settings","items","journal"])assert.equal(isChatApplication({id}),false);
 assert.equal(chatComposer({querySelector:()=>null}),null);
 assert.equal(externalTrayActive(new Map([["dice-calculator",{active:true}]])),true);
 assert.equal(externalTrayActive(new Map([["dice-calculator",{active:false}]])),false);
});
test("free rolls use native visibility and no character advancement or attack flags",async()=>{
 const messages=[],modes=[],evaluated=[];
 globalThis.game={user:{id:"u",character:null,isGM:false}};
 globalThis.foundry={dice:{Roll:class {static validate(f){return !!f;}constructor(f){this.formula=f;}async evaluate(){this.total=3;evaluated.push(this.formula);return this;}}},documents:{ChatMessage:{getSpeaker:()=>({alias:"User"}),applyMode:(d,m)=>{modes.push(m);return {...d,visibility:m};},create:async d=>{messages.push(d);return d;}}}};
 for(const mode of ["default","public","gm","blind","self"])await rollGeneric("d4+1",mode);
 assert.deepEqual(modes,[undefined,"public","gm","blind","self"]);assert.equal(messages.length,5);
 for(const m of messages){assert.deepEqual(m.flags.deedforged,{});assert.equal(m.rolls[0].total,3);assert.equal(m.rolls[0].formula,"1d4 + 1");}
 await assert.rejects(()=>rollGeneric("1d4","unsupported"),/visibility/);await assert.rejects(()=>rollGeneric("invalid"),/ordinary dice/);assert.equal(evaluated.length,5);
 assert.throws(()=>normalizeMode("__proto__"),/visibility/);
});
test("calculator converts validated form to a native submission and preserves selected visibility",async()=>{
 const state={counts:{6:2},modifier:3,mode:"gm"},used=[];
 await openCalculator(state,{openDialog:async cfg=>{assert.equal(cfg.initial.formula,"2d6 + 3");assert.ok(cfg.validate({formula:"1d100 + 2",mode:"blind"}).errors.length===0);assert.ok(cfg.validate({formula:"bad",mode:"blind"}).errors.length>0);return cfg.validate({formula:"d100 + 2",mode:"blind"}).value;},submit:async(f,m)=>used.push([f,m])});
 assert.deepEqual(used,[["1d100 + 2","blind"]]);assert.equal(state.mode,"blind");
});

// Minimal simulated DOM contract for native composer attachment. This is not
// a real browser or a live Foundry instance; it detects unintended root/nav
// mutation and verifies actual event handlers can update/submit the panel.
test("composer-only panel is idempotent, scoped, submits and removes cleanly",async()=>{
 const {mountChatDice,registerChatDice}=await import("../scripts/chat-dice.mjs");
 const state={counts:{},modifier:0,mode:"default",remove:false},sent=[],hooks=new Map();
 const make=(key,attrs={})=>({key,dataset:{},attrs,children:[],listeners:{},value:"",textContent:"",hidden:false,disabled:false,
  setAttribute(k,v){this.attrs[k]=v},hasAttribute(k){return Object.hasOwn(this.attrs,k)},addEventListener(k,v){this.listeners[k]=v},
  closest(q){return q==="button"&&this.button?this:q==="[data-face]"&&this.dataset.face?this:null;},
  querySelector(q){return q==="output"?this.children[0]:null;}});
 let panel=null,navMutations=0,insertions=0,legacyRemoved=0;
 const controls={};for(const key of ["remove","calculator","formula","mod","mode","keep","clear","roll"]){const b=make(key,{["data-"+key]:""});b.button=["remove","calculator","clear","roll"].includes(key);controls["[data-"+key+"]"]=b;}
 const err=make("error");controls[".df-chat-dice-error"]=err;
 const faces=[4,6,8,10,12,20,100].map(n=>{const b=make("d"+n,{"data-face":String(n)});b.button=true;b.dataset.face=String(n);b.children=[make("qty")];return b;});
 const mods=[-1,1].map(n=>{const b=make("mod"+n,{"data-mod-step":String(n)});b.dataset.modStep=String(n);b.button=true;return b;});
 const root={ownerDocument:{createElement(tag){assert.equal(tag,"section");const p=make("panel");
  p.querySelector=q=>controls[q]??null;p.querySelectorAll=q=>q==="[data-face]"?faces:[];
  p.contains=b=>Object.values(controls).includes(b)||faces.includes(b)||mods.includes(b);
  p.remove=()=>{panel=null};return p;
 }},querySelector(q){if(q===".df-chat-dice")return panel;return q==="#chat-message"?editor:null},
 querySelectorAll(q){return q===".df-native-tray"&&!legacyRemoved?[{remove(){legacyRemoved++}}]:[]},
 contains:n=>n===form,append(){navMutations++;throw Error("Must not append to sidebar root");}};
 const form={parentElement:root};
 // v14 ProseMirror wrapper is an ordinary div, not contenteditable itself.
 const editor={parentElement:form,insertAdjacentElement(where,p){assert.equal(where,"afterend");panel=p;p.parentElement=form;insertions++;}};
 const options={state,enabled:true,external:false,submit:async(f,m)=>sent.push([f,m]),calculator:async()=>sent.push("calc")};
 const p=mountChatDice(root,options);assert.ok(p);assert.equal(mountChatDice(root,options),p);assert.equal(insertions,1);assert.equal(legacyRemoved,1);
 const click=async(target,shiftKey=false)=>p.listeners.click({target,shiftKey});
 await click(faces[1]);await click(faces[1]);await click(faces[0]);await click(faces[0],true);
 await click(controls["[data-remove]"]);await click(faces[1]);await click(controls["[data-remove]"]);
 await click(faces[3]);await click(mods[0]);controls["[data-mode]"].value="blind";controls["[data-mode]"].listeners.change();
 await click(controls["[data-roll]"]);assert.deepEqual(sent,[["1d6 + 1d10 - 1","blind"]]);
 assert.equal(controls["[data-formula]"].textContent,"1d6 + 1d10 - 1");
 await click(controls["[data-calculator]"]);assert.equal(sent[1],"calc");
 await click(controls["[data-clear]"]);assert.equal(controls["[data-roll]"].disabled,true);
 assert.equal(mountChatDice(root,{...options,external:true}),null);assert.equal(panel,null);
 // Neither generic rendering hook will touch a non-chat application, even
 // when its root is intentionally instrumented to throw on a query.
 globalThis.Hooks={on:(n,f)=>hooks.set(n,f),once:(n,f)=>hooks.set(n,f)};
 registerChatDice();const unrelated={querySelector(){throw Error("Non-chat root was touched")}};
 for(const id of ["combat","actors","items","journal","packs","settings","sidebar"]){assert.equal(hooks.has("renderApplicationV2"),false);hooks.get("renderChatLog")({id},unrelated);}
 assert.equal(navMutations,0);
});
