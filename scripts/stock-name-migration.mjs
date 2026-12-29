// Opt-in display name update. Stable catalog keys and all document IDs remain unchanged.
import {requireGM,confirmation,esc} from "./engine.mjs";
const stock=Object.freeze({"divine-smite":["Divine Smite","Dawnstrike"],"second-wind":["Second Wind","Rally Breath"],"greater-restoration":["Greater Restoration","Renew Vitality"],"relentless-endurance":["Relentless Endurance","Unbroken Resolve"]});
export function planStockNames(actors=[],items=[]){
 const docs=[...items,...actors.flatMap(a=>Array.from(a.items??[]))],patches=[];
 for(const i of docs){const pair=stock[i.system?.key];if(i.type!=="ability"||!pair||i.system.catalog!==pair[0])continue;
 const patch={"system.catalog":pair[1]};if(i.name===pair[0])patch.name=pair[1];patches.push({doc:i,patch});}
 for(const a of actors)if(a.type==="creature"&&a.name==="Barrow Wight"&&(/\/barrow-wight\.webp$/.test(a.img??"")||a.flags?.deedforged?.artworkKey==="barrow-wight"))patches.push({doc:a,patch:{name:"Moundbound Shade"}});
 return patches;
}
export async function refreshStockNames(){requireGM();
 const plan=()=>planStockNames(Array.from(game.actors??[]),Array.from(game.items??[]));
 const first=plan();if(!first.length){ui.notifications.info("No matching stock names to update.");return 0;}
 if(!await confirmation("Update stock display names","<p>"+first.length+" identified stock entries can be renamed. Custom item names, Marks, quantities, document IDs, effects and other data are kept.</p><ul>"+first.map(({doc,patch})=>"<li>"+esc(doc.name)+" → "+esc(patch.name??patch["system.catalog"])+"</li>").join("")+"</ul>"))return 0;
 const fresh=plan();for(const {doc,patch} of fresh)await doc.update(patch);ui.notifications.info("Updated "+fresh.length+" stock display names.");return fresh.length;}
