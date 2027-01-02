import {requirementText} from "./mechanical-tags.mjs";
// Read-only rules cards. Derive numbers from the same engine used to resolve rolls.
import * as R from "./rules.mjs";
import * as E from "./engine.mjs";
import * as G from "./equipment.mjs";
import * as D from "./defense-rules.mjs";
import * as T from "./targeting.mjs";
import * as U from "./ux-policy.mjs";
import * as UR from "./unified-runtime.mjs";
import * as US from "./unified-skill-rules.mjs";
const esc=E.esc, names=Object.keys(R.STATS);
const labelType={skill:"Skill",specialization:"Specialization",ability:"Power / ability",weapon:"Weapon",armor:"Armor",gear:"Gear",mode:"Movement mode",companion:"Companion",project:"Crafting project"};
const kinds={physical:"Physical attack",mental:"Mental attack",control:"Control attack",defense:"Defense",utility:"Utility / task", "heal-ph":"Physical healing","heal-mh":"Mental healing",stabilize:"Legacy care (retired)",cleanse:"Cleanse"};
const stats=s=>String(s.attributes??"").split(/[^A-Z]+/).filter(k=>names.includes(k));
const rows=(values)=>values.filter(([k,v])=>v!==undefined&&v!==null&&v!=="");
const plain=s=>esc(s).replace(/\n/g,"<br>");
const list=(a)=>Array.from(a??[]);
const statDice=(a,s)=>stats(s).map(k=>k+" "+R.armorAgilityDice(US.attributeDice(E.actorRank(a,k)),k,a.system.guard?.armor).map(R.dieLabel).join(" + ")).join(" / ")||"Choose a fitting attribute";
const ratingText=(values)=>Object.entries(values??{}).filter(([,v])=>Number(v)>0).map(([key,v])=>(G.DAMAGE_TYPES[key]??G.MATERIAL_TYPES[key]??key)+" "+v).join(", ")||"None";
export const attackMatchups=(item,mode,p=item?.system?.props)=>[...D.BASIC_DEFENSES,D.SHIELD_DEFENSE].map(d=>({...d,defenseName:d.label,...D.matchup([d.stat,d.specialization,""],D.attackContext(item,{attackType:mode},p))}));
function attackModes(actor,i){
 const s=i.system,p=i.type==="ability"?s.props:null,normal=(s.baseRange??5)+5*(p?.R??0);
 let baseMode,baseRange=normal;
 if(E.usesWeaponRange(i)){
  const w=list(actor.items).filter(x=>x.type==="weapon"&&x.system.equipped&&T.isRangedWeapon(x))[0];
  baseRange=w?(w.system.baseRange??5)+5*(p?.R??0):null;
  baseMode="Ranged";
 }else{
  // rangeProfile covers both equipped gear and creature natural attacks.
  try{const p2=E.rangeProfile(actor,i,{thrown:false,weaponId:""},p);baseMode=T.attackLabel({item:i,ranged:p2.ranged,normal:p2.normal});baseRange=p2.normal;}
  catch{baseMode=T.isRangedWeapon(i)||T.hasTag(i,"ranged")?"Ranged":normal>5?"Reach melee":"Melee";}
 }
 const modes=[{name:baseMode,range:baseRange,matchups:attackMatchups(i,baseMode,p)}];
 if(i.type==="weapon"&&s.thrownRange>0)modes.push({name:"Thrown (ranged)",range:s.thrownRange,matchups:attackMatchups(i,"Thrown (ranged)",p)});
 return modes;
}
export function entryDetails(a,i){
 const s=i.system??{},type=i.type,attack=(type==="weapon"||type==="ability")&&["physical","mental","control"].includes(s.kind),damage=["physical","mental"].includes(s.kind)&&attack;
 const description=s.description||E.catalog.find(x=>x.type===i.type&&x.name===(s.catalog||i.name))?.system?.description||"";
 const rank=E.itemRank(i),p=s.props??R.emptyProps(),tagList=G.traitBadges(i),blocks=[],basics=[["Type",labelType[type]??type],["Effect",type==="ability"||type==="weapon"?kinds[s.kind]??s.kind:null]];
 const add=(title,text,tone="neutral")=>blocks.push({title,text,tone});
 if(["skill","specialization","ability","companion"].includes(type))basics.push(["Rank",rank+" · "+R.RANKS[rank]],["Marks",(s.marks??0)+" / 100"]);
 if(["skill","specialization","ability","weapon"].includes(type))basics.push(["Attributes",statDice(a,s)]);
 if(type==="skill"||type==="specialization"){
  basics.push(E.isWeaponSpecialization(i)?["Weapon Points",rank+" reusable"]:type==="specialization"?["Specialization Points",rank+" reusable"]:["Skill dice",US.skillDice(rank,s.training).map(d=>R.DICE[d.rank]).join(" + ")],["Parent skill",typeof s.parent==="string"&&!s.parent.includes("[object Object]")?s.parent:""],["Cost","Usually 1 action"]);
  add("How to roll","Choose a fitting Attribute and roll its dice plus the governing Skill pool. A nonweapon specialization keeps the parent Skill pool and adds one reusable Specialization Point per rank. Spend points to step up all Skill dice or add a Skill die; the Attribute die cannot receive Specialization Points. Choose one specialization per check; points refresh each use. Weapon specializations instead provide reusable effects; attack with broad Melee Combat or Ranged Combat. Count dice meeting CR, applying natural trained matching and Critical Boosts. RP is d4−1 and cannot match. Extra actions buy eligible Effort; meaningful use earns Marks.","skill");
  if(type==="specialization"&&!E.isWeaponSpecialization(i))add("Specialization Points","Use the parent Skill dice and spend points on S or N only, never the Attribute die. Dice cannot exceed d10; up to six Skill dice after Effort and points. Points do not cost actions or replace Marks.","skill");
  if(E.isWeaponSpecialization(i))add("Weapon Points","Choose up to one reusable point per rank for legal effects each attack: Harm, range/reach, sweep/scatter or explicitly eligible restraint duration. No separate dice. The weapon itself never earns Marks.","attack");
 }
 if(type==="ability"||type==="weapon"){
  const modes=attack?attackModes(a,i):[];
  basics.push(["Actions",s.kind==="defense"?"Free first defense / 1 reaction to reinforce or switch":s.reaction?"1 reaction":(s.cost??1)+" action(s)"]);
  if(type==="ability"){
   basics.push(["Required trait",requirementText(i)],["Governing Skill",UR.linkedName(i,E.abilitySkillMap)||"Assign Skill"],["Ability Points",E.abilityPoints(a,i)+" reusable"],["Saved preset",U.propertySummary(UR.effects(p))],["Allowed upgrades",String(E.effectiveAllowed(i)).split("").map(k=>R.PROPS[k]).filter(Boolean).join(", ")||"None"]);
  }else{
   const skill=E.weaponSkill(a,i,false);
   basics.push(["Attack dice",(()=>{const st=UR.skillState(a,i,skill,E.abilitySkillMap);return US.skillDice(st.rank,st.training).map(d=>R.DICE[d.rank]).join(" + ")})()],["Weapon Points",s.creatureBasic?"Fixed":E.weaponPoints(a,i)+" reusable"],["Legal effects",E.weaponEffectProperties(i)],["Skill / mastery",s.creatureBasic?"Fixed natural attack":(skill?.name??s.skill??"Untrained")+" / "+(G.specializationName(i)||"No matching specialty")]);
  }
  if(damage)basics.push(["Harm","Up to "+(1+E.savedH(a,i))+" "+(G.DAMAGE_TYPES[G.damageType(i)]??G.damageType(i))+" ("+(s.kind==="mental"?"MH":"PH")+") before reduction"]);
  basics.push(["Range",s.self?"Self":modes.length?modes.map(x=>x.name+" "+(x.range==null?"(equip weapon)":x.range+" ft.")).join(" / "):((s.baseRange??5)+5*(p.R??0))+" ft."],["Targets / area",s.area||p.A?"Area: attacks share one roll, evaluated against each target; support divides dice.":type==="weapon"&&E.weaponEffectProperties(i).includes("Sweep")?"One target; eligible sweep/scatter allocation may add squares":"One target"],["Form",s.formOnly]);
  if(attack){
   if(type==="weapon")basics.push(["Quantity",s.quantity??1],["Equipped",s.equipped?"Yes":"No"],["Price",(s.price??0)+" coins"],["Loaded",T.hasTag(i,"reload")?(s.loaded?"Yes":"No"):null]);
   add("How to resolve","Choose a target, then roll the listed attribute plus the "+(type==="weapon"?"broad combat Skill or fixed creature attack pool":"governing Skill pool")+". The round defense sets the CR floor (highest rolled face + 1 (defender wins ties); matchup adjusts attack faces only). Meet or beat the final CR with each die. "+(damage?"Spend 1 success to buy one Harm packet; unused successes can buy legal effects. No extra Harm on a Minor Success. ":"Spend successes on a legal control effect; this power does not buy a Harm packet. ")+(s.area||p.A?"Roll once for an area attack, and resolve each target separately; support instead divides dice. ":"")+"The range and action cost are checked automatically; extra actions can boost eligible properties.","attack");
   if(damage)add("Automatic Harm","The system adds the largest matching weakness, subtracts armor for PH and the largest matching resistance, and keeps at least 1 Harm on a damaging hit. Material traits such as silvered also match. Mental Armor Reduction applies to MH. Select legal success effects in the roll window; no separate damage die is rolled.","harm");
   return {basics:rows(basics),blocks,description,traits:tagList,modes,defense:null};
  }
  if(s.kind==="defense")add("How to defend","Choose this power in the defense window. Roll the listed Attribute plus the governing Skill pool. Highest rolled face is the base score for this round. It has no basic-defense matchup unless the GM grants a specific rule. On later incoming attacks, keep the base for free or spend one reaction to reinforce or switch.","defense");
  else if(R.healKind(s.kind))add("How to heal","Roll against the task CR. On at least one success, restore successes + Recovery (V), limited by missing health. Share the V bonus across recipients (cap 2 base, 3 linked specialty, 4 mastery). One successful heal per recipient per track per challenge; retry failed checks while actions and supplies allow. Healing costs at least 2 actions.","skill");
  else if(R.supportKind(s.kind))add("How to use","Roll against the task CR. On a success, apply the listed recovery or condition effect. No opposed defense or Harm packet.","skill");
  else if(s.kind==="utility")add("How to use","Describe the action and choose the task CR. Roll the Attribute and governing Skill pool. A success allows the stated effect; a Minor Success never grants damaging Harm. Apply narrative effects with the GM.","skill");
 }
 if(type==="armor"){basics.push(["Armor",s.guard??0],["Equipped",s.equipped?"Yes":"No"]);add("How armor works","Equipped armor reduces every PH Harm packet by its rating; it is not spent. It never reduces MH. Armor and resistance reduce a damaging hit to at least 1 Harm. Medium and heavy armor step down one Agility Attribute die (the smaller when two are rolled, only one if tied): d10 → d8 → d6 → d4 → RP (d4−1). An already-RP Agility die rolls d4−2. Skill and equipment dice and permanent ranks are unchanged. Heavy armor also reduces ground movement by 5 ft (minimum 5 ft).","harm");}
 if(type==="gear"||type==="armor"||type==="weapon"){
  basics.push(["Quantity",s.quantity??1],["Price",(s.price??0)+" coins"],["Equipped",s.equipped?"Yes":"No"],["Exceptional",s.exceptional?(a.system.activeExceptional===i.id?"Selected":"Not selected"):null]);
  if(type==="gear"){
   basics.push(["Use",s.itemUse||"passive"],["Action cost",s.itemUse&&s.itemUse!=="passive"?(s.cost??1)+" action(s)":null],["Charges",s.itemUse&&s.itemUse!=="passive"?s.itemUses:null],["Matching skill",s.gearSkill],["Matching attribute",s.gearStat],["Gear resistance",ratingText(s.gearResist)],["Item effect",s.itemEffect]);
   add("How to use","Equip gear that applies to a check. An eligible passive tool steps up one matching skill or attribute die; the rank does not change. For an activated or consumable item, use its button and follow its listed charges, action cost and effect. If it has no automated trait, the GM resolves its written effect.","skill");
  }
  if(s.exceptional)add("Exceptional item","Select this item before using its exceptional feature. Follow its printed limits; item powers do not earn gear Marks.","defense");
 }
 if(type==="mode"){basics.push(["Speed",R.speed(R.rank(s.modeMarks,"movement"))+" ft. per Stride"],["Marks",s.modeMarks??0]);add("How to move","Use this mode instead of ground movement when the creature can use it. A Stride costs one action. Do not add movement speeds together.","skill");}
 if(type==="companion")basics.push(["Vitality",(s.vit??0)+" / "+(s.vitMax??0)],["Command",s.commandSkill],["Movement",s.modeText],["Learned tricks",s.learnedTricks]);
 if(type==="project")basics.push(["Recipe CR",s.recipeCR],["Work period",s.workHours+" hours"],["Materials",s.materialCost+" coins"],["Progress",s.projectPoints+" / "+s.recipeGoal]);
 if(type==="companion")add("How to command","Only the active companion acts, using its owner's actions and reaction. Roll its command check as shown; the companion and command skill gain Marks on meaningful uses.","skill");
 if(type==="project")add("How to craft","Pay materials, take the listed work period, then roll the recipe check. Track success points toward the project goal.","skill");
 const defense=D.BASIC_DEFENSES.find(d=>type==="skill"&&i.name===d.skill);
 return {basics:rows(basics),blocks,description,traits:tagList,modes:[],defense};
}
export function detailMarkup(a,i){
 const d=entryDetails(a,i);
 const section=(title,text,tone)=>'<section class="df-info-section df-info-'+tone+'"><h3>'+esc(title)+'</h3><p>'+plain(text)+'</p></section>';
 const cells=d.basics.map(([k,v])=>'<div><span>'+esc(k)+'</span><strong>'+esc(v)+'</strong></div>').join("");
 const match=d.modes.map(m=>'<section class="df-info-section df-info-defense"><h3>Against the six defenses + equipped Shield Block — '+esc(m.name)+'</h3><p>The defense score stays fixed. The modifier changes each attack die for this strike only.</p><div class="df-match-grid">'+m.matchups.map(x=>'<div class="df-match '+(x.mod>0?"df-match-plus":x.mod<0?"df-match-minus":"df-match-neutral")+'"><b>'+esc(x.defenseName||x.key)+'</b><span>'+(x.mod>0?"Attack dice −1 · harder":x.mod<0?"Attack dice +1 · easier":"No modifier")+'</span></div>').join("")+'</div><small>Boosts and actual area or weapon mode may change this matchup; the roll uses the actual attack.</small></section>').join("");
 const defense=d.defense?section("Defense use: "+d.defense.label,"Roll "+d.defense.stat+" + "+d.defense.skill+". Advantage +1 against "+d.defense.advantage+". Disadvantage −2 against "+d.defense.disadvantage+".","defense"):"";
 return '<article class="df-entry-info"><div class="df-info-basics">'+cells+'</div>'+section("Description",d.description||"No custom description has been added. Use the rules below and ask the GM before adding effects.","description")+d.blocks.map(b=>section(b.title,b.text,b.tone)).join("")+defense+match+(d.traits.length?'<section class="df-info-section df-info-traits"><h3>Traits and limits</h3>'+d.traits.map(t=>'<p><b>'+esc(t.label)+':</b> '+esc(t.description)+'</p>').join("")+'</section>':"")+'</article>';
}
export async function openEntryDetails(actor,item){
 if(!item)throw Error("This entry is no longer on the sheet.");
 return E.form("Details • "+item.name,detailMarkup(actor,item),"Close");
}
