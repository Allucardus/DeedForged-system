import {checkPools, savedPool} from "./starter-pools.mjs";
import * as AP from "./ability-points.mjs";
import * as SP from "./specialization-points.mjs";
import * as WP from "./weapon-points.mjs";
import * as CO from "./concentration-rules.mjs";
import * as CH from "./charge-rules.mjs";
import * as GR from "./growth-status.mjs";
import {deliverSEP,settings as sepSettings} from "./sep-wizard-adapter.mjs";
import * as NR from "./next-rules.mjs";
import * as UR from "./unified-runtime.mjs";
import * as US from "./unified-skill-rules.mjs";
import {GOALS, GOAL_SOURCES, makeGoal} from "./character-goals.mjs";
import {deliverEquipment} from "./starter-shop.mjs";
import {defeatState} from "./defeat-rules.mjs";
import * as RT from "./resource-trackers.mjs";
import * as I from "./identity.mjs";
import {withAcquisitionLock} from "./acquisition-lock.mjs";
import * as HT from "./healing-tracker.mjs";
import {loadItemCatalog} from "./item-catalog.mjs";
import {validatedDialog,issue,validation} from "./validated-dialog.mjs";
import * as PB from "./power-builder.mjs";
import * as SB from "./starter-builder.mjs";
import * as D from "./defense-rules.mjs";
import * as SK from "./skill-system.mjs";
import * as CN from "./conditions.mjs";
import * as G from "./equipment.mjs";
import * as R from "./rules.mjs";
import * as T from "./targeting.mjs";
import * as U from "./ux-policy.mjs";
import * as Undo from "./undo.mjs";
import * as A from "./abilities.mjs";
import * as C from "./catalog-ui.mjs";
import {choiceMarkup,option as makeOption,wireChoiceFilters,toneFor} from "./choices.mjs";
export const ID="deedforged";
export const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const warn=e=>{console.error("Deedforged",e);ui.notifications.warn(e?.message??String(e));};
export let catalog=[], actorCatalog=[], journals=[];
let catalogPromise;
export let abilitySkillMap={};
export let themedEquipment=[], attributeTalents=[];
async function loadLibraryJSON(name){
 const path=foundry.utils.getRoute("systems/deedforged/data/"+name+".json");
 const res=await fetch(path);
 if(!res.ok)throw Error("Cannot load Deedforged "+name+" ("+res.status+")");
 return res.json();
}
export async function loadCatalog(){
 if(catalog.length&&actorCatalog.length&&journals.length)return;
 if(!catalogPromise)catalogPromise=Promise.all([
  loadItemCatalog(game.packs),
  loadLibraryJSON("actors"),
  loadLibraryJSON("journals"),
  loadLibraryJSON("ability-skill-map"),loadLibraryJSON("themed-equipment"),loadLibraryJSON("attribute-talents")
 ]).then(result=>{
  if(result.slice(0,3).some(rows=>!Array.isArray(rows)||!rows.length))throw Error("Incomplete Deedforged content library.");
  [catalog,actorCatalog,journals,abilitySkillMap,themedEquipment,attributeTalents]=result;
 }).catch(e=>{catalogPromise=null;throw e});
 return catalogPromise;
}
export const option=makeOption;
// Legacy helper name retained for extension compatibility. It now renders radio cards.
export const select=choiceMarkup;
export const number=(name,value,min=0,max=999)=>`<input type="number" name="${name}" value="${value}" min="${min}" max="${max}" step="1">`;
export const check=(name,label,checked=false)=>`<label class="df-check"><input type="checkbox" name="${name}" ${checked?"checked":""}> ${esc(label)}</label>`;
export const field=(label,html)=>html.startsWith('<div class="df-choice-block">')?`<fieldset class="df-field df-choice-field"><legend>${esc(label)}</legend>${html}</fieldset>`:`<label class="df-field"><span>${esc(label)}</span>${html}</label>`;
export async function form(title,content,label="Confirm",navigation=[],onRender=null){
 const collect=(event,button)=>Object.fromEntries(new FormData(button.form));
 const config={classes:["deedforged-dialog"],window:{title,resizable:true},position:{width:600},content:`<div class="df-dialog">${content}</div>`,render:(event,dialog)=>{wireChoiceFilters(dialog.element);onRender?.(dialog.element)},rejectClose:false};
 if(navigation.length)return foundry.applications.api.DialogV2.wait({...config,buttons:[...navigation.map(n=>({action:n.key,label:n.label,callback:()=>({nav:n.key})})),{action:"confirm",label,default:true,callback:collect}]});
 return foundry.applications.api.DialogV2.prompt({...config,ok:{label,callback:collect}});
}
export const confirmation=async(title,content)=>!!(await foundry.applications.api.DialogV2.confirm({window:{title},content,rejectClose:false}));
export async function chat(actor,title,body,flags={},rolls=[],mode=null){
 const Chat=foundry.documents.ChatMessage;
 const data={user:game.user.id,speaker:Chat.getSpeaker({actor,token:actor?.isToken?actor.token:undefined}),content:`<div class="df-chat"><header>${esc(title)}</header>${body}</div>`,flags:{[ID]:flags},rolls};
 // V14 uses ChatMessage.applyMode and public/gm/blind/self message modes.
 // The exchange request and outcome deliberately remain shared; initiative and ordinary checks respect core visibility.
 return Chat.create(mode===null?data:(Chat.applyMode(data,mode==="default"?undefined:mode)??data));
}
export const isPrimaryGM=()=>!!game.user.isGM&&(game.users?.activeGM?.id??game.users?.find?.(u=>u.isGM&&u.active)?.id??game.user.id)===game.user.id;
export function requireGM(){if(!game.user.isGM)throw Error("GM only.")}
// V14's ChatMessageData uses user, not author. Accept the older accessor for
// legacy requests, but always look up a user ID using the world collection.
export function requestAuthor(message){const a=message.user??message._source?.user??message.author;return typeof a==="string"?game.users.get(a):a??null;}
export function canAdjudicate(message){return isPrimaryGM()&&message.getFlag(ID,"status")==="pending";}
export const currentTurnKey=a=>combatFor(a)?(combatFor(a).id+":"+combatFor(a).round+":"+(combatFor(a).combatant?.id??combatFor(a).turn??0)):roundKey(a);
export const actorRank=(a,k)=>R.rank(a.system.stats?.[k]?.marks??0,"stat");
export const itemRank=i=>R.rank(i.system.marks);
export const masteryItem=(a,i,thrown=false,weaponId="")=>{
 if(i?.system?.creatureBasic)return null;
 const name=i?.type==="ability"?G.techniqueMastery(i):G.specializationName(i,thrown);
 const key=name==="weapon"?G.specializationName(a.items.get?.(weaponId)??(weaponBound(i)?preferredBoundWeapon(a):preferredMasteryWeapon(a))):name;
 const learned=key?skillItem(a,key,"specialization"):null;return learned&&!I.traitReason(a,learned)?learned:null;
};
export const weaponH=(a,i,thrown=false,weaponId="")=>i.system.creatureBasic?(i.system.fixedH??0):itemRank(masteryItem(a,i,thrown,weaponId)??{system:{marks:0}});
export const isWeaponSpecialization=WP.isWeaponSpecialization;
export const weaponPoints=(a,i,thrown=false,weaponId="")=>WP.fixed(a,i)?0:weaponH(a,i,thrown,weaponId);
export const weaponEffectProperties=(i,thrown=false)=>Object.keys(WP.properties(i,thrown)).map(k=>WP.propertyName(k,i,thrown)).join(", ");
export const characterTechnique=(a,i)=>a?.type!=="creature"&&!!G.techniqueMastery(i);
export function savedH(a,i){return i.type==="weapon"?weaponH(a,i):characterTechnique(a,i)?weaponH(a,i):i.system.props?.H??0;}
const weaponCombatName=(i,thrown=false)=>thrown||T.isRangedWeapon(i)?"Ranged Combat":"Melee Combat";
export function weaponSkill(a,i,thrown=false,selected=null){
 if(i?.system?.creatureBasic)return selected;
 return skillItem(a,weaponCombatName(i,thrown),"skill")??null;
}
export async function migrateMastery(a){
 if(!a?.items||a.system.masteryMigrated)return;
 if(a.type==="creature"){const stock=actorCatalog.find(x=>x.name===a.name&&x.type==="creature"),patch={"system.masteryMigrated":true};for(const k of ["resistances","weaknesses"])if(stock?.system[k]&&!Object.keys(a.system[k]??{}).length)patch["system."+k]=stock.system[k];for(const i of a.items.filter(x=>["weapon","ability"].includes(x.type)&&isDamage(x)&&!x.system.damageType))await i.update({"system.damageType":G.damageType(i)});await a.update(patch);return;}
 if(a.type!=="character")return;
 const old=a.system.weaponMarks??{},bySpec=new Map();
 for(const [key,marks] of Object.entries(old)){
  if(!Number(marks))continue;
  const w=a.items.find(x=>x.type==="weapon"&&R.slug(x.system.weaponType||x.name)===key);
  const name=G.specializationName(w??{name:key,system:{}})||"Weapon Mastery: "+key.replaceAll("-"," ");
  const parent=w?.system.skill??(/bow|rifle|pistol|sling|throw/i.test(key)?"Ranged Combat":"Melee Combat");
  if(!bySpec.has(name)||bySpec.get(name).marks<marks)bySpec.set(name,{marks,parent});
 }
 for(const [name,{marks,parent}] of bySpec){
  const existing=skillItem(a,name,"specialization");
  if(existing){if(existing.system.marks<marks)await existing.update({"system.marks":R.clamp(marks,0,100)});}
  else await a.createEmbeddedDocuments("Item",[{name,type:"specialization",system:{marks:R.clamp(marks,0,100),parent,attributes:"MIG AGI",description:"Migrated weapon training; one reusable Weapon Point per rank. Roll the governing base Skill."}}]);
 }
 for(const i of a.items.filter(x=>x.type==="weapon"||x.type==="ability")){
  const patch={};if(isDamage(i)&&!i.system.damageType)patch["system.damageType"]=G.damageType(i);
  if(i.type==="ability"&&!i.system.masterySkill&&isDamage(i)){
   const name=i.system.specialization||i.system.parent||i.system.prerequisite;
   if(["Swordsmanship","Archery","Crossbows","Thrown Weapons","Polearms","Heavy Weapons","Daggers","Axes","Blunt Weapons","Shield Combat","Grappling","Unarmed Combat","Striking","Throws","Dual Wielding","Improvised Weapons","Firearms"].includes(name))patch["system.masterySkill"]=name;
   else if(weaponBound(i))patch["system.masterySkill"]="weapon";
  }
  if((patch["system.masterySkill"]||G.techniqueMastery(i))&&i.type==="ability"&&i.system.props?.H)patch["system.props.H"]=0;
  if(Object.keys(patch).length)await i.update(patch);
 }
 await a.update({"system.masteryMigrated":true});
}
export const statsFor=s=>String(s??"").match(/MIG|AGI|END|REA|AWA|PRE/g)??["MIG"];
export const skillItem=(a,n,type)=>a.items.find(i=>!SK.isGeneralCheck(i.name)&&String(i.name).toLowerCase()===String(n).toLowerCase()&&(!type?["skill","specialization"].includes(i.type):i.type===type));
export const broadSkills=()=>catalog.filter(i=>i.type==="skill"&&SK.BASE_SKILLS.includes(i.name)).sort((x,y)=>x.name.localeCompare(y.name));
export const owned=a=>{if(!a?.isOwner&&!game.user.isGM)throw Error("You do not own that actor.")};
export const incapacitated=a=>defeatState(a.system).down;
export const combatFor=a=>game.combat?.started&&game.combat.combatants.some(c=>c.actor?.uuid===a.uuid)?game.combat:null;
export const encounter=a=>combatFor(a)?.id??("scene:"+game.settings.get(ID,"challenge"));
export const roundKey=a=>combatFor(a)?combatFor(a).id+":"+combatFor(a).round:"scene:"+game.settings.get(ID,"challenge");
export const activeTurn=a=>combatFor(a)?.combatant?.actor?.uuid===a.uuid;
// All action-consuming workflows use the same per-actor serialized update.
const actionQueues=new Map(), movementLocks=new Map();
export function movementPending(a){const lock=movementLocks.get(a.uuid);if(!lock)return false;if(lock.until<Date.now()){movementLocks.delete(a.uuid);return false;}return true;}
export function lockMovement(a,id){movementLocks.set(a.uuid,{id,until:Date.now()+15000});}
export function unlockMovement(a,id){if(movementLocks.get(a.uuid)?.id===id)movementLocks.delete(a.uuid);}
export function requireAction(a,n,reaction=false,{movement=false}={}){
 owned(a);if(incapacitated(a))throw Error("Incapacitated: no normal actions.");
 if(!Number.isInteger(n)||n<0||n>3||(!n&&!movement))throw Error("Invalid action cost.");
 if(!combatFor(a))return;
 if(reaction){if(a.system.action.reaction<1)throw Error("No reaction available.");}
 else{if(!activeTurn(a))throw Error("Not this actor's turn.");if(!movement&&movementPending(a))throw Error("Finish moving before using another action.");if(a.system.action.value<n)throw Error("Not enough actions remaining.")}
}
export const actionBusy=a=>actionQueues.has(a.uuid);
export function actionMutation(a,fn){
 const previous=actionQueues.get(a.uuid)??Promise.resolve();
 const next=previous.catch(()=>{}).then(fn);actionQueues.set(a.uuid,next);
 return next.finally(()=>{if(actionQueues.get(a.uuid)===next)actionQueues.delete(a.uuid);});
}
export function actionPatch(a,n,reaction=false,{movement=false}={}){
 if(!combatFor(a))return {};
 if(reaction)return {"system.action.reaction":a.system.action.reaction-1};
 return {"system.action.value":a.system.action.value-n,...(!movement?{"system.stride.key":currentTurnKey(a),"system.stride.rawMoved":strideState(a).rawMoved??0,"system.stride.remaining":0,"system.stride.modeId":"","system.stride.difficult":false}:{})};
}
export async function spend(a,n,reaction=false,{movement=false,patch={},expectedTurn=null}={}){
 return actionMutation(a,async()=>{
  if(expectedTurn!==null&&currentTurnKey(a)!==expectedTurn)throw Error("The turn changed. Start the action again.");
  requireAction(a,n,reaction,{movement});if(!combatFor(a))return null;
  await a.update({...actionPatch(a,n,reaction,{movement}),...patch});
  globalThis.Hooks?.callAll?.("deedforgedActionsChanged",a);
  return reaction?a.system.action.reaction:a.system.action.value;
 });
}
export const actionSummary=(a,n,reaction=false)=>combatFor(a)?(reaction?"1 reaction spent • "+a.system.action.reaction+" reaction remaining":n+" action(s) spent • "+a.system.action.value+"/"+a.system.action.max+" actions remaining"):"Outside combat • no action points spent";
export const actionSummaryHtml=(a,n,reaction=false)=>`<span class="df-resource-mention df-rule-${reaction?"reaction":"actions"}">${esc(actionSummary(a,n,reaction))}</span>`;
// A paid declaration carries an actor-side receipt. The GM verifies it and
// consumes the receipt, not the same actions, when the defender finishes.
function declarePayment(a,i,f){
 return {id:foundry.utils.randomID?.()??globalThis.crypto.randomUUID(),round:roundKey(a),turn:currentTurnKey(a),author:game.user.id,itemId:i.id,actions:f.actions,reaction:f.reaction,used:false,charge:null};
}
function checkedPayment(a,f,author){
 if(!f.payment)return null; // older pending cards still charge at resolution
 const p=a.system.actionPayment;
 if(!combatFor(a)||!p||p.id!==f.payment||p.used||p.round!==f.createdRound||p.turn!==f.createdTurn||p.itemId!==f.itemId||p.actions!==f.actions||p.reaction!==f.reaction||p.author!==author.id||!!p.charge?.id!==!!f.chargeId||f.chargeId&&p.charge.id!==f.chargeId)throw Error("Attack payment is missing, already used, or does not match. GM reconcile the request.");
 owned(a);if(incapacitated(a))throw Error("Incapacitated.");
 if(!f.reaction&&!activeTurn(a))throw Error("Not this actor's turn.");
 return p;
}
function checkDeclaredAction(a,f,author){if(!checkedPayment(a,f,author))requireAction(a,f.actions,f.reaction);}
async function commitDeclaredAction(a,f,author){
 if(!f.payment)return spend(a,f.actions,f.reaction,{expectedTurn:f.createdTurn});
 return actionMutation(a,async()=>{checkedPayment(a,f,author);await a.update({"system.actionPayment.used":true});});
}
export async function award(a,stat,item,actions=1,{meaningful=true,weapon=null,thrown=false,parents=[],extra=[],masteryWeaponId="",governingSkill=null}={}){
 if(!meaningful||!a.system.advance)return [];const breakthroughs=[],up={},updates=new Map();
 if(stat&&R.STATS[stat]){let old=a.system.stats[stat].marks,n=R.mark(old,1,"stat");up["system.stats."+stat+".marks"]=n;if(R.rank(n,"stat")>R.rank(old,"stat"))breakthroughs.push(stat+" → "+R.ATTRIBUTE_DICE[R.rank(n,"stat")]);}
 const add=(i,n)=>{if(!i||!["skill","specialization","ability"].includes(i.type)||!NR.advancementAllowed(a,i))return;updates.set(i.id,{i,n:Math.max(n,updates.get(i.id)?.n??0)})};
 add(item,actions);if(item?.type==="ability"&&item.system.kind!=="bond"){const name=UR.linkedName(item,abilitySkillMap);const linked=governingSkill??(name&&(skillItem(a,name,"skill")??await ensureSkill(a,name)));add(linked,actions);if(linked?.type==="specialization"){const parent=skillItem(a,linked.system.parent,"skill")??await ensureSkill(a,linked.system.parent);add(parent,1);}}for(const i of extra)add(i,1);
 const mastery=weapon?masteryItem(a,weapon,thrown):characterTechnique(a,item)?masteryItem(a,item,false,masteryWeaponId):null;
 if(mastery){add(mastery,actions);let parent=skillItem(a,mastery.system.parent,"skill");if(!parent&&catalog.some(x=>x.type==="skill"&&x.name===mastery.system.parent))parent=await ensureSkill(a,mastery.system.parent);add(parent,actions);}
 if(item?.type==="specialization"){let parent=skillItem(a,item.system.parent,"skill");if(!parent&&catalog.some(x=>x.type==="skill"&&x.name===item.system.parent))parent=await ensureSkill(a,item.system.parent);add(parent,1);}
 const names=new Set([...parents,item?.type==="ability"?null:item?.system.parent,item?.type==="ability"?null:item?.system.specialization].filter(Boolean));
 for(const n of names){
 let i=skillItem(a,n,"specialization")??skillItem(a,n,"skill");
 // Unlisted eligible broad skills remain RP and gain their first parent Mark when used.
 if(!i&&catalog.some(x=>x.type==="skill"&&x.name===n))i=await ensureSkill(a,n);
 add(i,1);
 if(i?.type==="specialization"){let parent=skillItem(a,i.system.parent,"skill");if(!parent&&catalog.some(x=>x.type==="skill"&&x.name===i.system.parent))parent=await ensureSkill(a,i.system.parent);add(parent,1);}
}

 if(Object.keys(up).length)await a.update(up);
 const patches=[];for(const {i,n} of updates.values()){const old=i.system.marks,m=R.mark(old,n);patches.push({_id:i.id,"system.marks":m,...(i.type==="skill"?{"system.training":US.advanceSkillTraining(R.rank(old),R.rank(m),i.system.training)}:{})});if(R.rank(m)>R.rank(old))breakthroughs.push(i.name+" → "+R.RANKS[R.rank(m)]);}
 if(patches.length)await a.updateEmbeddedDocuments("Item",patches);
 if(breakthroughs.length){if(a.isOwner)ui.notifications.info(a.name+" • Breakthrough: "+breakthroughs.join(", "));await chat(a,"BREAKTHROUGH",`<p>${breakthroughs.map(esc).join("<br>")}</p><p>Open the character’s Growth tab to choose available Skill pools, Ability effects, or earned Attribute talents. Marks and automatic progression are already applied; choices are not retroactive.</p>`);}
 return breakthroughs;
}
export async function awardHealth(a,track,{meaningful=true}={}){
 owned(a);if(!["ph","mh"].includes(track))throw Error("Select Physical or Mental Health.");
 if(!meaningful||!a.system.advance)return false;
 const key=encounter(a),history=Array.isArray(a.system.healthLog?.[track])?a.system.healthLog[track]:[];
 const old=a.system.healthMarks?.[track]??0;
 if(history.includes(key)||old>=55)return false;
 const next=R.gainHealthMark(old,a.system[track]);
 const patch={["system.healthMarks."+track]:next.marks,["system.healthLog."+track]:[...history,key]};
 if(next.increase){patch["system."+track+".max"]=next.max;patch["system."+track+".value"]=next.value;}
 await a.update(patch);
 const label=track==="ph"?"Physical Health":"Mental Health";
 await chat(a,next.increase?"BREAKTHROUGH • "+label:label+" Mark",`<p>+1 qualifying hardship Mark • ${next.marks}/${R.THRESHOLDS.health[Math.min(4,R.rank(next.marks,"health")+1)]} cumulative.</p>`+(next.increase?`<p>${R.RANKS[R.rank(next.marks,"health")]} • maximum ${next.max}, remaining ${next.value}. Existing damage remains; zero is not revived.</p>`:""));
 return true;
}
export async function manualHealthMark(a){
 requireGM();owned(a);if(!a.system.advance)throw Error("Enable advancement for this recurring actor first.");
 const f=await form("Qualifying hardship • "+a.name,field("Health track",select("track",[option("ph","Physical Health"),option("mh","Mental Health")]))+
  "<p>Only record a real attempt to withstand physical or mental hardship, even on failure. Taking damage, healing alone, safe repetition or routine actions do not qualify. Each track can earn one Mark per encounter or distinct challenge.</p>","Record 1 Mark");
 if(!f)return;if(!await awardHealth(a,f.track))ui.notifications.info("Already marked this track for the challenge, or at Master.");
}
export function recoveryCapFor(a,i){
 if(!R.healKind(i?.system?.kind))return 2;
 const name=String(i.system.parent||i.system.prerequisite||"");
 const spec=a&&name?skillItem(a,name,"specialization"):null;
 return R.recoveryCap(spec&&!I.traitReason(a,spec)?itemRank(spec):0);
}
export function propertyCount(p){return US.EFFECT_KEYS.reduce((n,k)=>n+(p[k]??0),0)}
export const effectiveAllowed=i=>{let allowed=R.healKind(i.system.kind)?(i.system.allowed.includes("V")?i.system.allowed:i.system.allowed+"V"):String(i.system.allowed).replaceAll("V","");allowed=UR.effectKeys(allowed);return characterTechnique(i.parent,i)?allowed.replaceAll("H",""):allowed;};
export function growthFor(actor,item){return GR.itemGrowth(actor,item,{allowed:item.type==="ability"?effectiveAllowed(item):"",recoveryCap:recoveryCapFor(actor,item)});}
export const talentGrowth=actor=>GR.talentGrowth(actor,attributeTalents);
export const abilityPoints=(a,i)=>AP.fixedEffects(a,i)?0:AP.pointsFor(i);
export const abilityRange=i=>AP.normalAbilityRange(i);
export const passiveConcentration=i=>CO.passiveWard(i);
export async function upgrade(i){
 owned(i.parent??i);if(!NR.advancementAllowed(i.parent,i))throw Error("Legacy Trait locks advancement.");if(i.type==="specialization")throw Error("Specialization rank points refresh with each use; no dice upgrade is purchased.");if(["skill","specialization"].includes(i.type)){const {pending,choices}=growthFor(i.parent,i);if(!pending)throw Error("No unspent Skill rank.");const f=await form("Choose Skill pool • "+i.name,field("Final dice pool",select("pool",choices.map(p=>option(p.size+":"+p.count,p.label)))),"Save pool");if(f){const [size,count]=f.pool.split(":").map(Number);return NR.chooseSkillPool(i,size,count);}return;}if(i.system.kind==="bond")throw Error("Bond ranks track the relationship; companion upgrades are on the Companions tab.");
 if(AP.fixedEffects(i.parent,i))throw Error("Fixed creature effects are edited by the GM.");
 const opts={allowed:effectiveAllowed(i),recoveryCap:recoveryCapFor(i.parent,i),mastery:characterTechnique(i.parent,i)},preset=AP.preset(i.parent,i,opts);
 const f=await form("Default Ability Points • "+i.name,"<p>Save a default allocation of up to "+AP.pointsFor(i)+" points. You can redistribute these for every activation.</p>"+AP.KEYS.filter(k=>opts.allowed.includes(k)).map(k=>field(R.PROPS[k],number("ap_"+k,preset[k],0,k==="V"?opts.recoveryCap:4))).join(""),"Save preset");
 if(!f)return;const allocation=Object.fromEntries(AP.KEYS.map(k=>[k,Number(f["ap_"+k]??0)]));await i.update({"system.props":UR.effects(AP.validateAllocation(i.parent,i,allocation,opts))});
}
export function poolFor(a,stat,i,p=null,{skill=null,bonus=0,steps={},specialization=null}={}){
 const selected=i?.type==="ability"?UR.abilitySkill(a,i,skill,abilitySkillMap):skill;
 I.assertTraitAccess(a,selected??i);
 I.assertTraitAccess(a,UR.skillState(a,i,selected,abilitySkillMap).skill);
 return UR.checkPool(a,stat,i,{skill:selected,steps,gear:!bonus?G.gearStep(a,stat,selected??(i?.type==="specialization"?i:null),i):null,bonus,map:abilitySkillMap,specialization});
}
export const checkSkillRank=(i,skill,a=null)=>a?UR.skillState(a,i,skill,abilitySkillMap).rank:itemRank(skill??i??{system:{marks:0}});
export const quickRangeFor=(a,i,skill=null,thrown=false)=>G.rangeThreshold(checkSkillRank(i,skill??(i?.type==="weapon"?weaponSkill(a,i,thrown):null),a));
export const minimumFor=(a,i,skill,distances,thrown=false,base=i?.system?.cost??1)=>Math.max(base,Math.max(...(distances??[]))>quickRangeFor(a,i,skill,thrown)?2:1);
const isDamage=i=>["physical","mental"].includes(i?.system?.kind);
const isRangedMode=(i,thrown)=>thrown||T.isRangedWeapon(i);
const martialOpts=(a,i,weaponId="")=>{const opts=apOpts(a,i);return {abilityRank:AP.pointsFor(i),weaponRank:weaponH(a,i,false,weaponId),allowed:opts.allowed,recoveryCap:opts.recoveryCap};};
const abilityAllocation=(a,i,input=null,weaponId="")=>{const opts=apOpts(a,i);if(characterTechnique(a,i)){const m=martialOpts(a,i,weaponId);return input===null?WP.techniquePreset({...m,preset:AP.preset(a,i,opts)}):WP.techniqueAllocation({...m,input});}return input===null?AP.preset(a,i,opts):AP.validateAllocation(a,i,input,opts);};
export function rollBoostPlan(a,i,{stat,skill=null,thrown=false,boosts=[],actions=1,minimum=1,reaction=false,weaponId="",charged=false,allocation=null}){
 const ability=i?.type==="ability",weapon=i?.type==="weapon",mastery=ability&&characterTechnique(a,i),fixedWeapon=weapon&&WP.fixed(a,i);
 const wp=weapon&&!fixedWeapon?WP.properties(i,thrown):{};
 const allowed=ability?["T","S","N",...US.EFFECT_KEYS.filter(k=>effectiveAllowed(i).includes(k)),...(mastery?["H"]:[])]:["T","S","N",...(weapon?(fixedWeapon?[...(isDamage(i)?["H"]:[]),...(isRangedMode(i,thrown)?["R"]:[])]:Object.keys(wp)):[])];
 const ar=actorRank(a,stat),st=UR.skillState(a,i,skill,abilitySkillMap),ranks={T:ar>4?ar-4:ar,S:US.readSkillTraining(st.rank,st.training).size};
 let p=null,base=null;
 if(ability){if(AP.fixedEffects(a,i)&&allocation!==null)throw Error("Fixed creature effects cannot be reallocated.");base=abilityAllocation(a,i,allocation,weaponId);if(mastery)ranks.H=base.H;}
 else if(weapon){if(fixedWeapon){if(allocation!==null)throw Error("Fixed creature weapon effects cannot be reallocated.");ranks.H=weaponH(a,i,thrown);}else {base=allocation??WP.preset(i,weaponPoints(a,i,thrown),thrown);WP.validate(i,weaponPoints(a,i,thrown),base,{thrown});ranks.H=base.H??0;}}
 const steps=R.actionBoosts(boosts,{minimum,actions,reaction,allowed,ranks,charged});
 if(ability){const props=boosts.filter(k=>!["T","S","N"].includes(k)&&(!mastery||k!=="H"));const abilityBase=mastery?{...base,H:0}:base;
  p=R.amplify(UR.effects(abilityBase),props,effectiveAllowed(i),minimum+props.length,minimum,isDamage(i),recoveryCapFor(a,i),charged);
  if(mastery)p.H=base.H+(steps.H??0);
 }else if(weapon)p=fixedWeapon?{...R.emptyProps(),H:weaponH(a,i,thrown)+(steps.H??0),R:steps.R??0}:WP.validate(i,weaponPoints(a,i,thrown),base,{thrown,boosts});
 return {p,steps};
}
export function specializationFields(){
 return '<div class="df-boosts"><h3>Specialization Points</h3><p>Only for a selected nonweapon specialization: one reusable point per earned rank. Spend only on Skill dice, never the Attribute die. Automatic spends legal points on Skill size, then quantity. Manual lets you choose (unused points are fine).</p>'+field("Allocation",select("specMode",[option("auto","Automatic",true),option("manual","Manual")]))+SP.KEYS.map(k=>field(R.BOOST_NAMES[k],number("sp_"+k,0,0,4))).join("")+'</div>';
}
export function specializationChoice(f,item){
 if(Number(f.sp_T??0)!==0)throw Error("Specialization Points cannot boost the Attribute die.");
 if(f.specMode!=="manual")return null;
 const allocation=Object.fromEntries(SP.KEYS.map(k=>[k,Number(f["sp_"+k]??0)]));
 if(!SP.isSkillSpecialization(item)&&Object.values(allocation).some(n=>n!==0))throw Error("Choose a nonweapon specialization before spending Specialization Points.");
 return allocation;
}
const BOOST_HELP={T:"Step up the attribute die",S:"Step up all Skill dice",N:"Add one die to the Skill pool",C:"Step up the companion die",P:"Step up the power die",Q:"Add a power die (Q ≤ P)",R:"+5 ft. normal range",A:"Buy one 5-ft area square",D:"+1 duration",H:"+1 Harm on a hit",V:"+1 recovery on success (base 2 / specialty 3 / mastery 4)"};
export function boostFields(keys,slots=2,{minimum=1}={}){
 if(!slots||!keys.length)return '<div class="df-boosts"><b>No extra actions available for boosts.</b></div>';
 return '<div class="df-boosts"><h3>Spend extra actions for Effort</h3><p>Each choice costs 1 extra action. Effort lasts for this roll only. Required range actions do not buy boosts.</p>'+
 Array.from({length:slots},(_,j)=>field("Extra action "+(j+1),select("boost"+j,[option("","No boost",true),...keys.map(k=>option(k,BOOST_HELP[k]??R.BOOST_NAMES[k],false,{tone:k==="H"?"physical":k==="R"?"movement":"power"}))]))).join("")+'</div>';
}
export const boostSelection=f=>[f.boost0,f.boost1].filter(Boolean);
export const describeBoosts=boosts=>boosts?.length?"<p><b>Temporary Effort:</b> "+boosts.map(k=>esc(R.BOOST_NAMES[k]??k)).join(" · ")+"</p>":"";
export function penalty(a,stat,track){
 const health=a.system[track];let n=R.injury(health.value,health.max);if(!Number.isFinite(n))throw Error("Incapacitated.");
 return n+CN.impairment(a.system.conditions,track);
}
export async function pickDice(pool,n,title="Retain dice",{optional=false}={}){
 const count=R.retainedCount(pool,n);if(count===pool.length&&!optional)return pool;
 const defaults=R.defaultRetain(pool,n);
 const f=await form(title,`<p>Required removals: ${pool.length-count}. Keep 1–${count} dice; uncheck more for a situational penalty.</p>`+pool.map((d,i)=>check("d"+i,d.label+" • "+R.dieLabel(d),defaults.includes(i))).join(""),"Roll selected dice");
 if(!f)return null;return R.retain(pool,pool.map((d,i)=>i).filter(i=>f["d"+i]),n);
}
// One fresh Foundry digital Roll per die. No seeded or cached face values,
// no manual entry, and never force a maximum or minimum result.
export async function rollPool(pool){const rolls=[],dice=[];for(const d of pool){
 if(![4,6,8,10].includes(d.sides))throw Error("Unsupported Deedforged die.");
 const r=await new foundry.dice.Roll("1d"+d.sides).evaluate({allowInteractive:false,maximize:false,minimize:false});
 if(!Number.isInteger(r.total)||r.total<1||r.total>d.sides)throw Error("Foundry returned an invalid die result.");
 rolls.push(r);dice.push({...d,value:r.total});
 }return {rolls,dice}}
