import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdtemp,cp,readFile,rm,access} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {rank,legalProps} from "../scripts/rules.mjs";
import {START_TIERS,BASE_SKILLS} from "../scripts/skill-system.mjs";
import {readStockItems} from "./pack-fixtures.mjs";
const dir=fileURLToPath(new URL("..",import.meta.url)),req=createRequire(import.meta.url);
const {ClassicLevel}=req(process.env.DEEDFORGED_CLASSIC_LEVEL||"classic-level");
test("Five scaling adventures are separate actual native LevelDB Adventure records, not Item catalog JSON",async()=>{
 const temp=await mkdtemp(join(tmpdir(),"df-scaling-"));try{
  await cp(join(dir,"packs","scaling-adventures"),temp,{recursive:true});const db=new ClassicLevel(temp,{valueEncoding:"json"});let rows;try{rows=await db.iterator().all();}finally{await db.close();}
  const adv=rows.filter(([k])=>k.startsWith("!adventures!")).map(([k,a])=>a);assert.equal(adv.length,5);
  assert.equal(new Set(adv.map(a=>a._id)).size,5);
  const manifest=JSON.parse(await readFile(join(dir,"system.json"),"utf8"));assert.ok(manifest.packs.some(p=>p.name==="scaling-adventures"&&p.type==="Adventure"&&p.ownership.PLAYER==="NONE"));
  const stock=await readStockItems();assert.equal(stock.length,591);
  const profileMarks=[];
  const asset=async p=>{assert.ok(p.startsWith("systems/deedforged/"),p);await access(join(dir,p.replace("systems/deedforged/","")));};
  for(const a of adv){
   assert.equal(a.scenes.length,4);assert.equal(a.actors.length,11);assert.equal(a.journal.length,2);assert.equal(a.journal[0].ownership.default,0);assert.equal(a.journal[1].ownership.default,2);
   const heroes=a.actors.filter(x=>x.type==="character");assert.equal(heroes.length,4);
   const tier=START_TIERS.find(t=>t.name===heroes[0].system.startingTier);assert.ok(tier);
   const earned=heroes[0].system.stats.MIG.marks===250;profileMarks.push([tier.rank,earned]);
   await asset(a.img);
   for(const x of heroes){const sy=x.system,skills=x.items.filter(i=>i.type==="skill"),powers=x.items.filter(i=>i.type==="ability");assert.equal(skills.length,earned?7:5);assert.equal(powers.length,3);assert.equal(sy.ph.max,earned?11:tier.health);assert.equal(sy.mh.max,earned?11:tier.health);assert.equal(sy.movement.marks,earned?20:0);assert.equal(sy.action.max,3);assert.equal(sy.action.reaction,1);assert.ok(Object.entries(sy.stats).every(([k,t])=>t.marks===(earned?250:tier.rank===1&&k===sy.startingAttribute?25:tier.statMarks)));
    assert.ok(skills.every(i=>BASE_SKILLS.includes(i.name)));assert.equal(skills.filter(i=>i.system.marks===tier.marks).length,5);assert.equal(x.items.filter(i=>i.type==="specialization").length,0);
    for(const i of powers){const s=i.system;assert.equal(s.marks,tier.marks);assert.ok(Object.values(s.props).reduce((v,n)=>v+n,0)<=(s.kind==="bond"?0:tier.rank));assert.equal(s.props.P??0,0);assert.equal(s.props.Q??0,0);if(s.kind!=="bond")assert.ok(BASE_SKILLS.includes(s.rollSkill));assert.ok(legalProps(s.props,{budget:tier.rank,allowed:s.allowed,damaging:["physical","mental"].includes(s.kind)}));assert.ok(!s.prerequisite||skills.some(sk=>sk.name===s.prerequisite));}
    assert.ok(x.items.filter(i=>["armor","gear","weapon"].includes(i.type)).every(i=>!i.system.marks));
   }
   for(const x of a.actors){await asset(x.img);await asset(x.prototypeToken.texture.src);for(const i of x.items){await asset(i.img);if(["physical","mental"].includes(i.system.kind))assert.ok(i.system.damageType);}}
   for(const s of a.scenes){
    // Foundry v14 keeps each map on its Level. Check the starting Level
    // and every other map the adventure actually ships.
    const start=s.levels.find(level=>level._id===s.initialLevel);
    assert.ok(start?.background?.src,s.name+" needs a starting map");
    for(const level of s.levels)if(level.background?.src)await asset(level.background.src);
    assert.equal(s.grid.distance,5);assert.equal(s.grid.size,64);assert.ok(a.journal[0].pages.some(p=>p._id===s.journalEntryPage));assert.ok(a.folders.some(f=>f._id===s.folder));}
  }
  assert.deepEqual(profileMarks.sort((x,y)=>x[0]-y[0]||Number(x[1])-Number(y[1])),[[1,false],[2,false],[3,false],[4,false],[4,true]]);
 }finally{await rm(temp,{recursive:true,force:true});}
});
