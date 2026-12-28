// Optional stock-only refresh, preserving custom journal text and item progress.
import * as E from "./engine.mjs";
import {normalizeJournalHTML} from "./reedwater.mjs";
export function planCombatUpdate(data,journals,items){
 const pages=[],descriptions=[];
 const norm=normalizeJournalHTML;
 for(const j of journals)for(const p of Array.from(j.pages??[])){
  const match=data.pages.find(s=>s.name===p.name&&norm(s.previous)===norm(p.text?.content));
  if(match)pages.push({p,content:match.updated});
 }
 for(const i of items){
  const match=data.items.find(s=>s.name===(i.system.catalog||i.name)&&s.type===i.type&&s.previous===i.system.description);
  if(match)descriptions.push({i,content:match.updated});
 }
 return {pages,descriptions};
}
export async function refreshCombatContent(){
 E.requireGM();
 const res=await fetch(foundry.utils.getRoute("systems/deedforged/data/combat-migration.json"));if(!res.ok)throw Error("Combat update data unavailable.");
 const data=await res.json(),plan=()=>planCombatUpdate(data,Array.from(game.journal??[]),[...Array.from(game.items??[]),...Array.from(game.actors??[]).flatMap(a=>Array.from(a.items??[]))]);
 const initial=plan();
 if(!await E.confirmation("Refresh combat rules v0.9","<p>Update "+initial.pages.length+" unchanged journal pages and "+initial.descriptions.length+" unchanged item descriptions. Customized text, character Marks, powers, stats and maps are preserved.</p><p>Use the combat update PDF for any custom text.</p>"))return;
 const fresh=plan();for(const {p,content} of fresh.pages)await p.update({"text.content":content});
 for(const {i,content} of fresh.descriptions)await i.update({"system.description":content});
 ui.notifications.info("Combat rules: "+fresh.pages.length+" pages and "+fresh.descriptions.length+" item descriptions updated. Custom text preserved.");
}