export function criticalMessage(res){
 if(res.critical)return "Critical success! +"+res.criticalBonus+" Critical Boost(s); "+res.normalSuccesses+" successful dice after modifiers. Natural matching groups: "+(res.matchGroups??res.matches).map(m=>m.count+" × "+m.face+" (+"+m.boost+" each → "+m.adjusted+(m.qualifies?", qualifies":", below CR")+")").join(", ")+".";
 if(res.matchGroups?.length)return "Natural matching dice gained a modifier but did not reach CR: "+res.matchGroups.map(m=>m.count+" × "+m.face+" (+"+m.boost+" each → "+m.adjusted+")").join(", ")+". No Critical Boosts.";
 const faces=res.faces??[],counts=new Map();
 for(const d of faces)counts.set(d.value,(counts.get(d.value)??0)+1);
 if([...counts.values()].some(n=>n>=2))return "Matching faces did not qualify. A critical needs two retained trained dice; Raw Potential and Equipment d4 cannot trigger it.";
 return "";
}
export const showDice=(res,{critical=true}={})=>`<div class="df-dice">${res.faces.map(d=>`<span title="${esc(d.label)} • threshold ${d.threshold}${d.matchAdjustment?" • natural match +"+d.matchAdjustment:""}" class="df-die ${(d.success||d.forcedCritical)?"yes":d.near?"near":""}">${R.dieLabel(d)}<b>${d.value}${d.rpAdjustment||d.modifier||d.criticalBoost?" → "+d.adjusted:""}</b></span>`).join("")}</div><p><b>${esc(res.outcome)}</b> • ${res.successes} full • CR ${res.cr}</p>${critical&&criticalMessage(res)?`<p class="${res.critical?"df-critical-result":"df-critical-note"}">${esc(criticalMessage(res))}${res.critical?" No direct Harm or Recovery bonus.":""}</p>`:""}`;
export function announceCritical(res,name="Check"){
 if(res.critical)globalThis.ui?.notifications?.info?.(name+" — "+criticalMessage(res));
}

