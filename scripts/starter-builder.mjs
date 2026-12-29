import * as R from "./rules.mjs";
import * as SK from "./skill-system.mjs";
import {esc} from "./choices.mjs";
import {issue,validation} from "./validated-dialog.mjs";
const norm=s=>String(s??"").trim().toLowerCase();
const truth=v=>v===true||v==="on"||v==="1"||v==="true";
export const starterSkills=a=>a.items.filter(x=>x.type==="skill"&&!SK.isGeneralCheck(x.name));
export const starterPowers=a=>a.items.filter(x=>x.type==="ability");
export const legacyBond=a=>a.items.find(x=>x.type==="companion"&&!x.system.legacyBondId);
export const powerCap=a=>legacyBond(a)?2:3;
export const starterProgress=a=>({skills:starterSkills(a).length,powers:starterPowers(a).length+(legacyBond(a)?1:0),tier:a.system.starterDraft?.tier||a.system.startingTier||"",resuming:!!a.system.starterDraft?.tier||starterSkills(a).length>0||starterPowers(a).length>0});
export const selectedSkills=raw=>Object.entries(raw).filter(([k,v])=>/^skill\d+$/.test(k)&&String(v??"").trim()).map(([,v])=>String(v).trim());
export function validateSkills(raw,{existing,available,lockedTier="",lockedStat="",oneShot=false,bond=null}){
 const errors=[],tier=SK.startTier(lockedTier||raw.tier||"Novice"),chosen=selectedSkills(raw),need=5-existing.length;
 const picked=chosen.map(n=>available.find(x=>norm(x.name)===norm(n)));
 if(chosen.length!==need)errors.push(issue("",`Choose exactly ${need} more ${need===1?"skill":"skills"} (${chosen.length} selected).`));
 if(picked.some(x=>!x)||new Set(chosen.map(norm)).size!==chosen.length)errors.push(issue("","Choose different base skills from the list."));
 if(existing.some(x=>!SK.BASE_SKILLS.includes(x.name))||new Set(existing.map(x=>norm(x.name))).size!==existing.length)errors.push(issue("","Remove unlisted or duplicate existing base skills from your character sheet before continuing."));
 if(bond&&![...existing,...picked.filter(Boolean)].some(x=>x.name===bond.system.commandSkill))errors.push(issue("","Include the companion's command skill among the five base skills."));
 const bonus=lockedTier?oneShot:truth(raw.oneShotMarks);
 if(bonus&&tier.rank!==1)errors.push(issue("tier","The optional 40 bonus Marks are only for Novice heroes."));
 const startingStat=lockedStat||String(raw.startingStat??"");
 if(tier.rank===1&&!Object.hasOwn(R.STATS,startingStat))errors.push(issue("startingStat","Choose one trained starting attribute."));
 return validation(errors,{tier,oneShot:bonus,picked,startingStat:tier.rank===1?startingStat:""});
}
export function skillsHTML(raw,ctx){
 const {existing,available,lockedTier,lockedStat,oneShot}=ctx,need=5-existing.length,selected=new Set(selectedSkills(raw).map(norm));
 const tier=lockedTier||raw.tier||"Novice";const opts=SK.START_TIERS.map(t=>`<option value="${esc(t.name)}"${tier===t.name?" selected":""}>${esc(t.name)} · rank ${t.rank} · ${t.marks} Marks</option>`).join("");
 const tierInfo=lockedTier?`<p><strong>${esc(lockedTier)}</strong> · starting tier is already saved.</p>`:`<label class="df-builder-field"><span>Starting tier</span><select name="tier">${opts}</select></label><label class="df-builder-check"><input type="checkbox" name="oneShotMarks"${truth(raw.oneShotMarks)?" checked":""}><span>Optional Novice one-shot: GM approved 40 bonus Marks</span></label>`;
 const statField=lockedStat?`<p>Trained attribute: <strong>${esc(R.STATS[lockedStat])}</strong></p>`:`<label class="df-builder-field"><span>Novice trained attribute</span><select name="startingStat"><option value="">Choose one attribute</option>${Object.entries(R.STATS).map(([k,v])=>`<option value="${k}"${raw.startingStat===k?" selected":""}>${esc(v)} · d4</option>`).join("")}</select></label>`;
 return `<div class="df-starter-builder"><div class="df-builder-lead"><strong>1. Choose starting skills</strong><span>2. Design powers · 3. Finish</span></div><section class="df-builder-panel df-tone-skills"><h3>Starting tier</h3>${tierInfo}${statField}<p class="df-builder-help" data-tier-help>Novice: choose one d4 attribute, 7 PH and 7 MH. Higher starting tiers grant health Marks and train all attributes. Movement starts at 10 feet.${lockedTier&&oneShot?" 40 one-shot Marks are reserved for the final step.":""}</p></section><section class="df-builder-panel df-tone-skills"><h3>Choose five base skills <span class="df-count-chip" data-skill-count>${existing.length} / 5</span></h3>${existing.length?`<p class="df-builder-help">Already saved: ${existing.map(x=>esc(x.name)).join(", ")}</p>`:""}${need?`<div class="df-starter-skill-grid">${available.map((x,j)=>`<label class="df-skill-check"><input type="checkbox" name="skill${j}" value="${esc(x.name)}"${selected.has(norm(x.name))?" checked":""}><span>${esc(x.name)}</span></label>`).join("")}</div>`:'<p class="df-builder-help">All five skills are already on your sheet.</p>'}</section><p class="df-builder-help">Your skills and starting tier are saved before power design opens. Canceling a later step does not remove them.</p></div>`;
}
export function wireSkills(root,form,ctx){
 const n=root.querySelector("[data-skill-count]"),tierEl=form.elements.namedItem("tier"),bonus=form.elements.namedItem("oneShotMarks"),stat=form.elements.namedItem("startingStat"),help=root.querySelector("[data-tier-help]");
 const refresh=()=>{const count=ctx.existing.length+[...form.elements].filter(el=>/^skill\d+$/.test(el.name)&&el.checked).length;if(n){n.textContent=`${count} / 5`;n.dataset.state=count===5?"ready":"missing";}const tier=SK.startTier(tierEl?.value||ctx.lockedTier);if(bonus){bonus.disabled=tier.rank!==1;if(bonus.disabled)bonus.checked=false;}if(stat)stat.disabled=tier.rank!==1;if(help)help.textContent=`${tier.name}: ${tier.marks} Marks per chosen skill and power; ${tier.rank===1?"one attribute at 25 Marks, others at 0": "all attributes at "+tier.statMarks+" Marks"}. PH/MH start at ${tier.health} each (${tier.healthMarks} health Marks each); movement 10 feet.`;};
 form.addEventListener("input",refresh);form.addEventListener("change",refresh);refresh();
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
