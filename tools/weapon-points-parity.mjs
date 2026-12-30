// Exhaustive matched-pool single-target comparison; not an encounter simulation.
import * as R from '../scripts/rules.mjs';
import * as WP from '../scripts/weapon-points.mjs';
import * as AP from '../scripts/ability-points.mjs';
const weapon={name:'Longsword',type:'weapon',system:{kind:'physical',tags:'',skill:'Melee Combat'}};
const actor={type:'character',system:{}},rankMarks=[0,10,30,60,100];
const rows=[];
for(const ranks of [[1,1],[2,2,2],[4,3,3],[4,4,4,4]])for(const cr of [3,5,7,9])for(const guard of [0,2])for(let rank=0;rank<=4;rank++){
 const ability={name:'Fire Bolt',type:'ability',system:{kind:'physical',marks:rankMarks[rank],allowed:'H',props:R.emptyProps()}};
 const wh=WP.validate(weapon,rank,{H:rank}).H,ah=AP.validateAllocation(actor,ability,{H:rank},{allowed:'H'}).H;
 let total=0,weaponH=0,abilityH=0;
 function enumerate(i,faces){if(i===ranks.length){total++;const res=R.evaluate(faces,cr);if(res.successes){weaponH+=R.applyPacket({harmBonus:wh,guard}).damage;abilityH+=R.applyPacket({harmBonus:ah,guard}).damage;}return;}const r=ranks[i];for(let v=1;v<=R.die(r).sides;v++)enumerate(i+1,[...faces,{...R.die(r,'Trained'),value:v}]);}
 enumerate(0,[]);
 if(!total||weaponH!==abilityH)throw Error('Parity failed');
 rows.push({ranks,cr,guard,rank,total,weaponExpectedHarm:weaponH/total,abilityExpectedHarm:abilityH/total});
}
console.log(JSON.stringify({scenarios:rows.length,maximumDifference:Math.max(...rows.map(r=>Math.abs(r.weaponExpectedHarm-r.abilityExpectedHarm))),assumptions:'Matched trained pools, equal rank, full H allocation, one target, identical CR and guard, no additional effects or Effort. Not a global balance claim.',rows},null,2));
