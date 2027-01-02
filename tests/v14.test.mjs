import {readPackFixtures} from "./pack-fixtures.mjs";
// Contract-level Foundry v14 API simulation; intentionally not a licensed Foundry runtime.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const manifest=JSON.parse(await fs.readFile(new URL("../system.json",import.meta.url),"utf8"));
const hooks=new Map(),register=[],settings=[],menus=[],messages=[],routes=[],warnings=[];
globalThis.Hooks={on:(k,f)=>{if(k==="preCreateItem"&&hooks.has(k)){const prev=hooks.get(k);hooks.set(k,(...args)=>prev(...args)===false?false:f(...args));}else hooks.set(k,f);},once:(k,f)=>hooks.set(k,f)};
globalThis.CONFIG={Actor:{dataModels:{}},Item:{dataModels:{}},Combat:{}};
globalThis.ui={notifications:{warn:m=>warnings.push(m),info:()=>{}}};
class Field{constructor(options){this.options=options}}
class SchemaField extends Field{}
class Sheet{constructor({document}={}){this.document=document;}async _prepareContext(){return {core:true}}}
class ApplicationV2{async _prepareContext(){return {core:true}} render(){this.rendered=true;return this;}}
class DataModel{}
class Combat{}
let count=0;
function collection(){const a=[];a.get=id=>a.find(x=>x.id===id);return a;}
const folders=collection(),actors=collection(),items=collection(),journal=collection(),combats=collection();
const materialize=(data,coll)=>{const d={...structuredClone(data),id:"id"+(++count),folder:data.folder?folders.get(data.folder):null};coll.push(d);return d;};
const makeDoc=coll=>class{static async createDocuments(data){return data.map(d=>materialize(d,coll))}};
const replies=[],formBodies=[];
const packs=await readPackFixtures();
globalThis.game={packs,system:{version:manifest.version,id:"deedforged"},user:{id:"gm",isGM:true},users:{activeGM:{id:"gm"}},folders,actors,items,journal,combats,combat:null,settings:{register:(...a)=>settings.push(a),registerMenu:(...a)=>menus.push(a),get:()=>"test",set:async()=>{}}};
globalThis.foundry={
 data:{fields:{StringField:Field,NumberField:Field,BooleanField:Field,SchemaField,ObjectField:Field,ArrayField:Field}},
 abstract:{TypeDataModel:DataModel},
 utils:{getRoute:p=>"/prefix/"+p,deepClone:structuredClone},
 applications:{api:{ApplicationV2,HandlebarsApplicationMixin:Base=>class extends Base{},DialogV2:{prompt:async d=>{formBodies.push(d.content);if(d.window.title==="Final starting Skill pools")return Object.fromEntries([...d.content.matchAll(/name="(pool_[^"]+)" value="([^"]+)" checked/g)].map(m=>[m[1],m[2]]));return replies.shift();},wait:async d=>{formBodies.push(d.content);return replies.shift()}}},sheets:{ActorSheetV2:Sheet,ItemSheetV2:Sheet},apps:{DocumentSheetConfig:{registerSheet:(...a)=>register.push(a)}}},
 documents:{Combat,Actor:makeDoc(actors),Item:makeDoc(items),JournalEntry:makeDoc(journal),Folder:{create:async d=>materialize(d,folders)},ChatMessage:{getSpeaker:({actor})=>({alias:actor.name}),applyMode:(d,mode)=>({...d,mode:mode??"gm"}),create:async d=>{messages.push(d);return d}}}
};
globalThis.fetch=async path=>{
 routes.push(path);
 const name=path.split("/").at(-1);return {ok:true,json:async()=>JSON.parse(await fs.readFile(new URL("../data/"+name,import.meta.url),"utf8"))};
};
await import("../scripts/main.mjs");
const E=await import("../scripts/engine.mjs"),R=await import("../scripts/rules.mjs"),S=await import("../scripts/sheets.mjs");
await hooks.get("init")();
assert.equal(manifest.version,"0.5.0");assert.equal(manifest.compatibility.verified,"14.371");
assert.deepEqual(Object.keys(CONFIG.Actor.dataModels),Object.keys(manifest.documentTypes.Actor));
assert.deepEqual(Object.keys(CONFIG.Item.dataModels).sort(),Object.keys(manifest.documentTypes.Item).sort());
assert.deepEqual(CONFIG.Actor.trackableAttributes.character.bar,["ph","mh"]);
assert.equal(register.length,3);assert.equal(settings.length,23);assert.equal(menus.length,5);assert.ok(menus.some(x=>x[1]==="openCalendar"&&!x[2].restricted));assert.equal(typeof game.deedforged.openCalendar,"function");assert.ok(menus.some(x=>x[1]==="encounterBuilder"&&x[2].restricted));assert.equal(typeof hooks.get("canvasReady"),"function");assert.equal(typeof game.deedforged.createOrOpenLanding,"function");assert.equal(menus.find(x=>x[1]==='importContent')[2].restricted,true);
assert.equal(typeof game.deedforged.currentTheme,"function");
assert.equal(typeof game.deedforged.unified.skillPools,"function");
assert.equal(typeof CONFIG.Combat.documentClass.prototype.rollInitiative,"function");
for(const type of Object.values(CONFIG.Actor.dataModels))assert.ok(type.defineSchema().ph);
const origins=["ancestry","background","originTrait"];
assert.deepEqual(register.find(r=>r[3].types.includes("originTrait"))[3].types,origins);
for(const [name,type] of Object.entries(CONFIG.Item.dataModels)){
 const schema=type.defineSchema();
 if(!origins.includes(name)){assert.ok(schema.props);continue;}
 assert.ok(schema.description&&schema.sourceBook&&!schema.props);
 assert.equal(!!schema.originUuids,name==="originTrait");
}
for(const [doc,scope,sheet,options] of register){assert.equal(scope,manifest.id);assert.equal(options.makeDefault,true);for(const part of Object.values(sheet.PARTS))await fs.access(new URL("../"+part.template.split("/").slice(2).join("/"),import.meta.url));}
await fs.access(new URL("../templates/content.hbs",import.meta.url));
let patch;hooks.get("preCreateActor")({type:"character",updateSource:p=>patch=p},{});
assert.equal(patch["prototypeToken.actorLink"],true);assert.equal(patch["prototypeToken.bar1.attribute"],"ph");assert.equal(patch["prototypeToken.bar2.attribute"],"mh");
hooks.get("preCreateActor")({type:"character",system:{traitState:{version:1,active:[],legacy:["Natural Weapons"]}},updateSource:p=>patch=p},{});
assert.equal(patch["system.traitBindings"],undefined,"retained traits must not be replaced by empty bindings");
hooks.get("preCreateActor")({type:"creature",updateSource:p=>patch=p},{prototypeToken:{bar1:{attribute:"guard"}}});
assert.equal(patch["prototypeToken.actorLink"],false);assert.equal(patch["prototypeToken.bar1.attribute"],undefined);assert.equal(patch["prototypeToken.bar2.attribute"],"mh");
console.log("PASS v14 registration, data models, sheet/menu parts and token defaults.");
// A missing item pack refuses to publish a partial library. Restoring it
// allows a clean retry, without fetching any former catalog JSON.
const savedItemPack=packs.get("deedforged.items");
packs.delete("deedforged.items");
await assert.rejects(E.loadCatalog(), /Missing or inaccessible compendium/);
assert.equal(E.catalog.length,0);
assert.equal(E.actorCatalog.length,0);
assert.equal(E.journals.length,0);
assert.ok(!routes.some(r=>r.endsWith("/catalog.json")));
packs.set("deedforged.items",savedItemPack);
routes.length=0;
await assert.rejects(fs.access(new URL("../data/catalog.json",import.meta.url)),{code:"ENOENT"});
await Promise.all([hooks.get("ready")(),E.loadCatalog(),E.loadCatalog()]);
assert.equal(routes.length,5);assert.ok(!routes.some(r=>r.endsWith("/catalog.json")));assert.ok(routes.every(r=>r.startsWith("/prefix/systems/deedforged/data/")));
assert.equal(E.catalog.length,591);assert.equal(E.actorCatalog.length,68);assert.equal(E.journals.length,16);
replies.push({creatures:"on",heroes:"on",items:"on",journals:"on"});
await E.importContent();assert.equal(actors.length,68);assert.equal(items.length,591);assert.equal(journal.length,16);
const creature=actors.find(a=>a.type==="creature"),hero=actors.find(a=>a.type==="character");assert.equal(creature.prototypeToken.actorLink,false);assert.equal(hero.prototypeToken.actorLink,true);assert.equal(hero.prototypeToken.bar1.attribute,"ph");
assert.equal(journal.find(j=>j.name.includes("GM walkthrough")).ownership.default,0);
assert.equal(journal.find(j=>j.flags?.deedforged?.starterRules).ownership.default,2);
assert.equal(journal.find(j=>j.flags?.deedforged?.starterRules).pages.length,6);
for(const a of actors){
 const src=E.actorCatalog.find(x=>x.name===a.name);assert.equal(a.img,src.img);assert.equal(a.prototypeToken.texture.src,src.prototypeToken.texture.src);
 assert.match(a.img,/\/(?:portraits\/.+|creatures\/.+-portrait)\.webp$/);assert.match(a.prototypeToken.texture.src,/\/(?:tokens\/.+|creatures\/.+-token)\.webp$/);
}
assert.equal(typeof game.deedforged.refreshStockArtwork,"function");
const folderCount=folders.length;
replies.push({creatures:"on",heroes:"on",items:"on",journals:"on"});
await E.importContent();assert.equal(actors.length,68);assert.equal(items.length,591);assert.equal(journal.length,16);assert.equal(folders.length,folderCount);
console.log("PASS prefix-aware catalog and all 656 documents imported exactly once.");
// Standalone hero import recognizes heroes already imported via any method.
assert.equal(typeof game.deedforged.importPregeneratedHeroes,"function");
assert.equal(await E.importPregeneratedHeroes(),0);
const removedHero=actors.find(a=>a.name==="Elin Moss");
actors.splice(actors.indexOf(removedHero),1);
const renamed=actors.find(a=>a.name==="Sella Vale");
renamed.name="Sella (campaign)";
renamed.system.ph={value:6,max:11};
assert.equal(await E.importPregeneratedHeroes(),1);
assert.equal(actors.length,68);
assert.equal(actors.find(a=>a.name==="Elin Moss").folder.name,"Siltmere Pregenerated Heroes");
assert.equal(renamed.system.ph.value,6);
assert.equal(await E.importPregeneratedHeroes(),0);
game.user.isGM=false;
await assert.rejects(E.importPregeneratedHeroes,/GM only/);
game.user.isGM=true;

