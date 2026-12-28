import * as R from "./rules.mjs";
import * as E from "./engine.mjs";
export const PORTALS=[
 {id:"passage",name:"Passage — Book 1 to 2",credit:20,cap:30,statCredit:25,statCap:25},
 {id:"momentum",name:"Momentum — Book 2 to 3",credit:30,cap:60,statCredit:50,statCap:75},
 {id:"memory",name:"Memory — Book 3 to 4",credit:40,cap:100,statCredit:75,statCap:150},
 {id:"signal",name:"Signal — Book 4 to 5 (breadth)",credit:30,cap:30,statCredit:100,statCap:250}
];
export const memoryDelta=(marks,credit,cap)=>Math.max(0,Math.min(credit,cap-R.clamp(marks,0,250)));
let busy=false;
export async function portalCredit(a){
 E.requireGM();if(busy)return;busy=true;
 try{
 if(a.type!=="character"||E.combatFor(a))throw Error("Select a hero outside active combat.");
 const previous=a.getFlag(E.ID,"portalMemory")??{},eligible=PORTALS.filter(p=>!previous[p.id]);
 if(!eligible.length)throw Error("All four portal awards are recorded.");
 const skills=a.items.filter(i=>i.type==="skill"),powers=a.items.filter(i=>i.type==="ability"&&i.system.kind!=="bond");
 const f=await E.form("Campaign memory • "+a.name,"<p>Optional once per portal, after a real story transition. Choose one owned base skill, one non-companion power and one attribute. Credit is limited to the shortfall.</p>"+E.field("Crossing",E.select("portal",eligible.map(p=>E.option(p.id,p.name))))+E.field("Focus skill",E.select("skill",[E.option("","None"),...skills.map(i=>E.option(i.id,i.name+" • "+i.system.marks))]))+E.field("Focus power",E.select("power",[E.option("","None"),...powers.map(i=>E.option(i.id,i.name+" • "+i.system.marks))]))+E.field("Attribute",E.select("stat",[E.option("","None"),...Object.keys(R.STATS).map(k=>E.option(k,R.STATS[k]+" • "+a.system.stats[k].marks))])),"Preview");if(!f)return;
 const p=eligible.find(x=>x.id===f.portal);if(!p||a.getFlag(E.ID,"portalMemory")?.[p.id])throw Error("This crossing is already recorded.");
 const selected=[skills.find(x=>x.id===f.skill),powers.find(x=>x.id===f.power)].filter(Boolean);
 const items=selected.map(i=>({id:i.id,name:i.name,old:i.system.marks,delta:memoryDelta(i.system.marks,p.credit,p.cap)}));
 const stat=R.STATS[f.stat]?{key:f.stat,old:a.system.stats[f.stat].marks,delta:memoryDelta(a.system.stats[f.stat].marks,p.statCredit,p.statCap)}:null;
 if(!items.some(x=>x.delta)&&!stat?.delta)throw Error("No selected entry has a shortfall. Nothing to award.");
 const lines=items.map(x=>E.esc(x.name)+" "+x.old+" → "+(x.old+x.delta)).concat(stat?[E.esc(R.STATS[stat.key])+" "+stat.old+" → "+(stat.old+stat.delta)]:[]);
 if(!await E.confirmation("Award memory Marks?","<p>"+lines.join("<br>")+"</p><p>This is a one-time campaign award, not ordinary use. Pending power properties are chosen on the sheet. Existing entries stay intact.</p>"))return;
 if(a.getFlag(E.ID,"portalMemory")?.[p.id]||items.some(x=>a.items.get(x.id)?.system.marks!==x.old)||stat&&a.system.stats[stat.key].marks!==stat.old)throw Error("Data changed. Preview again.");
 // Claim the crossing before writing. On interruption, GM must inspect pending snapshot; never auto-repeat it.
 const snapshot={status:"pending",items,stat,time:Date.now()};await a.setFlag(E.ID,"portalMemory",{...(a.getFlag(E.ID,"portalMemory")??{}),[p.id]:snapshot});
 if(items.length)await a.updateEmbeddedDocuments("Item",items.map(x=>({_id:x.id,"system.marks":x.old+x.delta})));
 if(stat)await a.update({["system.stats."+stat.key+".marks"]:stat.old+stat.delta});
 await a.setFlag(E.ID,"portalMemory",{...(a.getFlag(E.ID,"portalMemory")??{}),[p.id]:{...snapshot,status:"complete"}});
 await E.chat(a,"Portal memory • "+p.name,"<p>"+lines.join("<br>")+"</p><p>Choose earned legal properties on the sheet.</p>");
 }finally{busy=false;}
}
