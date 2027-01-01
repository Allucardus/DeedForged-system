// Apply the v0.4.16 stock classification to native Item compendiums.
// Run with npm's classic-level dependency. IDs and UUIDs of existing items are retained.
import {ClassicLevel} from "classic-level";
import {createHash} from "node:crypto";
import {GOALS,UNIVERSAL_TRAITS} from "../scripts/character-goals.mjs";
const requirements={
 ability:{
  "Keen Senses":"Keen Sense","Heat Sense":"Keen Sense","Interface Probe":"Machine Interface","Repair Self":"Construct","Rapid Ascent":"Winged","River Ear":"Aquatic","Breath Attack":"Elemental Affinity","Innate Illusion":"Arcane Heritage",
  "Masterful Riposte":"Duelist","Perfect Cut":"Disciplined","Guardian’s Oath":"Devoted Guardian","Spirit Question":"Spirit Seeker","Astral Glimpse":"Mystic","Field Calibrate":"Technical Aptitude","Emergency Treatment":"Field Medicine","Unbroken Resolve":"Iron Resolve","Blade Storm":"Martial Training",
  "Rescue Ally":"Protector","Comforting Presence":"Redeemer","Steady Heart":"Steadfast","Disarming Cut":"Liberator","Herbal Remedy":"Healer","Emergency Shelter":"Survivor","Tumble":"Athletic Training","Adaptive Skin":"Adaptable","Beast Shape":"Natural Weapons","Regeneration":"Resilient",
  "Silent Entry":"Quiet Step","Read the Room":"Social Insight","Scan Trace":"Investigator","Safe Mark":"Trailblazer","Restoration":"Restorer","Mediation":"Mediator"
 },
 specialization:{
  "Ritual Practice":"Scholar of Secrets","Cartography":"Pathfinder","Glasswork":"Artisan","Lie Detection":"Truth Seeker","Arbitration":"Advocate","Construction":"Community Builder","Command":"Leader","Empathy":"Empath","Engineering":"Innovator","Nature Magic":"Steward","Observation":"Alertness","Ship Systems":"Seafarer","Balance":"Sure Footed","Dual Wielding":"Quick Reflexes","Improvised Weapons":"Resourceful","Construct Link":"Machine Interface","Timeweaving":"Arcane Study","Spiritbinding":"Spirit Seeker","Interface Security":"Technical Aptitude","Cybernetic Care":"Technical Aptitude","Familiar Binding":"Animal Affinity","Commerce":"Entrepreneur","Contracts":"Deal Broker","Artifice":"Inventor","Dimensional Binding":"Experimentalist","Court Protocol":"Diplomat","Haunt Lore":"Mystic","Psychological Warfare":"Iron Resolve","Infiltration":"Infiltrator"
 }
};
for(const [folder,type] of [["powers","ability"],["skills","specialization"]]){
 const db=new ClassicLevel(new URL("../packs/"+folder,import.meta.url).pathname,{valueEncoding:"json"});
 const seen=new Set();try{for(const [k,v] of await db.iterator().all()){if(!k.startsWith("!items!")||v.type!==type||!requirements[type][v.name])continue;v.system.originTrait=requirements[type][v.name];await db.put(k,v);seen.add(v.name);}
 if(seen.size!==Object.keys(requirements[type]).length)throw Error("Missing classification entries: "+Object.keys(requirements[type]).filter(n=>!seen.has(n)).join(", "));}finally{await db.close();}
}
const db=new ClassicLevel(new URL("../packs/origin-traits",import.meta.url).pathname,{valueEncoding:"json"});
try{
 for(const [category,goalId,name,description] of [
  ...UNIVERSAL_TRAITS.map(([name,description])=>["universal","",name,description]),
  ...GOALS.flatMap(g=>g.traits.map(name=>["goal",g.id,name,"Personal Goal: "+g.title+". "+g.description+" Select this trait separately; it unlocks eligible options but grants no automatic power or bonus."]))
 ]){
  const id=createHash("sha256").update("deedforged-trait-"+category+"-"+name).digest("hex").slice(0,16);
  await db.put("!items!"+id,{_id:id,name,type:"originTrait",img:"systems/deedforged/assets/icons/origin-trait/"+name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+".webp",system:{sourceBook:"Character Goals & Traits v0.4.16",description,originUuids:[],category,goalIds:goalId?[goalId]:[]},folder:null,ownership:{default:0},effects:[],flags:{},sort:0});
 }
}finally{await db.close();}