assert.deepEqual(S.markProgress(11),{rank:1,marks:11,next:30,stage:1,stageMax:20,maxed:false});
assert.equal(S.markProgress(250,"stat").maxed,false);assert.equal(S.markProgress(900,"stat").maxed,true);assert.equal(S.markProgress(54,"movement").stage,19);
// Exercise the actual application context generation, with Foundry-style model fields.
const actor={name:"Test hero",img:"icons/svg/mystery-man.svg",type:"character",isOwner:true,
 system:{stats:Object.fromEntries(Object.keys(R.STATS).map(k=>[k,{marks:0}])),ph:{value:10,max:10},mh:{value:8,max:10},guard:{value:0,max:0,armor:"clothing"},action:{max:3,value:3,reaction:1,reserve:0},conditions:{},movement:{marks:7},weaponMarks:{}},
 items:[{id:"skill",name:"Swordsmanship",sort:0,img:"icons/svg/book.svg",type:"specialization",system:{marks:9,modeMarks:0,props:R.emptyProps(),tags:"",attributes:"MIG",cost:1,baseRange:5}}]};
const aSheet=new S.DeedActorSheet({document:actor}),ctx=await aSheet._prepareContext({});
assert.equal(ctx.stats.length,6);assert.equal(ctx.hp.length,2);assert.equal(ctx.movementSpeed,10);assert.equal(ctx.movementProgress.stage,7);assert.equal(ctx.groups.find(g=>g.title==="Skills & specializations").items[0].progress.next,10);assert.equal(ctx.groups.find(g=>g.title==="Skills & specializations").items[0].progress.stage,9);
const item={name:"Flame",type:"ability",isOwner:true,system:{marks:10,props:R.emptyProps(),kind:"physical"}};
const iSheet=new S.DeedItemSheet({document:item}),ictx=await iSheet._prepareContext({});
assert.equal(ictx.pending,0);
await E.chat(actor,"Test","<p>Test</p>",{},[],"blind");assert.equal(messages.at(-1).mode,"blind");
await E.chat(actor,"Exchange","<p>Test</p>");assert.equal(messages.at(-1).mode,undefined);
assert.equal(warnings.length,0);
console.log("PASS actor/item sheet contexts, rank progress, v14 chat visibility.");

