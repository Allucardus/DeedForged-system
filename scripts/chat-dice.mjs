// Independent free-dice window. No chat DOM, sidebar hooks, document listeners,
// module dependency, character check or advancement.
import {evaluate, DICE} from "./rules.mjs";
import * as E from "./engine.mjs";
import {validatedDialog,issue,validation} from "./validated-dialog.mjs";

export const FACES=Object.freeze([4,6,8,10,12,20,100]);
export const MODES=Object.freeze({default:"Chat mode",public:"Public",gm:"GM roll",blind:"Blind GM",self:"Self"});
const clampInt=(v,min,max)=>Math.max(min,Math.min(max,Number.isFinite(Number(v))?Math.trunc(Number(v)):0));
export const countDice=counts=>FACES.reduce((n,f)=>n+clampInt(counts?.[f],0,30),0);
export function diceFormula(counts,modifier=0,keep="all"){
 const terms=FACES.filter(n=>clampInt(counts?.[n],0,30)>0).map(n=>clampInt(counts[n],0,30)+"d"+n+((keep==="high"||keep==="low")&&clampInt(counts[n],0,30)>1?(keep==="high"?"kh1":"kl1"):""));
 if(!terms.length)throw Error("Choose at least one die.");
 const m=clampInt(modifier,-100,100);
 return terms.join(" + ")+(m?m>0?" + "+m:" - "+Math.abs(m):"");
}
export function changeCount(counts,faces,delta){
 if(!FACES.includes(faces)||![1,-1].includes(delta))throw Error("Invalid dice control.");
 const next={...counts},before=clampInt(next[faces],0,30);
 next[faces]=delta>0&&countDice(counts)>=100?before:clampInt(before+delta,0,30);
 return next;
}
export function normalizeMode(mode){
 if(!Object.hasOwn(MODES,mode))throw Error("Choose a valid chat visibility.");
 return mode;
}

