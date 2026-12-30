import * as R from "./rules.mjs";
import * as SK from "./skill-system.mjs";
import {esc} from "./choices.mjs";
import {issue,validation} from "./validated-dialog.mjs";
const norm=s=>String(s??"").trim().toLowerCase();
// Saving skills also applies health and attribute Marks. If a player returns
// halfway through a build, switching tiers here would mix two sets of rules.
export function starterRules(draft, settings = game.settings) {
  const saved = Boolean(draft.tier);
  const tier = SK.startTier(saved ? draft.tier : settings.get("deedforged", "startingTier"));
  const oneShot = tier.rank === 1 && (saved
    ? draft.oneShot === true
    : settings.get("deedforged", "allowOneShotMarks") === true);
  return { lockedTier: tier.name, oneShot, saved };
}

export const starterSkills=a=>a.items.filter(x=>x.type==="skill"&&!SK.isGeneralCheck(x.name));
export const starterPowers=a=>a.items.filter(x=>x.type==="ability");
export const legacyBond=a=>a.items.find(x=>x.type==="companion"&&!x.system.legacyBondId);
export const powerCap=a=>legacyBond(a)?2:3;
export const starterProgress=a=>({skills:starterSkills(a).length,powers:starterPowers(a).length+(legacyBond(a)?1:0),tier:a.system.starterDraft?.tier||a.system.startingTier||"",resuming:!!a.system.starterDraft?.tier||starterSkills(a).length>0||starterPowers(a).length>0});
export const selectedSkills=raw=>Object.entries(raw).filter(([k,v])=>/^skill\d+$/.test(k)&&String(v??"").trim()).map(([,v])=>String(v).trim());
export function validateSkills(raw,{existing,available,lockedTier="",lockedStat="",oneShot=false,bond=null}){
 const errors=[],tier=SK.startTier(lockedTier),chosen=selectedSkills(raw),need=5-existing.length;
 const picked=chosen.map(n=>available.find(x=>norm(x.name)===norm(n)));
 if(chosen.length!==need)errors.push(issue("",`Choose exactly ${need} more ${need===1?"skill":"skills"} (${chosen.length} selected).`));
 if(picked.some(x=>!x)||new Set(chosen.map(norm)).size!==chosen.length)errors.push(issue("","Choose different base skills from the list."));
 if(existing.some(x=>!SK.BASE_SKILLS.includes(x.name))||new Set(existing.map(x=>norm(x.name))).size!==existing.length)errors.push(issue("","Remove unlisted or duplicate existing base skills from your character sheet before continuing."));
 if(bond&&![...existing,...picked.filter(Boolean)].some(x=>x.name===bond.system.commandSkill))errors.push(issue("","Include the companion's command skill among the five base skills."));
 // Only accept the player's skill and attribute choices. A stale form from
 // an earlier version may still send the old tier and bonus controls.
 const bonus = oneShot === true;
 if ((raw.tier && raw.tier !== tier.name) || (raw.oneShotMarks && !bonus)) {
   errors.push(issue("", "The GM sets the starting tier and bonus Marks. Reopen the starter build."));
 }
 if(bonus&&tier.rank!==1)errors.push(issue("tier","The optional 40 bonus Marks are only for Novice heroes."));
 const startingStat=lockedStat||String(raw.startingStat??"");
 if(tier.rank===1&&!Object.hasOwn(R.STATS,startingStat))errors.push(issue("startingStat","Choose one trained starting attribute."));
 return validation(errors,{tier,oneShot:bonus,picked,startingStat:tier.rank===1?startingStat:""});
}
export function skillsHTML(raw,ctx){
 const {existing,available,lockedTier,lockedStat,oneShot}=ctx,need=5-existing.length,selected=new Set(selectedSkills(raw).map(norm));
 const tier = SK.startTier(lockedTier);
 const training = tier.rank === 1
   ? "One attribute starts at d4. The others start at d4−1."
   : `All six attributes start with ${tier.statMarks} Marks each.`;
 const tierInfo = `
   <p><strong>${esc(tier.name)}</strong> · ${ctx.saved ? "Saved with this build" : "Set by the GM"}</p>
   <p class="df-builder-help">Rank ${tier.rank} · ${tier.marks} Marks per skill and power · ${tier.health} PH / ${tier.health} MH · 10 ft. movement</p>
   <p class="df-builder-help">${training}</p>
   ${oneShot && tier.rank === 1 ? '<p>Up to 40 one-shot Marks are available after you choose your powers.</p>' : ''}`;
 // Only a Novice needs to pick an attribute. On a resumed build, show
 // the saved choice instead of letting a second attribute receive Marks.
 let statField = "";
 if (tier.rank === 1) {
   if (lockedStat) {
     statField = `<p>Trained attribute: <strong>${esc(R.STATS[lockedStat])}</strong></p>`;
   } else {
     const options = Object.entries(R.STATS).map(([key, name]) =>
       `<option value="${key}"${raw.startingStat === key ? " selected" : ""}>${esc(name)} · d4</option>`
     );
     statField = `<label class="df-builder-field">
       <span>Novice trained attribute</span>
       <select name="startingStat"><option value="">Choose one attribute</option>${options.join("")}</select>
     </label>`;
   }
 }

 const choices = available.map((skill, index) => {
   const checked = selected.has(norm(skill.name)) ? " checked" : "";
   return `<label class="df-skill-check">
     <input type="checkbox" name="skill${index}" value="${esc(skill.name)}"${checked}>
     <span>${esc(skill.name)}</span>
   </label>`;
 });
 return `<div class="df-starter-builder">
   <div class="df-builder-lead">
     <strong>1. Choose starting skills</strong><span>2. Design powers · 3. Finish</span>
   </div>
   <section class="df-builder-panel df-tone-skills">
     <h3>Starting tier</h3>${tierInfo}${statField}
   </section>
   <section class="df-builder-panel df-tone-skills">
     <h3>Choose five base skills <span class="df-count-chip" data-skill-count>${existing.length} / 5</span></h3>
     ${existing.length ? `<p class="df-builder-help">Already saved: ${existing.map(x=>esc(x.name)).join(", ")}</p>` : ""}
     ${need ? `<div class="df-starter-skill-grid">${choices.join("")}</div>`
            : '<p class="df-builder-help">All five skills are already on your sheet.</p>'}
   </section>
   <p class="df-builder-help">Your skills and starting tier are saved before power design opens. Canceling a later step does not remove them.</p>
 </div>`;
}
export function wireSkills(root,form,ctx){
 // The tier is read-only. Only the running skill count changes as you click.
 const counter = root.querySelector("[data-skill-count]");
 if (!counter) return;
 function refresh() {
   const checked = [...form.elements].filter(el => /^skill\d+$/.test(el.name) && el.checked);
   const count = ctx.existing.length + checked.length;
   counter.textContent = `${count} / 5`;
   counter.dataset.state = count === 5 ? "ready" : "missing";
 }
 form.addEventListener("change", refresh);
 refresh();
}
export function bonusHTML(raw,entries){
 const number=(name,value,max)=>`<input type="number" name="${name}" value="${esc(value??0)}" min="0" max="${max}" step="1">`;
 return `<div class="df-starter-builder"><div class="df-builder-lead"><strong>3. Optional one-shot Marks</strong><span data-bonus-count>0 / 40 allocated</span></div><p class="df-builder-help">Up to 20 per chosen skill or power, 25 per attribute. You may save with fewer than 40; unspent Marks are lost. All saved skills and powers stay on your sheet if you cancel.</p><section class="df-builder-panel df-tone-skills"><h3>Chosen skills and powers</h3><div class="df-bonus-grid">${entries.map((x,j)=>`<label>${esc(x.name)} ${number("item"+j,raw['item'+j],20)}</label>`).join("")}</div></section><section class="df-builder-panel df-tone-control"><h3>Attributes</h3><div class="df-bonus-grid">${Object.entries(R.STATS).map(([k,v])=>`<label>${esc(v)} ${number("stat"+k,raw['stat'+k],25)}</label>`).join("")}</div></section></div>`;
}
export function validateBonus(raw,entries){
 const errors=[],items=entries.map((_,j)=>Number(raw['item'+j]??0)),stats=Object.keys(R.STATS).map(k=>Number(raw['stat'+k]??0));
 items.forEach((n,j)=>{if(!Number.isInteger(n)||n<0||n>20)errors.push(issue("item"+j,`${entries[j].name}: enter 0–20 whole Marks.`));});
 Object.entries(R.STATS).forEach(([k,v],j)=>{if(!Number.isInteger(stats[j])||stats[j]<0||stats[j]>25)errors.push(issue("stat"+k,`${v}: enter 0–25 whole Marks.`));});
 const total=[...items,...stats].reduce((a,b)=>a+b,0);if(total>40)errors.push(issue("",`Allocate no more than 40 Marks (${total} entered).`));
 if(!errors.length)R.validateStarterBonus(items,stats);return validation(errors,{items,stats});
}
export function wireBonus(root,form){const counter=root.querySelector("[data-bonus-count]");const update=()=>{let total=[...form.elements].filter(e=>e.name&&/^(item\d+|stat[A-Z]{3})$/.test(e.name)).reduce((n,e)=>n+(Number(e.value)||0),0);if(counter){counter.textContent=`${total} / 40 allocated`;counter.dataset.state=total<=40?"ready":"missing";}};form.addEventListener("input",update);update();}
