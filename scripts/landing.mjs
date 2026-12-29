/* Optional system home scene. The GM opts into creating and activating it.
   All displayed campaign information is player-facing. No game rules change. */
import {ID,esc,form,field,requireGM,confirmation,warn} from "./engine.mjs";
import {option,choiceMarkup,wireChoiceFilters} from "./choices.mjs";
import {ORC_NOTICE_HTML} from "./orc-notice.mjs";
import {syncLandingArtwork,removeLandingArtwork} from "./landing-artwork.mjs";

export const LANDING_ART="systems/deedforged/assets/landing/home.webp";
export const LANDING_LEVEL_ID="deedforgedhome01";
export const DEFAULT_BOARD=Object.freeze({campaign:"",objective:"",nextSession:"",notice:""});
export const SCENE_FLAG="landingScene", JOURNAL_FLAG="landingJournal";
let createPromise=null, collapsed=false, selectedActor="", artworkEnabled=true, forceOriginalArtwork=false;
const collection=c=>Array.from(c??[]);
const flag=(d,k)=>d?.getFlag?.(ID,k)??d?.flags?.[ID]?.[k];
const trim=(value,max)=>String(value??"").trim().slice(0,max);
export function cleanBoard(data={}){
 return {campaign:trim(data.campaign,100),objective:trim(data.objective,420),nextSession:trim(data.nextSession,100),notice:trim(data.notice,300)};
}
export const getBoard=()=>cleanBoard(game.settings.get(ID,"landingBoard")??DEFAULT_BOARD);
export const isLandingScene=s=>flag(s,SCENE_FLAG)===true;
export const findLandingScene=()=>collection(game.scenes).find(isLandingScene)??null;
export const findLandingJournal=()=>collection(game.journal).find(j=>flag(j,JOURNAL_FLAG)===true)??null;
const readable=d=>!!d&&(game.user.isGM||d.testUserPermission?.(game.user,"OBSERVER")===true);
const usable=a=>a?.type==="character"&&(game.user.isGM||a.isOwner===true);
export function ownedCharacters(){
 const a=collection(game.actors).filter(usable).sort((x,y)=>String(x.name).localeCompare(String(y.name)));
 const assigned=game.user.character;
 if(usable(assigned)){
  const index=a.findIndex(x=>x.id===assigned.id);
  if(index!==-1)a.splice(index,1);
  a.unshift(assigned);
 }
 return a;
}
export const findPlayerGuide=()=>collection(game.journal).find(j=>["Siltmere • Player guide","Reedwater • Player guide"].includes(j.name)&&readable(j))??null;
function findPage(j,n){return collection(j?.pages).find(p=>p.name===n)??null}
// Foundry v14 stores the background on an embedded Level, not the Scene.
function landingLevelSource(){return {_id:LANDING_LEVEL_ID,name:"Home",elevation:{bottom:0,top:10},background:{src:LANDING_ART}}}
export async function ensureLandingArtwork(scene,{restore=false}={}){
 requireGM();
 if(!isLandingScene(scene))throw Error("Open the landing scene first.");
 let level=scene.levels?.get?.(scene.initialLevel)??scene.firstLevel??collection(scene.levels)[0];
 if(!level){
  [level]=await scene.createEmbeddedDocuments("Level",[landingLevelSource()],{keepId:true});
  if(!level)throw Error("Unable to create the landing artwork level.");
 }
 if((restore||!level.background?.src)&&level.background?.src!==LANDING_ART){
  await level.update({"background.src":LANDING_ART});
 }
 // A migrated scene may have no valid starting level. Repair it without replacing the scene.
 if(!scene.levels?.get?.(scene.initialLevel))await scene.update({initialLevel:level.id});
 return level;
}
export function sceneSource(journal){
 const page=findPage(journal,"Campaign notes");
 return {
  name:"Deedforged • Landing Page",navName:"Home",width:1920,height:1080,padding:0,
  levels:[landingLevelSource()],initialLevel:LANDING_LEVEL_ID,
  grid:{type:0,size:100,distance:5,units:"ft",alpha:0,color:"#e3d9bc"},
  tokenVision:false,active:false,navigation:true,navOrder:-100,
  thumb:LANDING_ART,backgroundColor:"#1b2524",ownership:{default:2},
  flags:{[ID]:{[SCENE_FLAG]:true}},journal:journal.id,journalEntryPage:page?.id??null,
  tokens:[],walls:[],lights:[],drawings:[],tiles:[],sounds:[],regions:[],templates:[],
  notes:[{x:1740,y:900,entryId:journal.id,pageId:page?.id??null,text:"Campaign board",texture:{src:"icons/svg/book.svg"},iconSize:48,fontFamily:"Signika",fontSize:24,textColor:"#f5e6c8",textAnchor:1,global:true}]
 };
}
export async function createOrOpenLanding(){
 requireGM();
 if(createPromise)return createPromise;
 createPromise=(async()=>{
  let j=findLandingJournal(),s=findLandingScene();
  if(!j){
   const res=await fetch(foundry.utils.getRoute("systems/deedforged/data/landing.json"));
   if(!res.ok)throw Error("Unable to load the landing journal.");
   const data=await res.json();
   if(data.schema!==1||!data.journal?.pages?.length)throw Error("Invalid landing journal data.");
   j=await foundry.documents.JournalEntry.create(data.journal);
   if(!j)throw Error("Unable to create the landing journal.");
  }
  if(!s){
   s=await foundry.documents.Scene.create(sceneSource(j));
   if(!s)throw Error("Unable to create the landing scene.");
   ui.notifications.info("Deedforged home scene created. Use Set as active scene to bring the players here.");
  }
  // Viewing never moves other players or replaces an active encounter.
  let level;
  try{level=await ensureLandingArtwork(s);}catch(error){console.warn("Deedforged: native Home level could not be repaired; use the dashboard artwork.",error);}
  await s.view(level?{level:level.id}:{});
  collapsed=false;artworkEnabled=true;forceOriginalArtwork=false;
  if(globalThis.canvas?.scene?.id===s.id)renderLandingHub(s);
  return s;
 })().finally(()=>{createPromise=null});
 return createPromise;
}
export async function editCampaignBoard(){
 requireGM();
 const b=getBoard();
 const input=(name,value,max,placeholder)=>`<input name="${name}" type="text" maxlength="${max}" value="${esc(value)}" placeholder="${esc(placeholder)}">`;
 const area=(name,value,max,placeholder)=>`<textarea name="${name}" rows="3" maxlength="${max}" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`;
 const result=await form("Edit player campaign board",
  '<p>These details are visible to all players who view the landing scene. Keep GM-only information in a private journal.</p>'+
  field("Campaign name",input("campaign",b.campaign,100,game.world?.title??"Campaign"))+
  field("Current quest",area("objective",b.objective,420,"What is the party doing next?"))+
  field("Next session",input("nextSession",b.nextSession,100,"Date and time, with time zone"))+
  field("Announcement",area("notice",b.notice,300,"Optional message for players")),"Save board");
 if(!result)return;
 await game.settings.set(ID,"landingBoard",cleanBoard(result));
 ui.notifications.info("Campaign board updated.");
 renderLandingHub();
}
const actionIcon={license:"fa-scale-balanced",character:"fa-user-shield",rules:"fa-book-open",notes:"fa-scroll",reedwater:"fa-map",activate:"fa-flag",edit:"fa-pen",continue:"fa-arrow-right",collapse:"fa-minus",expand:"fa-compass"};
function button(action,label,sub="",disabled=false){
 return `<button type="button" data-df-home="${action}" class="df-home-action${disabled?" df-home-disabled":""}"${disabled?" disabled":""}><i class="fa-solid ${actionIcon[action]}" aria-hidden="true"></i><span><strong>${esc(label)}</strong>${sub?'<small>'+esc(sub)+'</small>':""}</span><i class="fa-solid fa-chevron-right df-home-arrow" aria-hidden="true"></i></button>`;
}
export function landingMarkup({board,worldTitle="",actors=[],assignedId="",guide=false,journal=true,isGM=false,activeHere=false,canContinue=false,version="",showArtwork=true}){
 const title=board.campaign||worldTitle||"Your campaign";
 const chosen=actors.find(a=>a.id===assignedId)??actors[0];
 const actorOptions=actors.length>1?`<details class="df-home-actor-pick"><summary>Character: ${esc(chosen?.name??"Choose character")}</summary>${choiceMarkup("df-actor-pick",actors.map(a=>option(a.id,a.name,a.id===chosen?.id,{tone:"skills"})))}</details>`:"";
 return `<section class="df-home-panel" aria-label="Deedforged campaign landing page">
  <header class="df-home-header"><div class="df-home-wordmark">DEEDFORGED</div><span class="df-home-version">CORE v0.10 · SYSTEM ${esc(version)}</span><button class="df-home-minimize" type="button" data-df-home="collapse" aria-label="Hide welcome panel" title="Hide welcome panel"><i class="fa-solid fa-minus" aria-hidden="true"></i></button></header>
  <div class="df-home-campaign"><h1>${esc(title)}</h1><div class="df-home-rule"></div>
  <div class="df-home-board">
   <div class="df-home-board-section"><span class="df-home-kicker"><i class="fa-solid fa-compass" aria-hidden="true"></i> Current quest</span><p>${esc(board.objective||"No quest posted yet.")}</p></div>
   <div class="df-home-board-section"><span class="df-home-kicker"><i class="fa-regular fa-calendar" aria-hidden="true"></i> Next session</span><p>${esc(board.nextSession||"Not scheduled")}</p></div>
   ${board.notice?`<div class="df-home-board-section df-home-notice"><span class="df-home-kicker"><i class="fa-solid fa-bullhorn" aria-hidden="true"></i> Announcement</span><p>${esc(board.notice)}</p></div>`:""}
  </div>
  <h2 class="df-home-section-title">At the table</h2>
  ${actorOptions}
  <div class="df-home-actions">
   ${button("character",chosen?"My character":"My character",chosen?chosen.name:"No character assigned",!chosen)}
   ${button("rules","Quick rules","Checks, turns and advancement",!journal)}
   ${button("notes","Campaign notes","Quests and session log",!journal)}
   ${button("reedwater","Starter adventure",guide?"Siltmere player guide":isGM?"Open starter adventure library":"Not imported yet",!guide&&!isGM)}
   ${button("license","ORC license","Credits & rules reuse")}
  </div>
  ${canContinue?`<div class="df-home-continue">${button("continue","Return to play","View the active scene")}</div>`:""}
  ${isGM?`<div class="df-home-gm"><span>GM controls</span><div><button type="button" data-df-home="edit"><i class="fa-solid fa-pen" aria-hidden="true"></i> Edit campaign board</button><button type="button" data-df-home="restore"><i class="fa-solid fa-image" aria-hidden="true"></i> Restore landing artwork</button><button type="button" data-df-home="toggleArtwork" title="Toggle this device’s artwork layer, for viewing or editing the original scene canvas"><i class="fa-solid fa-layer-group" aria-hidden="true"></i> ${showArtwork?"View scene canvas":"Show landing artwork"}</button>${activeHere?"":'<button type="button" data-df-home="activate"><i class="fa-solid fa-flag" aria-hidden="true"></i> Set as active scene</button>'}</div></div>`:""}
  </div></section>`;
}
async function openSheet(doc,pageName){
 if(!readable(doc)&&!usable(doc))throw Error("This content is not available to you.");
 const sheet=doc.sheet;
 if(!sheet)throw Error("This document has no sheet.");
 const page=pageName?findPage(doc,pageName):null;
 if(page&&!readable(page))throw Error("This page is not available to you.");
 const v2=foundry.applications.api.ApplicationV2;
 if(v2&&sheet instanceof v2)await sheet.render({force:true,...(page?{pageId:page.id}:{})});
 else await sheet.render(true,page?{pageId:page.id}:{});
}
export async function handleLandingAction(action,actorId=""){
 switch(action){
  case "license":return form("ORC License & Attribution",ORC_NOTICE_HTML,"Close");
  case "character":{
   const a=ownedCharacters().find(x=>x.id===actorId);
   if(!a)throw Error("Ask the GM to assign you a character.");
   return openSheet(a);
  }
  case "rules":{
   const imported=collection(game.journal).find(j=>flag(j,"starterRules")===true&&readable(j));
   if(imported)return openSheet(imported);
   const pack=game.packs?.get("deedforged.starter-rules");
   if(pack?.getDocument){
    try{const guide=await pack.getDocument("da90e7bcb7ae239a");if(readable(guide))return openSheet(guide);}catch(e){console.warn("Deedforged starter guide fallback",e);}
   }
   return openSheet(findLandingJournal(),"Quick rules");
  }
  case "notes":return openSheet(findLandingJournal(),"Campaign notes");
  case "reedwater":{
   const guide=findPlayerGuide();
   if(guide)return openSheet(guide,"Welcome");
   if(!game.user.isGM)throw Error("Your GM has not imported the starter adventure.");
   const pack=game.packs?.get("deedforged.starter-adventures");
   if(pack?.getDocument){const adventure=await pack.getDocument("2ce568a00789b8ca");if(adventure)return openSheet(adventure);}
   ui.notifications.info("Open Compendium Packs → Free Starter Adventures → The Beacon at Siltmere.");
   return;
  }
  case "continue":{
   const active=game.scenes?.active;
   if(!active||isLandingScene(active))return;
   return active.view();
  }
  case "edit":return editCampaignBoard();
  case "restore":{
   requireGM();
   const landing=globalThis.canvas?.scene;
   if(!isLandingScene(landing))throw Error("Open the landing scene first.");
   if(!await confirmation("Restore landing artwork","<p>Restore the original Deedforged artwork? This replaces any custom background but keeps your campaign board, journals and scene.</p>"))return;
   artworkEnabled=true;forceOriginalArtwork=true;
   renderLandingHub(landing);
   let level;
   try{level=await ensureLandingArtwork(landing,{restore:true});await landing.view({level:level.id});forceOriginalArtwork=false;}
   catch(error){console.warn("Deedforged: native background restore failed; independent artwork remains enabled.",error);}
   renderLandingHub(landing);
   ui.notifications.info(level?"Landing artwork restored.":"Landing dashboard artwork displayed; the native scene background could not be restored.");
   return level;
  }
  case "activate":{
   requireGM();
   const landing=globalThis.canvas?.scene;
   if(!isLandingScene(landing))throw Error("Open the landing scene first.");
   if(await confirmation("Set home as active scene","<p>Bring connected players to the Deedforged landing scene now?</p>"))return landing.activate({pullUsers:true});
   return;
  }
 }
}
export function removeLandingHub(){
 if(typeof document!=="undefined")document.getElementById("df-landing-hub")?.remove();
 removeLandingArtwork();
}
export function landingArtworkSource(scene){
 const level=scene?.levels?.get?.(scene.initialLevel)??scene?.firstLevel??collection(scene?.levels)[0];
 return forceOriginalArtwork?LANDING_ART:level?.background?.src||LANDING_ART;
}
export function renderLandingHub(scene=globalThis.canvas?.scene){
 if(typeof document==="undefined")return;
 document.getElementById("df-landing-hub")?.remove();
 if(!isLandingScene(scene)){removeLandingArtwork();return;}
 syncLandingArtwork(scene,landingArtworkSource(scene),{enabled:artworkEnabled});
 const actors=ownedCharacters(),assigned=game.user.character;
 const pick=actors.find(a=>a.id===selectedActor)??actors.find(a=>a.id===assigned?.id)??actors[0];
 selectedActor=pick?.id??"";
 const root=document.createElement("div");
 root.id="df-landing-hub";
 if(collapsed){
  root.classList.add("df-home-collapsed");
  root.innerHTML='<button type="button" data-df-home="expand" class="df-home-reopen"><i class="fa-solid fa-compass" aria-hidden="true"></i> Campaign board</button>';
 }else{
  const active=game.scenes?.active;
  root.innerHTML=landingMarkup({board:getBoard(),worldTitle:game.world?.title??"",actors:actors.map(a=>({id:a.id,name:a.name})),assignedId:selectedActor,guide:!!findPlayerGuide(),journal:readable(findLandingJournal()),isGM:game.user.isGM,activeHere:active?.id===scene.id,canContinue:!!active&&active.id!==scene.id,version:game.system.version,showArtwork:artworkEnabled});
 }
 root.addEventListener("click",async e=>{
  const target=e.target.closest?.("[data-df-home]");
  if(!target||target.disabled)return;
  e.preventDefault();e.stopPropagation();
  const action=target.dataset.dfHome;
  if(action==="toggleArtwork"){if(!game.user.isGM)return;artworkEnabled=!artworkEnabled;renderLandingHub(scene);return;}
  if(action==="collapse"||action==="expand"){
   collapsed=action==="collapse";renderLandingHub(scene);return;
  }
  try{await handleLandingAction(action,selectedActor);}catch(error){warn(error)}
 });
 root.addEventListener("change",e=>{
  if(e.target.matches?.('input[name="df-actor-pick"]')){selectedActor=e.target.value;renderLandingHub(scene);}
 });
 // Pointer interaction stays on real controls, never captures the canvas.
 for(const type of ["pointerdown","mousedown","wheel","dblclick"])root.addEventListener(type,e=>e.stopPropagation());
 document.body.append(root);wireChoiceFilters(root);
}
export function onLandingCanvasReady(c){collapsed=false;selectedActor="";artworkEnabled=true;forceOriginalArtwork=false;renderLandingHub(c?.scene)}
export function registerLanding(){
 game.settings.register(ID,"landingBoard",{name:"Player campaign board",scope:"world",config:false,type:Object,default:{...DEFAULT_BOARD},onChange:()=>renderLandingHub()});
}