// Starting skills are persisted before powers open; canceled/invalid designs
// never consume a slot. Resume from stored selections rather than a blank form.
function applyPatch(obj,ch){for(const [k,v] of Object.entries(ch)){const keys=k.split(".");let target=obj;for(const part of keys.slice(0,-1))target=target[part]??={};target[keys.at(-1)]=structuredClone(v);}}
function newHero(name){const ownItems=collection();return {id:"hero"+(++count),uuid:"Actor.hero"+count,type:"character",name,isOwner:true,system:{starterChosen:false,starterDraft:{},ph:{value:7,max:7},mh:{value:7,max:7},healthMarks:{ph:0,mh:0},stats:Object.fromEntries(Object.keys(R.STATS).map(k=>[k,{marks:0}]))},items:ownItems,async update(ch){applyPatch(this,ch)},async createEmbeddedDocuments(type,data){return data.map(x=>materialize(x,ownItems));},async updateEmbeddedDocuments(type,data){for(const {_id,...patch} of data)applyPatch(ownItems.get(_id),patch);return data;}};}
const fresh=newHero("Fresh"),starterItems=fresh.items;
const picks={tier:"Novice",startingStat:"REA",skill0:"Athletics",skill1:"Acrobatics",skill2:"Stamina",skill3:"Stealth",skill4:"Melee Combat"};
const makePower=(name,extra={})=>({name,kind:"physical",stat:"REA",cost:"1",target:"ranged",range:"15",damageType:"fire",description:"A bolt of flame.",parent:"Arcana",...extra});
const origin={ancestry:"Human",background:"",goalId:"wealth",originTrait1:"Entrepreneur",originSource1:"goal",originTrait2:"Alertness",originSource2:"universal",originTrait3:"Adaptable",originSource3:"universal",originTrait4:"Field Medicine",originSource4:"universal"};
await E.seedSkills(fresh);assert.equal(starterItems.length,1);assert.equal(starterItems[0].name,"Unarmed");
replies.push({...origin,ancestry:"Elf",background:"Sailor"},{...picks,skill4:"Stealth"},null);await E.chooseStarter(fresh);assert.equal(starterItems.length,1);
replies.push(picks,null);await E.chooseStarter(fresh);
assert.equal(starterItems.filter(i=>i.type==="skill").length,5);
assert.equal(starterItems.filter(i=>i.type==="ability").length,0);
assert.equal(fresh.system.starterDraft.skillsSaved,true);assert.equal(fresh.system.starterChosen,false);
replies.push(makePower("Flame Bolt",{description:""}),makePower("Flame Bolt"),null);await E.chooseStarter(fresh);
assert.equal(starterItems.filter(i=>i.type==="ability").length,1);
assert.equal(fresh.system.starterChosen,false);
replies.push(makePower("Flame Bolt"),makePower("Longreach Flame",{cost:"2",range:"30",customUpgrades:"on",prop_P:"0",prop_R:"1"}),makePower("Star Needle",{target:"touch",damageType:"piercing",description:"A touch-range needle of light."}));
await E.chooseStarter(fresh);
assert.ok(formBodies.filter(x=>x?.includes("What does it do?")).length>=3);assert.ok(formBodies.every(x=>!x?.includes("df-start-powers")));
assert.equal(starterItems.filter(i=>i.type==="skill").length,5);
assert.equal(starterItems.filter(i=>i.type==="ability").length,3);
assert.equal(new Set(starterItems.filter(i=>i.type==="ability").map(i=>i.name)).size,3);
assert.ok(starterItems.filter(i=>["skill","ability"].includes(i.type)).every(i=>i.system.marks===10));
assert.equal(fresh.items.find(i=>i.name==="Longreach Flame").system.props.R,1);
assert.equal(fresh.system.starterChosen,true);
await assert.rejects(E.chooseStarter(fresh),/already recorded/);
// The same five skills should use the GM's rules for every new character.
const tierSetting=settings.find(([,key])=>key==="startingTier")[2];
const bonusSetting=settings.find(([,key])=>key==="allowOneShotMarks")[2];
const coinSetting=settings.find(([,key])=>key==="startingCoins")[2];
assert.equal(coinSetting.default,40);
assert.equal(coinSetting.type,Number);
assert.ok(coinSetting.validate(0) && !coinSetting.validate(-1) && !coinSetting.validate(0.5));
assert.equal(coinSetting.config,false);
for(const setting of [tierSetting,bonusSetting]){
 assert.equal(setting.scope,"world");
 assert.equal(setting.config,true);
 assert.equal(setting.restricted,true);
}
assert.equal(tierSetting.default,"Novice");
assert.equal(bonusSetting.default,false);
assert.deepEqual(Object.keys(tierSetting.choices),["Novice","Beginner","Seasoned","Veteran"]);
// A player should see the campaign rules without getting controls to edit them.
const builderRules=await import("../scripts/starter-builder.mjs");
const starterContext={existing:[],available:[]};
for(const lockedTier of Object.keys(tierSetting.choices)){
 const html=builderRules.skillsHTML({}, {...starterContext,lockedTier,oneShot:true});
 assert.ok(html.includes(lockedTier));
 assert.doesNotMatch(html,/name="(tier|oneShotMarks)"/);
 assert.equal(html.includes('name="startingStat"'),lockedTier==="Novice");
 assert.equal(html.includes("40 one-shot Marks"),lockedTier==="Novice");
}
const previousGet=game.settings.get;
const campaign={startingCoins:40,startingTier:"Novice",allowOneShotMarks:true,resourceLevel:"standard",sepRate:5,genre:"fantasy",sepParty:{}};
game.settings.get=(scope,key)=>scope==="deedforged"&&Object.hasOwn(campaign,key)?campaign[key]:previousGet(scope,key);
const {tier:ignoredTier,startingStat:ignoredStat,...skillsOnly}=picks;
for(const [tier,marks,health,attributes] of [["Beginner",30,8,25],["Seasoned",60,9,75],["Veteran",100,10,150]]){
 campaign.startingTier=tier;
 const hero=newHero(tier);
 replies.push(origin,skillsOnly,null);
 await E.chooseStarter(hero);
 assert.equal(hero.system.startingTier,tier);
 assert.equal(hero.system.starterDraft.oneShot,false);
 assert.equal(hero.system.ph.max,health);
 assert.equal(hero.system.mh.max,health);
 assert.ok(Object.values(hero.system.stats).every(s=>s.marks===attributes));
 assert.equal(hero.items.filter(i=>i.type==="skill"&&i.system.marks===marks).length,5);
}
assert.equal(fresh.system.startingTier,"Novice");
campaign.startingTier="Novice";
// Change the world tier after the skills dialog opens but before it saves.
const interrupted=newHero("Rules changed");
let tierReads=0;
game.settings.get=(scope,key)=>key==="startingTier"?(++tierReads===1?"Novice":"Seasoned"):false;
replies.push(origin,picks);
await assert.rejects(E.chooseStarter(interrupted),/GM changed/);
assert.equal(interrupted.items.length,0);
assert.equal(interrupted.system.starterDraft.tier,undefined);
game.settings.get=(scope,key)=>scope==="deedforged"&&Object.hasOwn(campaign,key)?campaign[key]:previousGet(scope,key);
const oneShot=newHero("One-shot");
replies.push(origin,{...skillsOnly,startingStat:"REA"},makePower("Ember"),makePower("Spark"),makePower("Glow"),null);
await E.chooseStarter(oneShot);assert.equal(oneShot.system.starterChosen,false);assert.equal(oneShot.items.filter(i=>i.type==="ability").length,3);
// A saved build keeps its original rules even when the next session changes.
campaign.startingTier="Veteran";
campaign.allowOneShotMarks=false;
replies.push({item0:"20",item5:"20",statMIG:"25"},{item0:"20",item5:"20"},{prop_H:"2"});
await E.chooseStarter(oneShot);assert.equal(oneShot.system.starterChosen,true);assert.equal(oneShot.items.find(i=>i.name==="Ember").system.marks,30);assert.equal(oneShot.items.find(i=>i.name==="Ember").system.props.H,2);
assert.equal(oneShot.items.filter(i=>i.type==="skill"&&i.system.marks===30).length,1);
assert.equal(oneShot.system.startingTier,"Novice");
// Exercise the same confirmation path as the nine-step window, with real
// compendium powers and one design from the existing custom power form.
{
 const actor = newHero("New hero");
 actor.system.biography = "Keep this note.";
 const origins = [
  {name:"Hunter",type:"background",uuid:"Item.hunter"},
  {name:"Tracker",type:"originTrait",system:{originUuids:["Item.hunter"]}},
  ...["Alertness","Adaptable","Field Medicine"].map(name=>({name,type:"originTrait",system:{category:"universal"}}))
 ];
 const keyFor = name => {
   const x = E.catalog.find(item=>item.name===name);
   return x.type+":"+x.system.key;
 };
 const rope= "sep:"+E.themedEquipment.find(x=>x.system.gearGenre==="fantasy"&&x.name.includes("Adventurer")).system.key, dagger="coins:"+E.themedEquipment.find(x=>x.system.gearGenre==="fantasy"&&x.name==="Dagger").system.key;
 const hero = {
  name:"Ada", ancestry:"Human", background:"Hunter", traits:["Tracker","Alertness","Adaptable","Field Medicine"],goal:{id:"wealth"},requireIdentity:true,
  skills:Object.values(skillsOnly), stat:"Reason", powers:["Wind Step","Mobility","Warm Light"],
  custom:[{t:"ability",n:"Warm Light",raw:makePower("Warm Light")}],
  concept:"Guide",cart:{[rope]:1,[dagger]:2},budget:10,tier:0,one:true,bonus:{Athletics:20,Reason:20}
 };
 const build = {hero,origins,image:"worlds/test/portrait.webp"};
 await assert.rejects(E.chooseStarter(actor,build),/GM changed/);
 campaign.startingTier="Novice";
 campaign.allowOneShotMarks=true;
 const attempt = changes => E.chooseStarter(actor,{...build,hero:{...hero,...changes}});
 await assert.rejects(attempt({powers:["Wind Step","Wind Step","Mobility"]}),/different powers/);
 await assert.rejects(attempt({cart:{[dagger]:100}}),/quantity|budget/);
 await assert.rejects(attempt({cart:{[rope]:14}}),/quantity/);
 await assert.rejects(attempt({cart:{[rope]:-1}}),/quantity/);
 await assert.rejects(attempt({cart:{[dagger]:1.5}}),/quantity/);
 await assert.rejects(attempt({cart:{[keyFor("Shield")]:1}}),/Clear the old cart and choose starting equipment again/);
 await assert.rejects(attempt({cart:{[keyFor("Wind Step")]:1}}),/Clear the old cart and choose starting equipment again/);
 await assert.rejects(attempt({background:"Sailor"}),/origin for/);
 await assert.rejects(attempt({bonus:{Reason:25,Athletics:20}}),/40/);
 await assert.rejects(attempt({skills:hero.skills.slice(1)}),/exactly/);
 assert.equal(actor.items.length,0);
 assert.equal(actor.name,"New hero");
 assert.deepEqual(actor.system.starterDraft,{});
 await assert.rejects(attempt({allocations:[{name:"Wind Step",props:{R:9}}]}),/whole upgrade/);
 assert.equal(actor.items.length,0);
 await attempt({allocations:[{name:"Wind Step",props:{R:1}}]});
 assert.equal(actor.system.starterChosen,true);
 assert.equal(actor.system.originSource1,"background");
 assert.equal(actor.system.originTrait1,"Tracker");
 assert.equal(actor.name,"Ada");
 assert.equal(actor.img,build.image);
 assert.equal(actor.system.biography,"Keep this note.\n\nGuide");
 assert.equal(actor.system.coins,37);
 assert.equal(actor.items.find(x=>x.name.includes("Adventurer")).system.quantity,1);
 assert.equal(actor.items.filter(x=>x.name==="Dagger"&&!x.system.equipped).length,2);
 // Simulate a disconnect after the items arrived but before the final update.
 const retry=newHero("Interrupted purchase");
 const update=retry.update.bind(retry);
 retry.update=async changes=>{
   if(changes["system.starterChosen"]) throw Error("Disconnected");
   return update(changes);
 };
 campaign.resourceLevel="poor";
 await assert.rejects(E.chooseStarter(retry,{...build,hero:{...hero,cart:{[dagger]:2},budget:6}}),/Disconnected/);
 assert.equal(retry.items.filter(x=>x.name==="Dagger").length,2);
 retry.update=update;
 
 await E.openStarter(retry);
 assert.equal(retry.system.coins,22);
 assert.equal(retry.items.filter(x=>x.name==="Dagger").length,2);
 campaign.resourceLevel="destitute";const broke=newHero("No gear");
 await E.chooseStarter(broke,{...build,hero:{...hero,cart:{},budget:0}});
 assert.equal(broke.system.coins,20);
 campaign.resourceLevel="standard";
 assert.equal(actor.items.filter(x=>x.type==="ability").length,3);
 assert.equal(actor.items.find(x=>x.name==="Athletics").system.marks,30);
 assert.equal(actor.items.find(x=>x.name==="Wind Step").system.props.R,1);
 await assert.rejects(attempt({}),/already recorded/);
 for(const [index,tier,marks,health] of [[1,"Beginner",30,8],[2,"Seasoned",60,9],[3,"Veteran",100,10]]){
  const advanced=newHero(tier);campaign.startingTier=tier;
  await E.chooseStarter(advanced,{...build,hero:{...hero,tier:index,one:false,stat:"",cart:{}}});
  assert.equal(advanced.system.coins,50);
  assert.equal(advanced.system.ph.max,health);assert.equal(advanced.system.mh.max,health);
  assert.equal(advanced.items.find(x=>x.name==="Mobility").system.props.P,0);
  assert.equal(advanced.items.find(x=>x.name==="Athletics").system.marks,marks);
  assert.equal(advanced.items.filter(x=>x.type==="skill").length,5);
  assert.equal(advanced.items.filter(x=>x.type==="ability").length,3);
 }
 // A write failure after skill and first-power saves must preserve those items.
 const partial=newHero("Interrupted wizard");campaign.startingTier="Novice";campaign.allowOneShotMarks=false;
 const create=partial.createEmbeddedDocuments;
 let savedPowers=0;
 partial.createEmbeddedDocuments=async function(type,items){
  if(items.some(x=>x.type==="ability")&&savedPowers++===1)throw Error("Simulated connection loss");
  return create.call(this,type,items);
 };
 await assert.rejects(E.chooseStarter(partial,{...build,hero:{...hero,one:false}}),/Simulated connection loss/);
 const savedSkillIds=partial.items.filter(x=>x.type==="skill").map(x=>x.id);
 const firstPower=partial.items.find(x=>x.type==="ability");
 assert.equal(savedSkillIds.length,5);assert.ok(firstPower);assert.equal(partial.system.starterDraft.skillsSaved,true);
 partial.createEmbeddedDocuments=create;
 replies.push(makePower("Resumed Power A"),makePower("Resumed Power B"));
 await E.openStarter(partial);
 assert.equal(partial.system.starterChosen,true);assert.equal(partial.items.filter(x=>x.type==="ability").length,3);
 assert.deepEqual(partial.items.filter(x=>x.type==="skill").map(x=>x.id),savedSkillIds);
 assert.equal(partial.items.find(x=>x.id===firstPower.id).system.marks,10);
}
game.settings.get=previousGet;
for(const hero of E.actorCatalog.filter(a=>a.type==="character")){
 assert.equal(hero.items.filter(i=>i.type==="skill").length,5);
 assert.equal(hero.items.filter(i=>i.type==="ability").length,3);
 assert.equal(hero.system.starterChosen,true);
}
console.log("PASS chosen starter skills, duplicate named power variants, Rank 1, six matching pregens.");
assert.equal(fresh.items.find(i=>i.name==="Star Needle").system.kind,"physical");
assert.equal(fresh.items.find(i=>i.name==="Star Needle").system.catalog,"Custom power");
replies.push(makePower("Lightning Palm",{kind:"mental",stat:"AWA",cost:"2",range:"10",damageType:"psychic",description:"A flash of mental energy."}));
await E.createCustomAbility(fresh);
assert.equal(fresh.items.find(i=>i.name==="Lightning Palm").system.allowed,"RH");
replies.push({category:"all",query:"Dagger"});
const available=E.catalog.filter(i=>i.type==="weapon");
replies.push({entry:String(available.findIndex(x=>x.name==="Dagger"))});
replies.push({});
await E.learn(fresh,{types:["weapon"]});
assert.ok(fresh.items.some(i=>i.type==="weapon"&&i.name==="Dagger"));
assert.equal(ctx.groups.find(g=>g.title==="Weapons").addTypes[0].type,"weapon");
console.log("PASS custom starting power, independent custom ability, section-filtered catalog and sheet buttons.");
// A broad power category refines by effect. Page forward, back, and return
// from the review without creating a document. Cancel leaves all items unchanged.
const beforeMenu=fresh.items.length;
replies.push({category:"type:ability",query:""},{refinement:"group:ability:Utility / other",query:""},null);
await E.learn(fresh);
assert.equal(fresh.items.length,beforeMenu);
replies.push({category:"type:weapon",query:"Dagger"},{entry:String(E.catalog.filter(i=>i.type!=="skill"||!E.skillItem(fresh,i.name,"skill")).findIndex(i=>i.type==="weapon"&&i.name==="Dagger"))},{nav:"results"},null);
await E.learn(fresh);
assert.equal(fresh.items.length,beforeMenu);
console.log("PASS categorized catalog refine, pagination, back and safe cancellation.");