// Small arithmetic grammar; only numeric terms and ordinary dice, with bounded
// pool size and nesting. All actual evaluation is by Foundry's native Roll.
export function validateFormula(raw){
 const s=String(raw??"").trim().toLowerCase();
 if(!s||s.length>160)throw Error("Enter a dice or arithmetic formula (up to 160 characters).");
 const pattern=/\s*((?:\d+)?d(?:100|20|12|10|8|6|4)(?:k[hl]\d+)?|\d+|[+\-*/()])/gy,tokens=[];
 let offset=0;
 while(offset<s.length){
  pattern.lastIndex=offset;const m=pattern.exec(s);
  if(!m)throw Error("Use ordinary dice, kh/kl, whole numbers, +, −, ×, ÷ and parentheses.");
  tokens.push(m[1]);offset=pattern.lastIndex;
 }
 if(tokens.length>100)throw Error("Use a shorter formula.");
 let i=0,total=0;
 const term=depth=>{
  if(depth>8)throw Error("Too many nested parentheses or signs.");
  const t=tokens[i++];
  if(t==="+"||t==="-"){term(depth+1);return;}
  if(t==="("){expression(depth+1);if(tokens[i++]!==")")throw Error("Close each parenthesis.");return;}
  const d=/^(\d*)d(100|20|12|10|8|6|4)(?:k[hl](\d+))?$/.exec(t??"");
  if(d){
   const n=d[1]?Number(d[1]):1;
   if(!Number.isSafeInteger(n)||n<1||n>30||(total+=n)>100)throw Error("Limit each die term to 1–30 dice and each roll to 100 dice total.");
   if(d[3]&&(Number(d[3])<1||Number(d[3])>n))throw Error("Keep between one die and the number rolled.");
   return;
  }
  if(!/^\d+$/.test(t??"")||Number(t)>10000)throw Error("Enter a die or a whole number from 0 to 10,000.");
 };
 const product=depth=>{term(depth);while(["*","/"].includes(tokens[i])){i++;term(depth);}};
 const expression=depth=>{product(depth);while(["+","-"].includes(tokens[i])){i++;product(depth);}};
 expression(0);
 if(i!==tokens.length)throw Error("Put an operator between terms and check parentheses.");
 return tokens.map(t=>/^d\d+(?:k[hl]\d+)?$/.test(t)?"1"+t:t).join(" ");
}
export function keypadEdit(value,start,end,key){
 let text=String(value??""),a=clampInt(start,0,text.length),b=Math.max(a,clampInt(end,0,text.length));
 if(key==="clear")return {value:"",cursor:0};
 if(key==="back"){if(a===b)a=Math.max(0,a-1);return {value:text.slice(0,a)+text.slice(b),cursor:a};}
 const before=text.slice(0,a),after=text.slice(b);
 let insert=String(key);
 if(/^d(?:100|20|12|10|8|6|4)$/.test(insert)){
  const last=before.trimEnd();
  // A typed count can be followed by a die key; a finished die/parenthesis
  // gets an addition operator so repeated die keys build valid pools.
  if(/(?:^|[+\-*/(])\s*\d+$/.test(last))insert=insert;
  else if(/(?:d\d+(?:k[hl]\d+)?|\))$/.test(last))insert=" + 1"+insert;
  else insert="1"+insert;
 }
 return {value:(before+insert+after).slice(0,160),cursor:Math.min(160,a+insert.length)};
}
export async function rollGeneric(formula,mode="default"){
 const safe=validateFormula(formula),visibility=normalizeMode(mode);
 const RollClass=foundry.dice?.Roll??globalThis.Roll;
 if(!RollClass)throw Error("Foundry's native dice engine is not available.");
 if(typeof RollClass.validate==="function"&&!RollClass.validate(safe))throw Error("Foundry cannot parse that dice formula.");
 const roll=await new RollClass(safe).evaluate();
 if(!Number.isFinite(roll.total))throw Error("This formula has no finite result.");
 // Keep the selected token as speaker, just as for an ordinary chat roll.
 const actor=globalThis.canvas?.tokens?.controlled?.map(t=>t.actor).find(a=>a&&(a.isOwner||game.user.isGM))??game.user.character??null;
 const speaker=foundry.documents.ChatMessage.getSpeaker({actor,token:actor?.isToken?actor.token:undefined});
 // Supplying our own message body hid the result. Let Foundry render the
 // evaluated dice, total and breakdown, and honor the user's chat mode.
 const options=visibility==="default"?{}:{messageMode:visibility};
 await roll.toMessage({speaker,flavor:"Free roll"},options);
 return roll;
}
// Keep the natural faces intact. Deedforged checks each retained die, then
// adds match bonuses. Adding the modifier to a pooled total would change both.
export function scoreTray(roll,cr,modifier=0,d4="trained"){
 const pool=[];
 for(const term of roll.dice){
  const sides=term.faces;
  if(!FACES.includes(sides))throw Error("Unexpected die size.");
  // Dice larger than d10 have no training rank. They can meet CR but
  // cannot supply a trained match. Rank zero is reserved for RP.
  const rp=sides===4 && d4==="rp",gear=sides===4 && d4==="gear";
  const rank=rp?0:DICE.indexOf("d"+sides);
  const label=gear?"Equipment d4":rp?"RP":"d"+sides;
  for(const result of term.results){
   if(result.active===false || result.discarded)continue;
   const value=result.result;
   if(!Number.isInteger(value)||value<1||value>sides)throw Error("Invalid die result.");
   pool.push({sides,value,rank,label});
  }
 }
 if(!pool.length)throw Error("No retained dice to compare.");
 return evaluate(pool,cr,modifier);
}

function checkCard(result){
 const dice=result.faces.map(d=>{
  const change=d.adjusted===d.value?d.value:d.value+" → "+d.adjusted;
  const mark=d.success?"✓":d.near?"≈":"×";
  return `<span class="df-die ${d.success?"yes":d.near?"near":""}">${d.label} ${mark}<b>${change}</b></span>`;
 }).join("");
 // The engine already applied matching faces and counted Critical Boosts.
 // Show its breakdown even if a match fell short of the target.
 const explanation=E.criticalMessage(result);
 const count=result.normalSuccesses===1?"1 full success":result.normalSuccesses+" full successes";
 return `<div class="df-dice">${dice}</div><p><b>${result.outcome}</b></p><small>${count} from dice</small>${explanation?"<p>"+E.esc(explanation)+"</p>":""}`;
}

export async function rollCheck(formula,mode,{cr,modifier,d4}){
 if(!Number.isInteger(cr)||cr<1||cr>99)throw Error("Enter a CR from 1 to 99.");
 const visibility=normalizeMode(mode);
 const actor=globalThis.canvas?.tokens?.controlled?.map(t=>t.actor).find(a=>a&&(a.isOwner||game.user.isGM))??game.user.character??null;
 const RollClass=foundry.dice?.Roll??globalThis.Roll;
 const roll=await new RollClass(validateFormula(formula)).evaluate();
 const result=scoreTray(roll,cr,modifier,d4);
 // The shared chat helper preserves whispers, blind rolls and the speaker.
 // This is a free check. It never spends an action or grants advancement.
 const posted=await E.chat(actor,"Free check · CR "+cr,checkCard(result),{},[roll],visibility);
 if(!posted)throw Error("Check was not posted.");
 return result;
}

