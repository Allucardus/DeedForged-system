import test from "node:test";
import assert from "node:assert/strict";
import {poolRows, checkPools, savedPool} from "../scripts/starter-pools.mjs";
import {START_TIERS} from "../scripts/skill-system.mjs";
import {skillDice} from "../scripts/unified-skill-rules.mjs";
import {trainingForPool} from "../scripts/next-rules.mjs";
import {chooseStarter} from "../scripts/engine.mjs";
import {ITEM_PACKS} from "../scripts/item-catalog.mjs";
import {STATS} from "../scripts/rules.mjs";

const skills = ["Athletics","Acrobatics","Stealth","Stamina","Melee Combat"];
const powers = ["Wind Step","Warm Light","Mobility"];
const traits = ["A","B","C","D"];
const pick = ({name,selected:{size,count}}) => ({name,size,count});

test("Every offered pool rolls the displayed number and size of dice",()=>{
  for (const tier of START_TIERS) {
    const row = poolRows(skills,tier)[0];
    assert.equal(row.choices.length,tier.rank);
    assert.equal(row.selected.size,tier.rank);
    for (const {size,count} of row.choices) {
      const training = trainingForPool(tier.rank,size,count);
      const dice = skillDice(tier.rank,training);
      assert.deepEqual(dice.map(d=>d.sides),Array(count).fill(2+2*size));
    }
  }
});

test("An edited skill list keeps choices by name and drops obsolete ranks",()=>{
  const prior = [{name:"Athletics",size:1,count:3}];
  const rows = poolRows(["Stealth","Athletics"],START_TIERS[2],{},prior);
  assert.equal(rows[0].selected.count,1);
  assert.equal(rows[1].selected.count,3);
  assert.equal(poolRows(skills,START_TIERS[1],{},prior)[0].selected.count,1);
  assert.throws(()=>checkPools(prior,skills,START_TIERS[2]),/Review/);
  assert.equal(savedPool({name:"Athletics",system:{marks:100}},prior),undefined);
});

test("Only a skill reaching 30 Marks gains a Novice choice",()=>{
  const rows = poolRows(skills,START_TIERS[0],{Athletics:20,Stealth:19});
  assert.deepEqual(rows.map(r=>r.choices.length),[2,1,1,1,1]);
  assert.deepEqual(rows[0].choices.map(p=>p.label),["d6","2×d4"]);
});

// Use the real starter workflow with a small in-memory Foundry world.
function patch(target, changes) {
  for (const [path,value] of Object.entries(changes)) {
    const keys = path.split(".");
    let obj = target;
    for (const key of keys.slice(0,-1)) obj = obj[key] ??= {};
    obj[keys.at(-1)] = structuredClone(value);
  }
}
function fixture(index,one=false) {
  const tier=START_TIERS[index];
  const prefs={startingTier:tier.name,allowOneShotMarks:one,genre:"fantasy",sepRate:5,resourceLevel:"standard"};
  const packs=new Map();
  for(const [id,types] of Object.entries(ITEM_PACKS)) {
    const docs=types.flatMap(type=>(type==="skill"?skills:type==="ability"?powers:[type]).map(name=>({
      toObject:()=>({type,name,system:{key:name,kind:"utility",allowed:"RD",marks:0}})
    })));
    packs.set(id,{getDocuments:async()=>docs});
  }
  globalThis.game={packs,settings:{get:(_,k)=>prefs[k]},user:{isGM:false}};
  globalThis.ui={notifications:{info(){}}};
  globalThis.fetch=async()=>({ok:true,json:async()=>[{system:{}}]});
  globalThis.foundry={utils:{getRoute:x=>x,deepClone:structuredClone},applications:{api:{
    DialogV2:{prompt:async d=>assert.fail("Unexpected dialog: "+d.window.title)}
  }}};
  const actor={
    id:"a",uuid:"Actor.a",type:"character",isOwner:true,items:[],
    system:{ph:{value:7,max:7},mh:{value:7,max:7},stats:Object.fromEntries(Object.keys(STATS).map(k=>[k,{marks:0}]))},
    async update(changes){patch(this,changes);},
    async createEmbeddedDocuments(_,docs){
      const created=docs.map((doc,i)=>({...structuredClone(doc),id:"i"+(this.items.length+i)}));
      this.items.unshift(...created.slice().reverse());
      return created;
    },
    async updateEmbeddedDocuments(_,changes){
      for (const {_id,...rest} of changes) patch(this.items.find(i=>i.id===_id),rest);
    }
  };
  const hero={name:"Ada",skills,powers,traits,goal:{id:"wealth"},tier:index,one,stat:"Reason",
    concept:"",ancestry:"Human",background:"",custom:[],cart:{},bonus:one?{Athletics:20}:{}};
  const pools=poolRows(skills,tier,hero.bonus).map(pick);
  pools[0]={name:skills[0],size:1,count:one?2:tier.rank};
  const origins=traits.map(name=>({name,type:"originTrait",system:{category:"universal"}}));
  return {actor,build:{hero,origins,skillPools:pools}};
}

test("Applying Review skips the extra prompt and keeps pools attached to the correct Items",async()=>{
  for(const [index,one] of [[0,false],[0,true],[1,false],[2,false],[3,false]]) {
    const {actor,build}=fixture(index,one);
    await chooseStarter(actor,build);
    assert.equal(actor.system.starterChosen,true);
    assert.equal(actor.system.coins,50);
    for(const {name,size,count} of build.skillPools) {
      const item=actor.items.find(i=>i.name===name);
      assert.deepEqual(item.system.training,{version:1,size,quantity:count-1});
    }
  }
});

test("Invalid pool submissions fail before any actor writes",async()=>{
  const {actor,build}=fixture(1);
  build.skillPools[0].count=4;
  await assert.rejects(chooseStarter(actor,build),/legal Skill pool/);
  assert.equal(actor.system.starterDraft,undefined);
  assert.equal(actor.items.length,0);
});

test("A disconnected player can resume without choosing twice",async()=>{
  const {actor,build}=fixture(3);
  const write=actor.updateEmbeddedDocuments;
  actor.updateEmbeddedDocuments=async()=>{throw Error("Disconnected");};
  await assert.rejects(chooseStarter(actor,build),/Disconnected/);
  assert.deepEqual(actor.system.starterDraft.skillPools,build.skillPools);
  actor.updateEmbeddedDocuments=write;
  await chooseStarter(actor);
  assert.equal(actor.items.find(i=>i.name==="Athletics").system.training.quantity,3);
  assert.equal(actor.system.starterChosen,true);
});

test("A legacy build can cancel and resume the original pool dialog",async()=>{
  const {actor,build}=fixture(1);
  delete build.skillPools;
  let prompts=0;
  foundry.applications.api.DialogV2.prompt=async dialog=>{
    assert.equal(dialog.window.title,"Final starting Skill pools");
    if (++prompts===1) return null;
    return Object.fromEntries(actor.items.filter(i=>i.type==="skill").map(i=>["pool_"+i.id,"1:2"]));
  };
  await chooseStarter(actor,build);
  assert.equal(actor.system.starterChosen,undefined);
  assert.equal(actor.system.sepReceipt,undefined);
  await chooseStarter(actor);
  assert.equal(prompts,2);
  assert.equal(actor.system.starterChosen,true);
  assert.equal(actor.items.filter(i=>i.type==="skill" && i.system.training.quantity===1).length,5);
});
