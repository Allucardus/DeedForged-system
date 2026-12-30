import {STATS,emptyProps} from "./rules.mjs";
const {StringField,NumberField,BooleanField,SchemaField,ObjectField,ArrayField}=foundry.data.fields;
const str=(initial="")=>new StringField({required:true,nullable:false,initial});
const num=(initial=0,max=999999,min=0)=>new NumberField({required:true,nullable:false,integer:true,initial,min,max});
const bool=(initial=false)=>new BooleanField({required:true,nullable:false,initial});
const obj=(initial={})=>new ObjectField({required:true,nullable:false,initial:()=>foundry.utils.deepClone(initial)});
const track=()=>new SchemaField({value:num(7),max:num(7,9999,1)});
const tally=()=>new SchemaField({marks:num(0,250)});
export class DeedActorData extends foundry.abstract.TypeDataModel{
 static defineSchema(){return {
  knownLanguages:str(),languageStudy:obj(),initiativePractice:str(),mentalArmor:num(0,3),sourceBook:str(),coins:num(0),activeCompanion:str(),companionScene:str(),craftLog:obj(),ancestry:str(),background:str(),originTrait1:str(),originSource1:str("ancestry"),originTrait2:str(),originSource2:str("background"),originTrait3:str(),originSource3:str("goal"),originTrait4:str(),originSource4:str("universal"),personalGoal:obj(),biography:str(),tier:str(),threat:num(),creatureRole:str("Encounter"),bossMechanics:str(),traits:str(),habitat:str(),behavior:str(),hook:str(),
  ph:track(),mh:track(),healthMarks:new SchemaField({ph:num(0,55),mh:num(0,55)}),healthLog:obj(),starterChosen:bool(false),startingTier:str(),startingAttribute:str(),starterDraft:obj(),guard:new SchemaField({value:num(0,3),max:num(0,3),armor:str("clothing")}),
  stats:new SchemaField(Object.fromEntries(Object.keys(STATS).map(k=>[k,tally()]))),
  movement:tally(),stride:obj(),actionPayment:obj(),weaponMarks:obj(),masteryMigrated:bool(false),resistances:obj(),weaknesses:obj(),forms:obj(),namedNotes:obj(),activeForm:str(),originalTokenImage:str(),activeExceptional:str(),exceptionalScene:str(),action:new SchemaField({value:num(3,3),max:num(3,3),reaction:num(1,9),reserve:num(0,8),attacks:num(0,99),agileUsed:bool()}),
  advance:bool(true),defense:str("Dodge · AGI + d4 Acrobatics"),roundDefense:obj(),conditions:obj(),roundKey:str(),turnKey:str(),harmUsed:obj(),opening:obj(),assist:obj(),movementLog:obj(),healingLog:obj(),restKey:str(),restLog:obj(),recoveryPending:obj(),stabilized:bool(),defenseBonus:num(0,9),swordUses:obj()
 }}
}
export class DeedItemData extends foundry.abstract.TypeDataModel{
 static defineSchema(){return {companionProfile:obj(),legacyBondId:str(),sourceBook:str(),animation:str(),animationMode:str("target"),animationCast:str(),animationMiss:str(),animationCritical:str(),animationDelay:num(0,5000),recipeRequirements:obj(),price:num(0),materialCost:num(0),recipeRank:num(0,4),recipeCR:num(3,20,1),recipeGoal:num(2,6,1),projectProduct:str(),projectType:str("gear"),projectPaid:bool(),projectClaimed:bool(),projectPoints:num(0,6),workHours:num(4,8,1),commandSkill:str("Animal Handling"),vit:num(4,6),vitMax:num(4,6,4),modeText:str("Ground"),canStrike:bool(),companionKind:str("Pet"),companionMove:obj(),companionIdeas:str(),learnedTricks:str(),moveLog:new ArrayField(str()),companionHeal:obj(),companionRest:obj(),description:str(),originTrait:str(),key:str(),attributes:str("MIG"),parent:str(),specialization:str(),prerequisite:str(),prereqRank:num(0,4),marks:num(0,100),modeMarks:num(0,55),props:new SchemaField(Object.fromEntries(Object.keys(emptyProps()).map(k=>[k,num(0,4)]))),allowed:str("PQ"),cost:num(1,3,1),reaction:bool(),kind:str("utility"),baseRange:num(5,10000),rangeText:str(),area:bool(),self:bool(),tags:str(),weaponType:str(),damageType:str(),masterySkill:str(),formOnly:str(),transformForm:str(),exceptional:bool(false),gearSkill:str(),gearStat:str(),gearResist:obj(),mentalArmor:num(0,3),itemUse:str(),itemUses:num(0,99),itemMaxUses:num(0,99),itemUseKey:str(),itemEffect:str(),skill:str("Melee Combat"),thrownRange:num(0,10000),guard:num(0,3),equipped:bool(true),loaded:bool(true),creatureBasic:bool(),fixedH:num(0,4),catalog:str(),quantity:num(1,9999,0)}}
}

export class DeedCreatureData extends DeedActorData{static defineSchema(){return {...super.defineSchema(),advance:bool(false)}}}
