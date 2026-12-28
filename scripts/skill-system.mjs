import * as R from "./rules.mjs";
export const BASE_SKILLS=["Acrobatics","Animal Handling","Arcana","Athletics","Crafting","Deception","Insight","Intimidation","Investigation","Leadership","Lore","Medicine","Melee Combat","Perception","Performance","Persuasion","Piloting","Ranged Combat","Religion","Resolve","Stamina","Stealth","Survival","Technology","Thievery"];
export const LEGACY_PARENT={"Unarmed Combat":"Melee Combat",Engineering:"Technology",Computing:"Technology",Navigation:"Survival",Etiquette:"Persuasion",Commerce:"Persuasion",Xenology:"Lore"};
export const DEFENSE_SPECIALIZATIONS={Dodge:"Acrobatics",Parry:"Melee Combat",Brace:"Stamina",Counter:"Investigation","Read Intent":"Insight",Defy:"Resolve","Shield Block":"Melee Combat"};
export const START_TIERS=[{name:"Novice",rank:1},{name:"Beginner",rank:2},{name:"Seasoned",rank:3},{name:"Veteran",rank:4}].map(x=>({...x,marks:R.THRESHOLDS.skill[x.rank],statMarks:R.THRESHOLDS.stat[x.rank-1]}));
export const cleanText=v=>typeof v==="string"&&!/\[object Object\]|^object\/object$/i.test(v.trim())?v:"";
export const isGeneralCheck=v=>String(v??"").trim().toLowerCase()==="general check";
export const isBasicDefenseName=v=>Object.keys(DEFENSE_SPECIALIZATIONS).some(n=>n.toLowerCase()===String(v??"").trim().toLowerCase());
export function startTier(name){return START_TIERS.find(t=>t.name.toLowerCase()===String(name??"novice").toLowerCase())??START_TIERS[0]}
export function validStartProps(p,system,rank){return R.legalProps(p,{budget:rank,allowed:system.allowed,damaging:["physical","mental"].includes(system.kind)})&&Object.values(p).reduce((a,b)=>a+b,0)===rank}
export function companionSkillList(learned=[]){
 const all=BASE_SKILLS.map(name=>({name,marks:0}));for(const s of learned){if(!s?.name||isGeneralCheck(s.name))continue;const i=all.findIndex(x=>x.name.toLowerCase()===s.name.toLowerCase());if(i>=0)all[i]={...s};else all.push({...s});}
 return all.sort((a,b)=>a.name.localeCompare(b.name));
}
export function initiativeOrder(a,b){
 // Numeric primary face remains the displayed initiative. Secondary face
 // and a persistent, independently randomized tie value are flags.
 const av=a.initiative,bv=b.initiative;
 if(av==null&&bv!=null)return 1;if(bv==null&&av!=null)return -1;
 const af=a.flags?.deedforged?.initiativeTie??{},bf=b.flags?.deedforged?.initiativeTie??{};
 return (Number(bv??-1)-Number(av??-1))||(Number(bf.second??0)-Number(af.second??0))||(Number(bf.lot??0)-Number(af.lot??0))||String(a.id).localeCompare(String(b.id));
}
