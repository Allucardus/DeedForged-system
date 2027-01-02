// Rename only exact player-facing stock text, preserving IDs and mechanics.
// Read packs from temporary copies so unaffected native databases do not change.
import {ClassicLevel} from "classic-level";
import {readdir,readFile,writeFile,cp,mkdtemp,rename,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {renameAccumulatingEffortRule} from "../scripts/critical-rule-text.mjs";
import {renameEffortDescription} from "../scripts/accumulating-effort-text.mjs";
const root=fileURLToPath(new URL("../",import.meta.url));
function sync(value){
 if(typeof value==="string")return renameEffortDescription(renameAccumulatingEffortRule(value));
 if(Array.isArray(value))return value.map(sync);
 if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,sync(v)]));
 return value;
}
for(const file of await readdir(join(root,"data")))if(file.endsWith(".json")){
 const path=join(root,"data",file),old=JSON.parse(await readFile(path,"utf8")),next=sync(old);
 if(JSON.stringify(old)!==JSON.stringify(next)){await writeFile(path,JSON.stringify(next,null,2)+"\n");console.log("source",file);}
}
for(const dir of await readdir(join(root,"packs"),{withFileTypes:true}))if(dir.isDirectory()){
 const path=join(root,"packs",dir.name),tmp=await mkdtemp(join(tmpdir(),"deedforged-effort-"));let rows;
 try{
  const copy=join(tmp,dir.name);await cp(path,copy,{recursive:true});
  const reader=new ClassicLevel(copy,{valueEncoding:"json",createIfMissing:false});
  try{rows=await reader.iterator().all();}finally{await reader.close();}
 }finally{await rm(tmp,{recursive:true,force:true});}
 let count=0;
 const updated=rows.map(([key,old])=>{const value=sync(old);if(JSON.stringify(old)!==JSON.stringify(value))count++;return {type:"put",key,value};});
 if(!count)continue;
 const next=await mkdtemp(join(root,"packs",".effort-copy-")),db=new ClassicLevel(next,{valueEncoding:"json"});
 try{await db.batch(updated);await db.compactRange("","~");}finally{await db.close();}
 const backup=path+".pre-effort-text";await rename(path,backup);
 try{await rename(next,path);}catch(e){await rename(backup,path);throw e;}
 await rm(backup,{recursive:true,force:true});
 console.log("native",dir.name,count);
}
