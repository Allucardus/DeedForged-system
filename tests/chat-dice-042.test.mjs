import test from "node:test";
import assert from "node:assert/strict";
import {scoreTray,rollCheck,diceFormula,changeCount,countDice,validateFormula,keypadEdit,normalizeMode,rollGeneric,openCalculator,wireDicePanel,registerChatDice,openDiceTray} from "../scripts/chat-dice.mjs";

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
test("free rolls send the evaluated roll to Foundry without overriding the result card",async t=>{
 const sent=[],evaluated=[];
 const token={id:"token"},actor={isOwner:true,isToken:true,token};
 const old={game:globalThis.game,foundry:globalThis.foundry,canvas:globalThis.canvas};
 t.after(()=>Object.assign(globalThis,old));
 globalThis.game={user:{id:"u",character:null,isGM:false}};
 globalThis.canvas={tokens:{controlled:[{actor}]}};
 class Roll {
  constructor(formula){this.formula=formula;}
  async evaluate(){this.total=6;evaluated.push(this);return this;}
  async toMessage(data,options){
   assert.equal(this.total,6);
   sent.push({roll:this,data,options});
  }
 }
 globalThis.foundry={dice:{Roll},documents:{ChatMessage:{getSpeaker:args=>{
  assert.equal(args.actor,actor);
  assert.equal(args.token,token);
  return {alias:"Hero"};
 }}}};
 for(const mode of ["default","public","gm","blind","self"]){
  const roll=await rollGeneric("1d4 + 1d6 - 1",mode);
  assert.equal(roll,sent.at(-1).roll);
 }
 assert.equal(sent.length,5);
 assert.deepEqual(sent.map(m=>m.options),[{},...["public","gm","blind","self"].map(messageMode=>({messageMode}))]);
 for(const [i,m] of sent.entries()){
  assert.equal(m.roll,evaluated[i]);
  assert.equal(m.roll.formula,"1d4 + 1d6 - 1");
  assert.deepEqual(m.data,{speaker:{alias:"Hero"},flavor:"Free roll"});
 }
 await assert.rejects(()=>rollGeneric("1d4","unsupported"),/visibility/);
 await assert.rejects(()=>rollGeneric("invalid"),/ordinary dice/);
 assert.equal(evaluated.length,5);
 assert.throws(()=>normalizeMode("__proto__"),/visibility/);
});
test("calculator converts validated form to a native submission and preserves selected visibility",async()=>{
 const state={counts:{6:2},modifier:3,mode:"gm"},used=[];
 await openCalculator(state,{openDialog:async cfg=>{assert.equal(cfg.initial.formula,"2d6 + 3");assert.ok(cfg.validate({formula:"1d100 + 2",mode:"blind"}).errors.length===0);assert.ok(cfg.validate({formula:"bad",mode:"blind"}).errors.length>0);return cfg.validate({formula:"d100 + 2",mode:"blind"}).value;},submit:async(f,m)=>used.push([f,m])});
 assert.deepEqual(used,[["1d100 + 2","blind"]]);assert.deepEqual(state,{counts:{},modifier:0,mode:"blind",keep:"all"});
});
test("canceling or failing a calculator roll preserves the pending pool",async()=>{
 const state={counts:{8:2},modifier:-1,mode:"gm",keep:"high"};
 const before=structuredClone(state);
 await openCalculator(state,{openDialog:async()=>null});
 assert.deepEqual(state,before);
 await assert.rejects(openCalculator(state,{openDialog:async()=>({formula:"2d8",mode:"public"}),submit:async()=>{throw Error("offline")}}),/offline/);
 assert.deepEqual(state,before);
});

