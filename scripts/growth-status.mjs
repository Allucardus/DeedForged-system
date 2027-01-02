// Derived advancement queue: never stores a duplicate entitlement. Jack's presentation
// layer can consume this without depending on the local interim Growth tab.
import * as R from "./rules.mjs";
import * as WP from "./weapon-points.mjs";
import * as N from "./next-rules.mjs";
import * as U from "./unified-skill-rules.mjs";
import * as UR from "./unified-runtime.mjs";
export function itemGrowth(actor,item,{allowed="",recoveryCap=2}={}){
 if(!actor||!item||!N.advancementAllowed(actor,item))return {pending:0,choices:[]};
 const rank=R.rank(item.system.marks??0);
 if(WP.isWeaponSpecialization(item))return {pending:0,choices:[],weaponPoints:rank};
 if(item.type==="specialization")return {pending:0,choices:[],specializationPoints:rank};
 if(item.type==="skill"){
  const current=U.readSkillTraining(rank,item.system.training),pending=U.pendingSkillChoices(rank,current);
  return {pending,choices:pending?N.skillPools(rank).filter(p=>p.size>=current.size&&p.count>=current.quantity+1):[]};
 }
 if(item.type!=="ability"||item.system.kind==="bond")return {pending:0,choices:[]};
 // Rank points refresh every activation. No outstanding permanent-spend queue.
 return {pending:0,choices:[],abilityPoints:rank};
}
export function talentGrowth(actor,catalog){
 if(actor.type!=="character")return [];
 const slots=[];
 for(const [attribute,label] of Object.entries(R.STATS)){
  const rank=R.rank(actor.system.stats?.[attribute]?.marks??0,"stat");
  for(const kind of ["specialization","mastery"]){
   const limit=kind==="mastery"?Number(rank>=8):Math.min(3,Math.floor(rank/2));
   const learned=[...actor.items].filter(i=>i.type==="attributeTalent"&&i.system.talentAttribute===attribute&&i.system.talentKind===kind).length;
   const open=Math.max(0,limit-learned);if(!open)continue;
   const choices=catalog.filter(t=>t.system.talentAttribute===attribute&&t.system.talentKind===kind).filter(t=>{try{return N.validateTalent(actor,t)}catch{return false;}});
   slots.push({attribute,label,kind,open,choices});
  }
 }
 return slots;
}
