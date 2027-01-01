import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../scripts/rules.mjs';
import * as U from '../scripts/unified-runtime.mjs';
import * as E from '../scripts/engine.mjs';
import * as M from '../scripts/encounter-math.mjs';

const actor=(armor,rank)=>({type:'character',system:{
  stats:Object.fromEntries(Object.keys(R.STATS).map(k=>[k,{marks:R.THRESHOLDS.stat[rank]}])),
  guard:{armor},ph:{value:7,max:7},mh:{value:7,max:7},conditions:{},
},items:[]});
const skill={name:'Acrobatics',type:'skill',system:{marks:30,training:{version:1,size:2,quantity:0}}};
const pool=(armor,rank,stat='AGI',opts={})=>U.checkPool(actor(armor,rank),stat,skill,{skill,...opts});
const sig=p=>p.map(d=>[d.rank,d.sides,R.rpAdjustment(d)]);
test('medium and heavy armor step down exactly one Agility die at every rank',()=>{
 const expected=[[0],[0],[1],[2],[3],[4,0],[4,1],[4,2],[4,3]];
 for(const armor of ['medium','heavy'])for(let rank=0;rank<=8;rank++){
  const regular=pool('clothing',rank),armored=pool(armor,rank),count=rank>4?2:1;
  assert.equal(armored.length,regular.length);
  assert.deepEqual(armored.slice(0,count).map(d=>d.rank),expected[rank]);
  assert.deepEqual(sig(armored.slice(count)),sig(regular.slice(count)));
  assert.equal(R.rpAdjustment(armored[count-1]),rank===0?-2:expected[rank].at(-1)===0?-1:0);
 }
});
test('armor leaves light/clothing, other Attributes, and source marks unchanged',()=>{
 for(let rank=0;rank<=8;rank++){
  assert.deepEqual(pool('light',rank),pool('clothing',rank));
  assert.deepEqual(pool('heavy',rank,'MIG'),pool('clothing',rank,'MIG'));
 }
 const a=actor('medium',5);const before=structuredClone(a.system.stats);
 U.checkPool(a,'AGI',skill,{skill});assert.deepEqual(a.system.stats,before);
});
test('RP penalty affects evaluations and defense score, and never forms a critical',()=>{
 const rp=pool('medium',0)[0],d={...rp,value:4};
 assert.equal(R.dieFace(d),2);assert.equal(R.defenseScore([d]),2);
 assert.equal(R.evaluate([d],3).minor,true);
 assert.equal(R.criticalMatches([d,{...R.die(1),value:4}]).length,0);
 assert.equal(R.dieLabel(rp),'RP (d4−2)');
 assert.equal(M.exactChance([rp],3).hit,0);
 assert.equal(M.exactHitChance([rp],3),0);
 assert.equal(M.exactChance([R.die(0)],3).hit,0.25);
 assert.equal(M.exactHitChance([R.die(0)],3),0.25);
});
test('injury remains a removal penalty, and armor cannot be bypassed by the legacy option',()=>{
 const a=actor('heavy',2);assert.equal(E.penalty(a,'AGI','ph',true),0);
 a.system.ph.value=4;assert.equal(E.penalty(a,'AGI','ph',false),1);
 assert.equal(E.penalty(a,'AGI','ph',true),1);
});
test('effort and equipment are applied before stepping down the Attribute die',()=>{
 assert.equal(pool('medium',2,'AGI',{steps:{T:1}})[0].rank,2);
 assert.equal(pool('heavy',2,'AGI',{gear:{key:'T',name:'Equipment'}})[0].rank,2);
 assert.deepEqual(sig(pool('heavy',2,'AGI',{bonus:1}).slice(1)),sig(pool('clothing',2,'AGI',{bonus:1}).slice(1)));
});
