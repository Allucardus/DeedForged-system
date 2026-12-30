import {GOALS,makeGoal,appendMilestone} from "./character-goals.mjs";
import * as E from "./engine.mjs";
import {POINT_EFFECTS,resetPointPools,spendEffect,authorizeExtraHeal} from "./point-rules.mjs";
export const POINT_THEMES={fantasy:["Destiny Points","Doom Points","✦","◆"],horror:["Hope Points","Horror Points","✧","☠"],scifi:["Resolve Points","Entropy Points","⬡","◈"],superhero:["Cosmic Points","Villain Points","✦","ϟ"],western:["Grit Points","Outlaw Points","★","◆"],postapocalyptic:["Survival Points","Ruin Points","◆","☢"],steampunk:["Ingenuity Points","Havoc Points","⚙","◆"],cyberpunk:["Edge Points","Corruption Points","⬡","ϟ"],mixed:["Fortune Points","Threat Points","✦","◆"]};
const label=(v,fallback)=>typeof v==="string"&&v.trim()?v.trim().slice(0,80):fallback;
const bounded=(v,max=99)=>Math.max(0,Math.min(max,Number.isFinite(Number(v))?Math.trunc(Number(v)):0));
const strings=v=>Array.isArray(v)?v.filter(x=>typeof x==="string"):[];
export const partyCount=users=>Math.max(1,Math.min(50,Array.from(users??[]).filter(u=>!u.isGM&&u.role>=1).length));
export function pointPools(raw={},theme="mixed",party=1){
 const [p,g]=POINT_THEMES[theme]??POINT_THEMES.mixed, size=Math.max(1,bounded(raw.size??party,50)),cap=size*2;
 return {initialized:raw.initialized===true,size,cap,playerName:label(raw.playerName,p),gmName:label(raw.gmName,g),player:bounded(raw.player??size,cap),gm:bounded(raw.gm??size,cap),adventure:label(raw.adventure,""),claimed:Array.isArray(raw.claimed)?raw.claimed.filter(v=>typeof v==="string").slice(-1000):[],history:Array.isArray(raw.history)?raw.history.slice(-100):[],epoch:bounded(raw.epoch??0,Number.MAX_SAFE_INTEGER),requests:strings(raw.requests),actionKeys:strings(raw.actionKeys),defied:strings(raw.defied),resets:strings(raw.resets)};
}
export function updatePool(raw,side,delta,reason,key=""){
 if(!["player","gm"].includes(side)||!Number.isInteger(delta)||!delta||!String(reason).trim())throw Error("Choose a pool, nonzero whole points, and a reason.");
 if(key&&raw.claimed.includes(key))throw Error("That reward was already claimed.");
 const next={...raw,claimed:[...raw.claimed],history:[...raw.history]};
 const before=raw[side];next[side]=bounded(before+delta,raw.cap);
 if(delta<0&&before+delta<0)throw Error("Not enough points.");
 if(key)next.claimed.push(key);
 next.history.push({side,amount:next[side]-before,reason:label(reason,"Adjustment"),time:Date.now()});next.history=next.history.slice(-100);
 return next;
}
let eventsPromise;
export function adventureEvents(){return eventsPromise??=fetch(foundry.utils.getRoute("systems/deedforged/data/point-events.json")).then(r=>{if(!r.ok)throw Error("Cannot load point events.");return r.json();}).catch(e=>{eventsPromise=null;throw e;});}
const current=()=>pointPools(game.settings.get(E.ID,"pointPools"),game.settings.get(E.ID,"genre"),partyCount(game.users));
const save=async p=>{E.requireGM();if(!E.isPrimaryGM())throw Error("The active primary GM controls shared pools.");await game.settings.set(E.ID,"pointPools",{...p,initialized:true});renderPointBars();};
let busy=false;
async function lock(fn){if(busy)throw Error("Finish the open point dialog first.");busy=true;try{return await fn()}finally{busy=false}}
export async function editPointPools(){
 E.requireGM();return lock(async()=>{
 const old=current(),catalog=await adventureEvents();
 const f=await E.form("Fortune & GM points • campaign ledger",'<p>Both pools start with one point per player. Maximum: twice the party size. All totals and reasons are public. Carry totals across sessions within the same adventure. Reset at a new adventure or a distinct GM-declared downtime event, not an ordinary rest. Claimed rewards stay claimed during downtime.</p>'+E.field("Operation",E.select("operation",[E.option("adjust","Award / spend points"),E.option("setup","Start new adventure / reset"),E.option("downtime","Begin downtime event / reset"),E.option("names","Save names only")]))+E.field("Adventure",E.select("adventure",[E.option("","Custom / no adventure",!old.adventure),...catalog.map(a=>E.option(a.id,a.title,a.id===old.adventure))]))+E.field("Party size",E.number("size",old.size,1,50))+E.field("Player pool name",'<input name="playerName" maxlength="80" value="'+E.esc(old.playerName)+'">')+E.field("GM pool name",'<input name="gmName" maxlength="80" value="'+E.esc(old.gmName)+'">')+E.field("Pool",E.select("side",[E.option("player",old.playerName),E.option("gm",old.gmName)]))+E.field("Points to add / spend",E.number("delta",1,-100,100))+E.field("Reason (public)",'<input name="reason" maxlength="80">')+old.history.slice(-8).reverse().map(h=>'<p><small>'+E.esc(h.side)+' '+(h.amount>0?"+":"")+Number(h.amount)+' · '+E.esc(h.reason)+'</small></p>').join(""),"Apply selected operation",[{key:"event",label:"Award event"}]);
 if(!f)return;
 if(f.nav==="event"){return awardAdventureEvent(old,catalog);}
 if(f.operation==="downtime"){
  const event=String(f.reason??"").trim();if(!event)throw Error("Enter a distinct downtime event name in Reason.");
  const key=old.adventure+":"+event.toLowerCase().replace(/\s+/g," ");
  if(!await E.confirmation("Begin downtime event?","Reset both point pools to "+old.size+"; keep previously claimed rewards and personal goals. This is not a healing or rest reset."))return;
  const next=resetPointPools(current(),"downtime",key,"Downtime: "+event);await save(next);return E.chat(null,"Downtime • points reset","<p>"+E.esc(event)+" — both pools reset to "+next.size+".</p>");
 }
 if(f.operation==="setup"){
  const size=Math.max(1,bounded(f.size,50)),a=catalog.find(x=>x.id===f.adventure),theme=a?.theme??game.settings.get(E.ID,"genre");
  if(!await E.confirmation("Start / reset adventure?","This resets both pools and clears claimed rewards and ledger history."))return;
  if(a)await game.settings.set(E.ID,"genre",theme);
  const next=pointPools({size,adventure:f.adventure,initialized:true,epoch:old.epoch+1},theme,size);return save(next);
 }
 if(f.operation==="names")return save({...old,playerName:label(f.playerName,old.playerName),gmName:label(f.gmName,old.gmName)});
 return save(updatePool(old,f.side,Number(f.delta),f.reason));
 });
}
async function awardAdventureEvent(old,catalog){
 const a=catalog.find(a=>a.id===old.adventure);
 if(!a){ui.notifications.warn("Choose and start an adventure first.");return;}
 const eventOptions=a.events.filter(e=>!old.claimed.includes(a.id+":"+e.id)).map(e=>E.option(e.id,e.title+" • "+(e.side==="gm"?old.gmName:old.playerName)+" +"+e.points));
 const goals=[];
 for(const actor of game.actors.contents.filter(a=>a.type==="character"&&a.hasPlayerOwner)){
  const g=actor.getFlag(E.ID,"storyGoal");
  if(g?.adventure!==a.id)continue;
  const goal=g.goal==="campaign:"+actor.system.personalGoal?.id?actor.system.personalGoal:a.goals.find(x=>x.id===g.goal);if(goal&&!old.claimed.includes(a.id+":goal:"+actor.id))goals.push(E.option("goal:"+actor.id,actor.name+" • "+goal.title+" (+1)"));
 }
 const f=await E.form("Award adventure reward",'<p>'+E.esc(a.title)+' · select a completed event or personal goal. Once per event and once per hero per adventure.</p>'+E.field("Reward",E.select("event",[...eventOptions,...goals])),"Award");
 if(!f)return;const e=a.events.find(e=>e.id===f.event);
 if(e)return save(updatePool(current(),e.side,e.points,e.title,a.id+":"+e.id));
 if(f.event?.startsWith("goal:")&&goals.length){const id=f.event.slice(5),actor=game.actors.get(id);const selection=actor?.getFlag(E.ID,"storyGoal");
  if(selection?.adventure===a.id&&(!selection.goal.startsWith("campaign:")||selection.goal==="campaign:"+actor.system.personalGoal?.id))return save(updatePool(current(),"player",1,actor.name+" personal goal milestone",a.id+":"+f.event));}
}
export async function chooseStoryGoal(){
 const pool=current(),adventure=(await adventureEvents()).find(a=>a.id===pool.adventure);
 const actors=game.actors.contents.filter(x=>x.type==="character"&&x.isOwner&&(game.user.isGM?x.hasPlayerOwner:true));
 if(!actors.length)throw Error("No owned hero available.");
 const pick=await E.form("Personal story goal",E.field("Hero",E.select("actor",actors.map(x=>E.option(x.id,x.name)))),"Open goal");
 if(!pick)return;
 const actor=actors.find(x=>x.id===pick.actor);if(!actor?.isOwner)throw Error("Choose an owned hero.");
 let goal=actor.system.personalGoal;
 if(!goal?.id){
  const f=await E.form("Choose a long-term personal goal • "+actor.name,E.field("Goal",E.select("id",[...GOALS.map(g=>E.option(g.id,g.title+" — "+g.description)),E.option("custom","Custom (agree with GM)")]))+E.field("Custom goal title",'<input name="title" maxlength="60">')+E.field("Custom pursuit and milestones",'<textarea name="description" maxlength="500"></textarea>'),"Save goal");
  if(!f)return;goal=makeGoal(f.id,f.title,f.description);
  if(!goal)throw Error("Give your custom goal a name and enduring objective.");
  await actor.update({"system.personalGoal":goal});
 }
 const old=actor.getFlag(E.ID,"storyGoal");
 const choices=[E.option("record","Record progress (no automatic points)"),...(adventure?[E.option("campaign:"+goal.id,"Advance "+goal.title+" in this adventure"),...adventure.goals.map(g=>E.option(g.id,"Adventure milestone: "+g.title+" — "+g.description))]:[])];
 const form=await E.form("Personal story goal • "+actor.name,"<h3>"+E.esc(goal.title)+"</h3><p>"+E.esc(goal.description)+"</p><p><b>Possible milestones:</b> "+E.esc(goal.milestones)+"</p>"+(goal.progress??[]).slice(-10).map(x=>"<p>• "+E.esc(x)+"</p>").join("")+(adventure&&old?.adventure===adventure.id?"<p>Current adventure milestone: "+E.esc(old?.title)+"</p>":"")+E.field("Action",E.select("operation",choices))+E.field("Milestone or progress note",'<textarea name="note" maxlength="500" placeholder="What changed?"></textarea>')+"<p>Only the GM can award the existing +1 personal-goal point once per hero per adventure.</p>","Save");
 if(!form)return;
 if(form.operation==="record"){await actor.update({"system.personalGoal":appendMilestone(goal,form.note)});return;}
 if(!adventure||pool.claimed.includes(adventure.id+":goal:"+actor.id))throw Error("No available adventure goal reward.");
 const selected=form.operation==="campaign:"+goal.id?goal:adventure.goals.find(g=>g.id===form.operation);
 if(!selected)throw Error("Choose a valid milestone.");
 if(form.note?.trim())await actor.update({"system.personalGoal":appendMilestone(goal,form.note)});
 await actor.setFlag(E.ID,"storyGoal",{adventure:adventure.id,goal:form.operation,title:selected.title,description:selected.description});
 ui.notifications.info("Adventure milestone: "+selected.title);
}
export function renderPointBars(){
 if(!globalThis.document||!game?.ready)return;
 const t=game.settings.get(E.ID,"genre"),p=current(),theme=POINT_THEMES[t]??POINT_THEMES.mixed;
 let el=document.getElementById("df-point-bars");
 if(!el){el=document.createElement("section");el.id="df-point-bars";el.setAttribute("aria-label","Shared points");document.body.append(el);}
 el.dataset.theme=t;
 const make=(side,name,icon)=>'<div class="df-pool '+side+'"><div class="df-pool-label"><b>'+E.esc(icon+" "+name)+'</b><strong>'+p[side]+' / '+p.cap+'</strong></div><progress value="'+p[side]+'" max="'+p.cap+'"></progress></div>';
 el.innerHTML=make("player",p.playerName,theme[2])+'<button type="button" class="df-point-spend" title="Request a player point effect" aria-label="Request a player point effect"><i class="fa-solid fa-bolt"></i></button>'+make("gm",p.gmName,theme[3])+(E.isPrimaryGM()?'<button type="button" class="df-point-gm-spend" title="Spend GM points" aria-label="Spend GM points"><i class="fa-solid fa-meteor"></i></button>':"")+'<button type="button" class="df-point-goal" title="Personal story goal" aria-label="Personal story goal"><i class="fa-solid fa-scroll"></i></button>'+(game.user.isGM?'<button class="df-point-edit" type="button" title="Edit points" aria-label="Edit points"><i class="fa-solid fa-pen"></i></button>':"");
 el.querySelector(".df-point-spend")?.addEventListener("click",()=>requestPoint().catch(E.warn));
 el.querySelector(".df-point-gm-spend")?.addEventListener("click",()=>requestPoint("gm").catch(E.warn));
 el.querySelector(".df-point-goal")?.addEventListener("click",()=>chooseStoryGoal().catch(E.warn));
 el.querySelector(".df-point-edit")?.addEventListener("click",()=>editPointPools().catch(E.warn));
}
export function registerPointHooks(){
 Hooks.once("ready",async()=>{const p=current();if(game.user.isGM&&game.users.activeGM?.id===game.user.id&&!p.initialized)await save(p);renderPointBars();});
 Hooks.on("canvasReady",renderPointBars);
 Hooks.on("renderChatMessageHTML",attachPointRequest);
}

