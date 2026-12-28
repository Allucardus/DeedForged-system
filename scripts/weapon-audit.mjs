// Stock corrections only: preserve deliberate custom damage choices and all other data.
export const corrections=Object.freeze({"Rapier":["bludgeoning","piercing"],"Hatchet":["bludgeoning","slashing"],"Utility cutter":["piercing","slashing"],"Beak":["bludgeoning","piercing"]});
export function correction(i,actorName=""){if(i?.type!=="weapon")return null;const match=corrections[i.name];if(!match||i.system.damageType!==match[0])return null;if(i.name==="Beak"&&actorName!=="Griffin")return null;
 if(i.name!=="Beak"&&i.system.catalog!==i.name&&i.system.weaponType!==i.name&&!(i.name==="Utility cutter"&&i.system.weaponType==="Knife"))return null;
 return {"system.damageType":match[1],...(i.name==="Beak"&&/Bludgeoning PH Harm/i.test(i.system.description??"")?{"system.description":i.system.description.replace(/Bludgeoning PH Harm/gi,"Piercing PH Harm")}:{})};}
export async function migrateWeaponDamage(a){if(!a)return;const changes=Array.from(a.items??[]).flatMap(i=>{const patch=correction(i,a.name);return patch?[{_id:i.id,...patch}]:[]});if(changes.length)await a.updateEmbeddedDocuments("Item",changes);}
export async function migrateWorldWeapons(){for(const i of game.items??[]){const patch=correction(i);if(patch)await i.update(patch);}for(const a of game.actors??[])await migrateWeaponDamage(a);}
