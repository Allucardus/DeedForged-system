/* Optional, non-destructive migration for previously imported Reedwater
   journals. Only exact stock text (normalized for HTML serialization) is
   refreshed; user-edited, renamed, missing, or ambiguous pages are untouched. */
import {ID,esc,confirmation,requireGM} from "./engine.mjs";
const plainLinks=s=>s.replace(/@UUID\[[^\]]+\]\{([^}]+)\}/g,"$1");
export function normalizeJournalHTML(s){
 let value=String(s??"");
 if(typeof document!=="undefined"){
  const template=document.createElement("template");
  template.innerHTML=value;
  value=template.innerHTML;
 }
 return value.replace(/<br\s*\/?>/gi,"<br>").replace(/\r\n/g,"\n").replace(/>\s+</g,"><").trim();
}
const same=(a,b)=>normalizeJournalHTML(a)===normalizeJournalHTML(b);
function uniqueMatch(items,byId,byName){
 const exact=items.filter(byId);
 if(exact.length===1)return exact[0];
 if(exact.length>1)return null;
 const named=items.filter(byName);
 return named.length===1?named[0]:null;
}
const getPage=(doc,src)=>uniqueMatch(Array.from(doc.pages??[]),p=>p.id===src.id,p=>p.name===src.name);
export function planReedwaterRefresh(layout,entries,scenes=[]){
 if(layout?.schema!==1||layout.layoutVersion!==5||!Array.isArray(layout.journals)||!Array.isArray(layout.scenes))throw Error("Invalid Reedwater layout file.");
 const records=[],custom=[],current=[],missing=[];
 for(const source of layout.journals){
  const docs=entries.filter(j=>j.id===source.id||source.names.includes(j.name));
  for(const doc of docs){
   const updates=[];
   for(const pageSrc of source.pages){
    const page=getPage(doc,pageSrc);
    if(!page){missing.push(doc.name+" / "+pageSrc.name);continue}
    // Remap native links to actual imported journal/page IDs. Ambiguous or
    // missing targets stay as text, never become broken content links.
    const remap=html=>html.replace(/@UUID\[([^\]]+)\]\{([^}]+)\}/g,(match,uuid,label)=>{
     const m=/^JournalEntry\.([^.]+)\.JournalEntryPage\.([^.]+)$/.exec(uuid);
     if(m){
      const other=layout.journals.find(j=>j.id===m[1]);
      if(!other)return label;
      const target=other.id===source.id?doc:uniqueMatch(entries,j=>j.id===other.id,j=>other.names.includes(j.name));
      const targetSrc=other.pages.find(p=>p.id===m[2]);
      const targetPage=target&&targetSrc?getPage(target,targetSrc):null;
      return targetPage?("@UUID[JournalEntry."+target.id+".JournalEntryPage."+targetPage.id+"]{"+label+"}"):label;
     }
     const sm=/^Scene\.([^.]+)$/.exec(uuid);
     if(sm){
      const srcScene=layout.scenes.find(s=>s.id===sm[1]);
      if(!srcScene)return label;
      const target=uniqueMatch(scenes,s=>s.id===srcScene.id,s=>s.name===srcScene.name);
      return target?("@UUID[Scene."+target.id+"]{"+label+"}"):label;
     }
     return label;
    });
    const next=remap(pageSrc.content),content=page.text?.content??"";
    if(same(content,next)||same(content,pageSrc.content)||same(content,plainLinks(pageSrc.content))){current.push(doc.name+" / "+page.name);continue}
    // Only previously shipped text, not a layout flag, authorizes replacement.
    // The pre-layout, 0.1.6, and 0.1.7 stock formats are eligible.
    const prior=[pageSrc.previous,pageSrc.previousStyled,pageSrc.previousStyled3,pageSrc.previousStyled4,pageSrc.previousStyled5].filter(x=>typeof x==="string");
    const stock=prior.some(x=>same(content,x)||same(content,remap(x))||same(content,plainLinks(x)));
    if(page.name!==pageSrc.name||page.type!=="text"||!stock){
     custom.push(doc.name+" / "+page.name);continue
    }
    updates.push({_id:page.id,"text.content":next,"flags.deedforged.reedwaterJournalLayout":5});
   }
   if(updates.length)records.push({doc,updates});
  }
 }
 return {records,custom,current,missing,count:records.reduce((n,r)=>n+r.updates.length,0)};
}
export async function refreshReedwaterJournals(){
 requireGM();
 const path=foundry.utils.getRoute("systems/deedforged/data/reedwater-journal-layout.json");
 const res=await fetch(path);
 if(!res.ok)throw Error("Cannot load Reedwater journal layout ("+res.status+").");
 const layout=await res.json();
 const plan=planReedwaterRefresh(layout,Array.from(game.journal),Array.from(game.scenes??[]));
 if(!plan.count){
  const msg=plan.current.length||plan.custom.length||plan.missing.length?
   "No unchanged old pages to refresh. "+plan.current.length+" current; "+plan.custom.length+" customized and "+plan.missing.length+" unmatched pages preserved.":
   "No Reedwater journals found. Import the starter adventure from Free Starter Adventures first.";
  ui.notifications.info(msg);return;
 }
 const extra=plan.custom.length?'<p><strong>Custom pages preserved:</strong> '+plan.custom.map(esc).join("; ")+"</p>":"";
 if(!await confirmation("Refresh Reedwater journals",
  "<p>Apply the new map keys and color layout to <strong>"+plan.count+"</strong> unchanged Reedwater pages. "+plan.current.length+" already current; "+plan.custom.length+" customized; "+plan.missing.length+" unmatched.</p><p>Only page text and its layout marker change. No actors, scenes, world permissions, note pages, or other content are replaced.</p>"+extra))return;
 // Re-plan after confirmation so edits made while the dialog was open are safe.
 const fresh=planReedwaterRefresh(layout,Array.from(game.journal),Array.from(game.scenes??[]));
 let done=0;
 for(const record of fresh.records){
  await record.doc.updateEmbeddedDocuments("JournalEntryPage",record.updates);
  done+=record.updates.length;
 }
 ui.notifications.info("Reedwater: "+done+" pages refreshed. "+fresh.custom.length+" customized and "+fresh.missing.length+" unmatched pages preserved.");
 return {updated:done,custom:fresh.custom.length,missing:fresh.missing.length};
}


