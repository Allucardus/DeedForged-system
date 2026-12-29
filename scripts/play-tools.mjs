import {openBossArena} from "./boss-arenas.mjs";
import {pointPools,editPointPools,renderPointBars,registerPointHooks} from "./point-pools.mjs";
import {portalCredit} from "./campaign-memory.mjs";
import {PreserveView} from "./view-state.mjs";
import * as E from "./engine.mjs";
import * as R from "./rules.mjs";
import * as U from "./ux-policy.mjs";
import * as X from "./expansions.mjs";
import {runItem,actionReason,endControlledTurn} from "./sheets.mjs";
import {createOrOpenLanding} from "./landing.mjs";
const ID=E.ID;
const {ApplicationV2,HandlebarsApplicationMixin}=foundry.applications.api;
const safe=fn=>async function(e,t){try{await fn.call(this,e,t)}catch(error){E.warn(error)}};
const actorById=async uuid=>await E.uuidActor(uuid);
function selectedActor(){
 const list=canvas.tokens?.controlled?.filter(t=>t.actor?.isOwner)??[];
 if(list.length===1)return list[0].actor;
 if(list.length>1)throw Error("Select one token.");
 if(game.user.character?.isOwner)return game.user.character;
 throw Error("Select an owned token or assign a character to your user.");
}
export async function quickAction(a=selectedActor()){
 E.owned(a);
 const quick=a.items.filter(i=>i.type==="weapon"||i.type==="ability"&&i.system.kind!=="defense"||E.isConsumable(i));
 const fav=a.getFlag(ID,"favorites")??[];
 const opts=quick.sort((x,y)=>Number(fav.includes(y.id))-Number(fav.includes(x.id))||x.name.localeCompare(y.name)).filter(i=>!actionReason(a,i)).map(i=>E.option(i.id,i.name+" • "+(E.attackRangeHint(a,i)?.text??(i.system.reaction?"reaction":i.system.cost+" action(s)")),false,{group:fav.includes(i.id)?"Favorites":i.type==="weapon"?"Weapons":i.type==="ability"?"Powers":"Consumables",tone:i.type==="weapon"?"physical":i.type==="ability"?"power":"gear"}));
 const f=await E.form("Quick play • "+a.name,'<p>'+E.esc(E.actionSummary(a,0))+'</p>'+E.field("Action",E.select("item",opts)),"Use selected",[{key:"sheet",label:"Open sheet"},{key:"move",label:"Stride"},{key:"check",label:"Check"},{key:"end",label:"End turn"}]);
 if(!f)return;
 if(f.nav==="sheet")return a.sheet.render({force:true});
 if(f.nav==="move")return E.move(a);
 if(f.nav==="check")return E.ordinary(a);
 if(f.nav==="end")return endControlledTurn(a);
 const item=a.items.get(f.item);if(!item)throw Error("Choose an available action or use the other buttons.");
 return runItem(a,item);
}
async function pickActor({characters=false}={}){
 E.requireGM();
 const actors=game.actors.contents.filter(a=>!characters||a.type==="character").sort((x,y)=>x.name.localeCompare(y.name));
 const f=await E.form("Choose actor",E.field("Actor",E.select("actor",actors.map(a=>E.option(a.id,a.name,false,{group:a.type})))),"Continue");
 return f?game.actors.get(f.actor):null;
}
async function createHero(){
 E.requireGM();
 const f=await E.form("Create a hero",E.field("Character name",'<input name="name" required placeholder="Your hero">')+E.field("Ancestry / origin",'<input name="ancestry" placeholder="Optional">')+E.field("Background",'<input name="background" placeholder="Optional">'),"Create");
 if(!f?.name?.trim())return;
 const a=await foundry.documents.Actor.create({name:f.name.trim(),type:"character",system:{ancestry:f.ancestry??"",background:f.background??""}});
 a.sheet.render({force:true});await E.chooseStarter(a);
}
async function createCreature(){
 E.requireGM();
 const f=await E.form("Creature builder • basic profile",E.field("Name",'<input name="name" required>')+E.field("Creature role",E.select("role",["Mob","Encounter","Solo"].map(x=>E.option(x,x,x==="Encounter"))))+E.field("Tier / description",'<input name="tier" placeholder="e.g. Lesser creature">')+E.field("Physical Health",E.number("ph",10,1,99))+E.field("Mental Health",E.number("mh",10,1,99))+E.field("Armor reduction",E.select("armor",[0,1,2,3].map(n=>E.option(n,n+" reduction"))))+E.field("Default defense",'<input name="defense" value="Dodge · AGI + d4 Acrobatics">')+E.field("Threat (from bestiary; GM sets)",E.number("threat",1,0,99)),"Next: attack");
 if(!f?.name?.trim())return;
 const atk=await E.form("Creature builder • basic attack",E.field("Attack name",'<input name="name" value="Strike">')+E.field("Damage track",E.select("kind",[E.option("physical","Physical"),E.option("mental","Mental")]))+E.field("Attribute",E.select("stat",Object.entries(R.STATS).map(([k,v])=>E.option(k,v))))+E.field("Training",E.select("rank",R.RANKS.map((n,j)=>E.option(j,n+" • "+R.DICE[j]))))+E.field("Harm bonus",E.number("harm",0,0,4))+E.field("Normal range (ft.)",E.number("range",5,0,500))+E.check("ranged","Has ranged trait")+E.field("Actions",E.number("cost",1,1,3)),"Create creature");
 if(!atk?.name?.trim())return;
 const ph=R.clamp(f.ph,1,99),mh=R.clamp(f.mh,1,99),armor=R.clamp(f.armor,0,3);
 const a=await foundry.documents.Actor.create({name:f.name.trim(),type:"creature",system:{tier:f.tier,creatureRole:["Mob","Encounter","Solo"].includes(f.role)?f.role:"Encounter",threat:R.clamp(f.threat,0,99),ph:{value:ph,max:ph},mh:{value:mh,max:mh},guard:{value:armor,max:armor,armor:["clothing","light","medium","heavy"][armor]},defense:f.defense,advance:false},items:[{name:atk.name.trim(),type:"weapon",system:{creatureBasic:true,kind:atk.kind,attributes:atk.stat,marks:R.THRESHOLDS.skill[R.clamp(atk.rank,0,4)],fixedH:R.clamp(atk.harm,0,4),baseRange:R.clamp(atk.range,0,500),cost:R.clamp(atk.cost,1,3),tags:atk.ranged?"ranged":"",weaponType:atk.name.trim()}}]});
 a.sheet.render({force:true});ui.notifications.info("Creature created. Review attributes, powers, traits and threat on its sheet.");
}
async function requestCheck(){
 E.requireGM();
 const actors=game.actors.contents.filter(a=>a.type==="character"&&a.hasPlayerOwner);
 if(!actors.length)throw Error("Assign heroes to players first.");
 const f=await E.form("Request a check",E.field("Task",'<input name="task" placeholder="Cross the washed road" required>')+E.field("Attribute",E.select("stat",Object.entries(R.STATS).map(([k,v])=>E.option(k,v))))+E.field("Base CR",E.number("cr",3,1,99))+E.field("Skill (optional)",'<input name="skill" placeholder="e.g. Athletics">')+actors.map(a=>E.check("a_"+a.id,a.name,true)).join(""),"Send to players");
 if(!f)return;
 const uuids=actors.filter(a=>f["a_"+a.id]).map(a=>a.uuid);
 if(!uuids.length)throw Error("Select at least one hero.");
 await E.chat(null,"Requested check",'<p><b>'+E.esc(f.task||"Check")+'</b> • '+E.esc(R.STATS[f.stat])+' • CR '+R.clamp(f.cr,1,99)+'</p><p>Choose your hero to roll using the normal Deedforged rules. GM confirms meaningful use.</p>',{requestedCheck:{actors:uuids,stat:f.stat,cr:R.clamp(f.cr,1,99),skill:f.skill??"",task:f.task??""}});
}
async function sessionSummary(){
 E.requireGM();
 const rows=game.actors.contents.filter(a=>a.type==="character").map(a=>"<h3>"+E.esc(a.name)+"</h3><p>PH "+a.system.ph.value+"/"+a.system.ph.max+" · MH "+a.system.mh.value+"/"+a.system.mh.max+"</p><p>"+Object.entries(a.system.stats).map(([k,v])=>k+" "+v.marks).join(" • ")+"</p><p>"+a.items.filter(i=>["ability","skill","specialization","companion"].includes(i.type)).map(i=>E.esc(i.name)+" "+i.system.marks).join(" · ")+"</p>");
 await E.form("Party advancement snapshot",rows.join("")||"<p>No heroes created.</p>","Close");
}
async function groupChallenge(){
 E.requireGM();const old=game.settings.get(ID,"groupChallenge")??{};
 const f=await E.form("Group challenge",E.field("Task",'<input name="name" value="'+E.esc(old.name??"")+'" placeholder="Cross the river">')+E.field("Success goal (GM sets)",E.number("goal",old.goal??4,1,99))+E.field("Successes recorded",E.number("total",old.total??0,0,99))+"<p>Record actual resolved successes manually. This tracker does not award Marks or change the core rules.</p>","Update");
 if(!f)return;const goal=R.clamp(f.goal,1,99),total=R.clamp(f.total,0,goal);await game.settings.set(ID,"groupChallenge",{name:f.name||"Challenge",goal,total});
 await E.chat(null,"Group challenge",'<p>'+E.esc(f.name||"Challenge")+' • '+total+'/'+goal+' successes'+(total>=goal?" • Goal reached":"")+'</p>');
}
async function loot(){
 E.requireGM();const a=await pickActor({characters:true});if(!a)return;
 const f=await E.form("Give loot • "+a.name,E.field("Name",'<input name="name" required placeholder="e.g. Silver ring">')+E.field("Type",E.select("type",[E.option("gear","Gear / treasure"),E.option("weapon","Weapon"),E.option("armor","Armor")]))+E.field("Quantity",E.number("quantity",1,1,999))+E.field("Coin reward",E.number("coins",0,0,99999))+E.field("Description",'<textarea name="description" rows="2"></textarea>'),"Give");
 if(!f)return;const name=f.name?.trim(),coins=R.clamp(f.coins,0,99999);
 if(name&&["gear","weapon","armor"].includes(f.type))await a.createEmbeddedDocuments("Item",[{name,type:f.type,system:{quantity:R.clamp(f.quantity,1,999),description:f.description??"",equipped:false}}]);
 if(coins)await a.update({"system.coins":a.system.coins+coins});
 await E.chat(a,"Loot received","<p>"+E.esc(name||"Coins")+" · "+coins+" coins. Review equipment details on the sheet.</p>");
}
async function encounterPlanner(){
 E.requireGM();await E.loadCatalog();const creatures=E.actorCatalog.filter(a=>a.type==="creature").sort((a,b)=>a.name.localeCompare(b.name));let plan=[];
 for(;;){
  const total=plan.reduce((n,x)=>n+x.qty*(Number(x.creature.system.threat)||0),0);
  const f=await E.form("Encounter planner",'<p>Threat total: <b>'+total+'</b>. Compare with the Bestiary and GM guide; placement and encounter difficulty remain GM decisions.</p>'+plan.map(x=>'<p>'+x.qty+' × '+E.esc(x.creature.name)+' • Threat '+(Number(x.creature.system.threat)||0)+'</p>').join("")+E.field("Add creature",E.select("creature",creatures.map((c,j)=>E.option(j,c.name+" • Threat "+(c.system.threat??0),false,{group:c.system.tier??"Creatures"}))))+E.field("Quantity",E.number("qty",1,1,12)),"Add",[{key:"clear",label:"Clear"},{key:"create",label:"Create actors"}]);
  if(!f)return;if(f.nav==="clear"){plan=[];continue;}if(f.nav==="create"){
   if(!plan.length)throw Error("Add creatures first.");
   for(const row of plan){const data=foundry.utils.deepClone(row.creature);delete data._id;data.name=row.creature.name+" (Encounter)";const actor=await foundry.documents.Actor.create(data);if(row.qty>1)ui.notifications.info(actor.name+": place "+row.qty+" unlinked tokens.");}
   ui.notifications.info("Encounter actor profiles created. Drag unlinked tokens onto the scene and add them to combat.");return;
  }
  const c=creatures[Number(f.creature)];if(!c)throw Error("Choose a creature.");const qty=R.clamp(f.qty,1,12);
  const prior=plan.find(x=>x.creature.name===c.name);if(prior)prior.qty=Math.min(12,prior.qty+qty);else plan.push({creature:c,qty});
 }
}
class GMDesk extends PreserveView(HandlebarsApplicationMixin(ApplicationV2)){
 static DEFAULT_OPTIONS={id:"deedforged-gm-desk",classes:["deedforged","df-gm-desk"],window:{title:"Deedforged • GM desk"},position:{width:620,height:650},actions:{
  open:safe(async(_e,t)=>{E.requireGM();(await actorById(t.dataset.uuid))?.sheet.render({force:true})}),
  tutorial:safe(async()=>E.form("First session • Reedwater walkthrough","<ol><li>Open the Compendium sidebar → Free Starter Adventures → import The Lantern at Reedwater.</li><li>Import Reedwater heroes from this desk and assign each player OWNER access. Or create a new hero.</li><li>Open the Lantern Square scene and let players try a general check. Use Request check from this desk when ready.</li><li>At the washed road, show the Move budget and a meaningful movement challenge. Confirm terrain with the GM.</li><li>When combat begins, select a token, target an opponent, and use its Play tab or the token toolbar die. Review actions, range, and first defense.</li><li>Let players pick standard damage or ask for special effects. Show the automatic health and Marks updates.</li><li>At the end, use rest and advancement snapshot. Follow the adventure journals for actual encounter details.</li></ol>","Close")),
  points:safe(async()=>{await editPointPools();refreshGMDesk()}),challenge:safe(async()=>E.newChallenge()),group:safe(groupChallenge),loot:safe(loot),craft:safe(async()=>X.nextDay()),request:safe(requestCheck),hero:safe(createHero),creature:safe(createCreature),encounter:safe(encounterPlanner),
  importHeroes:safe(async()=>E.importPregeneratedHeroes()),importContent:safe(async()=>E.importContent()),landing:safe(async()=>createOrOpenLanding()),bossArena:safe(openBossArena),
  recovery:safe(async()=>{const a=await pickActor();if(a)await E.manualRecovery(a)}),rest:safe(async()=>{const a=await pickActor();if(a)await E.rest(a)}),
  hardship:safe(async()=>{const a=await pickActor();if(a)await E.manualHealthMark(a)}),summary:safe(sessionSummary),portal:safe(async()=>{const a=await pickActor({characters:true});if(a)await portalCredit(a)}),
  inbox:safe(async()=>{const messages=(game.messages?.contents??[]).filter(m=>["pending","committing","error"].includes(m.getFlag(ID,"status"))&&m.getFlag(ID,"request"));const f=await E.form("Unresolved exchanges",E.field("Exchange",E.select("id",messages.map(m=>E.option(m.id,(m.getFlag(ID,"request").targetNames??[]).join(", ")+" • "+m.getFlag(ID,"status"))))),"Resolve selected");if(f&&game.messages.get(f.id))await E.queueExchangeResolution(game.messages.get(f.id),{auto:false})}),
  modules:safe(async()=>E.form("Optional add-ons",["dice-so-nice","quick-insert","combat-tracker-dock","monks-active-tiles","fxmaster","sequencer","JB2A_DnD5e","eskie-effects-free","tokenmagic","healthEstimate","item-piles","token-action-hud-core"].map(id=>'<p><b>'+E.esc(id)+'</b> — '+(game.modules.get(id)?.active?"Enabled":game.modules.has(id)?"Installed, disabled":"Not installed")+"</p>").join("")+"<p>Core mechanics and chat portraits need no modules. For Item Piles and Token Action HUD, a dedicated adapter is still needed. Enable Sequencer and asset packs to use optional effects.</p>","Close"))
 }};
 static PARTS={main:{template:"systems/deedforged/templates/gm-desk.hbs",scrollable:[".df-scroll"]}};
 async _prepareContext(options){
  E.requireGM();const base=await super._prepareContext(options);
  const actors=game.actors.contents.filter(a=>a.type==="character").map(a=>({uuid:a.uuid,img:a.img,name:a.name,ph:a.system.ph,mh:a.system.mh,actions:a.system.action.value,reaction:a.system.action.reaction,defense:E.currentDefense(a)?.score,defenseLabel:a.system.roundDefense?.label??"",healPH:healSlot(a,"ph"),healMH:healSlot(a,"mh"),conditions:Object.keys(a.system.conditions).join(", "),pending:a.items.filter(i=>i.type==="ability"&&E.itemRank(i)>E.propertyCount(i.system.props)).length}));
  const count=(game.messages?.contents??[]).filter(m=>m.getFlag(ID,"request")&&["pending","error"].includes(m.getFlag(ID,"status"))).length;
  return {...base,actors,count,pointPools:pointPools(game.settings.get(ID,"pointPools"),game.settings.get(ID,"genre")),mode:U.automationMode(),genre:game.settings.get(ID,"genre"),group:game.settings.get(ID,"groupChallenge")};
 }
}
function healSlot(a,track){const v=E.healingState(a,"heal-"+track);return v?.success?"used":(v?.attempts??0)+"/2 attempts";}
let desk;
export function openGMDesk(){E.requireGM();desk??=new GMDesk();desk.render({force:true});}
export function refreshGMDesk(){if(desk?.rendered&&game.user.isGM)desk.render();}
export function registerPlayTools(){
 registerPointHooks();
 game.settings.register(ID,"pointPools",{name:"Shared point pools",scope:"world",config:false,type:Object,default:{},onChange:renderPointBars});
 game.settings.register(ID,"groupChallenge",{name:"Group challenge tracker",scope:"world",config:false,type:Object,default:{}});
 game.settings.register(ID,"automation",{name:"Combat resolution",hint:"Manual: full GM forms. Assisted: player chooses standard damage or asks GM to customize; GM confirms. Automatic: routine one-success damage and NPC first defense; special effects remain choices.",scope:"world",config:true,type:String,choices:{manual:"Manual",assisted:"Assisted (recommended)",automatic:"Automatic standard hits"},default:"assisted"});
 game.settings.register(ID,"genre",{name:"Campaign genre",hint:"Choose the genre for the shared point bars. All genres use identical rules.",onChange:renderPointBars,scope:"world",config:true,type:String,choices:{fantasy:"Fantasy",scifi:"Science fiction",horror:"Horror",superhero:"Superhero",western:"Western",postapocalyptic:"Post-apocalyptic",steampunk:"Steampunk",cyberpunk:"Cyberpunk",mixed:"Mixed"},default:"fantasy"});
 game.settings.register(ID,"reduceEffects",{name:"Reduce optional animation broadcasts",scope:"world",config:true,type:Boolean,default:false});
 game.settings.register(ID,"animations",{name:"Sequencer attack animations",hint:"Automatically choose JB2A effects for public resolved attacks; item settings override. Disable for reduced effects or missing modules.",scope:"world",config:true,type:Boolean,default:true});
 game.settings.registerMenu(ID,"gmDesk",{name:"Deedforged GM desk",label:"Open GM desk",hint:"Party, checks, content, recovery, creation and pending combat.",icon:"fa-solid fa-clipboard-list",type:GMDesk,restricted:true});
 Hooks.on("getSceneControlButtons",controls=>{
  if(!controls.tokens?.tools)return;const tools=controls.tokens.tools;
  tools.deedPlay={name:"deedPlay",title:"Deedforged quick play (selected token)",icon:"fa-solid fa-dice-d20",order:Object.keys(tools).length,button:true,onChange:()=>quickAction().catch(E.warn)};
  if(game.user.isGM)tools.deedDesk={name:"deedDesk",title:"Deedforged GM desk",icon:"fa-solid fa-clipboard-list",order:Object.keys(tools).length,button:true,visible:true,onChange:openGMDesk};
 });
}
