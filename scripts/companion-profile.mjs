import * as SP from "./specialization-points.mjs";
import * as WP from "./weapon-points.mjs";
import * as US from "./unified-skill-rules.mjs";
import * as UR from "./unified-runtime.mjs";
import * as NR from "./next-rules.mjs";
import * as R from "./rules.mjs";
import * as SK from "./skill-system.mjs";
import * as E from "./engine.mjs";
import * as G from "./equipment.mjs";
import * as D from "./defense-rules.mjs";
import * as A from "./abilities.mjs";
import {findMarker} from "./companion-marker.mjs";
export const isBond=i=>i?.type==="ability"&&i.system.kind==="bond";
export const BONDTEXT="An approved pet, familiar or other companion. One active companion shares your actions and reaction; it starts with two skills, one ability, and its own stats, PH, MH and movement. Meaningful use advances the bond and companion.";
export const bondDraft=(name="Companion Bond")=>({name,type:"ability",img:"icons/svg/pawprint.svg",system:{kind:"bond",key:R.slug(name),attributes:"PRE",cost:1,allowed:"",description:BONDTEXT,marks:0,props:R.emptyProps(),companionProfile:{}}});
export const newProfile=(name,kind,skills,power)=>({name,kind,skills:skills.map(x=>({name:x,marks:10,training:{version:1,size:1,quantity:0}})),abilities:[{name:power.name,system:{...power.system,marks:10,props:SK.validStartProps(power.system.props??{},power.system,1)?{...power.system.props}:R.emptyProps()}}],stats:Object.fromEntries(Object.keys(R.STATS).map(k=>[k,0])),ph:{value:7,max:7,marks:0},mh:{value:7,max:7,marks:0},movement:0,movementLog:[],healthLog:{},notes:"",commandSkill:kind==="Familiar"?"Arcana":"Animal Handling"});
export const profile=i=>i?.system?.companionProfile?.name?i.system.companionProfile:null;
const clone=p=>JSON.parse(JSON.stringify(p));
const esc=E.esc,field=E.field,num=E.number;
const input=(name,value,placeholder="")=>'<input name="'+name+'" value="'+esc(value??"")+'" placeholder="'+esc(placeholder)+'" required maxlength="100">';
const dice=(m,kind="skill")=>(kind==="stat"?R.ATTRIBUTE_DICE:R.DICE)[R.rank(m,kind)];
const companionSpec=s=>s?.parent&&!WP.isWeaponSpecialization({type:"specialization",name:s.name,system:s})?{type:"specialization",name:s.name,system:s}:null;
const companionBase=(p,s)=>companionSpec(s)?p.skills.find(x=>x.name===s.parent&&!x.parent):s;
const companionSkillLabel=s=>companionSpec(s)?R.rank(s.marks)+" SP":dice(s.marks);
export function companionCheckPool(p,stat,selected,steps={},specialization=null){
 const base=companionBase(p,selected),rank=R.rank(base?.marks??0),name=base?.name??selected?.parent??"Skill";
 const ad=US.attributeDice(R.rank(p.stats[stat],"stat"),{label:stat,sizeEffort:steps.T??0}),sd=US.skillDice(rank,base?.training,{label:name,sizeEffort:steps.S??0,quantityEffort:steps.N??0});
 const boosted=SP.apply(SP.pointsFor(companionSpec(selected)),ad,sd,specialization,name);
 return [...boosted.attributes,...boosted.skills];
}
const text=(s)=>'<p>'+esc(s)+'</p>';
const careCap=(p,b)=>R.recoveryCap(p.skills.some(s=>s.name===b?.system?.parent&&!SK.BASE_SKILLS.includes(s.name))?R.rank(p.skills.find(s=>s.name===b.system.parent)?.marks??0):0);
const save=async(i,p)=>i.update({"system.companionProfile":p});
const whole=(v,min,max)=>{const n=Number(v);if(String(v??"").trim()===""||!Number.isInteger(n)||n<min||n>max)throw Error("Enter a whole number between "+min+" and "+max+".");return n;};
const ensure=(a,i)=>{E.owned(a);if(!isBond(i))throw Error("Select a Companion Bond ability first.");};
export async function configure(a,i){
 ensure(a,i);if(profile(i))return open(a,i);
 const f=await E.form("Create companion • "+i.name,text("Choose exactly two distinct broad skills and one ability. Selected skills and ability begin at rank 1. Every other base skill is usable at Raw Potential.")+
 field("Companion name",input("name","","e.g. Ash"))+field("Kind",E.select("kind",["Pet","Familiar","Other companion"].map(k=>E.option(k,k))))+
 field("First skill",E.select("skill1",SK.BASE_SKILLS.map(n=>E.option(n,n,n==="Perception"))))+field("Second skill",E.select("skill2",SK.BASE_SKILLS.map(n=>E.option(n,n,n==="Athletics")))),"Design one ability");
 if(!f)return;
 const n=f.name.trim(),skills=[f.skill1?.trim(),f.skill2?.trim()];if(!n||skills.some(x=>!SK.BASE_SKILLS.includes(x))||skills[0].toLowerCase()===skills[1].toLowerCase())throw Error("Enter a name and two different skills.");
 const power=await E.customAbilityDraft(a,{starterSlot:"1 of 1 (companion)",startingRank:1,extraSkills:SK.BASE_SKILLS,excludeBond:true,companionOnly:true});if(!power)return;
 if(power.system.kind==="bond")throw Error("Companions cannot gain another companion.");
 if(power.system.parent&&!SK.BASE_SKILLS.includes(power.system.parent))throw Error("Choose a base skill or leave it blank.");
 if(profile(i))throw Error("This bond already has a companion sheet.");
 const p=newProfile(n,f.kind,skills,power);await save(i,p);
 if(!a.system.activeCompanion&&!E.combatFor(a))await a.update({"system.activeCompanion":i.id,"system.companionScene":E.encounter(a)});
 ui.notifications.info("Companion sheet created. Open it from Companions.");
}
export async function open(a,i){
 ensure(a,i);const original=profile(i);if(!original)return configure(a,i);const p={...original,skills:SK.companionSkillList(original.skills)};
 const attrs=Object.keys(R.STATS).map(k=>field(R.STATS[k]+" · "+dice(p.stats[k],"stat"),num("stat_"+k,p.stats[k],0,900))).join("");
 const skills=p.skills.map((s,j)=>field(s.name+" · "+companionSkillLabel(s),num("skill_"+j,s.marks,0,100))).join("");
 const powers=p.abilities.map((b,j)=>text(b.system.description??"")+field(b.name+" · "+(b.system.rollSkill||b.system.parent||"Assign Skill")+" · "+R.rank(b.system.marks)+" reusable Ability Point(s)",num("power_"+j,b.system.marks,0,100))).join("");
 const health=["ph","mh"].map(k=>field(k.toUpperCase()+" remaining",num(k,p[k].value,0,p[k].max))+field(k.toUpperCase()+" maximum",num(k+"max",p[k].max,1,9999))+field(k.toUpperCase()+" Marks",num(k+"marks",p[k].marks,0,55))).join("");
 const f=await E.form(p.name+" • Companion sheet",text("Round defense: "+(p.defense?.key===E.roundKey(a)?p.defense.name+" · CR "+(p.defense.score==null?"base":p.defense.score+1):"none")+".")+text("Shared actions: "+a.system.action.value+"/"+a.system.action.max+" · Reaction "+a.system.action.reaction+". The companion has no separate turn.")+
 field("Name",input("name",p.name))+field("Command skill",input("commandSkill",p.commandSkill))+field("Notes / movement traits",'<textarea name="notes" rows="3">'+esc(p.notes)+'</textarea>')+
 '<h3>Health & movement</h3><div class="df-grid2">'+health+field("Movement Marks · "+R.speed(R.rank(p.movement,"movement"))+" ft.",num("movement",p.movement,0,55))+'</div><h3>Attributes · cumulative Marks</h3><div class="df-grid2">'+attrs+'</div><h3>Skills</h3>'+skills+'<h3>Abilities</h3>'+powers+
 text("Use Command for actions, Growth to choose upgrades, and Learn for later GM-approved skills or abilities. Editing Marks corrects totals; it does not spend actions."),"Save corrections");
 if(!f)return;
 if(JSON.stringify(profile(i))!==JSON.stringify(original))throw Error("Companion changed; reopen its sheet.");
 const q=clone(p);q.name=f.name.trim();q.commandSkill=f.commandSkill.trim();q.notes=String(f.notes??"");if(!q.name||!q.commandSkill)throw Error("Name and command skill are required.");
 for(const k of Object.keys(R.STATS))q.stats[k]=whole(f["stat_"+k],0,900);
 q.skills.forEach((s,j)=>s.marks=whole(f["skill_"+j],0,100));
 for(const [j,b] of q.abilities.entries()){b.system.marks=whole(f["power_"+j],0,100);if(E.propertyCount(b.system.props)>R.rank(b.system.marks))throw Error("Lower ability Marks only after resetting its upgrades with the GM.");}
 for(const k of ["ph","mh"]){q[k].max=whole(f[k+"max"],1,9999);q[k].value=whole(f[k],0,q[k].max);q[k].marks=whole(f[k+"marks"],0,55);}
 q.movement=whole(f.movement,0,55);await save(i,q);
}
export async function activate(a,i){
 ensure(a,i);if(!profile(i))return configure(a,i);if(a.system.activeCompanion===i.id)return;
 if(E.combatFor(a))throw Error("Choose your active companion before combat.");
 if(a.system.activeCompanion&&a.system.companionScene===E.encounter(a))throw Error("Only one companion per meaningful scene. GM: start a new safe scene.");
 await a.update({"system.activeCompanion":i.id,"system.companionScene":E.encounter(a)});
}
export async function learn(a,i){
 ensure(a,i);const p=profile(i);if(!p)return configure(a,i);
 const f=await E.form("Learn • "+p.name,text("Learn more through play with GM approval; this is not a new starter choice.")+field("Learn",E.select("type",[E.option("skill","Specialization (parent rank 2)"),E.option("ability","Ability")]))+E.check("approved","GM approved this learning",game.user.isGM),"Continue");if(!f)return;if(!game.user.isGM&&!f.approved)throw Error("GM approval is required.");
 const q={...clone(p),skills:SK.companionSkillList(p.skills)};
 if(f.type==="ability"){const b=await E.customAbilityDraft(a,{extraSkills:SK.companionSkillList(p.skills).map(s=>s.name),excludeBond:true,companionOnly:true,existingNames:p.abilities.map(x=>x.name)});if(!b)return;if(b.system.kind==="bond"||q.abilities.some(x=>x.name.toLowerCase()===b.name.toLowerCase()))throw Error("Choose a distinct ability other than a bond.");if(b.system.parent&&!SK.companionSkillList(q.skills).some(s=>s.name===b.system.parent))throw Error("Use one of the companion's skills or leave parent blank.");q.abilities.push({name:b.name,system:b.system});}
 else{await E.loadCatalog();const available=E.catalog.filter(x=>x.type==="specialization"&&!WP.isWeaponSpecialization(x)&&!q.skills.some(s=>s.name===x.name)&&R.rank(q.skills.find(s=>s.name===x.system.parent)?.marks??0)>=2);if(!available.length)throw Error("Train a base skill to rank 2 (30 Marks) to unlock its specializations. All base skills are already available.");const v=await E.form("Learn specialization",field("Specialization",E.select("name",available.map(x=>E.option(x.name,x.name+" • "+x.system.parent)))),"Learn at 0 Specialization Points");if(!v)return;const spec=available.find(x=>x.name===v.name);if(!spec)throw Error("Choose an eligible specialization.");q.skills.push({name:spec.name,parent:spec.system.parent,marks:0});}
 await save(i,q);
}
export async function upgrade(a,i){
 ensure(a,i);const p=profile(i);if(!p)return configure(a,i);
 const choices=p.abilities.flatMap((b,j)=>US.EFFECT_KEYS.filter(k=>R.legalProps({...UR.effects(b.system.props),[k]:(b.system.props[k]??0)+1},{budget:R.rank(b.system.marks),allowed:UR.effectKeys(b.system.allowed),damaging:["physical","mental"].includes(b.system.kind),vCap:careCap(p,b)})).map(k=>E.option("a:"+j+":"+k,b.name+" · "+R.PROPS[k]+" upgrade")));
 for(const [j,sk] of p.skills.entries()){if(companionSpec(sk))continue;const rank=R.rank(sk.marks),t=US.readSkillTraining(rank,sk.training);if(US.pendingSkillChoices(rank,t))for(const pool of NR.skillPools(rank).filter(x=>x.size>=t.size&&x.count>=t.quantity+1))choices.push(E.option("s:"+j+":"+pool.size+":"+pool.count,sk.name+" · "+pool.label));}
 if(!choices.length)throw Error("No earned Skill or ability upgrades.");
 const f=await E.form("Growth • "+p.name,field("Permanent choice",E.select("choice",choices)),"Upgrade");if(!f)return;if(!choices.some(x=>x.value===f.choice))throw Error("Invalid upgrade.");const [type,j,k,count]=f.choice.split(":");const q=clone(p);
 if(type==="s")q.skills[j].training=NR.trainingForPool(R.rank(q.skills[j].marks),Number(k),Number(count));else q.abilities[j].system.props={...UR.effects(q.abilities[j].system.props),[k]:(q.abilities[j].system.props[k]??0)+1};await save(i,q);
}
export async function recordHardship(a,i){
 ensure(a,i);const p=profile(i);if(!p)return configure(a,i);
 const f=await E.form("Companion hardship • "+p.name,field("Track",E.select("track",[E.option("ph","Physical"),E.option("mh","Mental")]))+text("One qualifying hardship attempt per real encounter or challenge. Taking damage alone does not count."),"Record Mark");if(!f)return;
 const q=clone(p),k=f.track,key=E.encounter(a);if(!["ph","mh"].includes(k))throw Error("Invalid track.");if(q.healthLog[k]===key||q[k].marks>=55)throw Error("Already recorded or at maximum.");
 const next=R.gainHealthMark(q[k].marks,q[k]);q[k]={marks:next.marks,max:next.max,value:next.value};q.healthLog[k]=key;await save(i,q);
}
export function advanceProfile(p,{stat=null,skill=null,ability=null,cost=1,meaningful=true,didMove=false,challenge=""}={}){
 const q=clone(p);if(!meaningful)return q;
 if(stat&&Object.hasOwn(q.stats,stat))q.stats[stat]=R.mark(q.stats[stat],1,"stat");
 if(skill!==null&&q.skills[skill]){const s=q.skills[skill];const old=R.rank(s.marks);s.marks=R.mark(s.marks,cost);if(!companionSpec(s))s.training=US.advanceSkillTraining(old,R.rank(s.marks),s.training);if(s.parent){const p=q.skills.find(x=>x.name===s.parent);if(p){const old=R.rank(p.marks);p.marks=R.mark(p.marks,1);p.training=US.advanceSkillTraining(old,R.rank(p.marks),p.training);}}}
 if(ability!==null&&q.abilities[ability]){
  const b=q.abilities[ability];b.system.marks=R.mark(b.system.marks,cost);
  const parent=q.skills.find(s=>s.name===(b.system.rollSkill||b.system.parent));if(parent&&q.skills[skill]!==parent){const old=R.rank(parent.marks);parent.marks=R.mark(parent.marks,cost);if(!companionSpec(parent))parent.training=US.advanceSkillTraining(old,R.rank(parent.marks),parent.training);}
 }
 if(didMove&&!q.movementLog.includes(challenge)){q.movement=R.mark(q.movement,1,"movement");q.movementLog.push(challenge);}
 return q;
}
export async function command(a,i){
 ensure(a,i);const original=profile(i);if(!original)return configure(a,i);const p={...original,skills:SK.companionSkillList(original.skills)};
 if(a.system.activeCompanion!==i.id)throw Error("Activate this companion before the scene.");
 if(p.ph.value<=0||p.mh.value<=0||E.incapacitated(a))throw Error("The owner or companion is incapacitated.");
 const marker=findMarker(a,i),link=marker?E.measureDistance(a,{token:marker}):null;
 const opts=[E.option("move","Stride"),E.option("interact","Interact / routine Assist"),E.option("defend","Basic defense (first free, reaction to change)"),...p.skills.map((s,j)=>E.option("s"+j,"Check · "+s.name+" ("+companionSkillLabel(s)+")")),...p.abilities.map((b,j)=>E.option("a"+j,"Ability · "+b.name+" ("+b.system.cost+" act)"))];
 const f=await E.form("Command • "+p.name,field("Action",E.select("entry",opts))+field("Owner command attribute",E.select("commandStat",Object.entries(R.STATS).map(([k,v])=>E.option(k,v,k==="PRE"))))+field("Owner command skill",E.select("commandSkill",[...new Set([...SK.BASE_SKILLS,...a.items.filter(i=>i.type==="specialization").map(i=>i.name)])].sort().map(n=>E.option(n,n,n===p.commandSkill))))+field("Command CR",num("commandCR",3,1,20))+field("Companion task attribute",E.select("stat",Object.keys(R.STATS).map(k=>E.option(k,R.STATS[k]))))+field("CR (task or opposed)",num("cr",3,1,20))+field("Owner to companion (ft.)",num("link",link??5,0,999))+field("Companion to target (ft.)",num("reach",5,0,999))+[1,2].map(n=>field("Extra action boost "+n,E.select("boost"+n,[E.option("","None"),...Object.entries(R.BOOST_NAMES).filter(([k])=>!["C","P","Q"].includes(k)).map(([k,v])=>E.option(k,v))]))).join("")+(p.skills.some(companionSpec)?E.specializationFields():"")+E.check("engaged","Hostile within 5 ft. of companion",false)+E.check("adjustDice","Remove additional dice")+E.check("meaningful","Genuine challenge (earn Marks)",true)+text("Command first: roll the owner attribute and skill. One paid action covers both the command and the companion task (plus task costs/boosts). A failed command spends the declared actions and earns owner practice, but the companion does not act. A GM resolves target positioning and custom effects. For player attacks, use the defender's current effective CR or ask the GM to set it; the roll reports Harm for the GM to apply."),"Roll / command");
 if(!f)return;if(Number(f.link)>30||Number(f.link)<0)throw Error("Command must start within the 30-ft. link.");
 const mode=String(f.entry),skill=mode.startsWith("s")?Number(mode.slice(1)):null,ability=mode.startsWith("a")?Number(mode.slice(1)):null;
 const b=ability!==null?p.abilities[ability]:null,sk=skill!==null?p.skills[skill]:null;
 if(!b&&!sk&&!["move","interact","defend"].includes(mode))throw Error("Choose a valid action.");
 if(mode==="defend")return defend(a,i,p,!!f.meaningful);
 
 const linked=b?(b.system.rollSkill||b.system.parent):null;if(b&&!linked)throw Error("Assign a governing Skill to the companion ability.");const governing=b?p.skills.find(s=>s.name===linked):sk,baseSkill=companionBase(p,governing);
 const stat=b?.system.attributes??f.stat,boost=[f.boost1,f.boost2].filter(Boolean),normal=b?b.system.baseRange+5*b.system.props.R:5,distance=whole(f.reach,0,999);
 const ranged=!!b&&G.tags(b).includes("ranged"),minimum=b&&!b.system.self&&b.system.kind!=="defense"?Math.max(b.system.cost,distance>G.rangeThreshold(R.rank(baseSkill?.marks??0))?2:1):b?.system.cost??1,cost=minimum+boost.length,reaction=!!b?.system.reaction;
 if((mode==="move"||mode==="interact")&&boost.length)throw Error("Routine actions do not use boosts.");
 if(reaction)throw Error("Companion reaction powers require GM adjudication; normal commands spend actions. The basic defense option uses the shared reaction.");
 let rk,sr,training,props,allowed,steps,effectBoosts,bp,pool;
 if(b||sk){
 if(!Object.hasOwn(R.STATS,stat))throw Error("Choose an attribute.");
 rk=R.rank(p.stats[stat],"stat");sr=R.rank(baseSkill?.marks??0);training=US.readSkillTraining(sr,baseSkill?.training);props=UR.effects(b?.system.props??{});allowed=b?UR.effectKeys(b.system.allowed):"";steps=R.actionBoosts(boost,{minimum,actions:cost,reaction,allowed:["T","S","N",...allowed.split("")],ranks:{T:rk>4?rk-4:rk,S:training.size}});
 effectBoosts=boost.filter(k=>!["T","S","N"].includes(k));
 bp=b?R.amplify(props,effectBoosts,allowed,minimum+effectBoosts.length,minimum,["physical","mental"].includes(b.system.kind),careCap(p,b)):null;
 pool=companionCheckPool(p,stat,governing,steps,E.specializationChoice(f,companionSpec(governing)));
 }
 E.requireAction(a,cost,false);
 const ownerStat=f.commandStat,ownerName=f.commandSkill,commandCR=whole(f.commandCR,1,20);
 if(!Object.hasOwn(R.STATS,ownerStat)||!SK.BASE_SKILLS.includes(ownerName)&&!E.skillItem(a,ownerName,"specialization"))throw Error("Choose a valid owner command skill.");
 const ownerSkill=E.skillItem(a,ownerName)??(a.system.advance?await E.ensureSkill(a,ownerName):null);
 const commandDice=await E.pickDice(E.poolFor(a,ownerStat,ownerSkill),E.penalty(a,ownerStat,["MIG","AGI","END"].includes(ownerStat)?"ph":"mh"),"Owner • command dice");
 if(!commandDice)return;
 const commandTurn=E.currentTurnKey(a),commandRoll=await E.rollPool(commandDice),commandResult=R.evaluate(commandRoll.dice,commandCR);
 await E.spend(a,cost,false,{expectedTurn:commandTurn});
 await E.award(a,ownerStat,i,cost,{meaningful:!!f.meaningful,parents:[ownerName]});
 await E.chat(a,p.name+" • Owner command",E.showDice(commandResult)+text(commandResult.successes?"Command understood. Resolve companion task.":"Command failed; paid actions spent. No companion task or companion Marks."),{},commandRoll.rolls);
 if(!commandResult.successes)return;
 if(mode==="move"||mode==="interact"){
  let q=advanceProfile(p,{meaningful:!!f.meaningful&&a.system.advance,didMove:mode==="move",challenge:E.encounter(a)});
  if(mode==="move"&&marker&&E.combatFor(a))await i.update({"system.companionMove":{key:E.currentTurnKey(a),remaining:R.speed(R.rank(p.movement,"movement"))+(i.system.companionMove?.key===E.currentTurnKey(a)?i.system.companionMove.remaining??0:0)}});
  await save(i,q);
  return E.chat(a,p.name+" • "+mode,text(mode==="move"?"Move "+R.speed(R.rank(p.movement,"movement"))+" ft.":"Routine action; no Marks.")+text(E.actionSummary(a,cost)));
 }
 const mental=["REA","AWA","PRE"].includes(stat),injury=R.injury(p[mental?"mh":"ph"].value,p[mental?"mh":"ph"].max);
 const dice=await E.pickDice(pool,injury,"Companion injury",{optional:!!f.adjustDice});if(!dice)return;
 let cr=whole(f.cr,1,20),target=null,defense=null,ctx=null,attackModifier=0;const attacking=b&&["physical","mental","control"].includes(b.system.kind),item=b?{...b,type:"ability"}:null;
 if(b&&!b.system.self&&b.system.kind!=="defense"){const plan=R.rangePlan({base:b.system.cost,distances:[distance],normal:normal+(bp.R-props.R)*5,ranged,actions:cost,reaction,longRange:G.tags(b).includes("long-range"),quickRange:G.rangeThreshold(sr),engaged:!!f.engaged,pointBlank:G.tags(b).includes("point-blank")});cr+=plan.penalties[0];}
 if(attacking&&game.user.isGM){const ts=E.targetDocs();if(ts.length===1){target=ts[0].actor;ctx=D.attackContext(item,{attackType:distance>5?"Ranged":"Melee"},bp);defense=await E.prepareDefense(target,b.system.kind,ctx);if(!defense)return;const match=D.effectiveDefense(defense.score,defense.state?.choice??(defense.stat?[defense.stat,defense.skillName,defense.item?.type==="ability"?defense.item.id:""]:null),ctx);cr=R.strikeCR(cr,match.score);attackModifier=match.attackModifier-(defense.bonus??0);}}
 const roll=await E.rollPool(dice);const res=R.evaluate(roll.dice,cr,attackModifier,{allowCritical:b?.system.kind!=="defense"});const critical=res.critical;
 let detail=b?.system.kind==="defense"?"Defense roll: "+(R.defenseScore(roll.dice)==null?"no eligible score":"CR "+(R.defenseScore(roll.dice)+1))+". GM records this defense against the companion; one shared reaction spent.":res.successes?"Resolve the agreed effect.":res.minor?"Minor success: story help only.":"No full success.";
 if(attacking&&res.successes&&b.system.kind!=="control"){
  const track=b.system.kind==="mental"?"mh":"ph",harm=1+R.criticalBudget(bp.H,4);
  if(target){const tk=R.slug(target.uuid),bonus=a.system.harmUsed?.[tk]===E.roundKey(a)?0:R.criticalBudget(bp.H,4);const perfect=await E.choosePerfectDefense(target,defense);const packet=R.applyPacket({harmBonus:bonus,guard:target.system.guard.max,track,perfect,...G.typedDefense(target,item)});const ok=await E.confirmation("Companion hit",text("Apply "+packet.damage+" "+G.damageType(item)+" Harm to "+target.name+"?"));if(ok){if(perfect)defense.state=R.spendPerfectDefense(defense.state);await target.update({["system."+track+".value"]:Math.max(0,target.system[track].value-packet.damage)});if(bonus)await a.update({"system.harmUsed":{...a.system.harmUsed,[tk]:E.roundKey(a)}});}detail=G.harmBreakdown(packet,{type:G.damageType(item),track}).replace(/<[^>]+>/g,"");}
  else detail=harm+" "+G.damageType(item)+" "+track.toUpperCase()+" Harm before armor/resistance/weakness. GM resolves the target; only one packet, not per success.";
 }else if(b&&R.healKind(b.system.kind)&&res.successes)detail="Restore "+R.healingAmount(res.successes,R.criticalBudget(bp.V,careCap(p,b)),careCap(p,b))+" health, subject to the normal care limits. GM applies.";
 if(target&&defense)await E.commitDefense(target,defense,!!f.meaningful);
 const q=advanceProfile(p,{stat,skill,ability,cost,meaningful:!!f.meaningful&&a.system.advance});await save(i,q);
 await E.chat(a,p.name+" • "+(b?.name??sk.name),E.showDice(res,{critical:b?.system.kind!=="defense"})+text(detail)+text(E.actionSummary(a,cost,reaction)),{},[...(defense?.rolls??[]),...roll.rolls]);
}
export async function defend(a,i,p,meaningful){
 const defs=D.BASIC_DEFENSES.map(d=>[d.label,d.stat,d.skill,d.specialization]);
 const round=E.roundKey(a),old=p.defense?.key===round?p.defense:null;
 const f=await E.form("Defend • "+p.name,field("Defense",E.select("choice",defs.map(([n,k,sk],j)=>E.option(String(j),n+" · "+k+" + "+sk,old?.name===n))))+text(old?"Spend the shared reaction to reinforce this attack or change defense for the round.":"First attack this round: choose your free defense.")+(p.skills.some(companionSpec)?E.specializationFields():"")+E.check("adjustDice","Remove additional dice"),"Roll defense");if(!f)return;
 const d=defs[Number(f.choice)];if(!d)throw Error("Invalid defense.");if(old)E.requireAction(a,1,true);let [name,stat,skillName,specialty]=d,idx=p.skills.findIndex(x=>x.name.toLowerCase()===specialty.toLowerCase());if(idx<0)idx=p.skills.findIndex(x=>x.name.toLowerCase()===skillName.toLowerCase());
 const selected=p.skills[idx]??p.skills.find(x=>x.name===skillName);const pool=companionCheckPool(p,stat,selected,{},E.specializationChoice(f,companionSpec(selected))),inj=R.injury(p[["MIG","AGI","END"].includes(stat)?"ph":"mh"].value,p[["MIG","AGI","END"].includes(stat)?"ph":"mh"].max),dice=await E.pickDice(pool,inj,"Companion injury",{optional:!!f.adjustDice});if(!dice)return;
 const roll=await E.rollPool(dice);if(old)await E.spend(a,1,true);
 const result=R.defenseScore(roll.dice),q=advanceProfile(p,{stat,skill:idx>=0?idx:null,meaningful:meaningful&&a.system.advance,cost:1});
 if(!old||old.name!==name)q.defense={key:round,name,score:result};else q.defense=old;
 const effective=old?.name===name?Math.max(old.score??0,result??0):result;
 await save(i,q);if(meaningful)await awardBond(a,i,1);
 await E.chat(a,p.name+" • "+name,text("Defense CR "+(effective!=null?effective+1:"base CR")+". "+(old?.name===name?"Reinforced for this attack only.":"New round defense.")+" GM applies the matchup to attack dice only."),{},roll.rolls);
}
async function awardBond(a,i,cost){if(!a.system.advance)return;await E.award(a,null,i,cost,{meaningful:true,parents:[profile(i)?.commandSkill].filter(Boolean)});}
export async function adoptLegacy(a,i){
 E.owned(a);if(i.type!=="companion")throw Error("Choose a legacy profile.");
 if(!await E.confirmation("Convert legacy companion",text("This spends a Companion Bond ability choice. Existing profile is retained as a backup; it cannot be commanded until converted. The new sheet starts with two skills and one ability; old companion Marks become Bond Marks.")))return;
 const name=i.name+" Bond";if(A.hasName(a,name))throw Error("This bond already exists; open it in Companions.");
 const data=bondDraft(name);data.system.marks=i.system.marks;data.system.description+=" Legacy profile: "+i.name+".";
 const [bond]=await a.createEmbeddedDocuments("Item",[data]);await i.update({"system.legacyBondId":bond.id});
 if(a.system.activeCompanion===i.id)await a.update({"system.activeCompanion":"","system.companionScene":""});await configure(a,bond);
}