// Exercise the same panel handlers used by the independent window. No
// Foundry runtime or browser is simulated as real; native contracts are mocks.
test("standalone dice controls remain functional without accessing native chat DOM",async()=>{
 const state={counts:{},modifier:0,mode:"default",keep:"all"},sent=[];
 const make=(key,attrs={})=>({key,dataset:{},attrs,children:[],listeners:{},value:"",textContent:"",hidden:false,disabled:false,
  setAttribute(k,v){this.attrs[k]=v},hasAttribute(k){return Object.hasOwn(this.attrs,k)},addEventListener(k,v){this.listeners[k]=v},
  closest(q){return q==="button"&&this.button?this:q==="[data-face]"&&this.dataset.face?this:null;},
  querySelector(q){return q==="output"?this.children[0]:null;}});
 const controls={};for(const key of ["cr","calculator","formula","mod","mode","keep","clear","roll"]){const b=make(key,{["data-"+key]:""});b.button=["calculator","clear","roll"].includes(key);controls["[data-"+key+"]"]=b;}
 controls[".df-chat-dice-error"]=make("error");
 const faces=[4,6,8,10,12,20,100].map(n=>{const b=make("d"+n,{"data-face":String(n)});b.button=true;b.dataset.face=String(n);b.children=[make("qty")];return b;});
 const mods=[-1,1].map(n=>{const b=make("mod"+n,{"data-mod-step":String(n)});b.dataset.modStep=String(n);b.button=true;return b;});
 const p=make("panel");
 p.matches=q=>q===".df-detached-dice-panel";
 p.querySelector=q=>controls[q]??null;p.querySelectorAll=q=>q==="[data-face]"?faces:[];
 p.contains=b=>Object.values(controls).includes(b)||faces.includes(b)||mods.includes(b);
 const guard=new Proxy({}, {get(){throw Error("Native chat or sidebar was accessed");}});
 globalThis.ui={chat:guard,sidebar:guard};globalThis.document=guard;
 const opts={state,submit:async(f,m,check)=>sent.push([f,m,check]),calculator:async()=>sent.push("calc")};
 assert.equal(wireDicePanel(p,opts),p);assert.equal(wireDicePanel(p,opts),undefined);
 assert.equal(wireDicePanel({matches:()=>false,querySelector(){throw Error("Unrelated panel queried")}},opts),undefined);
 const click=async(target,shiftKey=false)=>p.listeners.click({target,shiftKey});
 await click(faces[1]);await click(faces[1]);await click(faces[0]);await click(faces[0],true);
 p.listeners.contextmenu({target:faces[1],preventDefault(){}});
 await click(faces[3]);await click(mods[0]);controls["[data-mode]"].value="blind";controls["[data-mode]"].listeners.change();
 controls["[data-keep]"].value="high";controls["[data-keep]"].listeners.change();
 await click(controls["[data-roll]"]);assert.deepEqual(sent,[["1d6 + 1d10","blind",{cr:3,modifier:-1,d4:"trained"}]]);
 assert.deepEqual(state,{counts:{},modifier:0,mode:"blind",keep:"all"});
 assert.equal(controls["[data-mod]"].value,0);
 assert.equal(controls["[data-roll]"].disabled,true);
 assert.equal(controls["[data-formula]"].textContent,"Choose dice");
 await click(controls["[data-calculator]"]);assert.equal(sent[1],"calc");
 await click(controls["[data-clear]"]);assert.equal(controls["[data-roll]"].disabled,true);
 delete globalThis.ui;delete globalThis.document;
});
test("dice registration has exactly one hook, left-toolbar only; no native chat or sidebar inspections",async()=>{
 const hooks=new Map();
 globalThis.Hooks={on:(n,f)=>hooks.set(n,f),once:(n,f)=>hooks.set(n,f)};
 const guard=new Proxy({}, {get(){throw Error("Native chat or sidebar was accessed");}});
 globalThis.ui={chat:guard,sidebar:guard};globalThis.document=guard;
 registerChatDice();assert.deepEqual([...hooks.keys()],["getSceneControlButtons"]);
 class ApplicationV2{async render(){this.renderCount=(this.renderCount??0)+1;}bringToFront(){this.front=true;}}
 globalThis.foundry={applications:{api:{ApplicationV2,HandlebarsApplicationMixin:Base=>class extends Base{}}}};
 const controls={tokens:{tools:{}}};hooks.get("getSceneControlButtons")(controls);
 assert.equal(controls.tokens.tools.deedFreeDice.title,"Free dice tray");
 await controls.tokens.tools.deedFreeDice.onChange();
 const window=await openDiceTray();
 assert.equal(window.constructor.DEFAULT_OPTIONS.id,"deedforged-free-dice");
 assert.equal(window.constructor.PARTS.tray.template,"systems/deedforged/templates/free-dice.hbs");
 assert.equal(window.renderCount,2);assert.equal(window.front,true);
 assert.deepEqual((await window._prepareContext({})).faces,[4,6,8,10,12,20,100]);
 delete globalThis.ui;delete globalThis.document;
});

