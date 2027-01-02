import {itemTraitAccess,requirementText,tagsForTrait} from "./mechanical-tags.mjs";
import {traitAccess} from "./next-rules.mjs";
import {GOAL_SOURCES, GOALS, UNIVERSAL_TRAITS} from "./character-goals.mjs";
// Origin traits are access keys, never innate effects or extra power slots.
export const tidy=s=>String(s??"").trim().normalize("NFKC").slice(0,60);
export const identityKey=s=>tidy(s).toLowerCase();
export const ancestryName=s=>tidy(s?.ancestry)||"Human";
export function listLanguages(value){
 const parts=Array.isArray(value)?value:String(value??"").split(/[,;\n]/),unique=new Map();
 for(const part of parts){const label=tidy(part),key=identityKey(label);if(label&&!unique.has(key))unique.set(key,label);}
 return [...unique.values()].slice(0,40);
}
export const startingLanguages=s=>listLanguages(["Common",ancestryName(s)]);
export const knownLanguages=s=>listLanguages([...startingLanguages(s),...listLanguages(s?.knownLanguages)]);
export function originTraits(s){
 const rows=[],seen=new Set();
 for(let n=1;n<=4;n++){
  const name=tidy(s?.["originTrait"+n]),source=s?.["originSource"+n],origin=source==="ancestry"?ancestryName(s):source==="background"?tidy(s?.background):source==="goal"?tidy(s?.personalGoal?.title):source==="universal"?"Universal":"",key=identityKey(name);
  if(name&&origin&&!seen.has(key)){seen.add(key);rows.push({name,source,origin});}
 }
 if(s?.traitState?.version===1){const state=s.traitState;return state.active.map(name=>({...rows.find(r=>identityKey(r.name)===identityKey(name))??{name,source:"milestone",origin:"Campaign milestone"},tags:tagsForTrait(s,name)}));}
 return rows.map(r=>({...r,tags:tagsForTrait(s,r.name)}));
}
export const traitAllowed=(s,requirement)=>traitAccess(s,requirement).learn;
export function traitReason(a,i,{learn=false}={}){if(!i)return "";const learned=!learn&&!!i.id&&i.parent===a;return !itemTraitAccess(a?.system,i,learned).use?(requirementText(i).startsWith("Legacy named trait:")?"Requires origin trait: "+tidy(i.system.originTrait):"Requires "+requirementText(i)):"";}
export function assertTraitAccess(a,i,options){const reason=traitReason(a,i,options);if(reason)throw Error(reason+". Select the matching trait in Identity.");}
export function validateOrigin(s){
 const errors=[],names=[];
 for(let n=1;n<=4;n++){
  const name=tidy(s?.["originTrait"+n]),source=s?.["originSource"+n];
  if(!name)continue;names.push(identityKey(name));
  if(!Object.hasOwn(GOAL_SOURCES,source))errors.push("Trait "+n+": choose a valid trait category.");
  if(source==="background"&&!tidy(s.background))errors.push("Trait "+n+": enter a background first.");
  if(source==="goal"&&!tidy(s.personalGoal?.title))errors.push("Trait "+n+": choose a personal goal first.");
  const goal=GOALS.find(g=>g.traits.some(t=>identityKey(t)===identityKey(name)));
  if(goal&&(source!=="goal"||s.personalGoal?.id!==goal.id))errors.push("Trait "+n+": requires the "+goal.title+" personal goal.");
  if(UNIVERSAL_TRAITS.some(([t])=>identityKey(t)===identityKey(name))&&source!=="universal")errors.push("Trait "+n+": select the Universal category.");
 }
 if(new Set(names).size!==names.length)errors.push("Choose distinct traits (maximum four).");
 return errors;
}

export const LANGUAGE_MARKS=10;
export function practiceLanguage(system,name,scene){
 const label=tidy(name),key=identityKey(label);
 if(!label||!scene)throw Error("Choose a language and meaningful practice scene.");
 if(knownLanguages(system).some(n=>identityKey(n)===key))throw Error("You already know this language.");
 const study={...(system.languageStudy??{})},id="lang_"+encodeURIComponent(key).replaceAll(".","%2E"),old=study[id]??{name:label,marks:0,scene:""};
 if(old.scene===scene)throw Error("Only one language Mark per meaningful scene.");
 const marks=Math.min(LANGUAGE_MARKS,Math.max(0,Number(old.marks)||0)+1);
 study[id]={name:old.name,marks,scene};
 const completed=marks>=LANGUAGE_MARKS,known=completed?listLanguages([...listLanguages(system.knownLanguages),label]).join(", "):String(system.knownLanguages??"");
 return {study,known,marks,completed};
}