// GM-only encounter builder consumes existing actor data and never mutates it during planning.
const {EncounterBuilder}=await import("../scripts/encounter-builder.mjs");
Object.defineProperty(game.actors,"contents",{get(){return [...this]}});
const builder=new EncounterBuilder();builder.initialized=true;builder.mode="sample";builder.rows=[{key:"stock:0",qty:2}];
const context=await builder._prepareContext({});assert.equal(context.heroCount,4);assert.equal(context.enemyCount,2);assert.equal(context.enemyRows[0].name,"Cave Rat");
const beforeActors=actors.length;const sourceBefore=JSON.stringify(E.actorCatalog);
foundry.applications.api.DialogV2.confirm=async()=>false;await builder.create();assert.equal(actors.length,beforeActors);
foundry.applications.api.DialogV2.confirm=async()=>true;await builder.create();assert.equal(actors.length,beforeActors+1);assert.equal(actors.at(-1).prototypeToken.actorLink,false);assert.equal(JSON.stringify(E.actorCatalog),sourceBefore);
await assert.rejects(builder.create(),/already created/);game.user.isGM=false;await assert.rejects(builder._prepareContext({}),/GM only/);game.user.isGM=true;
console.log("PASS encounter builder native GM menu, read-only party preview, canceled creation, confirmed unlinked actor copy and access gate.");

