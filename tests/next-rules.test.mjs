import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {readPackRows} from './pack-fixtures.mjs';
import * as R from '../scripts/rules.mjs';import * as N from '../scripts/next-rules.mjs';import * as U from '../scripts/unified-skill-rules.mjs';import * as V from '../scripts/unified-runtime.mjs';
const read=n=>JSON.parse(fs.readFileSync(new URL('../data/'+n+'.json',import.meta.url)));
const eq=read('themed-equipment'),tal=read('attribute-talents'),map=read('ability-skill-map');
test('all rank 8 thresholds and all full Skill pools',()=>{assert.equal(R.mark(899,5,'stat'),900);assert.equal(R.rank(900,'stat'),8);assert.deepEqual(U.attributeDice(8).map(d=>d.sides),[10,10]);for(let rank=0;rank<=4;rank++)for(const p of N.skillPools(rank))assert.equal(U.skillDice(rank,N.trainingForPool(rank,p.size,p.count)).length,p.count);assert.throws(()=>N.trainingForPool(4,4,2));assert.equal(U.pendingSkillChoices(2,U.advanceSkillTraining(1,2,{})),1);});
test('ability uses full linked Skill pool, not saved P/Q; wrong specialization blocked',()=>{const actor={type:'character',system:{advance:true,stats:{REA:{marks:375}}},items:[{name:'Arcana',type:'skill',system:{marks:30,training:{version:1,size:1,quantity:1}}},{name:'Athletics',type:'skill',system:{marks:60}}]};const item={name:'Fire Bolt',type:'ability',system:{rollSkill:'Arcana',kind:'physical',props:{P:4,Q:4,H:1}}};assert.deepEqual(V.checkPool(actor,'REA',item).map(d=>d.sides),[10,4,4,4]);assert.deepEqual(V.checkPool(actor,'REA',item,{steps:{S:1,N:1}}).map(d=>d.sides),[10,4,6,6,6]);assert.throws(()=>V.checkPool(actor,'REA',item,{skill:actor.items[1]}));assert.equal(R.evaluate([{rank:0,value:4},{rank:0,value:4}],3).critical,false);});
test('NPC legacy printed accuracy retained, P/Q retired and refunded',()=>{const a={type:'creature',system:{advance:false,stats:{REA:{marks:25}}},items:[]};const i={name:'Flame Breath',type:'ability',system:{kind:'physical',props:{P:2,Q:1,H:1},allowed:'PQH'}};const p=V.migrationPatch(a,i,map);assert.equal(p['system.props'].P,0);assert.equal(p['system.legacyUpgrade'].refunded,3);i.system={...i.system,rollSkill:p['system.rollSkill'],props:p['system.props'],npcTraining:p['system.npcTraining']};assert.deepEqual(V.checkPool(a,'REA',i,{map}).map(d=>d.sides),[4,6,6]);});
test('hybrid party SEP protected, shared pool budget and explicit allocations',()=>{const p=N.partySEPPlan({members:['a','b','c','d','e'],allocations:{a:8,b:5,c:2}});assert.equal(p.protectedSEP,5);assert.equal(p.pool,25);assert.equal(p.unallocated,10);assert.equal(p.budgets.a,13);assert.equal(p.partyCoins,50);assert.throws(()=>N.partySEPPlan({members:['a','b'],allocations:{a:11}}));assert.throws(()=>N.partySEPPlan({members:['a','a']}));});
test('checkout uses canonical prices, genre, caps and no free coin award',()=>{const rows=eq.filter(i=>i.system.gearGenre==='fantasy');const armor=rows.find(i=>i.name==='Heavy Armor'),clothes=rows.find(i=>i.name==='Clothing');const q=N.quoteSEP({catalog:eq,genre:'fantasy',selections:{[armor.system.key]:1,[clothes.system.key]:1}});assert.equal(q.spent,3);assert.equal(q.coins,35);assert.throws(()=>N.quoteSEP({catalog:eq,genre:'fantasy',selections:{[clothes.system.key]:2}}));assert.throws(()=>N.quoteSEP({catalog:eq,genre:'horror',selections:{[armor.system.key]:1}}));assert.throws(()=>N.quoteSEP({catalog:eq,genre:'fantasy',override:1,selections:{[armor.system.key]:1}}));});
test('90 talents, minimum universal counts, active/legacy and slot restrictions',()=>{for(const a of Object.keys(R.STATS)){const rows=tal.filter(x=>x.system.talentAttribute===a);for(const [kind,count,free] of [['specialization',10,4],['mastery',5,2]]){const items=rows.filter(i=>i.system.talentKind===kind);assert.equal(items.length,count);assert.ok(items.filter(i=>!i.system.originTrait).length>=free);}}const system={traitState:{version:1,active:[],legacy:['Protector']},stats:{MIG:{marks:75}}},a={system,items:[]};const legacy=tal.find(t=>t.system.originTrait==='Protector'&&t.system.talentAttribute==='MIG');assert.equal(N.traitAccess(system,'protector',true).use,true);assert.equal(N.traitAccess(system,'Protector',true).advance,false);assert.throws(()=>N.validateTalent(a,legacy));const t=tal.find(t=>!t.system.originTrait&&t.system.talentKind==='specialization'&&t.system.talentAttribute==='MIG');assert.equal(N.validateTalent(a,t),true);a.items.push({...t,id:'one'});assert.throws(()=>N.validateTalent(a,{...t,name:'Other'}));assert.equal(N.talentCheck(a,a.items[0],{cr:5,attribute:'MIG',challenge:'x',approved:true,mundane:true}).cr,4);assert.equal(N.talentCheck(a,a.items[0],{cr:5,attribute:'MIG',challenge:'x',approved:true,mundane:true,combat:true}).cr,5);});
test('curated gear categories, unique keys, kit per theme and native folder integrity',async()=>{assert.equal(new Set(eq.map(i=>i.system.key)).size,eq.length);for(const genre of new Set(eq.map(i=>i.system.gearGenre))){const rows=eq.filter(i=>i.system.gearGenre===genre);assert.ok(rows.length<=30);assert.ok(rows.some(i=>i.system.key.endsWith('basic-kit')));assert.ok(rows.some(i=>i.type==='weapon'));assert.ok(rows.some(i=>i.type==='armor'));for(const i of rows){assert.ok(i.system.description);assert.ok(Number.isInteger(i.system.price)&&i.system.price>0);}}
 for(const [pack,count] of [['themed-equipment',eq.length],['attribute-talents',tal.length]]){
  const folders=new Set(),items=[];
  for(const [key,value] of await readPackRows(pack)){
   if(key.startsWith('!folders!'))folders.add(value._id);
   if(key.startsWith('!items!'))items.push(value);
  }
  assert.equal(items.length,count);
  assert.ok(items.every(i=>folders.has(i.folder)));
 }
});
test('all stock nonbond powers have a governing Skill; no P/Q in migrated native data',async()=>{
 let count=0;
 for(const [key,value] of await readPackRows('powers')){
  if(!key.startsWith('!items!')||value.system.kind==='bond')continue;
  count++;
  assert.ok(value.system.rollSkill,value.name);
  assert.equal(value.system.props.P??0,0,value.name);
  assert.equal(value.system.props.Q??0,0,value.name);
 }
 assert.ok(count>100);
});
