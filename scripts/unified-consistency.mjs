// DRAFT ONLY. Pure migration/preview layer for programmer review.
// No Foundry documents, world settings, sheets, compendia, or flags are modified.
// Use an explicit rollSkill (not the old prerequisite/parent or default weapon skill).
import {readSkillTraining, abilityEffectMigration, unifiedCheckPool, rankFromSkillMarks} from './unified-skill-rules.mjs';
import {evaluate} from './rules.mjs';
export const ATTRIBUTE_MARKS = Object.freeze([0,25,75,150,250,375,525,700,900]);
const validMark = (marks,max,label) => {
  if (!Number.isInteger(marks) || marks < 0 || marks > max) throw new RangeError(`${label} Marks must be an integer 0–${max}`);
  return marks;
};
export const attributeRank = marks => ATTRIBUTE_MARKS.reduce((r,threshold,i) => validMark(marks,900,'Attribute') >= threshold ? i : r,0);
export const gainAttributeMark = (marks,amount=1) => Math.min(900,validMark(marks,900,'Attribute')+validMark(amount,900,'Award'));
const norm = v => String(v??'').trim().toLowerCase();
const id = v => v?._id ?? v?.id ?? null;
const clone = v => JSON.parse(JSON.stringify(v));
const skillType = item => ['skill','specialization'].includes(item?.type);

