// Read-only encounter model. Uses the live rules/engine for pools and packets,
// but a deliberately simple, reproducible combat policy rather than Foundry documents.
import * as R from "./rules.mjs";
import * as E from "./engine.mjs";
import * as D from "./defense-rules.mjs";
import * as G from "./equipment.mjs";
import * as T from "./targeting.mjs";
import * as I from "./identity.mjs";
import {START_TIERS,startTier} from "./skill-system.mjs";
const physical=stat=>["MIG","AGI","END"].includes(stat);
const num=(v,f)=>Number.isFinite(Number(v))&&v!==null?Number(v):f;
const strPool=p=>p.map(d=>R.dieLabel(d)).join("+");
const choices=(keys,n)=>n===0?[[]]:keys.flatMap((k,i)=>choices(keys.slice(i),n-1).map(xs=>[k,...xs]));
const gearCrit=d=>d.label==="Equipment d4";
const packets=new WeakMap();
function packet(attack,target,h,successes){
 let map=packets.get(attack);if(!map)packets.set(attack,map=new WeakMap());
 let values=map.get(target);if(!values)map.set(target,values=new Map());
 const bypass=attack.freeBypass||successes>=2&&attack.heavy?2:attack.precise?1:0,key=h+":"+bypass;
 if(!values.has(key))values.set(key,R.applyPacket({harmBonus:h,guard:target.guard,track:attack.track,bypass,...G.typedDefense(target.source,attack.item,attack.weapon)}));
 return values.get(key);
}
export function seededRandom(seed=42){let s=Number(seed)>>>0;return ()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
const roll=(pool,rng)=>pool.map(d=>({...d,value:1+Math.floor(rng()*d.sides)}));
function normalized(raw){
 const source=raw.toObject?.()??structuredClone(raw),s=source.system??={};
 s.stats??={};s.guard??={max:0,armor:"clothing"};s.conditions??={};s.action??={max:source.type==="creature"&&s.creatureRole==="Mob"?2:3,reaction:1};
 for(const tr of ["ph","mh"]){s[tr]??={max:7,value:7};}
 const items=(source.items??[]).map((i,k)=>({...i,id:i._id??i.id??"local-"+k,system:{cost:1,equipped:true,loaded:true,quantity:1,marks:0,allowed:"PQ",tags:"",attributes:"MIG",kind:"utility",skill:"Melee Combat",...i.system,props:{...R.emptyProps(),...i.system?.props}}}));
 for(const i of items)if(i.type==="ability"&&i.system.kind!=="bond"&&source.type==="creature"){const p=i.system.props;i.system.npcTraining=i.system.npcTraining?.version?i.system.npcTraining:{version:1,size:p.P,quantity:p.Q};i.system.rollSkill=i.system.rollSkill||i.system.parent||({mental:"Resolve","heal-ph":"Medicine","heal-mh":"Resolve",physical:"Melee Combat"}[i.system.kind]);}
 items.get=id=>items.find(i=>i.id===id);source.items=items;for(const i of items)Object.defineProperty(i,"parent",{value:source});
 return source;
}
export function tierHero(tierName="Novice",style="melee"){
 const t=startTier(tierName),stat=style==="mental"?"PRE":style==="ranged"?"AGI":"MIG";
 const stats=Object.fromEntries(Object.keys(R.STATS).map(k=>[k,{marks:t.rank===1?(stat===k?25:0):t.statMarks}]));
 const skill=(name,attributes)=>({name,type:"skill",system:{attributes,marks:t.marks}});
 const spec={name:style==="ranged"?"Bows":"Blunt Weapons",type:"specialization",system:{parent:style==="ranged"?"Ranged Combat":"Melee Combat",marks:R.THRESHOLDS.skill[t.rank-1]}};
 const items=[skill("Melee Combat","MIG/AGI"),skill("Ranged Combat","AGI"),skill("Acrobatics","AGI"),skill("Resolve","PRE"),skill("Perception","AWA"),...(t.rank>1?[spec]:[])];
 const power={H:t.rank===4?1:0};
 if(style==="mental")items.push({name:"Mind pulse",type:"ability",system:{attributes:"PRE",cost:1,kind:"mental",damageType:"psychic",rollSkill:"Resolve",allowed:"H",props:power,marks:t.marks}});
 else items.push({name:style==="ranged"?"Shortbow":"Mace",type:"weapon",system:{attributes:stat,kind:"physical",skill:style==="ranged"?"Ranged Combat":"Melee Combat",masterySkill:spec.name,damageType:style==="ranged"?"piercing":"bludgeoning",tags:style==="ranged"?"ranged, long-range":"",baseRange:style==="ranged"?30:5}});
 return {name:t.name+" "+style+" sample",type:"character",system:{stats,startingTier:t.name,ph:{value:t.health,max:t.health},mh:{value:t.health,max:t.health},guard:{max:style==="melee"?1:0,armor:style==="melee"?"light":"clothing"},action:{max:3}},items};
}
export const sampleParty=(tier,n)=>Array.from({length:n},(_,k)=>tierHero(tier,["melee","ranged","mental","melee"][k%4]));
export const TIERS=START_TIERS.map(t=>({name:t.name,health:t.health}));
export function profile(raw,{full=false,boosts=true}={}){
 const a=normalized(raw),s=a.system,notes=new Set(),attacks=[],heals=[];
 for(const i of a.items){
  const x=i.system;if(!["weapon","ability"].includes(i.type)||!G.formAvailable(a,i)||I.traitReason(a,i)||x.exceptional&&s.activeExceptional!==i.id||!x.equipped&&i.type==="weapon")continue;
  if(!["physical","mental","heal-ph","heal-mh"].includes(x.kind)){if(i.type==="ability"&&!["defense","utility"].includes(x.kind))notes.add("Control/support powers not modeled");continue;}
  if(x.reaction||x.self&&!R.healKind(x.kind)){notes.add("Reaction or self-only attack excluded");continue;}
  if(x.area||x.props.A)notes.add("Area powers use an assumed number of clustered targets (set in the builder); actual map placement is not modeled");
  if(G.tags(i).some(t=>["agile","reach","long-range","thrown","point-blank"].includes(t)))notes.add("Positioning, range and agile trait not modeled");
  if(G.tags(i).some(x=>["regeneration"].includes(x))){notes.add("Regeneration excluded");continue;}
  const skill=i.type==="weapon"?E.weaponSkill(a,i):null,eligible=a.items.filter(w=>w.type==="weapon"&&w.system.equipped&&(!w.system.exceptional||s.activeExceptional===w.id));
  const weapon=E.usesWeaponRange(i)?eligible.find(T.isRangedWeapon):G.techniqueMastery(i)==="weapon"?eligible.filter(w=>!T.isRangedWeapon(w)).sort((a1,b1)=>E.weaponH(a,b1)-E.weaponH(a,a1))[0]:null;
  if(E.usesWeaponRange(i)&&!weapon){notes.add("Weapon-bound power without eligible weapon excluded");continue;}
  const base=R.clamp(x.cost,1,3),isHeal=R.healKind(x.kind);
  const tags=G.tags(i),boostKeys=i.type==="weapon"?["T","S","N","H"]:isHeal?["T","S","N","V"]:["T","S","N","H"];
  for(const stat of E.statsFor(x.attributes)){
   for(let n=0;n<=(boosts?3-base:0);n++)for(const extra of choices(boostKeys,n)){
    try{
     const cost=base+n,plan=E.rollBoostPlan(a,i,{stat,skill,boosts:extra,actions:cost,minimum:base,weaponId:weapon?.id??""});
     const pool=E.poolFor(a,stat,i,plan.p,{skill,steps:plan.steps});
     const range=E.rangeProfile(a,i,{weaponId:weapon?.id??"",thrown:false},plan.p);
     const row={name:i.name,item:i,weapon,stat,pool,cost,h:plan.p?.H??E.savedH(a,i),v:plan.p?.V??0,track:x.kind==="mental"||x.kind==="heal-mh"?"mh":"ph",ctx:D.attackContext(i,{attackType:range.ranged?"Ranged":"Melee"},plan.p),reload:tags.includes("reload")||G.tags(weapon).includes("reload"),loaded:(weapon??i).system.loaded!==false,ammo:(weapon??i).id,heavy:tags.includes("heavy")||/bypass|heavy weapon|guard bypass|armor bypass/i.test(x.description??""),precise:tags.includes("precise"),freeBypass:/ignore 2|bypass 2.*free/i.test(x.description??""),self:!!x.self,boost:extra.join("+")};
     if(isHeal)heals.push(row);else attacks.push(row);
    }catch{if(!n)notes.add("Invalid or unsupported attack excluded: "+i.name);}
   }
  }
 }
 const unique=rows=>[...new Map(rows.map(x=>[[x.item.id,x.stat,x.cost,x.h,x.v,x.pool.map(d=>[d.rank,gearCrit(d),R.rpAdjustment(d)]).join(),x.track].join("|"),x])).values()];
 const defenses=E.defenseChoices(a,"physical").filter(d=>d.stat).map(d=>({name:d.label.split(" • ")[0],stat:d.stat,choice:[d.stat,d.name,d.item?.type==="ability"?d.item.id:""],pool:E.defenseDicePool(a,d)}));
 if(!attacks.length)notes.add("No modeled damaging attack");
 if(Object.keys(s.conditions).length)notes.add("Existing conditions not projected (injury from PH/MH is included)");
 if(s.creatureRole==="Solo")notes.add("Solo phases, summons and lair effects must be evaluated separately");
 if(a.items.some(i=>i.type==="companion"))notes.add("Companion commands not modeled; add companion combat profile separately only with a reduced owner budget");
 const init=E.poolFor(a,"AWA",E.skillItem(a,"Perception","skill"));
 const tracks=Object.fromEntries(["ph","mh"].map(k=>{const max=Math.max(1,num(s[k].max,7));return [k,{max,value:full?max:Math.max(0,Math.min(max,num(s[k].value,max)))}]}));
 return {name:a.name,type:a.type,source:a,...tracks,guard:R.clamp(s.guard.max,0,3),armor:s.guard.armor,actions:R.clamp(s.action.max??3,1,3),reaction:s.creatureRole!=="Mob",role:s.creatureRole??"Hero",tier:s.startingTier??s.tier??"Custom",threat:num(s.threat,0),attacks:unique(attacks),heals:unique(heals),defenses,init,notes:[...notes]};
}
export function profileSummary(p){
 const basics=p.attacks.filter(a=>!a.boost);
 return {name:p.name,role:p.role,tier:p.tier,ph:p.ph.value+"/"+p.ph.max,mh:p.mh.value+"/"+p.mh.max,armor:p.guard,actions:p.actions,maxH:Math.max(0,...basics.map(a=>a.h)),attacks:[...new Set(basics.map(a=>a.name+" "+strPool(a.pool)+" H"+a.h+" / "+a.cost+"a"))].slice(0,6).join("; ")||"No modeled attack",notes:p.notes.join("; ")};
}
const alive=x=>x.ph>0&&x.mh>0;
const retainedCache=new WeakMap();
const retained=(x,pool,stat)=>{const tr=physical(stat)?"ph":"mh",n=R.injury(x[tr],x.p[tr].max);
 let map=retainedCache.get(pool);if(!map)retainedCache.set(pool,map=new Map());if(!map.has(n))map.set(n,R.defaultRetain(pool,n).map(i=>pool[i]));return map.get(n);};
const meanScoreCache=new Map();
function meanScore(pool){
 const key=pool.map(d=>[d.rank,R.rpAdjustment(d)]).join();if(meanScoreCache.has(key))return meanScoreCache.get(key);
 let v=-pool.reduce((acc,d)=>acc*Math.max(0,Math.min(1,(-1-R.rpAdjustment(d))/d.sides)),1);for(let k=1;k<=10;k++)v+=1-pool.reduce((acc,d)=>acc*Math.max(0,Math.min(1,(k-1+(-R.rpAdjustment(d)))/d.sides)),1);
 meanScoreCache.set(key,v);return v;
}
// A fast decision heuristic; all actual generated outcomes use R.evaluate,
// including adjusted natural matching-trained-dice criticals and threshold modifiers.
const chanceCache=new Map();
export function exactChance(pool,cr,modifier=0){
 if(pool.reduce((n,d)=>n*d.sides,1)>100000)throw Error("Exact probability check exceeds 100,000 outcomes; use simulation.");
 const key=pool.map(d=>d.rank+":"+Number(gearCrit(d))+":"+R.rpAdjustment(d)).join()+"/"+cr+"/"+modifier;
 if(chanceCache.has(key))return chanceCache.get(key);
 let hit=0,crit=0,total=0;
 function walk(i,dice){if(i===pool.length){const r=R.evaluate(dice,cr,modifier);total++;hit+=Number(r.successes>0);crit+=Number(r.critical);return;}
  for(let v=1;v<=pool[i].sides;v++)walk(i+1,[...dice,{...pool[i],value:v}]);}
 walk(0,[]);const r={hit:hit/total,critical:crit/total,total};if(chanceCache.size<20000)chanceCache.set(key,r);return r;
}
// Count failing outcomes by assigning disjoint subsets of trained dice to each
// natural face. A group is a failure only when face + group size - 1 + mod < CR.
// This is exact, O(10 * 3^n) for the small supported pools; unlike the old
// any-pair heuristic, low-face matches cannot turn impossible checks into hits.
const hitCache=new Map();
export function exactHitChance(pool,cr,mod=0){
 const key=pool.map(d=>d.rank+":"+Number(gearCrit(d))+":"+R.rpAdjustment(d)+":"+d.sides).join()+"/"+cr+"/"+mod;
 if(hitCache.has(key))return hitCache.get(key);
 const trained=pool.filter(d=>d.rank>0&&!gearCrit(d)),other=pool.filter(d=>d.rank===0||gearCrit(d));
 if(trained.length>12)throw Error("Too many trained dice for exact encounter probability.");
 const count=1<<trained.length,full=count-1,bits=new Uint8Array(count);
 for(let i=1;i<count;i++)bits[i]=bits[i>>1]+(i&1);
 let dp=new Float64Array(count);dp[0]=1;
 for(let face=1;face<=10;face++){
  let eligible=0;for(let i=0;i<trained.length;i++)if(trained[i].sides>=face)eligible|=1<<i;
  const next=new Float64Array(count);
  for(let mask=0;mask<count;mask++)if(dp[mask]){
   const available=eligible&~mask;next[mask]+=dp[mask];
   for(let sub=available;sub;sub=(sub-1)&available)if(face+bits[sub]-1+mod<cr)next[mask|sub]+=dp[mask];
  }
  dp=next;
 }
 const total=trained.reduce((n,d)=>n*d.sides,1),otherMiss=other.reduce((a,d)=>a*Math.max(0,Math.min(1,(cr-1-mod+(-R.rpAdjustment(d)))/d.sides)),1);
 const hit=1-otherMiss*dp[full]/total;if(hitCache.size<20000)hitCache.set(key,hit);return hit;
}
function chance(pool,cr,mod=0){return pool.length<=3?exactChance(pool,cr,mod).hit:exactHitChance(pool,cr,mod);}
function bestDefense(x,ctx){
 const key=[x.ph,x.mh,ctx.ranged,ctx.area,ctx.mental,ctx.physical,ctx.weapon,ctx.power,ctx.control].join("|");
 if(x.defOptions.has(key))return x.defOptions.get(key);
 let best=null;for(const d of x.p.defenses){const pool=retained(x,d.pool,d.stat),v=meanScore(pool)+D.matchup(d.choice,ctx).mod;if(!best||v>best.v)best={...d,pool,v};}x.defOptions.set(key,best);return best;
}
function createState(p,side,id){return {p,side,id,ph:p.ph.value,mh:p.mh.value,def:null,defOptions:new Map(),used:new Set(),reaction:p.reaction,heals:{ph:{attempts:0,success:false},mh:{attempts:0,success:false}},loaded:new Set([...p.attacks,...p.heals].filter(a=>!a.reload||a.loaded).map(a=>a.ammo))};}
function selectAttack(x,foes,actions,base,areaTargets){
 let best=null;
 for(const a of x.p.attacks){const reload=a.reload&&!x.loaded.has(a.ammo)?1:0;if(a.cost+reload>actions)continue;
  const pool=retained(x,a.pool,a.stat);
  const choices=[];for(const y of foes){if(!alive(y))continue;const d=y.def??bestDefense(y,a.ctx);const score=d?.score??(d?.pool?Math.round(meanScore(d.pool)):0),mod=d?-D.matchup(d.choice,a.ctx).mod:0;
   // Never look at future rolls. Once defense is public it may guide the next declaration.
   const cr=R.strikeCR(base,score),h=x.used.has(y.id)?0:a.h;
   const damage=packet(a,y.p,h,1).damage,rate=chance(pool,cr,mod);
   const utility=rate*(Math.min(damage,y[a.track])+Math.max(0,damage-y[a.track])*.10+(damage>=y[a.track]?1.1:0))/(a.cost+reload)*(1+0.35*(1-y[a.track]/y.p[a.track].max));
   choices.push({y,h,utility});
  }
  const victims=choices.sort((l,r)=>r.utility-l.utility).slice(0,a.ctx.area?areaTargets:1),utility=victims.reduce((n,v)=>n+v.utility,0);
  if(victims.length&&(!best||utility>best.utility))best={a,pool,reload,victims,utility};
 }
 return best;
}
function healTurn(x,allies,actions,rng,base,stats){
 let best=null;
 for(const a of x.p.heals){if(a.cost>actions||a.reload)continue;
  const pool=retained(x,a.pool,a.stat);
  for(const y of allies){const tr=a.track,missing=y.p[tr].max-y[tr],h=y.heals[tr];
   if(!alive(y)||a.self&&x!==y||!R.canHeal(h)||y[tr]/y.p[tr].max>0.5||missing<2)continue;
   const value=chance(pool,base)*(Math.min(missing,1+a.v))/(a.cost);
   if(!best||value>best.value)best={a,pool,y,tr,value};
  }
 }
 if(!best||best.value===0)return 0;
 const {a,pool,y,tr}=best,r=R.evaluate(roll(pool,rng),base),amount=Math.min(y.p[tr].max-y[tr],R.healingAmount(r.successes,a.v,4));
 y[tr]+=amount;y.heals[tr]=R.nextHealing(y.heals[tr],amount>0);stats.healAttempts++;stats.healSuccesses+=Number(amount>0);return a.cost;
}
function strike(x,decision,rng,base,stats){
 const {a,pool,victims}=decision;
 if(a.reload)x.loaded.delete(a.ammo);
 const raw=roll(pool,rng);stats.attacks++;stats.crits+=Number(R.defenseCritical(raw));
 for(const {y,h} of victims){if(!alive(y))continue;
 if(!y.def){const d=bestDefense(y,a.ctx);
  if(d){const dice=roll(d.pool,rng),score=R.defenseScore(dice);y.def={...d,score,...R.perfectDefenseState(null,dice)};}
  else y.def={choice:null,score:null};
 }
 let score=y.def.score;
 // One reaction: reinforce this first incoming attack only. Round base stays intact.
 if(y.reaction&&y.def.pool){y.reaction=false;const dice=roll(y.def.pool,rng);score=Math.max(score,R.defenseScore(dice));Object.assign(y.def,R.perfectDefenseState(y.def,dice));}
 const cr=R.strikeCR(base,score),mod=-D.matchup(y.def.choice,a.ctx).mod;
 const result=R.evaluate(raw,cr,mod);
 if(!result.successes)continue;
 let damage=packet(a,y.p,h,result.successes).damage;if(R.canPerfectDefense(y.def)){damage=0;y.def=R.spendPerfectDefense(y.def);}
 y[a.track]=Math.max(0,y[a.track]-damage);if(h)x.used.add(y.id);
 }
}
export function fight(heroes,enemies,options,rng){
 const states=[...heroes.map((p,i)=>createState(p,"hero","h"+i)),...enemies.map((p,i)=>createState(p,"enemy","e"+i))];
 const sides={hero:states.filter(x=>x.side==="hero"),enemy:states.filter(x=>x.side==="enemy")};
 const order=states.map(x=>{const faces=alive(x)?roll(retained(x,x.p.init,"AWA"),rng).map(R.dieFace).sort((a,b)=>b-a):[];return {x,best:faces[0]??-1,second:faces[1]??0,lot:rng()};}).sort((a,b)=>b.best-a.best||b.second-a.second||b.lot-a.lot);
 const stats={attacks:0,crits:0,healAttempts:0,healSuccesses:0},base=options.baseCR??3,maxRounds=options.maxRounds??20;let round=0;
 for(;round<maxRounds&&sides.hero.some(alive)&&sides.enemy.some(alive);){
  round++;
  for(const x of states){x.def=null;x.used.clear();x.reaction=x.p.reaction;}
  for(const {x} of order){if(!alive(x))continue;const foes=sides[x.side==="hero"?"enemy":"hero"];if(!foes.some(alive))break;
   let actions=Math.max(0,x.p.actions-(x.side==="hero"?(options.heroTax??0):(options.enemyTax??0)));
   if(options.healing)actions-=healTurn(x,sides[x.side],actions,rng,3,stats);
   while(actions>0&&alive(x)&&foes.some(alive)){
    const d=selectAttack(x,foes,actions,base,options.areaTargets??2);if(!d)break;
    if(d.reload)x.loaded.add(d.a.ammo);
    actions-=d.a.cost+d.reload;strike(x,d,rng,base,stats);
   }
  }
 }
 const heroDown=sides.hero.filter(x=>!alive(x)).length,enemyDown=sides.enemy.filter(x=>!alive(x)).length;
 return {winner:heroDown===heroes.length?"enemy":enemyDown===enemies.length?"hero":"timeout",rounds:round,heroDown,enemyDown,...stats,final:states.map(x=>({id:x.id,ph:x.ph,mh:x.mh,heals:x.heals}))};
}
export function rate(r){
 if(r.timeout>=.10)return "Unresolved";
 if(r.loss>=.30||r.meanDown>=.50)return "Extreme";
 if(r.loss>=.10||r.anyDown>=.70)return "Dangerous";
 if(r.loss>=.03||r.anyDown>=.35)return "Challenging";
 if(r.loss>=.01||r.anyDown>=.10)return "Moderate";
 return "Low risk";
}
export function interval(success,n){const p=success/n,z=1.96,den=1+z*z/n,mid=(p+z*z/(2*n))/den,half=z*Math.sqrt((p*(1-p)+z*z/(4*n))/n)/den;return [Math.max(0,mid-half),Math.min(1,mid+half)];}
export function makeSimulation(heroes,enemies,options={}){
 if(!heroes.length||!enemies.length||heroes.length>12||enemies.length>24)throw Error("Choose 1–12 heroes and 1–24 enemies.");
 if(!heroes.some(p=>p.attacks.length)||!enemies.some(p=>p.attacks.length))throw Error("Each side needs at least one modeled damaging attack.");
 const opts={...options,baseCR:R.clamp(options.baseCR??3,1,10),maxRounds:R.clamp(options.maxRounds??20,1,30),heroTax:R.clamp(options.heroTax??0,0,2),enemyTax:R.clamp(options.enemyTax??0,0,2),areaTargets:R.clamp(options.areaTargets??2,1,24)};
 const n=R.clamp(options.trials??1000,1,10000),seed=Number(options.seed??42)>>>0,rng=seededRandom(seed),tot={n:0,hero:0,enemy:0,timeout:0,down:0,any:0,rounds:0,attacks:0,crits:0};
 return {n,step(count=50){for(let i=0;i<count&&tot.n<n;i++){
  const f=fight(heroes,enemies,opts,rng);tot.n++;tot[f.winner]++;tot.down+=f.heroDown;tot.any+=Number(f.heroDown>0);tot.rounds+=f.rounds;tot.attacks+=f.attacks;tot.crits+=f.crits;
 }return tot.n;},result(){const k=tot.n;if(!k)throw Error("No completed trials.");
  const r={trials:k,seed,win:tot.hero/k,loss:tot.enemy/k,timeout:tot.timeout/k,anyDown:tot.any/k,meanDown:tot.down/(k*heroes.length),rounds:tot.rounds/k,critical:tot.attacks?tot.crits/tot.attacks:0,lossCI:interval(tot.enemy,k),downCI:interval(tot.any,k),actions:{heroes:heroes.reduce((n,p)=>n+Math.max(0,p.actions-opts.heroTax),0),enemies:enemies.reduce((n,p)=>n+Math.max(0,p.actions-opts.enemyTax),0)},threat:enemies.reduce((n,p)=>n+p.threat,0),areaTargets:opts.areaTargets};
  return {...r,rating:rate(r)};
 }};
}
export function simulate(heroes,enemies,options){const sim=makeSimulation(heroes,enemies,options);sim.step(sim.n);return sim.result();}