function term(faces,...values){
 return {faces,results:values.map(result=>({result,active:true}))};
}
test("CR applies to each adjusted die, ties succeed and natural matches add a bonus",()=>{
 const result=scoreTray({dice:[term(4,3,2),term(8,5,5),term(12,2)]},3,-2);
 assert.deepEqual(result.faces.map(d=>d.adjusted),[1,0,4,4,0]);
 assert.equal(result.normalSuccesses,2);
 assert.equal(result.criticalBonus,1);
 assert.equal(result.successes,3);
 assert.equal(result.outcome,"1 Success and 2 Boosts");
});
test("Minor success, failure, and trained matches below CR use the same rules as the sheet",()=>{
 assert.equal(scoreTray({dice:[term(6,2)]},3).outcome,"Minor Success");
 assert.equal(scoreTray({dice:[term(6,1)]},3).outcome,"Failure");
 const near=scoreTray({dice:[term(4,1),term(6,1)]},3);
 assert.equal(near.successes,0);
 assert.equal(near.outcome,"Minor Success");
 assert.deepEqual(near.faces.map(d=>d.adjusted),[2,2]);
});
test("RP, equipment and unranked dice never create trained bonuses",()=>{
 const dice=[term(4,3),term(6,3),term(12,3),term(20,3),term(100,3)];
 assert.equal(scoreTray({dice},3,0,"rp").successes,4);
 assert.equal(scoreTray({dice},3,0,"gear").successes,5);
 assert.equal(scoreTray({dice},3).successes,6);
});
test("Discarded dice cannot meet CR or contribute to matches",()=>{
 const d=term(8,6,6,6);
 d.results[0].active=false;
 d.results[1].discarded=true;
 assert.equal(scoreTray({dice:[d]},3).successes,1);
});
test("Tray posts one scored card with no sum, retaining Foundry visibility",async t=>{
 const old={game:globalThis.game,foundry:globalThis.foundry};
 t.after(()=>Object.assign(globalThis,old));
 const messages=[];
 globalThis.game={user:{id:"u"}};
 globalThis.foundry={dice:{Roll:class {
  async evaluate(){return {dice:[term(4,3),term(6,5)],total:8}}
 }},documents:{ChatMessage:{
  getSpeaker:()=>({alias:"Test"}),applyMode:(data,mode)=>({...data,mode}),
  create:async data=>{messages.push(data);return data;}
 }}};
 for(const mode of ["default","public","gm","blind","self"]){
  await rollCheck("1d4 + 1d6",mode,{cr:4,modifier:-1});
 }
 assert.deepEqual(messages.map(m=>m.mode),[undefined,"public","gm","blind","self"]);
 for(const m of messages){
  assert.equal(m.rolls.length,1);
  assert.deepEqual(m.flags.deedforged,{});
  assert.match(m.content,/CR 4/);
  assert.match(m.content,/3 → 2/);
  assert.match(m.content,/5 → 4/);
  assert.match(m.content,/1 full success/);
  assert.doesNotMatch(m.content,/\b8\b/);
 }
 for(const cr of [0,2.5,100])await assert.rejects(rollCheck("1d6","public",{cr,modifier:0}),/CR/);
 assert.equal(messages.length,5);
});

test("Both trays keep CR and the modifier without a global d4 selector",async()=>{
 const {readFile}=await import("node:fs/promises");
 for(const name of ["free","embedded"]){
  const html=await readFile(new URL("../templates/"+name+"-dice.hbs",import.meta.url),"utf8");
  assert.doesNotMatch(html,/data-d4-role/);
  assert.match(html,/data-cr /);
  assert.match(html,/data-mod[ >]/);
 }
 assert.equal(scoreTray({dice:[term(4,3),term(6,3)]},3).criticalBonus,1);
});

test("The free check explains natural matches above and below CR without double counting", async t=>{
 const old={game:globalThis.game,foundry:globalThis.foundry};
 t.after(()=>Object.assign(globalThis,old));
 globalThis.game={user:{id:"tester"}};
 let card;
 globalThis.foundry={dice:{Roll:class{
  async evaluate(){return {dice:[term(4,2),term(6,2)]};}
 }},documents:{ChatMessage:{
  getSpeaker:()=>({alias:"Test"}),applyMode:data=>data,create:async data=>(card=data)
 }}};
 const hit=await rollCheck("1d4 + 1d6","default",{cr:3,modifier:0});
 assert.equal(hit.successes,3);
 assert.match(card.content,/1 Success and 2 Boosts/);
 assert.match(card.content,/2 → 3/);
 assert.match(card.content,/\+1 Critical Boost/);
 const near=await rollCheck("1d4 + 1d6","default",{cr:4,modifier:0});
 assert.equal(near.successes,0);
 assert.match(card.content,/Minor Success/);
 assert.match(card.content,/No Critical Boosts/);
});
