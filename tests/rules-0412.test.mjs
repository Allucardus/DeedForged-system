import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../scripts/rules.mjs';
const die=(rank,value,label='')=>({...R.die(rank,label),value});
test('perfect defense is a one-use charge; no RP or equipment matches',()=>{
 assert.equal(R.defenseCritical([die(0,4),die(0,4)]),false);
 assert.equal(R.defenseCritical([die(1,4),die(1,4,'Equipment d4')]),false);
 const d=R.perfectDefenseState(null,[die(1,3),die(2,3)]);
 assert.equal(R.canPerfectDefense(d),true);
 assert.equal(R.canPerfectDefense(R.spendPerfectDefense(d)),false);
 assert.equal(R.canPerfectDefense(R.perfectDefenseState(R.spendPerfectDefense(d),[die(1,2),die(1,2)])),false);
 assert.equal(R.applyPacket({harmBonus:4,guard:0,track:'ph',perfect:true}).damage,0);
 assert.equal(R.applyPacket({harmBonus:0,guard:3,track:'ph'}).damage,1);
});
test('area harm is legal independently and cannot be reused',()=>{
 const entries=[{id:'a',bonus:3,damage:true},{id:'b',bonus:3,damage:true}];
 assert.equal(R.validateAllocations(entries,3,[],{area:true}),true);
 assert.throws(()=>R.validateAllocations(entries,3,[]));
 assert.throws(()=>R.validateAllocations(entries,3,['b'],{area:true}));
 const faces=[die(1,3),die(2,5)];
 assert.equal(R.evaluate(faces,3).successes,2);
 assert.equal(R.evaluate(faces,5).successes,1);
});
test('movement, radius and recovery',()=>{
 assert.deepEqual([0,2.49,2.5,7.071,14.142,21.213].map(R.roundFeet),[0,0,5,5,15,20]);
 assert.equal(R.areaRadius(true,2),15);
 assert.deepEqual([0,1,2,3,4].map(R.recoveryCap),[2,3,3,3,4]);
 assert.equal(R.healingAmount(1,4,4),5);
 assert.equal(R.healingAmount(1,4,2),3);
});
import * as E from '../scripts/engine.mjs';
import {profile,tierHero} from '../scripts/encounter-math.mjs';
test('Shield Block uses the broad Melee Combat rank even with a stronger specialty',()=>{
 const a=tierHero('Seasoned','melee');
 a.items.push({name:'Shield',type:'armor',system:{tags:'shield',equipped:true}},{name:'Shield Combat',type:'specialization',system:{parent:'Melee Combat',marks:100}});
 const d=profile(a).defenses.find(x=>x.name==='Shield Block');
 assert.ok(d);
 const extra=d.pool.find(x=>x.label==='Shield Block • Melee Combat');
 assert.equal(extra.rank,R.rank(a.items.find(x=>x.name==='Melee Combat').system.marks));
 assert.equal(d.pool.length,3);assert.ok(!d.pool.some(x=>x.label==='Equipment d4'));
});
test('recovery property cap only increases for its linked trained specialty',()=>{
 const i={type:'ability',system:{kind:'heal-ph',parent:'Field Medicine'}};
 const a={items:[{name:'Unrelated',type:'specialization',system:{marks:100}}]};
 assert.equal(E.recoveryCapFor(a,i),2);
 a.items.push({name:'Field Medicine',type:'specialization',system:{marks:10}});
 assert.equal(E.recoveryCapFor(a,i),3);
 a.items[1].system.marks=100;assert.equal(E.recoveryCapFor(a,i),4);
});
