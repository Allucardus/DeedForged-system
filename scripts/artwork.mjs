/* Opt-in migration of shipped artwork; never changes a custom image or any
   other document fields. The catalog's marker is stable across renaming. */
import {actorCatalog,loadCatalog,confirmation,requireGM} from "./engine.mjs";
const stockPlaceholder=s=>!s||s==="icons/svg/mystery-man.svg"||s==="/icons/svg/mystery-man.svg";
const sourceKey=a=>a.flags?.deedforged?.artworkKey;
function stockSource(a,catalog){
 if(!a)return null;
 const key=sourceKey(a);
 if(key){return catalog.find(x=>x.type===a.type&&sourceKey(x)===key)??null;}
 const f=a.folder, parent=f?.folder;
 return catalog.find(x=>x.type===a.type&&x.name===a.name&&(
   (f?.name===x.folderName&&parent?.name==="Deedforged Creatures & Heroes")||
   (["Siltmere • heroes and creatures","Reedwater • heroes and creatures"].includes(f?.name)&&["Forest Prowler","Tutorial Guardian","Tamsin Reed","Bram Fen","Elin Moss","Sella Vale","Orrin Pike","Neri Wren"].includes(x.name))
 ))??null;
}
export function planStockArtwork(catalog,actors,scenes){
 const worldActors=Array.from(actors??[]),byId=new Map(worldActors.map(a=>[a.id,a]));
 const match=new Map(),actorPatches=[],scenePatches=[];
 for(const a of worldActors){
  const src=stockSource(a,catalog);if(!src)continue;
  const portrait=src.img,texture=src.prototypeToken?.texture?.src;
  if(!portrait?.startsWith("systems/deedforged/assets/")||!texture?.startsWith("systems/deedforged/assets/"))continue;
  match.set(a.id,{src,portrait,texture});
  const patch={};
  if(stockPlaceholder(a.img)&&a.img!==portrait)patch.img=portrait;
  if(stockPlaceholder(a.prototypeToken?.texture?.src)&&a.prototypeToken?.texture?.src!==texture)patch["prototypeToken.texture.src"]=texture;
  if(Object.keys(patch).length)actorPatches.push({actor:a,patch});
 }
 for(const scene of Array.from(scenes??[])){
  const updates=[];
  for(const token of Array.from(scene.tokens??[])){
   // Only world-actor-backed tokens, including unlinked creature copies.
   const a=byId.get(token.actorId),src=a&&match.get(a.id);
   if(!src||!stockPlaceholder(token.texture?.src)||token.texture?.src===src.texture)continue;
   updates.push({_id:token.id,"texture.src":src.texture});
  }
  if(updates.length)scenePatches.push({scene,updates});
 }
 return {actorPatches,scenePatches,tokenCount:scenePatches.reduce((n,s)=>n+s.updates.length,0)};
}
export async function refreshStockArtwork(){
 requireGM();await loadCatalog();
 const plan=()=>planStockArtwork(actorCatalog,game.actors,game.scenes);
 const first=plan();
 if(!first.actorPatches.length&&!first.tokenCount){ui.notifications.info("No matching stock placeholders need artwork. Existing custom images were preserved.");return {actors:0,tokens:0}}
 if(!await confirmation("Refresh creature & hero artwork","<p>Update default artwork on <strong>"+first.actorPatches.length+"</strong> actors and <strong>"+first.tokenCount+"</strong> placed tokens.</p><p>Only empty/default portrait and token texture fields change. The original actor names or artwork markers must match. Custom images, stats, health, Marks, positions, settings, permissions, journals and maps are kept.</p>"))return;
 const fresh=plan();
 let actors=0,tokens=0;
 for(const {actor,patch} of fresh.actorPatches){await actor.update(patch);actors++;}
 for(const {scene,updates} of fresh.scenePatches){await scene.updateEmbeddedDocuments("Token",updates);tokens+=updates.length}
 ui.notifications.info("Deedforged artwork updated: "+actors+" actors, "+tokens+" placed tokens. Custom artwork preserved.");
 return {actors,tokens};
}