export async function getSkill(a,name){return skillItem(a,name,"skill")??skillItem(a,name,"specialization")??null}
export async function ensureSkill(a,name){if(SK.isGeneralCheck(name)||!String(name??"").trim())return null;return withAcquisitionLock(a,"skill",name,async()=>{let i=skillItem(a,name,"skill");if(i)return i;await loadCatalog();i=skillItem(a,name,"skill");if(i)return i;const data=catalog.find(c=>c.type==="skill"&&c.name===name)??{name,type:"skill",system:{attributes:"MIG"}};[i]=await a.createEmbeddedDocuments("Item",[foundry.utils.deepClone(data)]);return i})}
const statOptions=(defaultStat,attrs=Object.keys(R.STATS))=>attrs.map(k=>option(k,R.STATS[k]+" ("+k+")",k===defaultStat,{group:["MIG","AGI","END"].includes(k)?"Physical attributes":"Mental attributes"}));
const trackOption=stat=>select("track",[option("ph","Physical",["MIG","AGI","END"].includes(stat)),option("mh","Mental",["REA","AWA","PRE"].includes(stat)),option("auto","By chosen attribute")]);
const hasTag=(i,tag)=>String(i?.system?.tags??"").toLowerCase().split(/[,;\s]+/).includes(tag);
const bow=i=>i?.type==="weapon"&&(hasTag(i,"long-range")||/bow|crossbow/i.test(i.system.weaponType||i.name));
const weaponBound=i=>i?.type==="ability"&&(hasTag(i,"weapon-range")||i.system.prerequisite==="Ranged Combat"||(i.system.catalog||i.name)==="Pinning Shot");
const boundWeapons=a=>a.items.filter(w=>w.type==="weapon"&&w.system.equipped&&T.isRangedWeapon(w));
const masteryWeapons=a=>a.items.filter(w=>w.type==="weapon"&&w.system.equipped&&!T.isRangedWeapon(w)&&(!w.system.exceptional||a.system.activeExceptional===w.id));
const preferredMasteryWeapon=a=>masteryWeapons(a).sort((x,y)=>weaponH(a,y)-weaponH(a,x)||Number(x.name==="Unarmed")-Number(y.name==="Unarmed"))[0];
const preferredBoundWeapon=a=>boundWeapons(a).find(w=>!hasTag(w,"reload")||w.system.loaded)??boundWeapons(a)[0];
export function rangeProfile(a,i,f,p=null){
 const s=i.system, bound=weaponBound(i), w=bound?a.items.get(f.weaponId):i;
 if(w?.system.exceptional&&a.system.activeExceptional!==w.id)throw Error("Select this exceptional weapon first.");
 if(bound&&(!w||!boundWeapons(a).some(x=>x.id===w.id)))throw Error("Equip and choose a suitable ranged weapon for this technique.");
 const normal=(f.thrown?s.thrownRange:bound?w.system.baseRange??5:AP.normalAbilityRange(w))+5*(p?.R??0);
 const ranged=!!f.thrown||bound||T.isRangedWeapon(w)||hasTag(i,"ranged")||/projectile|throw|sling|voice/i.test(s.rangeText??"")||(!/reach/i.test((s.tags??"")+" "+(s.rangeText??""))&&i.type==="ability"&&(s.baseRange??5)>5);
 return {normal,ranged:R.supportKind(s.kind)?hasTag(i,"ranged"):ranged,longRange:bow(w)||hasTag(i,"long-range"),pointBlank:hasTag(i,"point-blank"),weapon:w};
}
export function usesWeaponRange(i){return weaponBound(i)}
const activeCombatant=a=>activeTurn(a)?combatFor(a)?.combatant:null;
export function measureDistance(a,t){
 try{const source=T.sourceToken(a,{combatant:activeCombatant(a)});return source?T.distanceBetween(source,t.token):null;}catch{return null;}
}
export function targetingSnapshot(a,i,targets=targetDocs()){
 return T.snapshot(a,targets,{combatant:activeCombatant(a),opposed:!!i&&!R.supportKind(i.system.kind)&&["physical","mental","control"].includes(i.system.kind),self:!!i?.system.self});
}
const details=(label,content)=>'<details class="df-advanced"><summary>'+esc(label)+'</summary>'+content+'</details>';
const distanceInput=(name,value,readOnly=false)=>'<input type="number" name="'+name+'" value="'+(value??"")+'" min="0" max="10000" step="any" '+(readOnly?"readonly ":"")+'aria-label="Distance in feet">';
const snapshotMetadata=(snap,mode)=>({...snap,mode});
export function areaCells(targets){return targets.map(t=>{const doc=t.token??t;const off=doc.getOccupiedGridSpaceOffsets?.()?.[0];if(off&&[off.i,off.j].every(Number.isFinite))return "cell:"+off.i+":"+off.j+":"+(off.k??doc.elevation??0);return String(t.uuid??doc.uuid);});}
const planFootprint=(i,p,shape,cells)=>i.type==="weapon"?WP.footprint({points:p?.A??0,shape,cells}):AP.areaPlan({points:p?.A??0,innate:!!i?.system?.area,shape,cells});
const areaFor=(i,p,shape,targets)=>planFootprint(i,p,shape,areaCells(targets));
const apOpts=(a,i)=>({allowed:effectiveAllowed(i),recoveryCap:recoveryCapFor(a,i),mastery:characterTechnique(a,i)});
function buildCheckIntent(a,i,f,context){
 const {attack,base,reaction,distanceCheck,declaredTargets,ability,weapon,snapshot,charged}=context,s=i?.system??{};
 const gm=!!game.user.isGM,override=gm&&!!f.rangeOverride;
 const manual=distanceCheck&&!s.self&&(override||!declaredTargets.length||snapshot.distances.some(d=>d===null));
 const distances=distanceCheck?Array.from({length:Math.max(1,declaredTargets.length)},(_,j)=>{
  if(s.self)return 0;
  if(!override&&snapshot.distances[j]!=null)return snapshot.distances[j];
  const raw=f["distance"+j];
  if(raw==null||String(raw).trim()==="")throw Error("Enter the missing distance in feet (GM confirms manual distance).");
  const d=Number(raw);if(!Number.isFinite(d)||d<0||d>10000)throw Error("Enter a valid distance in feet.");return d;
 }):[s.self?0:5];
 const engaged=s.self?false:distanceCheck?(override||snapshot.engaged===null?!!f.engaged:snapshot.engaged):false;
 const attackMode=["auto","melee","thrown"].includes(f.attackMode)?f.attackMode:f.thrown?"thrown":"auto";
 const thrown=weapon&&T.chooseThrown(i,distances,attackMode);
 const boosts=charged?[...charged.boosts]:boostSelection(f);
 let allocation=null;
 let stat=charged?charged.stat:thrown?"AGI":f.stat,skill=a.items.get(charged?charged.skillId:f.skill),range=s.baseRange??5;
 if(weapon&&!thrown&&!statsFor(s.attributes).includes(stat))stat=statsFor(s.attributes)[0];
 if(weapon&&!thrown&&!s.creatureBasic&&s.skill&&skill&&skill.name!==s.skill&&skill.system.parent!==s.skill)skill=null;
 if(weapon&&!s.creatureBasic)skill=weaponSkill(a,i,thrown,thrown?null:skill);
 if(ability)skill=UR.abilitySkill(a,i,skill,abilitySkillMap);
 if(!ability&&!weapon&&i)skill=i;
 I.assertTraitAccess(a,skill);
 const minimum=distanceCheck?minimumFor(a,i,skill,distances,thrown,base):base;
 // No duplicate "actions spent" choice for attacks or powers: one extra
 // action is bought per selected boost; the distance tax never buys a boost.
 const actions=reaction?1:minimum+boosts.length;
 if(charged&&minimum>charged.minimum)throw Error("The accumulated Effort did not pay the longer range action cost. Choose a closer target.");
 if(!charged&&combatFor(a)&&!reaction&&actions>a.system.action.value)throw Error("This attack needs "+actions+" actions; only "+a.system.action.value+" remain.");
 if(reaction&&minimum>1)throw Error("Reaction attack exceeds one-action reach.");
 if(actions>(charged?5:3))throw Error("This activation exceeds three actions. Remove an extra boost.");
 const track=f.track&&f.track!=="auto"?f.track:["MIG","AGI","END"].includes(stat)?"ph":"mh";
 const weaponId=charged?charged.weaponId:weaponBound(i)?(f.weaponId||preferredBoundWeapon(a)?.id||""):G.techniqueMastery(i)==="weapon"?(f.weaponId||preferredMasteryWeapon(a)?.id||""):"";
 if(ability&&!AP.fixedEffects(a,i)){const preset=abilityAllocation(a,i,null,weaponId);allocation=charged?charged.allocation??null:abilityAllocation(a,i,Object.fromEntries(AP.KEYS.map(k=>[k,Number(f["ap_"+k]??preset[k]??0)])),weaponId);}
 if(weapon&&!WP.fixed(a,i)){const preset=WP.preset(i,weaponPoints(a,i,thrown),thrown);allocation=Object.fromEntries(WP.KEYS.map(k=>[k,Number(f["wp_"+k]??preset[k]??0)]));}
 const rangeInput={distances,engaged,weaponId,thrown};
 const {p,steps}=rollBoostPlan(a,i,{stat,skill,thrown,boosts,actions,minimum,reaction,weaponId,charged:!!charged,allocation});
 const specialization=specializationChoice(f,UR.selectedSpecialization(a,i,skill,abilitySkillMap));
 poolFor(a,stat,i,p,{skill,steps,specialization});
 const areaShape=attack&&(ability||weapon)?areaFor(i,p,String(f.areaShape??""),declaredTargets).shape:"";
 let rangeCR=0,penalties=[],attackType="";
 if(i&&(ability||weapon)){
  const profile=rangeProfile(a,i,rangeInput,p);range=profile.normal;if(weapon&&p.A&&distances.some(d=>d>range))throw Error("Weapon sweep/scatter must stay within listed enhanced range/reach.");
  const plan=R.rangePlan({...profile,base,distances,actions:charged?minimum:actions,reaction,engaged,quickRange:quickRangeFor(a,i,skill,thrown)});
  if(hasTag(profile.weapon,"reload")&&!profile.weapon.system.loaded)throw Error("Reload before firing.");
  rangeCR=plan.penalties[0];penalties=plan.penalties;
  attackType=T.attackLabel({item:i,thrown,ranged:profile.ranged,normal:range,support:R.supportKind(s.kind)});
 }
 const cr=R.clamp(f.cr,1,99);
 const mode=override?"gm-override":manual?"manual":"automatic";
 return {...rangeInput,allocation,specialization,areaShape,...(charged?{chargeId:charged.id}:{}),startingCharge:!charged&&!!f.startCharge,talentId:gm&&!attack&&!ability&&!combatFor(a)?String(f.talent??""):"",rangeCR,rangePenalties:penalties,attackType,steps,itemId:i?.id??"",skillId:skill?.id??"",skillName:weapon?(s.creatureBasic?s.skill:weaponCombatName(i,thrown)):String(f.skill??"").startsWith("base:")?String(f.skill).slice(5):skill?.name??"",stat,track,actions,reaction,p,boosts,range,cr,meaningful:!!f.meaningful,agiFree:!!f.agiFree,agile:!!f.agile,visual:!!f.visual,adjustDice:!!f.adjustDice,healthMark:["ph","mh"].includes(f.healthMark)?f.healthMark:"",...(distanceCheck?{targeting:snapshotMetadata(snapshot,mode)}:{})};
}
export function describeTargeting(f,names=[]){
 const distance=(f.distances??[]).map((d,j)=>(names[j]?names[j]+": ":"")+d+" ft. (+"+(f.rangePenalties?.[j]??0)+" CR)").join(" · ");
 return [f.attackType, "Normal "+f.range+" ft.",distance,f.chargeId?"Previously paid Effort":f.reaction?"1 reaction":f.actions+" action(s)"].filter(Boolean).join(" • ");
}
function liveCheckPreview(root,a,i,context){
 const formEl=root?.querySelector?.("form")??root?.closest?.("form"),out=root?.querySelector?.("[data-df-check-preview]");
 if(!formEl||!out)return;
 const refresh=()=>{
  const override=!!game.user.isGM&&!!formEl.querySelector('[name="rangeOverride"]')?.checked;
  for(let j=0;j<context.snapshot.distances.length;j++){
   const input=formEl.querySelector('[name="distance'+j+'"]');
   if(input&&context.snapshot.distances[j]!=null){input.readOnly=!override;if(!override)input.value=context.snapshot.distances[j];}
  }
  const engage=formEl.querySelector('[name="engaged"]');if(engage&&context.snapshot.engaged!==null){engage.disabled=!override;if(!override)engage.checked=context.snapshot.engaged;}
  // Reset disabled choices before reading, so a previous selection is never silently dropped.
  const boostInputs=[...formEl.querySelectorAll('input[name="boost0"],input[name="boost1"]')];
  for(const input of boostInputs)input.disabled=false;
  const f=Object.fromEntries(new FormData(formEl));
  try{
   // Preview candidate action budgets and property limits without touching actor data.
   for(const input of boostInputs){
    if(input.checked||!input.value)continue;
    try{buildCheckIntent(a,i,{...f,[input.name]:input.value},context);}catch{input.disabled=true;}
   }
   const check=buildCheckIntent(a,i,f,context),skill=a.items.get(check.skillId)??(!i?null:context.ability||context.weapon?null:i);
   const pool=poolFor(a,check.stat,i,check.p,{skill,steps:check.steps,specialization:check.specialization}),removed=penalty(a,check.stat,check.track,check.agiFree);
   const mode=context.distanceCheck?describeTargeting(check,context.declaredTargets.map(t=>t.actor.name)):check.reaction?"1 reaction":check.actions+" action(s)";
   const cr=check.rangePenalties?.length?" • CR "+check.rangePenalties.map(n=>check.cr+n).join(" / ")+" before defense":"";
   const available=combatFor(a)?a.system.action.value:3,after=check.chargeId?" • previously paid Effort":check.reaction?"":" • "+(available-check.actions)+" actions left"+(combatFor(a)?"":" in check budget");
   out.textContent=mode+" • "+R.STATS[check.stat]+" + "+(check.thrown?"Ranged Combat":pool.slice(1).map(d=>d.label).join(", "))+" • "+pool.map(d=>R.dieLabel(d)).join(" + ")+(removed?" • remove "+Math.min(pool.length-1,removed)+" die/dice":"")+cr+after+(i&&isDamage(i)?" • up to "+(1+(check.p?.H??0))+" Harm before armor":"");
   out.dataset.state="ready";
  }catch(e){out.textContent=e.message;out.dataset.state="warning";}
 };
 formEl.addEventListener("input",refresh);formEl.addEventListener("change",refresh);refresh();
}
export async function configureCheck(a,i=null,{attack=false,stat:preferredStat=null,cr:preferredCR=3,skill:preferredSkill="",charged=null}={}){
 I.assertTraitAccess(a,i);
 if(i&&!G.formAvailable(a,i))throw Error("This item or ability is not available in your current form.");
 if(CN.blockedWeapon(a,i))throw Error("Disarmed: use Interact to recover your held weapon, or use an unarmed attack.");
 const s=i?.system??{},ability=i?.type==="ability",weapon=i?.type==="weapon",reaction=!!s.reaction,base=ability||weapon?s.cost??1:1;
 if(charged){if(!activeTurn(a)||incapacitated(a))throw Error("Release on your own turn while able to act.");}else requireAction(a,base,reaction);
 const remaining=combatFor(a)?a.system.action.value:3;
 const distanceCheck=attack||ability&&!reaction&&!s.self;
 const declaredTargets=distanceCheck?(s.self?[{uuid:a.uuid,actor:a}]:targetDocs()):[];
 if(attack&&!declaredTargets.length)throw Error("Target a token first, or choose a self-target power.");
 const snapshot=distanceCheck?targetingSnapshot(a,i,declaredTargets):{sourceUuid:null,sourceName:"",targetIds:[],distances:[],engaged:null};
 const context={attack,base,reaction,distanceCheck,declaredTargets,ability,weapon,snapshot,charged};
 const autoThrow=weapon&&T.chooseThrown(i,snapshot.distances,"auto");
 const defaultStat=charged?charged.stat:autoThrow?"AGI":preferredStat&&R.STATS[preferredStat]?preferredStat:statsFor(s.attributes)[0];
 const skillList=a.items.filter(x=>["skill","specialization"].includes(x.type)&&!SK.isGeneralCheck(x.name)&&!WP.isWeaponSpecialization(x)&&!I.traitReason(a,x)).sort((x,y)=>x.name.localeCompare(y.name));
 const link=ability?UR.linkedName(i,abilitySkillMap):"";if(ability&&!link)throw Error("Assign a governing Skill before use.");
 const opts=skillList.filter(x=>ability?(x.name===link||!WP.combatSkill(link)&&x.system.parent===link):!weapon||x.type==="skill"&&(x.name===weaponCombatName(i)||s.thrownRange&&x.name==="Ranged Combat")).map(x=>option(x.id,x.name+" • "+(SP.isSkillSpecialization(x)?SP.pointsFor(x)+" Specialization Points":US.skillDice(itemRank(x),x.system.training).map(d=>R.dieLabel(d)).join(" + ")),x.name===(autoThrow?"Ranged Combat":preferredSkill||link||(weapon?weaponCombatName(i):s.skill)),{group:x.type==="specialization"?"Specializations":"Skills",tone:"skills"}));
 const props=ability?["T","S","N",...US.EFFECT_KEYS.filter(k=>effectiveAllowed(i).includes(k)),...(characterTechnique(a,i)?["H"]:[])]:["T","S","N",...(weapon?[...new Set([...Object.keys(WP.properties(i,false)),...(s.thrownRange?Object.keys(WP.properties(i,true)):[])])]:[])];
 let controls=(combatFor(a)?'<p class="df-help"><b>'+remaining+'/'+a.system.action.max+' actions remaining</b> • '+a.system.action.reaction+' reaction remaining.</p>':"");
 if(distanceCheck){
  const title=s.self?"Self target":snapshot.sourceUuid?"Measured from "+snapshot.sourceName:"No placed attacking token";
  controls+='<div class="df-targeting"><b>'+esc(title)+'</b>';
  if(declaredTargets.length)for(let j=0;j<declaredTargets.length;j++)controls+=field("Target: "+declaredTargets[j].actor.name+" (ft.)",distanceInput("distance"+j,snapshot.distances[j],snapshot.distances[j]!=null));
  else controls+=field("Distance to effect (ft.)",distanceInput("distance0",null));
  controls+='<small>'+(!declaredTargets.length||snapshot.distances.some(d=>d===null)?"Unmeasured distances must be entered and GM-confirmed.":"Measured distances are locked when the attack is rolled.")+'</small>';
  if(snapshot.engaged!==null)controls+='<p class="df-help">Nearby hostile threat: <b>'+(snapshot.engaged?"Detected within 5 ft.":"None detected")+'</b>. Token dispositions identify opponents; hidden or neutral bystanders need GM review.</p>';
  controls+='</div>';
 }
 const attrs=attack||ability?[...new Set([...statsFor(s.attributes),...(weapon&&s.thrownRange?["AGI"]:[])])]:Object.keys(R.STATS);
 controls+=(charged?'<p><b>Locked Attribute:</b> '+esc(R.STATS[charged.stat])+'</p>':field("Attribute",select("stat",statOptions(defaultStat,attrs))))+field("Base CR",number("cr",R.clamp(preferredCR,1,99),1,99));
 if(charged)controls+='<p><b>Locked Skill:</b> '+esc(a.items.get(charged.skillId)?.name??link)+'</p>';
 else if(!i||ability||weapon&&!s.creatureBasic)controls+=field(weapon||ability&&WP.combatSkill(link)?"Governing combat Skill":"Skill / specialization",select("skill",[option("",ability?link+" (RP if unlearned)":weapon?weaponCombatName(i,autoThrow)+" (RP if unlearned)":"Untrained / RP",false,{group:"Untrained"}),...opts,...(!weapon&&!ability?broadSkills().filter(x=>!skillList.some(y=>y.name===x.name)).map(x=>option("base:"+x.name,x.name+" • RP",x.name===preferredSkill,{group:"Untrained base skills",tone:"skills"})):[])]));
 if(!weapon&&(SP.isSkillSpecialization(i)||skillList.some(x=>SP.isSkillSpecialization(x)&&(!ability||x.system.parent===link&&!WP.combatSkill(link)))))controls+=specializationFields();
 if(charged&&charged.weaponId)controls+='<p><b>Locked weapon:</b> '+esc(a.items.get(charged.weaponId)?.name??"Unavailable")+'</p>';
 else if(!charged&&weaponBound(i))controls+=field("Equipped ranged weapon",select("weaponId",boundWeapons(a).map(w=>option(w.id,w.name+(hasTag(w,"reload")&&!w.system.loaded?" (unloaded)":""),w.id===preferredBoundWeapon(a)?.id))));
 else if(!charged&&G.techniqueMastery(i)==="weapon")controls+=field("Weapon for mastery",select("weaponId",masteryWeapons(a).map(w=>option(w.id,w.name+" • "+weaponPoints(a,w)+" Weapon Points",w.id===preferredMasteryWeapon(a)?.id))));
 
 if(ability&&!AP.fixedEffects(a,i)&&!charged&&(AP.pointsFor(i)>0||characterTechnique(a,i))){
  const opts=apOpts(a,i),selectedWeapon=weaponBound(i)?preferredBoundWeapon(a)?.id??"":preferredMasteryWeapon(a)?.id??"",preset=abilityAllocation(a,i,null,selectedWeapon);
  controls+='<div class="df-boosts"><h3>'+ (characterTechnique(a,i)?'Shared martial budget • '+Math.max(AP.pointsFor(i),weaponH(a,i,false,selectedWeapon)):'Ability Points • '+AP.pointsFor(i))+'</h3><p>Choose effect points for this use. '+(characterTechnique(a,i)?'Use Ability Points for legal technique effects and Weapon Points for Harm; total cannot exceed the larger rank. ':'')+'They refresh after each activation.</p>'+AP.KEYS.filter(k=>opts.allowed.includes(k)||characterTechnique(a,i)&&k==="H").map(k=>field(R.PROPS[k],number("ap_"+k,preset[k],0,k==="V"?opts.recoveryCap:4))).join("")+'</div>';
 }
 if(weapon&&!WP.fixed(a,i)){
  const points=weaponPoints(a,i,autoThrow),preset=WP.preset(i,points,autoThrow),caps={...WP.properties(i,false),...(s.thrownRange?WP.properties(i,true):{})};
  controls+='<div class="df-boosts"><h3>Weapon Points • '+points+'</h3><p>Reusable specialization rank points. Attack mode determines legal properties; unused points are fine. Melee reach is capped at one point.</p>'+WP.KEYS.filter(k=>Object.hasOwn(caps,k)).map(k=>field(k==="R"&&s.thrownRange?"Range / eligible reach (+5 ft.)":WP.propertyName(k,i,autoThrow),number("wp_"+k,preset[k],0,caps[k]))).join("")+'</div>';
 }
 if(attack&&ability&&(s.area||effectiveAllowed(i).includes("A")))controls+=field("Area shape",select("areaShape",[option("","Automatic: single / custom / innate",true),option("custom","Custom 5-ft squares (1 point each)"),option("cone","15-ft cone (4 points)"),option("burst","20-ft-diameter burst (4 points)")]));
 if(weapon||ability)controls+='<p class="df-help"><b>Automatic cost:</b> normal item cost; at least 2 actions beyond 20 ft. + 5 ft. per relevant Skill rank. Each selected boost adds one action. Ranged attacks beyond normal range add +1 CR per 5 ft.</p>';
 if(charged)controls+='<p class="df-help"><b>Accumulated Effort:</b> '+esc(charged.boosts.map(k=>R.BOOST_NAMES[k]).join(" · ")||"Base ability")+' • release uses no additional actions. Attribute, Skill and Effort are locked; choose current targets and CR.</p>';
 else if(!reaction)controls+=boostFields(props,Math.max(0,Math.min(2,remaining-base,3-base)),{minimum:base});
 else controls+='<p class="df-help">Reaction only: normal actions cannot buy boosts.</p>';
 let advanced="";
 if(weapon&&s.thrownRange)advanced+=field("Attack mode",select("attackMode",[option("auto","Automatic • melee within reach, otherwise throw",true),option("melee","Melee only"),option("thrown","Throw • Agility + Ranged Combat")]));
 if(distanceCheck&&!s.self){
  if(game.user.isGM)advanced+=check("rangeOverride","GM override measured distances or engagement (rules still apply)");
  if(game.user.isGM||snapshot.engaged===null)advanced+=check("engaged","Hostile within 5 ft. (GM adjudication)",snapshot.engaged===true);
 }

 if(!attack&&!ability&&!combatFor(a)&&game.user.isGM){const talents=a.items.filter(x=>x.type==="attributeTalent"&&!I.traitReason(a,x));if(talents.length)controls+=field("GM-approved mundane Attribute talent",select("talent",[option("","None"),...talents.map(t=>option(t.id,t.name+" • "+t.system.talentScope))]));}
 if(!attack)advanced+=field("Injury track",select("track",[option("auto","By chosen attribute"),option("ph","Physical"),option("mh","Mental")]))+
 field("GM-approved hardship advancement",select("healthMark",[option("","None (normal check)"),option("ph","PH • resist physical hardship"),option("mh","MH • resist mental hardship")]))+
 '<p class="df-help">One Mark per track per encounter/challenge. Real hardship attempt only, success or failure; not damage, routine use or healing alone.</p>';
 advanced+=check("meaningful","Meaningful use — record Marks",true);
 if(attack)advanced+=check("agile","Agile follow-up (if eligible)");
 advanced+=check("visual","Obscured / blinded visually aimed check (+1 CR)",!!a.system.conditions?.obscured&&(weapon||s.kind==="physical"||preferredSkill==="Perception"));
 if(ability)advanced+=`<p class="df-help">${esc(s.description)}<br>Default preset: ${esc(U.propertySummary(s.props))}</p>`;
 if(!charged&&attack&&CH.eligibleCharge(i)&&!CO.intervention(i)&&combatFor(a)&&!CH.currentCharge(a.system.chargedAbility,combatFor(a)))controls+=check("startCharge","Begin Accumulating Effort instead of rolling now (up to 3 rounds; no effect yet)");
 controls+=check("adjustDice","Remove additional dice for this roll")+'<div class="df-live-preview" data-df-check-preview aria-live="polite">Review the dice, measured range and action cost before rolling.</div>'+details("Advanced choices • attack mode & penalties",advanced);
 const f=await form((attack?"Attack / recovery • ":"Check • ")+(i?.name??a.name),controls,charged?"Release":attack?"Confirm":"Roll",[],root=>liveCheckPreview(root,a,i,context));if(!f)return null;
 return buildCheckIntent(a,i,f,context);
}
export function attackRangeHint(a,i,targets=targetDocs(),snap=null){
 if(!i||!(i.type==="weapon"||i.type==="ability"&&(["physical","mental","control"].includes(i.system.kind)||R.supportKind(i.system.kind))))return null;
 if(i.system.self)return {text:"Self target",state:"ready"};
 if(!targets.length)return {text:"Target a token to preview range",state:"neutral"};
 try{
  snap??=targetingSnapshot(a,i,targets);
  if(snap.distances.some(d=>d===null))return {text:"Distance unmeasured • GM confirms",state:"neutral"};
  const thrown=T.chooseThrown(i,snap.distances),weaponId=preferredBoundWeapon(a)?.id??"",profile=rangeProfile(a,i,{thrown,weaponId},i.type==="ability"?i.system.props:null);
  const skill=i.type==="weapon"?weaponSkill(a,i,thrown):null,min=minimumFor(a,i,skill,snap.distances,thrown),type=T.attackLabel({item:i,thrown,ranged:profile.ranged,normal:profile.normal,support:R.supportKind(i.system.kind)});
  const plan=R.rangePlan({...profile,base:i.system.cost??1,distances:snap.distances,reaction:!!i.system.reaction,actions:i.system.reaction?1:min,engaged:snap.engaged,quickRange:quickRangeFor(a,i,skill,thrown)});
  if(combatFor(a)&&!i.system.reaction&&min>a.system.action.value)return {text:type+" • "+snap.distances.join(" / ")+" ft. • Needs "+min+" actions",state:"warning"};
  return {text:type+" • "+snap.distances.join(" / ")+" ft. • "+(i.system.reaction?"1 reaction":min+" action(s)")+" • +"+plan.penalties.join(" / +")+" CR",state:"ready"};
 }catch(e){return {text:e.message,state:"warning"};}
}
export async function ordinary(a,i=null,{stat=null,cr=3,skill:preferredSkill=""}={}){
 if(WP.isWeaponSpecialization(i))throw Error("Use a matching equipped weapon or martial technique. Weapon specialization provides effects, not attack dice.");
 if(CO.passiveWard(i))throw Error("This passive ability automatically protects concentration; no activation needed.");
 if(i?.system.kind==="bond")throw Error("Open the companion sheet on the Companions tab.");
 owned(a);const f=await configureCheck(a,i,{stat,cr,skill:preferredSkill,attack:i?.type==="weapon"||i?.type==="ability"&&(["physical","mental","control"].includes(i.system.kind)||R.supportKind(i.system.kind))});if(!f)return;requireAction(a,f.actions,f.reaction);
 if(i?.type==="weapon"||i?.type==="ability"&&(["physical","mental","control"].includes(i.system.kind)||R.supportKind(i.system.kind)))return declareAttack(a,i,f);
 if(i?.type==="ability"&&i.system.kind==="defense")throw Error("Choose this defensive power during an opposed exchange instead.");
 let skill=i?.type==="ability"?UR.abilitySkill(a,i,a.items.get(f.skillId),abilitySkillMap):i??a.items.get(f.skillId);I.assertTraitAccess(a,skill);
 if(!skill&&!i&&SK.BASE_SKILLS.includes(f.skillName))skill=await ensureSkill(a,f.skillName);
 const plan=rollBoostPlan(a,i,{stat:f.stat,skill,thrown:f.thrown,boosts:f.boosts,actions:f.actions,minimum:minimumFor(a,i,skill,f.distances,f.thrown),reaction:f.reaction,weaponId:f.weaponId,allocation:f.allocation??null});
 const pool=await pickDice(poolFor(a,f.stat,i,plan.p,{skill,steps:plan.steps,specialization:f.specialization??null}),penalty(a,f.stat,f.track,f.agiFree),"Retain dice",{optional:f.adjustDice});if(!pool)return;
 if(f.targeting)verifyDeclarationTargeting(a,i,f,i?.system.self?[{uuid:a.uuid,actor:a}]:targetDocs());
 const talent=f.talentId?a.items.get(f.talentId):null;const adjustment=talent?NR.talentCheck(a,talent,{cr:f.cr,attribute:f.stat,challenge:encounter(a),approved:game.user.isGM,mundane:true,combat:!!combatFor(a),ability:!!i&&i.type==="ability",healing:!!f.healthMark}):null;if(adjustment?.applied)f.cr=adjustment.cr;
 const turn=currentTurnKey(a);const roll=await rollPool(pool);await spend(a,f.actions,f.reaction,{expectedTurn:turn});if(adjustment?.applied)await a.update({["system.attributeTalentUsage."+adjustment.key]:true});const tool=G.gearStep(a,f.stat,skill,i);if(tool?.exceptional)await a.update({"system.exceptionalScene":encounter(a)});let res=R.evaluate(roll.dice,f.cr+(f.rangeCR??0)+CN.visualPenalty(a,f.visual,skill?.name==="Perception"));
 const as=a.system.assist;if(as.key===roundKey(a)&&!as.used&&res.faces.some(d=>!d.success)){
 const opts=res.faces.map((d,j)=>({d,j})).filter(x=>!x.d.success);
 const rr=await form("Assist reroll",field("Failed die",select("die",[option(-1,"Skip"),...opts.map(x=>option(x.j,x.d.label+" = "+x.d.value))])),"Continue");
 if(rr&&Number(rr.die)>=0){const j=Number(rr.die);const r=await rollPool([res.faces[j]]);roll.rolls.push(...r.rolls);roll.dice[j].value=r.dice[0].value;res=R.evaluate(roll.dice,f.cr+(f.rangeCR??0)+CN.visualPenalty(a,f.visual,skill?.name==="Perception"));await a.update({"system.assist.used":true});}}
 if(i?.type==="ability"&&res.successes>0&&["Counter Guard","Unbroken Guard","Defensive Footwork"].includes(i.system.catalog||i.name)){
 const n=i.system.catalog==="Unbroken Guard"?Math.min(3,res.successes):i.system.catalog==="Counter Guard"?Math.min(2,res.successes):1;
 if(await confirmation("Prepare defense",`<p>Apply −${n} to the attacker’s dice the next time you roll defense this round? This never grants an extra reaction.</p>`))await a.update({"system.defenseBonus":Math.min(3,(a.system.defenseBonus??0)+n)});
 }
 await award(a,f.stat,i??skill,f.actions,{meaningful:f.meaningful,governingSkill:skill});
 if(f.healthMark&&!(i?.type==="ability"&&["heal-ph","heal-mh"].includes(i.system.kind)))await awardHealth(a,f.healthMark,{meaningful:f.meaningful});
 await chat(a,i?.name??skill?.name??R.STATS[f.stat]+" check",showDice(res)+describeBoosts(f.boosts)+`<p>${actionSummaryHtml(a,f.actions,f.reaction)}</p>`+(i?.type==="ability"?`<p>${esc(i.system.description)}</p>`:"")+(res.minor?"<p>Limited narrative benefit only; no full effects or progress.</p>":""),{},roll.rolls,"default");
 announceCritical(res,i?.name??skill?.name??R.STATS[f.stat]+" check");
 if(i?.type==="ability"&&res.successes>0&&i.system.transformForm)await (await import("./gear-actions.mjs")).changeForm(a,i.system.transformForm,{paid:true});
 // Ability Points refresh every activation; no permanent-spend prompt.
}
// A recipient outside initiative but in a combatant's care shares that
// encounter ID. Token sheets use the active scene to show the same state.
export function healingEncounter(t,source=null){
 const c=game.combat;if(c?.started){
  if(combatFor(t)||source&&combatFor(source))return c.id;
  const scene=c.scene?.id??c.sceneId;
  if(scene&&(t.token?.parent?.id===scene||t.getActiveTokens?.().some(x=>x.document?.parent?.id===scene)))return c.id;
 }
 return encounter(t);
}
export function healingState(t,kind,source=null){return R.healingState(t.system.healingLog?.[kind],healingEncounter(t,source))}
export function assertHealing(t,kind,source=null){return HT.assertEligible(t,kind,healingEncounter(t,source));}
export const healingStatus=HT.slotText;
export function recoveryPatch(t,kind,amount,success,regen=false,source=null,ongoingAmount=amount){
 const eligible=assertHealing(t,kind,source),tr=eligible.track;
 if(!Number.isInteger(amount)||amount<0||!!success!==(amount>0))throw Error("Invalid recovery amount.");
 const state=R.nextHealing(eligible.state,success),chunks=regen?R.splitRecovery(Math.min(amount,Math.max(0,ongoingAmount))):[amount,0,0];
 if(regen)chunks[0]+=amount-chunks.reduce((sum,n)=>sum+n,0);
 const next=Math.min(t.system[tr].max,t.system[tr].value+chunks[0]),patch={["system."+tr+".value"]:next,"system.healingLog":{...t.system.healingLog,[kind]:state}};
 if(next>0&&(tr==="ph"?t.system.mh.value:t.system.ph.value)>0)patch["system.stabilized"]=false;
 if(regen&&success&&(chunks[1]||chunks[2]))patch["system.recoveryPending"]={...t.system.recoveryPending,[tr]:{amounts:chunks.slice(1),skipTurn:activeTurn(t)?t.system.turnKey:""}};
 return patch;
}
function checkSupplies(a,i){
 const need=["medical-kit","repair-kit","herbal-supply","antidote-supply"].find(tag=>hasTag(i,tag));
 if(!need)return null;
 const supply=a.items.find(x=>x.type==="gear"&&hasTag(x,need)&&x.system.quantity>0);
 if(!supply)throw Error("Requires "+need.replaceAll("-"," ")+". Add the supply using Browse library under Armor & gear.");
 return ["medical-kit","repair-kit"].includes(need)?null:supply;
}
export const targetDocs=()=>Array.from(game.user.targets??[]).filter(t=>t.actor).map(t=>({uuid:t.document.uuid,actor:t.actor,token:t.document}));
export async function uuidActor(uuid){const d=await foundry.utils.fromUuid(uuid);return d?.actor??(d?.documentName==="Actor"?d:null)}
function verifyDeclarationTargeting(a,i,f,targets){
 const before=f.targeting;
 if(before){
  if(!T.sameIds(before.targetIds,targets.map(t=>t.uuid)))throw Error("Target selection changed. Reopen the attack to recalculate range.");
  const after=targetingSnapshot(a,i,targets);
  if(before.sourceUuid!==after.sourceUuid||before.sceneId!==after.sceneId||before.mode!=="gm-override"&&!T.sameMeasurement(before,after))throw Error("Token positions or nearby threats changed. Reopen the attack to recalculate range.");
  return;
 }
 // Legacy off-map/tests may pass a prepared declaration. A live canvas attack
 // must travel through the normal targeting setup, so range cannot be skipped.
 if(targets.length&&targetingSnapshot(a,i,targets).distances.every(d=>d!==null)&&!i?.system.self)throw Error("Use the normal attack dialog to lock the measured range.");
}
const declaringAttacks=new Set();
// A charge is an actor-side reservation, not an attack request. It is rolled
// only at release. The existing paid-declaration receipt then takes over.
function liveCharge(a){const c=a.system.chargedAbility;return CH.currentCharge(c,combatFor(a))?c:null;}
// The primary GM creates immutable check snapshots. The owner's client rolls
// the native dice; only the GM accepts and commits a matching response.
const concentrationDialogs=new Set(),concentrationDispatched=new Set();
let concentrationQueue=Promise.resolve();
const concentrationSnapshot=(a,c,i,track,modifier)=>{
 const stat=track==="ph"?"END":"PRE",name=track==="ph"?"Stamina":"Resolve",candidate=skillItem(a,name,"skill"),skill=I.traitReason(a,candidate)?null:candidate;
 const pool=poolFor(a,stat,skill,null,{skill}),idx=R.defaultRetain(pool,penalty(a,stat,track));
 const domain=CO.chargeDomain(i),ward=CO.wardBonus(a.items.filter(x=>CO.passiveWard(x)&&!I.traitReason(a,x)&&G.formAvailable(a,x)),track,domain);
 return {id:foundry.utils.randomID?.()??globalThis.crypto.randomUUID(),track,stat,name,cr:CO.concentrationCR({ward,pressure:c.pressure??0,modifier}),pool:idx.map(k=>pool[k])};
};
async function publishConcentration(a,c){
 const entry=CH.chargePending(c)[0];if(!entry)return;
 if(messagesList().some(m=>m.getFlag?.(ID,"concentrationRequest")?.id===entry.id))return;
 const owner=playerController(a);
 if(!owner){
  const roll=await rollPool(entry.pool),res=R.evaluate(roll.dice,entry.cr);await commitConcentration(a,c,entry,res,roll.rolls);return;
 }
 const m=await chat(a,"Concentration required • "+a.name,`<p>${esc(entry.stat)} + ${esc(entry.name)} • CR ${entry.cr}. ${esc(owner.name??owner.id)}, roll to maintain the accumulated Effort. No action, reaction or Marks. Failure loses only the accumulated Effort.</p>`,{concentrationRequest:{actorUuid:a.uuid,chargeId:c.id,id:entry.id},concentrationStatus:"pending"});
 dispatchConcentration(m);
}
async function commitConcentration(a,c,entry,res,rolls=[]){
 const fresh=liveCharge(a);if(!fresh||fresh.id!==c.id||CH.chargePending(fresh)[0]?.id!==entry.id)return;
 const lost=!res.successes;
 const pending=lost?[]:CH.chargePending(fresh).slice(1);
 await a.update({"system.chargedAbility.pending":pending,...(lost?{"system.chargedAbility.id":""}:{})});
 const request=messagesList().find(m=>m.getFlag?.(ID,"concentrationRequest")?.id===entry.id);
 if(request)await request.setFlag(ID,"concentrationStatus",lost?"lost":"maintained");
 await chat(a,lost?"Accumulating Effort interrupted":"Concentration maintained",showDice(res)+"<p>"+(lost?"Unreleased ability lost; no additional ill effect or refund.":"Accumulated Effort maintained.")+" No action, reaction or Marks.</p>",{},rolls);
 if(!lost&&pending.length)await publishConcentration(a,liveCharge(a));
}
export async function checkChargeConcentration(a,event=null){
 if(!isPrimaryGM()||!a?.system?.chargedAbility?.id)return;
 return actionMutation(a,async()=>{
  const c=liveCharge(a);if(!c)return;const i=a.items.get(c.itemId);
  if(CH.concentrationBlocked(a.system,i)||incapacitated(a)||!G.formAvailable(a,i)||I.traitReason(a,i)){
   await a.update({"system.chargedAbility.id":"","system.chargedAbility.pending":[]});
   await chat(a,"Accumulating Effort interrupted","<p>Ability is no longer usable. No other ill effect or refund.</p>");return;
  }
  const pending=[...CH.chargePending(c)],tracks=CH.harmTracks(c,a.system),domain=CO.chargeDomain(i);
  const effect=event&&CO.domainMatches(event.scope,domain)?event:null;
  let pressure=c.pressure??0;
  if(effect?.kind==="pressure")pressure=Math.max(pressure,effect.modifier);
  // Each actual Harm event (PH and MH independently) requires one check.
  // A countermeasure can force a check without inflicting any Harm.
  for(const track of tracks){pending.push(concentrationSnapshot(a,{...c,pressure},i,track,0));pressure=0;}
  if(effect?.kind==="disrupt"){pending.push(concentrationSnapshot(a,{...c,pressure},i,effect.track,effect.modifier));pressure=0;}
  if(pending.length!==CH.chargePending(c).length||c.ph!==a.system.ph.value||c.mh!==a.system.mh.value||pressure!==c.pressure){
   await a.update({"system.chargedAbility.pending":pending,"system.chargedAbility.ph":a.system.ph.value,"system.chargedAbility.mh":a.system.mh.value,"system.chargedAbility.pressure":pressure});
  }
  if(pending.length)await publishConcentration(a,liveCharge(a));
 });
}
export async function canRespondConcentration(message){
 const q=message?.getFlag?.(ID,"concentrationRequest"),author=requestAuthor(message);if(!q||!author?.isGM||!q.id||message.getFlag(ID,"concentrationStatus")!=="pending")return false;
 const a=await uuidActor(q.actorUuid),c=a&&liveCharge(a);return !!(c&&c.id===q.chargeId&&CH.chargePending(c)[0]?.id===q.id&&(isPrimaryGM()||playerController(a)?.id===game.user.id));
}
export async function promptConcentration(message){
 if(!await canRespondConcentration(message)||concentrationDialogs.has(message.id))return null;
 concentrationDialogs.add(message.id);
 try{
  const q=message.getFlag(ID,"concentrationRequest"),a=await uuidActor(q.actorUuid),c=liveCharge(a),entry=CH.chargePending(c)[0];
  const f=await form("Maintain concentration • "+a.name,`<p>${esc(R.STATS[entry.stat])} + ${esc(entry.name)} • CR ${entry.cr}. Roll free: success maintains the accumulated Effort; failure loses it only.</p><p>${esc(entry.pool.map(d=>R.dieLabel(d)).join(" + "))}</p>`,"Roll concentration");
  if(!f||!await canRespondConcentration(message))return null;
  const roll=await rollPool(entry.pool);
  const result=await chat(a,"Concentration roll • "+a.name,showRawDice(roll.dice),{concentrationResponse:{requestId:message.id,actorUuid:a.uuid,chargeId:c.id,id:entry.id,faces:roll.dice.map(d=>d.value)}},roll.rolls);
  dispatchConcentration(result);return result;
 }finally{concentrationDialogs.delete(message.id);}
}
export function dispatchConcentration(message){
 if(!message?.id||concentrationDispatched.has(message.id))return;
 const q=message.getFlag?.(ID,"concentrationRequest"),r=message.getFlag?.(ID,"concentrationResponse");
 if(!q&&!r)return;concentrationDispatched.add(message.id);
 if(q&&!game.user.isGM){
  concentrationQueue=concentrationQueue.catch(warn).then(()=>promptConcentration(message)).catch(warn);
 }else if(r&&isPrimaryGM()){
  concentrationQueue=concentrationQueue.catch(warn).then(async()=>{
   const request=lookupMessage(r.requestId),q=request?.getFlag(ID,"concentrationRequest"),author=requestAuthor(message);
   if(!q||!requestAuthor(request)?.isGM||!author||q.actorUuid!==r.actorUuid||q.chargeId!==r.chargeId||q.id!==r.id||request.getFlag(ID,"concentrationStatus")!=="pending")return;
   const a=await uuidActor(q.actorUuid);if(!a||!author.isGM&&!a.testUserPermission(author,"OWNER"))return;
   await actionMutation(a,async()=>{
    const c=liveCharge(a),entry=CH.chargePending(c)[0];if(!c||c.id!==q.chargeId||!entry||entry.id!==q.id)return;
    const faces=nativeFaces(message,entry.pool,r.faces),res=R.evaluate(faces,entry.cr);await commitConcentration(a,c,entry,res);
   });
  }).catch(warn);
 }
}
export const waitForConcentrationQueue=()=>concentrationQueue;
function assertChargeReady(a,c,i){
 if(CH.chargePending(c).length)throw Error("Roll the pending concentration check before accumulating more Effort or releasing.");
 if(!activeTurn(a)||!liveCharge(a)||liveCharge(a).id!==c.id||CH.concentrationBlocked(a.system,i)||incapacitated(a)||!G.formAvailable(a,i)||I.traitReason(a,i))throw Error("The accumulated Effort is no longer usable.");
 if(c.ph!==a.system.ph.value||c.mh!==a.system.mh.value)throw Error("Wait for the GM's concentration check to finish.");
}
async function chargeMenu(a,i,c){
 assertChargeReady(a,c,i);const combat=combatFor(a),n=CH.chargeRound(c,combat);
 const keys=["T","S","N",...US.EFFECT_KEYS.filter(k=>k!=="D"&&effectiveAllowed(i).includes(k)),...(characterTechnique(a,i)?["H"]:[])];
 const allowed=keys.filter(key=>{try{const next=CH.addChargeBoost(c,combat,key,a.system.action.value);const plan=rollBoostPlan(a,i,{stat:c.stat,skill:a.items.get(c.skillId),boosts:next.boosts,actions:c.minimum+next.boosts.length,minimum:c.minimum,weaponId:c.weaponId,charged:true,allocation:c.allocation??null});poolFor(a,c.stat,i,plan.p,{skill:a.items.get(c.skillId),steps:plan.steps});return true;}catch{return false;}});
 const f=await form("Accumulating Effort • "+i.name,`<p><b>Round ${n}/3</b> • ${CH.spentChargeActions(c)} actions already spent. ${esc(c.boosts.map(k=>R.BOOST_NAMES[k]).join(" · ")||"Base ability")}. Choose release, cancellation, or (if available) one additional Effort for ${n} actions. Release by the end of round 3.</p>`+field("Next step",select("choice",[option("release","Release now",true),...allowed.map(k=>option(k,"Buy "+R.BOOST_NAMES[k]+" ("+n+" actions)")),option("cancel","Cancel Accumulating Effort (no refund)")])),"Confirm");
 if(!f)return null;
 if(f.choice==="cancel"){if(liveCharge(a)?.id===c.id)await a.update({"system.chargedAbility.id":""});return null;}
 if(f.choice!=="release"){
  if(!allowed.includes(f.choice))throw Error("Invalid Accumulating Effort boost.");
  const expectedTurn=currentTurnKey(a);
  await actionMutation(a,async()=>{
   const fresh=liveCharge(a);assertChargeReady(a,fresh??c,i);if(!fresh||fresh.id!==c.id||expectedTurn!==currentTurnKey(a))throw Error("Accumulated Effort or turn changed.");
   const next=CH.addChargeBoost(fresh,combatFor(a),f.choice,a.system.action.value);
   const plan=rollBoostPlan(a,i,{stat:next.stat,skill:a.items.get(next.skillId),boosts:next.boosts,actions:next.minimum+next.boosts.length,minimum:next.minimum,weaponId:next.weaponId,charged:true,allocation:next.allocation??null});
   poolFor(a,next.stat,i,plan.p,{skill:a.items.get(next.skillId),steps:plan.steps});
   requireAction(a,n);await a.update({...actionPatch(a,n),"system.chargedAbility":next});
  });
  globalThis.Hooks?.callAll?.("deedforgedActionsChanged",a);
  c=liveCharge(a);await chat(a,"Effort accumulated • "+i.name,`<p>Round ${n}: ${n} actions spent for one ${esc(R.BOOST_NAMES[f.choice])} Effort. No roll or effect yet. Click the ability again to release.</p>`);
  return null;
 }
 return configureCheck(a,i,{attack:true,charged:c});
}
export async function declareAttack(a,i=null,existing=null){
 if(declaringAttacks.has(a.uuid))throw Error("An attack roll is already being prepared.");
 declaringAttacks.add(a.uuid);
 try{
 owned(a);if(!i)throw Error("Choose a weapon or ability.");I.assertTraitAccess(a,i);
 if(i.system.kind==="stabilize")throw Error("Stabilize is retired. Help a fallen ally to safety or heal normally; no stabilization action is needed.");
 if(i.type==="ability"&&i.system.kind==="defense")throw Error("Choose this power when setting, reinforcing or switching your defense against an opponent’s attack.");
 if(i.type==="weapon"&&i.system.tags.includes("reload")&&!i.system.loaded)throw Error("Reload before firing.");
 const c=liveCharge(a);
 const f=existing??(c?.itemId===i.id?await chargeMenu(a,i,c):await configureCheck(a,i,{attack:true}));if(!f)return;
 if(f.chargeId)assertChargeReady(a,c,i);else requireAction(a,f.actions,f.reaction);
 if(messagesList().some(m=>{const r=m.getFlag?.(ID,"request");return r?.actorUuid===a.uuid&&r.createdTurn===currentTurnKey(a)&&["pending","committing"].includes(m.getFlag(ID,"status"));}))throw Error("This actor already has an unresolved attack. Complete or have the GM cancel it first.");
 const healing=R.supportKind(i.system.kind),targets=i.system.self?[{uuid:a.uuid,actor:a}]:targetDocs();
 verifyDeclarationTargeting(a,i,f,targets);
 if(f.distances.length!==targets.length)throw Error("Target selection changed. Declare again.");
 if(!targets.length)throw Error("Target at least one token first (or use self-healing).");
 const counter=CO.intervention(i);if(counter&&targets.some(t=>{const c=liveCharge(t.actor);return !c||!CO.domainMatches(counter.scope,CO.chargeDomain(t.actor.items.get(c.itemId)));}))throw Error("Target a creature currently Accumulating Effort for an ability of the matching type.");
 if(new Set(targets.map(t=>t.actor.uuid)).size!==targets.length)throw Error("Use unlinked tokens for separate creatures.");
 const skill=a.items.get(f.skillId),minimum=minimumFor(a,i,skill,f.distances,f.thrown),plan=rollBoostPlan(a,i,{stat:f.stat,skill,thrown:f.thrown,boosts:f.boosts,actions:f.actions,minimum,reaction:f.reaction,weaponId:f.weaponId,charged:!!f.chargeId,allocation:f.allocation??null});
 const footprint=areaFor(i,plan.p,f.areaShape??"",targets),area=footprint.area;
 if(f.startingCharge){
  if(!CH.eligibleCharge(i)||CO.intervention(i)||!combatFor(a)||liveCharge(a))throw Error("Accumulating Effort is allowed for only one non-reaction combat ability at a time.");
  poolFor(a,f.stat,i,plan.p,{skill,steps:plan.steps,specialization:f.specialization??null});
  checkSupplies(a,i);
  const charge=CH.beginCharge({id:foundry.utils.randomID?.()??globalThis.crypto.randomUUID(),combat:combatFor(a).id,round:combatFor(a).round,itemId:i.id,stat:f.stat,skillId:f.skillId,weaponId:f.weaponId,minimum,boosts:f.boosts,ph:a.system.ph.value,mh:a.system.mh.value,allocation:f.allocation??null,areaShape:f.areaShape??""});
  await spend(a,f.actions,false,{expectedTurn:currentTurnKey(a),patch:{"system.chargedAbility":charge}});
  return chat(a,"Accumulating Effort • "+i.name,`<p>Round 1 • ${f.actions} action(s) paid. No roll, effect or Marks. Click the same ability to accumulate more Effort, release or cancel. Release by end of round 3.</p>`);
 }
 const pool=await pickDice(poolFor(a,f.stat,i,plan.p,{skill,steps:plan.steps,specialization:f.specialization??null}),penalty(a,f.stat,f.track,f.agiFree),"Attacker • retain dice",{optional:f.adjustDice});if(!pool)return;
 const sharedArea=area&&!healing;
 if(!sharedArea&&targets.length>pool.length)throw Error("At least one die must be assigned to each support target.");
 let assigned=pool.map(()=>0);
 if(targets.length>1&&!sharedArea){const af=await form("Allocate support dice before resolution",pool.map((d,j)=>field(d.label+" "+R.dieLabel(d),select("die"+j,targets.map((t,k)=>option(k,t.actor.name,k===j%targets.length))))).join(""),"Allocate");if(!af)return;assigned=pool.map((_,j)=>Number(af["die"+j]));if(targets.some((_,k)=>!assigned.includes(k)))throw Error("Every target needs at least one die.");}
 const data={workflow:2,actorUuid:a.uuid,itemId:i.id,...f,p:plan.p,areaShape:footprint.shape,areaCells:areaCells(targets),healing,targets:targets.map(t=>t.uuid),targetNames:targets.map(t=>t.actor.name),kind:i.system.kind,pool,assigned,sharedArea,createdRound:roundKey(a),createdTurn:currentTurnKey(a)};
 const validated=validateDeclaration(a,i,data),canonical=validated.pool;
 data.attackType=validated.attackType;data.rangePenalties=validated.rangePenalties;data.range=validated.range;
 if(healing&&R.healKind(i.system.kind))for(const t of targets)assertHealing(t.actor,i.system.kind,a);
 if(i.system.kind==="stabilize"&&targets.some(t=>!incapacitated(t.actor)))throw Error("Stabilize requires an incapacitated recipient.");
 checkSupplies(a,i);
 verifyDeclarationTargeting(a,i,f,i.system.self?[{uuid:a.uuid,actor:a}]:targetDocs());

 // Roll immediately on the attacking client. These native ChatMessage Rolls
 // are the source of truth for resolution, never a reroll after defense.
 const rolled=await rollPool(canonical);
 data.attackFaces=rolled.dice.map(d=>d.value);
 // Commit exactly once, before the roll is published. Canceling after dice
 // are revealed does not refund actions (a GM may correct an actual error).
 if(combatFor(a)){
  const receipt=declarePayment(a,i,f);
  if(f.chargeId){
   await actionMutation(a,async()=>{
    const fresh=liveCharge(a);assertChargeReady(a,fresh??c,i);
    if(!fresh||fresh.id!==f.chargeId||currentTurnKey(a)!==data.createdTurn)throw Error("Accumulated Effort or turn changed; no roll released.");
    CH.validateCharge(fresh,combatFor(a),data,minimum);
    receipt.charge={...fresh};await a.update({"system.actionPayment":receipt,"system.chargedAbility.id":""});
   });
  }else await spend(a,f.actions,f.reaction,{expectedTurn:data.createdTurn,patch:{"system.actionPayment":receipt}});
  data.payment=receipt.id;
 }else if(currentTurnKey(a)!==data.createdTurn)throw Error("The turn changed. Roll again.");

 const description=sharedArea?"One locked area roll • "+AP.areaText(footprint)+"; compare the same dice to each target separately. GM confirms the affected tokens.":R.supportKind(i.system.kind)?"Recovery/effect roll; no opposed defense.":"Attack dice are locked. The defender establishes or uses their round defense; they may spend a reaction to reinforce or switch.";
 const message=await chat(a,"Rolled • "+i.name,
  `<p>${esc(a.name)} → ${data.targetNames.map(esc).join(", ")} • ${f.chargeId?"Accumulated Effort released":f.reaction?"Reaction":f.actions+" actions"}.</p>`+
  showRawDice(rolled.dice)+describeBoosts(f.boosts)+`<p><b>${esc(describeTargeting(data,data.targetNames))}</b>${data.targeting?.mode&&data.targeting.mode!=="automatic"?" • GM-reviewed distance":""}</p><p>${description} Range, cover and special effects remain subject to GM review.</p><p>${f.chargeId?"Previously paid Effort (no additional actions)":actionSummaryHtml(a,f.actions,f.reaction)}. Payment recorded; Marks and effects resolve after defense.</p>`,
  {request:data,status:"pending"},rolled.rolls);
 // The global document hook also runs on the local client; the dispatcher
 // deduplicates by message ID. The explicit call covers local GM creation.
 dispatchExchangeMessage(message);
 return message;
 }finally{declaringAttacks.delete(a.uuid);}
}
const resolving=new Set();
export const exchangeResolving=id=>resolving.has(id);
export function defenseChoices(a,kind){
 const out=[{label:"No active defense",stat:"",name:"",item:null}];
 const hasShield=a.items.some(i=>i.type==="armor"&&i.system.equipped&&G.tags(i).includes("shield"));
 const basic=[...D.BASIC_DEFENSES,...(hasShield?[D.SHIELD_DEFENSE]:[])],preferred=a.type==="creature"?D.preferredBasicDefense(a.system.defense):null;
 const ordered=preferred&&basic.includes(preferred)?[preferred,...basic.filter(d=>d.key!==preferred.key)]:basic;
 const match=String(a.system.defense??"").match(/(MIG|AGI|END|REA|AWA|PRE) \+ (RP|d4|d6|d8|d10) (.+)/);
 if(match&&a.type==="creature"&&!preferred&&!D.basicDefense([match[1],match[3],""]))out.push({label:a.system.defense,stat:match[1],name:match[3],item:skillItem(a,match[3])});
 for(const d of ordered){
  const specialty=skillItem(a,d.specialization,"specialization");
  const parent=skillItem(a,d.skill,"skill");
  const choices=d.key==="shield"?[specialty&&!I.traitReason(a,specialty)?specialty:parent]:[parent,...(specialty&&!I.traitReason(a,specialty)?[specialty]:[])];for(const selected of choices)out.push({label:d.label+" • "+d.stat+" + "+(selected?.name??d.skill)+(d.key==="shield"?" + extra Melee Combat pool":"")+" | attacker −1 "+d.advantage+" / +1 "+d.disadvantage,stat:d.stat,name:d.key==="shield"||selected?.type==="specialization"?d.specialization:d.skill,baseSkill:d.skill,item:selected,key:d.key,legacyName:!specialty?d.specialization:""});
 }
 for(const i of a.items.filter(i=>i.type==="ability"&&i.system.kind==="defense"&&!SK.isBasicDefenseName(i.name)&&G.formAvailable(a,i)&&!I.traitReason(a,i)))for(const stat of statsFor(i.system.attributes))out.push({label:i.name+" • "+stat+" + "+UR.linkedName(i,abilitySkillMap),stat,name:i.name,item:i});
 return out;
}
// First incoming attack sets a defense for this round. A standalone exchange
// outside combat uses a fresh defense and no persistent reaction economy.
const defenseDomain=kind=>kind==="mental"?"mh":"ph";
export function defenseDicePool(a,d,gear=false,specialization=null){
 const pool=poolFor(a,d.stat,d.item,null,{bonus:gear&&d.key!=="shield",specialization});
 if(d.key==="shield"){const sk=skillItem(a,"Melee Combat","skill");pool.push(...US.skillDice(itemRank(sk??{system:{marks:0}}),sk?.system.training,{label:"Shield Block • Melee Combat"}).map((d,j)=>j===0?{...d,label:"Shield Block • Melee Combat"}:d));}
 return R.defensePool(pool);
}
export function currentDefense(a){const d=a.system.roundDefense;return combatFor(a)&&d?.key===roundKey(a)?d:null;}
const reactionAvailable=a=>!incapacitated(a)&&!!combatFor(a)&&a.system.action.reaction>0;
const noDefense=()=>({score:null,rolls:[],dice:[],item:null,used:false,reaction:false});
function selectedDefense(a,d,domain,score,dice,marked=false){
 return {key:roundKey(a),choice:d?.stat?defenseChoiceKey(d):null,label:d?.stat?d.label:"No active defense",domain,score:Number.isFinite(score)?score:null,dice:dice??[],marked};
}
function holdDefense(a,kind){
 const prior=currentDefense(a);if(!prior)return {...noDefense(),state:selectedDefense(a,null,defenseDomain(kind),null,[])};
 if(incapacitated(a))return noDefense();
 const applicable=!!prior.choice;
 const d=applicable?defenseChoices(a,kind).find(x=>sameChoice(x,prior.choice)):null;
 return {...noDefense(),score:applicable?prior.score:null,used:applicable,dice:applicable?prior.dice??[]:[],stat:d?.stat,item:d?.item,skillName:d?.baseSkill??d?.name,label:applicable?prior.label:"No eligible active defense",state:prior,awardCount:applicable&&!prior.marked&&d?1:0};
}
function rolledDefense(a,kind,d,scores,dice,bonus,healthMark,reinforceFirst=false){
 const prior=currentDefense(a),domain=defenseDomain(kind),same=!!prior&&sameChoice(d,prior.choice),reaction=!!prior||reinforceFirst;
 if(reaction&&!reactionAvailable(a))throw Error("No reaction available.");
 const score=scores[0],higher=(x,y)=>x==null?y:y==null?x:Math.max(x,y);
 const result=reinforceFirst?higher(score,scores[1]):same?higher(prior.score,score):score;
 const split=reinforceFirst?dice.length/2:dice.length;
 const baseState=same?prior:selectedDefense(a,d,domain,score,dice.slice(0,split));
 const state={...baseState,...R.perfectDefenseState(prior,dice.slice(0,split),dice.slice(split))};
 return {score:result,rolls:[],dice,used:true,reaction,rolled:true,stat:d.stat,item:d.item,skillName:d.baseSkill??d.name,label:d.label,state,awardCount:reinforceFirst?2:1,healthMark,bonus};
}
function defenseForm(a,kind,heading="",ctx=null){
 const prior=currentDefense(a),defs=defenseChoices(a,kind);
 const label=prior?prior.label+" • "+(prior.score==null?"no active score":"Defense "+prior.score+" (CR "+(prior.score+1)+")")+(R.canPerfectDefense(prior)?" • Perfect Defense ready":""):"Not set yet";
 const intro=prior?`<p>Current round defense: <b>${esc(label)}</b>. Keep it without rolling, or spend your one reaction to reinforce (same choice) or switch (different choice).</p>`:"<p>First attack this round: set a free defense. Its base score stays until the next round; attacker faces get the matching −1 or +1 per attack. Every basic defense can oppose every attack. Raw Potential rolls d4−1, including defense (a natural 1 gives 0). Ties favor the defender. Matching trained defense dice earn one Perfect Defense charge this round; spend it on one damaging hit, even with no reaction left.</p>";
 const remembered=a.getFlag?.(ID,"preferredDefense")?.[defenseDomain(kind)];
 const rememberedIndex=remembered?defs.findIndex(d=>d.stat&&sameChoice(d,remembered)):-1;
 const choices=defs.map((d,k)=>option(k,k===0?(prior?"Keep current defense • free"+(ctx&&prior.choice?" • "+D.matchup(prior.choice,ctx).label:""):"No active defense"):d.label+(ctx&&d.stat?(" • "+(D.matchup(defenseChoiceKey(d),ctx).mod>0?"attacker −1":D.matchup(defenseChoiceKey(d),ctx).mod<0?"attacker +1":"normal")):"")+(prior?(sameChoice(d,prior.choice)?" • Reinforce (1 reaction)":" • Switch (1 reaction)"):" • free first roll"),prior?k===0:k===(rememberedIndex>0?rememberedIndex:1),{group:k===0?"No new roll":d.item?.type==="ability"?"Learned defense powers":"Basic defenses",tone:k===0?"neutral":"defense"}));
 return {defs,body:heading+intro+field(prior?"Keep, reinforce or switch":"Choose defense",select("def",choices))+
 (!prior&&reactionAvailable(a)?check("reinforceFirst","Also spend reaction to roll twice for THIS attack only (first roll is the round defense)"):"")+
 (defs.some(d=>SP.isSkillSpecialization(d.item))?details("Specialization Points",specializationFields()):"")+
 details("Defense options • equipment, armor & hardship",check("remember","Remember selected defense as the free first-defense preference")+check("gear","Eligible defensive equipment adds 1d4 (Shield Block instead adds a Melee Combat die; no stacking)")+check("adjustDice","Remove additional dice")+
 (isPrimaryGM()?field("Next attack dice penalty (prepared defense)",number("bonus",a.system.defenseBonus??0,0,9))+field("Qualifying hardship",select("healthMark",[option("","None"),option("ph","Physical hardship"),option("mh","Mental hardship")])):"") + "<p>Medium/heavy armor automatically steps down one Agility die; already-RP Agility rolls d4−2.</p>")};
}
async function chooseDefenseRoll(a,kind,defs,f){
 const d=defs[Number(f.def)];if(!d)throw Error("Choose an eligible defense.");
 if(!d.stat)return {defense:holdDefense(a,kind),choice:null,rolls:[],pool:[],faces:[],gear:false,bonus:0,agiFree:true,reinforceFirst:false};
 const prior=currentDefense(a),reinforceFirst=!!f.reinforceFirst&&!prior;
 if((prior||reinforceFirst)&&!reactionAvailable(a))throw Error("No reaction available.");
 const gm=isPrimaryGM(),gear=!!f.gear&&d.key!=="shield",bonus=gm?Number(f.bonus??a.system.defenseBonus??0):(a.system.defenseBonus??0),agiFree=true;
 if(!gm&&gear&&!legalGear(a,d))throw Error("That defense does not qualify for defensive equipment.");
 if(!Number.isInteger(bonus)||bonus<0||bonus>9)throw Error("Invalid defense bonus.");
 const specialization=specializationChoice(f,d.item);
 const track=["MIG","AGI","END"].includes(d.stat)?"ph":"mh",pool=await pickDice(defenseDicePool(a,d,gear,specialization),penalty(a,d.stat,track,agiFree),"Defender • "+a.name,{optional:!!f.adjustDice});if(!pool)return null;
 const one=await rollPool(pool),two=reinforceFirst?await rollPool(pool):{rolls:[],dice:[]};
 const dice=[...one.dice,...two.dice],rolls=[...one.rolls,...two.rolls],scores=[R.defenseScore(one.dice),...(reinforceFirst?[R.defenseScore(two.dice,0)]:[])];
 const healthMark=gm&&["ph","mh"].includes(f.healthMark)?f.healthMark:"";
 const defense=rolledDefense(a,kind,d,scores,dice,bonus,healthMark,reinforceFirst);
 return {defense:{...defense,rolls},choice:defenseChoiceKey(d),rolls,pool,faces:dice.map(x=>x.value),gear,bonus,agiFree,reinforceFirst,healthMark,specialization};
}
export async function prepareDefense(a,kind,ctx=null){
 if(incapacitated(a))return noDefense();
 if(currentDefense(a)&&!reactionAvailable(a))return holdDefense(a,kind);
 const {defs,body}=defenseForm(a,kind,"",ctx),answer=await form("Defend • "+a.name,body,"Confirm defense");if(!answer)return null;
 return (await chooseDefenseRoll(a,kind,defs,answer))?.defense??null;
}
export async function choosePerfectDefense(a,d){
 if(!R.canPerfectDefense(d?.state)||incapacitated(a))return false;
 return confirmation("Perfect Defense • "+a.name,"<p>Negate all Harm from this hit? This spends the one Perfect Defense charge for the round. Other purchased non-damage effects still apply. Cancel / No keeps the charge for another hit.</p>");
}
export async function commitDefense(a,d,meaningful=true){
 if(!d)return;
 if(d.reaction)await spend(a,1,true);
 if(d.rolled&&a.system.defenseBonus)await a.update({"system.defenseBonus":0});
 const n=d.awardCount??0;
 if(d.state&&combatFor(a))await a.update({"system.roundDefense":{...d.state,marked:d.state.marked||!!(meaningful&&n)}});
 if(meaningful&&d.stat&&n)for(let j=0;j<n;j++)await award(a,d.stat,d.item??(a.system.advance?await ensureSkill(a,d.skillName):null),1,{meaningful});
 if(d.healthMark&&meaningful)await awardHealth(a,d.healthMark,{meaningful:true});
}
// Shared chat exchange transport. No sockets or changes to player permissions.
const messagesList=()=>game.messages?.contents??Array.from(game.messages??[]);
const lookupMessage=id=>game.messages?.get?.(id)??messagesList().find(m=>m.id===id);
const usersList=()=>game.users?.contents??(typeof game.users?.[Symbol.iterator]==="function"?Array.from(game.users):[]);
const playerController=a=>usersList().filter(u=>u.active&&!u.isGM&&a.testUserPermission(u,"OWNER")).sort((x,y)=>String(x.id).localeCompare(String(y.id)))[0]??null;
const canDefend=a=>!incapacitated(a)&&(!currentDefense(a)||reactionAvailable(a));
const showRawDice=dice=>`<div class="df-dice">${dice.map(d=>`<span class="df-die" title="${esc(d.label)}">${R.dieLabel(d)}<b>${d.value}${R.rpAdjustment(d)?" → "+R.dieFace(d):""}</b></span>`).join("")}</div>`;
function retainedPool(expected,pool,n){
 if(!Array.isArray(pool)||pool.length<1||pool.length>R.retainedCount(expected,n))throw Error("Defense dice changed.");
 const remaining=expected.slice();
 return pool.map(d=>{const ix=remaining.findIndex(x=>x.rank===d.rank&&x.label===d.label&&x.sides===d.sides&&R.rpAdjustment(x)===R.rpAdjustment(d));if(ix<0)throw Error("Illegal retained defense die.");return remaining.splice(ix,1)[0];});
}
export function nativeFaces(message,pool,recorded){
 const rolls=Array.from(message.rolls??message._source?.rolls??[]).map(r=>typeof r==="string"?foundry.dice.Roll.fromJSON(r):r);
 if(rolls.length!==pool.length||!Array.isArray(recorded)||recorded.length!==pool.length)throw Error("Missing recorded dice; GM cancel and declare again.");
 return pool.map((d,k)=>{
  const r=rolls[k],value=r?.total;
  if(String(r?.formula??"").replace(/\s/g,"")!=="1d"+d.sides||!Number.isInteger(value)||value<1||value>d.sides||value!==recorded[k])throw Error("Recorded die does not match the legal pool.");
  return {...d,value};
 });
}
const defenseChoiceKey=d=>[d.stat,d.name,d.item?.type==="ability"?d.item.id:""];
const sameChoice=(d,s)=>Array.isArray(s)&&s.length===3&&(defenseChoiceKey(d).every((x,k)=>x===s[k])||!s[2]&&d.key!=="shield"&&d.stat===s[0]&&d.legacyName===s[1]);
const legalGear=(a,d)=>/parry|block|deflect/i.test(d.label)&&a.items.some(i=>["weapon","armor"].includes(i.type)&&i.system.equipped&&(hasTag(i,"defensive")||hasTag(i,"shield")));
function responseDocuments(message,uuid){
 return messagesList().filter(m=>{const r=m.getFlag?.(ID,"defenseResponse");return r?.requestId===message.id&&r.targetUuid===uuid;});
}
function defenseSnapshot(a){const p=currentDefense(a);return p?JSON.stringify([p.key,p.choice,p.domain,p.score,!!p.perfectReady,!!p.perfectSpent]):"";}
function decodeDefense(response,request,actor,kind){
 const r=response.getFlag(ID,"defenseResponse"),author=requestAuthor(response);
 if(!r||r.requestId!==request.id||!author||(!author.isGM&&!actor.testUserPermission(author,"OWNER")))throw Error("Defense response author does not own this target.");
 if(r.round!==roundKey(actor)||r.prior!==defenseSnapshot(actor))throw Error("Round defense changed; choose again.");
 if(r.choice===null){if((response.rolls??[]).length)throw Error("Hold response cannot contain dice.");return holdDefense(actor,kind);}
 if(!canDefend(actor))throw Error("Reaction no longer available.");
 const d=defenseChoices(actor,kind).find(x=>x.stat&&sameChoice(x,r.choice));if(!d)throw Error("Defense option has changed.");
 const bonus=author.isGM?r.bonus:(actor.system.defenseBonus??0);
 if(!Number.isInteger(bonus)||bonus<0||bonus>9||bonus!==r.bonus||d.key==="shield"&&r.gear||typeof r.gear!=="boolean"||typeof r.agiFree!=="boolean"||(!author.isGM&&r.gear&&!legalGear(actor,d)))throw Error("Illegal defense bonus.");
 if(typeof r.reinforceFirst!=="boolean"||r.reinforceFirst&&(currentDefense(actor)||!reactionAvailable(actor)))throw Error("Illegal extra roll.");
 const track=["MIG","AGI","END"].includes(d.stat)?"ph":"mh",pool=retainedPool(defenseDicePool(actor,d,r.gear,r.specialization??null),r.pool,penalty(actor,d.stat,track,r.agiFree));
 const dice=nativeFaces(response,r.reinforceFirst?[...pool,...pool]:pool,r.faces);
 const scores=[R.defenseScore(dice.slice(0,pool.length)),...(r.reinforceFirst?[R.defenseScore(dice.slice(pool.length),0)]:[])];
 return rolledDefense(actor,kind,d,scores,dice,bonus,author.isGM&&["ph","mh"].includes(r.healthMark)?r.healthMark:"",r.reinforceFirst);
}
export function pendingDefensePreview(a,targetUuid=null,messages=messagesList()){
 const ids=new Set([a.uuid,targetUuid].filter(Boolean));
 const pending=new Map(messages.filter(m=>["pending","committing"].includes(m.getFlag?.(ID,"status"))&&m.getFlag?.(ID,"request")?.createdRound===roundKey(a)&&m.getFlag?.(ID,"request")?.createdTurn===currentTurnKey(a)).map(m=>[m.id,m]));
 for(const response of [...messages].reverse()){
  const r=response.getFlag?.(ID,"defenseResponse"),request=r&&pending.get(r.requestId);
  if(!request||!ids.has(r.targetUuid))continue;
  const f=request.getFlag(ID,"request");
  if(!f.targets?.includes(r.targetUuid)||R.supportKind(f.kind))continue;
  try{const d=decodeDefense(response,request,a,f.kind);if(d.state)return d.state;}catch{/* Unverified or stale records never create badges. */}
 }
 return null;
}
function recordedDefense(message,uuid,actor,kind){
 for(const m of responseDocuments(message,uuid)){
  try{return {doc:m,defense:decodeDefense(m,message,actor,kind)};}catch{/* malformed or stale responses cannot apply harm */}
 }
 return null;
}
const prompting=new Set();
export async function canRespondToExchange(message,uuid){
 const f=message.getFlag(ID,"request");
 if(f?.workflow!==2||R.supportKind(f.kind)||message.getFlag(ID,"status")!=="pending"||!f.targets.includes(uuid))return false;
 const a=await uuidActor(uuid);
 return !!a&&canDefend(a)&&(isPrimaryGM()||(!game.user.isGM&&a.testUserPermission(game.user,"OWNER")))&&!recordedDefense(message,uuid,a,f.kind);
}
// Defender uses their own client and publishes a separate native roll message;
// the GM has permission to adjudicate damage without touching player rights.
export async function promptDefense(message,uuid,{manualGM=false}={}){
 const f=message.getFlag(ID,"request");
 if(f?.workflow!==2||message.getFlag(ID,"status")!=="pending"||R.supportKind(f.kind)||!f.targets.includes(uuid))return null;
 const a=await uuidActor(uuid);
 if(!a)throw Error("Defender missing.");
 const previous=recordedDefense(message,uuid,a,f.kind);if(previous)return previous.doc;
 if(!canDefend(a))return null;
 const gm=isPrimaryGM();
 if(!gm&&(!a.testUserPermission(game.user,"OWNER")||game.user.isGM))throw Error("Only a defender owner or primary GM may respond.");
 if(gm&&!manualGM&&playerController(a))return null;
 const key=message.id+":"+uuid;if(prompting.has(key))return null;prompting.add(key);
 try{
  const attacker=await uuidActor(f.actorUuid);if(!attacker||currentTurnKey(attacker)!==f.createdTurn){ui.notifications.warn("Attack is no longer current. Ask the GM to cancel it.");return null;}
  const prior=defenseSnapshot(a),round=roundKey(a);
  const attackItem=attacker.items.get(f.itemId),ctx=D.attackContext(attackItem,f,f.p);
  const {defs,body}=defenseForm(a,f.kind,`<p><b>${esc(attacker.name)} attacks ${esc(a.name)}.</b> Attack dice: ${f.attackFaces.map(String).map(esc).join(", ")}.</p>`,ctx);
  const answer=gm&&!manualGM&&a.type==="creature"&&U.automationMode()==="automatic"&&!playerController(a)?
   {def:currentDefense(a)?"0":defs.length>1?"1":"0",agiFree:"on",bonus:a.system.defenseBonus??0}:
   await form("Defend • "+a.name,body,"Confirm defense");if(!answer)return null;
  if(message.getFlag(ID,"status")!=="pending"||currentTurnKey(attacker)!==f.createdTurn||recordedDefense(message,uuid,a,f.kind)||round!==roundKey(a)||prior!==defenseSnapshot(a))return null;
  const roll=await chooseDefenseRoll(a,f.kind,defs,answer);if(!roll)return null;
  if(answer.remember&&roll.choice&&a.setFlag){const saved=a.getFlag?.(ID,"preferredDefense")??{};await a.setFlag(ID,"preferredDefense",{...saved,[defenseDomain(f.kind)]:roll.choice});}
  if(message.getFlag(ID,"status")!=="pending"||currentTurnKey(attacker)!==f.createdTurn||round!==roundKey(a)||prior!==defenseSnapshot(a))return null;
  const {defense,choice,rolls,pool,faces,gear,bonus,agiFree,reinforceFirst,healthMark,specialization}=roll;
  const response={requestId:message.id,targetUuid:uuid,round,prior,choice,pool,faces,gear,bonus,agiFree,reinforceFirst,healthMark:healthMark??"",specialization:specialization??null};
  const result=await chat(a,"Defense • "+a.name,`<p>Against ${esc(attacker.name)}: ${esc(defense.label??defense.state?.label??"No defense")}.</p>`+(defense.rolled?showRawDice(defense.dice):"")+ `<p>Base defense CR: ${defense.score==null?"base CR":defense.score+1}. Attack dice modifier: ${D.effectiveDefense(defense.score,choice??defense.state?.choice,ctx).attackModifier-(defense.bonus??0)}. ${defense.reaction?"One reaction used if resolved.":"No reaction spent."}</p>`,{defenseResponse:response},rolls);
  dispatchExchangeMessage(result);
  return result;
 }finally{prompting.delete(key);}
}
// On document creation all connected clients receive the same request. Only an
// active defender owner opens the player prompt; the primary GM handles NPCs.
const dispatched=new Set();
let defenseQueue=Promise.resolve(),exchangeQueue=Promise.resolve();
export function queueExchangeResolution(message,{auto=true}={}){
 const next=exchangeQueue.catch(warn).then(()=>resolveRequest(message,{auto}));
 exchangeQueue=next.catch(warn);return next;
}
export function dispatchExchangeMessage(message){
 dispatchConcentration(message);
 if(!message?.id||dispatched.has(message.id))return;
 const f=message.getFlag?.(ID,"request"),response=message.getFlag?.(ID,"defenseResponse"),successChoice=message.getFlag?.(ID,"successChoice");
 if(f?.workflow===2&&message.getFlag(ID,"status")==="pending"){
  dispatched.add(message.id);
  if(isPrimaryGM())queueExchangeResolution(message);
  else if(!game.user.isGM&&!R.supportKind(f.kind)){
   defenseQueue=defenseQueue.catch(warn).then(async()=>{
    for(const uuid of f.targets){
     const a=await uuidActor(uuid);
     if(a&&playerController(a)?.id===game.user.id&&await canRespondToExchange(message,uuid))await promptDefense(message,uuid);
    }
   }).catch(warn);
  }
 }else if(successChoice){
  dispatched.add(message.id);if(isPrimaryGM()){const parent=lookupMessage(successChoice.requestId);if(parent&&canAdjudicate(parent))queueExchangeResolution(parent);}
 }else if(response){
  dispatched.add(message.id);
  if(isPrimaryGM()){
   const parent=lookupMessage(response.requestId);
   if(parent?.getFlag(ID,"request")?.workflow===2&&canAdjudicate(parent)&&!(resolving.has(parent.id)&&requestAuthor(message)?.isGM))queueExchangeResolution(parent);
  }
 }
}
// Only used by simulated-client regression tests and explicit pending-card retries.
export async function waitForExchangeQueue(){await defenseQueue;await exchangeQueue;}
async function optionalReroll(a,t,res,rolls,cr,usedAssist,request=null,targetIndex=0){
 const opening=t.system.opening,assist=a.system.assist,key=roundKey(a);
 const availableAssist=!usedAssist&&assist.key===key&&!assist.used;
 const availableOpening=opening.key===roundKey(t)&&!opening.used&&(opening.source!==a.uuid||opening.self);
 const failed=res.faces.map((d,j)=>({d,j})).filter(x=>!x.d.success);
 const saved=request?.getFlag(ID,"rerollRecords")??[];
 const grant=request?.getFlag(ID,"pointReroll"),pointAvailable=!!grant&&targetIndex===0;
 const prior=saved.find(x=>x.index===targetIndex);
 if(prior){
  if(prior.source===null)return {res,reroll:null};
  const allowed=prior.source==="assist"?availableAssist:prior.source==="opening"?availableOpening:prior.source==="point"?!!grant&&targetIndex===0:false;
  if(!allowed||prior.cr!==cr||!(prior.source==="point"?res.faces[prior.die]:failed.some(x=>x.j===prior.die)))throw Error("A recorded reroll is no longer eligible; GM cancel or reconcile the request.");
  const msg=lookupMessage(prior.messageId);if(!msg||!requestAuthor(msg)?.isGM)throw Error("Recorded GM reroll no longer available.");
  const dice=res.faces.map(d=>({...d}));
  dice[prior.die].value=nativeFaces(msg,[dice[prior.die]],[prior.face])[0].value;
  return {res:R.evaluate(dice,cr,res.faces[0]?.modifier??0),reroll:prior.source};
 }
 if(!pointAvailable&&(!availableAssist&&!availableOpening||!failed.length))return {res,reroll:null};
 if(pointAvailable){
  const pick=await form("Shared point reroll • "+a.name,"<p>One paid reroll. Choose any retained die in the first target pool; keep the new face. Cancel pauses this exchange.</p>"+field("Die",select("die",res.faces.map((d,j)=>option(j,d.label+" = "+d.value)))),"Roll");
  if(!pick||!res.faces[Number(pick.die)])throw Error("Shared point reroll pending; resolve this exchange when ready.");
  const j=Number(pick.die),dice=res.faces.map(d=>({...d})),r=await rollPool([dice[j]]);dice[j].value=r.dice[0].value;
  const msg=await chat(a,"Shared point reroll • "+t.name,showRawDice(r.dice),{},r.rolls);
  await request.setFlag(ID,"rerollRecords",[...saved,{index:targetIndex,source:"point",die:j,cr,face:r.dice[0].value,messageId:msg.id}]);
  return {res:R.evaluate(dice,cr,res.faces[0]?.modifier??0),reroll:"point"};
 }
 const f=await form("Reroll • "+a.name,`<p>${availableOpening?"Opening available. ":""}${availableAssist?"Assist available.":""} At most one reroll on this check.</p>`+field("Failed die",select("die",[option(-1,"Skip"),...failed.map(x=>option(x.j,x.d.label+" = "+x.d.value))]))+field("Source",select("source",[...(availableOpening?[option("opening","Opening")]:[]),...(availableAssist?[option("assist","Assist")]:[])])),"Reroll");
 if(!f||Number(f.die)<0){
  if(request)await request.setFlag(ID,"rerollRecords",[...saved,{index:targetIndex,source:null}]);
  return {res,reroll:null};
 }
 if(!failed.some(x=>x.j===Number(f.die)))throw Error("Only a failed die may be rerolled.");
 if(!(f.source==="assist"&&availableAssist||f.source==="opening"&&availableOpening))throw Error("Choose an eligible reroll source.");
 let dice=res.faces.map(d=>({...d})),j=Number(f.die);const r=await rollPool([dice[j]]);dice[j].value=r.dice[0].value;
 if(request){
  const msg=await chat(a,"Reroll • "+t.name,showRawDice(r.dice),{},r.rolls);
  await request.setFlag(ID,"rerollRecords",[...saved,{index:targetIndex,source:f.source,die:j,cr,face:r.dice[0].value,messageId:msg.id}]);
 }else rolls.push(...r.rolls);
 return {res:R.evaluate(dice,cr,res.faces[0]?.modifier??0),reroll:f.source};
}
export function validateDeclaration(a,i,f){
 if(!f||!["weapon","ability"].includes(i.type))throw Error("Invalid attack item.");
 I.assertTraitAccess(a,i);
 if(!G.formAvailable(a,i))throw Error("Attack is not available in the current form.");
 if(CN.blockedWeapon(a,i))throw Error("Disarmed: retrieve the weapon before attacking.");
 if(i.system.exceptional&&a.system.activeExceptional!==i.id)throw Error("Select this exceptional item before using it.");
 const ability=i.type==="ability",kind=i.system.kind,healing=R.healKind(kind),support=R.supportKind(kind),damaging=["physical","mental"].includes(kind);
 if(!["physical","mental","control"].includes(kind)&&!support)throw Error("Not an attack or recovery ability.");
 if(f.workflow===2&&f.kind!==kind)throw Error("Declared attack type has changed.");
 if(typeof f.reaction!=="boolean"||f.reaction!==!!i.system.reaction||!Number.isInteger(f.actions)||f.actions<1||f.actions>(f.chargeId?5:3)||
  (f.reaction?f.actions!==1:f.actions<i.system.cost))throw Error("Illegal action cost.");
 if(!Object.hasOwn(R.STATS,f.stat)||!Number.isInteger(f.cr)||f.cr<1||f.cr>99)throw Error("Illegal attribute or CR.");
 const thrown=!!f.thrown;
 if(thrown&&(ability||!i.system.thrownRange||f.stat!=="AGI"))throw Error("Illegal thrown attack.");
 if(!thrown&&!statsFor(i.system.attributes).includes(f.stat))throw Error("Attribute is not eligible for this attack.");
 if(f.track!==(["MIG","AGI","END"].includes(f.stat)?"ph":"mh"))throw Error("Invalid injury track.");
 const skill=f.skillId?a.items.get(f.skillId):null;
 if(ability)UR.abilitySkill(a,i,skill,abilitySkillMap);
 if(f.skillId&&(!skill||!["skill","specialization"].includes(skill.type)))throw Error("Declared skill is not available.");I.assertTraitAccess(a,skill);
 if(!ability&&!i.system.creatureBasic&&(skill??null)!==weaponSkill(a,i,thrown))throw Error("Weapon attacks roll only the governing base combat Skill; specialization provides Weapon Points.");
 if(G.techniqueMastery(i)==="weapon"&&!weaponBound(i)&&f.weaponId&&!masteryWeapons(a).some(x=>x.id===f.weaponId))throw Error("Select an equipped weapon for this technique.");
 if(!Array.isArray(f.boosts)||f.boosts.some(k=>typeof k!=="string"))throw Error("Invalid boost selection.");
 if(!Array.isArray(f.distances)||f.distances.length!==f.targets?.length||typeof f.engaged!=="boolean")throw Error("Invalid declared distances.");
 const minimum=minimumFor(a,i,skill,f.distances,thrown);
 if(f.chargeId){
  if(!CH.eligibleCharge(i))throw Error("This ability cannot use Accumulating Effort.");
  const saved=f.payment?a.system.actionPayment?.charge:liveCharge(a);
  CH.validateCharge(saved,combatFor(a),f,minimum);
 }
 const {p,steps}=rollBoostPlan(a,i,{stat:f.stat,skill,thrown,boosts:f.boosts,actions:f.actions,minimum,reaction:f.reaction,weaponId:f.weaponId,charged:!!f.chargeId,allocation:f.allocation??null});
 const profile=rangeProfile(a,i,f,p),plan=R.rangePlan({...profile,base:i.system.cost,distances:f.distances,actions:f.chargeId?minimum:f.actions,reaction:f.reaction,engaged:f.engaged,quickRange:quickRangeFor(a,i,skill,thrown)});
 const attackType=T.attackLabel({item:i,thrown,ranged:profile.ranged,normal:profile.normal,support});
 if(f.targeting){
  const meta=f.targeting;
  if(!["automatic","manual","gm-override"].includes(meta.mode)||!T.sameIds(meta.targetIds,f.targets)||!Array.isArray(meta.distances)||meta.distances.length!==f.distances.length)throw Error("Invalid targeting snapshot.");
  if(meta.mode!=="gm-override"&&meta.distances.some((d,k)=>d!==null&&d!==f.distances[k]))throw Error("Declared range differs from measured range.");
  if(meta.mode!=="gm-override"&&meta.engaged!==null&&meta.engaged!==f.engaged&&!i.system.self)throw Error("Declared threat differs from automatic measurement.");
  if(meta.mode==="automatic"&&meta.distances.some(d=>d===null))throw Error("Automatic range requires all targets measured.");
  if(f.attackType&&f.attackType!==attackType)throw Error("Declared attack mode has changed.");
 }

 if(hasTag(profile.weapon,"reload")&&!profile.weapon.system.loaded)throw Error("Reload before firing.");

 planFootprint(i,p,f.areaShape??"",f.areaCells??f.targets);
 if(!ability&&p.A&&f.distances.some(d=>d>profile.normal))throw Error("Weapon sweep/scatter must stay within legal range/reach.");
 if((ability||f.workflow===2)&&(!f.p||Object.keys(R.PROPS).some(k=>p[k]!== (f.p[k]??0))))throw Error("Attack effects changed after declaration.");

 if(!Array.isArray(f.targets)||!f.targets.length||f.targets.some(t=>typeof t!=="string")||!Array.isArray(f.assigned)||!Array.isArray(f.pool))throw Error("Malformed attack request.");
 const expected=poolFor(a,f.stat,i,p,{skill,steps,specialization:f.specialization??null});
 if((f.pool.length<1||f.pool.length>R.retainedCount(expected,penalty(a,f.stat,f.track,f.agiFree))||(!f.adjustDice&&f.pool.length!==R.retainedCount(expected,penalty(a,f.stat,f.track,f.agiFree)))))throw Error("Pool changed after declaration.");
 const canonical=f.pool.map(d=>{const ix=expected.findIndex(x=>x.rank===d.rank&&x.label===d.label&&x.sides===d.sides&&R.rpAdjustment(x)===R.rpAdjustment(d));if(ix<0)throw Error("Illegal declared pool.");return expected.splice(ix,1)[0]});
 return {skill,ability,kind,healing,support,damaging,p,pool:canonical,range:profile.normal,rangePenalties:plan.penalties,rangeWeapon:profile.weapon,attackType,steps};
}
async function lastingChargePlan(a,i,f,targets,p,footprint){
 if(!f.chargeId)return {p,targets:new Set(targets.map(t=>t.uuid)),lateDice:false};
 const c=a.system.actionPayment?.charge,first=CH.firstRoundBoosts(c),late=c.boosts.slice(first.length);
 const plan=rollBoostPlan(a,i,{stat:f.stat,skill:a.items.get(f.skillId),boosts:first,actions:c.minimum+first.length,minimum:c.minimum,weaponId:f.weaponId,allocation:c.allocation??null});
 const firstRange=rangeProfile(a,i,f,plan.p).normal,lateArea=late.includes("A")||c.areaShape&&c.areaShape!==footprint.shape,lateRange=late.includes("R");
 let eligible=targets.filter((t,k)=>!lateRange||f.distances[k]<=firstRange);
 if((p?.D>1||hasTag(i,"regeneration"))&&lateArea&&eligible.length){
  const old=AP.areaPlan({points:plan.p.A,innate:!!i.system.area,shape:c.areaShape??"",cells:[]}),allowed=eligible;
  const f2=await form("Lasting footprint • "+i.name,"<p>Late Effort applies only on release. Choose targets inside the first-round footprint ("+esc(AP.areaText(old))+"). The GM confirms the original shape.</p>"+allowed.map((t,k)=>check("persist"+k,t.name,k<(old.shape==="single"?1:old.shape==="custom"?old.points:allowed.length))).join(""),"Confirm duration");
  if(!f2)return null;
  eligible=allowed.filter((t,k)=>f2["persist"+k]);AP.areaPlan({points:plan.p.A,innate:!!i.system.area,shape:old.shape,cells:eligible.map(t=>f.areaCells?.[targets.indexOf(t)]??t.uuid)});
 }
 return {p:plan.p,targets:new Set(eligible.map(t=>t.uuid)),lateDice:late.some(k=>["T","S","N"].includes(k))};
}
async function resolveRequest(message,{auto=false}={}){
 if(!canAdjudicate(message)||resolving.has(message.id))return;
 if(resolving.size){ui.notifications.warn("Finish the current exchange before resolving another.");return;}
 resolving.add(message.id);let committed=false;
 try{
 const f=message.getFlag(ID,"request"),a=await uuidActor(f.actorUuid);if(!a)throw Error("Attacker gone.");
 const author=requestAuthor(message);
 if(!author||(!author.isGM&&!a.testUserPermission(author,"OWNER")))throw Error("Request author is not an owner.");
 if(f.type==="consumable"){if(roundKey(a)!==f.createdRound||currentTurnKey(a)!==f.createdTurn)throw Error("Stale request.");await resolveConsumable(message,f,a,author);return;}
 const i=a.items.get(f.itemId);if(!i)throw Error("Declared item no longer exists.");
 if(f.chargeId&&!f.payment)throw Error("Accumulating Effort release requires its original payment receipt.");
 if(roundKey(a)!==f.createdRound||currentTurnKey(a)!==f.createdTurn)throw Error("Stale request: cancel and declare again.");
 const {skill,ability,kind,healing,support,damaging,p,pool,range,rangePenalties,rangeWeapon,attackType}=validateDeclaration(a,i,f);
 checkDeclaredAction(a,f,author);if(i.system.tags.includes("reload")&&!i.system.loaded)throw Error("Reload required.");
 let targets=[];for(const uuid of f.targets){const t=await uuidActor(uuid);if(!t)throw Error("Target is missing.");targets.push(t);}
 const footprint=planFootprint(i,p,f.areaShape??"",f.areaCells??f.targets);
 const sharedArea=footprint.area&&!support;
 if(new Set(targets.map(t=>t.uuid)).size!==targets.length||f.assigned.length!==pool.length||(!sharedArea&&(targets.length>pool.length||targets.some((t,k)=>!f.assigned.includes(k))))||f.assigned.some(k=>!Number.isInteger(k)||k<0||k>=targets.length)||(sharedArea&&f.assigned.some(k=>k!==0)))throw Error("Illegal target allocation.");
 if(i.system.self&&(targets.length!==1||targets[0].uuid!==a.uuid))throw Error("Self-target ability must target the caster.");
 if(targets.length>1&&!footprint.area)throw Error("Not an area ability.");
 if(f.areaCells){const docs=await Promise.all(f.targets.map(async uuid=>({uuid,token:await foundry.utils.fromUuid(uuid)})));if(JSON.stringify(areaCells(docs))!==JSON.stringify(f.areaCells))throw Error("Area targets moved; declare again.");}
 if(healing)for(const t of targets)assertHealing(t,kind,a);
 if(kind==="stabilize"&&targets.some(t=>!incapacitated(t)))throw Error("Stabilize requires an incapacitated recipient.");
 const supply=checkSupplies(a,i);
 if(f.targeting?.mode==="gm-override"&&!author.isGM)throw Error("Only the GM may override measured distances.");
 if((footprint.area&&!message.getFlag(ID,"areaConfirmed")||f.workflow!==2||!auto||f.targeting?.mode==="manual"&&!author.isGM&&!message.getFlag(ID,"rangeApproved"))&&!await confirmation("Confirm legal exchange",`<p>${esc(a.name)} → ${targets.map(t=>esc(t.name)).join(", ")}. ${esc(attackType)}. Normal range: ${range} ft. Distances: ${f.distances.map((d,k)=>d+" ft. (+"+rangePenalties[k]+" CR)").join(", ")}. ${footprint.area?"Area: "+AP.areaText(footprint)+". Confirm ALL affected targets (including allies), exact selected squares or standard template center/direction and legal range. ":""}Confirm distances, adjacent hostile threats, reach, positioning and reaction trigger. Adjacent hostile reported: ${f.engaged?"yes":"no"}.</p><p>${esc(i.system.description||i.system.tags)}</p>`))return;
 if(footprint.area&&!message.getFlag(ID,"areaConfirmed"))await message.setFlag(ID,"areaConfirmed",true);
 const lasting=await lastingChargePlan(a,i,f,targets,p,footprint);if(!lasting)return;
 let base=f.cr+CN.visualPenalty(a,f.visual,!support&&(i.type==="weapon"||kind==="physical"));
 if(f.agile&&!ability&&i.system.tags.includes("agile")&&a.system.action.attacks>0&&!a.system.action.agileUsed)base=Math.max(1,base-1);
 if(f.targeting?.mode==="manual"&&!author.isGM&&!message.getFlag(ID,"rangeApproved"))await message.setFlag(ID,"rangeApproved",true);
 // A v2 attack was already rolled in its own native chat card. New
 // comparisons never roll those dice again, including a manual GM retry.
 const locked=f.workflow===2?nativeFaces(message,pool,f.attackFaces):null;
 const defenses=[];
 if(locked){
  for(let k=0;k<targets.length;k++){
   const t=targets[k],uuid=f.targets[k];
   if(support){defenses.push(noDefense());continue;}
   if(!canDefend(t)){defenses.push(incapacitated(t)?noDefense():holdDefense(t,kind));continue;}
   let record=recordedDefense(message,uuid,t,kind);
   if(!record){
    // Wait for an online player (their own client prompts them). A GM can
    // always take over via the card, and NPCs/offline PCs prompt the GM.
    if(auto&&playerController(t))return;
    const response=await promptDefense(message,uuid,{manualGM:!auto});if(!response)return;
    record={defense:decodeDefense(response,message,t,kind)};
   }
   defenses.push(record.defense);
   if(record.defense.state){
    const list=message.getFlag(ID,"defensePreview")??[],state=record.defense.state;
    const prior=list.find(x=>x.actorUuid===t.uuid);
    if(!prior||JSON.stringify(prior.state)!==JSON.stringify(state))await message.setFlag(ID,"defensePreview",[...list.filter(x=>x.actorUuid!==t.uuid),{actorUuid:t.uuid,state}]);
   }
  }
 }
 let rows=[],allRolls=[],assistUsed=false,areaDice=sharedArea?locked:null;
 if(sharedArea&&!areaDice){const rolled=await rollPool(pool);areaDice=rolled.dice;allRolls.push(...rolled.rolls);}
 for(let k=0;k<targets.length;k++){
  const t=targets[k],d=locked?defenses[k]:support?noDefense():await prepareDefense(t,kind,D.attackContext(i,{...f,attackType},p));if(!d)return;
  const matchup=D.effectiveDefense(d.score,d.state?.choice??(d.stat?[d.stat,d.skillName,d.item?.type==="ability"?d.item.id:""]:null),D.attackContext(i,{...f,attackType},p));d.effectiveScore=d.score;d.matchup=matchup.mod;d.matchupLabel=matchup.label;d.attackModifier=matchup.attackModifier-(d.bonus??0);
  const cr=R.strikeCR(base+rangePenalties[k],d.score),assignedPool=pool.filter((_,j)=>f.assigned[j]===k);
  const rolled=sharedArea?{dice:areaDice,rolls:[]}:locked?{dice:locked.filter((_,j)=>f.assigned[j]===k),rolls:[]}:await rollPool(assignedPool);
  allRolls.push(...d.rolls,...rolled.rolls);
  let res=R.evaluate(rolled.dice,cr,d.attackModifier),reroll=null;
  if((!support||locked&&message.getFlag(ID,"pointReroll")&&k===0)&&(!sharedArea||k===0)){const rr=await optionalReroll(a,t,res,allRolls,cr,assistUsed,locked?message:null,k);res=rr.res;reroll=rr.reroll;if(reroll==="assist")assistUsed=true;if(sharedArea)areaDice=res.faces.map(d=>({...d}));}
  rows.push({t,d,res,reroll,targetUuid:f.targets[rows.length]});
 }
 if(locked){
  const comparison=rows.map(({t,d,res})=>({name:t.name,cr:res.cr,score:d.effectiveScore,baseScore:d.score,matchup:d.matchup,attackModifier:d.attackModifier,successes:res.successes,outcome:res.outcome}));
  await message.setFlag(ID,"comparison",comparison);
 }
 const hasFull=rows.some(r=>r.res.successes>0),hasMinor=!hasFull&&rows.some(r=>r.res.minor),critical=rows.some(r=>r.res.critical),rawH=damaging?R.criticalBudget(p.H,4):0;
 let used=Object.keys(a.system.harmUsed??{}).filter(k=>a.system.harmUsed[k]===roundKey(a));
 let remain=rawH;const allocation=[];let minor=null;
 const swordKey=roundKey(a),swordUses={...a.system.swordUses};
 let reservedBonus=0;const guardedStrike=(i.system.catalog||i.name)==="Guarded Strike";const availableSword=()=>false;
 for(const [idx,row] of rows.entries()){
  const {t,res}=row;const s=res.successes;let packet=false,bonus=0,bypass=0,cost=0,condition="",note="";
  const summary=showDice(res)+(row.d.used?`<p>${esc(row.d.label??"Defense")} ${row.d.rolled?"(new roll)":"(round defense)"} · CR ${row.d.effectiveScore==null?"base":row.d.effectiveScore+1}</p>`:"<p>No eligible active defense.</p>");
  if(healing){note=s?"Recovery succeeds.":"No recovery; the slot remains available.";}
  else if(kind==="stabilize"){note=s?"Stabilized; no health restored.":"No stabilization.";}
  else if(kind==="cleanse"&&s>0){
   const poison=i.system.catalog==="Antidote",greater=["Greater Restoration","Renew Vitality"].includes(i.system.catalog||i.name);
   const eligible=Object.keys(t.system.conditions??{}).filter(k=>!poison||k==="poisoned");
   const r=await form("Remove condition • "+t.name,summary+field("Condition (GM confirms eligible)",select("condition",[option("","No condition"),...eligible.map(k=>option(k,k))]))+field("Difficulty",select("need",[option(1,"Minor • 1 success"),option(2,"Serious • 2 successes",greater)])),"Resolve");
   if(!r)return;if(r.condition&&!eligible.includes(r.condition))throw Error("Condition no longer eligible.");
   if(r.condition&&s>=Math.max(greater?2:1,Number(r.need)))row.removeCondition=r.condition;
   note=row.removeCondition?"Remove "+row.removeCondition:"No condition removed.";
  }else if(kind==="cleanse"){note="No condition removed.";}
  else if(s>0&&CO.intervention(i)){note="One Success triggers the listed concentration countermeasure; no Harm or other paid effects.";cost=1;}
  else if(s>0){
   const tk=R.slug(t.uuid),canBonus=!used.includes(tk)?(sharedArea?rawH:remain):0;
   const options=[option("","No paid condition"),...U.affordableConditions(s,{damage:damaging,discountDisarm:availableSword("disarm",2)}).map(k=>option(k,U.CONDITION_NAMES[k]+" ("+(U.CONDITION_COST[k]-(k==="disarmed"&&availableSword("disarm",2)?1:0))+" success)"))];
   const recommendation=U.recommendedDamage({successes:s,bonus:canBonus,armor:t.system.guard.max,track:kind==="mental"?"mh":"ph",damaging,...G.typedDefense(t,i,G.techniqueMastery(i)==="weapon"&&f.weaponId?a.items.get(f.weaponId):rangeWeapon)});
   const quick=rows.length===1&&recommendation&&U.automationMode()!=="manual"&&!guardedStrike&&!(i.system.tags.includes("precise")||i.system.tags.includes("heavy")||/bypass/i.test(i.system.description));
   let formData=null;
   if(quick){
    const signature=[t.uuid,res.cr,s,canBonus,t.system.guard.max,t.system.mentalArmor??0,kind,recommendation.resistance??0,recommendation.weakness??0].join("|");
    const choice={signature,damage:recommendation.damage,track:kind==="mental"?"MH":"PH",successes:s,target:t.name,actorUuid:a.uuid};
    const priorChoice=message.getFlag(ID,"quickChoice");
    if(priorChoice?.signature!==signature)await message.setFlag(ID,"quickChoice",choice);
    const selected=messagesList().find(m=>{const q=m.getFlag?.(ID,"successChoice"),u=requestAuthor(m);return q?.requestId===message.id&&q.signature===signature&&["damage","custom"].includes(q.choice)&&u&&!u.isGM&&a.testUserPermission(u,"OWNER")&&u.id===author.id;});
    const desire=selected?.getFlag(ID,"successChoice")?.choice;
    if(U.automationMode()==="automatic"&&s===1&&i.type==="weapon"&&!desire&&(!author.isGM||auto))formData=recommendation.form;
    else if(U.automationMode()==="automatic"&&desire==="damage")formData=recommendation.form;
    else if(auto&&author.active&&!author.isGM&&!desire)return; // attacker chooses in chat, or GM takes over
    else if(desire!=="custom"){
     const decision=await form("Resolve • "+t.name,summary+'<div class="df-live-preview">Recommended: '+recommendation.damage+' '+choice.track+' Harm after weakness, armor and resistance. Spend 1 success on damage; remaining successes unused.</div><p>'+ (desire==="damage"?"The attacker chose standard damage.":"Choose standard damage or customize effects.")+'</p>',"Apply damage",[{key:"custom",label:"Customize effects"}]);
     if(!decision)return;if(decision.nav!=="custom")formData=recommendation.form;
    }
   }

   formData??=await form("Spend successes • "+t.name,summary+`<p>${esc(i.system.description||"Choose only effects legal for this attack.")}</p>`+(damaging?"<p><b>One damage packet is required (1 success).</b> Additional successes may buy effects.</p>"+(sharedArea?"<p>Full available H for this target: "+canBonus+"</p>":field("H bonus (available "+canBonus+")",number("harm",canBonus,0,canBonus)))+field("Armor bypass",select("bypass",[option(0,"None"),...(i.system.tags.includes("precise")||availableSword("bypass",4)?[option(1,"Ignore 1 armor • free")]:[]),...(s>=2&&(i.system.tags.includes("heavy")||/bypass|heavy weapon|guard bypass|armor bypass/i.test(i.system.description))?[option(2,"Ignore 2 armor • 1 extra success")]:[]),...(/ignore 2|bypass 2.*free/i.test(i.system.description)?[option(3,"Ignore 2 armor • free power effect")]:[])])):"")+field("Condition (GM confirms legal)",select("condition",options))+field("Other legal effect / narrative",'<input name="note" placeholder="Push 5 ft., etc.">')+field("Successes spent on other effect",number("extra",0,0,s))+((guardedStrike||availableSword("reserve",3))?check("reserve",guardedStrike?"Guarded Strike: spend 1 success for +1 to next defense roll this round":"Expert Swordsmanship: spend 1 success for +1 to next defense roll this round"):""),"Apply");if(!formData)return;
   packet=damaging;bonus=packet?(sharedArea?canBonus:Number(formData.harm)):0;if(!Number.isInteger(bonus)||bonus<0||bonus>canBonus)throw Error("Invalid H allocation.");
   if(packet){if(!sharedArea)remain-=bonus;bypass=Number(formData.bypass);if(bypass===1&&!i.system.tags.includes("precise")){if(!availableSword("bypass",4))throw Error("No free precise/mastery bypass.");swordUses.bypass=swordKey;}if(bypass===3&&!/ignore 2|bypass 2.*free/i.test(i.system.description))throw Error("No explicit free bypass.");if(bypass===2&&!(i.system.tags.includes("heavy")||/bypass|heavy weapon|guard bypass|armor bypass/i.test(i.system.description)))throw Error("This entry has no eligible armor bypass effect.");}
   condition=formData.condition;cost=(packet?1:0)+(packet&&bypass===2?1:0)+({distracted:1,prone:2,disarmed:2,restrained:2,impaired:2,frightened:2,staggered:3}[condition]??0)+Number(formData.extra);
   if(condition==="disarmed"&&availableSword("disarm",2)){cost--;swordUses.disarm=swordKey;}if(formData.reserve){if(!guardedStrike&&!availableSword("reserve",3))throw Error("Expert defense bonus already used.");cost++;reservedBonus++;if(!guardedStrike)swordUses.reserve=swordKey;}
   if(!Number.isInteger(Number(formData.extra))||Number(formData.extra)<0||!Number.isInteger(cost)||cost<0||cost>s)throw Error("Invalid success allocation.");
   if(condition&&!Object.hasOwn({distracted:1,prone:2,disarmed:2,restrained:2,impaired:2,frightened:2,staggered:3},condition))throw Error("Unknown condition.");
   note=formData.note;
  }
  const perfect=packet&&await choosePerfectDefense(t,row.d);
  allocation.push({id:R.slug(t.uuid),damage:packet,bonus,bypass,condition,note,row,perfect});
 }
 if(hasMinor&&!support){const opts=[option("","No mechanical benefit"),option("reposition","Reposition up to 5 ft. (manual)")].concat(rows.filter(r=>r.res.minor&&r.t.system.opening.key!==roundKey(r.t)).map(r=>option(r.t.uuid,"Opening on "+r.t.name)));
 const m=await form("Minor Success",`<p>No full successes across this activation. Choose one benefit only.</p>`+field("Benefit",select("minor",opts)),"Resolve");if(!m)return;minor=m.minor;}
 R.validateAllocations(allocation,rawH,used,{area:sharedArea});
 if(healing){
  const successful=rows.filter(r=>r.res.successes>0),budget=R.criticalBudget(p?.V??0,recoveryCapFor(a,i));
  if(successful.length===1)successful[0].recoveryBonus=budget;
  else if(successful.length>1&&budget){
   const split=await form("Share Recovery bonus",successful.map((r,k)=>field(r.t.name,number("bonus"+k,k===0?budget:0,0,budget))).join("")+"<p>Divide the single V bonus among successful recipients. Unspent bonus is lost.</p>","Apply");
   if(!split)return;
   const vals=successful.map((r,k)=>Number(split["bonus"+k]));if(vals.some(n=>!Number.isInteger(n)||n<0||n>budget)||vals.reduce((a,b)=>a+b,0)>budget)throw Error("V bonus must be shared.");
   successful.forEach((r,k)=>r.recoveryBonus=vals[k]);
  }
 }
 // All choices are committed only after validation. Mark status before updating documents.
 if(!canAdjudicate(message)||currentTurnKey(a)!==f.createdTurn)throw Error("Turn or request status changed; cancel and declare again.");
 if(a.items.get(f.itemId)!==i)throw Error("Attack item was removed; declare again.");
 checkDeclaredAction(a,f,author);validateDeclaration(a,i,f);
 if(healing)for(const t of targets)assertHealing(t,kind,a);
 const undo=Undo.capture([a,...targets],message.id);
 await message.setFlag(ID,"status","committing");committed=true;
 await commitDeclaredAction(a,f,author);
 if(supply)await supply.update({"system.quantity":supply.system.quantity-1});
 let patch={};if(!support&&combatFor(a)){patch["system.action.attacks"]=a.system.action.attacks+1;if(f.agile&&i.system.tags.includes("agile")&&a.system.action.attacks>0&&!a.system.action.agileUsed)patch["system.action.agileUsed"]=true;}
 if(assistUsed)patch["system.assist"]={...a.system.assist,used:true};
 const hUsed={...a.system.harmUsed};const lines=[];
 if(critical)lines.push("<p><b>Matching-dice critical:</b> bonus successes calculated separately per target. Normal H/V and success costs remain.</p>");
 for(const alloc of allocation){
  const {row:{t,d,res,reroll},damage,bonus,bypass,condition,note,perfect}=alloc;
  await commitDefense(t,d,f.meaningful);
  if(reroll==="opening")await t.update({"system.opening":{...t.system.opening,used:true}});
  let update={},resultText="";
  if(healing){
   const tr=kind==="heal-ph"?"ph":"mh",state=healingState(t,kind,a),amount=R.healingAmount(res.successes,alloc.row.recoveryBonus??0,recoveryCapFor(a,i));
   const ongoing=lasting.targets.has(t.uuid)?R.healingAmount(lasting.lateDice?Math.min(1,res.successes):res.successes,Math.min(alloc.row.recoveryBonus??0,lasting.p?.V??0),recoveryCapFor(a,i)):0;
   Object.assign(update,recoveryPatch(t,kind,amount,res.successes>0,hasTag(i,"regeneration")&&!!combatFor(t),a,ongoing));
   const healed=update["system."+tr+".value"]-t.system[tr].value;
   resultText="Restored "+healed+" "+tr.toUpperCase()+" (pool "+amount+"); "+healingStatus(R.nextHealing(state,res.successes>0))+".";
  }
  if(kind==="stabilize"&&res.successes>0)update["system.stabilized"]=true;
  if(kind==="cleanse"&&alloc.row.removeCondition)update["system.conditions.-="+alloc.row.removeCondition]=null;
  if(damage){const tr=kind==="mental"?"mh":"ph",packet=R.applyPacket({harmBonus:bonus,guard:t.system.guard.max,track:tr,perfect,bypass:bypass===3?2:bypass,...G.typedDefense(t,i,G.techniqueMastery(i)==="weapon"&&f.weaponId?a.items.get(f.weaponId):rangeWeapon)});
   update["system."+tr+".value"]=Math.max(0,t.system[tr].value-packet.damage);if(perfect&&combatFor(t)){update["system.roundDefense.perfectReady"]=false;update["system.roundDefense.perfectSpent"]=true;}if(packet.damage>0)update["system.stabilized"]=false;if(bonus)hUsed[alloc.id]=roundKey(a);
   resultText=G.harmBreakdown(packet,{type:G.damageType(i),track:tr,bypass:bypass===3?2:bypass});
  }
  if(condition){update["system.conditions"]={...t.system.conditions,[condition]:{track:kind==="mental"?"mh":"ph",turns:lasting.targets.has(t.uuid)?Math.max(1,lasting.p?.D??0):1,source:a.uuid,skipTurn:activeTurn(t)?t.system.turnKey:""}};resultText+=" • "+esc(condition);}
  if(minor===t.uuid) {const self=availableSword("self",1);if(self)swordUses.self=swordKey;update["system.opening"]={key:roundKey(t),source:a.uuid,used:false,self};resultText+=" • Opening";}
  if(Object.keys(update).length){await t.update(update);if(t.system.chargedAbility?.id)await checkChargeConcentration(t);}
  const intervention=CO.intervention(i);if(res.successes&&intervention&&t.system.chargedAbility?.id){await checkChargeConcentration(t,intervention);resultText+=" • Concentration countermeasure";}
  lines.push(`<h4>${esc(t.name)}</h4>${showDice(res)}<p>${d.used?esc(d.label??"Defense")+" • CR "+(d.effectiveScore==null?"base":d.effectiveScore+1)+(d.matchup?" • "+esc(d.matchupLabel):"")+(d.reaction?" (reaction)":"")+". ":""}${resultText} ${esc(note)}</p>`);
 }
 patch["system.harmUsed"]=hUsed;patch["system.swordUses"]=swordUses;if(reservedBonus)patch["system.defenseBonus"]=Math.min(3,(a.system.defenseBonus??0)+reservedBonus);if(Object.keys(patch).length)await a.update(patch);
 if(hasTag(rangeWeapon,"reload"))await rangeWeapon.update({"system.loaded":false});
 if(i.system.exceptional||rangeWeapon?.system.exceptional||G.gearStep(a,f.stat,skill,i)?.exceptional)await a.update({"system.exceptionalScene":encounter(a)});
 // Award only after all outcomes are resolved, once per activation and eligible defender.
 await award(a,f.stat,ability?i:(skill??(a.system.advance?await ensureSkill(a,f.skillName):null)),f.chargeId?CH.chargeMarkActions(a.system.actionPayment.charge):f.actions,{meaningful:f.meaningful,weapon:!ability?i:null,thrown:!!f.thrown,parents:!ability&&skill?.type==="specialization"?[skill.system.parent]:[],extra:[],masteryWeaponId:f.weaponId,governingSkill:skill});
 
 Undo.finish(undo);
 await message.setFlag(ID,"finalSummary",lines.map(x=>x.replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim()));
 await message.setFlag(ID,"status","resolved");if(globalThis.Hooks?.callAll)Hooks.callAll("deedforgedAttackResolved",{message,actor:a,item:i,rows,request:f});await chat(a,"Resolved • "+i.name,lines.join("")+(minor==="reposition"?"<p>Minor Success: reposition 5 ft. manually.</p>":"")+`<p>${f.meaningful?"Meaningful Marks recorded after the exchange.":"Practice: no Marks."} • ${f.chargeId?"Accumulated Effort released • no extra actions":actionSummaryHtml(a,f.actions,f.reaction)}</p>`,{},allRolls);
 }catch(e){if(committed){try{await message.setFlag(ID,"status","error")}catch{};warn(Error("Exchange partially committed; GM reconcile manually. "+e.message))}else warn(e);}
 finally{resolving.delete(message.id)}
}
export {resolveRequest};
// Owner-initiated correction: not a fresh heal, not a free action or Mark.
// The same healingLog remains authoritative for automated attacks and consumables.
export async function resetHealingSlot(t,kind){
 owned(t);if(!HT.HEAL_TRACKS.includes(kind))throw Error("Unknown healing track.");
 const key=healingEncounter(t),before=healingState(t,kind);
 if(!RT.healPip(before,kind).resettable)return;
 const f=await form("Reset "+kind.slice(-2).toUpperCase()+" healing • "+t.name,field("Situational reason",'<input name="reason" maxlength="200" placeholder="New scene, GM-approved exception, correction…">')+"<p>Restores one healing slot and clears attempts for this track only. No health is restored. Confirm the GM agrees.</p>"+check("agree","GM agreed to this correction"),"Reset healing");
 if(!f)return;
 if(!f.reason?.trim()||!f.agree)throw Error("Enter a reason and confirm the GM agreed.");
 await actionMutation(t,async()=>{
  owned(t);
  if(healingEncounter(t)!==key||JSON.stringify(healingState(t,kind))!==JSON.stringify(before))throw Error("Healing state changed. Reopen the tracker.");
  await t.update(RT.healResetPatch(kind,key));
 });
 globalThis.Hooks?.callAll?.("deedforgedActionsChanged",t);
 await chat(t,"Healing slot reset",'<p class="df-rule-'+kind.slice(-2)+'">'+esc(kind.slice(-2).toUpperCase()+" heal • "+f.reason.trim().slice(0,200))+'</p><p>1 slot restored; no health, action, reaction or Mark gained.</p>');
}
export async function adjustActionTracker(t,kind,delta){
 owned(t);
 return actionMutation(t,async()=>{
  owned(t);const p=RT.actionAdjustment(t.system.action,kind,delta);if(!p.changed)return;
  await t.update({[p.key]:p.value});globalThis.Hooks?.callAll?.("deedforgedActionsChanged",t);
 });
}
export async function correctHealing(t){
 requireGM();owned(t);const key=healingEncounter(t);
 const f=await form("Correct encounter healing • "+t.name,field("Track",select("kind",[option("heal-ph","Physical"),option("heal-mh","Mental")]))+field("Eligibility",select("state",[option("available","Available (0 attempts)"),option("retry","One failed attempt"),option("exhausted","Two failed attempts (still available)"),option("healed","Successful heal used")]))+field("Reason",'<input name="reason" placeholder="Required: explain correction">')+"<p>Correct only eligibility, not health. Applies to the current encounter or challenge.</p>","Correct");if(!f)return;
 if(!HT.HEAL_TRACKS.includes(f.kind)||!["available","retry","exhausted","healed"].includes(f.state)||!f.reason?.trim())throw Error("Choose a track, state and reason.");
 if(healingEncounter(t)!==key)throw Error("Encounter changed. Reopen correction.");
 const attempts={available:0,retry:1,exhausted:2,healed:1}[f.state],state={key,attempts,success:f.state==="healed"};
 await t.update({"system.healingLog":{...t.system.healingLog,[f.kind]:state}});
 await chat(t,"GM healing correction","<p>"+esc(f.kind.slice(-2).toUpperCase()+" • "+HT.slotText(state)+" • "+f.reason)+"</p>");
}
export async function manualRecovery(t){
 requireGM();if(combatFor(t))throw Error("Skill treatment is downtime only. Use a named healing power in combat.");
 const f=await form("Record downtime treatment • "+t.name,field("Health",select("kind",[option("heal-ph","PH"),option("heal-mh","MH")]))+field("Full successes",number("successes",1,0,4))+"<p>Roll the appropriate skill first. Basic care uses stat + skill at CR 3, after meaningful treatment with appropriate tools or support. Enter 0 on failure or minor success; no Recovery bonus.</p>","Record");
 if(!f)return;const n=Number(f.successes);if(!R.healKind(f.kind)||!Number.isInteger(n)||n<0||n>4)throw Error("Invalid treatment result.");
 const tr=f.kind==="heal-ph"?"ph":"mh";if(t.system[tr].value>=t.system[tr].max)throw Error("Recipient is not injured.");
 await t.update(recoveryPatch(t,f.kind,n,n>0));await chat(t,"Downtime treatment","<p>"+esc(healingStatus(healingState(t,f.kind)))+" • "+n+" healing (capped by maximum).</p>");
}
function consumableSpec(i){
 const t=String(i.system.tags).match(/(?:^|[ ,;])potion-(ph|mh)-(2|4)(?:$|[ ,;])/);
 return t?{kind:"heal-"+t[1],amount:Number(t[2])}:hasTag(i,"antidote-supply")?{kind:"cleanse"}:hasTag(i,"bandage")?{kind:"stabilize"}:null;
}
export const isConsumable=i=>i?.type==="gear"&&!!consumableSpec(i);
export async function declareConsumable(a,i){
 owned(a);requireAction(a,1);if(!G.formAvailable(a,i)||i.system.exceptional&&a.system.activeExceptional!==i.id)throw Error("This item is unavailable; select it in Gear.");if(!isConsumable(i)||i.system.quantity<1)throw Error("No usable dose.");
 if(consumableSpec(i)?.kind==="stabilize")throw Error("Bandages are ordinary medical supplies now; no separate stabilization action.");
 const targets=targetDocs();if(targets.length>1)throw Error("Choose one recipient.");
 const t=targets[0]??{uuid:a.uuid,actor:a},measured=t.actor===a?0:measureDistance(a,t);
 const distanceAnswer=measured===null?await form("Distance to recipient",field("Distance (ft.)",number("distance","",0,10000)),"Confirm"):null;
 if(measured===null&&(!distanceAnswer||String(distanceAnswer.distance??"").trim()===""))return;const dist=measured??Number(distanceAnswer.distance);
 if(dist>5)throw Error("Recipient must be within 5 feet.");
 if(messagesList().some(m=>{const r=m.getFlag?.(ID,"request");return r?.actorUuid===a.uuid&&r.createdTurn===currentTurnKey(a)&&["pending","committing"].includes(m.getFlag(ID,"status"));}))throw Error("Finish or cancel the pending action first.");
 const spec=consumableSpec(i);
 if(R.healKind(spec.kind))assertHealing(t.actor,spec.kind,a);
 if(spec.kind==="cleanse"&&!t.actor.system.conditions.poisoned)throw Error("No matching poisoned condition.");
 if(spec.kind==="stabilize"&&!incapacitated(t.actor))throw Error("Recipient must be incapacitated.");
 const data={type:"consumable",actorUuid:a.uuid,itemId:i.id,targets:[t.uuid],actions:1,reaction:false,createdRound:roundKey(a),createdTurn:currentTurnKey(a)};
 if(combatFor(a)){const receipt=declarePayment(a,i,data);await spend(a,1,false,{expectedTurn:data.createdTurn,patch:{"system.actionPayment":receipt}});data.payment=receipt.id;}
 const m=await chat(a,"Declared • "+i.name,"<p>"+esc(a.name)+" → "+esc(t.actor.name)+" • 1 action, one dose. "+esc(actionSummary(a,1))+". GM confirms reach and eligibility; actions paid at declaration.</p><button type='button' data-deed-resolve>Resolve exchange (GM)</button><button type='button' data-deed-cancel>Cancel request (GM)</button>",{request:data,status:"pending"});
 if(isPrimaryGM())await resolveRequest(m);
}
async function resolveConsumable(message,f,a,author){
 const i=a.items.get(f.itemId),spec=i&&consumableSpec(i);
 if(!i||i.type!=="gear"||!spec||i.system.quantity<1||f.targets?.length!==1)throw Error("Invalid consumable request.");
 const t=await uuidActor(f.targets[0]);if(!t)throw Error("Recipient missing.");
 const paid={...f,actions:1,reaction:false};checkDeclaredAction(a,paid,author);
 let patch={};if(R.healKind(spec.kind)){
  const tr=spec.kind==="heal-ph"?"ph":"mh";if(t.system[tr].value>=t.system[tr].max)throw Error("Recipient is not injured.");
  patch={};
 }else if(spec.kind==="cleanse"){if(!t.system.conditions.poisoned)throw Error("No matching poisoned condition.");patch["system.conditions.-=poisoned"]=null;}
 else{if(!incapacitated(t))throw Error("Recipient must be incapacitated.");patch["system.stabilized"]=true;}
 if(!await confirmation("Use "+i.name,"<p>Confirm recipient is within reach (5 ft.), matching poison or injury if relevant, and one dose will be spent. Potions use that health track's successful healing slot.</p>"))return;
 if(!canAdjudicate(message)||currentTurnKey(a)!==f.createdTurn)throw Error("Request no longer current.");
 let careRoll=null,careResult=null,careSkill=null,careStat=null,restore=0;
 if(R.healKind(spec.kind)){
  assertHealing(t,spec.kind,a);
  careStat=spec.kind==="heal-ph"?"REA":"PRE";
  const name=spec.kind==="heal-ph"?"Medicine":"Resolve";
  careSkill=skillItem(a,name,"skill")??(a.system.advance?await ensureSkill(a,name):null);
  const dice=await pickDice(poolFor(a,careStat,careSkill),penalty(a,careStat,"mh"),"Care • choose dice");if(!dice)return;
  careRoll=await rollPool(dice);careResult=R.evaluate(careRoll.dice,3);
  restore=R.potionHealing(careResult.successes,spec.amount);
  patch=recoveryPatch(t,spec.kind,restore,true,false,a);
 }
 if(!canAdjudicate(message)||currentTurnKey(a)!==f.createdTurn)throw Error("Request changed during care roll.");
 await message.setFlag(ID,"status","committing");
 try{await commitDeclaredAction(a,paid,author);await i.update({"system.quantity":i.system.quantity-1});await t.update(patch);if(careRoll)await award(a,careStat,careSkill,1,{meaningful:true});await message.setFlag(ID,"status","resolved");await chat(a,"Used • "+i.name,(careResult?showDice(careResult):"")+"<p>"+esc(t.name)+" • "+(careRoll?"Restore up to "+restore+" "+spec.kind.slice(-2).toUpperCase()+" (1 + full successes, dose cap "+spec.amount+")":"Condition care")+"; one dose spent. "+(careRoll?"Care skill and attribute earn Marks; item does not.":"No Marks.")+"</p>",{},careRoll?.rolls??[]);}catch(e){await message.setFlag(ID,"status","error");throw e;}
}

