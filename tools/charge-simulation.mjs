// Seeded Monte Carlo: repeated 3-action attacks vs 2/3-round burst. Actual harm
// packet rule, match evaluator, fixed defensive CR, capped H and dice Effort.
// Remaining second-round action is treated as non-attack utility.
import * as R from '../scripts/rules.mjs';
import * as U from '../scripts/unified-skill-rules.mjs';
import {writeFileSync} from 'node:fs';
let seed=762395;const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
const roll=pool=>pool.map(d=>({...d,value:1+Math.floor(random()*d.sides)}));
const profiles=[{name:'Novice',a:1,s:1,t:{version:1,size:1,quantity:0},h:0,c:1},{name:'Seasoned size',a:4,s:4,t:{version:1,size:4,quantity:0},h:1,c:3},{name:'Seasoned quantity',a:4,s:4,t:{version:1,size:1,quantity:3},h:1,c:3},{name:'Veteran',a:8,s:4,t:{version:1,size:2,quantity:2},h:2,c:4}];
const rows=[];const keys=['T','S','N','H','A','D'];
for(const p of profiles)for(const cr of [3,5,7,9,11])for(const armor of [0,2]){
 const candidates=[];for(const n of [2,3,4]){let sets=[];function rec(x,start){if(x.length===n){sets.push(x);return;}for(let k=start;k<keys.length;k++)rec([...x,keys[k]],k);}rec([],0);
 for(const set of sets){const steps=Object.fromEntries(keys.map(k=>[k,set.filter(v=>v===k).length]));if(p.h+steps.H>4)continue;try{const pool=[...U.attributeDice(p.a,{sizeEffort:steps.T}),...U.skillDice(p.s,p.t,{sizeEffort:steps.S,quantityEffort:steps.N})];let damage=0,hit=0;for(let i=0;i<1800;i++){const r=R.evaluate(roll(pool),cr);if(r.successes){hit++;damage+=R.applyPacket({harmBonus:p.h+steps.H,guard:armor}).damage;}}candidates.push({n,set,expected:damage/1800,hit:hit/1800,area:steps.A,duration:steps.D});}catch{}}
 }
 const best=n=>candidates.filter(x=>x.n===n).sort((a,b)=>b.expected-a.expected)[0];
 const concentration=[R.die(p.c,'Endurance'),R.die(p.c,'Stamina')];let survive=0;for(let i=0;i<15000;i++)survive+=+(R.evaluate(roll(concentration),3).successes>0);survive/=15000;
 const base=best(2),r2=best(3),r3=best(4);
 // Assume one actual harm event per interval with stated probability.
 for(const harmChance of [0,.5,1]){const q=1-harmChance*(1-survive);rows.push({name:p.name,cr,armor,harmChance,concentration:survive,repeat2:2*base.expected,repeat3:3*base.expected,charge2:r2.expected*q,charge3:r3.expected*q*q,base,r2,r3});}
}
writeFileSync('../charge-simulation.json',JSON.stringify(rows,null,2));
const results=rows.filter(x=>x.cr===7&&x.armor===2&&x.harmChance===.5);console.table(results.map(x=>({profile:x.name,concentration:x.concentration.toFixed(3),twoNormal:x.repeat2.toFixed(2),twoCharged:x.charge2.toFixed(2),threeNormal:x.repeat3.toFixed(2),threeCharged:x.charge3.toFixed(2)})));
console.log('Max charged/same-time normal single-target expected harm ratios',Math.max(...rows.filter(x=>x.repeat2>.03).map(x=>x.charge2/x.repeat2)),Math.max(...rows.filter(x=>x.repeat3>.03).map(x=>x.charge3/x.repeat3)));
