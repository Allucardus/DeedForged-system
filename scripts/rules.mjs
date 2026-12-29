// Pure, testable Deedforged v0.8 rules; no Foundry dependencies.
export const STATS={MIG:"Might",AGI:"Agility",END:"Endurance",REA:"Reason",AWA:"Awareness",PRE:"Presence"};
export const DICE=["RP","d4","d6","d8","d10"], RANKS=["Unproven","Novice","Adept","Expert","Master"];
export const THRESHOLDS={skill:[0,10,30,60,100],stat:[0,25,75,150,250],movement:[0,8,20,35,55],health:[0,8,20,35,55]};
export const PROPS={P:"Power",Q:"Quantity",R:"Range",A:"Area",D:"Duration",H:"Harm",V:"Recovery"};
export const clamp=(n,min,max)=>Math.min(max,Math.max(min,Number.isFinite(Number(n))?Math.trunc(Number(n)):min));
export const rank=(marks,kind="skill")=>THRESHOLDS[kind].reduce((r,x,i)=>Number(marks)>=x?i:r,0);
export const mark=(old,delta,kind="skill")=>clamp(Number(old)+Number(delta),0,THRESHOLDS[kind][4]);
export const speed=r=>10+5*clamp(r,0,4);
export const healthMaximum=(r,base=10)=>base+clamp(r,0,4);
export function gainHealthMark(marks,track){
 const next=mark(marks,1,"health"),increase=rank(next,"health")-rank(marks,"health");
 return {marks:next,increase,max:track.max+increase,value:track.value>0?Math.min(track.max+increase,track.value+increase):0};
}
export const die=(r,label="")=>({rank:clamp(r,0,4),label,sides:[4,4,6,8,10][clamp(r,0,4)]});
export const threshold=(d,cr)=>d.rank===0?Math.max(4,cr):cr;
// Natural matching trained dice, calculated independently per retained target pool.
// Each face group contributes n-1. No damage or additional dice are created.
export function criticalMatches(dice){
 const groups=new Map();for(const d of dice){if(d.rank<1||d.rank>4||d.label==="Equipment d4"||!Number.isInteger(d.value)||d.value<1||d.value>[4,4,6,8,10][d.rank])continue;groups.set(d.value,(groups.get(d.value)??0)+1)}
 return [...groups].filter(([,n])=>n>=2).map(([face,count])=>({face,count,boost:count-1}));
}
export function evaluate(dice,cr,modifier=0,{allowCritical=true}={}){
 const matches=allowCritical?criticalMatches(dice):[],criticalBoost=matches.reduce((sum,m)=>sum+m.boost,0),critical=criticalBoost>0;
 const faces=dice.map(d=>{const adjusted=d.value+modifier+criticalBoost,t=modifier||criticalBoost?cr:threshold(d,cr),success=adjusted>=t&&(d.rank!==0||d.value===4);return {...d,adjusted,modifier,criticalBoost,threshold:t,success,forcedCritical:false,near:!success&&(d.rank===0?adjusted===Math.max(cr-1,3)&&d.value<=4:adjusted===t-1)};});
 if(critical&&!faces.some(d=>d.success)){const first=faces.find(d=>d.rank>0&&d.label!=="Equipment d4"&&matches.some(m=>m.face===d.value));if(first){first.success=true;first.near=false;first.forcedCritical=true;}}
 const successes=faces.filter(d=>d.success).length;return {cr,faces,successes,critical,criticalBoost,matches,minor:successes===0&&faces.some(d=>d.near),outcome:successes?(["","Standard","Enhanced","Exceptional","Extraordinary"][successes]||"Legendary"):faces.some(d=>d.near)?"Minor Success":"Failure"};
}
// Defensive dice always roll as at least a trained d4; this is roll-only, not advancement.
export const defensePool=pool=>pool.map(d=>d.rank===0?{...d,rank:1,sides:4}:d);
export function defenseScore(dice){const values=dice.map(d=>d.value).filter(Number.isFinite);return values.length?Math.max(...values):null}
export const strikeCR=(base,score)=>Math.max(1,base,score==null?1:score+1);
export function injury(current,max){const frac=max>0?(max-current)/max:1;return frac>=1?Infinity:frac>=.7?2:frac>=.3?1:0}
export const injuryLabel=(value,max)=>{const f=(max-value)/max;return f>=1?"Incapacitated":f>=.9?"Critical":f>=.7?"Severe":f>=.5?"Injured":f>=.3?"Impaired":"Healthy"};
export function retainedCount(pool,penalty){return Math.max(1,pool.length-Math.max(0,penalty))}
export function retain(pool,indices,penalty){const count=retainedCount(pool,penalty);if(!Array.isArray(indices)||indices.length<1||indices.length>count||new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||i<0||i>=pool.length))throw Error("Choose 1 to "+count+" different retained dice.");return indices.map(i=>pool[i])}
export const defaultRetain=(pool,penalty)=>pool.map((d,i)=>({i,r:d.rank})).sort((a,b)=>b.r-a.r).slice(0,retainedCount(pool,penalty)).map(x=>x.i).sort((a,b)=>a-b);
export const emptyProps=()=>Object.fromEntries(Object.keys(PROPS).map(k=>[k,0]));
export function legalProps(p,{budget=4,allowed="PQRADH",damaging=true}={}){return Object.keys(PROPS).every(k=>Number.isInteger(p[k]??0)&&(p[k]??0)>=0&&(p[k]??0)<=(k==="V"?2:4)&&(!(p[k]??0)||allowed.includes(k))&& (k!=="H"||!p[k]||damaging))&&(p.Q??0)<=(p.P??0)&&Object.keys(PROPS).reduce((a,k)=>a+(p[k]??0),0)<=budget}
export function amplify(p,boosts,allowed,spent,min,damaging){
 if(!legalProps(p,{allowed,damaging})||spent<min||spent>3||boosts.length!==spent-min)throw Error("Invalid ability or action amplification.");
 const x={...emptyProps(),...p};for(const k of boosts){if(!allowed.includes(k)||!Object.hasOwn(PROPS,k)||(k==="H"&&!damaging)||x[k]>=(k==="V"?2:4))throw Error("Invalid boost: "+k);x[k]++;}
 if(!legalProps(x,{budget:6,allowed,damaging}))throw Error("Quantity cannot exceed Power. Properties max at 4.");return x
}
// One temporary step per extra action. Attribute/skill dice cap at d10,
// weapon Harm remains a fixed +1 per step, and only ranged weapons get Range.
export const BOOST_NAMES={T:"Attribute die",S:"Skill die",C:"Companion die",P:"Power die",Q:"Quantity",R:"Range",A:"Area",D:"Duration",H:"Harm",V:"Recovery"};
export function actionBoosts(boosts,{minimum=1,actions=minimum,reaction=false,allowed=[],ranks={}}={}){
 if(reaction&&minimum>1)throw Error("Reaction attack exceeds one-action reach.");
 if(Number.isInteger(minimum)&&Number.isInteger(actions)&&actions<minimum)throw Error("Range requires at least "+minimum+" actions.");
 if(!Array.isArray(boosts)||!Number.isInteger(minimum)||!Number.isInteger(actions)||minimum<1||actions>3||boosts.length!==actions-minimum||reaction&&boosts.length)throw Error("Each extra action buys exactly one eligible boost (no reaction boosts).");
 const steps={};
 for(const key of boosts){
  if(!allowed.includes(key))throw Error("This roll cannot use "+(BOOST_NAMES[key]??key)+" as a boost.");
  steps[key]=(steps[key]??0)+1;
  if(ranks[key]!=null&&ranks[key]+steps[key]>4)throw Error((BOOST_NAMES[key]??key)+" is already at its maximum.");
 }
 return steps;
}
export function boostedRank(rank,steps=0){return clamp(rank+steps,0,4);}
export function applyPacket({harmBonus=0,guard=0,track="ph",bypass=0,resistance=0,weakness=0}){const raw=1+clamp(harmBonus,0,4),extra=clamp(weakness,0,3),armor=track==="mh"?0:Math.max(0,guard-clamp(bypass,0,3)),resist=clamp(resistance,0,3),absorbed=Math.min(raw+extra-1,armor+resist);return {raw,absorbed,damage:raw+extra-absorbed,guard,...(resist||extra?{resistance:resist,weakness:extra}:{})}}
export function validateAllocations(allocations,h,used){let sum=0;const seen=new Set();for(const a of allocations){if(seen.has(a.id)||!Number.isInteger(a.bonus)||a.bonus<0||a.bonus>h||(!a.damage&&a.bonus)||(a.bonus&&used.includes(a.id)))throw Error("Illegal Harm allocation.");seen.add(a.id);sum+=a.bonus;}if(sum>h)throw Error("The single Harm bonus cannot be multiplied across targets.");return true}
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
 if(log?.key===key)return {key,attempts:clamp(log.attempts,0,log.extra?3:2),success:!!log.success,...(log.extra?{extra:true}:{})};
 return {key,attempts:0,success:false};
}
export const canHeal=state=>!state.success&&state.attempts<(state.extra?3:2);
// Critical bonuses modify rolls only. Keep legacy helper for consumers; no direct H/V bonus.
export function criticalBudget(base,cap){return clamp(base,0,cap)}
export function validateStarterBonus(items,stats){
 if([...items,...stats].some(n=>!Number.isInteger(n)||n<0)||items.some(n=>n>20)||stats.some(n=>n>25)||[...items,...stats].reduce((a,b)=>a+b,0)>40)throw Error("Allocate at most 40 bonus Marks; up to 20 per chosen skill/power and 25 per stat.");
 return true;
}
export function healingAmount(successes,recovery=0){return successes>0?successes+clamp(recovery,0,2):0}
export function nextHealing(state,success){if(!canHeal(state))throw Error("Recipient already had a successful heal or all allowed healing attempts this challenge.");return {...state,attempts:state.attempts+1,success:!!success}}
export function splitRecovery(n){const first=Math.ceil(n/3),second=Math.ceil((n-first)/2);return [first,second,n-first-second]}
export const REST_AMOUNTS={short:1,night:3,day:6};
