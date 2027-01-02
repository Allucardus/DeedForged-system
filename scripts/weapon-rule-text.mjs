import {ABILITY_POINTS_RULE} from "./critical-rule-text.mjs";
import {isWeaponSpecialization} from "./weapon-points.mjs";
export const SKILL_SPECIALIZATION_RULE="Nonweapon specializations, including defense specialties, roll the parent Skill pool and give one reusable Specialization Point per rank (10/30/60/100 Marks). Choose one applicable specialization per check. Each point steps up the active Attribute die (T), steps up all Skill dice (S), or adds one Skill die (N). Points cost no actions and refresh each use; after Effort and gear, dice are capped at d10 and six Skill dice. Armor and injury still apply. Marks remain independent; no permanent dice allocation.";
export const WEAPON_POINTS_RULE="Weapon attacks roll the relevant Attribute plus Melee Combat or Ranged Combat (RP if untrained), never a weapon specialization die. Learned weapon specialization ranks 1–4 (10/30/60/100 Marks) each grant one reusable Weapon Point. Allocate them before each attack: H adds available Harm, R adds 5 ft to ranged attacks or to a Reach weapon (one extra Reach step max), A buys one chosen 5-ft sweep/scatter square on eligible weapons, D extends a supported restraint only. Only legal equipped weapon properties apply; selected squares must be within enhanced reach or normal range. No weapon cone/burst discount. Gear never gains Marks. Meaningful attacks mark both governing Skill and matching learned specialization per paid action; martial technique rank and weapon rank share one budget capped at the larger rank (weapon points supply H, ability points buy technique effects). Normal caps and once-per-target-per-round bonus-H restriction remain. "+SKILL_SPECIALIZATION_RULE+" Fixed NPC basic attacks keep printed dice and Harm.";
export const weaponSpecText=name=>name+" is a character-owned weapon specialization. Roll the governing base combat Skill for attacks. Each rank grants one reusable Weapon Point for legal weapon properties; no specialization dice, no automatic Harm or free rank perks. Meaningful use earns one Mark per paid action, along with the governing Skill. Equipment does not gain ranks.";
export function rewriteSpecializationText(s){
 if(typeof s!=="string")return s;
 return s.replaceAll("Nonweapon specializations and defense-only specialties retain their own dice.",SKILL_SPECIALIZATION_RULE)
 .replaceAll("Roll the higher of the parent and specialization dice.","Roll the parent Skill pool and allocate one reusable Specialization Point per earned rank (T/S/N).")
 .replaceAll("A matching specialty can use the better die of itself or its parent.",SKILL_SPECIALIZATION_RULE)
 .replaceAll("Weapon Harm = 1 + matching specialization rank. Use the higher parent/specialization die.","Weapon Points buy available Harm or other legal weapon effects; weapon attacks always use the governing broad combat Skill.")
 .replaceAll("Use the better die. Harm bonus = specialization rank, regardless of weapon.","Roll the governing broad combat Skill; weapon specialization ranks give reusable Weapon Points. "+SKILL_SPECIALIZATION_RULE);
}
export function rewriteWeaponText(s){if(typeof s!=="string")return s;s=rewriteSpecializationText(s);return s.includes(ABILITY_POINTS_RULE)&&!s.includes(WEAPON_POINTS_RULE)?s.replaceAll(ABILITY_POINTS_RULE,ABILITY_POINTS_RULE+" "+WEAPON_POINTS_RULE):s;}
export function updateWeaponText(v){
 if(typeof v==="string")return rewriteWeaponText(v);
 if(Array.isArray(v))return v.map(updateWeaponText);
 if(v&&typeof v==="object"){const n=Object.fromEntries(Object.entries(v).map(([k,x])=>[k,updateWeaponText(x)]));if(isWeaponSpecialization(n)&&n.system)n.system.description=weaponSpecText(n.name);return n;}return v;
}
