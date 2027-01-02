import * as MT from "./mechanical-tags.mjs";
import {traitCategories} from "./character-goals.mjs";
import {syncSkillMarks} from "./sheet-growth.mjs";
import {installThemes} from "./themes.mjs";
import * as NR from "./next-rules.mjs";
import * as UR from "./unified-runtime.mjs";
import {DEFAULT_COINS} from "./starter-shop.mjs";
import {registerCampaignCalendar,openCalendar} from "./campaign-calendar.mjs";
import {OriginSheet,originModels} from "./origin-items.mjs";
import {refreshStockNames} from "./stock-name-migration.mjs";
import {wireConditionPanel,renderConditionPanel} from "./condition-panel.mjs";
import {previewBalance047} from "./balance-047.mjs";
import {sidebarDiagnostics} from "./sidebar-navigation.mjs";
import {registerSceneZoom,registerSceneZoomSettings} from "./scene-zoom.mjs";
import {refreshWorldBookLinks} from "./book-links.mjs";
import {registerMapCounters,openMapCounters} from "./map-counters.mjs";
import {registerChatSpeaker} from "./chat-speaker.mjs";
import {assertTraitAccess,validateOrigin} from "./identity.mjs";
import {previewMigration} from "./catalog-migration.mjs";
import {registerChatTools} from "./chat-tools.mjs";
import {registerChatDice,openCalculator,openDiceTray} from "./chat-dice.mjs";
import {registerImageHover} from "./image-hover.mjs";
import {PreserveView} from "./view-state.mjs";
import * as G from "./equipment.mjs";
import * as SK from "./skill-system.mjs";
import * as CN from "./conditions.mjs";
import {migrateSkills} from "./skill-migration.mjs";
import {migrateWorldWeapons,migrateWeaponDamage} from "./weapon-audit.mjs";
import {migrateCreatureReference} from "./creature-reference.mjs";
import * as P from "./play-tools.mjs";
import * as CM from "./companion-marker.mjs";
import * as Undo from "./undo.mjs";
import * as TS from "./token-status.mjs";
import {registerRuler} from "./ruler.mjs";
import {playResolvedEffects} from "./optional-effects.mjs";
import * as M from "./movement.mjs";
import * as B from "./defense-badge.mjs";
import {refreshCombatContent} from "./combat-update.mjs";
import * as R from "./rules.mjs";
import * as E from "./engine.mjs";
import * as X from "./expansions.mjs";
import {DeedActorData,DeedCreatureData,DeedItemData} from "./models.mjs";
import {DeedActorSheet,DeedItemSheet} from "./sheets.mjs";
import {refreshReedwaterJournals,refreshReedwaterSceneBoundaries} from "./reedwater.mjs";
import {refreshStockArtwork} from "./artwork.mjs";
import {registerLanding,createOrOpenLanding,editCampaignBoard,renderLandingHub,onLandingCanvasReady,removeLandingHub} from "./landing.mjs";
const ID=E.ID;
registerSceneZoom();registerChatTools();registerChatSpeaker();registerMapCounters();registerChatDice();registerImageHover();
class DeedCombat extends foundry.documents.Combat{
 _sortCombatants(a,b){return SK.initiativeOrder(a,b)}
 async rollInitiative(ids,{updateTurn=true,messageMode="default"}={}){
  const updates=[],current=this.combatant?.id;
  for(const id of (Array.isArray(ids)?ids:[ids])){
   const c=this.combatants.get(id),a=c?.actor;if(!a||!a.isOwner||E.incapacitated(a))continue;
   const options=[...SK.BASE_SKILLS,...a.items.filter(i=>i.type==="specialization").map(i=>i.name)];
   const choice=await E.form("Initiative • "+a.name,"<p>Use Awareness + Perception unless another skill was genuinely active when combat began. GM confirms other approaches; do not choose merely to gain a bigger die.</p>"+E.field("Attribute",E.select("stat",Object.entries(R.STATS).map(([k,v])=>E.option(k,v,k==="AWA"))))+E.field("Skill",E.select("skill",[...new Set(options)].sort().map(n=>E.option(n,n,n==="Perception"))))+E.check("approved","Alternative matches the opening situation (GM agrees)",game.user.isGM),"Roll initiative");
   if(!choice)continue;const {stat,skill:name}=choice;
   if(!Object.hasOwn(R.STATS,stat)||!options.includes(name)||(stat!=="AWA"||name!=="Perception")&&!choice.approved)throw Error("Choose a valid initiative approach agreed with the GM.");
   const skill=E.skillItem(a,name)??(a.system.advance&&SK.BASE_SKILLS.includes(name)?await E.ensureSkill(a,name):null);
   const track=["MIG","AGI","END"].includes(stat)?"ph":"mh";
   const pool=await E.pickDice(E.poolFor(a,stat,skill),E.penalty(a,stat,track),"Initiative • "+a.name);if(!pool)continue;
   const roll=await E.rollPool(pool),faces=roll.dice.map(R.dieFace).sort((x,y)=>y-x),best=faces[0],second=faces[1]??0;
   // Stable random lot on exact ties; never change the numeric score.
   const lot=new Uint32Array(1);globalThis.crypto.getRandomValues(lot);
   updates.push({_id:c.id,initiative:best,"flags.deedforged.initiativeTie":{second,lot:lot[0]}});
   if(a.system.initiativePractice!==this.id){await E.award(a,stat,skill,1,{meaningful:true});await a.update({"system.initiativePractice":this.id});}
   await E.chat(a,"Initiative",E.showDice(R.evaluate(roll.dice,3,0,{allowCritical:false}),{critical:false})+`<p>${E.esc(R.STATS[stat]+" + "+name)} • Initiative ${best}; tie die ${second||"none"}. Exact ties use a stable random draw.</p>`,{},roll.rolls,messageMode);
  }
  if(updates.length)await this.updateEmbeddedDocuments("Combatant",updates);
  if(updateTurn&&current&&this.turns.length){const next=this.turns.findIndex(x=>x.id===current);if(next>=0&&next!==this.turn)await this.update({turn:next});}
  return this;
 }
}
const primaryGM=E.isPrimaryGM;
const snapshots=new Map(),queues=new Map();
function finishEncounter(c){
 // Capture actor references before the combat document disappears. Wait for
 // earlier turn/round jobs so a delayed startTurn cannot deplete the reset.
 const actors=Array.from(c.combatants??[]).map(x=>x.actor).filter(Boolean);
 const next=(queues.get(c.id)??Promise.resolve()).catch(E.warn).then(()=>E.finishCombat(c.id,actors)).catch(E.warn);
 queues.set(c.id,next);
 next.finally(()=>{if(queues.get(c.id)===next)queues.delete(c.id);B.refreshAllDefenseBadges()});
 return next;
}
function changedCombat(c,change){
 if(!primaryGM()||!("round" in change||"turn" in change))return;
 const old=snapshots.get(c.id),now={round:c.round,turn:c.turn,id:c.combatant?.id,actor:c.combatant?.actor};snapshots.set(c.id,now);
 const actors=[...new Map(c.combatants.filter(x=>x.actor).map(x=>[x.actor.uuid,x.actor])).values()];
 if(!c.started){if(old?.round>0)return finishEncounter(c);return;}
 const task=async()=>{
  if(old?.actor&&(old.id!==now.id||old.round!==now.round)&&old.round>0)await E.endTurn(old.actor);
  if(now.round!==old?.round){for(const a of actors)await E.resetRound(a,c.id+":"+now.round);}
  if(now.actor&&(old?.id!==now.id||old?.round!==now.round))await E.startTurn(now.actor,c.id+":"+now.round+":"+now.id);
 };
 const next=(queues.get(c.id)??Promise.resolve()).catch(E.warn).then(task).catch(E.warn);
 queues.set(c.id,next);return next;
}
const {ApplicationV2,HandlebarsApplicationMixin}=foundry.applications.api;
class ContentMenu extends PreserveView(HandlebarsApplicationMixin(ApplicationV2)){
 static DEFAULT_OPTIONS={classes:["deedforged","df-content-menu"],window:{title:"Deedforged Content"},position:{width:440,height:"auto"},actions:{governingSkill:async function(){try{await E.assignGoverningSkill()}catch(e){E.warn(e)}},unifiedMigration:async function(){try{await E.openUnifiedMigration()}catch(e){E.warn(e)}},talentTraining:async function(){try{await E.openAttributeTalents()}catch(e){E.warn(e)}},traitManagement:async function(){try{await E.openTraitManagement()}catch(e){E.warn(e)}},partySEP:async function(){try{await E.openPartySEP()}catch(e){E.warn(e)}},refreshStockNames:async function(){try{await refreshStockNames()}catch(e){E.warn(e)}},previewBalance047:async function(){try{await previewBalance047()}catch(e){E.warn(e)}},refreshBookLinks:async function(){try{await refreshWorldBookLinks()}catch(e){E.warn(e)}},previewMigration:async function(){try{await previewMigration()}catch(e){E.warn(e)}},refreshCombat:async function(){try{await refreshCombatContent()}catch(e){E.warn(e)}},importHeroes:async function(){try{await E.importPregeneratedHeroes()}catch(e){E.warn(e)}},refreshArtwork:async function(){try{await refreshStockArtwork()}catch(e){E.warn(e)}},importContent:async function(){try{await E.importContent()}catch(e){E.warn(e)}},refreshReedwater:async function(){try{await refreshReedwaterJournals()}catch(e){E.warn(e)}},refreshReedwaterWalls:async function(){try{await refreshReedwaterSceneBoundaries()}catch(e){E.warn(e)}},refreshHealing:async function(){try{await E.refreshHealingContent()}catch(e){E.warn(e)}},openLanding:async function(){try{await createOrOpenLanding()}catch(e){E.warn(e)}}}};
 static PARTS={main:{template:"systems/deedforged/templates/content.hbs",scrollable:[".df-scroll"]}};
}
Hooks.once("init",()=>{
 registerSceneZoomSettings();
 registerCampaignCalendar();

 // A campaign has one starting tier. Use the same list that sets health and
 // Marks so a new tier won't need a second entry in the settings menu.
 game.settings.register(ID, "startingTier", {
   name: "Starting Tier",
   hint: "Applies when a character first saves starting skills. Finished characters and builds with a saved tier keep their progress.",
   scope: "world",
   config: true,
   restricted: true,
   type: String,
   choices: Object.fromEntries(SK.START_TIERS.map(t => [t.name, t.name])),
   default: "Novice"
 });
 game.settings.register(ID,"resourceLevel",{name:"Starting resources (SEP)",scope:"world",config:true,type:String,default:"standard",choices:Object.fromEntries(Object.entries(NR.RESOURCE_LEVELS).map(([k,v])=>[k,k+" ("+v+" SEP)"]))});
 game.settings.register(ID,"sepParty",{name:"Party resource allocation",scope:"world",config:false,type:Object,default:{}});
 game.settings.register(ID,"sepRate",{name:"Coins per unused SEP",scope:"world",config:true,type:Number,default:5,choices:{4:"4 coins",5:"5 coins"}});
 game.settings.register(ID, "startingCoins", {
   name: "Legacy Starting Coins (old drafts only)",
   hint: "Equipment budget for new characters in the starter wizard. Enter a whole number from 0 to 999999. Heroes keep unspent coins.",
   scope: "world",
   config: false,
   restricted: true,
   type: Number,
   default: DEFAULT_COINS,
   validate: value => Number.isInteger(value) && value >= 0 && value <= 999999
 });
 game.settings.register(ID, "allowOneShotMarks", {
   name: "Allow One-Shot Bonus Marks",
   hint: "Novice only. Offer up to 40 extra Marks at the end of a new starter build. Higher tiers ignore this setting.",
   scope: "world",
   config: true,
   restricted: true,
   type: Boolean,
   default: false
 });

 CONFIG.Actor.dataModels.character=DeedActorData;CONFIG.Actor.dataModels.creature=DeedCreatureData;
 CONFIG.Actor.trackableAttributes=Object.fromEntries(["character","creature"].map(type=>[type,{bar:["ph","mh"],value:["action.value","action.reaction"]}]));
 for(const t of ["skill","specialization","ability","weapon","armor","mode","gear","companion","project"])CONFIG.Item.dataModels[t]=DeedItemData;
 CONFIG.Item.dataModels.attributeTalent=DeedItemData;
 Object.assign(CONFIG.Item.dataModels,originModels);
 CONFIG.Combat.documentClass=DeedCombat;
 CN.registerConditions(CONFIG);
 game.settings.register(ID,"conditionPanel",{name:"Show condition descriptions",hint:"Active conditions and remaining turns near the top left when selecting an owned token.",scope:"client",config:true,type:Boolean,default:true,onChange:renderConditionPanel});
 const sheetConfig=foundry.applications.apps.DocumentSheetConfig;
 sheetConfig.registerSheet(foundry.documents.Actor,ID,DeedActorSheet,{types:["character","creature"],makeDefault:true,label:"Deedforged Character / Creature"});
 sheetConfig.registerSheet(foundry.documents.Item,ID,DeedItemSheet,{types:["skill","specialization","ability","weapon","armor","mode","gear","companion","project"],makeDefault:true,label:"Deedforged Item"});
 sheetConfig.registerSheet(foundry.documents.Item,ID,OriginSheet,{types:Object.keys(originModels),makeDefault:true,label:"Deedforged Origin"});
 registerLanding();
 game.deedforged={rules:R,mechanicalTags:{core:MT.CORE_TAGS,requirements:MT.requirementText,activeTags:MT.activeTagSets,setTraitTags:MT.setTraitTags},unified:{...NR,growthFor:E.growthFor,talentGrowth:E.talentGrowth,chooseAttributeTalent:E.chooseAttributeTalent,openPartySEP:E.openPartySEP,migrateActor:async(a,commit=false)=>{await E.loadCatalog();return UR.migrateActor(a,E.abilitySkillMap,{commit});},equipment:async()=>{await E.loadCatalog();return E.themedEquipment;},talents:async()=>{await E.loadCatalog();return E.attributeTalents;}},openCalendar,refreshStockNames,previewBalance047,openCalculator,openDiceTray,sidebarDiagnostics,openMapCounters,openGMDesk:P.openGMDesk,quickAction:P.quickAction,freeMove:M.grantFreeMove,expansions:X,nextDowntimeDay:X.nextDay,importContent:E.importContent,importPregeneratedHeroes:E.importPregeneratedHeroes,newChallenge:E.newChallenge,resetEncounter:E.resetEncounter,awardHealth:E.manualHealthMark,chooseStarter:E.openStarter,refreshHealingContent:E.refreshHealingContent,refreshCombatContent,refreshStockArtwork,roll:E.ordinary,attack:E.declareAttack,refreshReedwaterJournals,refreshReedwaterSceneBoundaries,createOrOpenLanding,editCampaignBoard};
 // Collect module contributions before Foundry builds the two dropdowns.
 installThemes(game.deedforged);
 P.registerPlayTools();
 game.settings.register(ID,"colorMovement",{name:"Color-coded movement ruler",hint:"Experimental v14 visual cost preview. Existing movement validation remains authoritative.",scope:"world",config:true,type:Boolean,default:true});
 game.settings.register(ID,"tokenStatus",{name:"Show compact token status",hint:"Owner actions, reactions and conditions; other players see approximate physical health.",scope:"world",config:true,type:Boolean,default:true});
 registerRuler();
 game.settings.register(ID,"challenge",{name:"Current challenge",scope:"world",config:false,type:String,default:"initial"});
 game.settings.register(ID,"trackMovement",{name:"Spend actions on token movement",hint:"Dragging or keyboard movement in combat spends Stride actions. A paid Stride on the sheet is credited toward the move. GMs may use the Free move button for forced movement.",scope:"world",config:true,type:Boolean,default:true});
 game.settings.register(ID,"artisanDay",{name:"Downtime day",scope:"world",config:false,type:Number,default:1});
 game.settings.registerMenu(ID,"importContent",{name:"Deedforged playtest content",label:"Import content",hint:"Import playtest content or refresh stock artwork, Siltmere journals and interior walls. GM only.",icon:"fas fa-book",type:ContentMenu,restricted:true});
});
Hooks.once("ready",async()=>{
 try{await E.loadCatalog();}catch(e){E.warn(e)}
 if(primaryGM())for(const a of game.actors??[])try{await CN.syncConditions(a)}catch(e){E.warn(e)}
 // Existing-world catalog migrations require the GM preview and backup.
 for(const c of game.combats) snapshots.set(c.id,{round:c.round,turn:c.turn,id:c.combatant?.id,actor:c.combatant?.actor});
 if(game.user.isGM)ui.notifications.info("Deedforged "+game.system.version+" ready (playtest). Compendium Packs → Deedforged Starter Rules, Siltmere Pregenerated Heroes, Deedforged Expansion Library or Free Starter Adventures; Settings for bulk content.");
});
Hooks.on("preCreateActor",(a,data)=>{
 if(!["character","creature"].includes(a.type))return;
 const defaults={},token=data.prototypeToken??{};
 const sys=a.system??data.system??{},traits=MT.traitNames(sys);if(a.type==="character"&&!traits.active.length&&!traits.legacy.length&&sys.traitBindings?.version!==1)defaults["system.traitBindings"]={version:1,entries:[]};
 if(token.actorLink===undefined)defaults["prototypeToken.actorLink"]=a.type==="character";
 if(token.bar1?.attribute===undefined)defaults["prototypeToken.bar1.attribute"]="ph";
 if(token.bar2?.attribute===undefined)defaults["prototypeToken.bar2.attribute"]="mh";
 if(token.disposition===undefined)defaults["prototypeToken.disposition"]=a.type==="character"?1:0;
 if(Object.keys(defaults).length)a.updateSource(defaults);
});
Hooks.on("createActor",(a,options,userId)=>{if(primaryGM())E.migrateMastery(a).then(()=>migrateCreatureReference(a)).then(()=>migrateWeaponDamage(a)).catch(E.warn);if(userId===game.user.id&&a.type==="character"&&!a.items.size)E.seedSkills(a).catch(E.warn)});
Hooks.on("updateCombat",(c,change)=>{const task=changedCombat(c,change);B.refreshAllDefenseBadges();return task});
Hooks.on("preMoveToken",CM.preCompanionMove);
Hooks.on("preMoveToken",M.preMoveToken);
Hooks.on("moveToken",CM.companionMoved);
Hooks.on("preCreateCombatant",CM.rejectCompanionCombatant);
Hooks.on("moveToken",(d,m,o,u)=>{M.movedToken(d,m,o,u);B.refreshAllDefenseBadges()});
CN.wireConditionHooks(Hooks,E.warn);
wireConditionPanel(Hooks);
Hooks.on("drawToken",B.refreshDefenseBadge);
Hooks.on("refreshToken",B.refreshDefenseBadge);
Hooks.on("destroyToken",B.destroyDefenseBadge);
Hooks.on("updateToken",()=>B.refreshAllDefenseBadges());
Hooks.on("updateActorDelta",()=>B.refreshAllDefenseBadges());
Hooks.on("updateChatMessage",()=>B.refreshAllDefenseBadges());
Hooks.on("deleteCombat",c=>{const task=primaryGM()?finishEncounter(c):null;snapshots.delete(c.id);B.refreshAllDefenseBadges();return task});
Hooks.on("createChatMessage",message=>{E.dispatchExchangeMessage(message);P.refreshGMDesk();B.refreshAllDefenseBadges()});
Hooks.on("deleteChatMessage",()=>B.refreshAllDefenseBadges());
Hooks.on("deedforgedAttackResolved",payload=>playResolvedEffects(payload).catch(E.warn));
const statusEnabled=()=>game.settings.get(ID,"tokenStatus")!==false;
Hooks.on("drawToken",t=>{if(statusEnabled())TS.refreshStatus(t)});
Hooks.on("refreshToken",t=>{if(statusEnabled())TS.refreshStatus(t)});
Hooks.on("destroyToken",TS.destroyStatus);
Hooks.on("updateCombat",()=>{if(statusEnabled())TS.refreshStatuses();P.refreshGMDesk()});
Hooks.on("deleteCombat",()=>{TS.refreshStatuses();P.refreshGMDesk()});
Hooks.on("updateActor",()=>{if(statusEnabled())TS.refreshStatuses();P.refreshGMDesk()});
Hooks.on("updateActorDelta",()=>{if(statusEnabled())TS.refreshStatuses()});
Hooks.on("updateChatMessage",()=>P.refreshGMDesk());
Hooks.on("renderChatMessageHTML",(message,html)=>{
 const request=message.getFlag(ID,"request");
 const concentration=message.getFlag(ID,"concentrationRequest");
 if(concentration){
  const b=document.createElement("button");b.type="button";b.hidden=true;b.textContent="Roll concentration";
  (html.querySelector(".message-content")??html).append(b);
  E.canRespondConcentration(message).then(ok=>b.hidden=!ok).catch(E.warn);
  b.onclick=async()=>{b.disabled=true;try{await E.promptConcentration(message);}catch(e){E.warn(e)}finally{b.disabled=false;}};
 }
 if(request){
  const status=message.getFlag(ID,"status");
  // Add our controls in the actual rendered DOM, even if the native roll
  // template sanitizes or replaces the supplied chat content.
  let card=html.querySelector(".df-chat");
  if(!card){card=document.createElement("div");card.className="df-chat";(html.querySelector(".message-content")??html).append(card);}
  if(request.workflow===2){
   if(!card.querySelector(".df-dice")){
    const intro=document.createElement("p");intro.textContent="Rolled attack: "+(request.attackFaces??[]).join(", ")+" · "+(request.targetNames??[]).join(", ");card.append(intro);
   }
   const comparison=message.getFlag(ID,"comparison");
   if(Array.isArray(comparison))for(const row of comparison){const p=document.createElement("p");p.textContent=row.name+" · CR "+row.cr+" · "+row.outcome+" ("+row.successes+" full)";card.append(p);}
   if(status==="pending"&&!R.supportKind(request.kind)){
    request.targets.forEach((uuid,k)=>{
     const b=document.createElement("button");b.type="button";b.hidden=true;b.textContent="Confirm defense · "+(request.targetNames?.[k]??"target");card.append(b);
     E.canRespondToExchange(message,uuid).then(ok=>b.hidden=!ok).catch(E.warn);
     b.onclick=async()=>{b.disabled=true;try{await E.promptDefense(message,uuid,{manualGM:primaryGM()});}catch(e){E.warn(e)}finally{b.disabled=false;}};
    });
   }
  }
  const choice=message.getFlag(ID,"quickChoice");
  if(status==="pending"&&choice&&E.requestAuthor(message)?.id===game.user.id&&!game.user.isGM){
   const panel=document.createElement("div");panel.className="df-quick-choice";
   const label=document.createElement("p");label.textContent=choice.target+" • "+choice.successes+" success(es) • recommended "+choice.damage+" "+choice.track+" Harm after armor.";panel.append(label);
   for(const [key,title] of [["damage","Use standard damage"],["custom","Choose special effects with GM"]]){
    const b=document.createElement("button");b.type="button";b.textContent=title;panel.append(b);
    b.onclick=async()=>{for(const button of panel.querySelectorAll("button"))button.disabled=true;try{
     if(message.getFlag(ID,"status")!=="pending")throw Error("Exchange already resolved.");
     const a=await E.uuidActor(choice.actorUuid);if(!a?.isOwner||E.requestAuthor(message)?.id!==game.user.id)throw Error("Only the attacking owner may choose.");
     await E.chat(a,key==="damage"?"Standard damage chosen":"Custom effects requested","<p>GM resolves this choice using the existing success budget.</p>",{successChoice:{requestId:message.id,signature:choice.signature,choice:key}});
    }catch(e){E.warn(e);for(const button of panel.querySelectorAll("button"))button.disabled=false;}};
   }card.append(panel);
  }
  if(status==="resolved"){const lines=message.getFlag(ID,"finalSummary");if(Array.isArray(lines)){const result=document.createElement("div");result.className="df-quick-choice";const head=document.createElement("strong");head.textContent="Resolved outcome";result.append(head);for(const line of lines){const p=document.createElement("p");p.textContent=line;result.append(p);}card.append(result);}
   if(primaryGM()&&Undo.hasUndo(message.id)){const b=document.createElement("button");b.type="button";b.textContent="Undo outcome (GM)";b.onclick=async()=>{try{if(!await E.confirmation("Undo last outcome","<p>Reverse damage, conditions and Marks only if no later changes occurred. Declared attack actions stay spent. Cannot undo across turns.</p>"))return;await Undo.undoResolution(message.id);await message.setFlag(ID,"status","undone");ui.notifications.info("Outcome undone; attack actions remain spent.");}catch(e){E.warn(e)}};card.append(b);}
  }
  // Remove legacy controls before adding the live buttons; no stale handlers.
  for(const b of html.querySelectorAll("[data-deed-resolve],[data-deed-cancel]"))b.remove();
  if(primaryGM()&&status==="pending"){
   const b=document.createElement("button");b.type="button";b.textContent=request.workflow===2?"GM resolve / choose missing defenses":"Resolve exchange (GM)";card.append(b);
   b.onclick=async()=>{b.disabled=true;try{await E.queueExchangeResolution(message,{auto:false});}catch(e){E.warn(e)}finally{b.disabled=false;}};
   const c=document.createElement("button");c.type="button";c.textContent="Cancel exchange (GM; spent actions stay spent)";c.onclick=async()=>{if(E.canAdjudicate(message))await message.setFlag(ID,"status","cancelled");};card.append(c);
  }
  const p=document.createElement("p");p.textContent=status==="pending"?(request.workflow===2?"Waiting for defense / resolution.":"Waiting for GM resolution."):"Exchange: "+status;card.append(p);
 }
 const turnRequest=message.getFlag(ID,"endTurnRequest");
 if(turnRequest&&primaryGM()&&!message.getFlag(ID,"endTurnDone")){
  const b=document.createElement("button");b.type="button";b.textContent="Advance turn (GM)";b.onclick=async()=>{b.disabled=true;try{
   const a=await E.uuidActor(turnRequest.actor),author=E.requestAuthor(message),c=game.combat;
   if(!a||!author||!a.testUserPermission(author,"OWNER")||c?.id!==turnRequest.combat||E.currentTurnKey(a)!==turnRequest.turn||!E.activeTurn(a))throw Error("Turn request is no longer valid.");
   if((game.messages?.contents??[]).some(m=>m.getFlag(ID,"request")?.actorUuid===a.uuid&&["pending","committing"].includes(m.getFlag(ID,"status"))))throw Error("Resolve pending attack first.");
   await c.nextTurn();await message.setFlag(ID,"endTurnDone",true);
  }catch(e){E.warn(e);b.disabled=false;}};(html.querySelector(".df-chat")??html).append(b);
 }
 const req=message.getFlag(ID,"requestedCheck");
 if(req&&E.requestAuthor(message)?.isGM){for(const uuid of req.actors??[]){E.uuidActor(uuid).then(a=>{
  if(!a?.isOwner)return;const b=document.createElement("button");b.type="button";b.textContent="Roll • "+a.name;b.onclick=async()=>{b.disabled=true;try{await E.ordinary(a,null,{stat:req.stat,cr:req.cr,skill:req.skill});}catch(e){E.warn(e)}finally{b.disabled=false;}};(html.querySelector(".df-chat")??html).append(b);
 }).catch(E.warn);}}
 if(message.getFlag(ID,"assistRequest")&&primaryGM()&&!message.getFlag(ID,"assistResolved")){const b=document.createElement("button");b.type="button";b.textContent="Grant Assist";b.onclick=async()=>{b.disabled=true;try{
  if(!primaryGM()||message.getFlag(ID,"assistResolved"))return;
  const d=message.getFlag(ID,"assistRequest"),a=await E.uuidActor(d.target),source=await E.uuidActor(d.actor),author=E.requestAuthor(message);
  if(!a||!source||source.uuid===a.uuid||!author||!source.testUserPermission(author,"OWNER")||E.currentTurnKey(source)!==d.turn)throw Error("Invalid or stale Assist request.");
  await message.setFlag(ID,"assistResolved",true);await a.update({"system.assist":{key:E.roundKey(a),used:false,source:source.uuid}});
 }catch(e){E.warn(e);b.disabled=false}};html.querySelector(".df-chat")?.append(b);}
});
// Ensure ability property budgets are valid even when created, copied or edited manually.
Hooks.on("preCreateItem",(i)=>{
 try{
  MT.parseTags(i.system?.mechanicalTags);MT.tagRequirements(i);
  if(!game.user.isGM){MT.validateStockRequirement(i);if(i.type==="originTrait"&&MT.parseTags(i.system?.mechanicalTags).length)throw Error("GM approval required for new mechanical trait tags.");}
 }catch(error){ui.notifications.warn(error.message);return false;}
 if(Object.hasOwn(originModels,i.type)&&i.parent?.documentName==="Actor"){
  ui.notifications.warn("Origin entries are references. Use Identity on the character sheet to record your choices.");
  return false;
 }
 if(i.type==="weapon"&&!i.system.damageType)i.updateSource({"system.damageType":G.damageType(i)});
 if(i.type==="companion"&&i.system.vit>i.system.vitMax)i.updateSource({"system.vit":i.system.vitMax});
 if(i.parent?.documentName==="Actor"){try{assertTraitAccess(i.parent,i,{learn:true});}catch(e){ui.notifications.warn(e.message);return false;}}
 if(i.type!=="ability")return;
 const s=i.system;
 if(!R.legalProps(s.props,{budget:R.rank(s.marks),allowed:s.allowed,damaging:["physical","mental"].includes(s.kind),vCap:E.recoveryCapFor(i.parent,{type:"ability",system:s})})){ui.notifications.warn("Illegal ability property allocation.");return false;}
});
Hooks.on("preUpdateItem",(i,change)=>{
 try{
  const expanded=foundry.utils.expandObject(change),delta=expanded.system??{},old=i.system;
  const s=foundry.utils.mergeObject(i.toObject(),expanded,{inplace:false}).system;
  const changed=(k)=>Object.hasOwn(delta,k)&&JSON.stringify(s[k])!==JSON.stringify(old[k]);
  if(!game.user.isGM&&["mechanicalTags","traitRequirements","originTrait","key","originUuids","category","goalIds"].some(changed))throw Error("Only the GM may change mechanical tags, trait sources, or prerequisites.");
  if(changed("mechanicalTags"))foundry.utils.setProperty(change,"system.mechanicalTags",MT.parseTags(s.mechanicalTags).join(","));
  if(Object.hasOwn(delta,"traitRequirements")){
   const oldRule=MT.tagRequirements(i),r=s.traitRequirements??{},next={version:1,all:MT.parseTags(r.all),any:MT.parseTags(r.any),none:MT.parseTags(r.none)};
   if(JSON.stringify(next)!==JSON.stringify(oldRule??{version:1,all:[],any:[],none:[]})){
    if(!game.user.isGM)throw Error("Only the GM may change prerequisites.");
    foundry.utils.setProperty(change,"system.traitRequirements",{version:1,all:next.all.join(","),any:next.any.join(","),none:next.none.join(",")});
    // Explicit rule edits must not leave a misleading named gate.
    foundry.utils.setProperty(change,"system.originTrait","");
   }else if(!changed("traitRequirements")){/* unchanged */}
  }
  if(!game.user.isGM&&i.parent?.documentName==="Actor"&&!NR.advancementAllowed(i.parent,i)&&((Number(s.marks??0)>Number(old.marks??0))||changed("training")))throw Error("Legacy or unavailable Trait locks advancement.");
 }catch(error){ui.notifications.warn(error.message);return false;}
 try {
  syncSkillMarks(i,change);
 } catch (error) {
  ui.notifications.warn(error.message);
  return false;
 }
 if(i.type==="companion"){const m=foundry.utils.mergeObject(i.toObject(),foundry.utils.expandObject(change),{inplace:false}).system;if(m.vit>m.vitMax)foundry.utils.setProperty(change,"system.vit",m.vitMax);}
 if(!["ability","specialization"].includes(i.type))return;
 const proposed=foundry.utils.mergeObject(i.toObject(),foundry.utils.expandObject(change),{inplace:false});
 const s=proposed.system;if(i.type!=="ability")return;if(!R.legalProps(s.props,{budget:R.rank(s.marks),allowed:s.allowed,damaging:["physical","mental"].includes(s.kind),vCap:E.recoveryCapFor(i.parent,{type:"ability",system:s})})){ui.notifications.warn("Illegal ability allocation: Q ≤ P, property ≤ 4, total ≤ earned rank, only eligible properties.");return false;}
});
Hooks.on("preUpdateActor",(a,change)=>{
 const d=foundry.utils.mergeObject(a.toObject(),foundry.utils.expandObject(change),{inplace:false});const oldErrors=validateOrigin(a.system),errors=validateOrigin(d.system);
 if(!game.user.isGM&&a.type==="character"){
  const old=a.system,s=d.system,changed=k=>JSON.stringify(old[k])!==JSON.stringify(s[k]);
  try{
   const locked=old.starterChosen||old.starterDraft?.originSaved||old.traitState?.version===1;
   if(locked&&["traitBindings","traitState","traitChangeLog",...Array.from({length:4},(_,i)=>["originTrait"+(i+1),"originSource"+(i+1)]).flat()].some(changed))throw Error("Completed identity and mechanical trait changes require GM approval.");
   if(!locked&&(changed("traitBindings")||changed("traitState"))&&s.traitState?.version===1)MT.validateBindings(s,traitCategories);
   else if(!locked&&changed("traitBindings"))throw Error("Save approved trait bindings through Character Creation.");
  }catch(error){ui.notifications.warn(error.message);return false;}
 }if(errors.length&&JSON.stringify(errors)!==JSON.stringify(oldErrors)){ui.notifications.warn(errors.join(" "));return false;}if(d.system.action.value>d.system.action.max)foundry.utils.setProperty(change,"system.action.value",d.system.action.max);for(const k of ["ph","mh","guard"]){const tr=d.system[k];if(tr.value>tr.max)foundry.utils.setProperty(change,"system."+k+".value",tr.max);}
});

