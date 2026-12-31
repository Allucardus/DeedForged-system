import {ClassicLevel} from "classic-level";
import {readdir,readFile,writeFile} from "node:fs/promises";
import {rewriteCriticalRule} from "../scripts/critical-rule-text.mjs";
function update(value){if(typeof value==="string")return rewriteCriticalRule(value); if(Array.isArray(value))return value.map(update);if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,update(v)]));return value;}
for(const file of await readdir("data"))if(file.endsWith(".json")){const path="data/"+file,old=JSON.parse(await readFile(path,"utf8")),next=update(old);if(JSON.stringify(old)!==JSON.stringify(next)){await writeFile(path,JSON.stringify(next,null,2)+"\n");console.log("source",file);}}
for(const dir of await readdir("packs",{withFileTypes:true}))if(dir.isDirectory()){
 const db=new ClassicLevel("packs/"+dir.name,{valueEncoding:"json"});
 await db.open();try{const batch=[];for await(const [key,value] of db.iterator()){const next=update(value);if(JSON.stringify(next)!==JSON.stringify(value))batch.push({type:"put",key,value:next});}if(batch.length){await db.batch(batch);console.log("native",dir.name,batch.length);}}finally{await db.close();}
}
