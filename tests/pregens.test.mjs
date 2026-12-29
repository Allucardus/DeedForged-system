import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as R from '../scripts/rules.mjs';
const read=n=>fs.readFile(new URL('../'+n,import.meta.url),'utf8').then(JSON.parse);
const source=await read('data/reedwater-heroes.json');
const ad=await read('data/reedwater-adventure.json');
const catalog=await read('data/actors.json');
const manifest=await read('system.json');
const pack=manifest.packs.find(p=>p.name==='reedwater-heroes');
assert.equal(pack.type,'Actor');
assert.equal(pack.label,'Reedwater Pregenerated Heroes');
await fs.access(new URL('../'+pack.path+'/CURRENT',import.meta.url));
assert.equal(source.length,6);
const unique=new Set();
for(const hero of source){
 const original=ad.actors.find(a=>a._id===hero._id);
 const stock=catalog.find(a=>a.name===hero.name);
 assert.ok(original&&stock&&hero.type==='character');
 assert.equal(hero.folder,null);
 assert.equal(hero.ownership.default,0);
 assert.equal(hero.system.starterChosen,true);
 assert.equal(hero.system.ph.value,7);assert.equal(hero.system.ph.max,7);
 assert.equal(hero.system.mh.value,7);assert.equal(hero.system.mh.max,7);
 assert.deepEqual(hero.system.guard,original.system.guard);
 assert.ok(Object.entries(hero.system.stats).every(([k,s])=>s.marks===(k===hero.system.startingAttribute?25:0)));
 assert.deepEqual(hero.system.healthMarks,{ph:0,mh:0});
 assert.equal(hero.system.movement.marks,0);assert.equal(R.speed(R.rank(0)),10);
 assert.equal(hero.system.action.value,3);assert.equal(hero.system.action.reaction,1);
 assert.equal(hero.prototypeToken.actorLink,true);
 assert.equal(hero.prototypeToken.bar1.attribute,'ph');
 assert.equal(hero.prototypeToken.bar2.attribute,'mh');
 const skills=hero.items.filter(i=>i.type==='skill'),powers=hero.items.filter(i=>i.type==='ability');
 assert.equal(skills.length,5);assert.equal(new Set(skills.map(i=>i.name)).size,5);
 assert.equal(powers.length,3);assert.equal(new Set(powers.map(i=>i.name)).size,3);
 for(const i of hero.items){
   const old=original.items.find(x=>x._id===i._id);
   assert.ok(old);assert.equal(i.name,old.name);assert.equal(i.system.marks,["skill","ability"].includes(i.type)?10:0);
   for(const [k,v] of Object.entries(old.system))if(k!=='props')assert.deepEqual(i.system[k],v);
   if(i.type==='ability')assert.ok(R.legalProps(i.system.props,{budget:1,allowed:i.system.allowed,damaging:['physical','mental'].includes(i.system.kind)}));
 }
 for(const path of [hero.img,hero.prototypeToken.texture.src]){
  assert.ok(!unique.has(path));unique.add(path);
  await fs.access(new URL('../'+path.replace('systems/deedforged/',''),import.meta.url));
 }
 assert.equal(hero.img,stock.img);assert.equal(hero.prototypeToken.texture.src,stock.prototypeToken.texture.src);
}
assert.equal(unique.size,12);
assert.equal(source.find(a=>a.name==='Elin Moss').items.filter(i=>i.system.catalog==='Flame Bolt').length,2);
console.log('PASS six ready-to-play heroes, five skills and three independent powers each, Rank 1 starter skills and powers, preserved gear and starting health/Guard, linked tokens, art references, and native Actor pack.');
