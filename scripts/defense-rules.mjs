export const BASIC_DEFENSES=[
 {key:"dodge",label:"Dodge",stat:"AGI",skill:"Acrobatics",advantage:"Single-target ranged attack",disadvantage:"Area attack"},
 {key:"parry",label:"Parry",stat:"MIG",skill:"Melee Combat",advantage:"Melee weapon attack",disadvantage:"Ranged attack"},
 {key:"brace",label:"Brace",stat:"END",skill:"Stamina",advantage:"Area attack",disadvantage:"Mental attack"},
 {key:"counter",label:"Counter",stat:"REA",skill:"Investigation",advantage:"Power attack",disadvantage:"Basic weapon attack"},
 {key:"read",label:"Read Intent",stat:"AWA",skill:"Insight",advantage:"Mental attack",disadvantage:"Area attack"},
 {key:"defy",label:"Defy",stat:"PRE",skill:"Resolve",advantage:"Control attack",disadvantage:"Damaging physical attack"}
];
export const SHIELD_DEFENSE={key:"shield",label:"Shield Block",stat:"MIG",skill:"Melee Combat",specialization:"Shield Block",advantage:"Single-target physical weapon attack",disadvantage:"Mental or area attack"};
const special={dodge:"Dodge",parry:"Parry",brace:"Brace",counter:"Counter",read:"Read Intent",defy:"Defy"};
for(const d of BASIC_DEFENSES)d.specialization=special[d.key];
export const basicDefense=(choice)=>{
 if(!choice||choice[2])return undefined;
 const all=[...BASIC_DEFENSES,SHIELD_DEFENSE];
 const exact=all.find(x=>choice[0]===x.stat&&choice[1]===x.specialization)??BASIC_DEFENSES.find(x=>choice[0]===x.stat&&choice[1]===x.skill);
 if(exact)return exact;
 // Older stock defense labels used aliases. Only match known legacy pairs, not custom powers.
 const old={"AGI|Dodge":"dodge","AGI|Melee Combat":"parry","MIG|Shield Combat":"parry","REA|Warding":"counter","AWA|Resolve":"read"};
 return BASIC_DEFENSES.find(d=>d.key===old[choice[0]+"|"+choice[1]]);
};
export function preferredBasicDefense(description){
 const prefix=String(description??"").split(/[·•]/)[0].trim().toLowerCase();
 const aliases={"dodge":"dodge","fade":"dodge","flow":"dodge","parry":"parry","shield block":"shield","brace":"brace","shell brace":"brace","ward":"counter","counter":"counter","read intent":"read","resist":"read","defy":"defy"};
 return [...BASIC_DEFENSES,SHIELD_DEFENSE].find(d=>d.key===aliases[prefix]);
}
export function attackContext(i,f={},p=null){
 const s=i?.system??{},mode=String(f.attackType??"");
 const ranged=!!f.thrown||(mode?/ranged|thrown/i.test(mode):String(s.tags??"").toLowerCase().split(/[,;\s]+/).some(t=>["ranged","long-range","thrown"].includes(t)));
 return {ranged,area:!!s.area||!!(p??s.props)?.A||(f.targets?.length??0)>1,mental:s.kind==="mental",physical:s.kind==="physical",control:s.kind==="control",weapon:i?.type==="weapon",power:i?.type==="ability"};
}
export function matchup(choice,ctx={}){
 const d=basicDefense(choice);if(!d)return {mod:0,label:""};
 let plus=false,minus=false;
 switch(d.key){
  case "shield":plus=ctx.weapon&&ctx.physical&&!ctx.area;minus=ctx.mental||ctx.area;break;
  case "dodge":plus=ctx.ranged&&!ctx.area;minus=ctx.area;break;
  case "parry":plus=ctx.weapon&&!ctx.ranged&&!ctx.area;minus=ctx.ranged;break;
  case "brace":plus=ctx.area;minus=ctx.mental;break;
  case "counter":plus=ctx.power;minus=ctx.weapon;break;
  case "read":plus=ctx.mental;minus=ctx.area;break;
  case "defy":plus=ctx.control;minus=ctx.physical;break;
 }
 const mod=minus?-1:plus?1:0;
 return {mod,label:mod?d.label+" "+(mod>0?"+":"")+mod+" ("+(mod>0?d.advantage:d.disadvantage)+")":d.label};
}
export function effectiveDefense(score,choice,ctx){const m=matchup(choice,ctx);return {...m,score:Number.isFinite(score)?score:null,attackModifier:Number.isFinite(score)?-m.mod:0};}
