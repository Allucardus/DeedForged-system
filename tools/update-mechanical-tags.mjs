// Rebuild only these native packs, preserving every record/key and original IDs.
// npm install, then node tools/update-mechanical-tags.mjs
import {ClassicLevel} from "classic-level";
import {createHash} from "node:crypto";
import {mkdtemp,rename,rm} from "node:fs/promises";
import {join} from "node:path";
import {STOCK_REQUIREMENTS,STOCK_TRAIT_TAGS} from "../scripts/stock-tag-rules.mjs";
import {UNIVERSAL_TRAITS} from "../scripts/character-goals.mjs";
const root=new URL("../packs/",import.meta.url).pathname;
for(const pack of ["powers","skills","attribute-talents","origin-traits"]){
 const path=join(root,pack),source=new ClassicLevel(path,{valueEncoding:"json",createIfMissing:false});
 let rows;
 try{rows=await source.iterator().all();}finally{await source.close();}
 const next=await mkdtemp(join(root,".tag-")),db=new ClassicLevel(next,{valueEncoding:"json"});
 try{
  for(const [k,v] of rows){
   if(k.startsWith("!items!")&&v.system){
    const s=v.system,r=STOCK_REQUIREMENTS[v.type+":"+s.key];
    if(r){s.traitRequirements=r.requirements;if(v.name==="Beast Shape")s.originTrait="";}
    if(pack==="origin-traits"&&Object.hasOwn(STOCK_TRAIT_TAGS,v.name))s.mechanicalTags=STOCK_TRAIT_TAGS[v.name];
    if(pack==="origin-traits"&&v.name==="Shapeshifting")v.img="systems/deedforged/assets/icons/ability/shapechanging.webp";
   }
   await db.put(k,v);
  }
  if(pack==="origin-traits"){
   const name="Shapeshifting",id=createHash("sha256").update("deedforged-trait-universal-"+name).digest("hex").slice(0,16);
   if(!rows.some(([k])=>k==="!items!"+id)){
    const art="systems/deedforged/assets/icons/ability/shapechanging.webp";
    await db.put("!items!"+id,{_id:id,name,type:"originTrait",img:art,system:{sourceBook:"Mechanical Tags Playtest",description:UNIVERSAL_TRAITS.find(([n])=>n===name)[1],originUuids:[],category:"universal",goalIds:[],mechanicalTags:"shapeshifting"},folder:null,ownership:{default:0},effects:[],flags:{},sort:0});
   }
  }
  await db.compactRange("","~");
 }finally{await db.close();}
 const backup=path+".pre-tags";await rename(path,backup);try{await rename(next,path);}catch(e){await rename(backup,path);throw e;}await rm(backup,{recursive:true,force:true});
}

await import("./sync-mechanical-tag-copies.mjs");
