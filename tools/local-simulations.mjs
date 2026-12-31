import * as R from '../scripts/rules.mjs';
import * as U from '../scripts/unified-skill-rules.mjs';
import * as N from '../scripts/next-rules.mjs';
import {profile,sampleParty,simulate} from '../scripts/encounter-math.mjs';
import {bossDefaults,bossSource} from '../scripts/boss-design.mjs';
import {writeFileSync} from 'node:fs';
const crs=[3,5,7,9,11];
function outcomes(pool,thresholds=crs){
 const results=thresholds.map(cr=>({cr,hit:0,boost:0,crit:0,minor:0,total:0})),dice=pool.map(d=>({...d}));
 function walk(i){if(i===dice.length){for(const r of results){const v=R.evaluate(dice,r.cr);r.total++;r.hit+=+(v.successes>0);r.boost+=Math.max(v.successes-1,0);r.crit+=+v.critical;r.minor+=+v.minor;}return;}
 for(let v=1;v<=dice[i].sides;v++){dice[i].value=v;walk(i+1);}}
 walk(0);return results.map(({total,...r})=>({cr:r.cr,total,hit:r.hit/total,boost:r.boost/total,crit:r.crit/total,minor:r.minor/total}));
}
const rows=[];for(const ar of [0,1,4,5,8])for(const sr of [0,1,2,3,4])for(const p of N.skillPools(sr)){const training=N.trainingForPool(sr,p.size,p.count);const pool=[...U.attributeDice(ar),...U.skillDice(sr,training)];rows.push({ar,sr,pool:p.label,results:outcomes(pool)});}
const effort=[];for(const p of N.skillPools(3)){const training=N.trainingForPool(3,p.size,p.count);for(const [t,s,n] of [[0,0,0],[0,1,0],[0,0,1],[1,0,0],[0,2,0],[0,1,1],[0,0,2]]){try{const pool=[...U.attributeDice(3,{sizeEffort:t}),...U.skillDice(3,training,{sizeEffort:s,quantityEffort:n})];effort.push({skill:p.label,effort:[t,s,n],dice:pool.map(x=>R.DICE[x.rank]).join('+'),results:outcomes(pool,[3,5,7,9])});}catch(e){if(!/maximum|exceed/.test(e.message))throw e;}}}
const damage=[];for(const track of ['ph','mh'])for(let h=0;h<=4;h++)for(let armor=0;armor<=3;armor++){const v=R.applyPacket({harmBonus:h,guard:track==='ph'?armor:0,mentalArmor:track==='mh'?armor:0,track});damage.push({track,h,armor,damage:v.damage,packetsToDown7:Math.ceil(7/v.damage),packetsToDown11:Math.ceil(11/v.damage)});}
const opposed=[];for(const ar of [1,4,8]){const def=[...U.attributeDice(ar),...U.skillDice(4,N.trainingForPool(4,4,1))];let scores=Array(12).fill(0),n=0;const ds=def.map(x=>({...x}));function walk(i){if(i===ds.length){scores[R.defenseScore(ds)+1]++;n++;return;}for(let j=1;j<=ds[i].sides;j++){ds[i].value=j;walk(i+1);}}walk(0);for(const p of N.skillPools(4)){const a=[...U.attributeDice(ar),...U.skillDice(4,N.trainingForPool(4,p.size,p.count))];const o=outcomes(a,Array.from({length:9},(_,i)=>i+3));opposed.push({ar,pool:p.label,hit:o.reduce((sum,x)=>sum+x.hit*(scores[x.cr]+(x.cr===3?scores[2]:0))/n,0),defenseN:n});}}
const result={rows,effort,damage,opposed,boss:[]};writeFileSync('../simulation-results.json',JSON.stringify(result,null,2));
for(const tier of ['Novice','Seasoned','Veteran']){const b=profile(bossSource({...bossDefaults(tier),power:'shockwave'}));for(const size of [3,4,5]){const h=sampleParty(tier,size).map(x=>profile(x));for(const tax of [0,1]){const v=simulate(h,[b],{trials:300,seed:71247,baseCR:3,maxRounds:20,healing:true,heroTax:tax,bossTax:tax});result.boss.push({tier,size,tax,...v,notes:b.notes});writeFileSync('../simulation-results.json',JSON.stringify(result,null,2));console.log(tier,size,tax,v.win,v.anyDown,v.rounds);}}}