export function strideRate(a,i=null,difficult=false){
 const r=R.rank(i?i.system.modeMarks:a.system.movement.marks,"movement"),speed=Math.max(5,R.speed(r)-(a.system.guard.armor==="heavy"?5:0));
 return Math.max(5,R.roundFeet(speed/(difficult?2:1)*CN.proneRate(a)));
}
export function strideState(a){
 const state=a.system.stride;
 if(!combatFor(a)||state?.key!==currentTurnKey(a))return {key:currentTurnKey(a),remaining:0,modeId:"",difficult:false,meaningful:true};
 return {...state,remaining:Math.max(0,Number(state.remaining)||0)};
}
export function movementPlan(a,distance){
 const state=strideState(a),mode=state.modeId?a.items.get(state.modeId):null;
 const rate=strideRate(a,mode,state.difficult);
 const raw=Math.max(0,Number(state.rawMoved)||0),nextRaw=raw+Math.max(0,distance);
 const charged=Math.max(0,R.roundFeet(nextRaw)-R.roundFeet(raw));
 const n=Math.max(0,Math.ceil((charged-state.remaining-1e-7)/rate));
 return {n,rate,mode,charged,state:{...state,rawMoved:nextRaw,remaining:Math.max(0,state.remaining+n*rate-charged)}};
}
export async function markMovement(a,i,meaningful=true){
 const info=[];if(!meaningful||!a.system.advance)return info;
 const key=encounter(a),log={...a.system.movementLog},up={};
 if(log.ground!==key){const old=a.system.movement.marks,m=R.mark(old,1,"movement");up["system.movement.marks"]=m;log.ground=key;if(R.rank(m,"movement")>R.rank(old,"movement"))info.push("MOV breakthrough → "+R.speed(R.rank(m,"movement"))+" ft.");}
 if(i&&log[i.id]!==key){const old=i.system.modeMarks,m=R.mark(old,1,"movement");await i.update({"system.modeMarks":m});log[i.id]=key;if(R.rank(m,"movement")>R.rank(old,"movement"))info.push(i.name+" breakthrough → "+R.speed(R.rank(m,"movement"))+" ft.");}
 if(Object.keys(up).length||i)await a.update({...up,"system.movementLog":log});
 return info;
}
export async function spendMapMovement(a,distance,turn){
 if(!Number.isFinite(distance)||distance<=0)return;
 return actionMutation(a,async()=>{
  if(currentTurnKey(a)!==turn||!combatFor(a))throw Error("The turn changed during token movement; GM review the movement cost.");
  if(a.system.conditions.restrained)throw Error("Restrained: voluntary movement is zero.");
  const plan=movementPlan(a,distance);requireAction(a,plan.n,false,{movement:true});
  await a.update({...actionPatch(a,plan.n,false,{movement:true}),"system.stride":plan.state});
  const info=await markMovement(a,plan.mode,plan.state.meaningful!==false);
  if(plan.n>0||info.length)await chat(a,"Movement",`<p>${plan.charged} ft. of movement allowance used • ${actionSummaryHtml(a,plan.n)} • ${Number(plan.state.remaining.toFixed(2))} ft. left in paid Stride.</p>`+info.map(x=>"<p>"+esc(x)+"</p>").join(""));
  return plan;
 });
}
export async function move(a){
 owned(a);requireAction(a,1);
 const modes=a.items.filter(i=>i.type==="mode"),remaining=combatFor(a)?a.system.action.value:3;
 const f=await form("Stride • "+a.name,(combatFor(a)?`<p><b>${remaining}/${a.system.action.max} actions remaining.</b> Buy Stride distance here, then move your token; the same distance won't be charged again.</p>`:"")+field("Movement type",select("mode",[option("","Ground • "+strideRate(a)+" ft."),...modes.map(i=>option(i.id,i.name+" • "+strideRate(a,i)+" ft."))]))+field("Stride actions",number("n",1,1,remaining))+check("difficult","Untrained difficult terrain / swim / climb / crawl (double cost)")+check("meaningful","Purposeful movement attempt in current encounter/challenge",true),"Stride");if(!f)return;
 if(a.system.conditions.restrained)throw Error("Restrained: voluntary movement is zero.");
 const n=Number(f.n),i=a.items.get(f.mode),difficult=!!f.difficult;if(!Number.isInteger(n)||n<1||n>3)throw Error("Choose 1–3 Stride actions.");if(f.mode&&i?.type!=="mode")throw Error("Invalid movement mode.");
 const rate=strideRate(a,i,difficult),dist=rate*n,prior=strideState(a),same=prior.modeId===(i?.id??"")&&prior.difficult===difficult;
 const state={key:currentTurnKey(a),remaining:(same?prior.remaining:0)+dist,rawMoved:prior.rawMoved??0,modeId:i?.id??"",difficult,meaningful:!!f.meaningful};
 await spend(a,n,false,{movement:true,expectedTurn:state.key,patch:{"system.stride":state}});
 // At the table, the declaration itself is a meaningful attempt. The token
 // movement path shares the encounter cap and never grants another Mark.
 const info=await markMovement(a,i,!!f.meaningful);
 await chat(a,"Stride",`<p>${actionSummaryHtml(a,n)} • up to <b>${dist} ft.</b> using ${esc(i?.name??"ground")}.${combatFor(a)?" Move token now; "+Number(state.remaining.toFixed(2))+" ft. prepaid. Unused distance expires on your next non-movement action or turn end.":" Move token manually."}</p>${info.map(x=>"<p>"+esc(x)+"</p>").join("")}`)
}
export async function simpleAction(a,kind){
 if(kind==="reserve")throw Error("Reserve Defense was removed. You receive one reaction per round.");
 else if(kind==="stand"){await spend(a,1);await a.update({"system.conditions.-=prone":null});}
 else if(kind==="assist"){
  const t=targetDocs()[0]?.actor;if(!t||t.uuid===a.uuid)throw Error("Target a different ally.");if(!t.isOwner&&!game.user.isGM){await spend(a,1);await chat(a,"Assist request",`<p>${esc(a.name)} assists ${esc(t.name)}. GM: grant one reroll on ally’s sheet (or resolve manually).</p>`,{assistRequest:{actor:a.uuid,target:t.uuid,turn:currentTurnKey(a)}});return;}
  await spend(a,1);await t.update({"system.assist":{key:roundKey(t),used:false,source:a.uuid}});
 }else if(kind==="interact"){await spend(a,1);if(a.system.conditions?.disarmed)await a.update({"system.conditions.-=disarmed":null});}else if(kind==="escape"){if(!a.system.conditions?.restrained)throw Error("Not restrained.");const f=await form("Escape restraint",field("Attribute",select("stat",statOptions("MIG")))+field("Skill",select("skill",broadSkills().map(s=>option(s.name,s.name,s.name==="Athletics")))),"Attempt escape");if(!f)return;const sk=await ensureSkill(a,f.skill),pool=await pickDice(poolFor(a,f.stat,sk),penalty(a,f.stat,["MIG","AGI","END"].includes(f.stat)?"ph":"mh"));if(!pool)return;await spend(a,1);const roll=await rollPool(pool),res=R.evaluate(roll.dice,3);if(res.successes)await a.update({"system.conditions.-=restrained":null});await award(a,f.stat,sk,1);return chat(a,"Escape restraint",showDice(res),{},roll.rolls);}else throw Error("Unknown action.");
 await chat(a,kind==="reserve"?"Reserve Defense":kind[0].toUpperCase()+kind.slice(1),"<p>"+actionSummary(a,1)+". No roll: no automatic Marks.</p>");
}
export async function rest(a){
 owned(a);if(combatFor(a))throw Error("Rest outside active combat.");
 const f=await form("Rest",field("Rest type",select("kind",[option("short","10-minute safe rest (+1 each)"),option("night","8-hour safe night (+3 each)"),option("day","24-hour safe day (+6 each)")])), "Recover");if(!f)return;
 const n=R.REST_AMOUNTS[f.kind];if(!n)throw Error("Invalid rest type.");
 const key=encounter(a),log=a.system.restLog??{},bucket=f.kind==="short"?"short":"long";
 if(log[bucket]===key||f.kind==="short"&&a.system.restKey===key)throw Error("This rest already used in the current recovery period.");
 if(f.kind!=="short"&&!game.user.isGM)throw Error("Ask the GM to approve and apply a night or day on your sheet.");
 if(!await confirmation("Confirm safe rest","<p>Time and safety must be real in the story. The GM starts a new meaningful recovery period when appropriate.</p>"))return;
 const ph=Math.min(a.system.ph.max,a.system.ph.value+n),mh=Math.min(a.system.mh.max,a.system.mh.value+n);
 await a.update({"system.ph.value":ph,"system.mh.value":mh,"system.restKey":key,"system.restLog":{...log,[bucket]:key},...(ph>0&&mh>0?{"system.stabilized":false}:{})});await chat(a,"Rest",`<p>Restored up to ${n} PH and MH. No Marks.</p>`);
}
export async function resetRound(a,key){if(a.system.roundKey===key)return;const expired=a.system.chargedAbility?.id&&!CH.currentCharge(a.system.chargedAbility,combatFor(a));await a.update({...(expired?{"system.chargedAbility.id":""}:{}),"system.roundKey":key,"system.roundDefense.key":"","system.roundDefense.score":null,"system.roundDefense.choice":null,"system.roundDefense.perfectReady":false,"system.roundDefense.perfectSpent":false,"system.guard.value":a.system.guard.max,"system.action.reaction":a.type==="creature"&&a.system.creatureRole==="Mob"?0:1,"system.action.reserve":0,"system.harmUsed":{},"system.opening":{},"system.assist":{},"system.defenseBonus":0});}
export async function startTurn(a,key){if(a.system.turnKey===key)return;const stagger=!!a.system.conditions.staggered;await a.update({"system.turnKey":key,"system.stride.key":"","system.stride.rawMoved":0,"system.stride.remaining":0,"system.stride.modeId":"","system.action.value":Math.max(0,a.system.action.max-(stagger?1:0)),"system.action.reserve":0,"system.action.attacks":0,"system.action.agileUsed":false});}
export async function settleRecovery(a){
 const pending=a.system.recoveryPending??{};if(!Object.keys(pending).length)return;
 const patch={"system.recoveryPending":{}};for(const [k,entry] of Object.entries(pending))if(["ph","mh"].includes(k))patch["system."+k+".value"]=Math.min(a.system[k].max,a.system[k].value+(entry.amounts??[]).reduce((n,m)=>n+m,0));
 await a.update(patch);
}
export async function endTurn(a){const patch={};if(a.system.chargedAbility?.id&&Number(a.system.turnKey?.split(":")[1])>=a.system.chargedAbility.round+2){patch["system.chargedAbility.id"]="";}const pending=a.system.recoveryPending??{};for(const [tr,entry] of Object.entries(pending)){if(!["ph","mh"].includes(tr))continue;if(entry.skipTurn&&entry.skipTurn===a.system.turnKey){patch["system.recoveryPending."+tr+".skipTurn"]="";continue;}const [n,...left]=entry.amounts??[];patch["system."+tr+".value"]=Math.min(a.system[tr].max,a.system[tr].value+(n??0));if(left.length)patch["system.recoveryPending."+tr+".amounts"]=left;else patch["system.recoveryPending.-="+tr]=null;}for(const [k,v] of Object.entries(a.system.conditions)){if(Number(v.turns)===0)continue;if(v.skipTurn===a.system.turnKey){patch["system.conditions."+k+".skipTurn"]="";continue;}if(v.turns>1)patch["system.conditions."+k+".turns"]=v.turns-1;else patch["system.conditions.-="+k]=null;}if(Object.keys(patch).length)await a.update(patch);}
export async function resetEncounter(a){requireGM();owned(a);await a.update({"system.roundDefense.key":"","system.roundDefense.score":null,"system.roundDefense.choice":null,"system.roundDefense.perfectReady":false,"system.roundDefense.perfectSpent":false,"system.guard.value":a.system.guard.max,"system.action.value":a.system.action.max,"system.action.reaction":a.type==="creature"&&a.system.creatureRole==="Mob"?0:1,"system.action.reserve":0,"system.action.attacks":0,"system.action.agileUsed":false,"system.harmUsed":{},"system.opening":{},"system.assist":{},"system.defenseBonus":0,"system.roundKey":"","system.turnKey":"","system.stride.key":"","system.stride.rawMoved":0,"system.stride.remaining":0,"system.stride.modeId":"","system.actionPayment.used":true,"system.chargedAbility.id":""});}
// End of an encounter: refresh every PC sheet (and unlinked PC tokens in
// that encounter), but do not disturb characters fighting in another combat.
export async function finishCombat(combatId,participants=[]){
 requireGM();
 const busy=new Set(Array.from(game.combats??[]).filter(c=>c.id!==combatId&&c.started)
  .flatMap(c=>Array.from(c.combatants??[]).map(x=>x.actor?.uuid).filter(Boolean)));
 const ended=new Map(participants.filter(Boolean).map(a=>[a.uuid,a]));
 const pcs=new Map([...Array.from(game.actors??[]),...ended.values()].filter(a=>a?.type==="character").map(a=>[a.uuid,a]));
 const targets=new Map([...ended,...pcs]);
 let refreshed=0;
 for(const [uuid,a] of targets){
  if(busy.has(uuid))continue;
  try{
   await actionMutation(a,async()=>{
    // Preserve preexisting recovery settlement for every ended combatant,
    // including creatures. Clearing combat bookkeeping never heals on its own.
    if(ended.has(uuid)){await settleRecovery(a);if(a.system.chargedAbility?.id)await a.update({"system.chargedAbility.id":""});}
    if(pcs.has(uuid)){
     movementLocks.delete(uuid);
     await resetEncounter(a);
     globalThis.Hooks?.callAll?.("deedforgedActionsChanged",a);
     refreshed++;
    }
   });
  }catch(e){warn(e);}
 }
 return refreshed;
}
export async function newChallenge(){if(!game.user.isGM)throw Error("GM only.");const f=await form("New meaningful challenge",field("Label",'<input name="label" placeholder="e.g. Washed road crossing">'),"Begin");if(!f)return;await game.settings.set(ID,"challenge",foundry.utils.randomID()+" • "+(f.label||"New challenge"));ui.notifications.info("Deedforged: new challenge — movement and healing limits renewed outside combat.");}
export async function customAbilityDraft(a,{name="",extraSkills=[],starterSlot="",excludeBond=false,companionOnly=false,startingRank=0,existingNames=[],originTrait=""}={}){
 owned(a);await loadCatalog();
 const skills=[...new Set(companionOnly?extraSkills:[...a.items.filter(x=>["skill","specialization"].includes(x.type)).map(x=>x.name),...catalog.filter(x=>["skill","specialization"].includes(x.type)).map(x=>x.name),...extraSkills])].filter(x=>x&&(!startingRank||SK.BASE_SKILLS.includes(x))).sort((x,y)=>x.localeCompare(y));
 const ctx={gm:game.user.isGM,skills,catalog:[...catalog,...a.items],excludeBond,companionOnly,originTraits:companionOnly?[]:I.originTraits(a.system),startingRank,slot:starterSlot,names:()=>companionOnly?existingNames:a.items.filter(i=>i.type==="ability").map(i=>i.name)};
 return validatedDialog({title:(starterSlot?"Design starting power "+starterSlot:"Create power")+" • "+a.name,label:startingRank?"Save power":"Create power",width:700,initial:{name,originTrait},content:raw=>PB.powerFormHTML(raw,ctx),validate:raw=>PB.validatePower(raw,ctx),wire:(root,form)=>PB.wirePowerForm(root,form,ctx)});
}
export async function createCustomAbility(a,opts={}){
 const data=await customAbilityDraft(a,opts);if(!data)return;
 if(A.hasName(a,data.name))throw Error("This ability already exists. Give each independent variant a distinct name.");
 I.assertTraitAccess(a,data);
 const [made]=await a.createEmbeddedDocuments("Item",[data]);if(made.system.kind==="bond")ui.notifications.info("Companion Bond learned. Open Companions to create its sheet.");return made;
}
export async function learn(a,{types=null}={}){
 owned(a);await loadCatalog();const allAvailable=catalog.filter(i=>i.type!=="companion"&&(!types||types.includes(i.type))&&(!["skill","specialization"].includes(i.type)||!skillItem(a,i.name,i.type)));
 let available=allAvailable;
 const title=(types?.includes("ability")&&types.length===1?"Power library":types?.includes("skill")?"Skill library":"Item library")+" • "+a.name;
 if(!available.length){ui.notifications.info("No new entries in this category.");return;}
 let category="all",refinement="all",query="",scope="mixed";
 try{const genre=game.settings.get(ID,"genre");if(["fantasy","scifi","horror","mixed"].includes(genre))scope=genre;}catch{}
 // Browse without modifying the actor. Navigate back, refine, or dismiss safely.
 browse: for(;;){
  const categories=C.categoryOptions(available,category);
  const search=await form(title,C.step(1,"Choose a category")+field("Content scope",select("scope",[option("mixed","All genres",scope==="mixed"),option("fantasy","Fantasy / common only",scope==="fantasy"),option("scifi","Science fiction + common",scope==="scifi"),option("horror","Horror + common",scope==="horror")]))+field("Category",select("category",categories))+
   field("Search (optional)",`<input type="search" name="query" value="${esc(query)}" placeholder="e.g. longsword, healing, fire" autocomplete="off">`)+
   '<p class="df-help">Search names, skills, effects, traits and source books. Leave blank to browse all entries in the chosen category.</p>',"Find entries");
  if(!search)return;
  const lastCategory=category;scope=["mixed","fantasy","scifi","horror"].includes(search.scope)?search.scope:scope;available=allAvailable.filter(i=>scope==="mixed"||!["scifi","horror"].includes(i.system.sourceBook)||i.system.sourceBook===scope);
  category=String(search.category??"all");query=String(search.query??"").trim();
  if(category!==lastCategory)refinement="all";
  if(!categories.some(x=>x.value===category)){ui.notifications.warn("Choose a category.");category="all";continue;}
  // A broad category with many entries has a second, optional precision filter.
  let activeCategory=category,activeLabel=categories.find(x=>x.value===category)?.label??"All entries";
  if(category.startsWith("type:")){
   const type=category.slice(5),subset=available.filter(i=>i.type===type);
   const narrow=C.categoryOptions(subset,refinement);
   const matches=C.filterCatalog(available,category,query).reduce((n,g)=>n+g.entries.length,0);
   if(narrow.length>1&&matches>C.PAGE_SIZE){
    const refine=await form(title,C.step(1,"Narrow "+C.TYPE_LABELS[type])+field("Subcategory",select("refinement",narrow))+
     field("Search (optional)",`<input type="search" name="query" value="${esc(query)}" placeholder="Type to narrow results">`),"Find entries",[{key:"categories",label:"Back to categories"}]);
    if(!refine)return;
    if(refine.nav==="categories")continue browse;
    refinement=String(refine.refinement??"all");query=String(refine.query??"").trim();
    if(!narrow.some(x=>x.value===refinement)){refinement="all";ui.notifications.warn("Choose a subcategory.");continue;}
    if(refinement!=="all"){activeCategory=refinement;activeLabel=narrow.find(x=>x.value===refinement)?.label??activeLabel;}
   }
  }
  const groups=C.filterCatalog(available,activeCategory,query);
  if(!groups.length){ui.notifications.info("No matching entries. Try another search.");continue;}
  let page=0;
  for(;;){
   const result=C.catalogPage(groups,page,Math.max(1,groups.reduce((n,g)=>n+g.entries.length,0))),nav=[{key:"find",label:"Change search"}];
   const label=activeLabel;
   if(result.page>0)nav.push({key:"prev",label:"Previous"});
   if(result.page<result.pages-1)nav.push({key:"next",label:"Next page"});
   const choice=await form(title,C.step(2,"Choose an entry")+
    '<p class="df-catalog-status">'+esc(label.split(" • ")[0])+(query?' · “'+esc(query)+'”':'')+' · '+result.total+' matches · Page '+(result.page+1)+' of '+result.pages+'</p>'+C.catalogRows(result),"Review selection",nav);
   if(!choice)return;
   if(choice.nav==="find")continue browse;
   if(choice.nav==="prev"){page=Math.max(0,result.page-1);continue;}
   if(choice.nav==="next"){page=Math.min(result.pages-1,result.page+1);continue;}
   const index=Number(choice.entry);
   if(choice.entry==null||choice.entry===""||!result.indices.includes(index)){ui.notifications.warn("Choose an entry before continuing.");continue;}
   const resultItem=await reviewCatalogItem(a,available[index],title);
   if(resultItem===null)continue;
   return resultItem;
  }
 }
}

