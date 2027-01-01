// Development-only helper. Tests use actual shipped LevelDB packs, never an
// exported JSON catalog, and never write to or lock the original pack files.
import {createRequire} from "node:module";
import {mkdtemp, cp, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {ITEM_PACKS,loadItemCatalog} from "../scripts/item-catalog.mjs";
const require=createRequire(import.meta.url);
let ClassicLevel;
try { ({ClassicLevel}=require(process.env.DEEDFORGED_CLASSIC_LEVEL || "classic-level")); }
catch(e) { throw new Error("Pack-backed tests require the classic-level development dependency. Run npm install (or set DEEDFORGED_CLASSIC_LEVEL to an installed module path).", {cause:e}); }
let cached;
export async function readPackFixtures(){
 if(!cached)cached=(async()=>{
  const packs=new Map();
  for(const id of Object.keys(ITEM_PACKS)){
    const rows=await readPackRows(id.split(".").at(-1));
    const docs=rows.filter(([k])=>k.startsWith("!items!")).map(([key,data])=>({
     id:data._id,uuid:"Compendium."+id+".Item."+data._id,
     toObject:()=>structuredClone(data)
    }));
    if(!docs.length)throw Error("No native Item records in "+id);
    packs.set(id,{index:{size:docs.length},getDocuments:async()=>docs,docs});
  }
  return packs;
 })();
 return cached;
}
export async function readStockItems(){return loadItemCatalog(await readPackFixtures());}

// Opening LevelDB can change its log and manifest even during a read.
// Keep every test on a private copy, including on Windows.
export async function readPackRows(folder){
 if(!/^[a-z0-9_-]+$/i.test(folder))throw Error("Invalid pack folder");
 const source=fileURLToPath(new URL("../packs/"+folder,import.meta.url));
 const temp=await mkdtemp(join(tmpdir(),"deedforged-native-packs-"));
 try {
  const dest=join(temp,folder);
  await cp(source,dest,{recursive:true});
  const db=new ClassicLevel(dest,{valueEncoding:"json",createIfMissing:false});
  try {
   await db.open();
   return await db.iterator().all();
  } finally { await db.close(); }
 } finally { await rm(temp,{recursive:true,force:true}); }
}
