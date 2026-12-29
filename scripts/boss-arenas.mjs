import * as E from "./engine.mjs";
const level="dfbossarena00001";
export function arenaSceneSource(a){
 if(a.width!==2400||a.height!==1800||a.grid!==100||a.distance!==5||!/^systems\/deedforged\/assets\/fractured-horizon\/[a-z-]+\.webp$/.test(a.art))throw Error("Invalid arena dimensions or art.");
 return {name:a.name,width:a.width,height:a.height,padding:0,levels:[{_id:level,name:"Arena",elevation:{bottom:0,top:10},background:{src:a.art}}],initialLevel:level,grid:{type:1,size:a.grid,distance:a.distance,units:"ft",diagonals:1,alpha:.23,color:"#d8cdb8"},tokenVision:false,active:false,navigation:false,thumb:a.art,flags:{[E.ID]:{bossArena:a.id}},tokens:[],walls:[],lights:[],drawings:[],tiles:[],sounds:[],regions:[],templates:[],notes:[]};
}
let running=false;
export async function openBossArena(){
 E.requireGM();if(running)return;running=true;
 try{
  const response=await fetch(foundry.utils.getRoute("systems/deedforged/data/boss-arenas.json"));if(!response.ok)throw Error("Cannot load arena data.");
  const list=await response.json(),f=await E.form("Fractured Horizon • boss arena",'<p>Grid: 24 × 18 squares, 5 ft each, 100 px per square. Maps are planning layouts with no walls or actors. Refer to the PDF GM key.</p>'+E.field("Arena",E.select("id",list.map(a=>E.option(a.id,a.name)))),"Create / open");if(!f)return;
  const a=list.find(a=>a.id===f.id);if(!a)throw Error("Select an arena.");
  let scene=game.scenes.contents.find(s=>s.getFlag(E.ID,"bossArena")===a.id);if(!scene)scene=await foundry.documents.Scene.create(arenaSceneSource(a));
  await scene?.view();if(a.balance047)await E.form("Solo balance • "+a.balance047.name,"<p><b>PH "+a.balance047.ph+" / MH "+a.balance047.mh+"</b></p><p><b>Phase:</b> "+E.esc(a.balance047.phase)+"</p><p>"+E.esc(a.balance047.note)+"</p><p><b>Objective:</b> "+E.esc(a.goals)+"</p><p><b>Lair:</b> "+E.esc(a.lair)+"</p>","Close");ui.notifications.info("Arena ready. Add tokens and walls as needed; activate when ready.");
 }finally{running=false;}
}
