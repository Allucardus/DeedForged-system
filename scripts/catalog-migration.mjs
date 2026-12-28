// A stock library duplicate is never confused with an actor-owned instance.
import * as E from "./engine.mjs";
export const identity=i=>String(i.type)+":"+String(i.system?.key??"");
function normalize(v){if(Array.isArray(v))return v.map(normalize);if(v&&typeof v==="object")return Object.fromEntries(Object.keys(v).sort().map(k=>[k,normalize(v[k])]));return v;}
const same=(a,b)=>JSON.stringify(normalize(a))===JSON.stringify(normalize(b));
export function duplicatePlan(items,stock,isLibrary){
 const known=new Set(stock.map(identity)),by=new Map(),result=[];
 for(const item of items){if(item.parent||!isLibrary(item)||!item.system?.key||!known.has(identity(item)))continue;const key=identity(item),raw=item.toObject?.()??item,record={name:raw.name,type:raw.type,system:raw.system,effects:raw.effects??[],ownership:raw.ownership??{},flags:raw.flags??{}};const list=by.get(key)??[];const match=list.find(x=>same(x.record,record));if(match)result.push({item,keep:match.item});else{list.push({record,item});by.set(key,list);}}
 return result;
}
export function alreadyImported(item,stock,folderId){return item.folder?.id===folderId&&item.type===stock.type&&(item.system?.key&&item.system.key===stock.system?.key||item.name===stock.name);}
export async function previewMigration(){
 E.requireGM();await E.loadCatalog();const root=game.folders.find(f=>f.type==="Item"&&f.name==="Deedforged Item Library"&&!f.folder),inLibrary=i=>!!root&&(i.folder?.id===root.id||i.folder?.folder?.id===root.id)&&i.folder?.name!=="Duplicate review";const all=Array.from(game.items??[]),owned=Array.from(game.actors??[]).flatMap(a=>Array.from(a.items??[]));
 const byKey=new Map(E.catalog.map(i=>[identity(i),i]));const r=await fetch(foundry.utils.getRoute("systems/deedforged/data/stock-art-migration.json"));if(!r.ok)throw Error("Missing stock artwork migration data.");const old=new Map((await r.json()).map(i=>[i.type+":"+i.key,i]));
 const plan=()=>({duplicates:duplicatePlan(all,E.catalog,inLibrary),art:[...all,...owned].filter(i=>{const s=old.get(identity(i));return s&&i.name===s.name&&i.img===s.old&&byKey.get(identity(i))?.img===s.new;}).map(i=>({item:i,img:byKey.get(identity(i)).img}))});
 const p=plan(),backup={world:game.world.id,when:new Date().toISOString(),items:all.map(i=>i.toObject()),actors:Array.from(game.actors??[]).map(a=>a.toObject()),folders:Array.from(game.folders??[]).map(f=>f.toObject())};
 if(!await E.confirmation("Preview safe stock library migration","<p>"+p.duplicates.length+" exact world library duplicates can be archived without changing UUIDs. "+p.art.length+" unchanged stock icons can be refreshed. No actor item is removed or combined.</p><p>Archive only; no delete. Different names, properties, Marks, quantities, effects or ownership remain separate. Backup JSON is downloaded before any change. Keep a normal Foundry world backup too.</p>"+p.duplicates.slice(0,20).map(x=>"<p>"+E.esc(x.item.name)+" → Duplicate review (keeps "+E.esc(x.keep.id)+")</p>").join("")))return;
 const save=foundry.utils.saveDataToFile??globalThis.saveDataToFile;if(typeof save!=="function")throw Error("Backup download API unavailable. No changes made.");save(JSON.stringify(backup,null,2),"application/json","deedforged-world-items-backup-"+Date.now()+".json");
 if(!await E.confirmation("Confirm after backup","<p>Confirm that the backup downloaded. Apply the exact preview now?</p>"))return;
 const fresh=plan();if(JSON.stringify(fresh.duplicates.map(x=>x.item.id))!==JSON.stringify(p.duplicates.map(x=>x.item.id))||JSON.stringify(fresh.art.map(x=>x.item.uuid))!==JSON.stringify(p.art.map(x=>x.item.uuid)))throw Error("Library changed. Run the preview again.");
 let archive;if(p.duplicates.length)archive=game.folders.find(f=>f.type==="Item"&&f.name==="Duplicate review"&&f.folder?.id===root.id)??await foundry.documents.Folder.create({name:"Duplicate review",type:"Item",folder:root.id});
 for(const {item,keep} of p.duplicates)await item.update({folder:archive.id,"flags.deedforged.duplicateOf":keep.uuid});
 for(const {item,img} of p.art)await item.update({img});
 ui.notifications.info("Migration complete: "+p.duplicates.length+" archived; "+p.art.length+" stock icons refreshed.");
}
