import * as R from "./rules.mjs";

export const KINDS={
 physical:"Physical attack",mental:"Mental attack",control:"Control",defense:"Defense reaction",
 "heal-ph":"Physical healing","heal-mh":"Mental healing",stabilize:"Stabilize",cleanse:"Cleanse condition",utility:"Utility / other",bond:"Companion Bond (pet or familiar)"
};
export const TYPES={skill:"Skill",specialization:"Specialization",ability:"Ability",weapon:"Weapon",armor:"Armor",mode:"Movement mode",gear:"Gear",companion:"Companion",project:"Artisan project"};
const norm=s=>String(s??"").trim().toLowerCase();
const integer=(v,defaultValue,min,max,label)=>{
 const n=Number(v??defaultValue);
 if(!Number.isInteger(n)||n<min||n>max)throw Error(label+" must be "+min+"–"+max+".");
 return n;
};
export function buildAbility(f,{gm=false,skills=[]}={}){
 const name=String(f.name??"").trim();
 if(!name||name.length>100)throw Error("Enter an ability name of 1–100 characters.");
 if(!gm&&!f.approved)throw Error("Confirm your GM approved this custom ability.");
 const kind=f.kind??"utility",stat=f.stat??"MIG";
 if(kind==="stabilize")throw Error("Stabilize is retired. Use a healing or rescue power.");
 if(!Object.hasOwn(KINDS,kind)||!Object.hasOwn(R.STATS,stat))throw Error("Choose a valid effect type and attribute.");
 if(kind==="bond")return {name,type:"ability",img:"icons/svg/pawprint.svg",system:{kind:"bond",key:R.slug(name),attributes:"PRE",cost:1,allowed:"",marks:0,props:R.emptyProps(),description:"Bond with one companion, sharing your actions and reaction. Open Companions to create its sheet.",companionProfile:{}}};
 const requestedCost=integer(f.cost,1,1,3,"Action cost"),defense=kind==="defense",healing=R.healKind(kind),damaging=["physical","mental"].includes(kind);
 const self=!!f.self, ranged=!!f.ranged, area=!!f.area, reaction=defense||!!f.reaction;
 const cost=defense?1:Math.max(requestedCost,healing||kind==="cleanse"||area?2:1);
 if(reaction&&cost!==1)throw Error("Reactions must cost one action; healing, cleansing and innate area powers require at least two actions.");
 if(self&&(ranged||area||f.longRange||damaging||kind==="control"||defense))throw Error("Self-only is for non-attack effects and cannot be ranged or area.");
 if(defense&&(area||ranged||f.longRange))throw Error("Defense reactions apply to the defender. Use a different effect type for other targets.");
 if(f.longRange&&!ranged)throw Error("Long-range requires the Ranged trait.");
 const baseRange=integer(f.range,5,5,10000,"Base range");
 if(baseRange%5!==0)throw Error("Use five-foot steps for range.");
 if((self||defense)&&baseRange!==5)throw Error("Self-only and defense powers use a 5-foot base range.");
 if(baseRange>5&&!ranged)throw Error("Choose Ranged for a base range greater than touch (5 feet).");
 if(area&&!(damaging||kind==="control"||R.supportKind(kind)))throw Error("Innate area is for attacks, control or support powers.");
 const parent=String(f.parent??"").trim();
 const match=skills.find(s=>norm(s)===norm(parent));
 if(parent&&!match)throw Error("Choose an existing or catalog skill/specialization, or leave the parent blank.");
 let allowed=kind==="stabilize"?"P":"PQ";
 if(!self&&!defense&&(ranged||f.rangeUpgrade))allowed+="R";
 if(!self&&!defense&&(damaging||kind==="control"||R.supportKind(kind))&&(area||f.areaUpgrade))allowed+="A";
 if(!damaging&&!R.supportKind(kind)&&!defense&&f.duration)allowed+="D";
 if(damaging)allowed+="H";
 if(healing)allowed+="V";
 const tags=[ranged?"ranged":"",f.longRange?"long-range":""].filter(Boolean).join(" ");
 return {name,type:"ability",img:"icons/svg/aura.svg",system:{catalog:"Custom power",key:R.slug(name),kind,attributes:stat,description:String(f.description??"").trim(),parent:match??"",prerequisite:"",prereqRank:0,marks:0,props:R.emptyProps(),cost,allowed,reaction,self,area,baseRange,tags}};
}
export function catalogGroups(entries,query=""){
 const tokens=norm(query).split(/\s+/).filter(Boolean);
 const groups=new Map();
 entries.forEach((item,index)=>{
  const s=item.system??{},category=item.type==="ability"?(KINDS[s.kind]??"Other powers"):(TYPES[item.type]??item.type);
  const haystack=norm([item.name,category,item.type,s.kind,s.parent,s.prerequisite,s.tags,s.sourceBook,s.description].join(" "));
  if(!tokens.every(t=>haystack.includes(t)))return;
  if(!groups.has(category))groups.set(category,[]);
  groups.get(category).push({item,index});
 });
 return Array.from(groups,([category,entries])=>({category,entries:entries.sort((a,b)=>a.item.name.localeCompare(b.item.name))})).sort((a,b)=>a.category.localeCompare(b.category));
}
export function hasName(actor,name,type="ability"){return actor.items.some(i=>i.type===type&&norm(i.name)===norm(name));}
export const starterEligible=(x,catalog)=>x.type==="ability"&&(x.system.prereqRank??0)===0&&(!x.system.prerequisite||catalog.some(y=>y.type==="skill"&&y.name===x.system.prerequisite));
