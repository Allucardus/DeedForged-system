// The sheet previews the normal roll. The roll dialog still chooses the
// weapon, specialization, effort and effects for this particular use.
import * as AP from "./ability-points.mjs";
import * as WP from "./weapon-points.mjs";
import * as UR from "./unified-runtime.mjs";
import {DICE, PROPS} from "./rules.mjs";
import {skillDice} from "./unified-skill-rules.mjs";
import {advancementAllowed} from "./next-rules.mjs";
import {BASE_SKILLS} from "./skill-system.mjs";

export function governingOptions(item, map) {
  const current = item.system.rollSkill || "";
  const fallback = UR.linkedName({type:item.type, name:item.name,
    system:{catalog:item.system.catalog}}, map);
  // Keep custom skill names intact when a GM edits a different field.
  const names = [...new Set([...BASE_SKILLS, current].filter(Boolean))].sort();
  return [{value:"", label:fallback ? "Default · "+fallback : "Unassigned", selected:!current},
    ...names.map(value => ({value, label:value, selected:value === current}))];
}

function basePool(actor, item, map) {
  const name = UR.linkedName(item,map);
  if (!name) return "GM assignment needed";
  const state = UR.skillState(actor,item,null,map);
  try {
    const dice = skillDice(state.rank,state.training);
    return state.name+" · "+(dice.length > 1 ? dice.length : "")+DICE[dice[0].rank];
  } catch {
    // A damaged training record shouldn't prevent the sheet from opening.
    return name+" · Check training";
  }
}

export function pointDisplay(actor, item, engine) {
  if (!actor || actor.type !== "character") return null;
  const s = item.system;
  if (item.type === "weapon" && !WP.fixed(actor,item)) {
    const wp = engine.weaponPoints(actor,item);
    return {badge:wp+" WP", effects:engine.weaponEffectProperties(item),
      source:engine.masteryItem(actor,item)?.name, skill:s.skill,
      thrown:s.thrownRange > 0 ? {badge:engine.weaponPoints(actor,item,true)+" WP",
        effects:engine.weaponEffectProperties(item,true), range:s.thrownRange} : null};
  }
  if (item.type !== "ability" || AP.fixedEffects(actor,item)) return null;
  const skill = basePool(actor,item,engine.abilitySkillMap);
  const locked = !advancementAllowed(actor,item);
  if (engine.passiveConcentration(item)) return {badge:"Passive",skill,locked,passive:true};
  const ap = engine.abilityPoints(actor,item);
  const martial = engine.characterTechnique(actor,item);
  const wp = martial ? engine.weaponPoints(actor,item) : 0;
  const opts = {allowed:engine.effectiveAllowed(item), recoveryCap:engine.recoveryCapFor(actor,item), mastery:martial};
  const keys = AP.KEYS.filter(k => opts.allowed.includes(k));
  let preset = AP.preset(actor,item,opts);
  // A technique spends from one shared budget. Harm comes from the weapon
  // and is recalculated if a different weapon is chosen at roll time.
  const total = Math.max(ap,wp);
  if (martial) preset = WP.techniquePreset({abilityRank:ap,weaponRank:wp,...opts,preset});
  const defaults = AP.KEYS.filter(k => preset[k]).map(k => PROPS[k]+" "+preset[k]).join(" · ");
  return {skill,locked,ap,wp,martial,total,defaults,canEdit:!locked && ap>0 && keys.length>0,
    badge:martial ? total+" shared" : ap+" AP", effects:keys.map(k=>PROPS[k]).join(", "),
    range:engine.abilityRange(item)+5*preset.R, harm:1+preset.H};
}
