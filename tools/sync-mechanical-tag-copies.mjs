// Update duplicated stock definitions and faithfully preserve authored actor grants.
// Run after changing the canonical tag catalog. No IDs or unrelated fields change.
import {ClassicLevel} from "classic-level";
import {readFile,writeFile,cp,mkdtemp,rename,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {STOCK_REQUIREMENTS} from "../scripts/stock-tag-rules.mjs";
const root=fileURLToPath(new URL("../",import.meta.url));
const norm=v=>String(v??"").trim().toLowerCase();
const unrestricted={version:1,all:"",any:"",none:""};
function sync(value,embedded=false){
 if(!value||typeof value!=="object")return 0;
 if(Array.isArray(value))return value.reduce((n,v)=>n+sync(v,embedded),0);
 let count=0;
 const s=value.system,r=STOCK_REQUIREMENTS[value.type+":"+s?.key];
 if(r&&s){
  const before=JSON.stringify(s);
  if(!embedded||s.traitRequirements?.version!==1){
   if(embedded&&!norm(s.originTrait))s.traitRequirements=structuredClone(unrestricted);
   else if(!embedded||norm(s.originTrait)===norm(r.old)){
    s.traitRequirements=structuredClone(r.requirements);
    if(value.name==="Beast Shape")s.originTrait="";
   }
  }
  if(JSON.stringify(s)!==before)count++;
 }
 const actor=["character","creature"].includes(value.type)&&Array.isArray(value.items);
 for(const [k,v] of Object.entries(value))if(k!=="system")count+=sync(v,embedded||actor);
 return count;
}
for(const name of ["actors","reedwater-heroes","reedwater-adventure","silent-starter-adventure","museum-starter-adventure","expansion-adventures","concentration-abilities"]){
 const path=join(root,"data",name+".json"),data=JSON.parse(await readFile(path,"utf8")),count=sync(data);
 if(count){await writeFile(path,JSON.stringify(data,null,2)+"\n");console.log(name,count);}
}
for(const name of ["expansion-library","starter-adventures","scaling-adventures","reedwater-heroes"]){
 const path=join(root,"packs",name),tmp=await mkdtemp(join(tmpdir(),"deedforged-sync-"));
 let rows;
 try{
  const copy=join(tmp,name);await cp(path,copy,{recursive:true});
  const reader=new ClassicLevel(copy,{valueEncoding:"json",createIfMissing:false});
  try{rows=await reader.iterator().all();}finally{await reader.close();}
 }finally{await rm(tmp,{recursive:true,force:true});}
 const count=rows.reduce((n,[k,v])=>n+sync(v,k.startsWith("!actors.items!")),0);
 if(!count)continue;
 const next=await mkdtemp(join(root,"packs",".tag-copy-")),db=new ClassicLevel(next,{valueEncoding:"json"});
 try{await db.batch(rows.map(([key,value])=>({type:"put",key,value})));await db.compactRange("","~");}finally{await db.close();}
 const backup=path+".pre-tags";await rename(path,backup);
 try{await rename(next,path);}catch(e){await rename(backup,path);throw e;}
 await rm(backup,{recursive:true,force:true});
 console.log(name,count);
}
