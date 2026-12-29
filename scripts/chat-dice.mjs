// Original compact chat-composer dice controls. No dependency on a module,
// sidebar override, global click handler, character check or advancement.
import * as E from "./engine.mjs";
import {validatedDialog,issue,validation} from "./validated-dialog.mjs";

export const FACES=Object.freeze([4,6,8,10,12,20,100]);
export const MODES=Object.freeze({default:"Chat mode",public:"Public",gm:"GM roll",blind:"Blind GM",self:"Self"});
const clampInt=(v,min,max)=>Math.max(min,Math.min(max,Number.isFinite(Number(v))?Math.trunc(Number(v)):0));
export const countDice=counts=>FACES.reduce((n,f)=>n+clampInt(counts?.[f],0,30),0);
export function diceFormula(counts,modifier=0){
 const terms=FACES.filter(n=>clampInt(counts?.[n],0,30)>0).map(n=>clampInt(counts[n],0,30)+"d"+n);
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
 const pattern=/\s*((?:\d+)?d(?:100|20|12|10|8|6|4)|\d+|[+\-*/()])/gy,tokens=[];
 let offset=0;
 while(offset<s.length){
  pattern.lastIndex=offset;const m=pattern.exec(s);
  if(!m)throw Error("Use ordinary dice, whole numbers, +, −, ×, ÷ and parentheses.");
  tokens.push(m[1]);offset=pattern.lastIndex;
 }
 if(tokens.length>100)throw Error("Use a shorter formula.");
 let i=0,total=0;
 const term=depth=>{
  if(depth>8)throw Error("Too many nested parentheses or signs.");
  const t=tokens[i++];
  if(t==="+"||t==="-"){term(depth+1);return;}
  if(t==="("){expression(depth+1);if(tokens[i++]!==")")throw Error("Close each parenthesis.");return;}
  const d=/^(\d*)d(100|20|12|10|8|6|4)$/.exec(t??"");
  if(d){
   const n=d[1]?Number(d[1]):1;
   if(!Number.isSafeInteger(n)||n<1||n>30||(total+=n)>100)throw Error("Limit each die term to 1–30 dice and each roll to 100 dice total.");
   return;
  }
  if(!/^\d+$/.test(t??"")||Number(t)>10000)throw Error("Enter a die or a whole number from 0 to 10,000.");
 };
 const product=depth=>{term(depth);while(["*","/"].includes(tokens[i])){i++;term(depth);}};
 const expression=depth=>{product(depth);while(["+","-"].includes(tokens[i])){i++;product(depth);}};
 expression(0);
 if(i!==tokens.length)throw Error("Put an operator between terms and check parentheses.");
 return tokens.map(t=>/^d\d+$/.test(t)?"1"+t:t).join(" ");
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
  else if(/(?:d\d+|\))$/.test(last))insert=" + 1"+insert;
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
 // No user-supplied markup, no action/Mark/critical/healing hooks. Visibility
 // is applied by ChatMessage.applyMode through the existing engine helper.
 const actor=globalThis.canvas?.tokens?.controlled?.map(t=>t.actor).find(a=>a&&(a.isOwner||game.user.isGM))??game.user.character??null;
 await E.chat(actor,"Free roll","<p>"+E.esc(safe)+"</p>",{},[roll],visibility);
 return roll;
}
const modeOptions=mode=>Object.entries(MODES).map(([k,v])=>'<option value="'+k+'"'+(k===mode?" selected":"")+'>'+v+'</option>').join("");
const clientState={counts:{},modifier:0,mode:"default",remove:false};
let calculatorBusy=false;
export async function openCalculator(state=clientState,{openDialog=validatedDialog,submit=rollGeneric}={}){
 if(calculatorBusy)return;calculatorBusy=true;
 try{
  const initial={formula:countDice(state.counts)?diceFormula(state.counts,state.modifier):"",mode:state.mode};
  const result=await openDialog({
   title:"Free dice calculator",label:"Roll to chat",width:365,initial,
   content:raw=>'<div class="df-dice-calc"><label>Formula<input name="formula" maxlength="160" autocomplete="off" spellcheck="false" placeholder="2d6 + 1" value="'+E.esc(raw.formula??"")+'"></label><div class="df-calc-dice">'+FACES.map(f=>'<button type="button" data-key="d'+f+'">d'+f+'</button>').join("")+'</div><div class="df-calc-keys">'+["7","8","9","/","4","5","6","*","1","2","3","-","0","(",")","+"].map(k=>'<button type="button" data-key="'+E.esc(k)+'">'+({"*":"×","/":"÷","-":"−"}[k]??k)+'</button>').join("")+'<button type="button" data-key="back" title="Delete previous character">⌫</button><button type="button" data-key="clear">Clear</button></div><label>Visibility<select name="mode">'+modeOptions(raw.mode??"default")+'</select></label><small>Free dice and arithmetic only. Use a character sheet for Deedforged checks.</small></div>',
   validate:raw=>{try{return validation([], {formula:validateFormula(raw.formula),mode:normalizeMode(raw.mode)});}catch(e){return validation([issue("formula",e.message)]);}},
   wire:(root,form)=>{const field=form.elements.namedItem("formula");for(const b of root.querySelectorAll(".df-dice-calc [data-key]"))b.addEventListener("click",()=>{
    const r=keypadEdit(field.value,field.selectionStart,field.selectionEnd,b.dataset.key);field.value=r.value;field.focus();field.setSelectionRange(r.cursor,r.cursor);field.dispatchEvent(new Event("input",{bubbles:true}));
   });}
  });
  if(result){await submit(result.formula,result.mode);state.mode=result.mode;}
 }finally{calculatorBusy=false;}
}
export function externalTrayActive(modules=globalThis.game?.modules){return modules?.get?.("dice-calculator")?.active===true;}
export function chatDiceEnabled(){
 try{return game.settings.get(E.ID,"chatDiceEnabled")!==false;}catch{return true;}
}
export function isChatApplication(app){
 const name=app?.constructor?.name??"",id=String(app?.id??"");
 return app?.constructor?.tabName==="chat"||app?.tabName==="chat"||app?.options?.tabName==="chat"||name==="ChatLog"||/^(?:chat|chat-log)(?:-popout)?$/.test(id);
}
function unwrap(html){return html?.querySelector?html:html?.[0]?.querySelector?html[0]:null;}
// Only a confirmed chat composer, never a generic form or entire sidebar.
// No native nav buttons, core tab state, popout state or permissions changed.
export function chatComposer(root){
 if(!root?.querySelector)return null;
 const editor=root.querySelector("textarea#chat-message, #chat-form textarea, textarea[name='message'], textarea[name='chatMessage'], [data-application-part='input'] textarea, #chat-message[contenteditable='true'], #chat-form [contenteditable='true']");
 if(!editor)return null;
 const form=editor.closest("form");
 const host=form&&root.contains(form)?form:editor;
 return {editor,host,parent:host===root?root:host.parentElement};
}
export function mountChatDice(root,{state=clientState,submit=rollGeneric,calculator=openCalculator,enabled=chatDiceEnabled(),external=externalTrayActive()}={}){
 if(!root?.querySelector)return null;
 // Clean up the old system panel (including during partial renders).
 for(const old of root.querySelectorAll(".df-native-tray"))old.remove();
 const existing=root.querySelector(".df-chat-dice");
 if(!enabled||external){existing?.remove();return null;}
 const composer=chatComposer(root);if(!composer){existing?.remove();return null;}
 if(existing)return existing;
 const {host,parent}=composer;if(!parent)return null;
 const panel=root.ownerDocument.createElement("section");panel.className="df-chat-dice";
 panel.setAttribute("aria-label","Free dice controls");
 panel.innerHTML='<div class="df-chat-dice-top"><span>Free dice</span><div><button type="button" data-remove aria-pressed="false" title="Toggle subtract dice; also right-click or Shift-click a die" aria-label="Remove dice mode">− die</button><button type="button" data-calculator title="Dice calculator" aria-label="Dice calculator"><i class="fa-solid fa-calculator" aria-hidden="true"></i><span>Calc</span></button></div></div><div class="df-chat-dice-faces">'+FACES.map(f=>'<button type="button" data-face="'+f+'" aria-label="Add d'+f+'" title="Add d'+f+'; right-click or Shift-click to remove"><span>d'+f+'</span><output data-count="'+f+'">0</output></button>').join("")+'</div><div class="df-chat-dice-formula"><output data-formula aria-live="polite">Choose dice</output><div class="df-chat-dice-mod"><button type="button" data-mod-step="-1" title="Subtract 1 from modifier" aria-label="Subtract 1 from modifier">−</button><input type="number" inputmode="numeric" min="-100" max="100" step="1" data-mod aria-label="Roll modifier"><button type="button" data-mod-step="1" title="Add 1 to modifier" aria-label="Add 1 to modifier">+</button></div></div><div class="df-chat-dice-bottom"><select data-mode aria-label="Free dice visibility" title="Default follows Foundry chat mode">'+modeOptions(state.mode)+'</select><button type="button" data-clear title="Clear selected dice and modifier">Clear</button><button type="button" data-roll title="Roll selected dice to chat">Roll</button></div><div class="df-chat-dice-error" role="status" aria-live="polite" hidden></div>';
 let busy=false;
 const error=panel.querySelector(".df-chat-dice-error"),rollButton=panel.querySelector("[data-roll]"),mod=panel.querySelector("[data-mod]"),mode=panel.querySelector("[data-mode]");
 const showError=e=>{error.textContent=e?.message??String(e);error.hidden=false;};
 const clearError=()=>{error.textContent="";error.hidden=true;};
 function refresh({keepMod=false}={}){
  for(const b of panel.querySelectorAll("[data-face]")){
   const f=Number(b.dataset.face),qty=clampInt(state.counts[f],0,30);b.dataset.selected=qty>0?"true":"false";b.querySelector("output").textContent=qty;
   b.setAttribute("aria-label",(state.remove?"Remove":"Add")+" d"+f+" ("+qty+" selected)");
  }
  panel.querySelector("[data-remove]").setAttribute("aria-pressed",String(state.remove));
  panel.querySelector("[data-formula]").textContent=countDice(state.counts)?diceFormula(state.counts,state.modifier):"Choose dice";
  if(!keepMod)mod.value=state.modifier;mode.value=state.mode;rollButton.disabled=busy||!countDice(state.counts);
 }
 const alter=(face,delta)=>{state.counts=changeCount(state.counts,face,delta);clearError();refresh();};
 mod.addEventListener("input",()=>{state.modifier=clampInt(mod.value,-100,100);clearError();refresh({keepMod:true});});
 mod.addEventListener("change",()=>{state.modifier=clampInt(mod.value,-100,100);refresh();});
 mode.addEventListener("change",()=>{state.mode=normalizeMode(mode.value);clearError();refresh();});
 // Stop Enter only inside this panel's modifier input; never consume chat or
 // sidebar key events. All buttons explicitly have type="button".
 mod.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();e.stopPropagation();mod.blur();}});
 panel.addEventListener("contextmenu",e=>{const b=e.target.closest("[data-face]");if(b&&panel.contains(b)){e.preventDefault();alter(Number(b.dataset.face),-1);}});
 panel.addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b||!panel.contains(b))return;
  if(b.hasAttribute("data-face"))return alter(Number(b.dataset.face),state.remove||e.shiftKey?-1:1);
  if(b.hasAttribute("data-remove")){state.remove=!state.remove;return refresh();}
  if(b.hasAttribute("data-mod-step")){state.modifier=clampInt(state.modifier+Number(b.dataset.modStep),-100,100);clearError();return refresh();}
  if(b.hasAttribute("data-clear")){state.counts={};state.modifier=0;state.remove=false;clearError();return refresh();}
  if(b.hasAttribute("data-calculator")){try{clearError();await calculator(state);refresh();}catch(err){showError(err);}return;}
  if(!b.hasAttribute("data-roll")||busy)return;
  busy=true;clearError();refresh();
  try{await submit(diceFormula(state.counts,state.modifier),state.mode);}
  catch(err){showError(err);}
  finally{busy=false;refresh();}
 });
 refresh();
 if(host===root)root.append(panel);else host.insertAdjacentElement("afterend",panel);
 // In the rare case a renderer replaces the composer, a later hook mounts
 // the panel once in the newly rendered subtree.
 return panel;
}
export function registerChatDiceSettings(){
 game.settings.register(E.ID,"chatDiceEnabled",{name:"Chat dice controls",hint:"Show Deedforged's compact free-dice panel below chat. Turn off to use a different dice module or troubleshoot sidebar navigation.",scope:"client",config:true,type:Boolean,default:true,onChange:()=>refreshChatDice()});
}
function refreshChatDice(){const chat=globalThis.ui?.chat;const root=unwrap(chat?.element);if(root&&isChatApplication(chat))mountChatDice(root);}
export function registerChatDice(){
 Hooks.on("renderChatLog",(app,html)=>{if(!isChatApplication(app))return;const root=unwrap(app?.element)??unwrap(html);if(root)mountChatDice(root);});
 Hooks.on("renderApplicationV2",(app,html)=>{if(!isChatApplication(app))return;const root=unwrap(app?.element)??unwrap(html);if(root)mountChatDice(root);});
 Hooks.once("ready",refreshChatDice);
}