// The welcome controls only mount while the explicitly flagged home scene is viewed.
Hooks.on("canvasReady",()=>{onLandingCanvasReady();B.refreshAllDefenseBadges();if(primaryGM())for(const t of globalThis.canvas?.tokens?.placeables??[])if(t.actor?.isToken)CN.syncConditions(t.actor).catch(E.warn)});
Hooks.on("canvasTearDown",removeLandingHub);
Hooks.on("updateUser",()=>renderLandingHub());
Hooks.on("createActor",()=>renderLandingHub());
Hooks.on("deleteActor",()=>renderLandingHub());
Hooks.on("updateActor",(_actor,change)=>{if("ownership" in change||"name" in change)renderLandingHub();B.refreshAllDefenseBadges()});
Hooks.on("createJournalEntry",()=>renderLandingHub());
Hooks.on("deleteJournalEntry",()=>renderLandingHub());
Hooks.on("updateJournalEntry",()=>renderLandingHub());
Hooks.on("updateScene",(_scene,change)=>{if("active" in change)renderLandingHub()});

// Refresh range hints without rerendering the sheet or interrupting input.
let rangeHintsQueued=false;
function queueRangeHints(){
 if(rangeHintsQueued)return;rangeHintsQueued=true;
 setTimeout(()=>{rangeHintsQueued=false;for(const app of foundry.applications.instances?.values?.()??[]){
  if(app instanceof DeedActorSheet&&app.rendered){app.refreshActionTracker();app.refreshTargetingHints();}
 }},60);
}
for(const hook of ["targetToken","controlToken","updateToken","moveToken","updateCombat","deleteCombat","createCombatant","deleteCombatant","updateCombatant","canvasReady","updateActor","updateActorDelta","deedforgedActionsChanged"])Hooks.on(hook,queueRangeHints);

Hooks.on("deedforgedActionsChanged",a=>{const sheet=a.sheet;if(sheet instanceof DeedActorSheet&&sheet.rendered){sheet.refreshActionTracker();sheet.refreshTargetingHints();}});

E.registerAcquisitionHooks();

// Primary GM owns concentration when PH/MH or conditions change; the actor-side
// health checkpoint deduplicates linked and synthetic token notifications.
Hooks.on("updateActor",a=>{if(E.isPrimaryGM()&&a.system?.chargedAbility?.id)E.checkChargeConcentration(a).catch(E.warn)});
Hooks.on("updateActorDelta",d=>{const a=d.syntheticActor??d.parent?.actor;if(E.isPrimaryGM()&&a?.system?.chargedAbility?.id)E.checkChargeConcentration(a).catch(E.warn)});
Hooks.on("deleteItem",i=>{const a=i.parent;if(E.isPrimaryGM()&&a?.system?.chargedAbility?.itemId===i.id&&a.system.chargedAbility.id)E.checkChargeConcentration(a).catch(E.warn)});