const modeOptions=mode=>Object.entries(MODES).map(([k,v])=>'<option value="'+k+'"'+(k===mode?" selected":"")+'>'+v+'</option>').join("");
const clientState={counts:{},modifier:0,mode:"default",keep:"all"};
// A fresh roll starts empty. Keep visibility so a private roll stays private.
function clearPool(state){
 state.counts={};
 state.modifier=0;
 state.keep="all";
}

async function submitPool(state,submit,formula,mode){
 // Don't erase a new selection made while Foundry was posting the result.
 const {counts,modifier,keep}=state;
 await submit(formula,mode);
 if(state.counts===counts && state.modifier===modifier && state.keep===keep)clearPool(state);
}

let calculatorBusy=false;
export async function openCalculator(state=clientState,{openDialog=validatedDialog,submit=rollGeneric}={}){
 if(calculatorBusy)return;calculatorBusy=true;
 try{
  const initial={formula:countDice(state.counts)?diceFormula(state.counts,state.modifier,state.keep):"",mode:state.mode};
  const result=await openDialog({
   title:"Free dice calculator",label:"Roll to chat",width:365,initial,
   content:raw=>'<div class="df-dice-calc"><label>Formula<input name="formula" maxlength="160" autocomplete="off" spellcheck="false" placeholder="2d6 + 1" value="'+E.esc(raw.formula??"")+'"></label><div class="df-calc-dice">'+FACES.map(f=>'<button type="button" data-key="d'+f+'">d'+f+'</button>').join("")+'</div><div class="df-calc-keys">'+["7","8","9","/","4","5","6","*","1","2","3","-","0","(",")","+"].map(k=>'<button type="button" data-key="'+E.esc(k)+'">'+({"*":"×","/":"÷","-":"−"}[k]??k)+'</button>').join("")+'<button type="button" data-key="back" title="Delete previous character">⌫</button><button type="button" data-key="clear">Clear</button></div><label>Visibility<select name="mode">'+modeOptions(raw.mode??"default")+'</select></label><small>Calculator rolls show totals. Use the tray for CR checks. Example: 2d20kh1 keeps the highest. Use a character sheet for Deedforged checks.</small></div>',
   validate:raw=>{try{return validation([], {formula:validateFormula(raw.formula),mode:normalizeMode(raw.mode)});}catch(e){return validation([issue("formula",e.message)]);}},
   wire:(root,form)=>{const field=form.elements.namedItem("formula");for(const b of root.querySelectorAll(".df-dice-calc [data-key]"))b.addEventListener("click",()=>{
    const r=keypadEdit(field.value,field.selectionStart,field.selectionEnd,b.dataset.key);field.value=r.value;field.focus();field.setSelectionRange(r.cursor,r.cursor);field.dispatchEvent(new Event("input",{bubbles:true}));
   });}
  });
  if(result){await submitPool(state,submit,result.formula,result.mode);state.mode=result.mode;}
 }finally{calculatorBusy=false;}
}
// Wire only the tray's own rendered template. This function accepts a panel,
 // not a chat root or composer. Nothing is inserted into Foundry's sidebar.
