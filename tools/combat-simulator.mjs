// Reproducible Deedforged balance laboratory. Uses the shipping rules,
// not Foundry dice, and cannot affect any player's real rolls.
// Run node tools/combat-simulator.mjs [trials] [seed] > report.json
import * as R from "../scripts/rules.mjs";
import * as D from "../scripts/defense-rules.mjs";
import {START_TIERS} from "../scripts/skill-system.mjs";
const n=Number(process.argv[2]??6000),seed=Number(process.argv[3]??20261228)>>>0;
if(!Number.isInteger(n)||n<100||n>100000)throw Error("Trials must be 100–100,000.");
let rngState=seed;
function rng(){let t=rngState+=0x6D2B79F5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;}
const roll=pool=>pool.map(d=>({...d,value:1+Math.floor(rng()*d.sides)}));
const pool=(ranks)=>ranks.map((r,i)=>R.die(r,i===0?"Stat":"Trained skill/power "+i));
function exact(ranks,cr,mod=0){
 const dice=pool(ranks),x={total:0,hit:0,crit:0,minor:0,fail:0,full:0,forced:0};
 const go=(i)=>{if(i===dice.length){const v=R.evaluate(dice,cr,mod);x.total++;x.hit+=v.successes>0;x.crit+=v.critical;x.minor+=v.minor;x.fail+=!v.successes&&!v.minor;x.full+=v.successes;x.forced+=v.faces.some(d=>d.forcedCritical);return;}for(let value=1;value<=dice[i].sides;value++){dice[i].value=value;go(i+1);}};
 go(0);return {ranks,cr,modifier:mod,combinations:x.total,...Object.fromEntries(Object.entries(x).filter(([k])=>k!=="total").map(([k,v])=>[k,v/x.total]))};
}
const pct=x=>Math.round(x*1000)/10;
const tiers=START_TIERS.map((t,i)=>({name:t.name,rank:t.rank,stat:t.rank===1?1:R.rank(t.statMarks,"stat"),skill:t.rank,mastery:i,health:t.health,armor:i===0?0:1}));
const checkTable=[];
for(const t of tiers){
 for(const cr of [3,5,7,11])checkTable.push({tier:t.name,build:"starting stat + skill",...exact([t.stat,t.skill],cr)});
 if(t.stat===0)checkTable.push({tier:t.name,build:"one extra action: attribute d4",...exact([1,t.skill],5)});
}
const critBuilds=[
 {name:"RP + d4",ranks:[0,1]}, {name:"d4 + d4",ranks:[1,1]},
 {name:"d6 + d6",ranks:[2,2]}, {name:"d8 + d8",ranks:[3,3]},
 {name:"d10 + d10",ranks:[4,4]}, {name:"Beginner P1 Q1",ranks:[1,1,1]},
 {name:"Seasoned P2 Q1",ranks:[2,2,2]}, {name:"Veteran P2 Q2",ranks:[3,2,2,2]},
 {name:"Veteran P4 Q0",ranks:[3,4]}
].map(x=>({...x,cr5:exact(x.ranks,5),cr9:exact(x.ranks,9),injured:exact(x.ranks.slice(0,-1),5)}));
// Model a standard 1-action melee weapon. The first funded H bonus on each
// target per round consumes the once-per-target H pool; other hits deal 1.
const baseCR=3,choice=["MIG","Melee Combat",""],attackContext={weapon:true,physical:true,ranged:false,area:false};
const getPool=(ranks,hp,max)=>{const p=pool(ranks),inds=R.defaultRetain(p,R.injury(hp,max));return inds.map(i=>p[i]);};
function defense(target){const p=R.defensePool(getPool([target.stat,target.skill],target.hp,target.health));return R.defenseScore(roll(p));}
function actor(t,overrides={}){return {...t,...overrides,hp:overrides.health??t.health,def:null,hUsed:new Set()};}
function act(attacker,target,policy,reinforce,metrics,round,{matchup=true,rangePenalty=0}={}){
 let actions=3;
 while(actions>0&&target.hp>0&&attacker.hp>0){
  let stat=attacker.stat,skill=attacker.skill,h=attacker.mastery,cost=1,ranged=false;
  if(policy==="focus"&&actions===3){cost=3;for(let k=0;k<2;k++){if(stat<4)stat++;else if(skill<4)skill++;else h=Math.min(4,h+1);}}
  if(policy==="mixed"&&actions===3&&stat<4){cost=2;stat++;}
  if(policy==="crit-power"){
   // Legal Q/P allocation for the four permanent ranks:
   // P1Q0, P1Q1, P2Q1 and P2Q2; no H budget left. 1 action, touch.
   const props=[null,{P:1,Q:0},{P:1,Q:1},{P:2,Q:1},{P:2,Q:2}][attacker.rank];
   h=0;skill=props.P;
   var ranks=[stat,...Array(props.Q+1).fill(skill)];
  }else ranks=[stat,skill];
  actions-=cost;
  const first=target.def===null;
  if(first)target.def=defense(target);
  // Reinforcement protects exactly one attack; the first raw score is stored.
  const effectiveScore=first&&reinforce?Math.max(target.def,defense(target)):target.def;
  const ctx=policy==="crit-power"?{power:true,physical:true,area:false,ranged:false}:attackContext;
  const mod=matchup?D.effectiveDefense(effectiveScore,choice,ctx).attackModifier:0;
  const retained=getPool(ranks,attacker.hp,attacker.health);
  const v=R.evaluate(roll(retained),R.strikeCR(baseCR+rangePenalty,effectiveScore),mod);
  metrics.actions+=cost;metrics.attacks++;metrics.crit+=v.critical;metrics.forced+=v.faces.some(d=>d.forcedCritical);metrics.minor+=v.minor;
  if(!v.successes)continue;metrics.hits++;
  const bonus=attacker.hUsed.has(target)?0:h;
  if(bonus)attacker.hUsed.add(target);
  const harm=R.applyPacket({harmBonus:bonus,guard:target.armor,track:"ph",resistance:target.resistance??0,weakness:target.weakness??0}).damage;
  const applied=Math.min(harm,target.hp);target.hp-=applied;metrics.harm+=applied;metrics.packet+=harm;
 }
}
function metrics(){return {attacks:0,hits:0,crit:0,forced:0,minor:0,harm:0,packet:0,actions:0};}
function ratio(x,y){return y?x/y:0;}
function metricSummary(m){return {attacks:m.attacks,hitRate:ratio(m.hits,m.attacks),criticalRate:ratio(m.crit,m.attacks),forcedRate:ratio(m.forced,m.attacks),minorRate:ratio(m.minor,m.attacks),damagePerAction:ratio(m.harm,m.actions),averageHitPacket:ratio(m.packet,m.hits)};}
function quantile(xs,q){return xs[Math.max(0,Math.ceil(q*xs.length)-1)];}
function fight(t,polA,polB,{reinforce=true,armor=1,matchup=true,health=t.health,trials=n}={}){
 const mA=metrics(),mB=metrics(),rounds=[];let winsA=0,winsB=0,timeout=0;
 for(let i=0;i<trials;i++){
  const a=actor(t,{armor,health}),b=actor(t,{armor,health}),aFirst=rng()<.5;
  let round=1;
  for(;round<=40&&a.hp>0&&b.hp>0;round++){
   a.def=b.def=null;a.hUsed.clear();b.hUsed.clear();
   if(aFirst){act(a,b,polA,reinforce,mA,round,{matchup});act(b,a,polB,reinforce,mB,round,{matchup});}
   else{act(b,a,polB,reinforce,mB,round,{matchup});act(a,b,polA,reinforce,mA,round,{matchup});}
  }
  if(a.hp<=0)winsB++;else if(b.hp<=0)winsA++;else timeout++;
  rounds.push(Math.min(40,round-1));
 }
 rounds.sort((a,b)=>a-b);
 return {tier:t.name,policyA:polA,policyB:polB,armor,health,reinforce,matchup,trials,winsA:ratio(winsA,trials),winsB:ratio(winsB,trials),timeouts:ratio(timeout,trials),meanRounds:rounds.reduce((a,b)=>a+b,0)/trials,medianRounds:quantile(rounds,.5),p90Rounds:quantile(rounds,.9),A:metricSummary(mA),B:metricSummary(mB)};
}
const duels=[];
for(const t of tiers){
 duels.push(fight(t,"single","single",{armor:t.armor}));
 duels.push(fight(t,"mixed","single",{armor:t.armor}));
 duels.push(fight(t,"focus","single",{armor:t.armor}));
 duels.push(fight(t,"crit-power","single",{armor:t.armor}));
 duels.push(fight(t,"single","single",{armor:t.armor,reinforce:false}));
}
const sensitivity=[];
for(const armor of [0,1,2,3])sensitivity.push(fight(tiers[2],"single","single",{armor}));
sensitivity.push(fight(tiers[0],"single","single",{armor:0,matchup:false}));
sensitivity.push(fight(tiers[0],"single","single",{armor:0,matchup:false,reinforce:false}));
const healing=[];
for(const t of tiers){const v=exact([t.stat,t.rank],3);const recover=[0,1].map(V=>({V,expectedBeforeCap:v.full+V*v.hit,successWithinTwo:1-(1-v.hit)**2}));healing.push({tier:t.name,hit:v.hit,critical:v.crit,recover});}
// Four ordinary weapon users vs a solo with normal three actions only.
// No lair powers, adds, cleaves, area attacks or scenario objectives.
// Party targets the solo, solo focuses weakest standing hero.
// Defender's single reaction is modeled as reinforcing the first attack only.
function solo(t,soloHealth,soloArmor,soloMastery,trials=n){
 let wins=0,downs=0,roundSum=0,timeouts=0;const roundList=[];
 for(let i=0;i<trials;i++){
  const party=Array.from({length:4},()=>actor(t,{armor:t.armor})),boss=actor(t,{armor:soloArmor,health:soloHealth,mastery:soloMastery});
  const bm=metrics(),pm=metrics(),bossFirst=rng()<.5;
  let r=0;
  for(;r<40&&boss.hp>0&&party.some(p=>p.hp>0);){
   r++;for(const x of [...party,boss]){x.def=null;x.hUsed.clear();}
   const bossTurn=()=>{const p=party.filter(x=>x.hp>0).sort((a,b)=>a.hp-b.hp)[0];if(p)act(boss,p,"single",true,bm,r);};
   if(bossFirst)bossTurn();for(const p of party)if(p.hp>0&&boss.hp>0)act(p,boss,"single",true,pm,r);if(!bossFirst&&boss.hp>0)bossTurn();
  }
  if(boss.hp<=0)wins++;else if(party.some(p=>p.hp>0))timeouts++;
  downs+=party.filter(p=>p.hp<=0).length;roundSum+=r;roundList.push(r);
 }
 roundList.sort((a,b)=>a-b);return {tier:t.name,soloHealth,soloArmor,soloMastery,trials,partyWins:wins/trials,timeouts:timeouts/trials,averageHeroesDown:downs/trials,meanRounds:roundSum/trials,medianRounds:quantile(roundList,.5),p90Rounds:quantile(roundList,.9)};
}
const solos=[];for(const t of [tiers[0],tiers[2]])for(const hp of [20,30,40])solos.push(solo(t,hp,Math.min(3,t.armor+1),Math.min(4,t.mastery+1)));
const marks=[];for(const per of [1,2,3]){let s=10,stat=0,rounds=0,skillRound,statRound;while(rounds<100){rounds++;const count=Math.floor(3/per);for(let i=0;i<count;i++){s=R.mark(s,per);stat=R.mark(stat,1,"stat");}if(!skillRound&&R.rank(s)>=2)skillRound=rounds;if(!statRound&&R.rank(stat,"stat")>=1)statRound=rounds;if(skillRound&&statRound)break;}marks.push({actionsPerCheck:per,checksPerRound:Math.floor(3/per),roundsToAdeptSkill:skillRound,roundsToNoviceStat:statRound});}
console.log(JSON.stringify({version:"0.4.7",seed,trialsPerScenario:n,assumptions:["All results use retained natural and RP-adjusted faces and functions imported from the shipping system.","Exact distributions enumerate all natural faces; simulated combat uses a deterministic PRNG for reproducibility, not Foundry rolls.","Four starter skill and stat ranks use START_TIERS. H0/1/2/3 is an illustrative separate earned mastery, not automatic from starting tier; 10 PH; armor 0/1/1/1.","Three actions per round, first defense held all round, reaction reinforces only the first incoming attack (first raw score remains stored for later attacks), parry -1 attacker, CR max(3, defense+1). Injury removes dice with minimum one, highest-rank retained. Random turn order at start, no movement, no conditions, healing, buffs, point spends, or critical choice. Fixed one damage packet per hit, mastery H once per target per round. Solo model does not have boss powers.","Crit-power comparison uses legal permanent P/Q ranks and a hypothetical one-action touch damaging power; parry only favors melee weapons, not powers.","Duels and solos cap at 40 rounds; damage/action uses applied damage (overkill capped); no advancement mid-duel."],checkTable,critBuilds,duels,sensitivity,healing,solos,marks},null,2));
