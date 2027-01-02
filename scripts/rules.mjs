// Pure, testable Deedforged v0.8 rules; no Foundry dependencies.
export const STATS={MIG:"Might",AGI:"Agility",END:"Endurance",REA:"Reason",AWA:"Awareness",PRE:"Presence"};
export const DICE=["RP","d4","d6","d8","d10"], RANKS=["Unproven","Novice","Adept","Expert","Master","Rank 5","Rank 6","Rank 7","Rank 8"];
export const THRESHOLDS={skill:[0,10,30,60,100],stat:[0,25,75,150,250,375,525,700,900],movement:[0,8,20,35,55],health:[0,8,20,35,55]};
export const ATTRIBUTE_DICE=["RP","d4","d6","d8","d10","d10 + d4","d10 + d6","d10 + d8","d10 + d10"];
export const PROPS={P:"Power",Q:"Quantity",R:"Range",A:"Area",D:"Duration",H:"Harm",V:"Recovery"};
export const clamp=(n,min,max)=>Math.min(max,Math.max(min,Number.isFinite(Number(n))?Math.trunc(Number(n)):min));
export const rank=(marks,kind="skill")=>THRESHOLDS[kind].reduce((r,x,i)=>Number(marks)>=x?i:r,0);
export const mark=(old,delta,kind="skill")=>clamp(Number(old)+Number(delta),0,THRESHOLDS[kind].at(-1));
export const speed=r=>10+5*clamp(r,0,4);
export const roundFeet=n=>Math.max(0,Math.round(Math.max(0,Number(n)||0)/5)*5);
export const areaRadius=(innate=false,rank=0)=>5*((innate?1:0)+clamp(rank,0,4));
export const recoveryCap=(specialtyRank=0)=>specialtyRank>=4?4:specialtyRank>=1?3:2;
export const defenseCritical=dice=>criticalMatches(dice).length>0;
export const perfectDefenseState=(prior,dice=[],second=[])=>({perfectReady:!prior?.perfectSpent&&(!!prior?.perfectReady||defenseCritical(dice)||defenseCritical(second)),perfectSpent:!!prior?.perfectSpent});
export const canPerfectDefense=d=>!!d?.perfectReady&&!d?.perfectSpent;
export const spendPerfectDefense=d=>({...d,perfectReady:false,perfectSpent:true});
export const healthMaximum=(r,base=7)=>base+clamp(r,0,4);
export function gainHealthMark(marks,track){
 const next=mark(marks,1,"health"),increase=rank(next,"health")-rank(marks,"health");
 return {marks:next,increase,max:track.max+increase,value:track.value>0?Math.min(track.max+increase,track.value+increase):0};
}
export const die=(r,label="")=>({rank:clamp(r,0,4),label,sides:[4,4,6,8,10][clamp(r,0,4)]});
// Armor changes only the effective Agility Attribute die, never training or pool size.
export function armorAgilityDice(dice,stat,armor){
 if(stat!=="AGI"||!["medium","heavy"].includes(armor)||!dice.length)return dice;
 const result=dice.slice(),index=dice.reduce((best,d,i)=>d.rank<=dice[best].rank?i:best,0),d=dice[index];
 const label=d.label+" (armor)";
 result[index]=d.rank===0?{...d,label,armorRP:true}:die(d.rank-1,label);
 return result;
}
export const rpAdjustment=d=>d.rank===0?(d.armorRP?-2:-1):0;
export const dieLabel=d=>d.rank===0&&d.armorRP?"RP (d4−2)":DICE[d.rank];
export const dieFace=d=>d.value+rpAdjustment(d);
export const threshold=(d,cr)=>cr;
// Natural matching trained dice are grouped independently per retained target pool.
// RP and the explicit Equipment d4 never join a group. Raw faces remain unchanged.
export const isMatchingDie=d=>d.rank>=1&&d.rank<=4&&d.label!=="Equipment d4"&&Number.isInteger(d.value)&&d.value>=1&&d.value<=[4,4,6,8,10][d.rank];
export function criticalMatches(dice){
 const groups=new Map();for(const d of dice){if(!isMatchingDie(d))continue;groups.set(d.value,(groups.get(d.value)??0)+1)}
 return [...groups].filter(([,n])=>n>=2).map(([face,count])=>({face,count,boost:count-1}));
}
export function evaluate(dice,cr,modifier=0,{allowCritical=true}={}){
 const matchGroups=allowCritical?criticalMatches(dice).map(m=>({...m,adjusted:m.face+m.boost+modifier,qualifies:m.face+m.boost+modifier>=cr})):[],byFace=new Map(matchGroups.map(m=>[m.face,m]));
 // Every eligible die in a natural group receives n-1 to its evaluated face.
 // The group grants n-1 bonus full results only if its adjusted face meets CR.
 // Do not cap at the physical die size, or form new matches from adjusted faces.
 const faces=dice.map(d=>{const rp=rpAdjustment(d),matchAdjustment=isMatchingDie(d)?(byFace.get(d.value)?.boost??0):0,adjusted=dieFace(d)+modifier+matchAdjustment,t=threshold(d,cr),success=adjusted>=t;return {...d,adjusted,rpAdjustment:rp,modifier,matchAdjustment,criticalBoost:matchAdjustment,threshold:t,success,forcedCritical:false,near:!success&&adjusted===t-1};});
 const normalSuccesses=faces.filter(d=>d.success).length,matches=matchGroups.filter(m=>m.qualifies),criticalBonus=matches.reduce((sum,m)=>sum+m.boost,0),critical=criticalBonus>0,successes=normalSuccesses+criticalBonus;
 return {cr,faces,successes,normalSuccesses,critical,criticalBonus,criticalBoost:criticalBonus,matches,matchGroups,minor:successes===0&&faces.some(d=>d.near),outcome:successes?("1 Success"+(successes>1?" and "+(successes-1)+" Boost"+(successes>2?"s":""):"")):faces.some(d=>d.near)?"Minor Success":"Failure"};
}
// Preserve RP rank for every roll; natural faces stay available for audit.
export const defensePool=pool=>pool.map(d=>({...d}));
export function defenseScore(dice){const values=dice.filter(d=>Number.isFinite(d.value)).map(dieFace);return values.length?Math.max(...values):null}
export const strikeCR=(base,score)=>Math.max(1,base,score==null?1:score+1);
export function injury(current,max){const frac=max>0?(max-current)/max:1;return frac>=1?Infinity:frac>=.7?2:frac>=.3?1:0}
export const injuryLabel=(value,max)=>{const f=(max-value)/max;return f>=1?"Incapacitated":f>=.9?"Critical":f>=.7?"Severe":f>=.5?"Injured":f>=.3?"Impaired":"Healthy"};
export function retainedCount(pool,penalty){return Math.max(1,pool.length-Math.max(0,penalty))}
export function retain(pool,indices,penalty){const count=retainedCount(pool,penalty);if(!Array.isArray(indices)||indices.length<1||indices.length>count||new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||i<0||i>=pool.length))throw Error("Choose 1 to "+count+" different retained dice.");return indices.map(i=>pool[i])}
export const defaultRetain=(pool,penalty)=>pool.map((d,i)=>({i,r:d.rank})).sort((a,b)=>b.r-a.r).slice(0,retainedCount(pool,penalty)).map(x=>x.i).sort((a,b)=>a-b);
export const emptyProps=()=>Object.fromEntries(Object.keys(PROPS).map(k=>[k,0]));
export function legalProps(p,{budget=4,allowed="PQRADH",damaging=true,vCap=2}={}){return Object.keys(PROPS).every(k=>Number.isInteger(p[k]??0)&&(p[k]??0)>=0&&(p[k]??0)<=(k==="V"?clamp(vCap,2,4):4)&&(!(p[k]??0)||allowed.includes(k))&& (k!=="H"||!p[k]||damaging))&&(p.Q??0)<=(p.P??0)&&Object.keys(PROPS).reduce((a,k)=>a+(p[k]??0),0)<=budget}
export function amplify(p,boosts,allowed,spent,min,damaging,vCap=2,charged=false){
 if(!legalProps(p,{allowed,damaging,vCap})||spent<min||spent>(charged?5:3)||boosts.length!==spent-min)throw Error("Invalid ability or action amplification.");
 const x={...emptyProps(),...p};for(const k of boosts){if(!allowed.includes(k)||!Object.hasOwn(PROPS,k)||(k==="H"&&!damaging)||x[k]>=(k==="V"?clamp(vCap,2,4):4))throw Error("Invalid boost: "+k);x[k]++;}
 if(!legalProps(x,{budget:charged?8:6,allowed,damaging,vCap}))throw Error("Quantity cannot exceed Power. Properties max at 4.");return x
}
// One temporary step per extra action. Attribute/skill dice cap at d10,
// weapon Harm remains a fixed +1 per step, and only ranged weapons get Range.
export const BOOST_NAMES={T:"Attribute die",S:"Skill die",N:"Add Skill die",C:"Companion die",P:"Power die",Q:"Quantity",R:"Range",A:"Area",D:"Duration",H:"Harm",V:"Recovery"};
export function actionBoosts(boosts,{minimum=1,actions=minimum,reaction=false,allowed=[],ranks={},charged=false}={}){
 if(reaction&&minimum>1)throw Error("Reaction attack exceeds one-action reach.");
 if(Number.isInteger(minimum)&&Number.isInteger(actions)&&actions<minimum)throw Error("Range requires at least "+minimum+" actions.");
 if(!Array.isArray(boosts)||!Number.isInteger(minimum)||!Number.isInteger(actions)||minimum<1||actions>(charged?5:3)||boosts.length!==actions-minimum||reaction&&boosts.length)throw Error("Each extra action buys exactly one eligible boost (no reaction boosts).");
 const steps={};
 for(const key of boosts){
  if(!allowed.includes(key))throw Error("This roll cannot use "+(BOOST_NAMES[key]??key)+" as a boost.");
  steps[key]=(steps[key]??0)+1;
  if(ranks[key]!=null&&ranks[key]+steps[key]>4)throw Error((BOOST_NAMES[key]??key)+" is already at its maximum.");
 }
 return steps;
}
export function boostedRank(rank,steps=0){return clamp(rank+steps,0,4);}
export function applyPacket({harmBonus=0,guard=0,mentalArmor=0,track="ph",bypass=0,resistance=0,weakness=0,perfect=false}){const raw=1+clamp(harmBonus,0,4),extra=clamp(weakness,0,3),armor=Math.max(0,clamp(track==="mh"?mentalArmor:guard,0,3)-clamp(bypass,0,3)),resist=clamp(resistance,0,3),absorbed=Math.min(raw+extra-1,armor+resist);return {raw,absorbed,damage:perfect?0:Math.max(1,raw+extra-absorbed),...(perfect?{perfect:true}:{}),guard:track==="mh"?clamp(mentalArmor,0,3):guard,...(resist||extra?{resistance:resist,weakness:extra}:{})}}
export function validateAllocations(allocations,h,used,{area=false}={}){let sum=0;const seen=new Set();for(const a of allocations){if(seen.has(a.id)||!Number.isInteger(a.bonus)||a.bonus<0||a.bonus>h||(!a.damage&&a.bonus)||(a.bonus&&used.includes(a.id)))throw Error("Illegal Harm allocation.");seen.add(a.id);sum+=a.bonus;}if(!area&&sum>h)throw Error("A single-target Harm budget cannot be multiplied.");return true}
export const slug=s=>String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"unnamed";

