// A compact, context-sensitive spend form; existing GM approval remains authoritative.
import {POINT_EFFECTS} from "./point-rules.mjs";
import {validatedDialog,issue,validation} from "./validated-dialog.mjs";
import {esc} from "./choices.mjs";
export const pointNeedsContext=key=>["secondChance","desperate","unbreakable","surge","defy","recovery"].includes(key);
export const pointNeedsActor=key=>["defy","recovery"].includes(key);
const pointActorVisible=key=>pointNeedsActor(key)||["unbreakable","surge"].includes(key);
const isReroll=key=>["secondChance","desperate"].includes(key);
export function pointChoices(side,balance,exchange=false){
 return Object.entries(POINT_EFFECTS).filter(([key,r])=>r.side===side&&(!exchange||["secondChance","desperate"].includes(key))).map(([key,r])=>({key,...r,available:r.cost<=balance}));
}
const option=(key,label,selected=false)=>'<option value="'+esc(key)+'" '+(selected?"selected":"")+'>'+esc(label)+'</option>';
export function validatePointDraft(raw,{side,choices,actors,exchanges,exchange}){
 const errors=[],r=choices.find(x=>x.key===raw.effect),actor=raw.actor??"",target=raw.pending??"",context=pointNeedsContext(raw.effect)?(exchange?.id??(target==="manual"?String(raw.context??"").trim():exchanges.find(m=>m.id===target)?.id??"")):"";
 if(!r?.available)errors.push(issue("effect","Choose an affordable effect."));
 if((pointNeedsActor(raw.effect)||pointActorVisible(raw.effect)&&actor)&&!actors.some(a=>a.uuid===actor))errors.push(issue("actor","Choose the affected character."));
 if(pointNeedsContext(raw.effect)&&!context)errors.push(issue(target==="manual"?"context":"pending","Choose the pending action or identify the table check."));
 if(isReroll(raw.effect)&&!exchange&&target!=="manual"&&exchanges.find(m=>m.id===target)?.rerollEligible===false)errors.push(issue("pending","Choose an eligible action by your side."));
 if(raw.effect==="recovery"&&!["heal-ph","heal-mh"].includes(raw.track))errors.push(issue("track","Choose Physical or Mental healing."));
 if(!String(raw.reason??"").trim())errors.push(issue("reason","Enter a short reason."));
 if(side==="player"&&!raw.consent)errors.push(issue("consent","Confirm group agreement."));
 return validation(errors,{effect:raw.effect,actor:pointActorVisible(raw.effect)?actor:"",track:raw.effect==="recovery"?raw.track:"",context,reason:String(raw.reason??"").trim(),consent:!!raw.consent});
}
export async function spendPointDialog({side,pool,actors,exchanges,exchange,defaultActor}){
 const choices=pointChoices(side,pool[side],!!exchange),first=choices.find(r=>r.available)?.key??"";
 const params={side,choices,actors,exchanges,exchange};
 const initial={effect:first,actor:defaultActor??(actors.length===1?actors[0].uuid:""),pending:exchanges.filter(m=>m.rerollEligible!==false).length===1?exchanges.find(m=>m.rerollEligible!==false).id:"manual",track:"heal-ph"};
 const content=raw=>'<div class="df-point-picker"><div class="df-point-balance"><strong>'+pool[side]+'</strong> / '+pool.cap+' available</div><div class="df-point-grid">'+choices.map(r=>'<label class="df-point-choice"><input type="radio" name="effect" value="'+r.key+'" '+(raw.effect===r.key?"checked":"")+' '+(r.available?"":"disabled")+'><span><b>'+esc(r.name)+'</b><small>'+r.cost+' point'+(r.cost===1?"":"s")+'</small></span></label>').join("")+'</div><p class="df-point-detail" data-point-detail></p><label data-point-actor>Character <select name="actor">'+option("","Choose character",!raw.actor)+actors.map(a=>option(a.uuid,a.name,a.uuid===raw.actor)).join("")+'</select></label><label data-point-track>Heal <select name="track">'+option("heal-ph","Physical",raw.track==="heal-ph")+option("heal-mh","Mental",raw.track==="heal-mh")+'</select></label>'+(exchange?'<p data-point-fixed>Uses the pending action from chat.</p>':'<label data-point-context>Action <select name="pending">'+exchanges.map(m=>option(m.id,m.name,raw.pending===m.id)).join("")+option("manual","Other / table check",raw.pending==="manual")+'</select></label><label data-point-manual>Table action reference <input name="context" maxlength="120" value="'+esc(raw.context??"")+'" placeholder="e.g. round 2, lockpick check"></label>')+'<label>Reason (public) <input name="reason" maxlength="120" value="'+esc(raw.reason??"")+'" placeholder="What are you trying to achieve?"></label>'+(side==="player"?'<label class="df-point-consent"><input name="consent" type="checkbox" '+(raw.consent?"checked":"")+'> The group agrees to spend shared points</label>':"")+'</div>';
 return validatedDialog({title:side==="gm"?pool.gmName:pool.playerName,width:530,label:side==="gm"?"Spend points":"Request approval",initial,content,validate:raw=>validatePointDraft(raw,params),wire:(root,form)=>{
  const display=()=>{const key=form.querySelector('[name=effect]:checked')?.value,r=choices.find(x=>x.key===key),show=(selector,on)=>{const el=root.querySelector(selector);if(el){el.hidden=!on;for(const input of el.querySelectorAll("input,select"))input.disabled=!on;}};
   root.querySelector("[data-point-detail]").textContent=r?r.text:"No affordable effects.";
   show("[data-point-actor]",pointActorVisible(key));
   show("[data-point-track]",key==="recovery");
   show("[data-point-context]",pointNeedsContext(key));
   const pending=form.querySelector("[name=pending]");if(pending){for(const opt of pending.options){const action=exchanges.find(m=>m.id===opt.value);opt.disabled=!!(isReroll(key)&&action?.rerollEligible===false);opt.hidden=opt.disabled;}if(pending.selectedOptions[0]?.disabled)pending.value="manual";}
   show("[data-point-fixed]",pointNeedsContext(key));
   show("[data-point-manual]",pointNeedsContext(key)&&form.querySelector("[name=pending]")?.value==="manual");
  };form.addEventListener("change",display);display();
 }});
}
