// Optimistic stress: targets remain within legal selected range; a standard
// template may cover tightly clustered targets; dispersed targets need squares.
import * as R from '../scripts/rules.mjs';import * as U from '../scripts/unified-skill-rules.mjs';import {writeFileSync} from 'node:fs';import * as A from '../scripts/ability-points.mjs';
let seed=498716;const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
const profiles=[{name:'Novice',a:1,s:1,t:{version:1,size:1,quantity:0}},{name:'Seasoned size',a:4,s:4,t:{version:1,size:4,quantity:0}},{name:'Veteran quantity',a:8,s:4,t:{version:1,size:1,quantity:3}}];
const rows=[];for(const p of profiles)for(const cr of [3,7,10])for(const armor of [0,2]){
 const choices=[];for(let n=2;n<=4;n++)for(let area=0;area<=n;area++)for(let H=0;H<=n-area;H++)for(let T=0;T<=n-area-H;T++)for(let S=0;S<=n-area-H-T;S++){
 const N=n-area-H-T-S;try{const dice=[...U.attributeDice(p.a,{sizeEffort:T}),...U.skillDice(p.s,p.t,{sizeEffort:S,quantityEffort:N})];let hit=0;for(let k=0;k<1800;k++)hit+=+(R.evaluate(dice.map(d=>({...d,value:1+Math.floor(random()*d.sides)})),cr).successes>0);choices.push({n,area,H,T,S,N,hit:hit/1800});}catch{}
 }
 for(const count of [2,4,6,8])for(const clustered of [false,true]){
 const targets=x=>x.area===4&&clustered&&A.areaPlan({points:4,shape:"burst"}).area?count:Math.min(count,Math.max(1,x.area));
 const expected=x=>x.hit*R.applyPacket({harmBonus:x.H,guard:armor}).damage*targets(x);
 const best=n=>choices.filter(x=>x.n===n).map(x=>({expected:expected(x),targets:targets(x),...x})).sort((a,b)=>b.expected-a.expected)[0];const b=best(2),c=best(3),d=best(4);
 if(b.expected>0.03)rows.push({profile:p.name,cr,armor,count,clustered,b,c,d,ratio2:c.expected/(2*b.expected),ratio3:d.expected/(3*b.expected)});
 }
}
writeFileSync('qa-results/flexible-area-results.json',JSON.stringify(rows,null,2));
for(const clustered of [false,true]){const selected=rows.filter(x=>x.clustered===clustered);console.log(clustered?'clustered':'dispersed',selected.length,'max ratios:',Math.max(...selected.map(x=>x.ratio2)).toFixed(3),Math.max(...selected.map(x=>x.ratio3)).toFixed(3));}
