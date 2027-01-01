// Shared, data-driven equipment rules. Gear never receives progression Marks.
export const DAMAGE_TYPES={slashing:"Slashing",piercing:"Piercing",bludgeoning:"Bludgeoning",fire:"Fire",cold:"Cold",lightning:"Lightning",acid:"Acid",poison:"Poison",sonic:"Sonic",force:"Force",radiant:"Radiant",necrotic:"Necrotic",psychic:"Psychic",energy:"Energy"};
export const MATERIAL_TYPES={silver:"Silver",coldiron:"Cold iron",magic:"Magic"};
export const WEAPON_TRAITS={
 agile:"Once per round after a prior attack, reduce the modified base CR of an eligible follow-up by 1; select Agile when rolling.",
 concealable:"Easier to hide; the GM uses a fitting check if discovery is uncertain.",
 versatile:"May be used with one or two hands; no free damage.",
 parry:"Allows a fitting Parry. Defensive grants an equipment d4; Shield Block instead adds a Melee Combat die.",
 defensive:"Permits one equipment d4 on a fitting defense; does not grant another reaction.",
 heavy:"With a damaging hit and one extra success, bypass 2 Armor; no stacking of bypass.",
 crushing:"May buy Impaired on a fitting hit with 2 successes, as the GM approves.",
 precise:"Ignore 1 Armor on a damaging hit; use only the largest bypass.",
 cleave:"May allocate Weapon Points or Effort to selected 5-ft sweep squares within legal melee reach.",
 scatter:"May allocate Weapon Points or Effort to selected 5-ft scatter squares within enhanced normal range.",
 "weapon-duration":"If also tagged grapple, points extend an eligible restraint condition; no repeat damage.",
 reach:"Use listed melee reach; at most one Weapon Point or Effort step adds 5 ft. No attacks beyond enhanced reach.",
 grapple:"May use a suitable success to grab or hold a target; follow the condition cost.",
 ranged:"Can increase normal range by 5 ft per Weapon Point or Effort; beyond normal range +1 base CR per 5 ft or part.",
 "long-range":"Cannot shoot with a hostile within 5 ft. unless Point Blank allows it.",
 "point-blank":"Allows a Long Range attack while engaged; all other range rules apply.",
 "two-handed":"Needs two free hands to use.",
 reload:"Spend 1 action to reload after firing.",
 thrown:"Can be thrown using its listed thrown range and Ranged Combat.",
 silvered:"Counts as silver when testing a creature weakness or resistance.",
 "cold-iron":"Counts as cold iron for matching creature traits.",
 magical:"Counts as magic for matching resistance or weakness.",
 "weapon-range":"Uses a suitable equipped weapon’s normal range.",
 "short-range":"Use its printed range and ordinary distance rules.",
 phase:"Can strike through approved thin barriers; does not ignore armor or grant extra Harm."
};
export const OTHER_TRAITS={
 "medical-kit":"Allows field medical treatment with the required tools.",
 "repair-kit":"Allows repair checks with the required tools.",
 "herbal-supply":"One dose is consumed when the related remedy is attempted.",
 "antidote-supply":"One dose is consumed to treat a matching poison.",
 bandage:"Medical supplies; no separate stabilization action.",
 "potion-ph-2":"One action; appropriate care check CR 3; restore 1 + successes, max 2 PH; shared successful-heal slot.",
 "potion-ph-4":"One action; appropriate care check CR 3; restore 1 + successes, max 4 PH; shared successful-heal slot.",
 "potion-mh-2":"One action; appropriate care check CR 3; restore 1 + successes, max 2 MH; shared successful-heal slot.",
 "potion-mh-4":"One action; appropriate care check CR 3; restore 1 + successes, max 4 MH; shared successful-heal slot.",
 weatherproof:"Resists ordinary weather; no extra Armor or immunity to magic.",
 "easy-service":"May ease field repairs when the proper tools are present.",
 compact:"Easier to carry or hide; no change to actions or range.",
 "custom-fit":"Fits its intended owner; no change to armor penalties.",
 "tool-mount":"Stores a small tool; drawing it still costs normal actions.",
 climbing:"Allows a supported climbing check; an equipped matching tool may give one die step.",
 light:"For lamps and similar gear, gives listed light; may need fuel. For light armor, Armor 1. An otherwise light item is easy to carry.",
 shelter:"Provides ordinary shelter when set up.",
 sealed:"Blocks the named environmental hazard while intact and supplied.",
 communication:"Permits the stated form of communication.",
 detection:"Reveals the stated traces; complex details still need a check.",
 "spirit-strike":"Permits attacks on incorporeal spirits; normal Harm and defenses.",
 "gravity-grip":"Allows movement on suitable metal walls or ceilings; normal action costs.",
 "fall-glide":"May use the listed reaction to slow a fall; requires space.",
 storage:"Holds the listed supplies; drawing items still costs normal actions.",
 "memory-echo":"Shows a faint past event; a fitting check may reveal details.",
 enhancement:"Steps up one eligible die, not a permanent rank. Only one gear die step per check.",
 exceptional:"Has a specific fixed property and limits; earns no item Marks.",flexible:"Can bend around a small obstacle; GM confirms a legal attack.",enchantment:"Fixed exceptional property; select one per scene.",clothing:"Armor 0.",medium:"Armor 2; step down one Agility Attribute die (already RP: d4−2).",shield:"Allows Block; no extra flat armor.",regeneration:"Printed recovery effect; follow the recovery rules.",emergency:"Use only for the named emergency.",
 transformation:"Changes the available form or appearance using the stated rules."
};
const normalize=s=>String(s??"").toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
export function tags(i){const s=i?.system??i??{}, words=String(s.tags??"").toLowerCase().split(/[,;\s]+/).filter(Boolean);if(s.thrownRange>0&&!words.includes("thrown"))words.push("thrown");return [...new Set(words.map(normalize))];}
export function traitBadges(i){return tags(i).map(key=>({key,label:key.replaceAll("-"," ").replace(/^./,c=>c.toUpperCase()),description:WEAPON_TRAITS[key]??OTHER_TRAITS[key]??"Custom trait: see this item's effect and limits."}));}
const specForName=n=>{n=normalize(n);if(/bow|archery/.test(n)&&!n.includes("crossbow"))return "Archery";if(/crossbow/.test(n))return "Crossbows";if(/sword|rapier|katana|sabre|saber|blade/.test(n))return "Swordsmanship";if(/dagger|knife|cutter|stiletto/.test(n))return "Daggers";if(/spear|polearm|poleaxe|halberd|pike|lance/.test(n))return "Polearms";if(/axe|hatchet/.test(n))return "Axes";if(/hammer|mace|club|staff|cane|baton|maul|flashlight/.test(n))return "Blunt Weapons";if(/shield/.test(n))return "Shield Combat";if(/unarmed|fist|kick/.test(n))return "Unarmed Combat";if(/sling|throw|javelin/.test(n))return "Thrown Weapons";if(/pistol|sidearm|carbine|rifle|firearm|beam|pulse|laser|gun|launcher|revolver|handgun/.test(n))return "Firearms";return "";};
export function specializationName(i,thrown=false){if(thrown)return "Thrown Weapons";const s=i?.system??{};return s.masterySkill||specForName(s.weaponType||i?.name);}
export const techniqueMastery=i=>i?.type==="ability"&&["physical","mental"].includes(i.system.kind)?i.system.masterySkill||"": "";
export function damageType(i){
 const s=i?.system??{};if(Object.hasOwn(DAMAGE_TYPES,s.damageType))return s.damageType;
 const n=String(i?.name??"")+" "+String(s.weaponType??"");
 if(/fire|flame|burn|ember|inferno|lava|heat/i.test(n))return "fire";
 if(/frost|ice|freeze|cold/i.test(n))return "cold";
 if(/lightning|electric|shock|thunderbolt/i.test(n))return "lightning";
 if(/acid|corros/i.test(n))return "acid";
 if(/venom|poison/i.test(n))return "poison";
 if(/sonic|sound|thunder/i.test(n))return "sonic";
 if(/radiant|holy|sunbeam|light ray/i.test(n))return "radiant";
 if(/necrot|death|drain/i.test(n))return "necrotic";
 if(s.kind==="mental")return "psychic";
 if(/utility cutter|hatchet/i.test(n))return "slashing";
 if(/rapier|beak|tusk|bow|bolt|dagger|knife|spear|sting|horn|fang|bite|javelin|rifle|pistol/i.test(n))return "piercing";
 if(/sword|blade|axe|claw|cut|talon/i.test(n))return "slashing";
 if(/magic|force|arcane|pulse|energy|beam|laser|plasma/i.test(n))return "energy";
 return "bludgeoning";
}
export function damageKeys(i,weapon=null){const keys=[damageType(i)];for(const t of [...tags(i),...tags(weapon)]){if(["silver","silvered"].includes(t))keys.push("silver");if(["cold-iron","coldiron"].includes(t))keys.push("coldiron");if(["magic","magical"].includes(t))keys.push("magic");}return [...new Set(keys)];}
const rating=(obj,key)=>Math.max(0,Math.min(3,Math.trunc(Number(obj?.[key])||0)));
export function mentalArmorRating(actor){
 const gear=Array.from(actor.items??[]).filter(x=>x.system?.equipped&&x.system?.quantity>0&&(!x.system.exceptional||actor.system.activeExceptional===x.id));
 return Math.max(rating(actor.system,"mentalArmor"),...gear.filter(x=>["gear","armor"].includes(x.type)).map(x=>rating(x.system,"mentalArmor")));
}
export function typedDefense(actor,i,weapon=null){
 const keys=damageKeys(i,weapon),rs=actor.system.resistances??{},ws=actor.system.weaknesses??{};
 const gear=Array.from(actor.items??[]).filter(x=>x.system?.equipped&&x.system?.quantity>0&&(!x.system.exceptional||actor.system.activeExceptional===x.id));
 const resistance=Math.max(0,...keys.map(k=>rating(rs,k)),...gear.flatMap(x=>keys.map(k=>rating(x.system.gearResist,k))));
 const weakness=Math.max(0,...keys.map(k=>rating(ws,k)));
 const mentalArmor=mentalArmorRating(actor);
 return {type:damageType(i),keys,resistance,weakness,mentalArmor};
}
export const rangeThreshold=rank=>20+5*Math.max(0,Math.min(4,Math.trunc(rank)||0));
export function formAvailable(a,i){const f=String(i?.system?.formOnly??"").trim().toLowerCase();if(!f)return true;const active=String(a.system.activeForm??"").toLowerCase();return f.split(/[;,]/).map(x=>x.trim()).includes(active||"normal");}
// Only an equipped tool matching the check can step up one die, never an
// item rank. General equipment avoids unintended all-stat improvements.
export function gearStep(a,stat,skill,i){
 const names=[skill?.name,skill?.system?.parent,i?.type==="skill"||i?.type==="specialization"?i.name:null].filter(x=>typeof x==="string"&&x.trim()).map(x=>x.trim().toLowerCase());
 const eligible=Array.from(a.items??[]).filter(x=>x.type==="gear"&&x.system.equipped&&x.system.quantity>0&&(!x.system.itemUse||x.system.itemUse==="passive")&&x.system.gearSkill&&names.includes(String(x.system.gearSkill).toLowerCase())&&(!x.system.exceptional||a.system.activeExceptional===x.id));
 const g=eligible.find(x=>!x.system.gearStat||x.system.gearStat===stat);
 return g?{key:g.system.gearStat?"T":"S",name:g.name,id:g.id,exceptional:!!g.system.exceptional}:null;
}

// Present the exact same packet calculation used at commit. No extra damage roll.
export function harmBreakdown(packet,{type="",track="ph",bypass=0}={}){
 if(packet.perfect)return "Perfect Defense • <b>0 "+track.toUpperCase()+" Harm</b> (one hit negated).";
 const label=DAMAGE_TYPES[type]??"Damage";
 const armor=Math.max(0,Number(packet.guard??0)-Number(bypass??0));
 return label+" • Base "+packet.raw+" + weakness "+(packet.weakness??0)+" − armor "+armor+" − resistance "+(packet.resistance??0)+" = <b>"+packet.damage+" "+track.toUpperCase()+" Harm</b>"+(packet.raw+(packet.weakness??0)-armor-(packet.resistance??0)<1?" (minimum 1 on a hit)":"");
}
