import {recipePlan,recipeEligibility,recipeSummary} from "./crafting-rules.mjs";
import * as G from "./equipment.mjs";
import * as D from "./defense-rules.mjs";
import * as R from "./rules.mjs";
import * as E from "./engine.mjs";
import {findMarker} from "./companion-marker.mjs";
// Supplement workflows use core ranks, dice, action pool and injury math.
export const companionPenalty=(mh,vit,max)=>Math.max(R.injury(mh.value,mh.max),R.injury(vit,max));
export const workLimit=(log,key,hours)=>log?.day!==key||((log.periods??0)<2&&!log.long&&(hours!==8||!(log.periods??0)));
export const projectAdvance=(points,goal,successes)=>Math.min(goal,points+Math.max(0,successes));
const active=(a,i)=>a.system.activeCompanion===i.id;
const skillOptions=(a,parent)=>a.items.filter(x=>["skill","specialization"].includes(x.type)&&(x.name===parent||x.system.parent===parent));
const yes=(f,k)=>!!f[k];
const bookName=k=>({powers:"Beyond the Ordinary",origins:"Ancestries & Origins",gm:"Game Master's Guide",scifi:"Beyond the Last Starway",horror:"Threshold of Dread",artisan:"Artisan's Handbook",companions:"Companions and Familiars"}[k]??k);
export {bookName};
export async function activate(a,i){
 E.owned(a);if(i?.type==="companion")throw Error("This legacy profile must be converted to a Companion Bond in the Companions tab.");if(i?.type!=="companion")throw Error("Select a companion profile.");
 if(active(a,i))return;
 if(E.combatFor(a))throw Error("Choose one active companion before combat. No swapping during an encounter.");
 if(a.system.activeCompanion&&a.system.companionScene===E.encounter(a))throw Error("Only one active companion per meaningful scene. GM: start a new safe scene before swapping.");
 if(!await E.confirmation("Bond with "+i.name,"<p>Choose this companion for the scene. Only one is active. GM must approve the bond and safe timing. At creation a companion bond replaces one starting power.</p>"))return;
 await a.update({"system.activeCompanion":i.id,"system.companionScene":E.encounter(a)});
 await E.chat(a,"Active companion","<p>"+E.esc(i.name)+" shares the owner's actions and reactions.</p>");
}
const tricks={
 "Fetch":[1,1,"check"],"Alert":[1,1,"check"],"Trail":[1,1,"check"],"Distracting Display":[1,1,"opposed"],
 "Fang Strike":[2,2,"fang"],"Guard Ally":[2,1,"routine"],"Pounce":[2,2,"pounce"],"Pin":[2,2,"opposed"],"Snatch":[3,2,"opposed"],
 "Wisp Glow":[1,1,"check"],"Spirit Sight":[1,1,"check"],"Spark":[1,1,"spark"],"Sense Link":[2,2,"check"],"Relay Touch":[2,1,"relay"],"Mending Spark":[3,2,"check"],"Spirit Ward":[3,2,"check"],"Signature Trick":[4,1,"check"],"Signature Magic":[4,1,"check"]
};
const magicNames=new Set(["Wisp Glow","Spirit Sight","Spark","Sense Link","Relay Touch","Mending Spark","Spirit Ward","Signature Magic"]);
export async function train(a,i){
 E.requireGM();const r=R.rank(i.system.marks), learned=i.system.learnedTricks.split(/,\s*/).filter(Boolean);
 const options=Object.entries(tricks).filter(([n,[rank]])=>rank<=r&&!learned.includes(n)&&(!magicNames.has(n)||/familiar|construct/i.test(i.system.companionKind))&&(!["Fang Strike","Pounce"].includes(n)||i.system.canStrike));
 if(!options.length)throw Error("No new eligible tricks. Grow the companion or approve a custom signature.");
 const f=await E.form("Learn a companion trick",E.field("Eligible trick",E.select("trick",options.map(([n,[r,c]])=>E.option(n,n+" · rank "+r+" · "+c+" action(s)"))))+"<p>Confirm the companion has the right body or magical bond and has earned the story training. This does not change its rank or add actions.</p>","Learn");
 if(f&&options.some(([n])=>n===f.trick))await i.update({"system.learnedTricks":[...learned,f.trick].join(", ")});
}
export async function command(a,i){
 E.owned(a);if(i?.type==="companion")throw Error("This legacy profile must be converted to a Companion Bond in the Companions tab.");if(!i||i.type!=="companion"||!active(a,i))throw Error("Activate this companion in a safe scene first.");
 if(i.system.vit<=0||E.incapacitated(a))throw Error("Owner or companion incapacitated.");
 const s=i.system,r=R.rank(s.marks),learned=s.learnedTricks.split(/,\s*/).filter(n=>tricks[n]?.[0]<=r);
 const choices=[["Stride","Stride"],["Check","Search / scout / risky task"],["Interact","Routine interact"],["Assist","Routine Assist (GM grants reroll)"],["Defend","Defend · shared reaction"]];
 if(s.canStrike)choices.push(["Strike","Basic Strike (GM resolves)"]);
 for(const n of learned)choices.push([n,n]);
 const opts=skillOptions(a,s.commandSkill);
 const marker=findMarker(a,i),linkDistance=marker?E.measureDistance(a,{token:marker}):null;
 const f=await E.form("Command • "+i.name,E.field("Command",E.select("cmd",choices.map(([x,label])=>E.option(x,label))))+E.field("Command die",E.select("skill",[E.option("",s.commandSkill+" (RP if not learned)"),...opts.map(x=>E.option(x.id,x.name+" · "+R.DICE[R.rank(x.system.marks)]))]))+E.field("Owner to companion (ft.)",E.number("distance",linkDistance??5,0,999))+E.field("Companion to target (ft.; touch ≤5)",E.number("reach",5,0,999))+E.field("Base CR",E.number("cr",3,1,20))+E.field("Spark health track (as learned)",E.select("sparkTrack",[E.option("ph","PH"),E.option("mh","MH")]))+E.field("Spark damage type (as learned)",E.select("sparkType",[E.option("","Default: fire for PH, psychic for MH",true),...Object.entries(G.DAMAGE_TYPES).map(([k,v])=>E.option(k,v))]))+E.field("Signature trick cost (only for GM-approved signature)",E.number("customCost",1,1,3))+E.boostFields(["S","C"],Math.max(0,Math.min(2,(E.combatFor(a)?a.system.action.value:3)-1)))+E.check("meaningful","Genuine challenge; not safe repetition",true)+"<p>Verify body, reach, link, and learned tricks. Opposed strikes use GM control and a selected target token. Other effects and positioning are adjudicated by the GM.</p>","Command");
 if(!f)return;
 const n=f.cmd;if(!choices.some(([x])=>x===n)||Number(f.distance)>30||Number(f.distance)<0)throw Error("Command must start within the 30-ft. link.");
 const def=n==="Defend",basic=n==="Strike",t=tricks[n],kind=t?.[2]??(basic?"strike":def?"defense":n==="Check"?"check":n==="Stride"?"move":"routine");
 const minimum=n.startsWith("Signature ")?R.clamp(f.customCost,1,3):t?.[1]??1,boosts=E.boostSelection(f);
 if(boosts.length&&(def||["move","routine","relay"].includes(kind)))throw Error("Choose boosts only for a normal rolled companion action.");
 const cost=minimum+boosts.length;E.requireAction(a,cost,def);
 const skill=opts.find(x=>x.id===f.skill)??E.skillItem(a,s.commandSkill,"skill")??await E.ensureSkill(a,s.commandSkill);
 const changeMarks=async(m)=>{if(!m||!a.system.advance)return;const next=R.mark(i.system.marks,m);await i.update({"system.marks":next});await E.award(a,null,skill,m,{meaningful:true});if(R.rank(next)>r)await E.chat(a,"COMPANION BREAKTHROUGH","<p>"+E.esc(i.name)+" reaches "+R.RANKS[R.rank(next)]+". Choose a fitting trick with the GM.</p>");};
 if(kind==="move"||kind==="routine"||kind==="relay"){
  if(kind==="relay"&&E.combatFor(a)&&a.system.action.value<2)throw Error("Relay Touch needs one delivery action plus the cost of a 1- or 2-action touch power.");
  await E.spend(a,cost);
  if(kind==="move"&&marker&&E.combatFor(a))await i.update({"system.companionMove":{key:E.currentTurnKey(a),remaining:R.speed(r)+(i.system.companionMove?.key===E.currentTurnKey(a)?i.system.companionMove.remaining??0:0)}});
  if(kind==="move"&&yes(f,"meaningful")&&!(s.moveLog??[]).includes(E.encounter(a))){await i.update({"system.moveLog":[...(s.moveLog??[]),E.encounter(a)]});await changeMarks(1);}
  if(kind==="relay"&&yes(f,"meaningful"))await changeMarks(1);
  const note=kind==="move"?"Move up to "+R.speed(r)+" ft. using an allowed mode.":kind==="relay"?"Delivery only: now spend 1 or 2 actions on the owner's touch power, using its normal dice; choose distance from familiar to target in the core check. No extra die or free cast.":n==="Assist"?"GM grants one reroll to an eligible ally. No Marks for routine Assist.":n==="Guard Ally"?"Guard an adjacent ally through the owner's next turn; spend the one shared reaction if used. This changes that attack only.":"Resolve the listed routine effect with the GM; no roll or Marks.";
  return E.chat(a,i.name+" • "+n,"<p>"+E.esc(note)+"</p>");
 }
 const attack=["strike","fang","spark","pounce","opposed"].includes(kind);
 const attackKind=kind==="opposed"?"control":kind==="spark"&&f.sparkTrack==="mh"?"mental":"physical";
 const damageType=kind==="spark"?(Object.hasOwn(G.DAMAGE_TYPES,f.sparkType)?f.sparkType:attackKind==="mental"?"psychic":"fire"):"piercing";
 const attackItem={name:n,type:kind==="spark"?"ability":kind==="opposed"?"skill":"weapon",system:{kind:attackKind,damageType,tags:""}};
 const ctx=D.attackContext(attackItem,{attackType:"Melee"});
 let target=null,defense={score:null,rolls:[],used:false};
 if(attack){
  E.requireGM();const targets=E.targetDocs();if(targets.length!==1)throw Error("GM: target one opponent before resolving a companion strike or opposed trick.");
  target=targets[0].actor;if(target.uuid===a.uuid||Number(f.reach)>5)throw Error("Use a different target in legal touch reach.");
  defense=await E.prepareDefense(target,attackKind,ctx);if(!defense)return;
 }
 const steps=R.actionBoosts(boosts,{minimum,actions:cost,reaction:def,allowed:["S","C"],ranks:{S:R.rank(skill.system.marks),C:r}});
 const pen=companionPenalty(a.system.mh,s.vit,s.vitMax),pool=await E.pickDice([R.die(R.boostedRank(R.rank(skill.system.marks),steps.S??0),skill.name),R.die(R.boostedRank(r,steps.C??0),i.name)],pen,"Companion injury");if(!pool)return;
 const turn=E.currentTurnKey(a),roll=await E.rollPool(pool);await E.spend(a,cost,def,{expectedTurn:turn});const match=D.effectiveDefense(defense.score,defense.state?.choice??(defense.stat?[defense.stat,defense.skillName,defense.item?.type==="ability"?defense.item.id:""]:null),ctx);const cr=R.strikeCR(R.clamp(f.cr,1,20),match.score),res=R.evaluate(roll.dice,cr,match.attackModifier-(defense.bonus??0),{allowCritical:!def});
 let damage=false,track=kind==="spark"&&f.sparkTrack==="mh"?"mh":"ph",description="";
 if(attack&&res.successes&&(kind!=="opposed")){
  const choice=await E.form("Spend companion successes",E.showDice(res)+E.check("damage","Buy one damage packet",true)+"<p>Extra successes never buy a second packet. Pounce can instead spend 2 successes for the listed condition if legal.</p>","Resolve");damage=!!choice&&yes(choice,"damage");
 }
 if(target&&!damage)await E.commitDefense(target,defense,yes(f,"meaningful"));
 if(damage){const tk=R.slug(target.uuid),bonus=kind==="fang"&&a.system.harmUsed[tk]!==E.roundKey(a)?1:0;
  const perfect=await E.choosePerfectDefense(target,defense);if(perfect)defense.state=R.spendPerfectDefense(defense.state);await E.commitDefense(target,defense,yes(f,"meaningful"));
  const packet=R.applyPacket({harmBonus:bonus,guard:target.system.guard.max,track,perfect,...G.typedDefense(target,attackItem)});
  await target.update({["system."+track+".value"]:Math.max(0,target.system[track].value-packet.damage),...(packet.damage?{"system.stabilized":false}:{})});
  if(bonus)await a.update({"system.harmUsed":{...a.system.harmUsed,[tk]:E.roundKey(a)}});
  description=G.harmBreakdown(packet,{type:damageType,track}).replace(/<[^>]+>/g,"")+". One packet (H"+bonus+").";
 }else if(attack&&res.successes)description="GM: spend successes only on the listed legal effect; no automatic damage.";
 else if(def)description="Defense score "+(R.defenseScore(roll.dice)??"none")+". Attacker uses higher of base CR or defense score +1; GM resolves strike against Vit.";
 else description=res.successes?"Resolve the listed full-success effect with the GM.":"No full effect; minor success gives story help only.";
 await changeMarks(yes(f,"meaningful")?cost:0);
 await E.chat(a,i.name+" • "+n,E.showDice(res)+E.describeBoosts(boosts)+(target&&match.mod?"<p>"+E.esc(match.label)+"</p>":"")+"<p>"+E.esc(description)+"</p><p>"+E.actionSummary(a,cost,def)+"</p>",{},[...defense.rolls,...roll.rolls]);
}
export async function care(a,i){
 E.requireGM();if(i?.type!=="companion")throw Error("Select a companion.");
 const s=i.system,oldVit=s.vit,state=R.healingState(s.companionHeal,E.encounter(a)),day=String(game.settings.get(E.ID,"artisanDay")),scene=E.encounter(a);
 const f=await E.form("Vitality • "+i.name,"<p>Vit "+s.vit+"/"+s.vitMax+" • "+E.healingStatus(state)+". PH and MH share this limit. For treatment, first resolve the healer's cost and check normally; enter the number of full successes (potion care has a minimum of 1 and maximum of 4).</p>"+E.field("Care",E.select("kind",[E.option("damage","Apply damage (after Guard)"),E.option("check","Record rolled care"),E.option("potion","Record potion"),E.option("short","Safe 10-minute rest"),E.option("night","Safe 8-hour rest"),E.option("day","Safe 24-hour rest")]))+E.field("Damage / full successes",E.number("amount",1,0,10))+E.field("Healer's Recovery V (rolled care only)",E.number("v",0,0,2)),"Record");
 if(!f)return;const amount=R.clamp(f.amount,0,10);let next=s.vit,patch={};
 if(f.kind==="damage")next=Math.max(0,next-amount);
 else if(["check","potion"].includes(f.kind)){if(s.vit===s.vitMax||!R.canHeal(state))throw Error("No eligible healing attempt.");const healed=f.kind==="potion"?R.potionHealing(amount,4):R.healingAmount(amount,R.clamp(f.v,0,2));patch["system.companionHeal"]=R.nextHealing(state,healed>0);next=Math.min(s.vitMax,next+healed);}
 else if(["short","night","day"].includes(f.kind)){
  if(E.combatFor(a))throw Error("Rest is for safe downtime.");
  const rest=s.companionRest??{},key=f.kind==="short"?scene:day;
  if(rest[f.kind]===key||f.kind!=="short"&&(rest.night===key||rest.day===key))throw Error("Rest already recorded for this scene or day.");
  patch["system.companionRest"]={...rest,[f.kind]:key};next=Math.min(s.vitMax,next+R.REST_AMOUNTS[f.kind]);
 }
 patch["system.vit"]=next;await i.update(patch);await E.chat(a,i.name+" • Vitality","<p>"+oldVit+" → "+next+" / "+s.vitMax+" Vit. "+E.esc(f.kind)+" recorded.</p>");
}
export async function nextDay(){E.requireGM();if(!await E.confirmation("Advance artisan downtime","<p>Only do this when a real new day has begun. It renews the two work periods and companion overnight rest limits for all heroes.</p>"))return;await game.settings.set(E.ID,"artisanDay",Number(game.settings.get(E.ID,"artisanDay"))+1);ui.notifications.info("A new downtime day has begun.");}
export async function work(a,i){
 E.owned(a);if(i?.type!=="project")throw Error("Select a project.");if(E.combatFor(a)||E.incapacitated(a))throw Error("Use downtime projects outside combat, when able to work.");
 const s=i.system;if(s.projectClaimed||s.projectPoints>=s.recipeGoal)throw Error("Project complete. Claim the item or start a new project.");
 const day=String(game.settings.get(E.ID,"artisanDay")),hours=s.workHours===8?8:s.workHours===1?1:4,log=a.system.craftLog??{};
 if(!workLimit(log,day,hours))throw Error("No work period left today. GM advances downtime when the next day begins.");
 const eligibility=recipeEligibility(a,s);if(!eligibility.ok)throw Error("Training needed: "+eligibility.missing.join(", "));const plan=eligibility.plan;
 const opts=a.items.filter(x=>plan.specialty?x.type==="specialization"&&x.name===plan.specialty&&x.system.parent==="Crafting":x.type==="skill"&&x.name==="Crafting"||x.type==="specialization"&&x.system.parent==="Crafting");
 const f=await E.form("Work project • "+i.name,"<p>Required training: "+E.esc(recipeSummary(s))+" • CR "+s.recipeCR+" • "+s.projectPoints+"/"+s.recipeGoal+" points • "+hours+" hours. The GM confirms the chosen skill, tools, workspace and time. Only pay materials once.</p>"+E.field("Skill",E.select("skill",[...(!plan.specialty?[E.option("","Crafting (RP if unlearned)",!opts.length)]:[]),...opts.map(x=>E.option(x.id,x.name+" · "+R.DICE[R.rank(x.system.marks)],x.name===(plan.specialty||"Crafting")))]))+E.field("Stat",E.select("stat",Object.keys(R.STATS).map(k=>E.option(k,R.STATS[k],k==="REA"))))+
 (!s.projectPaid?E.field("Materials "+s.materialCost+"c",E.select("pay",[E.option("coins","Spend tracked coins"),E.option("external","GM confirms materials supplied")])):"")+E.check("tools","Suitable tools and workspace confirmed",false)+E.check("improvise","Improvised tools: +1 CR")+E.check("meaningful","Real uncertain work; not safe farming",true),"Work");
 if(!f)return;if(!yes(f,"tools"))throw Error("Confirm tools/workspace first.");const skill=opts.find(x=>x.id===f.skill)??(!plan.specialty&&!f.skill?await E.ensureSkill(a,"Crafting"):null);if(!skill||!recipeEligibility(a,s,skill).ok)throw Error("Recipe training or selected workshop skill does not match.");if(!R.STATS[f.stat])throw Error("Choose a fitting stat.");
 if(!yes(f,"meaningful"))throw Error("Routine safe work may finish as agreed without a roll or Marks; GM may edit project progress manually.");
 if(!s.projectPaid&&f.pay==="coins"&&a.system.coins<s.materialCost)throw Error("Not enough coins for materials.");
 const pool=await E.pickDice(E.poolFor(a,f.stat,skill),E.penalty(a,f.stat,["MIG","AGI","END"].includes(f.stat)?"ph":"mh",false));if(!pool)return;
 const roll=await E.rollPool(pool),res=R.evaluate(roll.dice,s.recipeCR+(yes(f,"improvise")?1:0));
 const points=projectAdvance(s.projectPoints,s.recipeGoal,res.successes);
 const patch={"system.craftLog":{day,periods:(log.day===day?log.periods??0:0)+1,long:hours===8}};
 if(!s.projectPaid&&f.pay==="coins")patch["system.coins"]=a.system.coins-s.materialCost;
 await a.update(patch);await i.update({"system.projectPaid":true,"system.projectPoints":points});
 await E.award(a,f.stat,skill,hours===1?1:2,{meaningful:true,parents:skill.type==="specialization"?["Crafting"]:[]});
 await E.chat(a,"Artisan project • "+i.name,E.showDice(res)+"<p>"+points+"/"+s.recipeGoal+" points • "+hours+" hours spent. "+(points===s.recipeGoal?"Complete; claim the item.":"Only full successes add project points.")+"</p>",{},roll.rolls);
}
export async function claim(a,i){
 E.owned(a);const s=i.system;if(i.type!=="project"||s.projectClaimed||!s.projectPaid||s.projectPoints<s.recipeGoal)throw Error("Complete the paid project first.");
 await E.loadCatalog();const product=E.catalog.find(x=>x.name===s.projectProduct&&x.type===s.projectType);
 if(!product)throw Error("No catalog product; GM awards the custom result manually.");
 if(!await E.confirmation("Finish "+i.name,"<p>Receive one "+E.esc(product.name)+". Confirm project materials, base item (for enchantments), and result.</p>"))return;
 const data=foundry.utils.deepClone(product);if(data.type==="armor")data.system.equipped=false;
 await a.createEmbeddedDocuments("Item",[data]);await i.update({"system.projectClaimed":true});
}