// A player's selected Skill pool must match the explicitly assigned check Skill;
// choose a learned specialization only if it is a child of that Skill. The caller
// must already have checked prerequisites/trait use and GM-approved alternatives.
export function previewAbilityCheck({actor,ability,attribute,selectedSkill,effort={},minimumActions=1,reaction=false}) {
  if(ability?.type!=='ability'||ability.system?.kind==='bond')throw Error('Select an ability that uses a check.');
  const linked = String(ability.system?.rollSkill??'').trim();
  if(!linked)throw Error('Assign a relevant roll Skill before using this ability.');
  if(!actor?.system?.stats?.[attribute])throw Error('Select a valid actor Attribute.');
  const entries=(actor.items??[]).filter(skillType);
  const chosen=selectedSkill ? entries.find(i=>id(i)===selectedSkill) : entries.find(i=>i.type==='skill'&&norm(i.name)===norm(linked));
  if(selectedSkill&&!chosen)throw Error('Selected Skill was not found on the actor.');
  if(chosen&&norm(chosen.type==='specialization'?chosen.system?.parent:chosen.name)!==norm(linked))throw Error('Selected Skill is not the linked Skill or its specialization.');
  const marks=validMark(chosen?.system?.marks??0,100,'Skill');
  const rank=rankFromSkillMarks(marks);
  return unifiedCheckPool({attributeRank:attributeRank(actor.system.stats[attribute].marks??0),attributeName:attribute,skillRank:rank,skillName:chosen?.name??linked,training:chosen?.system?.training,effort,minimumActions,reaction});
}
// Render consistent outcome wording without touching legacy outcome consumers.
export function previewOutcome(dice,cr,modifier=0,options={}) {
  const result=evaluate(dice,cr,modifier,options);
  return {...result,success:result.successes>0,boosts:Math.max(0,result.successes-1),
    outcome:result.successes>0?`1 Success${result.successes>1?` and ${result.successes-1} Boost${result.successes>2?'s':''}`:''}`:result.minor?'Minor Success':'Failure'};
}
// Read-only plan. The P/Q backup is retained. Non-advancing NPCs have printed
// encounter pools: propose an equivalent Skill allocation if possible, do not
// attach it to a PC or silently replace an existing skill. No actual writes.
export function reviewActor(actor) {
  const items=actor.items??[],skills=[],abilities=[],issues=[];
  const npc=actor.type==='creature' || actor.system?.advance===false;
  for(const item of items) {
    const s=item.system??{};
    if(skillType(item)) {
      try{
        const rank=rankFromSkillMarks(validMark(s.marks??0,100,'Skill'));
        skills.push({id:id(item),name:item.name,type:item.type,rank,training:readSkillTraining(rank,s.training)});
      }catch(e){issues.push({item:item.name,reason:e.message});}
    }
    if(item.type!=='ability'||s.kind==='bond')continue;
    try {
      const rank=rankFromSkillMarks(validMark(s.marks??0,100,'Ability'));
      const legacyAllowed=String(s.allowed??'');
      const healing=['heal-ph','heal-mh'].includes(s.kind);
      // Old runtime implicitly adds V on healing. Preserve that legal option.
      const allowed=healing?legacyAllowed+'V':legacyAllowed.replaceAll('V','');
      const preview=abilityEffectMigration({rank,props:s.props??{},allowed,recoveryCap:4});
      const legacyPool={size:s.props?.P??0,quantity:s.props?.Q??0};
      const reasons=[];
      if(!s.rollSkill)reasons.push('Assign relevant roll Skill explicitly; parent/prerequisite alone is not proof.');
      if(preview.needsReview)reasons.push('Effect eligibility or remaining choices require GM review.');
      if(preview.effects.H>0&&!['physical','mental'].includes(s.kind))reasons.push('H on non-damaging ability requires review.');
      if(preview.effects.V>2)reasons.push('Confirm recovery specialization/mastery cap.');
      let preset=null;
      if(npc) {
        const r=legacyPool.size+legacyPool.quantity;
        if(r<=4 && (!legacyPool.quantity||legacyPool.size>=1))preset={rank:r,training:{version:1,...legacyPool},requiresGMApproval:true};
        else reasons.push('Printed NPC pool cannot be represented by a legal Skill allocation.');
      }
      abilities.push({id:id(item),name:item.name,rank,rollSkill:s.rollSkill??null,
        original:{props:clone(s.props??{}),allowed:legacyAllowed,marks:s.marks??0,parent:s.parent??'',prerequisite:s.prerequisite??''},
        effectPreview:preview,npcPresetSkillPreview:preset,reasons});
    }catch(e){issues.push({item:item.name,reason:e.message});}
  }
  const stats={};
  for(const [key,value] of Object.entries(actor.system?.stats??{})){
    try{stats[key]={marks:value.marks??0,rank:attributeRank(value.marks??0)};}catch(e){issues.push({attribute:key,reason:e.message});}
  }
  return {actor:actor.name,id:id(actor),kind:actor.type,npc,stats,skills,abilities,issues};
}
export function reviewActors(actors) {
  const plans=actors.map(reviewActor);
  return {version:1,readOnly:true,counts:{
    actors:plans.length,skills:plans.reduce((n,p)=>n+p.skills.length,0),
    abilities:plans.reduce((n,p)=>n+p.abilities.length,0),
    unresolvedRollSkills:plans.reduce((n,p)=>n+p.abilities.filter(a=>!a.rollSkill).length,0),
    refundedEffectPoints:plans.reduce((n,p)=>n+p.abilities.reduce((s,a)=>s+a.effectPreview.refunded,0),0),
    actorIssues:plans.reduce((n,p)=>n+p.issues.length,0),
    abilitiesNeedingReview:plans.reduce((n,p)=>n+p.abilities.filter(a=>a.reasons.length).length,0)
  },plans};
}
// Restrict Attribute talents to exactly the approved context.
export function attributeTalentCR({cr,rank,choice,approved=false,used=false,opposed=false,combat=false,ability=false,defense=false,healing=false,mundane=false}){
  if(!Number.isFinite(cr)||cr<1)throw Error('Invalid base CR.');
  if(!approved||used||opposed||combat||ability||defense||healing||!mundane)return cr;
  if(choice==='mastery'&&rank>=8)return Math.max(2,cr-2);
  if(choice==='specialization'&&rank>=2)return Math.max(2,cr-1);
  return cr;
}
// Validate a prospective Trait transition; learned use remains available under Legacy.
export function previewTraitState({active=[],legacy=[],trait,to,approved=false,inCombat=false}){
  if(!approved||inCombat)throw Error('Trait changes need GM-approved downtime or a milestone outside combat.');
  const a=new Set(active),l=new Set(legacy);
  if(a.size!==active.length||l.size!==legacy.length||[...a].some(t=>l.has(t))||a.size>8)throw Error('Existing Trait state needs review.');
  if(!trait||!['active','legacy'].includes(to))throw Error('Choose a Trait and destination.');
  if(to==='active'){ if(!a.has(trait)&&a.size>=8)throw Error('Move an Active Trait to Legacy before activating another.');l.delete(trait);a.add(trait); }
  else{a.delete(trait);l.add(trait);}
  return {active:[...a],legacy:[...l]};
}
export function linkedTraitAccess(required,active=[],legacy=[],learned=false){
  if(!required||active.includes(required))return {use:true,learn:true,advance:true};
  return {use:learned&&legacy.includes(required),learn:false,advance:false};
}
// Once per hero per adventure for a meaningful GM-confirmed goal milestone;
// the caller must apply the existing shared-pool cap and persist the ledger.
export function canAwardGoalFortune({heroId,adventureId,milestone,gmApproved=false,awarded=[]}){
  if(!heroId||!adventureId||!String(milestone??'').trim()||!gmApproved)return false;
  return !awarded.some(e=>e.heroId===heroId&&e.adventureId===adventureId);
}