// Both library interfaces share final review and acquisition rules.
const trainingType=t=>["skill","specialization"].includes(t);
export function acquisitionIssue(a,data){
 I.assertTraitAccess(a,data);
 const pre=data.system.prerequisite,required=data.system.prereqRank??0;
 if(data.type==="specialization"){const parent=skillItem(a,data.system.parent,"skill");if(parent&&!NR.advancementAllowed(a,parent))return "Parent Skill is locked by a Legacy Trait.";if((parent?itemRank(parent):0)<2)return "Specializations unlock when "+data.system.parent+" reaches rank 2 (30 Marks).";}
 if(pre){const prereq=skillItem(a,pre,"specialization")??skillItem(a,pre,"skill"),known=prereq&&!I.traitReason(a,prereq)?itemRank(prereq):catalog.some(x=>x.name===pre&&x.type==="skill")?0:-1;if(known<required)return "Prerequisite not met: "+pre+" rank "+required+".";}
 if(["companion","project","mode"].includes(data.type))return "GM approval required for bond, recipe or movement mode access.";
 return "";
}
function acquisitionData(entry,variant){
 const data=foundry.utils.deepClone(entry);
 if(String(variant??"").trim()){if(trainingType(data.type))throw Error("Skills use their listed names; create a custom specialization separately.");data.name=String(variant).trim().slice(0,120);data.system.key=R.slug(data.name);}
 return data;
}
function validateAcquisition(a,data){
 if(trainingType(data.type)&&skillItem(a,data.name,data.type))throw Error("That skill is already learned.");
 if(data.type==="ability"&&(A.hasName(a,data.name)||SK.isBasicDefenseName(data.name)||SK.isGeneralCheck(data.name)||catalog.some(x=>trainingType(x.type)&&x.name.toLowerCase()===data.name.toLowerCase())))throw Error("Choose a distinct power name, not a skill or basic defense.");
}
async function createAcquisition(a,data,approved=false){
 return withAcquisitionLock(a,data.type,data.name,async()=>{
  validateAcquisition(a,data);I.assertTraitAccess(a,data);const problem=acquisitionIssue(a,data);if(problem&&!approved)throw Error(problem);
  const made=await a.createEmbeddedDocuments("Item",[data]);if(data.type==="armor"&&data.system.tags!=="shield")await equipArmor(a,made[0]);return made[0];
 });
}
export async function reviewCatalogItem(a,entry,title="Learn / Equip • "+a.name){
 owned(a);if(!catalog.includes(entry))throw Error("This entry is no longer in the catalog. Reopen the library.");
 const preview=foundry.utils.deepClone(entry);
 const f=await form(title,C.reviewMarkup(preview)+field("Variant name (optional)",'<input name="variant" placeholder="Leave blank for catalog name">')+
 check("override",game.user.isGM?"Approve access / prerequisite exception":"Request GM approval if access or prerequisites are missing"),"Add / request",[{key:"results",label:"Back to entries"}]);
 if(!f)return;if(f.nav==="results")return null;
 owned(a);const data=acquisitionData(entry,f.variant);validateAcquisition(a,data);I.assertTraitAccess(a,data);const problem=acquisitionIssue(a,data);
 if(game.user.isGM)return createAcquisition(a,data,!!f.override);
 if(problem&&!f.override)throw Error(problem+" Request GM approval in the review.");
 if(problem||trainingType(data.type)){
  if(!game.users?.activeGM)throw Error("An active GM is required to acquire training or approve access. Try again when the GM is online.");
  const pending=Array.from(game.messages??[]).some(m=>{const q=m.getFlag(ID,"acquisitionRequest");return q?.actorUuid===a.uuid&&q.type===entry.type&&q.key===entry.system.key&&!m.getFlag(ID,"acquisitionDecision")});
  if(pending&&trainingType(data.type))throw Error("An acquisition request for that skill is already awaiting the GM.");
  await chat(a,problem?"Acquisition approval requested":"Training acquisition requested","<p>"+esc(a.name+" · "+data.name)+"</p><p>"+esc(problem||"Normal training; prerequisites will be verified by the GM.")+"</p><p class='df-acquisition-status'>Pending</p>",{acquisitionRequest:{actorUuid:a.uuid,type:entry.type,key:entry.system.key,variant:String(f.variant??"").slice(0,120),exception:!!problem}});
  ui.notifications.info(problem?"Request sent to the GM.":"Training request sent to the GM.");return;
 }
 return createAcquisition(a,data,false);
}
export async function resolveAcquisition(message,{approve=false,decline=false}={}){
 if(!isPrimaryGM())return;
 const q=message.getFlag(ID,"acquisitionRequest"),author=requestAuthor(message);
 if(!q||!author||message.getFlag(ID,"acquisitionDecision"))return;
 const a=await uuidActor(q.actorUuid);if(!a||!a.testUserPermission(author,"OWNER")&&!author.isGM)throw Error("Request author must own the actor.");
 await loadCatalog();const entry=(q.type==="attributeTalent"?attributeTalents:catalog).find(x=>x.type===q.type&&x.system.key===q.key);if(!entry)throw Error("Catalog entry no longer exists.");
 const data=acquisitionData(entry,q.variant);
 return withAcquisitionLock(a,"request",data.type==="attributeTalent"?data.type+":"+data.system.talentAttribute+":"+data.system.talentKind:data.type+":"+data.name,async()=>{
  if(message.getFlag(ID,"acquisitionDecision"))return;
  if(decline){await message.setFlag(ID,"acquisitionDecision",{status:"declined",by:game.user.id});return;}
  if(data.type==="attributeTalent"){
   if(!approve)return;
   // Never permit a prerequisite exception; reevaluate rank, Trait and slot at approval.
   const item=await NR.learnTalent(a,entry);await message.setFlag(ID,"acquisitionDecision",{status:"added",by:game.user.id,itemId:item.id});return;
  }
  const problem=acquisitionIssue(a,data);
  if(problem&&!approve)return; // automatic path never grants an exception
  try{const item=await createAcquisition(a,data,approve);await message.setFlag(ID,"acquisitionDecision",{status:"added",by:game.user.id,itemId:item.id});}
  catch(e){if(trainingType(data.type)&&skillItem(a,data.name,data.type)){await message.setFlag(ID,"acquisitionDecision",{status:"already learned",by:game.user.id});return;}throw e;}
 });
}
export function registerAcquisitionHooks(){
 Hooks.on("preCreateItem",(item,data,options,userId)=>{if(item.type!=="attributeTalent"||!item.parent)return;try{if(!game.users.get(userId)?.isGM)throw Error("Ask the GM to approve this Attribute talent.");NR.validateTalent(item.parent,item);}catch(error){warn(error);return false;}});
 const auto=m=>{const q=m.getFlag(ID,"acquisitionRequest");if(q&&!q.exception&&isPrimaryGM())resolveAcquisition(m).catch(warn);};
 Hooks.on("createChatMessage",auto);
 Hooks.once("ready",()=>{if(isPrimaryGM())for(const m of game.messages??[])auto(m)});
 Hooks.on("renderChatMessageHTML",(m,html)=>{
  const q=m.getFlag(ID,"acquisitionRequest");if(!q)return;
  const host=html.querySelector?.(".df-chat")??html;let state=host.querySelector(".df-acquisition-status");if(!state){state=document.createElement("p");host.append(state);}
  const done=m.getFlag(ID,"acquisitionDecision");state.textContent=done?"Acquisition: "+done.status:"Awaiting GM";
  if(done||!isPrimaryGM())return;
  for(const [label,fn] of [["Approve",()=>resolveAcquisition(m,{approve:true})],["Decline",()=>resolveAcquisition(m,{decline:true})]]){
   const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){warn(e)}finally{b.disabled=false}};host.append(b);
  }
 });
}
export async function equipArmor(a,i){owned(a);if(i.type!=="armor")throw Error("Not armor.");
 if(i.system.tags.includes("shield")){await i.update({"system.equipped":!i.system.equipped});return;}
 await a.updateEmbeddedDocuments("Item",a.items.filter(x=>x.type==="armor"&&!x.system.tags.includes("shield")).map(x=>({_id:x.id,"system.equipped":x.id===i.id})));
 let g=i.system.guard,armor=["clothing","light","medium","heavy"][g];await a.update({"system.guard.max":g,"system.guard.value":g,"system.guard.armor":armor});
}
export async function seedSkills(a){owned(a);await loadCatalog();const entries=catalog.filter(i=>i.type==="weapon"&&i.name==="Unarmed"&&!a.items.some(x=>x.type==="weapon"&&x.name==="Unarmed")).map(x=>foundry.utils.deepClone(x));if(entries.length)await a.createEmbeddedDocuments("Item",entries);}
export async function showStarterIdeas(){
 const r=await fetch(foundry.utils.getRoute("systems/deedforged/data/starter-ideas.json"));if(!r.ok)throw Error("Could not load starter ideas.");
 const ideas=await r.json();await form("Character creation • ideas",'<p>Pick five base skills and three powers. No starting specializations. A theme is not a class or free power. Specializations unlock after the parent reaches rank 2; check each power prerequisite.</p><table><thead><tr><th>Theme</th><th>Broad skills</th><th>Later focus</th><th>Power ideas</th></tr></thead><tbody>'+ideas.map(row=>"<tr>"+row.map(v=>"<td>"+esc(v)+"</td>").join("")+"</tr>").join("")+"</tbody></table>","Close");
}
// Starting choices are committed in small steps. A canceled dialog cannot
// erase a previous step, and reopening the wizard resumes from actual items.
const starterLocks=new WeakSet();
export async function startingUpgrade(power,rank){
 if(power.system.kind==="bond")return R.emptyProps();
 const props=UR.effects(power.system.props);
 const initial=Object.fromEntries(Object.entries(props).map(([k,v])=>["prop_"+k,v]));
 return validatedDialog({title:"Starting effect preset • "+power.name,label:"Save preset",width:540,initial,content:raw=>'<div class="df-builder-panel df-tone-skills"><h3>Set '+rank+' reusable Ability Points</h3><p>Choose a default allocation. All points are reusable and may be allocated anew when you activate it.</p><div class="df-builder-props">'+US.EFFECT_KEYS.filter(k=>String(power.system.allowed??"").includes(k)).map(k=>'<label><span>'+esc(R.PROPS[k])+'</span><input type="number" name="prop_'+k+'" value="'+esc(raw["prop_"+k]??0)+'" min="0" max="'+(k==="V"?2:4)+'" step="1"></label>').join("")+'</div></div>',validate:raw=>PB.validateUpgrade(raw,power,rank)});
}
// A previous build may already have granted items and Marks. Let its original
// dialogs finish that work instead of asking the player to start from scratch.
export async function openStarter(a) {
 owned(a);
 if (a.system.starterChosen || a.type !== "character" || SB.starterProgress(a).resuming ||
     a.system.starterDraft?.originSaved || SB.legacyBond(a)) return chooseStarter(a);
 const {openWizard} = await import("./starter-wizard.mjs");
 return openWizard(a);
}