// Native chat is the transport: the request's real author and actor ownership
// are checked by the primary GM. Costs and effects come from rules, not flags.
const actorOptions=(side)=>game.actors.contents.filter(a=>a.isOwner&&(side==="gm"||a.type==="character"));
const input=(name,placeholder="")=>'<input name="'+name+'" maxlength="120" placeholder="'+E.esc(placeholder)+'">';
export async function requestPoint(side="player",exchange=null){
 const p=current();if(side==="gm"&&!E.isPrimaryGM())throw Error("Only the primary GM may use GM points.");
 const actors=actorOptions(side);const attack=exchange?.getFlag(E.ID,"request");
 const f=await E.form(side==="gm"?p.gmName:p.playerName,
  "<p>"+p[side]+" / "+p.cap+" shared points. One effect per action/check; no extra Marks or actions. For dice rerolls use a pending exchange ID or settle with the GM before the outcome is final.</p>"+
  E.field("Effect",E.select("effect",Object.entries(POINT_EFFECTS).filter(([k,r])=>r.side===side&&(!exchange||["secondChance","desperate"].includes(k))).map(([k,r])=>E.option(k,r.cost+" • "+r.name+" — "+r.text))))+
  E.field("Hero / recipient (if relevant)",E.select("actor",[E.option("","None / story effect"),...actors.map(a=>E.option(a.uuid,a.name,a.uuid===attack?.actorUuid))]))+
  E.field("Healing track (Dramatic Recovery)",E.select("track",[E.option("heal-ph","Physical"),E.option("heal-mh","Mental")]))+
  E.field("Action / pending exchange ID (required for roll or Harm effects)",exchange?'<input name="context" readonly value="'+E.esc(exchange.id)+'">':input("context","Same ID for the same action"))+
  E.field("Reason and exact intended effect (public)",input("reason","e.g. stabilize the failing engine"))+
  (side==="player"?E.check("consent","The group agrees to use shared points"):""),
  side==="gm"?"Spend":"Request GM approval");
 if(!f)return;const rule=POINT_EFFECTS[f.effect];if(!rule||rule.side!==side||!String(f.reason).trim()||side==="player"&&!f.consent)throw Error("Choose an effect, enter a reason, and confirm group agreement.");
 const payload={effect:f.effect,epoch:p.epoch,actor:f.actor,track:f.track,context:String(f.context??"").trim(),reason:String(f.reason).trim(),consent:!!f.consent};
 if(side==="gm")return lock(()=>approvePoint(payload,"gm-"+foundry.utils.randomID(),game.user));
 const title="Point request • "+rule.name;
 await E.chat(null,title,'<p><b>'+rule.cost+' point'+(rule.cost===1?"":"s")+'</b> · '+E.esc(rule.text)+'</p><p>'+E.esc(payload.reason)+'</p><p class="df-point-request-state">Awaiting GM approval</p>',{pointRequest:payload});
}
const checkEffects=new Set(["secondChance","desperate","unbreakable","surge","defy","recovery"]);
async function approvePoint(q,id,user,message=null){
 if(!E.isPrimaryGM())throw Error("Only the primary GM can approve.");
 const rule=POINT_EFFECTS[q.effect];if(!rule||!user||rule.side==="gm"&&!user.isGM||rule.side==="player"&&!q.consent)throw Error("Invalid request.");
 const actor=q.actor?await E.uuidActor(q.actor):null;
 if(q.actor&&(!actor||!user.isGM&&!actor.testUserPermission(user,"OWNER")))throw Error("Choose a hero you own.");
 const context=String(q.context??"").trim().slice(0,120),reason=String(q.reason??"").trim().slice(0,120);
 if(checkEffects.has(q.effect)&&!context)throw Error("Enter the action ID so the same action cannot be paid twice.");
 let nextState=null,defyKey="";
 if(q.effect==="defy"){
  if(!actor)throw Error("Defy Defeat requires the affected hero.");
  defyKey=actor.uuid+":"+E.healingEncounter(actor);
 }
 if(q.effect==="recovery"){
  if(!actor||!["heal-ph","heal-mh"].includes(q.track))throw Error("Choose the healing recipient and track.");
  if(actor.system[q.track.slice(-2)].value>=actor.system[q.track.slice(-2)].max)throw Error("Recipient is at full health.");
  nextState=authorizeExtraHeal(E.healingState(actor,q.track));
 }
 const exchange=game.messages.get(context),attack=exchange?.getFlag(E.ID,"request");
 const reroll=["secondChance","desperate"].includes(q.effect),autoReroll=reroll&&attack&&exchange.getFlag(E.ID,"status")==="pending";
 if(reroll&&attack&&!autoReroll)throw Error("The exchange is no longer pending.");
 if(autoReroll){
  if(E.exchangeResolving(exchange.id))throw Error("Exchange is already resolving; do not spend points on it.");
  const owner=await E.uuidActor(attack.actorUuid);
  if(!owner||rule.side==="player"&&!owner.testUserPermission(user,"OWNER")||rule.side==="gm"&&owner.hasPlayerOwner)throw Error("Reroll must match the attacking side.");
  if(exchange.getFlag(E.ID,"pointReroll")||exchange.getFlag(E.ID,"rerollRecords")?.some(r=>r.source))throw Error("This exchange already has a reroll.");
 }
 const next=spendEffect(current(),{id,effect:q.effect,epoch:q.epoch,context,defyKey,reason});
 if(!await E.confirmation("Spend "+rule.cost+" "+(rule.side==="gm"?next.gmName:next.playerName)+"?",'<p>'+E.esc(rule.name+" — "+rule.text)+'</p><p>'+E.esc(reason)+'</p><p>'+(autoReroll?"GM selects the replacement die during exchange resolution.":nextState?"Restores 1 health on the chosen track now and spends its successful-heal slot.":"GM applies the stated effect at the correct moment. Do not change a completed outcome without table agreement.")+'</p>'))return;
 // Revalidate after the confirmation dialog before touching either document.
 const committed=spendEffect(current(),{id,effect:q.effect,epoch:q.epoch,context,defyKey,reason});
 if(nextState){if(actor.system[q.track.slice(-2)].value>=actor.system[q.track.slice(-2)].max)throw Error("Recipient is at full health."); nextState=authorizeExtraHeal(E.healingState(actor,q.track));}
 if(autoReroll&&(exchange.getFlag(E.ID,"status")!=="pending"||E.exchangeResolving(exchange.id)))throw Error("The exchange is no longer pending.");
 await save(committed);
 try{
  if(nextState){const tr=q.track.slice(-2);await actor.update({"system.healingLog":{...actor.system.healingLog,[q.track]:nextState},["system."+tr+".value"]:Math.min(actor.system[tr].max,actor.system[tr].value+1)});}
  if(autoReroll)await exchange.setFlag(E.ID,"pointReroll",{requestId:id,epoch:q.epoch,effect:q.effect});
  if(message)await message.setFlag(E.ID,"pointDecision",{status:"approved",by:game.user.id});
 }catch(err){
  // Do not silently double-spend on retry; the ledger contains the request ID.
  throw Error("Points were spent, but applying the effect failed. GM reconcile the ledger: "+err.message);
 }
 await E.chat(actor,"Points spent • "+rule.name,"<p>"+E.esc(reason)+" · "+rule.cost+" point(s). "+E.esc(autoReroll?"Reroll reserved on pending exchange.":nextState?"Restored 1 health; successful healing slot spent.":"GM applies the effect as described.")+"</p>");
}
function attachPointRequest(message,html){
 const q=message.getFlag(E.ID,"pointRequest");
 const host=html?.querySelector?html:html?.[0];if(!host)return;
 if(!q){
  const attack=message.getFlag(E.ID,"request");
  if(!attack||attack.workflow!==2||message.getFlag(E.ID,"status")!=="pending"||message.getFlag(E.ID,"pointReroll")||!host.querySelector(".df-chat"))return;
  // The actual attacking user (or GM for an NPC) may request a reroll.
  const author=E.requestAuthor(message);if(!author||!game.user.isGM&&author.id!==game.user.id)return;
  const b=document.createElement("button");b.type="button";b.textContent="Point reroll (before resolution)";
  b.addEventListener("click",()=>requestPoint(game.user.isGM&&author.isGM?"gm":"player",message).catch(E.warn));host.querySelector(".df-chat").append(b);return;
 }
 const state=host.querySelector(".df-point-request-state");if(!state)return;
 const done=message.getFlag(E.ID,"pointDecision");
 state.textContent=done?.status==="approved"?"Approved":done?.status==="denied"?"Declined":current().requests.includes(message.id)?"Spent (GM reconcile)":q.epoch!==current().epoch?"Expired after reset":"Awaiting GM approval";
 if(done||!E.isPrimaryGM()||q.epoch!==current().epoch||current().requests.includes(message.id))return;
 for(const [name,action] of [["Approve",()=>approvePoint(q,message.id,E.requestAuthor(message),message)],["Decline",()=>message.setFlag(E.ID,"pointDecision",{status:"denied",by:game.user.id})]]){
  const b=document.createElement("button");b.type="button";b.textContent=name;b.addEventListener("click",()=>lock(async()=>{if(message.getFlag(E.ID,"pointDecision"))return;await action()}).catch(E.warn));state.after(b);
 }
}
