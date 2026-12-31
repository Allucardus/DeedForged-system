import test from "node:test";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {readPackFixtures} from "./pack-fixtures.mjs";
import * as E from "../scripts/engine.mjs";
import {actorState, browserEntries, openCompendiumBrowser} from "../scripts/compendium-browser.mjs";

let reply;
globalThis.game={packs:await readPackFixtures(),user:{id:"gm",isGM:true}};
globalThis.foundry={
  utils:{getRoute:p=>p,deepClone:structuredClone},
  applications:{api:{DialogV2:{wait:async()=>reply}}}
};
globalThis.fetch=async path=>{
  assert.match(path,/data\/(actors|journals|ability-skill-map|themed-equipment|attribute-talents)\.json$/);
  return {ok:true,json:async()=>JSON.parse(await readFile(new URL("../data/"+path.split("/").at(-1),import.meta.url),"utf8"))};
};
await E.loadCatalog();
const entries=browserEntries(E.catalog);
const stock=name=>E.catalog.find(i=>i.name===name);
const row=name=>entries.find(x=>x.n===name);
function hero(){
  return {name:"Test hero",items:[],isOwner:true,
    async createEmbeddedDocuments(type,items){
      assert.equal(type,"Item");
      this.items.push(...items);
      return items;
    }
  };
}
test("browser indexes all three packs and leaves creation data intact",()=>{
  assert.equal(entries.length,E.catalog.length);
  assert.equal(new Set(entries.map(x=>x.key)).size,entries.length);
  assert.equal(new Set(entries.map(x=>x.t)).size,8);
  assert.equal(row("Aimed Shot").v.Range,"Weapon");
  assert.equal(row("Dagger").v.Damage,"Piercing");
  assert.ok(row("Dagger").search.includes("concealable"));
});
test("actor rank and ownership drive availability",async()=>{
  const a=hero();
  assert.match(actorState(a,entries).issue(row("Aimed Shot")),/Ranged Combat/);
  reply={};
  await assert.rejects(E.reviewCatalogItem(a,stock("Aimed Shot")),/Prerequisite/);
  const training=await E.reviewCatalogItem(a,stock("Ranged Combat"));
  training.system.marks=10;
  assert.equal(actorState(a,entries).issue(row("Aimed Shot")),"");
  await E.reviewCatalogItem(a,stock("Aimed Shot"));
  assert.ok(actorState(a,entries).owned.has(row("Aimed Shot").id));
  await assert.rejects(E.reviewCatalogItem(a,stock("Ranged Combat")),/already learned/);
  reply={variant:"Foxglove's aim"};
  const variant=await E.reviewCatalogItem(a,stock("Aimed Shot"));
  assert.equal(variant.name,reply.variant);
  assert.equal(stock("Aimed Shot").name,"Aimed Shot");
});
test("cancel, back, obsolete entries and denied access cannot create an Item",async()=>{
  const a=hero(),item=stock("Dagger");
  reply=null;
  assert.equal(await E.reviewCatalogItem(a,item),undefined);
  reply={nav:"results"};
  assert.equal(await E.reviewCatalogItem(a,item),null);
  await assert.rejects(E.reviewCatalogItem(a,structuredClone(item)),/no longer/);
  a.isOwner=false;game.user.isGM=false;
  await assert.rejects(openCompendiumBrowser(a),/own that actor/);
  await assert.rejects(E.reviewCatalogItem(a,item),/own that actor/);
  assert.equal(a.items.length,0);game.user.isGM=true;
});
test("movement and recipes still need the system's approval confirmation",async()=>{
  const a=hero();
  for(const type of ["mode","project"]){
    const item=E.catalog.find(i=>i.type===type);
    reply={};
    await assert.rejects(E.reviewCatalogItem(a,item),/GM/);
    reply={override:"on"};
    await E.reviewCatalogItem(a,item);
  }
  assert.equal(a.items.length,2);
});
test("origin trait requirements agree in search, eligibility and final review",async()=>{
  const a=hero(),power=structuredClone(stock("Aimed Shot"));
  power.system.originTrait="Night vision";
  E.catalog.push(power);
  try {
    const rows=browserEntries(E.catalog),entry=rows.at(-1);
    assert.ok(entry.search.includes("night vision"));
    assert.match(actorState(a,rows).issue(entry),/Requires origin trait: Night vision/);
    reply={override:"on"};
    await assert.rejects(E.reviewCatalogItem(a,power),/Requires origin trait/);
    assert.equal(a.items.length,0);
    a.system={originTrait1:"Night Vision",originSource1:"ancestry"};
    assert.match(actorState(a,rows).issue(entry),/Ranged Combat/);
    assert.equal((await E.reviewCatalogItem(a,power)).name,"Aimed Shot");
  } finally {
    E.catalog.pop();
  }
});

test("player cannot self-approve gated library entry; primary GM verifies and serializes training",async()=>{
 const a=hero();a.uuid="Actor.hero";a.testUserPermission=u=>u.id==="player";const player={id:"player",isGM:false},gm={id:"gm",isGM:true};
 game.user=player;game.users={activeGM:gm,get:id=>id==="player"?player:gm};game.messages=[];globalThis.ui={notifications:{info:()=>{},warn:()=>{}}};
 foundry.utils.fromUuid=async uuid=>uuid===a.uuid?{actor:a}:null;
 foundry.documents={ChatMessage:{getSpeaker:()=>({}),create:async data=>{
  const m={id:"m"+game.messages.length,user:player,flags:data.flags,getFlag:(ns,k)=>data.flags[ns]?.[k],async setFlag(ns,k,v){data.flags[ns][k]=v;}};game.messages.push(m);return m;}}};
 reply={override:"on"};const mode=E.catalog.find(i=>i.type==="mode");await E.reviewCatalogItem(a,mode);
 assert.equal(a.items.length,0);assert.equal(game.messages[0].getFlag(E.ID,"acquisitionRequest").exception,true);
 game.user=gm;await E.resolveAcquisition(game.messages[0]);assert.equal(a.items.length,0);await E.resolveAcquisition(game.messages[0],{approve:true});assert.equal(a.items.length,1);
 game.user=player;reply={};await E.reviewCatalogItem(a,stock("Ranged Combat"));await assert.rejects(E.reviewCatalogItem(a,stock("Ranged Combat")),/already awaiting/);
 const m=game.messages.at(-1),dup={...m,id:"dup",flags:structuredClone(m.flags),getFlag(ns,k){return this.flags[ns]?.[k]},async setFlag(ns,k,v){this.flags[ns][k]=v}};
 game.user=gm;await Promise.all([E.resolveAcquisition(m),E.resolveAcquisition(dup)]);assert.equal(a.items.filter(i=>i.name==="Ranged Combat").length,1);
});
