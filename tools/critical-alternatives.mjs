import * as R from '../scripts/rules.mjs';import * as N from '../scripts/next-rules.mjs';import * as U from '../scripts/unified-skill-rules.mjs';import {writeFileSync} from 'node:fs';
const rows=[];for(const ar of [1,4,8])for(const p of N.skillPools(4)){
 const normal=[...U.attributeDice(ar),...U.skillDice(4,N.trainingForPool(4,p.size,p.count))];
 for(const penalty of [0,1,2]){const pool=R.defaultRetain(normal,penalty).map(i=>normal[i]);const dice=pool.map(d=>({...d}));const result=[3,5,7,9,11].map(cr=>({cr,n:0,current:0,normal:0,bonusIfNormal:0,matchCR:0,crit:0,boostCurrent:0,boostIfNormal:0,boostMatchCR:0}));
 function walk(i){if(i===dice.length){for(const v of result){const r=R.evaluate(dice,v.cr);const qualifying=r.matches.filter(m=>m.face>=v.cr).reduce((n,m)=>n+m.boost,0);const noAuto=r.normalSuccesses+(r.normalSuccesses?r.criticalBonus:0);const matchCR=r.normalSuccesses+qualifying;v.n++;v.current+=+(r.successes>0);v.normal+=+(r.normalSuccesses>0);v.bonusIfNormal+=+(noAuto>0);v.matchCR+=+(matchCR>0);v.crit+=+r.critical;v.boostCurrent+=Math.max(0,r.successes-1);v.boostIfNormal+=Math.max(0,noAuto-1);v.boostMatchCR+=Math.max(0,matchCR-1);}return;}
 for(let k=1;k<=dice[i].sides;k++){dice[i].value=k;walk(i+1);}}
 walk(0);rows.push({ar,skill:p.label,penalty,pool:pool.map(d=>R.DICE[d.rank]).join('+'),result:result.map(({cr,n,...r})=>({cr,n,...Object.fromEntries(Object.entries(r).map(([k,v])=>[k,v/n]))}))});}}
writeFileSync('../critical-alternatives.json',JSON.stringify(rows,null,2));