export async function chooseStarter(a, wizard = null){
 owned(a);if(a.type!=="character")throw Error("Starter choices are for new characters.");
 if(a.system.starterChosen)throw Error("Starting choices already recorded.");
 if(starterLocks.has(a)){if(wizard)throw Error("A build is already being saved.");return;}starterLocks.add(a);
 try{
  await loadCatalog();
  let existing=SB.starterSkills(a),cap=SB.powerCap(a),draft=a.system.starterDraft??{};
  if(a.items.some(x=>x.type==="specialization"))throw Error("Remove starting specializations first; they are learned once the parent reaches rank 2.");
  if(existing.length>5||SB.starterPowers(a).length>cap)throw Error("Existing selections exceed the starter limit. Remove unwanted entries first.");
  // Validate the entire review before the first write. From this point on
  // both interfaces share the same checkpoints and interruption recovery.
  let build;
  if (wizard) {
   if (existing.length || SB.starterPowers(a).length || SB.legacyBond(a) || draft.tier || draft.originSaved)
     throw Error("Starting choices changed. Close this window and reopen the build to resume.");
   const {prepareBuild} = await import("./starter-plan.mjs");
   build = prepareBuild(a, wizard);
   if (wizard.skillPools !== undefined) {
    const {picked, tier, oneShot} = build.selection;
    build.skillPools = checkPools(wizard.skillPools, picked.map(i => i.name), tier,
      oneShot ? wizard.hero.bonus : null);
   }
   for (const power of build.powers) validateAcquisition(a, power);
  }
  if(!draft.originSaved){
   const initial=Object.fromEntries(["ancestry","background",...Array.from({length:4},(_,i)=>["originTrait"+(i+1),"originSource"+(i+1)]).flat()].map(k=>[k,a.system[k]]));
   const identity=build?.identity ?? await validatedDialog({title:"Origin & languages • "+a.name,label:"Save origin & continue",width:590,initial,
    content:raw=>'<p>Choose an ancestry, background, or both. Blank ancestry means Human. You know Common and your ancestry language. Choose four traits from ancestry, background, a personal goal, or Universal; traits only unlock options, never grant free powers or bonuses.</p>'+field("Ancestry",'<input name="ancestry" value="'+esc(raw.ancestry??"")+'" placeholder="Human">')+field("Background",'<input name="background" value="'+esc(raw.background??"")+'" placeholder="e.g. Sailor">')+field("Personal goal",select("goalId",[option("","Choose a goal"),...GOALS.map(g=>option(g.id,g.title,raw.goalId===g.id))]))+[1,2,3,4].map(n=>field("Trait "+n,'<input maxlength="60" name="originTrait'+n+'" value="'+esc(raw["originTrait"+n]??"")+'" placeholder="'+(n===1?"Keen Sense":"Seafarer")+'">')+field("Trait "+n+" comes from",select("originSource"+n,Object.entries(GOAL_SOURCES).map(([k,label])=>option(k,label,raw["originSource"+n]===k))))).join("")+'<p>Example: Elf → Keen Sense → Night Vision. Pick Night Vision as a normal starting power if your GM agrees.</p>',
    validate:raw=>{const identity={...raw,personalGoal:makeGoal(raw.goalId)??a.system.personalGoal??{}};const errors=I.validateOrigin(identity);try{NR.validateStartingTraits(identity)}catch(e){errors.push(e.message)}return validation(errors.map(message=>issue("",message)),identity)}});
   if(!identity)return;
   if(!identity.traitBindings){
    const {loadBrowserOrigins}=await import("./compendium-browser.mjs"),{identityFor}=await import("./starter-plan.mjs");
    const origins=await loadBrowserOrigins(game.packs),chosen=I.originTraits(identity);
    identity.traitBindings=identityFor({ancestry:identity.ancestry??"",background:identity.background??"",goal:identity.personalGoal,traits:chosen.map(t=>t.name),traitSources:Object.fromEntries(chosen.map(t=>[t.name,t.source])),custom:chosen.map(t=>({t:"originTrait",n:t.name,category:t.source,goalId:identity.personalGoal?.id,links:[t.origin]}))},origins).traitBindings;
   }
   draft={...draft,originSaved:true};
   if (build) draft.order = build.order;
   // Save these with the order so a disconnect during power creation
   // doesn't make the player choose the same pools again.
   if (build?.skillPools) draft.skillPools = build.skillPools;
   await a.update({...build?.patch,...Object.fromEntries(Object.keys(initial).map(k=>["system."+k,String(identity[k]??"").trim()])),...(identity.personalGoal?{"system.personalGoal":identity.personalGoal}:{}),"system.traitState":NR.validateStartingTraits(identity),"system.traitBindings":identity.traitBindings,"system.starterDraft":draft});
  }
  if(!draft.tier||!draft.skillsSaved||existing.length!==5||SK.startTier(draft.tier).rank===1&&!Object.hasOwn(R.STATS,draft.startingStat??"")){
   const ctx = {
     ...SB.starterRules(draft),
     existing,
     available: broadSkills().filter(skill => !existing.some(item => item.name.toLowerCase() === skill.name.toLowerCase())),
     lockedStat: Object.hasOwn(R.STATS, draft.startingStat ?? "") ? draft.startingStat : "",
     bond: SB.legacyBond(a)
   };
   const selection=build?.selection ?? await validatedDialog({title:"Choose starting skills • "+a.name,label:"Save skills & design powers",width:720,content:raw=>SB.skillsHTML(raw,ctx),validate:raw=>SB.validateSkills(raw,ctx),wire:(root,form)=>SB.wireSkills(root,form,ctx)});
   if(!selection)return;
   // The GM can change the campaign while a player is reading this dialog.
   // Check again before we write anything, so the player sees the correct rules.
   const current = SB.starterRules(draft);
   if ((build && (build.selection.tier.name !== current.lockedTier || build.selection.oneShot !== current.oneShot)) || ctx.lockedTier !== current.lockedTier || ctx.oneShot !== current.oneShot) {
     throw Error("The GM changed the starting rules. Reopen the starter build to see the new settings.");
   }
   const tier = SK.startTier(current.lockedTier);
   const {oneShot} = current;
   const {picked, startingStat} = selection;
   if(SB.starterSkills(a).map(x=>x.id).join()!==existing.map(x=>x.id).join())throw Error("Skills changed while the wizard was open. Reopen it to continue.");
   draft={...draft,tier:tier.name,oneShot,startingStat,skillsSaved:false};
   const statPatch=Object.fromEntries(Object.keys(R.STATS).map(k=>["system.stats."+k+".marks",SK.startingStatMarks(tier,startingStat,k,a.system.stats?.[k]?.marks??0)]));
   const hp={};for(const key of ["ph","mh"]){const t=SK.startingHealth(tier,a.system[key],a.system.healthMarks?.[key]??0);hp["system.healthMarks."+key]=t.marks;hp["system."+key+".max"]=t.max;hp["system."+key+".value"]=t.value;}
   await a.update({...statPatch,...hp,"system.startingTier":tier.name,"system.startingAttribute":startingStat,"system.starterDraft":draft});
   if(picked.length)await a.createEmbeddedDocuments("Item",picked.map(x=>{const d=foundry.utils.deepClone(x);delete d._id;d.system={...d.system,marks:tier.marks};return d;}));
   const upgrades=existing.filter(x=>x.system.marks<tier.marks).map(x=>({_id:x.id,"system.marks":tier.marks}));
   if(upgrades.length)await a.updateEmbeddedDocuments("Item",upgrades);
   if(SB.starterSkills(a).length!==5)throw Error("Not all skills could be saved. Reopen the starter build to finish the remaining choices.");
   draft={...draft,skillsSaved:true};await a.update({"system.starterDraft":draft});
   await seedSkills(a);if(!build)ui.notifications.info("Five starting skills saved. Design powers now, or resume later.");
  }
  const tier=SK.startTier(draft.tier);
  for(const x of SB.starterPowers(a)){
   const marks=Math.max(x.system.marks,tier.marks),rank=R.rank(marks);
   if(x.system.kind==="bond"){if(marks!==x.system.marks)await a.updateEmbeddedDocuments("Item",[{_id:x.id,"system.marks":marks}]);continue;}
   const props=Object.fromEntries(Object.keys(R.PROPS).map(k=>[k,Number(x.system.props?.[k]??0)]));
   if(marks!==x.system.marks||!SK.validStartProps(props,x.system,rank)){
    const next=await startingUpgrade(x,rank);if(!next)return;
    await a.updateEmbeddedDocuments("Item",[{_id:x.id,"system.marks":marks,"system.props":next}]);
   }
  }
  while(SB.starterPowers(a).length<cap){
   const count=SB.starterPowers(a).length;
   const power=build ? build.powers[count] : await customAbilityDraft(a,{starterSlot:(count+1)+" of "+cap,startingRank:tier.rank});
   if(!power){ui.notifications.info("Your saved skills and powers are kept. Resume the starter build when ready.");return;}
   if(SB.starterPowers(a).length!==count||A.hasName(a,power.name))throw Error("Powers changed while the wizard was open. Reopen it to continue.");
   if(build){
    const problem=acquisitionIssue(a,power);
    if(problem)throw Error(problem);
   }else I.assertTraitAccess(a,power);
   const made=await a.createEmbeddedDocuments("Item",[power]);if(!made?.length)throw Error("Power was not saved. Reopen the starter build to retry.");
   if(!build)ui.notifications.info(power.name+" saved to your character sheet.");
  }
  if(tier.rank === 1 && draft.oneShot === true){
   let plan=draft.bonusPlan;
   if(!plan){
    const entries=[...SB.starterSkills(a),...SB.starterPowers(a)],keys=Object.keys(R.STATS);
    const bonus=build ? build.bonusFor(entries) : await validatedDialog({title:"Optional one-shot • 40 bonus Marks",label:"Save bonus Marks",width:650,content:raw=>SB.bonusHTML(raw,entries),validate:raw=>SB.validateBonus(raw,entries),wire:SB.wireBonus});
    if(!bonus)return;
    const items=[];
    for(const [j,x] of entries.entries()){
     if(!bonus.items[j])continue;
     const marks=R.mark(x.system.marks,bonus.items[j]),patch={id:x.id,marks};
     if(x.type==="ability"&&x.system.kind!=="bond"&&R.rank(marks)>R.rank(x.system.marks)){const props=await startingUpgrade(x,R.rank(marks));if(!props)return;patch.props=props;}
     items.push(patch);
    }
    const stats=Object.fromEntries(keys.map((k,j)=>[k,R.mark(a.system.stats?.[k]?.marks??0,bonus.stats[j],"stat")]));
    plan={items,stats};draft={...draft,bonusPlan:plan};await a.update({"system.starterDraft":draft});
   }
   // Absolute values make interrupted writes repeatable without granting Marks twice.
   if(plan.items.some(x=>!a.items.some(i=>i.id===x.id)))throw Error("A bonus Mark target was deleted. Ask the GM to review the saved build.");
   if(plan.items.length)await a.updateEmbeddedDocuments("Item",plan.items.map(x=>({_id:x.id,"system.marks":x.marks,...(x.props?{"system.props":x.props}:{})})));
   await a.update(Object.fromEntries(Object.entries(plan.stats).map(([k,v])=>["system.stats."+k+".marks",v])));
  }
  await seedSkills(a);
  if(!draft.finalPoolsSaved){
   const skills = SB.starterSkills(a);
   const choices = new Map(skills.map(i => [i.id, savedPool(i, draft.skillPools)]));
   const missing = skills.filter(i => !choices.get(i.id));
   // Older drafts and the standalone builder may still need a prompt.
   if (missing.length) {
    const fields = missing.map(i => field(i.name, select("pool_" + i.id,
      NR.skillPools(itemRank(i)).map(p => option(p.size + ":" + p.count, p.label)))));
    const picks = await form("Final starting Skill pools",
      "<p>Choose the final pool for each remaining Skill.</p>" + fields.join(""), "Save pools");
    if (!picks) return;
    for (const i of missing) {
     const [size, count] = String(picks["pool_" + i.id] ?? "").split(":").map(Number);
     choices.set(i.id, {size, count});
    }
   }
   const updates = skills.map(i => {
    const {size, count} = choices.get(i.id);
    return {_id:i.id, "system.training":NR.trainingForPool(itemRank(i), size, count)};
   });
   await a.updateEmbeddedDocuments("Item", updates);
   draft={...draft,finalPoolsSaved:true};await a.update({"system.starterDraft":draft});
  }
  // Award the change and mark the build complete in the same update.
  // Old builds have no order and keep their previous coin balance.
  const finish = {"system.starterChosen":true,"system.startingTier":tier.name,"system.starterDraft":{}};
  if(draft.order?.version===2){await deliverSEP(a,draft.order,themedEquipment);}
  else if (draft.order) {
    await deliverEquipment(a, draft.order, catalog);
    finish["system.coins"] = (a.system.coins ?? 0) + draft.order.remaining;
  }
  await a.update(finish);
  ui.notifications.info(tier.name+" starting choices saved.");
 }finally{starterLocks.delete(a);}
}
// Import only the six stock player characters, leaving existing builds (including
// heroes already imported from the starter adventure or Actor pack) untouched.
export async function importPregeneratedHeroes(){
 requireGM();
 if(!actorCatalog.length)await loadCatalog();
 const heroes=actorCatalog.filter(x=>x.type==="character"&&x.folderName==="Siltmere");
 if(heroes.length!==6)throw Error("Siltmere hero catalog incomplete.");
 const exists=x=>game.actors.some(a=>a.type==="character"&&(a.name===x.name||(x.flags?.deedforged?.artworkKey&&a.flags?.deedforged?.artworkKey===x.flags.deedforged.artworkKey)));
 const missing=heroes.filter(x=>!exists(x));
 if(!missing.length){ui.notifications.info("All six Siltmere heroes are already present. No changes made.");return 0;}
 const name="Siltmere Pregenerated Heroes";
 const folder=game.folders.find(x=>x.type==="Actor"&&x.name===name&&!x.folder)??await foundry.documents.Folder.create({name,type:"Actor",folder:null});
 const data=missing.filter(x=>!exists(x)).map(x=>{const y=foundry.utils.deepClone(x);delete y.folderName;y.folder=folder.id;return y;});
 if(data.length)await foundry.documents.Actor.createDocuments(data);
 ui.notifications.info("Siltmere: imported "+data.length+" missing pregenerated heroes. Existing characters were kept.");
 return data.length;
}

