// Optimistic stationary area targets, no concentration loss or retaliation.
// Tests target-count scaling and healing cap; damage is a single legal packet.
import * as R from '../scripts/rules.mjs';import * as U from '../scripts/unified-skill-rules.mjs';import {writeFileSync} from 'node:fs';
let seed=987324;const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
const roll=p=>p.map(d=>({...d,value:1+Math.floor(random()*d.sides)}));
const profiles=[{name:'Novice',a:1,s:1,t:{version:1,size:1,quantity:0}},{name:'Seasoned size',a:4,s:4,t:{version:1,size:4,quantity:0}},{name:'Veteran quantity',a:8,s:4,t:{version:1,size:1,quantity:3}}];
const maps=[[0,5,5,10],[0,5,10,15,20,25],[0,10,10,15,20,25,30,35]];
const rows=[];for(const p of profiles)for(const cr of [3,7,10]){
 const choices=[];for(let n=2;n<=4;n++)for(let A=0;A<=n;A++)for(let H=0;H<=n-A;H++)for(let T=0;T<=n-A-H;T++)for(let S=0;S<=n-A-H-T;S++){
 const N=n-A-H-T-S;try{const dice=[...U.attributeDice(p.a,{sizeEffort:T}),...U.skillDice(p.s,p.t,{sizeEffort:S,quantityEffort:N})];let hit=0,heal=0;for(let k=0;k<2500;k++){const v=R.evaluate(roll(dice),cr);hit+=+(v.successes>0);if(v.successes)heal+=R.healingAmount(v.successes,Math.min(2,H),2);}choices.push({n,A,H,T,S,N,hit:hit/2500,heal:heal/2500});}catch{}
 }
 for(const dist of maps){
 const expected=(x)=>x.hit*R.applyPacket({harmBonus:x.H,guard:2}).damage*dist.filter(d=>d<=5+5*x.A).length;
 const best=n=>choices.filter(x=>x.n===n).map(x=>({expected:expected(x),...x})).sort((a,b)=>b.expected-a.expected)[0];
 const b=best(2),c=best(3),d=best(4);
 rows.push({profile:p.name,cr,targets:dist,base:b,charge2:c,charge3:d,ratio2:c.expected/(2*b.expected||1),ratio3:d.expected/(3*b.expected||1)});
 }
}
writeFileSync('../charge-area-results.json',JSON.stringify(rows,null,2));console.log('Area stationary expected Harm ratios max',Math.max(...rows.map(x=>x.ratio2)),Math.max(...rows.map(x=>x.ratio3)));console.log(rows.filter(x=>x.ratio2>1.2||x.ratio3>1.2));
