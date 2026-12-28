import * as SK from "./skill-system.mjs";
import * as R from "./rules.mjs";
import * as E from "./engine.mjs";
// Preserve old entries in the actor flag before converting. Do not reset any
// existing stats, health, Marks, ability choices or custom names.
export async function migrateSkills(a){
 if(!a?.isOwner||!a.items||!a.setFlag||!a.createEmbeddedDocuments||!a.deleteEmbeddedDocuments||a.getFlag?.(E.ID,"skills030"))return;
 const candidates=a.items.filter(i=>i.type==="skill"&&(SK.isGeneralCheck(i.name)||Object.hasOwn(SK.LEGACY_PARENT,i.name))||i.type==="ability"&&SK.isBasicDefenseName(i.name)&&i.system.kind==="defense");
 if(a.type==="character"&&candidates.length){
  const prior=a.getFlag?.(E.ID,"legacySkills030")??[]; const backup=[...prior,...candidates.map(i=>i.toObject()).filter(x=>!prior.some(y=>y._id===x._id))];
  await a.setFlag(E.ID,"legacySkills030",backup);
  for(const i of candidates){
   if(SK.isGeneralCheck(i.name)){await a.deleteEmbeddedDocuments("Item",[i.id]);continue;}
   const parent=SK.LEGACY_PARENT[i.name]??SK.DEFENSE_SPECIALIZATIONS[i.name];
   const existing=E.skillItem(a,i.name,"specialization");
   if(existing){if(existing.system.marks<i.system.marks)await existing.update({"system.marks":i.system.marks});}
   else{const stock=E.catalog.find(x=>x.type==="specialization"&&x.name===i.name);
    await a.createEmbeddedDocuments("Item",[{...(stock?foundry.utils.deepClone(stock):{name:i.name,type:"specialization",img:i.img,system:{attributes:SK.cleanText(i.system.attributes),description:SK.cleanText(i.system.description),parent,prerequisite:parent,prereqRank:2}}),system:{...(stock?.system??{attributes:SK.cleanText(i.system.attributes),description:SK.cleanText(i.system.description),parent,prerequisite:parent,prereqRank:2}),marks:R.clamp(i.system.marks,0,100)}}]);}
   if(!E.skillItem(a,parent,"skill"))await E.ensureSkill(a,parent);
   await a.deleteEmbeddedDocuments("Item",[i.id]);
  }
 }
 for(const i of a.items){const change={};for(const k of ["skill","gearSkill","commandSkill"])if(Object.hasOwn(SK.LEGACY_PARENT,i.system?.[k]))change["system."+k]=SK.LEGACY_PARENT[i.system[k]];if(i.type==="specialization"&&Object.hasOwn(SK.LEGACY_PARENT,i.system.parent)){change["system.parent"]=SK.LEGACY_PARENT[i.system.parent];change["system.prerequisite"]=SK.LEGACY_PARENT[i.system.parent]}
  for(const k of ["attributes","parent","prerequisite","description"])if(i.system?.[k]!=null&&typeof i.system[k]!=="string"||typeof i.system?.[k]==="string"&&/\[object Object\]|^object\/object$/i.test(i.system[k]))change["system."+k]=k==="attributes"?"MIG":"";
  if(Object.keys(change).length)await i.update(change);
 }
 await a.setFlag(E.ID,"skills030",true);
}
