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
 for(let n=1;n<=2;n++){
  const name=tidy(s?.["originTrait"+n]),source=s?.["originSource"+n],origin=source==="ancestry"?ancestryName(s):source==="background"?tidy(s?.background):"",key=identityKey(name);
  if(name&&origin&&!seen.has(key)){seen.add(key);rows.push({name,source,origin});}
 }
 return rows;
}
export const traitAllowed=(s,requirement)=>!tidy(requirement)||originTraits(s).some(t=>identityKey(t.name)===identityKey(requirement));
export function traitReason(a,i){return i?.type==="ability"&&!traitAllowed(a?.system,i.system?.originTrait)?"Requires origin trait: "+tidy(i.system.originTrait):"";}
export function assertTraitAccess(a,i){const reason=traitReason(a,i);if(reason)throw Error(reason+". Set a matching ancestry or background trait in Identity.");}
export function validateOrigin(s){
 const errors=[],names=[];
 for(let n=1;n<=2;n++){
  const name=tidy(s?.["originTrait"+n]),source=s?.["originSource"+n];
  if(!name)continue;names.push(identityKey(name));
  if(!["ancestry","background"].includes(source))errors.push("Trait "+n+": choose ancestry or background.");
  if(source==="background"&&!tidy(s.background))errors.push("Trait "+n+": enter a background first.");
 }
 if(new Set(names).size!==names.length)errors.push("Choose two different traits.");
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