export async function importContent(){
 if(!game.user.isGM)throw Error("GM only.");if(!actorCatalog.length||!catalog.length)await loadCatalog();
 const f=await form("Install Deedforged content",check("creatures","49 core bestiary creatures + 12 genre creatures",true)+check("heroes","Siltmere six pregens + tutorial Guardian",true)+check("items","World Item library (all templates)",true)+check("journals","Starter Rules, Equipment & Traits, Core, Siltmere and seven expansion journals",true)+`<p>Creates organized world folders. Existing names already imported are skipped. No world is overwritten.</p>`,"Import");if(!f)return;
 const folder=async(name,type,parent=null)=>game.folders.find(x=>x.name===name&&x.type===type&&(x.folder?.id??null)===(parent?.id??null))??await foundry.documents.Folder.create({name,type,folder:parent?.id??null});
 let count=0;
 if(f.creatures||f.heroes){const root=await folder("Deedforged Creatures & Heroes","Actor");for(const family of [...new Set(actorCatalog.map(x=>x.folderName))]){if(family==="Siltmere"?!f.heroes:!f.creatures)continue;
  const sub=await folder(family,"Actor",root),entries=actorCatalog.filter(x=>x.folderName===family);
  let data=entries.filter(x=>!game.actors.some(a=>a.name===x.name&&a.folder?.id===sub.id)).map(x=>{const y=foundry.utils.deepClone(x);delete y.folderName;y.folder=sub.id;y.prototypeToken={actorLink:y.type==="character",bar1:{attribute:"ph"},bar2:{attribute:"mh"},disposition:y.type==="character"?1:0,...y.prototypeToken};return y});
  if(data.length){await foundry.documents.Actor.createDocuments(data);count+=data.length;}
 }}
 if(f.items){const root=await folder("Deedforged Item Library","Item");for(const type of [...new Set(catalog.map(x=>x.type))]){const sub=await folder(type[0].toUpperCase()+type.slice(1)+"s","Item",root);const data=catalog.filter(x=>x.type===type&&!game.items.some(i=>i.type===x.type&&i.folder?.id===sub.id&&(i.system?.key===x.system?.key||i.name===x.name))).map(x=>({...foundry.utils.deepClone(x),folder:sub.id,flags:{deedforged:{stockIdentity:x.type+":"+x.system.key}}}));if(data.length){await foundry.documents.Item.createDocuments(data);count+=data.length}}}
 if(f.journals){const root=await folder("Deedforged References","JournalEntry"),data=journals.filter(j=>!game.journal.some(x=>x.name===j.name&&x.folder?.id===root.id)).map(j=>({...foundry.utils.deepClone(j),folder:root.id}));if(data.length){await foundry.documents.JournalEntry.createDocuments(data);count+=data.length}}
 ui.notifications.info("Deedforged: imported "+count+" documents.");
}