// Origin Item sheets use the same Foundry simulation as the rest of this file.
{
 const Origin=register.find(r=>r[3].types.includes("originTrait"))[2];
 const actions=Origin.DEFAULT_OPTIONS.actions;
 const elf={name:"Elf",type:"ancestry",visible:true,uuid:"Item.elf"};
 const sailor={name:"Sailor",type:"background",_id:"sailor"};
 const pack={metadata:{label:"Origins"},documentName:"Item",visible:true,
   getUuid:id=>"Compendium.world.origins.Item."+id,index:new Map([[sailor._id,sailor]])};
 game.items=[elf,{...elf,visible:false,uuid:"Item.hidden"},{...elf,type:"weapon",uuid:"Item.weapon"}];
 game.packs=new Map([["origins",pack],["hidden",{visible:false,documentName:"Item"}]]);
 game.i18n={localize:k=>k.split(".").at(-1)};
 const trait={type:"originTrait",system:{originUuids:[]},async update(p){this.system.originUuids=p["system.originUuids"];}};
 const sheet=new Origin({document:trait});
 const zone={classList:{add(){},remove(){}}};
 sheet.isEditable=true;
 sheet.element={querySelector:selector=>selector==="[data-origin-drop]"?zone:null};
 const view=()=>sheet._prepareContext({});
 const sailorId=pack.getUuid(sailor._id);
 await sheet._onRender(await view(),{});
 const drop=(uuid,type="Item")=>zone.ondrop({preventDefault(){},stopPropagation(){},
   dataTransfer:{getData:()=>JSON.stringify({type,uuid})}});
 for(const bad of ["Item.weapon","Item.hidden","Item.missing"])await drop(bad);
 await drop(elf.uuid,"Actor");
 assert.deepEqual(trait.system.originUuids,[]);
 await Promise.all([drop(elf.uuid),drop(elf.uuid),drop(sailorId)]);
 assert.deepEqual(trait.system.originUuids,[elf.uuid,sailorId]);
 elf.name="Wood Elf";
 assert.equal((await view()).linked[0].name,"Wood Elf");
 assert.equal((await view()).linked.length,2);
 pack.visible=false;
 assert.equal((await view()).linked[1].detail,sailorId);
 const remove=()=>actions.unlinkOrigin.call(sheet,null,{dataset:{uuid:elf.uuid}});
 sheet.isEditable=false;
 await remove();
 assert.equal(trait.system.originUuids.length,2);
 sheet.isEditable=true;
 await remove();
 assert.deepEqual(trait.system.originUuids,[sailorId]);
 for(const type of origins){
  assert.equal(hooks.get("preCreateItem")({type}),undefined);
  assert.equal(hooks.get("preCreateItem")({type,parent:{documentName:"Actor"}}),false);
 }
 console.log("PASS origin links, permissions, renames, missing references and actor drop guard.");
}
