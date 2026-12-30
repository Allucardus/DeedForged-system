import * as E from "./engine.mjs";
import * as R from "./rules.mjs";
import {PreserveView} from "./view-state.mjs";
import {profile,profileSummary,sampleParty,makeSimulation,TIERS} from "./encounter-math.mjs";
const {ApplicationV2,HandlebarsApplicationMixin}=foundry.applications.api;
const safe=fn=>async function(e,t){try{E.requireGM();await fn.call(this,e,t);}catch(err){E.warn(err);}};
const pct=n=>(n*100).toFixed(1)+"%";
const advice={
 "Low risk":"Good for a warm-up or a brief story fight. Consider an added objective if it needs more tension.",
 "Moderate":"Suitable for a routine fight; allow recovery time and a retreat route.",
 "Challenging":"A meaningful encounter. Give players information and ways to change the odds.",
 "Dangerous":"Expect serious pressure. Consider fewer foes, a wave arriving later, or an escape condition.",
 "Extreme":"High risk of party defeat or multiple heroes falling. Reduce enemy actions or numbers; avoid a forced fight.",
 "Unresolved":"Many trials hit the round limit. Inspect defense, damage, and available attacks; add an alternative objective."
};
const compact=r=>({...r,winText:pct(r.win),lossText:pct(r.loss),timeoutText:pct(r.timeout),downText:pct(r.anyDown),meanText:pct(r.meanDown),criticalText:pct(r.critical),roundText:r.rounds.toFixed(1),lossRange:r.lossCI.map(pct).join("–"),downRange:r.downCI.map(pct).join("–"),advice:advice[r.rating],borderline:[.01,.03,.10,.30].some(t=>r.lossCI[0]<t&&r.lossCI[1]>t)||[.10,.35,.70].some(t=>r.downCI[0]<t&&r.downCI[1]>t)});
const list=collection=>collection?.contents??[];
const options=(values,selected)=>values.map(v=>({...v,selected:v.key===selected}));
function worldActors(){return list(game.actors);}
function actorSource(doc){return doc.toObject?.()??doc;}
function groupBy(rows){
 const groups=new Map();
 for(const row of rows){if(!groups.has(row.group))groups.set(row.group,[]);groups.get(row.group).push(row);}
 return [...groups.entries()].map(([label,entries])=>({label,entries:entries.sort((a,b)=>a.name.localeCompare(b.name))}));
}
export class EncounterBuilder extends PreserveView(HandlebarsApplicationMixin(ApplicationV2)){
 static DEFAULT_OPTIONS={id:"deedforged-encounter-builder",classes:["deedforged","df-encounter-builder"],window:{title:"Deedforged • Encounter builder",resizable:true},position:{width:850,height:780},actions:{
  party:safe(async function(){this.capture();const key=this.config.hero;if(!key||this.heroKeys.includes(key))return;if(this.heroKeys.length>=12)throw Error("Up to 12 heroes.");this.heroKeys.push(key);this.mode="actual";this.changed();}),
  sample:safe(async function(){this.capture();this.mode="sample";this.changed();}),
  actual:safe(async function(){this.capture();this.mode="actual";this.changed();}),
  partyAuto:safe(async function(){this.capture();this.selectCurrentParty();this.changed();}),
  removeHero:safe(async function(_e,t){this.capture();this.heroKeys=this.heroKeys.filter(k=>k!==t.dataset.key);this.changed();}),
  add:safe(async function(){this.capture();const key=this.config.enemy;if(!key||!this.enemies().some(e=>e.key===key))throw Error("Choose an enemy.");const old=this.rows.find(r=>r.key===key),qty=R.clamp(this.config.qty,1,12);if(this.rows.reduce((n,r)=>n+r.qty,0)+qty>24)throw Error("Up to 24 enemy combatants.");if(old)old.qty+=qty;else this.rows.push({key,qty});this.changed();}),
  plus:safe(async function(_e,t){this.capture();const row=this.rows.find(r=>r.key===t.dataset.key);if(row&&this.rows.reduce((n,r)=>n+r.qty,0)<24)row.qty++;this.changed();}),
  minus:safe(async function(_e,t){this.capture();const row=this.rows.find(r=>r.key===t.dataset.key);if(row)row.qty--;this.rows=this.rows.filter(r=>r.qty>0);this.changed();}),
  remove:safe(async function(_e,t){this.capture();this.rows=this.rows.filter(r=>r.key!==t.dataset.key);this.changed();}),
  clear:safe(async function(){this.capture();this.rows=[];this.changed();}),
  run:safe(async function(){await this.run();}),
  cancel:safe(async function(){this.cancelled=true;}),
  create:safe(async function(){await this.create();}),
  report:safe(async function(){if(!this.result)throw Error("Run the simulation first.");foundry.utils.saveDataToFile(JSON.stringify(this.report,null,2),"application/json","deedforged-encounter-estimate.json");})
 }};
 static PARTS={main:{template:"systems/deedforged/templates/encounter-builder.hbs",scrollable:[".df-scroll"]}};
 constructor(options){super(options);this.rows=[];this.heroKeys=[];this.mode="actual";this.config={hero:"",enemy:"",enemyFilter:"",qty:1,tier:"Novice",size:4,full:false,boosts:true,healing:true,heroTax:0,enemyTax:0,areaTargets:2,baseCR:3,trials:500,seed:71247};this.busy=false;this.result=null;this.created=false;this.initialized=false;}
 heroes(){
  const actors=worldActors().filter(a=>a.type==="character").map(a=>({key:"world:"+a.id,group:"World characters",name:a.name,raw:a}));
  // Include unlinked, placed character tokens as their own actual combatants.
  for(const token of globalThis.canvas?.scene?.tokens?.contents??[]){if(!token.actorLink&&token.actor?.type==="character")actors.push({key:"token:"+token.id,group:"Current scene · unlinked",name:token.name,raw:token.actor});}
  return actors;
 }
 selectCurrentParty(){
  const heroes=this.heroes(),scene=globalThis.canvas?.scene?.tokens?.contents??[],keys=new Set(scene.filter(t=>t.actor?.type==="character"&&t.actor.hasPlayerOwner).map(t=>t.actorLink?"world:"+t.actor.id:"token:"+t.id));
  const sceneHeroes=heroes.filter(a=>keys.has(a.key)),owners=heroes.filter(a=>a.key.startsWith("world:")&&a.raw.hasPlayerOwner);
  this.heroKeys=(sceneHeroes.length?sceneHeroes:owners.length?owners:[]).slice(0,12).map(a=>a.key);
  this.mode=this.heroKeys.length?"actual":"sample";
 }
 enemies(){
  const stock=E.actorCatalog.filter(a=>a.type==="creature").map((a,i)=>({key:"stock:"+i,group:"Bestiary · "+(a.system.creatureRole??"Encounter"),name:a.name,raw:a}));
  const actors=worldActors().filter(a=>a.type==="creature").map(a=>({key:"world:"+a.id,group:"World creatures · "+(a.system.creatureRole??"Encounter"),name:a.name,raw:a}));
  for(const token of globalThis.canvas?.scene?.tokens?.contents??[]){if(!token.actorLink&&token.actor?.type==="creature")actors.push({key:"token:"+token.id,group:"Current scene · unlinked",name:token.name,raw:token.actor});}
  return [...actors,...stock];
 }
 capture(){
  const root=this.element;if(!root?.querySelectorAll)return;
  for(const el of root.querySelectorAll("[data-enc-config]"))this.config[el.name]=el.type==="checkbox"?el.checked:el.type==="number"?Number(el.value):el.value;
 }
 changed(){this.result=null;this.report=null;this.created=false;this.render({force:true});}
 profiles(){
  const opts={full:this.config.full,boosts:this.config.boosts},sources=this.heroes(),foes=this.enemies();
  const h=this.mode==="sample"?sampleParty(this.config.tier,R.clamp(this.config.size,1,12)).map(a=>profile(a,opts)):this.heroKeys.map(k=>sources.find(a=>a.key===k)).filter(Boolean).map(a=>profile(a.raw,opts));
  const rows=this.rows.map(r=>{const src=foes.find(e=>e.key===r.key);return src?{...r,src,p:profile(src.raw,opts)}:null;}).filter(Boolean);
  return {h,rows,e:rows.flatMap(r=>Array(r.qty).fill(r.p))};
 }
 async _prepareContext(optionsArg){
  E.requireGM();await E.loadCatalog();const base=await super._prepareContext(optionsArg),heroes=this.heroes(),enemies=this.enemies();
  if(!this.initialized){this.initialized=true;this.selectCurrentParty();}
  if(!heroes.some(a=>a.key===this.config.hero))this.config.hero=heroes.find(a=>!this.heroKeys.includes(a.key))?.key??heroes[0]?.key??"";
  if(!enemies.some(a=>a.key===this.config.enemy))this.config.enemy=enemies[0]?.key??"";
  const {h,rows,e}=this.profiles(),selectedHeroes=this.mode==="actual"?this.heroKeys.map(k=>({key:k,source:heroes.find(a=>a.key===k)})).filter(r=>r.source).map(r=>({...profileSummary(profile(r.source.raw,{full:this.config.full,boosts:this.config.boosts})),key:r.key})):h.map(profileSummary);
  const filter=String(this.config.enemyFilter??"").trim().toLowerCase();
  const filtered=enemies.filter(x=>!filter||(x.name+" "+x.group).toLowerCase().includes(filter));
  if(!filtered.some(x=>x.key===this.config.enemy))this.config.enemy=filtered[0]?.key??"";
  const enemyGroups=groupBy(filtered).map(g=>({...g,entries:g.entries.map(x=>({...x,selected:x.key===this.config.enemy,label:x.name+" · PH "+(x.raw.system.ph?.max??"?")+" / MH "+(x.raw.system.mh?.max??"?")}))}));
  const notes=[...new Set([...h,...e].flatMap(p=>p.notes))];
  const cap=this.config;
  return {...base,config:cap,sample:this.mode==="sample",actual:this.mode==="actual",heroChoices:options(heroes.filter(a=>!this.heroKeys.includes(a.key)).map(a=>({key:a.key,label:a.name+" · "+a.group})),cap.hero),enemyGroups,heroRows:selectedHeroes,enemyRows:rows.map(r=>({...profileSummary(r.p),key:r.key,qty:r.qty})),tiers:options(TIERS.map(t=>({key:t.name,label:t.name+" · "+t.health+" PH/MH"})),cap.tier),heroNames:h.map(a=>a.name).join(", "),heroCount:h.length,enemyCount:e.length,threat:e.reduce((n,p)=>n+p.threat,0),notes,result:this.result?compact(this.result):null,busy:this.busy,created:this.created};
 }
 async _onRender(context,opts){
  await super._onRender(context,opts);
  this.element?.querySelectorAll("[data-enc-config]").forEach(el=>el.addEventListener("change",()=>{if(this.busy)return;this.capture();if(["enemy","hero","qty"].includes(el.name))return;if(el.name==="enemyFilter"){this.render({force:true});return;}this.changed();}));
 }
 async run(){
  E.requireGM();if(this.busy)return;this.capture();const {h,e}=this.profiles();
  Object.assign(this.config,{trials:R.clamp(this.config.trials,100,3000),seed:Number(this.config.seed)>>>0,baseCR:R.clamp(this.config.baseCR,1,10),heroTax:R.clamp(this.config.heroTax,0,2),enemyTax:R.clamp(this.config.enemyTax,0,2)});
  const s=makeSimulation(h,e,{...this.config,maxRounds:20});
  this.busy=true;this.cancelled=false;this.result=null;this.report=null;await this.render({force:true});
  try{
   let done=0;while(done<s.n&&!this.cancelled&&this.rendered){const tick=performance.now();do{done=s.step(1);}while(done<s.n&&performance.now()-tick<16);const label=this.element?.querySelector("[data-enc-progress]");if(label)label.textContent=done+" / "+s.n+" simulated fights";await new Promise(r=>setTimeout(r,0));}
   if(!this.cancelled&&done===s.n){this.result=s.result();this.report={version:game.system.version,model:"combat-pressure estimate",party:h.map(profileSummary),enemies:e.map(profileSummary),settings:{...this.config,trials:s.n},result:this.result};}
  }finally{this.busy=false;if(this.rendered)this.render({force:true});}
 }
 async create(){
  E.requireGM();if(this.busy||this.created)throw Error("Encounter already created; change the plan to create another.");
  const {rows}=this.profiles();if(!rows.length)throw Error("Add enemies first.");
  if(!await E.confirmation("Create encounter actor copies?",'<p>Create '+rows.length+' new actor profiles for '+rows.reduce((n,r)=>n+r.qty,0)+' planned enemies? No tokens are placed and existing actors are not edited. Drag the specified number of unlinked tokens onto your scene.</p>'))return;
  // Lock during the asynchronous database write; verify GM privileges again.
  E.requireGM();if(this.busy||this.created)return;this.busy=true;
  try{
   const data=rows.map(r=>{const raw=actorSource(r.src.raw),copy=foundry.utils.deepClone(raw);delete copy._id;delete copy.folder;delete copy.folderName;delete copy._stats;copy.name=r.src.name+" (Encounter ×"+r.qty+")";copy.prototypeToken={...copy.prototypeToken,actorLink:false};return copy;});
   await foundry.documents.Actor.createDocuments(data);this.created=true;
   ui.notifications.info("Encounter actors created. Drag the listed number of unlinked tokens from each profile.");
  }finally{this.busy=false;this.render({force:true});}
 }
}
let builder;
export function openEncounterBuilder(){E.requireGM();builder??=new EncounterBuilder();builder.render({force:true});}