// Upgrade only stock fields from the previous catalog. Preserve custom items,
// names, marks, properties, existing variants, tokens and actor ownership.
export async function refreshHealingContent(){
 requireGM();const r=await fetch(foundry.utils.getRoute("systems/deedforged/data/healing-migration.json"));if(!r.ok)throw Error("Healing migration data unavailable.");const data=await r.json();
 await loadCatalog();
 const docs=[...Array.from(game.items??[]),...Array.from(game.actors??[]).flatMap(a=>Array.from(a.items??[]))];
 const plan=()=>docs.flatMap(i=>{
  const item=data.items.find(x=>x.type===i.type&&x.name===(i.system.catalog||i.name));if(!item)return [];
  // All altered fields must match the shipped template, or already be current.
  if(!Object.keys(item.before).every(k=>i.system[k]===(item.before[k]??"")||i.system[k]===(item.after[k]??"")))return [];
  const patch=Object.fromEntries(Object.keys(item.after).filter(k=>i.system[k]!==item.after[k]).map(k=>["system."+k,item.after[k]]));return Object.keys(patch).length?[{i,patch}]:[];
 });
 const getLanding=()=>Array.from(game.journal??[]).filter(j=>j.flags?.deedforged?.landingJournal===true||j.getFlag?.(ID,"landingJournal")===true);
 const stockPlan=plan();if(!await confirmation("Refresh healing templates","<p>"+stockPlan.length+" stock items can be updated without changing their ranks or Marks. Custom definitions are skipped. Update unchanged campaign home rules and offer the medical kit to the Sella Vale pregen if missing.</p>"))return;
 let n=0;for(const {i,patch} of plan()){await i.update(patch);n++;}
 for(const j of getLanding())for(const page of Array.from(j.pages??[])){
  const old=data.landingBefore.find(p=>p.name===page.name),next=data.landingAfter.find(p=>p.name===page.name);
  if(old&&next&&old.text.content===page.text.content&&old.text.content!==next.text.content)await page.update({"text.content":next.text.content});
 }
 for(const a of Array.from(game.actors??[])){
  if(a.name==="Sella Vale"&&a.items.some(i=>i.system.catalog==="Treat Injury")&&!a.items.some(i=>hasTag(i,"medical-kit"))){
   const kit=catalog.find(i=>i.type==="gear"&&i.name==="Medical Kit");if(kit)await a.createEmbeddedDocuments("Item",[foundry.utils.deepClone(kit)]);
  }
 }
 ui.notifications.info("Updated "+n+" stock healing templates. Import the new Core v0.8 reference journal and refresh Siltmere journals separately.");
}

export async function ridePilot(a){
 owned(a);requireAction(a,1);
 const learned=a.items.filter(i=>i.type==="specialization"&&["Animal Handling","Piloting"].includes(i.system.parent));
 const choices=["Animal Handling","Piloting",...learned.map(i=>i.name)];
 const f=await form("Ride / pilot • "+a.name,"<p>Spend one rider/crew action for a mount or vehicle movement or maneuver. Roll the relevant attribute and skill. On success the mount/vehicle may move up to its own speed; on failure no movement, unless the GM offers minor progress at a cost. GM confirms route and distance.</p>"+field("Attribute",select("stat",statOptions("AGI")))+field("Skill",select("skill",choices.map(n=>option(n,n,n==="Animal Handling"))))+field("Task CR",number("cr",3,1,20))+field("Mount/vehicle movement (ft.; 0 for nonmovement maneuver)",number("distance",10,0,10000))+check("meaningful","Meaningful maneuver (earn Marks)",true),"Roll maneuver");
 if(!f)return;
 const stat=f.stat,cr=Number(f.cr),dist=Number(f.distance);if(!Object.hasOwn(R.STATS,stat)||!choices.includes(f.skill)||!Number.isInteger(cr)||cr<1||cr>20||!Number.isFinite(dist)||dist<0)throw Error("Invalid maneuver.");
 const i=skillItem(a,f.skill)??(a.system.advance?await ensureSkill(a,f.skill):null),track=["MIG","AGI","END"].includes(stat)?"ph":"mh";
 const pool=await pickDice(poolFor(a,stat,i),penalty(a,stat,track),"Maneuver • retain dice");if(!pool)return;
 const turn=currentTurnKey(a),rolled=await rollPool(pool),res=R.evaluate(rolled.dice,cr);
 await spend(a,1,false,{expectedTurn:turn});await award(a,stat,i,1,{meaningful:!!f.meaningful});
 // Vehicle tokens are controlled by the GM; do not grant ordinary character stride or another turn.
 await chat(a,"Ride / pilot • "+f.skill,showDice(res)+"<p>"+(res.successes?"GM moves the mount/vehicle up to "+R.roundFeet(dist)+" ft. or resolves maneuver.":res.minor?"Minor progress only if GM approves a cost.":"No movement or maneuver.")+" One shared action; no additional creature turn.</p>",{},rolled.rolls);
}

// GM-facing minimal test dialog; Jack may replace presentation without changing the ledger contract.
export async function openPartySEP(){
 requireGM();
 const heroes=game.actors.filter(a=>a.type==="character"&&!a.system.starterChosen&&!a.system.sepReceipt?.completed);
 if(!heroes.length)throw Error("Create new character actors before assigning party resources.");
 const level=game.settings.get(ID,"resourceLevel"),rate=game.settings.get(ID,"sepRate"),genre=game.settings.get(ID,"genre"),per=NR.resourceBudget(level),protectedSEP=Math.ceil(per/2);
 const f=await form("Party starting resources",'<p>'+level+' • '+per+' SEP per hero. '+protectedSEP+' protected and '+(per-protectedSEP)+' contributed to the party pool per selected hero. Enter each hero’s share of the pooled SEP. Agree as a group before saving.</p>'+heroes.map(a=>check("member_"+a.id,a.name,true)+field("Shared allocation for "+a.name,number("grant_"+a.id,per-protectedSEP,0,per*heroes.length))).join(""),"Save party plan");
 if(!f)return;
 const members=heroes.filter(a=>f["member_"+a.id]).map(a=>a.id),allocations=Object.fromEntries(members.map(id=>[id,Number(f["grant_"+id])]));
 const plan=await NR.savePartySEP({members,allocations,level,rate,genre});ui.notifications.info("Party plan saved: "+plan.allocated+" shared SEP allocated; "+plan.unallocated+" shared SEP remain.");return plan;
}

export async function chooseAttributeTalent(a,attribute="",kind=""){
 owned(a);await loadCatalog();
 const eligible=talentGrowth(a).filter(t=>(!attribute||attribute===t.attribute)&&(!kind||kind===t.kind)).flatMap(t=>t.choices);
 if(!eligible.length)throw Error("No earned eligible Attribute talent slots.");
 const choice=await form("Learn an Attribute talent • "+a.name,field("Talent",select("talent",eligible.map(t=>option(t.system.key,t.name+" • "+t.system.talentAttribute+" / "+t.system.talentKind+" | "+t.system.talentScope,false,{group:t.system.talentAttribute+" "+t.system.talentKind})))),game.user.isGM?"Learn":"Request GM approval");
 if(!choice)return;
 const entry=eligible.find(t=>t.system.key===choice.talent);if(!entry)throw Error("Invalid talent choice.");
 NR.validateTalent(a,entry);
 if(game.user.isGM)return withAcquisitionLock(a,"request","attributeTalent:"+entry.system.talentAttribute+":"+entry.system.talentKind,()=>NR.learnTalent(a,entry));
 if(!game.users?.activeGM)throw Error("An active GM is required to approve an Attribute talent.");
 if(Array.from(game.messages??[]).some(m=>{const q=m.getFlag(ID,"acquisitionRequest");return q?.actorUuid===a.uuid&&q.type==="attributeTalent"&&q.key===entry.system.key&&!m.getFlag(ID,"acquisitionDecision");}))throw Error("That talent request is already awaiting the GM.");
 await chat(a,"Attribute talent approval requested","<p>"+esc(a.name+" · "+entry.name)+"</p><p>"+esc(entry.system.talentScope)+"</p><p class='df-acquisition-status'>Awaiting GM</p>",{acquisitionRequest:{actorUuid:a.uuid,type:"attributeTalent",key:entry.system.key,variant:"",exception:true}});
 ui.notifications.info("Attribute talent request sent to the GM.");
}
export async function openAttributeTalents(){
 requireGM();await loadCatalog();const actors=game.actors.filter(a=>a.type==="character");
 const f=await form("Attribute talent training",field("Hero",select("actor",actors.map(a=>option(a.id,a.name)))),"Choose hero");if(f)return chooseAttributeTalent(game.actors.get(f.actor));
}
export async function openTraitManagement(){
 requireGM();const actors=game.actors.filter(a=>a.type==="character");
 const f=await form("Active and Legacy Traits",field("Hero",select("actor",actors.map(a=>option(a.id,a.name)))),"Choose");if(!f)return;
 const a=game.actors.get(f.actor),state=NR.traitState(a.system);
 const choice=await form("Manage Traits • "+a.name,"<p>Active: "+esc(state.active.join(", "))+"</p><p>Legacy: "+esc(state.legacy.join(", "))+"</p>"+field("Trait",' <input name="trait" maxlength="60"> ')+field("Destination",select("to",[option("active","Active"),option("legacy","Legacy")]))+field("Approved mechanical tags (new traits)",'<input name="tags" placeholder="natural-weapon, claws">')+field("Milestone or downtime reason",'<input name="reason" maxlength="500">')+check("approved","GM confirms eligibility and earned transition"),"Save transition");
 if(choice)return NR.transitionTrait(a,choice.trait,choice.to,{reason:choice.reason,approved:!!choice.approved,eligible:!!choice.approved,tags:choice.tags});
}
export async function openUnifiedMigration(){
 requireGM();await loadCatalog();
 const actors=game.actors.filter(a=>["character","creature"].includes(a.type)),plans=[];
 for(const a of actors)plans.push(await UR.migrateActor(a,abilitySkillMap));
 const issues=plans.flatMap(p=>p.issues.map(i=>p.actor+": "+i));
 if(await confirmation("Unified dice migration",'<p>Preview: '+plans.length+' actors, '+plans.reduce((s,p)=>s+p.changes.length,0)+' item updates. Save a backup before proceeding. Custom abilities without governing Skill are not changed.</p>'+issues.slice(0,30).map(i=>'<p>'+esc(i)+'</p>').join('')))for(const a of actors)await UR.migrateActor(a,abilitySkillMap,{commit:true});
 return plans;
}

export async function assignGoverningSkill(){
 requireGM();const entries=game.actors.filter(a=>a.type==="character"||a.type==="creature").flatMap(a=>a.items.filter(i=>i.type==="ability"&&i.system.kind!=="bond").map(i=>({a,i})));const f=await form("Assign governing Skill",field("Ability",select("item",entries.map((x,j)=>option(j,x.a.name+" • "+x.i.name+" ("+(x.i.system.rollSkill||"unassigned")+")"))))+field("Governing Skill",select("skill",SK.BASE_SKILLS.map(n=>option(n,n)))),"Assign");if(!f)return;const entry=entries[Number(f.item)];if(!entry||!SK.BASE_SKILLS.includes(f.skill))throw Error("Choose a valid ability and Skill.");await entry.i.update({"system.rollSkill":f.skill});return entry.i;
}
