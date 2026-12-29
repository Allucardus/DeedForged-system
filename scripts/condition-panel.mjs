import {conditionRows} from "./conditions.mjs";
import {defeatState} from "./defeat-rules.mjs";
import {safeEffectAsset} from "./optional-effects.mjs";
const ID="deedforged";
const animationPatterns={
 burning:[/fire.*impact/i,/fire_burst/i],disarmed:[/spark/i,/impact/i],distracted:[/daze/i,/mind_sliver/i],frightened:[/fear/i,/mind_sliver/i],impaired:[/impact/i],obscured:[/smoke/i],poisoned:[/poison.*impact/i,/acid.*impact/i],prone:[/ground.*impact/i,/impact/i],restrained:[/web/i,/entangle/i],staggered:[/daze/i,/impact/i]
};
export function conditionAnimation(k,db=globalThis.Sequencer?.Database){
 if(!db?.getPathsUnder||!db?.entryExists)return "";
 try{const paths=db.getPathsUnder("jb2a");if(!Array.isArray(paths))return "";
 const safe=paths.filter(p=>typeof p==="string"&&p.startsWith("jb2a.")&&safeEffectAsset(p)&&!/(loop|persistent|template|marker|token|tile)/i.test(p)&&db.entryExists(p)).sort();
 for(const regex of animationPatterns[k]??[]){const found=safe.find(p=>regex.test(p));if(found)return found;} }catch{}return "";
}
export function panelRows(a){const rows=conditionRows(a),state=defeatState(a.system);
 if(state.ph)rows.push({key:"downed",name:"Downed",text:"0 PH: no normal actions, reactions or active defense. Allies can rescue or heal you. Not automatic death.",duration:"Until PH is above 0",img:"icons/svg/falling.svg"});
 if(state.mh)rows.push({key:"overwhelmed",name:"Overwhelmed",text:"0 MH: no normal actions, reactions or active defense. Allies can protect or heal you. Not automatic death.",duration:"Until MH is above 0",img:"icons/svg/daze.svg"});
 return rows.sort((a,b)=>a.name.localeCompare(b.name));
}
let panel,queued=false;
const existing=new Map(),recent=new Map();
let expiryTimer;
function trusted(t){return t?.actor&&t.isVisible!==false&&(game.user.isGM||(!t.document?.hidden&&t.actor.isOwner));}
function asEl(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
function play(k,t){
 try{if(!game.settings.get(ID,"animations")||game.settings.get(ID,"reduceEffects")||!game.modules.get("sequencer")?.active||!globalThis.Sequence||t.document?.hidden||!t.actor)return;
 // Single broadcast only from the active primary GM, never from every client.
 const primary=game.users.activeGM??Array.from(game.users??[]).filter(u=>u.active&&u.isGM).sort((a,b)=>a.id.localeCompare(b.id))[0];
 if(!game.user.isGM||primary?.id!==game.user.id)return;
 const path=conditionAnimation(k);if(path)void new globalThis.Sequence().effect().file(path).atLocation(t).play().catch(console.warn);
 }catch(e){console.warn("Deedforged condition visual",e);}
}
export function renderConditionPanel(){
 if(typeof document==="undefined"||!globalThis.canvas?.ready){panel?.remove();panel=null;existing.clear();recent.clear();clearTimeout(expiryTimer);return;}
 // Track visible token changes for optional animations, not initial scene data.
 const tokens=Array.from(canvas.tokens?.placeables??[]).filter(t=>t.actor&&t.isVisible!==false&&!t.document?.hidden);
 for(const t of tokens){const key=t.document.uuid??t.id,now=new Set(conditionRows(t.actor).map(x=>x.key)),prior=existing.get(key);if(prior)for(const k of now)if(!prior.has(k)){play(k,t);if(trusted(t)){recent.set(key,{until:Date.now()+12000,t});}}
 existing.set(key,now);}
 const live=new Set(tokens.map(t=>t.document.uuid??t.id));for(const k of existing.keys())if(!live.has(k))existing.delete(k);
 for(const [k,v] of recent)if(v.until<=Date.now()||!live.has(k)||!trusted(v.t))recent.delete(k);
 clearTimeout(expiryTimer);if(recent.size)expiryTimer=setTimeout(queue,Math.max(20,Math.min(...Array.from(recent.values(),v=>v.until))-Date.now()+20));
 if(game.settings.get(ID,"conditionPanel")===false){panel?.remove();panel=null;return;}
 const selected=Array.from(canvas.tokens?.controlled??[]).filter(trusted);
 const fallback=game.user.isGM?[]:tokens.filter(t=>t.actor.uuid===game.user.character?.uuid&&trusted(t)).slice(0,1);
 const viewing=selected.length?selected:fallback;
 const shown=new Map(viewing.map(t=>[t.document.uuid??t.id,t]));for(const [k,v] of recent)if(!shown.has(k))shown.set(k,v.t);
 const display=Array.from(shown.values(),t=>({t,rows:panelRows(t.actor)})).filter(x=>x.rows.length);
 if(!display.length){panel?.remove();panel=null;return;}
 if(!panel){panel=asEl("aside","df-condition-panel");panel.setAttribute("aria-label","Active Deedforged conditions");document.body.append(panel);}
 panel.replaceChildren(asEl("h3","", "Active conditions"));
 for(const {t,rows} of display){const section=asEl("section","df-condition-group");section.append(asEl("h4","",t.name??t.actor.name));for(const r of rows){const card=asEl("article","df-condition-row"),icon=asEl("img","");icon.src=foundry.utils.getRoute(r.img);icon.alt="";const content=asEl("div","");content.append(asEl("strong","",r.name),asEl("span","df-condition-duration",r.duration),asEl("p","",r.text));card.append(icon,content);section.append(card);}panel.append(section);}
}
function queue(){if(queued)return;queued=true;queueMicrotask(()=>{queued=false;renderConditionPanel()});}
export function wireConditionPanel(Hooks){
 for(const hook of ["canvasReady","controlToken","updateActor","updateActorDelta","updateToken","createToken","deleteToken","updateCombat","deleteCombat","updateUser","createActiveEffect","updateActiveEffect","deleteActiveEffect"])Hooks.on(hook,queue);
 Hooks.on("canvasTearDown",()=>{panel?.remove();panel=null;existing.clear();recent.clear();clearTimeout(expiryTimer)});
}