// Scene backgrounds are replaced in place by the system installation. These
// extra walls are optional for previously imported, unchanged interior scenes.
// Never delete or replace existing wall documents, tokens, or user settings.
const wallKey=w=>JSON.stringify([Array.from(w.c??[]),w.move??20,w.sight??20,w.light??20,w.sound??20,w.door??0,w.ds??0,w.dir??0,Number(w.threshold?.light)||0,Number(w.threshold?.sight)||0,Number(w.threshold?.sound)||0]);
const wallSet=walls=>Array.from(walls??[],wallKey).sort().join("\n");
export function planReedwaterSceneRefresh(layout,scenes){
 if(layout?.layoutVersion!==5||!Array.isArray(layout.scenes))throw Error("Invalid Reedwater scene layout.");
 const records=[],current=[],custom=[],missing=[];
 for(const src of layout.scenes.filter(s=>s.addedWalls?.length)){
  const scene=uniqueMatch(scenes,s=>s.id===src.id,s=>s.name===src.name);
  if(!scene){missing.push(src.name);continue}
  if(scene.name!==src.name||scene.background?.src!==src.background||scene.width!==src.width||scene.height!==src.height||
     (scene.padding??0)!==0||(scene.background?.offsetX??0)!==0||(scene.background?.offsetY??0)!==0||(scene.background?.scaleX??1)!==1||(scene.background?.scaleY??1)!==1||(scene.background?.rotation??0)!==0||
     scene.grid?.size!==src.grid.size||scene.grid?.distance!==src.grid.distance||scene.grid?.type!==src.grid.type){
   custom.push(scene.name);continue;
  }
  const actual=wallSet(scene.walls),old=wallSet(src.previousWalls),after=wallSet([...src.previousWalls,...src.addedWalls]);
  if(actual===after){current.push(scene.name);continue}
  if(actual!==old){custom.push(scene.name);continue}
  records.push({scene,additions:src.addedWalls.map(w=>({...w,c:[...w.c]}))});
 }
 return {records,current,custom,missing};
}
export async function refreshReedwaterSceneBoundaries(){
 requireGM();
 const res=await fetch(foundry.utils.getRoute("systems/deedforged/data/reedwater-journal-layout.json"));
 if(!res.ok)throw Error("Cannot load Reedwater map layout ("+res.status+").");
 const layout=await res.json();
 const plan=planReedwaterSceneRefresh(layout,Array.from(game.scenes??[]));
 if(!plan.records.length){
  ui.notifications.info("No unchanged Reedwater interior scenes need new walls. "+plan.current.length+" current; "+plan.custom.length+" customized; "+plan.missing.length+" missing.");
  return;
 }
 if(!await confirmation("Refresh Reedwater interior walls",
  "<p>Add the new room-edge walls to <strong>"+plan.records.length+"</strong> unchanged interior scenes. "+plan.custom.length+" customized scenes will be left alone.</p><p>The gatehouse and lantern chamber doorways remain open. No walls, tokens, notes, lights, actors, or scene settings will be deleted or replaced.</p>"))return;
 const fresh=planReedwaterSceneRefresh(layout,Array.from(game.scenes??[]));
 let walls=0;
 for(const record of fresh.records){
  await record.scene.createEmbeddedDocuments("Wall",record.additions,{keepId:true});
  walls+=record.additions.length;
 }
 ui.notifications.info("Reedwater: "+walls+" room-edge walls added. "+fresh.custom.length+" customized scenes preserved.");
 return {updated:fresh.records.length,walls,custom:fresh.custom.length};
}
