import {rank,clamp} from "./rules.mjs";
// Recipe difficulty is a permission gate. Boosts and borrowed dice do not satisfy training.
const metal=/armor|sword|rapier|dagger|axe|hammer|mace|shield|silver coating|knife|poleaxe|smithy|crowbar/i;
const wood=/bow|cart|wood shop|bench|spear|staff|javelin|club|sling|tower|hall|wand/i;
const textile=/cloak|mantle|tent|clothing|blanket|bedroll|pouch/i;
const medicine=/medical|remedy|bandage|nanokit/i;
const alchemy=/potion|antidote|glow paste|grip wax|scent lure|smoke vial|flare|alchemy/i;
const glass=/lens|mirror|spyglass|scanner|glowstone/i;
const spell=/wand|mender mark|trail charm|anchoring band|rune studio|emberglass|cloak of the falling leaf|mirror of forgotten|bracelet of borrowed|veilcutter|traveler.s pocket|whisper seal|ever-dry|sealed coffer|glowstone|echo lens/i;
const tech=/laser|pulse carbine|phase rifle|spectral scanner|gravity boots|nanokit/i;
const medicineSupport=/healing potion|calming potion|antidote|nanokit|medical kit/i;
const cleanRank=x=>clamp(x,0,4);
export function recipePlan(s={}){
 const name=String(s.projectProduct??s.name??"");
 const tier=cleanRank(s.recipeRank),secondary=String(s.parent??"Crafting");
 const custom=s.recipeRequirements;
 if(custom&&typeof custom==="object"&&custom.base&&typeof custom.base==="string"){
  return {tier,base:"Crafting",baseRank:Math.max(tier,cleanRank(custom.baseRank)),specialty:tier>=2?String(custom.specialty??"Artificing"):"",specialtyRank:tier===4?4:Math.max(1,tier-1),support:Array.isArray(custom.support)?custom.support.filter(x=>["Arcana","Technology","Medicine","Religion","Survival"].includes(x?.skill)).map(x=>({skill:x.skill,rank:cleanRank(x.rank)})):[]};
 }
 let specialty=metal.test(name)?"Blacksmithing":wood.test(name)?"Woodcraft":textile.test(name)?"Tailoring":medicine.test(name)?"Medical Equipment":alchemy.test(name)?"Alchemy":glass.test(name)?"Glasswork":"Artificing";
 if(tech.test(name))specialty="Artificing";
 if(/alchemy lab|rune studio|smithy|community hall|small tower/i.test(name))specialty="Artificing";
 const support=new Map();
 if(secondary!=="Crafting"&&["Technology","Arcana","Medicine","Religion","Survival"].includes(secondary))support.set(secondary,Math.max(1,tier));
 if(spell.test(name))support.set("Arcana",Math.max(1,tier));
 if(tech.test(name))support.set("Technology",Math.max(1,tier));
 if(medicineSupport.test(name))support.set("Medicine",Math.max(1,Math.min(2,tier)));
 return {tier,base:"Crafting",baseRank:tier,specialty:tier>=2?specialty:"",specialtyRank:tier===4?4:Math.max(1,tier-1),support:[...support].map(([skill,rank])=>({skill,rank}))};
}
const items=a=>Array.from(a?.items??[]);
export function ownedSkillRank(a,name,type="skill",parent=""){const x=items(a).find(i=>i.type===type&&i.name.toLowerCase()===name.toLowerCase()&&(!parent||i.system.parent===parent));return x?rank(x.system.marks):0;}
export function recipeEligibility(a,s,chosen=null){
 const p=recipePlan(s),missing=[];
 if(ownedSkillRank(a,p.base)<p.baseRank)missing.push(p.base+" rank "+p.baseRank);
 if(p.specialty&&ownedSkillRank(a,p.specialty,"specialization",p.base)<p.specialtyRank)missing.push(p.specialty+" rank "+p.specialtyRank);
 for(const need of p.support)if(ownedSkillRank(a,need.skill)<need.rank)missing.push(need.skill+" rank "+need.rank);
 if(chosen&&(p.specialty?chosen.type!=="specialization"||chosen.name!==p.specialty||chosen.system.parent!==p.base:!(chosen.type==="skill"&&chosen.name===p.base||chosen.type==="specialization"&&chosen.system.parent===p.base)))missing.push("Roll "+(p.specialty||p.base));
 return {plan:p,missing,ok:!missing.length};
}
export function recipeSummary(s){const p=recipePlan(s);return [p.base+" "+p.baseRank,...(p.specialty?[p.specialty+" "+p.specialtyRank]:[]),...p.support.map(x=>x.skill+" "+x.rank)].join(" · ");}
