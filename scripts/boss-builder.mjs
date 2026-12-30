import * as E from "./engine.mjs";
import * as R from "./rules.mjs";
import {BASIC_DEFENSES} from "./defense-rules.mjs";
import {DAMAGE_TYPES} from "./equipment.mjs";
import {PreserveView} from "./view-state.mjs";
import {bossDefaults,bossSource,BOSS_TIERS,BOSS_MECHANICS,BOSS_ART,BOSS_POWERS} from "./boss-design.mjs";
import {sampleParty,profile,makeSimulation} from "./encounter-math.mjs";
const {ApplicationV2,HandlebarsApplicationMixin}=foundry.applications.api;
const safe=fn=>async function(e,t){try{E.requireGM();await fn.call(this,e,t);}catch(err){E.warn(err);}};
const pick=(data,selected)=>data.map(([key,label])=>({key,label,selected:key===selected}));
const pct=n=>(n*100).toFixed(1)+"%";
const summary=(label,r)=>({label,rating:r.rating,win:pct(r.win),loss:pct(r.loss),down:pct(r.anyDown),timeout:pct(r.timeout),rounds:r.rounds.toFixed(1)});
export class BossBuilder extends PreserveView(HandlebarsApplicationMixin(ApplicationV2)){
 static DEFAULT_OPTIONS={id:"deedforged-boss-builder",classes:["deedforged","df-encounter-builder","df-boss-builder"],window:{title:"Deedforged • Boss creator",resizable:true},position:{width:790,height:770},actions:{
  preset:safe(async function(){this.capture();this.applyTier();this.changed();}),
  mechanic:safe(async function(){this.capture();this.applyMechanic();this.changed();}),
  estimate:safe(async function(){await this.estimate();}),
  cancel:safe(async function(){this.cancelled=true;}),
  create:safe(async function(){await this.create();})
 }};
 static PARTS={main:{template:"systems/deedforged/templates/boss-builder.hbs",scrollable:[".df-scroll"]}};
 constructor(options){super(options);this.draft={...bossDefaults(),power:"shockwave",partyMode:this.actualParty().length?"actual":"sample"};this.result=null;this.busy=false;this.created=false;}
 capture(){for(const e of this.element?.querySelectorAll?.("[data-boss-field]")??[])this.draft[e.name]=e.type==="checkbox"?e.checked:e.type==="number"?Number(e.value):e.value;}
 changed(){this.result=null;this.created=false;this.render({force:true});}
 applyTier(){const d=bossDefaults(this.draft.tier,this.draft.mechanic);for(const k of ["ph","mh","armor","attribute","training","defenseRank","harm","harm2","threat"])this.draft[k]=d[k];}
 applyMechanic(){const m=bossDefaults(this.draft.tier,this.draft.mechanic);for(const k of ["telegraph","effect","counter","objective"])this.draft[k]=m[k];}
 actualParty(){const eligible=a=>a?.type==="character"&&a.hasPlayerOwner&&a.system.ph.value>0&&a.system.mh.value>0;const scene=(globalThis.canvas?.scene?.tokens?.contents??[]).map(t=>t.actor).filter(eligible);return [...new Map((scene.length?scene:(game.actors?.contents??[]).filter(eligible)).map(a=>[a.uuid??a.id,a])).values()].slice(0,12);}
 async _prepareContext(options){E.requireGM();const base=await super._prepareContext(options),d=this.draft;
  return {...base,d,busy:this.busy,created:this.created,result:this.result,actualNames:this.actualParty().map(a=>a.name).join(", ")||"No active player-owned characters",tiers:pick(BOSS_TIERS.map(t=>[t.name,t.name]),d.tier),art:pick(BOSS_ART,d.art),stats:pick(Object.entries(R.STATS),d.stat),stats2:pick(Object.entries(R.STATS),d.stat2),defenses:pick(BASIC_DEFENSES.map(x=>[x.key,x.label+" ("+x.stat+" + "+x.skill+")"]),d.defense),kinds:pick([["physical","PH"],["mental","MH"]],d.kind),kinds2:pick([["physical","PH"],["mental","MH"]],d.kind2),types:pick(Object.entries(DAMAGE_TYPES),d.damageType),types2:pick(Object.entries(DAMAGE_TYPES),d.damageType2),mechanics:pick(BOSS_MECHANICS.map(x=>[x.key,x.name]),d.mechanic),powers:pick([["none","None"],...BOSS_POWERS.map(x=>[x.key,x.name])],d.power),powers2:pick([["none","None"],...BOSS_POWERS.map(x=>[x.key,x.name])],d.power2),partyModes:pick([["sample","Sample tier party"],["actual","Current scene / player-owned heroes"]],d.partyMode)};
 }
 async _onRender(context,opts){await super._onRender(context,opts);this.element?.querySelectorAll("[data-boss-field]").forEach(e=>e.addEventListener("change",()=>{if(this.busy)return;this.capture();if(e.name==="tier"){this.applyTier();this.changed();return;}if(e.name==="mechanic"){this.applyMechanic();this.changed();return;}this.result=null;this.created=false;const node=this.element?.querySelector("[data-boss-results]");if(node)node.hidden=true;}));}
 async estimate(){
  E.requireGM();if(this.busy)return;this.capture();const source=bossSource(this.draft),d=this.draft,heroes=(d.partyMode==="actual"?this.actualParty():sampleParty(d.tier==="Advanced Veteran"?"Veteran":d.tier,R.clamp(d.partySize,1,12))).map(a=>profile(a));
  if(!heroes.length)throw Error("Choose sample party or assign player-owned active heroes.");
  const boss=profile(source),opts={trials:R.clamp(d.trials,100,2000),seed:Number(d.seed)>>>0,baseCR:3,maxRounds:20,healing:true};
  this.busy=true;this.cancelled=false;this.result=null;await this.render({force:true});
  try{const rows=[];for(const [label,extra] of [["Baseline",{}],["Reserved actions",{heroTax:R.clamp(d.heroTax,0,2),enemyTax:R.clamp(d.bossTax,0,2)}]]){
    const sim=makeSimulation(heroes,[boss],{...opts,...extra});let n=0;
    while(n<sim.n&&!this.cancelled&&this.rendered){const tick=performance.now();do{n=sim.step(1);}while(n<sim.n&&performance.now()-tick<14);const span=this.element?.querySelector("[data-boss-progress]");if(span)span.textContent=label+" "+n+"/"+sim.n;await new Promise(r=>setTimeout(r,0));}
    if(this.cancelled||!this.rendered)return;rows.push(summary(label,sim.result()));
   }
   this.result={party:heroes.map(a=>a.name).join(", "),trials:opts.trials,rows};
  }finally{this.busy=false;if(this.rendered)this.render({force:true});}
 }
 async create(){
  E.requireGM();if(this.busy||this.created)return;this.capture();const src=bossSource(this.draft);
  this.busy=true;try{if(!await E.confirmation("Create boss actor?",'<p>Create <b>'+E.esc(src.name)+'</b> with the selected health, attacks, defenses and boss notes? This creates a new unlinked creature only; no existing actors or scenes change.</p>'))return;
   E.requireGM();const [actor]=await foundry.documents.Actor.createDocuments([src]);this.created=true;ui.notifications.info("Boss created. Open its creature details and Notes/GM; special mechanics are GM-run.");actor?.sheet?.render({force:true});
  }finally{this.busy=false;if(this.rendered)this.render({force:true});}
 }
}
let builder;
export function openBossBuilder(){E.requireGM();builder??=new BossBuilder();builder.render({force:true});}
