// Pure boss source generator. No document writes, no Foundry globals.
// A preset is a starting point for the actual encounter simulator, not a guarantee.
import * as R from "./rules.mjs";
import {BASIC_DEFENSES} from "./defense-rules.mjs";
import {DAMAGE_TYPES} from "./equipment.mjs";
export const BOSS_TIERS=[
 {name:"Novice",ph:12,mh:9,armor:0,attribute:1,training:1,defenseRank:1,harm:1,threat:5},
 {name:"Beginner",ph:16,mh:12,armor:1,attribute:2,training:2,defenseRank:1,harm:1,threat:8},
 {name:"Seasoned",ph:22,mh:16,armor:1,attribute:3,training:2,defenseRank:2,harm:2,threat:11},
 {name:"Veteran",ph:28,mh:21,armor:2,attribute:3,training:3,defenseRank:3,harm:2,threat:14},
 {name:"Advanced Veteran",ph:33,mh:25,armor:2,attribute:4,training:4,defenseRank:3,harm:3,threat:17}
];
export const BOSS_ART=[["hill-giant","Giant"],["ancient-dragon","Dragon"],["iron-golem","Construct"],["lich","Undead mage"],["vampire","Predator"],["chimera","Beast"],["sea-serpent","Sea creature"]];
export const BOSS_MECHANICS=[
 {key:"blast",name:"Telegraphed blast",telegraph:"The marked zone glows. Show the threatened squares at the start of the boss turn.",effect:"Reserve one boss action to prepare. At the start of its next turn, spend an action to resolve a fitting existing attack against targets still in the marked area; allocate dice per target.",counter:"Move out of the marked zone, take cover if it blocks the attack, or interact with the emitter. Cancel the blast if the emitter is disabled.",objective:"Disable the emitter: 3 full successes on relevant CR 3 checks, one action per attempt."},
 {key:"shield",name:"Shield nodes",telegraph:"Power visibly flows from two exposed nodes.",effect:"While any node is active, the boss may reserve an action to renew the shield's narrative protection. Do not increase Armor beyond 3; use the normal damage rules.",counter:"Attack or disable the nodes. Two full successes total per node at CR 3; creative solutions welcome.",objective:"Disable both nodes, then stop the boss or negotiate surrender."},
 {key:"lair",name:"Lair pressure",telegraph:"Mark the floor or sound a warning one round before the hazard.",effect:"Use one boss action to trigger one hazard check (CR 3); on failure apply 1 matching Harm, not another unrestricted boss turn.",counter:"Use cover, move out or use a fitting skill to shut off the hazard.",objective:"Earn 3 full successes to shut down the hazard; each check costs one action."},
 {key:"summon",name:"Reinforcement wave",telegraph:"A reinforcement gate opens and enemies are visible before they arrive.",effect:"Reserve one boss action for the signal. At most one preplanned wave arrives next round; use separate Mob actors with their own turns. Simulate them separately.",counter:"Close the gate or block the route before the next round. Do not spawn unlimited foes.",objective:"Close the gate with 3 full successes and defeat or drive off the boss."},
 {key:"escape",name:"Countdown / escape",telegraph:"Show a three-segment clock. Explain what happens when it fills.",effect:"Advance one clock step after each full round unless the party stops it. The boss must use an action to actively interfere.",counter:"Spend one action on a relevant CR 3 check; two full successes stop one clock step or resolve an agreed obstacle.",objective:"Reach safety, rescue the objective or stop the countdown. Defeating the boss is optional."}
];
const tx=(v,max=500)=>String(v??"").trim().slice(0,max);
function integer(v,min,max,label){const n=Number(v);if(v===""||!Number.isInteger(n)||n<min||n>max)throw Error(label+" must be "+min+"–"+max+".");return n;}
const pick=(value,keys,label)=>{if(!keys.includes(value))throw Error("Choose a valid "+label+".");return value;};
export function bossDefaults(tier="Novice",mechanic="blast"){
 const t=BOSS_TIERS.find(x=>x.name===tier)??BOSS_TIERS[0],m=BOSS_MECHANICS.find(x=>x.key===mechanic)??BOSS_MECHANICS[0];
 return {...t,tier:t.name,name:"The Warden",art:"hill-giant",stat:"MIG",defense:"brace",attack:"Crushing strike",kind:"physical",damageType:"bludgeoning",cost:1,range:5,ranged:false,secondary:true,attack2:"Dread command",kind2:"mental",damageType2:"psychic",stat2:"PRE",cost2:2,harm2:Math.max(0,t.harm-1),range2:20,ranged2:true,mechanic:m.key,telegraph:m.telegraph,effect:m.effect,counter:m.counter,objective:m.objective,phase:50,phaseText:"The boss changes position or tactic; repeat the warning before using a new attack.",retreat:"When defeated or the objective is solved, the boss flees, yields or is disabled.",partySize:4,partyMode:"sample",heroTax:1,bossTax:1,trials:500,seed:71247};
}
export function bossSource(f){
 const name=tx(f.name,80);if(!name)throw Error("Enter a boss name.");
 const tier=pick(f.tier,BOSS_TIERS.map(x=>x.name),"tier"),art=pick(f.art,BOSS_ART.map(x=>x[0]),"portrait"),stat=pick(f.stat,Object.keys(R.STATS),"attack attribute");
 const d=BASIC_DEFENSES.find(x=>x.key===f.defense);if(!d)throw Error("Choose a defense.");
 const ph=integer(f.ph,1,99,"PH"),mh=integer(f.mh,1,99,"MH"),armor=integer(f.armor,0,3,"Armor"),ar=integer(f.attribute,0,4,"Attribute rank"),training=integer(f.training,0,4,"Attack rank"),dr=integer(f.defenseRank,0,4,"Defense rank"),phase=integer(f.phase,1,99,"Phase threshold");
 pick(f.mechanic,BOSS_MECHANICS.map(m=>m.key),"mechanic");const m=BOSS_MECHANICS.find(m=>m.key===f.mechanic);
 const stats=Object.fromEntries(Object.keys(R.STATS).map(k=>[k,{marks:R.THRESHOLDS.stat[0]}]));
 stats[stat].marks=R.THRESHOLDS.stat[ar];stats[d.stat].marks=Math.max(stats[d.stat].marks,R.THRESHOLDS.stat[dr]);
 const skill={name:d.skill,type:"skill",system:{marks:R.THRESHOLDS.skill[dr],attributes:d.stat,description:"Preferred defense training."}};
 const attack=(suffix="")=>{
  const at=tx(f["attack"+suffix],80);if(!at)throw Error("Enter attack name.");
  const k=pick(f["kind"+suffix],["physical","mental"],"damage track"),dt=pick(f["damageType"+suffix],Object.keys(DAMAGE_TYPES),"damage type"),s=suffix?pick(f.stat2,Object.keys(R.STATS),"secondary attribute"):stat;
  if(suffix)stats[s].marks=Math.max(stats[s].marks,R.THRESHOLDS.stat[ar]);
  const range=integer(f["range"+suffix],0,500,"Range");
  return {name:at,type:"weapon",system:{creatureBasic:true,kind:k,damageType:dt,attributes:s,weaponType:at,marks:R.THRESHOLDS.skill[training],fixedH:integer(f["harm"+suffix],0,4,"Harm"),cost:integer(f["cost"+suffix],1,3,"Action cost"),baseRange:range,tags:f["ranged"+suffix]?"ranged":"",description:"Boss basic attack. Use normal success allocation and Harm limits."}};
 };
 const items=[skill,attack(),...(f.secondary?[attack("2")]:[])];
 const fields=[["Mechanic",m.name],["Warning",tx(f.telegraph)],["Effect / cost",tx(f.effect)],["Counterplay",tx(f.counter)],["Objective",tx(f.objective)],["Phase at "+phase+"% PH",tx(f.phaseText)],["End / retreat",tx(f.retreat)]];
 if(fields.some(([,v])=>!v))throw Error("Complete warning, effect, counterplay, objective, phase and retreat.");
 const notes=fields.map(([k,v])=>k+": "+v).join("\n\n");
 return {name,type:"creature",img:"systems/deedforged/assets/creatures/portraits/"+art+".webp",prototypeToken:{actorLink:false,texture:{src:"systems/deedforged/assets/creatures/tokens/"+art+".webp"}},system:{tier,creatureRole:"Solo",threat:integer(f.threat,0,99,"Threat"),advance:false,ph:{value:ph,max:ph},mh:{value:mh,max:mh},guard:{value:armor,max:armor,armor:"natural"},stats,action:{value:3,max:3,reaction:1},defense:d.label+" · "+d.stat+" + "+R.DICE[dr]+" "+d.skill,bossMechanics:notes,behavior:tx(f.retreat),traits:"Boss: "+m.name,hook:tx(f.objective)},items};
}
