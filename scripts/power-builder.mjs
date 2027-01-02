import {parseTags} from "./mechanical-tags.mjs";
import {identityKey,tidy} from "./identity.mjs";
import * as A from "./abilities.mjs";
import * as R from "./rules.mjs";
import * as G from "./equipment.mjs";
import * as SK from "./skill-system.mjs";
import {esc,toneFor} from "./choices.mjs";
import {issue,validation,readFields} from "./validated-dialog.mjs";
const norm=s=>String(s??"").trim().toLowerCase();
const truth=v=>v===true||v==="on"||v==="true"||v==="1";
const boolAttr=v=>truth(v)?" checked":"";
const opt=(key,label,current,disabled=false)=>`<option value="${esc(key)}"${String(key)===String(current??"")?" selected":""}${disabled?" disabled":""}>${esc(label)}</option>`;
const dropdown=(name,options,current,placeholder="")=>`<select name="${name}">${placeholder?opt("",placeholder,current):""}${options.map(([k,v])=>opt(k,v,current)).join("")}</select>`;
const label=(text,html,extra="")=>`<label class="df-builder-field" ${extra}><span>${text}</span>${html}</label>`;
const required=text=>`${esc(text)} <span class="df-required" aria-label="required">*</span>`;
const check=(name,text,raw)=>`<label class="df-builder-check"><input type="checkbox" name="${name}"${boolAttr(raw[name])}><span>${esc(text)}</span></label>`;
const panel=(title,body,cls="",extra="")=>`<section class="df-builder-panel ${cls}" ${extra}><h3>${esc(title)}</h3>${body}</section>`;
const propsHint={P:"Die size (RP → d10)",Q:"Extra dice (≤ Power)",R:"+5 ft. per rank",A:"One selected 5-ft square; standard templates cost 4",D:"Longer effect",H:"+1 Harm per rank",V:"+1 Recovery (base 2; specialty 3; mastery 4)"};
const kindsByGroup={Combat:["physical","mental","control","defense"],"Recovery and support":["heal-ph","heal-mh","cleanse"],Other:["utility","bond"]};
export function powerContext(raw){
 const kind=String(raw.kind??""),damaging=["physical","mental"].includes(kind),support=R.supportKind(kind),defense=kind==="defense",bond=kind==="bond",control=kind==="control";
 const target=defense?"touch":raw.target??(truth(raw.self)?"self":truth(raw.ranged)?"ranged":"touch"),self=target==="self",ranged=target==="ranged";
 const canArea=!self&&!defense&&(damaging||support||control),area=canArea&&truth(raw.area);
 const minCost=R.healKind(kind)||kind==="cleanse"||area?2:1;
 return {kind,damaging,support,defense,bond,control,target,self,ranged,canArea,area,minCost,canSelf:!damaging&&!control&&!defense&&!bond,canDuration:!damaging&&!support&&!defense&&!bond,canReact:!defense&&!bond&&minCost===1};
}
export function normalizedPower(raw){
 const c=powerContext(raw);return {...raw,name:String(raw.name??"").trim(),description:String(raw.description??"").trim(),originTrait:c.bond?"":tidy(raw.originTrait),kind:c.kind,stat:c.bond?"PRE":String(raw.stat??""),cost:c.defense?1:raw.cost??1,range:c.ranged?raw.range:5,parent:c.bond?"":String(raw.parent??"").trim(),self:c.self,ranged:c.ranged,area:c.area,longRange:c.ranged&&truth(raw.longRange),reaction:c.canReact&&truth(raw.reaction),rangeUpgrade:!c.self&&!c.defense&&truth(raw.rangeUpgrade),areaUpgrade:c.canArea&&truth(raw.areaUpgrade),duration:c.canDuration&&truth(raw.duration),approved:truth(raw.approved)};
}
function makePower(f,ctx){
 const data=A.buildAbility(f,{gm:ctx.gm,skills:ctx.skills});
 data.system.originTrait=f.originTrait||"";
 const selected=(ctx.originTraits??[]).find(t=>identityKey(t.name)===identityKey(f.originTrait));
 if(selected?.tags?.length){data.system.traitRequirements={version:1,all:(selected.tags.includes(f.mechanicalTag)?f.mechanicalTag:parseTags(selected.tags)[0]),any:"",none:""};data.system.originTrait="";}
 if(data.system.kind!=="bond"){const linked=ctx.catalog.find(x=>x.type==="specialization"&&norm(x.name)===norm(data.system.parent));data.system.rollSkill=linked?.system.parent||data.system.rollSkill;}
 if(["physical","mental"].includes(data.system.kind)){
  data.system.damageType=f.damageType;
  const spec=ctx.catalog.find(x=>x.type==="specialization"&&x.name===data.system.parent&&["Melee Combat","Ranged Combat"].includes(x.system.parent));
  if(!ctx.companionOnly&&(spec||["Melee Combat","Ranged Combat","Unarmed Combat"].includes(data.system.parent))){data.system.masterySkill=spec?.name??"weapon";data.system.allowed=data.system.allowed.replaceAll("H","");}
 }
 return data;
}
function previewPower(raw,ctx){
 const f=normalizedPower(raw);if(!Object.hasOwn(A.KINDS,f.kind)||ctx.excludeBond&&f.kind==="bond")return null;
 try{return makePower({...f,name:f.name||"Preview",stat:Object.hasOwn(R.STATS,f.stat)?f.stat:"MIG",description:f.description||"Preview",cost:Math.max(powerContext(raw).minCost,Number(f.cost)||1),range:f.ranged&&Number(f.range)>=5&&Number(f.range)%5===0?Number(f.range):5,parent:ctx.skills.some(s=>norm(s)===norm(f.parent))?f.parent:ctx.skills[0],approved:true},{...ctx,gm:true});}catch{return null;}
}
export function validateUpgrade(raw,power,rank,{prefix="prop_",custom=true}={}){
 const props=R.emptyProps();if(power.system.kind==="bond")return validation([],props);
 if(!custom)return validation([],props);
 const allowed=String(power.system.allowed??"");for(const p of Object.keys(props))if(allowed.includes(p))props[p]=Number(raw[prefix+p]??0);
 const errors=[];const sum=Object.values(props).reduce((a,b)=>a+b,0);
 if(Object.entries(props).some(([p,n])=>!Number.isInteger(n)||n<0||n>(p==="V"?2:4)))errors.push(issue(prefix+"P","Use whole upgrade points within each property's limit."));
 if(Number.isFinite(sum)&&sum>rank)errors.push(issue(prefix+"P",`Set a preset of up to ${rank} Ability ${rank===1?"point":"points"} (${sum} assigned).`));
 if(props.P||props.Q)errors.push(issue(prefix+"Q","Dice belong to Skills, not abilities."));
 if(!errors.length&&!SK.validStartProps(props,power.system,rank))errors.push(issue(prefix+"P","Choose only legal upgrades for this power."));
 return validation(errors,props);
}
export function validatePower(raw,ctx){
 const f=normalizedPower(raw),c=powerContext(raw),errors=[];let data=null;
 if(!f.name||f.name.length>100)errors.push(issue("name","Enter a name (1–100 characters)."));
 else if(SK.isBasicDefenseName(f.name)||SK.isGeneralCheck(f.name)||ctx.catalog.some(x=>["skill","specialization"].includes(x.type)&&norm(x.name)===norm(f.name)))errors.push(issue("name","Choose a power name that is not a skill or basic defense."));
 else if(ctx.names().some(n=>norm(n)===norm(f.name)))errors.push(issue("name","A power with that name already exists. Give this variant a different name."));
 if(!Object.hasOwn(A.KINDS,f.kind)||ctx.excludeBond&&c.bond)errors.push(issue("kind","Choose an effect type."));
 if(!c.bond){
  if(!f.description)errors.push(issue("description","Describe what the power does and any limits."));
  if(!Object.hasOwn(R.STATS,f.stat))errors.push(issue("stat","Choose the attribute used for the roll."));
  if(c.damaging&&!Object.hasOwn(G.DAMAGE_TYPES,f.damageType))errors.push(issue("damageType","Choose the damage type."));
  if(!c.defense&&(!Number.isInteger(Number(f.cost))||Number(f.cost)<c.minCost||Number(f.cost)>3))errors.push(issue("cost",`Choose ${c.minCost}–3 actions for this effect.`));
  if(c.self&&!c.canSelf)errors.push(issue("target","Attacks and control powers cannot target only yourself."));
  if(c.ranged&&(!String(f.range??"").trim()||!Number.isInteger(Number(f.range))||Number(f.range)<5||Number(f.range)>10000||Number(f.range)%5!==0))errors.push(issue("range","Enter a range of 5–10,000 feet, in 5-foot steps."));
  if(!ctx.skills.some(s=>norm(s)===norm(f.parent)))errors.push(issue("parent","Choose the governing Skill."));
 }
 if(f.mechanicalTag&&f.originTrait&&!(ctx.originTraits??[]).find(t=>identityKey(t.name)===identityKey(f.originTrait))?.tags?.includes(f.mechanicalTag))errors.push(issue("mechanicalTag","Choose a capability tag of the selected trait."));
 if(f.originTrait&&!(ctx.originTraits??[]).some(t=>identityKey(t.name)===identityKey(f.originTrait)))errors.push(issue("originTrait","Choose one of your four selected traits, or leave this power unrestricted."));
 if(!ctx.gm&&!f.approved)errors.push(issue("approved","Confirm that your GM approved the power."));
 if(!errors.length){
  try{data=makePower(f,ctx);}catch(e){const message=e.message??String(e),field=/range/i.test(message)?"range":/action|reaction/i.test(message)?"cost":/skill/i.test(message)?"parent":/area|target|self/i.test(message)?"target":"kind";errors.push(issue(field,message));}
 }
 if(data&&ctx.startingRank){const result=validateUpgrade(raw,data,ctx.startingRank,{custom:truth(raw.customUpgrades)});errors.push(...result.errors);data.system.marks=R.THRESHOLDS.skill[ctx.startingRank];data.system.props=result.value;}
 return validation(errors,data);
}
export function powerFormHTML(raw,ctx){
 const kinds=Object.entries(kindsByGroup).map(([group,keys])=>`<optgroup label="${esc(group)}">${keys.filter(k=>!ctx.excludeBond||k!=="bond").map(k=>opt(k,A.KINDS[k],raw.kind)).join("")}</optgroup>`).join("");
 const target=raw.target??powerContext(raw).target;
 const title=ctx.startingRank?`<div class="df-builder-lead"><strong>Starting power ${esc(ctx.slot||"")}</strong><span>Rank ${ctx.startingRank} · ${R.THRESHOLDS.skill[ctx.startingRank]} Marks · saved when you finish this power</span></div>`:'<div class="df-builder-lead"><strong>Design a power</strong><span>New powers begin at Raw Potential.</span></div>';
 const header=panel("Identity",`<div class="df-builder-grid">${label(required("Name"),`<input name="name" maxlength="100" value="${esc(raw.name??"")}" placeholder="e.g. Frost Blade" autocomplete="off">`)}${label(required("Effect type"),`<select name="kind">${opt("","Choose effect type",raw.kind)}${kinds}</select>`)}${(ctx.originTraits??[]).length?label("Origin trait required (optional)",dropdown("originTrait",ctx.originTraits.map(t=>[t.name,t.name+" · "+t.origin]),raw.originTrait,"None — any origin"),'data-power-show="nonbond"'):""}${(ctx.originTraits??[]).some(t=>t.tags?.length)?label("Capability tag (optional)",dropdown("mechanicalTag",(ctx.originTraits??[]).flatMap(t=>(t.tags??[]).map(tag=>[tag,tag+" · "+t.name])),raw.mechanicalTag,"Use selected trait's first tag"),'data-power-show="nonbond"'):""}${label(required("What does it do?"),`<textarea name="description" rows="2" placeholder="Describe what it does and any limits.">${esc(raw.description??"")}</textarea>`,`data-power-show="nonbond"`)}</div><p data-power-show="bond" class="df-builder-help" hidden>A bond uses one power slot and opens a companion sheet. No attack, damage type, range or upgrade choices are needed.</p>`,"df-tone-power");
 const mechanics=panel("Roll and effect",`<div class="df-builder-grid">${label(required("Attribute"),dropdown("stat",Object.entries(R.STATS).map(([k,v])=>[k,v+" ("+k+")"]),raw.stat,"Choose attribute"))}${label(required("Damage type"),dropdown("damageType",Object.entries(G.DAMAGE_TYPES),raw.damageType,"Choose damage type"),'data-power-show="attack"')}${label("Governing Skill (required)",dropdown("parent",ctx.skills.map(s=>[s,s]),raw.parent,"None"),'data-power-show="nonbond"')}</div>`,"df-tone-control",'data-power-show="nonbond"');
 const use=panel("Actions and reach",`<div class="df-builder-grid">${label(required("Actions"),dropdown("cost",[[1,"1 action"],[2,"2 actions"],[3,"3 actions"]],raw.cost??1),'data-power-show="active"')}${label(required("Reach"),dropdown("target",[["touch","Touch / melee (5 ft.)"],["ranged","Ranged"],["self","Self only"]],target),'data-power-show="active"')}${label(required("Normal range (feet)"),`<input type="number" name="range" min="5" max="10000" step="5" value="${esc(raw.range??5)}">`,'data-power-show="ranged"')}</div><p class="df-builder-help" data-power-use-help>Healing, cleansing and innate area effects require at least 2 actions.</p>`,"df-tone-movement",'data-power-show="nonbond"');
 const options=`<details class="df-builder-panel df-tone-neutral df-builder-options" data-power-show="extras"><summary>Optional traits and upgrade paths</summary><div class="df-builder-check-grid"><div data-power-show="ranged">${check("longRange","Long-range (cannot fire close to foes)",raw)}</div><div data-power-show="canReact">${check("reaction","Reaction (one action equivalent)",raw)}</div><div data-power-show="canArea">${check("area","Innate area (minimum 2 actions)",raw)}</div><div data-power-show="rangePath">${check("rangeUpgrade","Allow future Range upgrades",raw)}</div><div data-power-show="areaPath">${check("areaUpgrade","Allow future Area upgrades",raw)}</div><div data-power-show="duration">${check("duration","Allow Duration upgrades",raw)}</div></div></details>`;
 const upgrades=ctx.startingRank?panel("Starting upgrades",`<p class="df-builder-help" data-power-budget>Up to ${ctx.startingRank} effect upgrades. Unspent points may be assigned later. You can change the allocation below.</p>${check("customUpgrades","Customize starting upgrades",raw)}<div class="df-builder-props" data-power-show="customProps" hidden>${Object.entries(R.PROPS).map(([k,v])=>`<label data-power-prop="${k}"><span>${esc(v)}</span><input type="number" name="prop_${k}" min="0" max="${k==="V"?2:4}" step="1" value="${esc(raw['prop_'+k]??(k==="P"?ctx.startingRank:0))}"><small>${esc(propsHint[k])}</small></label>`).join("")}</div>`,"df-tone-skills",'data-power-show="nonbond"'):"";
 return `<div class="df-power-builder">${title}<div class="df-builder-readout" data-power-preview>Choose an effect and attribute to preview the power.</div>${header}${mechanics}${use}${options}${upgrades}${!ctx.gm?panel("GM approval",check("approved","My GM approved this design",raw),"df-tone-defense"):""}</div>`;
}
// All updates happen in the existing DOM. Hidden controls are disabled so stale
// choices cannot be submitted. Switching effect types never closes the dialog.
export function wirePowerForm(root,form,ctx){
 if(form.dataset.dfPowerWired)return;form.dataset.dfPowerWired="1";
 const control=n=>form.elements.namedItem(n);
 const show=(key,value)=>root.querySelectorAll(`[data-power-show="${key}"]`).forEach(el=>el.hidden=!value);
 const refresh=()=>{
  // Read even the currently disabled controls when deciding which controls reappear.
  const raw=Object.fromEntries([...form.elements].filter(el=>el.name&&(!["radio","checkbox"].includes(el.type)||el.checked)).map(el=>[el.name,el.value]));
  let c=powerContext(raw);const target=control("target"),cost=control("cost"),area=control("area"),reaction=control("reaction");
  if(target?.options){for(const o of target.options)if(o.value==="self")o.disabled=!c.canSelf;if(!c.canSelf&&target.value==="self"){target.value="touch";raw.target="touch";c=powerContext(raw);}}
  if(cost?.options){for(const o of cost.options)o.disabled=Number(o.value)<c.minCost;if(Number(cost.value)<c.minCost)cost.value=String(c.minCost);if(c.canReact&&reaction?.checked)cost.value="1";}
  show("nonbond",!c.bond);show("bond",c.bond);show("attack",c.damaging);show("active",!c.defense&&!c.bond);show("ranged",c.ranged&&!c.bond&&!c.defense);show("extras",!!c.kind&&!c.defense&&!c.bond);
  show("canReact",c.canReact);show("canArea",c.canArea);show("rangePath",!c.self&&!c.ranged&&!c.defense&&!c.bond);show("areaPath",c.canArea&&!c.area);show("duration",c.canDuration);show("customProps",!c.bond&&!!control("customUpgrades")?.checked);
  const useHelp=root.querySelector("[data-power-use-help]");if(useHelp)useHelp.textContent=c.defense?"Defense uses the free first defense or the shared reaction. No separate range or action choice.":c.minCost===2?"This effect requires at least 2 actions.":"Touch is 5 feet. Ranged attacks use the normal range and range rules.";
  // A preview uses the same constructor as the stored power. First enable the
  // visible controls so FormData contains only the currently valid choices.
  for(const el of form.elements){if(el.name&&el.closest?.(".df-power-builder"))el.disabled=!!el.closest("[hidden]");}
  const selected=readFields(form);const preview=previewPower(selected,ctx);
  const allowed=preview?.system.allowed??"";
  for(const box of root.querySelectorAll("[data-power-prop]")){const visible=allowed.includes(box.dataset.powerProp);box.hidden=!visible;const input=box.querySelector("input");if(input)input.disabled=!visible||!!box.parentElement.closest("[hidden]");}
  const current=readFields(form),readout=root.querySelector("[data-power-preview]"),budget=root.querySelector("[data-power-budget]");
  if(readout){readout.dataset.tone=toneFor(c.kind);readout.textContent=c.bond?"Companion Bond · one starter power slot":preview?`${A.KINDS[c.kind]} · ${R.STATS[preview.system.attributes]} · ${preview.system.reaction?"reaction":preview.system.cost+" action(s)"} · ${preview.system.self?"self":preview.system.baseRange+" ft."}${c.damaging&&G.DAMAGE_TYPES[current.damageType]?" · "+G.DAMAGE_TYPES[current.damageType]+" damage":""}`:"Choose an effect and attribute to preview the power.";}
  if(budget&&ctx.startingRank){const custom=!!control("customUpgrades")?.checked;if(custom){const n=Object.keys(R.PROPS).filter(k=>allowed.includes(k)).reduce((total,k)=>total+Number(current["prop_"+k]??0),0);budget.textContent=`${n} / ${ctx.startingRank} upgrade points assigned. Unspent effect points remain available.`;budget.dataset.state=n<=ctx.startingRank?"ready":"missing";}else{budget.textContent=`No automatic effect allocation. Choose optional upgrades now or later.`;budget.dataset.state="ready";}}
 };
 form.addEventListener("input",refresh);form.addEventListener("change",refresh);refresh();
}
