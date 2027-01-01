import {readStockItems} from "./pack-fixtures.mjs";
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../scripts/companion-profile.mjs';
import * as R from '../scripts/rules.mjs';
import * as A from '../scripts/abilities.mjs';
import * as W from '../scripts/weapon-audit.mjs';
import fs from 'node:fs';
const power=A.buildAbility({name:'Fang Strike',kind:'physical',stat:'AGI',cost:'1',range:'5',parent:'Athletics'},{gm:true,skills:['Athletics','Perception']});
test('bond occupies one ability slot without independent actions or properties',()=>{
 const b=A.buildAbility({name:'Hound Bond',kind:'bond',stat:'PRE',approved:'on'},{gm:true,skills:[]});
 assert.ok(C.isBond(b));assert.equal(b.type,'ability');assert.equal(b.system.allowed,'');assert.deepEqual(b.system.props,R.emptyProps());assert.equal(b.system.marks,0);
 const p=C.newProfile('Ash','Pet',['Athletics','Perception'],power);
 assert.deepEqual(p.skills,[{name:'Athletics',marks:10,training:{version:1,size:1,quantity:0}},{name:'Perception',marks:10,training:{version:1,size:1,quantity:0}}]);assert.equal(p.abilities.length,1);assert.equal(p.ph.value,7);assert.equal(p.mh.max,7);assert.equal(p.movement,0);assert.equal(R.speed(R.rank(p.movement,'movement')),10);assert.equal(Object.keys(p.stats).length,6);assert.ok(Object.values(p.stats).every(x=>x===0));assert.ok(!('action' in p));assert.ok(!('reaction' in p));
});
test('independent growth, parent skill, stat and movement caps',()=>{
 let p=C.newProfile('Ash','Pet',['Athletics','Perception'],power);
 for(let j=0;j<5;j++)p=C.advanceProfile(p,{stat:'AGI',ability:0,cost:2});
 assert.equal(p.abilities[0].system.marks,20);assert.equal(R.rank(p.abilities[0].system.marks),1);assert.equal(p.skills[0].marks,20);assert.equal(p.skills[1].marks,10);assert.equal(p.stats.AGI,5);
 for(let j=0;j<5;j++)p=C.advanceProfile(p,{stat:'MIG',skill:1,cost:2});
 assert.equal(p.skills[1].marks,20);assert.equal(p.stats.MIG,5);
 const prior=structuredClone(p);assert.deepEqual(C.advanceProfile(p,{ability:0,stat:'AGI',cost:3,meaningful:false}),prior);
 p=C.advanceProfile(p,{didMove:true,challenge:'a'});p=C.advanceProfile(p,{didMove:true,challenge:'a'});assert.equal(p.movement,1);p=C.advanceProfile(p,{didMove:true,challenge:'b'});assert.equal(p.movement,2);
});
test('stock corrections and preservation of custom weapon damage types',async()=>{
 const c=await readStockItems();
 for(const [name,type] of Object.entries({'Rapier':'piercing','Hatchet':'slashing','Utility cutter':'slashing'})){const i=c.find(x=>x.type==='weapon'&&x.name===name);assert.equal(i.system.damageType,type);}
 assert.equal(W.correction({name:'Rapier',type:'weapon',system:{catalog:'Rapier',damageType:'bludgeoning'}})['system.damageType'],'piercing');assert.equal(W.correction({name:'Rapier',type:'weapon',system:{catalog:'Rapier',damageType:'fire'}}),null);
 const actors=JSON.parse(fs.readFileSync(new URL('../data/actors.json',import.meta.url)));assert.equal(actors.find(x=>x.name==='Griffin').items.find(x=>x.name==='Beak').system.damageType,'piercing');
});
