import * as E from "./engine.mjs";
export const POINT_THEMES={fantasy:["Destiny Points","Doom Points","✦","◆"],horror:["Hope Points","Horror Points","✧","☠"],scifi:["Resolve Points","Entropy Points","⬡","◈"],superhero:["Cosmic Points","Villain Points","✦","ϟ"],western:["Grit Points","Outlaw Points","★","◆"],postapocalyptic:["Survival Points","Ruin Points","◆","☢"],mixed:["Fortune Points","Threat Points","✦","◆"]};
const label=(v,fallback)=>typeof v==="string"&&v.trim()?v.trim().slice(0,80):fallback;
const bounded=(v,max=99)=>Math.max(0,Math.min(max,Number.isFinite(Number(v))?Math.trunc(Number(v)):0));
export const partyCount=users=>Math.max(1,Math.min(50,Array.from(users??[]).filter(u=>!u.isGM&&u.role>=1).length));
export function pointPools(raw={},theme="mixed",party=1){
 const [p,g]=POINT_THEMES[theme]??POINT_THEMES.mixed, size=Math.max(1,bounded(raw.size??party,50)),cap=size*2;
 return {initialized:raw.initialized===true,size,cap,playerName:label(raw.playerName,p),gmName:label(raw.gmName,g),player:bounded(raw.player??size,cap),gm:bounded(raw.gm??size,cap),adventure:label(raw.adventure,""),claimed:Array.isArray(raw.claimed)?raw.claimed.filter(v=>typeof v==="string").slice(-1000):[],history:Array.isArray(raw.history)?raw.history.slice(-100):[]};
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
const save=async p=>{E.requireGM();await game.settings.set(E.ID,"pointPools",{...p,initialized:true});renderPointBars();};
let busy=false;
async function lock(fn){if(busy)return;busy=true;try{return await fn()}finally{busy=false}}
export async function editPointPools(){
 E.requireGM();return lock(async()=>{
 const old=current(),catalog=await adventureEvents();
 const f=await E.form("Shared points • campaign ledger",'<p>Both pools start with one point per player. Maximum: twice the party size. All totals and reasons are public. Carry totals across sessions within the same adventure. Reset at a new adventure by GM choice; no automatic spends yet.</p>'+E.field("Operation",E.select("operation",[E.option("adjust","Award / spend points"),E.option("setup","Start new adventure / reset"),E.option("names","Save names only")]))+E.field("Adventure",E.select("adventure",[E.option("","Custom / no adventure",!old.adventure),...catalog.map(a=>E.option(a.id,a.title,a.id===old.adventure))]))+E.field("Party size",E.number("size",old.size,1,50))+E.field("Player pool name",'<input name="playerName" maxlength="80" value="'+E.esc(old.playerName)+'">')+E.field("GM pool name",'<input name="gmName" maxlength="80" value="'+E.esc(old.gmName)+'">')+E.field("Pool",E.select("side",[E.option("player",old.playerName),E.option("gm",old.gmName)]))+E.field("Points to add / spend",E.number("delta",1,-100,100))+E.field("Reason (public)",'<input name="reason" maxlength="80">')+old.history.slice(-8).reverse().map(h=>'<p><small>'+E.esc(h.side)+' '+(h.amount>0?"+":"")+Number(h.amount)+' · '+E.esc(h.reason)+'</small></p>').join(""),"Apply selected operation",[{key:"event",label:"Award event"}]);
 if(!f)return;
 if(f.operation==="setup"){
  const size=Math.max(1,bounded(f.size,50)),a=catalog.find(x=>x.id===f.adventure),theme=a?.theme??game.settings.get(E.ID,"genre");
  if(!await E.confirmation("Start / reset adventure?","This resets both pools and clears claimed rewards and ledger history."))return;
  if(a)await game.settings.set(E.ID,"genre",theme);
  const next=pointPools({size,adventure:f.adventure,initialized:true},theme,size);return save(next);
 }
 if(f.nav==="event"){return awardAdventureEvent(old,catalog);}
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
  const goal=a.goals.find(x=>x.id===g.goal);if(goal&&!old.claimed.includes(a.id+":goal:"+actor.id))goals.push(E.option("goal:"+actor.id,actor.name+" • "+goal.title+" (+1)"));
 }
 const f=await E.form("Award adventure reward",'<p>'+E.esc(a.title)+' · select a completed event or personal goal. Once per event and once per hero per adventure.</p>'+E.field("Reward",E.select("event",[...eventOptions,...goals])),"Award");
 if(!f)return;const e=a.events.find(e=>e.id===f.event);
 if(e)return save(updatePool(current(),e.side,e.points,e.title,a.id+":"+e.id));
 if(f.event?.startsWith("goal:")&&goals.length){const id=f.event.slice(5),actor=game.actors.get(id);if(actor?.getFlag(E.ID,"storyGoal")?.adventure===a.id)return save(updatePool(current(),"player",1,actor.name+" personal goal",a.id+":"+f.event));}
}
export async function chooseStoryGoal(){
 const pool=current(),a=(await adventureEvents()).find(a=>a.id===pool.adventure);
 if(!a){ui.notifications.warn("The GM must start an adventure to offer personal goals.");return;}
 const actors=game.actors.contents.filter(x=>x.type==="character"&&x.isOwner&&(game.user.isGM?x.hasPlayerOwner:true));
 if(!actors.length)throw Error("No owned hero available.");
 const f=await E.form("Personal story goal • "+a.title,E.field("Hero",E.select("actor",actors.map(x=>E.option(x.id,x.name))))+"<p>Choose one goal; when achieved, tell the GM.</p>"+E.field("Goal",E.select("goal",a.goals.map(g=>E.option(g.id,g.title+" — "+g.description)))),"Choose");
 if(!f)return;const actor=actors.find(x=>x.id===f.actor),goal=a.goals.find(g=>g.id===f.goal);
 if(!actor||!goal||!actor.isOwner)throw Error("Choose an owned hero and valid goal.");
 if(pool.claimed.includes(a.id+":goal:"+actor.id))throw Error("This hero already earned a goal reward.");
 await actor.setFlag(E.ID,"storyGoal",{adventure:a.id,goal:goal.id,title:goal.title,description:goal.description});ui.notifications.info("Personal goal: "+goal.title);
}
export function renderPointBars(){
 if(!globalThis.document||!game?.ready)return;
 const t=game.settings.get(E.ID,"genre"),p=current(),theme=POINT_THEMES[t]??POINT_THEMES.mixed;
 let el=document.getElementById("df-point-bars");
 if(!el){el=document.createElement("section");el.id="df-point-bars";el.setAttribute("aria-label","Shared points");document.body.append(el);}
 el.dataset.theme=t;
 const make=(side,name,icon)=>'<div class="df-pool '+side+'"><div class="df-pool-label"><b>'+E.esc(icon+" "+name)+'</b><strong>'+p[side]+' / '+p.cap+'</strong></div><progress value="'+p[side]+'" max="'+p.cap+'"></progress></div>';
 el.innerHTML=make("player",p.playerName,theme[2])+make("gm",p.gmName,theme[3])+'<button type="button" class="df-point-goal" title="Personal story goal" aria-label="Personal story goal"><i class="fa-solid fa-scroll"></i></button>'+(game.user.isGM?'<button class="df-point-edit" type="button" title="Edit points" aria-label="Edit points"><i class="fa-solid fa-pen"></i></button>':"");
 el.querySelector(".df-point-goal")?.addEventListener("click",()=>chooseStoryGoal().catch(E.warn));
 el.querySelector(".df-point-edit")?.addEventListener("click",()=>editPointPools().catch(E.warn));
}
export function registerPointHooks(){
 Hooks.once("ready",async()=>{const p=current();if(game.user.isGM&&game.users.activeGM?.id===game.user.id&&!p.initialized)await save(p);renderPointBars();});
 Hooks.on("canvasReady",renderPointBars);
}
