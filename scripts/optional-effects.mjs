import * as E from "./engine.mjs";
// Only visual effects; never modify rolls, conditions, or document values.
const played=new Set();
export async function playResolvedEffects({message,actor,item,rows}){
 if(!E.isPrimaryGM()||!game.settings.get(E.ID,"animations")||!game.modules.get("sequencer")?.active||!globalThis.Sequence||played.has(message.id))return;
 const path=item.system.animation?.trim();if(!path)return;
 played.add(message.id);
 if(played.size>250)played.delete(played.values().next().value);
 const source=actor.token?.object??actor.getActiveTokens?.()[0];if(!source)return;
 for(const row of rows){
  if(row.res.successes<1)continue;
  const target=row.t.token?.object??row.t.getActiveTokens?.()[0];if(!target)continue;
  try{
   const sequence=new globalThis.Sequence();
   const effect=sequence.effect().file(path);
   if(item.system.animationMode==="projectile"&&target!==source)effect.atLocation(source).stretchTo(target);
   else effect.atLocation(target);
   await sequence.play();
  }catch(error){console.warn("Deedforged optional animation failed",error);}
 }
}
