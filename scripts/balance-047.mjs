// Opt-in existing-world conversion. New stock documents already use this revision.
// Do not infer ownership, rename actors, overwrite custom gear or reset Marks.
import * as R from "./rules.mjs";
import * as E from "./engine.mjs";
const flag="balance047";
export function healthPatch(system,maxima){
 const patch={};
 for(const [j,key] of ["ph","mh"].entries()){
  const old=system[key],max=maxima[j];
  if(!old||!Number.isInteger(max)||max<1||!Number.isInteger(old.max)||!Number.isInteger(old.value))return null;
  const value=old.value===0?0:Math.max(0,max-(old.max-old.value));
  if(old.value>0&&value===0)return null; // A balance update must never knock out a living actor.
  patch["system."+key+".max"]=max;
  patch["system."+key+".value"]=value;
 }
 return patch;
}
export function candidate(a,profiles){
 const s=a.system??{},old=[s.ph?.max,s.mh?.max];
 if(a.getFlag?.("deedforged",flag)||old.some(x=>!Number.isInteger(x)))return null;
 if(a.type==="character"){
  const expected=["ph","mh"].map(k=>R.healthMaximum(R.rank(s.healthMarks?.[k]??0,"health"),10));
  if(old.some((x,i)=>x!==expected[i]))return null;
  const maxima=expected.map(x=>x-3),patch=healthPatch(s,maxima);
  if(!patch)return null;
  return {a,old,maxima,patch,selectStat:s.starterChosen&&!s.startingAttribute&&(!s.startingTier||s.startingTier==="Novice")};
 }
 if(a.type==="creature"){
  const matches=profiles.filter(x=>x.type==="creature"&&x.name===a.name&&x.old.every((n,i)=>n===old[i])&&x.old.some((n,i)=>n!==x.new[i]));
  if(!matches.length||matches.some(x=>x.new.join()!==matches[0].new.join()))return null;
  const p=matches[0],patch=healthPatch(s,p.new);
  if(!patch)return null;
  return {a,old,maxima:p.new,patch,selectStat:false};
 }
 return null;
}
export async function previewBalance047(){
 if(!game.user.isGM)throw Error("Only the GM can review balance conversion.");
 if(Array.from(game.combats??[]).some(c=>c.started))throw Error("End active combats first. Existing round rolls use old rules.");
 const profiles=(await (await fetch("systems/deedforged/data/balance-047.json")).json()).profiles;
 const rows=Array.from(game.actors??[]).map(a=>candidate(a,profiles)).filter(Boolean);
 if(!rows.length){ui.notifications.info("No matching old health tracks found. Custom health and new actors are not changed.");return;}
 const field=(row,i)=>`<div style="border-bottom:1px solid #8885;padding:6px"><label><input type="checkbox" name="actor${i}"> ${E.esc(row.a.name)}: PH/MH ${row.old.join("/")} → ${row.maxima.join("/")}</label>${row.selectStat?`<label>Optional missing Novice trained attribute <select name="stat${i}"><option value="">Keep saved attributes</option>${Object.entries(R.STATS).map(([k,v])=>`<option value="${k}">${E.esc(v)}</option>`).join("")}</select></label>`:""}</div>`;
 const response=await E.form("Balance v0.4.7 • review actors","<p>Choose each actor to convert. Existing wounds, Marks, equipment, IDs and custom notes remain. Same-name stock creatures are suggestions only; confirm the identity. Custom maxima, active encounters and actors that would be knocked out are skipped. This does not change existing scene token overrides.</p>"+rows.map(field).join(""),"Review & back up");if(!response)return;
 const selected=rows.map((r,i)=>({...r,i})).filter(r=>["on","true",true,"1"].includes(response["actor"+r.i]));if(!selected.length)return;
 if(!await E.confirmation("Apply selected balance changes",`<p>Download a JSON backup and apply the reviewed health changes to ${selected.length} actors? No Marks will be removed. Choosing an attribute raises it to at least 25 Marks, not 25 additional Marks.</p>`))return;
 const save=foundry.utils.saveDataToFile??globalThis.saveDataToFile;
 if(typeof save!=="function")throw Error("Backup API unavailable. No changes made.");
 save(JSON.stringify(selected.map(r=>r.a.toObject()),null,2),"application/json","deedforged-before-balance-047.json");
 let applied=0;for(const row of selected){
  if(Array.from(game.combats??[]).some(c=>c.started))break;
  const current=candidate(row.a,profiles);
  if(!current||JSON.stringify(current.patch)!==JSON.stringify(row.patch))continue; // changed since preview
  const patch={...row.patch,['flags.deedforged.'+flag]:true};
  const choice=response["stat"+row.i];if(current.selectStat&&Object.hasOwn(R.STATS,choice??"")){
   patch["system.stats."+choice+".marks"]=Math.max(25,row.a.system.stats?.[choice]?.marks??0);
   patch["system.startingAttribute"]=choice;
  }
  await row.a.update(patch);applied++;
 }
 ui.notifications.info(`Balance updated ${applied}/${selected.length} checked actors. Review custom and unlinked token actors manually.`);
}
