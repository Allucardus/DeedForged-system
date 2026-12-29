// Original compact chat-composer dice controls. No dependency on a module,
// sidebar override, global click handler, character check or advancement.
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
 // No user-supplied markup, no action/Mark/critical/healing hooks. Visibility
 // is applied by ChatMessage.applyMode through the existing engine helper.
 const actor=globalThis.canvas?.tokens?.controlled?.map(t=>t.actor).find(a=>a&&(a.isOwner||game.user.isGM))??game.user.character??null;
 await E.chat(actor,"Free roll","<p>"+E.esc(safe)+"</p>",{},[roll],visibility);
 return roll;
}
const modeOptions=mode=>Object.entries(MODES).map(([k,v])=>'<option value="'+k+'"'+(k===mode?" selected":"")+'>'+v+'</option>').join("");
const clientState={counts:{},modifier:0,mode:"default",remove:false,keep:"all"};
let calculatorBusy=false;
export async function openCalculator(state=clientState,{openDialog=validatedDialog,submit=rollGeneric}={}){
 if(calculatorBusy)return;calculatorBusy=true;
 try{
  const initial={formula:countDice(state.counts)?diceFormula(state.counts,state.modifier,state.keep):"",mode:state.mode};
  const result=await openDialog({
   title:"Free dice calculator",label:"Roll to chat",width:365,initial,
   content:raw=>'<div class="df-dice-calc"><label>Formula<input name="formula" maxlength="160" autocomplete="off" spellcheck="false" placeholder="2d6 + 1" value="'+E.esc(raw.formula??"")+'"></label><div class="df-calc-dice">'+FACES.map(f=>'<button type="button" data-key="d'+f+'">d'+f+'</button>').join("")+'</div><div class="df-calc-keys">'+["7","8","9","/","4","5","6","*","1","2","3","-","0","(",")","+"].map(k=>'<button type="button" data-key="'+E.esc(k)+'">'+({"*":"×","/":"÷","-":"−"}[k]??k)+'</button>').join("")+'<button type="button" data-key="back" title="Delete previous character">⌫</button><button type="button" data-key="clear">Clear</button></div><label>Visibility<select name="mode">'+modeOptions(raw.mode??"default")+'</select></label><small>Free dice and arithmetic only. Example: 2d20kh1 keeps the highest. Use a character sheet for Deedforged checks.</small></div>',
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
 // Foundry v14 mounts ProseMirror inside #chat-message. The outer wrapper
 // is NOT itself contenteditable. Attach outside it, not inside its editor.
 const editor=root.querySelector("#chat-message")??root.querySelector("#chat-form textarea, textarea[name='message'], textarea[name='chatMessage'], [data-application-part='input'] textarea, #chat-form [contenteditable='true']");
 if(!editor||!editor.parentElement)return null;
 return {editor,host:editor,parent:editor.parentElement};
}
const mountedAt=new WeakMap();
export function mountChatDice(root,{state=clientState,submit=rollGeneric,calculator=openCalculator,enabled=chatDiceEnabled(),external=externalTrayActive()}={}){
 if(!root?.querySelector)return null;
 // Clean up the old system panel (including during partial renders).
 for(const old of root.querySelectorAll(".df-native-tray"))old.remove();
 let existing=root.querySelector(".df-chat-dice");
 if(!enabled||external){existing?.remove();return null;}
 const composer=chatComposer(root);if(!composer){existing?.remove();return null;}
 if(existing&&mountedAt.get(existing)===composer.host&&existing.parentElement===composer.parent)return existing;
 if(existing)existing.remove();
 const {host,parent}=composer;if(!parent)return null;
 const panel=root.ownerDocument.createElement("section");panel.className="df-chat-dice";
 panel.setAttribute("aria-label","Free dice controls");
 panel.innerHTML='<div class="df-chat-dice-faces">'+FACES.map(f=>'<button type="button" data-face="'+f+'" aria-label="Add d'+f+'" title="Add d'+f+'; right-click or Shift-click to remove"><span class="df-die-shape df-shape-'+f+'">d'+f+'</span><output data-count="'+f+'">0</output></button>').join("")+'</div><div class="df-chat-dice-formula"><output data-formula aria-live="polite">Choose dice</output><div class="df-chat-dice-mod"><button type="button" data-mod-step="-1" title="Subtract 1 from modifier" aria-label="Subtract 1 from modifier">−</button><input type="number" inputmode="numeric" min="-100" max="100" step="1" data-mod aria-label="Roll modifier"><button type="button" data-mod-step="1" title="Add 1 to modifier" aria-label="Add 1 to modifier">+</button></div></div><div class="df-chat-dice-options"><button type="button" data-remove aria-pressed="false" title="Toggle subtract dice">− die</button><select data-keep aria-label="Keep dice" title="Keep highest or lowest die of each size"><option value="all">Keep all</option><option value="high">Keep high</option><option value="low">Keep low</option></select><button type="button" data-calculator title="Open dice calculator"><i class="fa-solid fa-calculator" aria-hidden="true"></i> Calc</button></div><div class="df-chat-dice-bottom"><select data-mode aria-label="Free dice visibility" title="Default follows Foundry chat mode">'+modeOptions(state.mode)+'</select><button type="button" data-clear>Clear</button><button type="button" data-roll>Roll</button></div><div class="df-chat-dice-error" role="status" aria-live="polite" hidden></div>';

 let busy=false;
 const error=panel.querySelector(".df-chat-dice-error"),rollButton=panel.querySelector("[data-roll]"),mod=panel.querySelector("[data-mod]"),mode=panel.querySelector("[data-mode]"),keep=panel.querySelector("[data-keep]");
 const showError=e=>{error.textContent=e?.message??String(e);error.hidden=false;};
 const clearError=()=>{error.textContent="";error.hidden=true;};
 function refresh({keepMod=false}={}){
  for(const b of panel.querySelectorAll("[data-face]")){
   const f=Number(b.dataset.face),qty=clampInt(state.counts[f],0,30);b.dataset.selected=qty>0?"true":"false";b.querySelector("output").textContent=qty;
   b.setAttribute("aria-label",(state.remove?"Remove":"Add")+" d"+f+" ("+qty+" selected)");
  }
  panel.querySelector("[data-remove]").setAttribute("aria-pressed",String(state.remove));
  panel.querySelector("[data-formula]").textContent=countDice(state.counts)?diceFormula(state.counts,state.modifier,state.keep):"Choose dice";
  if(!keepMod)mod.value=state.modifier;mode.value=state.mode;if(keep)keep.value=state.keep??"all";rollButton.disabled=busy||!countDice(state.counts);
 }
 const alter=(face,delta)=>{state.counts=changeCount(state.counts,face,delta);clearError();refresh();};
 mod.addEventListener("input",()=>{state.modifier=clampInt(mod.value,-100,100);clearError();refresh({keepMod:true});});
 mod.addEventListener("change",()=>{state.modifier=clampInt(mod.value,-100,100);refresh();});
 mode.addEventListener("change",()=>{state.mode=normalizeMode(mode.value);clearError();refresh();});
 keep?.addEventListener("change",()=>{state.keep=["high","low"].includes(keep.value)?keep.value:"all";clearError();refresh();});
 // Stop Enter only inside this panel's modifier input; never consume chat or
 // sidebar key events. All buttons explicitly have type="button".
 mod.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();e.stopPropagation();mod.blur();}});
 panel.addEventListener("contextmenu",e=>{const b=e.target.closest("[data-face]");if(b&&panel.contains(b)){e.preventDefault();alter(Number(b.dataset.face),-1);}});
 panel.addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b||!panel.contains(b))return;
  e.stopPropagation?.();
  if(b.hasAttribute("data-face"))return alter(Number(b.dataset.face),state.remove||e.shiftKey?-1:1);
  if(b.hasAttribute("data-remove")){state.remove=!state.remove;return refresh();}
  if(b.hasAttribute("data-mod-step")){state.modifier=clampInt(state.modifier+Number(b.dataset.modStep),-100,100);clearError();return refresh();}
  if(b.hasAttribute("data-clear")){state.counts={};state.modifier=0;state.remove=false;state.keep="all";clearError();return refresh();}
  if(b.hasAttribute("data-calculator")){try{clearError();await calculator(state);refresh();}catch(err){showError(err);}return;}
  if(!b.hasAttribute("data-roll")||busy)return;
  busy=true;clearError();refresh();
  try{await submit(diceFormula(state.counts,state.modifier,state.keep),state.mode);}
  catch(err){showError(err);}
  finally{busy=false;refresh();}
 });
 refresh();
 mountedAt.set(panel,host);
 host.insertAdjacentElement("afterend",panel);
 // In the rare case a renderer replaces the composer, a later hook mounts
 // the panel once in the newly rendered subtree.
 return panel;
}
export function registerChatDiceSettings(){
 game.settings.register(E.ID,"chatDiceEnabled",{name:"Chat dice controls",hint:"Show Deedforged's compact free-dice panel below chat. Turn off to use a different dice module or troubleshoot sidebar navigation.",scope:"client",config:true,type:Boolean,default:true,onChange:()=>refreshChatDice()});
}
// Watch only the specific chat application, not the sidebar or entire page.
// Some v14 renders create the input after renderChatLog. A later insertion
// or replacement of the wrapper gets one idempotent mount.
const watched=new Map();
function watchChat(root){
 if(!root?.querySelector)return;
 mountChatDice(root);
 if(watched.has(root)||!globalThis.MutationObserver)return;
 const observer=new MutationObserver(records=>{
  // Ignore mutations within the tray (including formula and quantity updates).
  if(records.every(r=>r.target?.closest?.(".df-chat-dice")))return;
  if(!root.isConnected){observer.disconnect();watched.delete(root);return;}
  mountChatDice(root);
 });
 observer.observe(root,{childList:true,subtree:true});watched.set(root,observer);
}
export function refreshChatDice(app,html){
 for(const [root,observer] of watched)if(root.isConnected===false){observer.disconnect();watched.delete(root);}
 const chat=globalThis.ui?.chat, popout=globalThis.ui?.sidebar?.popouts?.chat??chat?.popout;
 // Prefer connected application elements. Hook fragments may not be attached
 // until after render; still handle them without querying unrelated windows.
 const candidates=[unwrap(app?.element),unwrap(html),unwrap(chat?.element),unwrap(popout?.element)].filter(Boolean);
 const roots=[...new Set(candidates)].filter(r=>!candidates.some(other=>other!==r&&other.contains?.(r)&&chatComposer(other)));
 for(const root of roots)watchChat(root);
}
export function registerChatDice(){
 Hooks.on("renderChatLog",(app,html)=>{if(isChatApplication(app))refreshChatDice(app,html);});
 Hooks.on("activateChatLog",()=>refreshChatDice());
 Hooks.on("deactivateChatLog",()=>refreshChatDice());
 Hooks.on("renderSidebar",()=>refreshChatDice());
 Hooks.on("ready",()=>refreshChatDice());
 Hooks.on("getSceneControlButtons",controls=>{
  const t=controls.tokens?.tools;if(!t)return;
  t.deedFreeDice={name:"deedFreeDice",title:"Free dice calculator",icon:"fa-solid fa-dice",order:Object.keys(t).length,visible:true,button:true,onChange:()=>openCalculator().catch(E.warn)};
 });
}