// Range tax is not an amplification action. A normal range is a safe reach, not a hard cap for Ranged attacks.
export function rangePlan({base=1,distances=[5],normal=5,ranged=false,reaction=false,actions=base,longRange=false,engaged=false,pointBlank=false,quickRange=20}){
 if(!Array.isArray(distances)||!distances.length||distances.some(d=>!Number.isFinite(d)||d<0))throw Error("Enter valid target distances.");
 const minimum=Math.max(base,Math.max(...distances)>quickRange?2:1);
 if(reaction&&minimum>1)throw Error("Reaction attack exceeds one-action reach.");
 if(!Number.isInteger(actions)||actions<minimum||actions>3)throw Error("Range requires at least "+minimum+" actions.");
 if(longRange&&engaged&&!pointBlank)throw Error("A hostile creature within 5 ft. blocks this Long Range shot.");
 return {minimum,penalties:distances.map(d=>{if(d>normal&&!ranged)throw Error("Target is beyond legal reach.");return Math.max(0,Math.ceil((d-normal)/5));})};
}

// Shared recipient limit; an old v0.7 string is treated conservatively as used.
export const healKind=k=>["heal-ph","heal-mh"].includes(k);
export const supportKind=k=>healKind(k)||["stabilize","cleanse"].includes(k);
export function healingState(log,key){
 if(log===key)return {key,attempts:1,success:true};
 if(log?.key===key)return {key,attempts:Math.max(0,Math.trunc(Number(log.attempts)||0)),success:!!log.success};
 return {key,attempts:0,success:false};
}
export const canHeal=state=>!state.success;
// Critical bonuses modify rolls only. Keep legacy helper for consumers; no direct H/V bonus.
export function criticalBudget(base,cap){return clamp(base,0,cap)}
export function validateStarterBonus(items,stats){
 if([...items,...stats].some(n=>!Number.isInteger(n)||n<0)||items.some(n=>n>20)||stats.some(n=>n>25)||[...items,...stats].reduce((a,b)=>a+b,0)>40)throw Error("Allocate at most 40 bonus Marks; up to 20 per chosen skill/power and 25 per stat.");
 return true;
}
export function healingAmount(successes,recovery=0,vCap=2){return successes>0?successes+clamp(recovery,0,vCap):0}
export const potionHealing=(successes,cap=4)=>Math.min(clamp(cap,1,4),1+Math.max(0,Math.trunc(Number(successes)||0)));
export function nextHealing(state,success){if(!canHeal(state))throw Error("Recipient already had a successful heal on this track this challenge.");return {...state,attempts:state.attempts+1,success:!!success}}
export function splitRecovery(n){const first=Math.ceil(n/3),second=Math.ceil((n-first)/2);return [first,second,n-first-second]}
export const REST_AMOUNTS={short:1,night:3,day:6};