const wiredPanels=new WeakSet();
export function wireDicePanel(panel,{state=clientState,submit=rollCheck,calculator=openCalculator}={}){
 if(!panel?.matches?.(".df-detached-dice-panel")||wiredPanels.has(panel))return;
 wiredPanels.add(panel);
 let busy=false;
 const error=panel.querySelector(".df-chat-dice-error"),rollButton=panel.querySelector("[data-roll]"),mod=panel.querySelector("[data-mod]"),mode=panel.querySelector("[data-mode]"),keep=panel.querySelector("[data-keep]");
 const cr=panel.querySelector("[data-cr]");
 cr.value=state.cr??3;
 cr.addEventListener("change",()=>{state.cr=Number(cr.value);clearError();});
 const showError=e=>{error.textContent=e?.message??String(e);error.hidden=false;};
 const clearError=()=>{error.textContent="";error.hidden=true;};
 function refresh({keepMod=false}={}){
  for(const b of panel.querySelectorAll("[data-face]")){
   const f=Number(b.dataset.face),qty=clampInt(state.counts[f],0,30);b.dataset.selected=qty>0?"true":"false";b.querySelector("output").textContent=qty;
   b.setAttribute("aria-label","Add d"+f+" ("+qty+" selected)");
  }
  const perDie=state.modifier?(state.modifier>0?" +":" ")+state.modifier+" each":"";
  panel.querySelector("[data-formula]").textContent=countDice(state.counts)?diceFormula(state.counts,0,state.keep)+perDie:"Choose dice";
  if(!keepMod)mod.value=state.modifier;mode.value=state.mode;if(keep)keep.value=state.keep??"all";rollButton.disabled=busy||!countDice(state.counts);
 }
 const alter=(face,delta)=>{state.counts=changeCount(state.counts,face,delta);clearError();refresh();};
 mod.addEventListener("input",()=>{state.modifier=clampInt(mod.value,-100,100);clearError();refresh({keepMod:true});});
 mod.addEventListener("change",()=>{state.modifier=clampInt(mod.value,-100,100);refresh();});
 mode.addEventListener("change",()=>{state.mode=normalizeMode(mode.value);clearError();refresh();});
 keep?.addEventListener("change",()=>{state.keep=["high","low"].includes(keep.value)?keep.value:"all";clearError();refresh();});
 // Enter in this window only commits the modifier.
 // All buttons explicitly have type="button".
 for(const field of [mod,cr])field.addEventListener("keydown",e=>{
  if(e.key==="Enter"){e.preventDefault();e.stopPropagation();field.blur();}
 });
 panel.addEventListener("contextmenu",e=>{const b=e.target.closest("[data-face]");if(b&&panel.contains(b)){e.preventDefault();alter(Number(b.dataset.face),-1);}});
 panel.addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b||!panel.contains(b))return;
  if(b.hasAttribute("data-face"))return alter(Number(b.dataset.face),e.shiftKey?-1:1);
  if(b.hasAttribute("data-mod-step")){state.modifier=clampInt(state.modifier+Number(b.dataset.modStep),-100,100);clearError();return refresh();}
  if(b.hasAttribute("data-clear")){clearPool(state);clearError();return refresh();}
  if(b.hasAttribute("data-calculator")){try{clearError();await calculator(state);refresh();}catch(err){showError(err);}return;}
  if(!b.hasAttribute("data-roll")||busy)return;
  busy=true;clearError();refresh();
  try{
   const check={cr:Number(cr.value),modifier:state.modifier,d4:"trained"};
   await submitPool(state,(formula,mode)=>submit(formula,mode,check),diceFormula(state.counts,0,state.keep),state.mode);
  }
  catch(err){showError(err);}
  finally{busy=false;refresh();}
 });
 refresh();
 return panel;
}

// The instance uses Foundry's normal ApplicationV2 window lifecycle. It is
// created only when requested, is draggable by its native header, and can
// stay open across sidebar changes. It does not activate or render chat.
let windowInstance;
export function createDiceTrayClass(api=foundry.applications.api){
 const {ApplicationV2,HandlebarsApplicationMixin}=api;
 return class DeedforgedDiceTray extends HandlebarsApplicationMixin(ApplicationV2){
  static DEFAULT_OPTIONS={id:"deedforged-free-dice",classes:["deedforged","df-free-dice-window"],window:{title:"Deedforged • Dice tray",icon:"fa-solid fa-dice",resizable:true},position:{width:330,height:"auto"}};
  static PARTS={tray:{template:"systems/deedforged/templates/free-dice.hbs"}};
  async _prepareContext(options){
   return {...(await super._prepareContext?.(options)??{}),faces:FACES,modes:Object.entries(MODES).map(([id,label])=>({id,label}))};
  }
  async _onRender(context,options){
   await super._onRender?.(context,options);
   const root=this.element;
   const panel=root?.querySelector?.(".df-detached-dice-panel");
   if(panel)wireDicePanel(panel);
  }
 };
}
export async function openDiceTray(){
 if(!windowInstance){const Tray=createDiceTrayClass();windowInstance=new Tray();}
 await windowInstance.render({force:true});
 windowInstance.bringToFront?.();
 return windowInstance;
}
export function registerChatDice(){
 // The only automatic registration is a button in the existing left token
 // controls. No render/activate/deactivate hooks on any native application.
 Hooks.on("getSceneControlButtons",controls=>{
  const t=controls.tokens?.tools;if(!t)return;
  t.deedFreeDice={name:"deedFreeDice",title:"Free dice tray",icon:"fa-solid fa-dice",order:Object.keys(t).length,visible:true,button:true,onChange:()=>openDiceTray().catch(E.warn)};
 });
}
