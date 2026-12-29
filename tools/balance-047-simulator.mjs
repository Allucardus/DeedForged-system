// Reproducible, isolated combat stress test of the shipped 0.4.7 math.
// Uses the actual rule functions. No client or real Foundry rolls affected.
import * as R from "../scripts/rules.mjs";
import * as D from "../scripts/defense-rules.mjs";
import {readFileSync} from "node:fs";
const n=Number(process.argv[2]??2500),seed=Number(process.argv[3]??4712026)>>>0;
let state=seed;
function rng(){let t=state+=0x6D2B79F5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}
const uniform=(a,b)=>a+Math.floor(rng()*(b-a+1));
const mk=(health,stat,skill,H,guard,dstat=stat,dskill=skill,def="Brace",acts=3)=>({health,hp:health,stat,skill,H,guard,dstat,dskill,def,acts,score:null,bonus:false});
const tiers=[["Novice",7,1,1,0,0],["Beginner",8,1,2,1,1],["Seasoned",9,2,3,2,1],["Veteran",10,3,4,3,1],["Earned Veteran",11,4,4,3,2]];
const basic=(a,b)=>D.BASIC_DEFENSES.find(x=>x.label===b.def);
function faces(ranks,a){let pool=ranks.map((r,i)=>R.die(r,i?"Skill":"Stat"));pool=R.defaultRetain(pool,R.injury(a.hp,a.health)).map(i=>pool[i]);return pool.map(d=>({...d,value:uniform(1,d.sides)}))}
function def(b){return R.defenseScore(faces([b.dstat,b.dskill],b))}
function strike(a,b){
 const first=b.score===null; if(first)b.score=def(b); const effective=first?Math.max(b.score,def(b)):b.score;
 let d=basic(a,b);let choice=d?[d.stat,d.skill,""]:null;
 const mod=D.effectiveDefense(effective,choice,{weapon:true,physical:true,ranged:false,area:false}).attackModifier;
 const r=R.evaluate(faces([a.stat,a.skill],a),R.strikeCR(3,effective),mod);
 if(!r.successes)return;
 const h=a.bonus?0:a.H;a.bonus=true;
 b.hp=Math.max(0,b.hp-R.applyPacket({harmBonus:h,guard:b.guard}).damage);
}
function simulate(t,foes,{pressure=false,objective=false}={}){
 let rounds=0,down=0,wins=0,timeouts=0,anyDown=0;const lens=[];
 for(let i=0;i<n;i++){
  const [,hp,s,k,h,guard]=t;
  const hero=()=>mk(hp,s,k,h,guard,s,k,"Dodge");
  const party=Array.from({length:4},hero), enemies=foes.map(x=>({...x})),bossFirst=rng()<.5;
  let r=0;
  while(r<40&&party.some(x=>x.hp>0)&&enemies.some(x=>x.hp>0)){
   r++;for(const x of [...party,...enemies]){x.score=null;x.bonus=false}
   const enemyTurn=()=>{
    for(const e of enemies){if(e.hp<=0)continue;
     let remaining=e.acts;
     while(remaining-->0){const p=party.filter(x=>x.hp>0).sort((a,b)=>a.hp-b.hp)[0];if(!p)break;strike(e,p)}
    }
    // Abstract pressure test: every other round one exposed hero risks 1 PH,
    // one in four modeled as failing avoidance. Not an arena AI simulation.
    if(pressure&&r%2===0&&enemies.some(x=>x.hp>0)&&rng()<.25){const live=party.filter(x=>x.hp>0);if(live.length)live[uniform(0,live.length-1)].hp--}
   };
   const heroTurn=()=>{for(let j=0;j<party.length;j++){const p=party[j];if(!p.hp)continue;let budget=3-(objective&&j===r%4?2:0);while(budget-->0){const target=enemies.filter(x=>x.hp>0).sort((a,b)=>a.hp-b.hp)[0];if(!target)break;strike(p,target)}}};
   if(bossFirst){enemyTurn();heroTurn()}else{heroTurn();enemyTurn()}
  }
  const d=party.filter(x=>x.hp===0).length;down+=d;anyDown+=d>0;rounds+=r;lens.push(r);
  if(enemies.every(x=>x.hp===0))wins++;else if(party.some(x=>x.hp>0))timeouts++;
 }
 lens.sort((a,b)=>a-b);
 return {trials:n,winPct:100*wins/n,meanRounds:rounds/n,median:lens[Math.floor(n*.5)],p90:lens[Math.floor(n*.9)],meanDown:down/n,anyDownPct:100*anyDown/n,timeouts};
}
const named=[["Gate Ram",12,20,1,1,1,1,1,1],["Rail Horror",14,20,1,2,2,2,2,2],["The Unwritten",14,28,2,3,2,1,3,2],["Reactor Avatar",16,32,3,4,2,2,3,3],["Observatory Sentinel",18,34,4,4,3,2,4,4]];
const bossResults=named.map((b,i)=>{
 const [name,old,hp,stat,skill,H,armor,ds,dk]=b;
 const profile=(health,acts)=>mk(health,stat,skill,H,armor,ds,dk,"Brace",acts);
 return {name,tier:tiers[i][0],oldHP:old,newHP:hp,old:simulate(tiers[i],[profile(old,3)]),new:simulate(tiers[i],[profile(hp,3)]),objectivePressure:simulate(tiers[i],[profile(hp,2)],{pressure:true,objective:true})};
});
const roleResults=tiers.map((t,i)=>{
 const s=Math.max(1,t[2]),k=Math.max(1,t[3]-1),h=i>1?1:0;
 const old=mk([8,10,12,14,16][i],s,k,h,i>1?1:0,s,k,"Dodge",3);
 const revised=mk([5,7,9,11,12][i],s,k,h,i>1?1:0,s,k,"Dodge",3);
 return {tier:t[0],twoStandardOld:simulate(t,[old,old]),twoStandardNew:simulate(t,[revised,revised]),threeStandardNew:simulate(t,[revised,revised,revised]),fourStandardNew:simulate(t,[revised,revised,revised,revised]),fourMobs:simulate(t,Array.from({length:4},()=>mk(2,s,k,0,0,0,0,"Dodge",1)))};
});
console.log(JSON.stringify({seed,n,limitations:"Physical stand-and-fight only. First incoming attack may reinforce once; no healing, movement, point spending or actual lair objective resolution. Boss rank/defense/armor represent printed profiles approximately. One scripted pressure flag uses a small abstract hazard and two reserved party actions; outcomes not live Foundry tests. Group focuses weakest opponent.",bossResults,roleResults},null,2));
