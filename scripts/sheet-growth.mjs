import {requirementText} from "./mechanical-tags.mjs";
// The sheet only formats earned choices. The rules decide which ones are legal.
import {STATS, DICE, rank} from "./rules.mjs";
import {skillDice, advanceSkillTraining, readSkillTraining, newSkillTraining} from "./unified-skill-rules.mjs";
import {advancementAllowed, chooseSkillPool} from "./next-rules.mjs";
import {isWeaponSpecialization} from "./weapon-points.mjs";

function poolLabel(size, count) {
  return (count > 1 ? String(count) : "") + DICE[size];
}

export function skillDisplay(actor, item, rank, growth) {
  if (item.type !== "skill" && item.type !== "specialization") return {die:DICE[rank]};
  const weaponPoints = isWeaponSpecialization(item);
  const locked = !advancementAllowed(actor, item);
  if (weaponPoints) return {weaponPoints, locked, die:rank + " WP"};
  if (item.type === "specialization") return {specializationPoints:true, locked, die:rank + " SP", choices:[]};

  // A newly earned rank can still be unspent. Show what rolls today.
  const dice = skillDice(rank, item.system.training);
  const choices = growth.choices.map(({size,count}) => ({
    value:size + ":" + count, label:poolLabel(size,count)
  }));
  return {skillPool:true, locked, die:poolLabel(dice[0].rank, dice.length), choices};
}

export function learnedTalents(items) {
  return [...items].filter(i => i.type === "attributeTalent").map(({id,name,type,system:s}) => ({
    id,name,attribute:STATS[s.talentAttribute] ?? s.talentAttribute,
    kind:s.talentKind === "mastery" ? "Mastery" : "Specialization",
    scope:s.talentScope, description:s.description, trait:requirementText({type,system:s})
  })).sort((a,b) => a.name.localeCompare(b.name));
}

// Recheck the selection in case another open sheet spent the rank first.
export async function savePool(actor, item, value, growthFor) {
  if (!actor.isOwner || !item) throw Error("Only the owner can advance this skill.");
  const choice = growthFor(actor,item).choices.find(p => p.size + ":" + p.count === value);
  if (!choice) throw Error("Choose an available dice pool before saving.");
  await chooseSkillPool(item, choice.size, choice.count);
}

// Without a training snapshot, an older item is assumed to have spent every
// rank on die size. Capture its current pool before changing its Marks.
export function trainingChange(item, marks) {
  if (item.type !== "skill") return null;
  const from = rank(item.system.marks), to = rank(marks);
  if (from === to) return null;
  if (to > from) return {training:advanceSkillTraining(from, to, item.system.training)};

  const current = readSkillTraining(from, item.system.training);
  if (current.size + current.quantity <= to) return {training:current};
  // The sheet asks before discarding a pool that no longer fits.
  return {reset:true, training:newSkillTraining(to)};
}

// A direct form submission can skip the sheet's Edit Marks dialog. Add
// training to the same update, without calling item.update a second time.
export function syncSkillMarks(item, change) {
  if (item.parent?.documentName !== "Actor" || item.parent.type !== "character") return;
  if (!["skill","specialization"].includes(item.type)) return;

  const nested = change.system;
  const flat = Object.hasOwn(change, "system.marks");
  const marks = Number(flat ? change["system.marks"] : nested?.marks);
  if (!Number.isSafeInteger(marks) || marks < 0 || marks > 100) return;

  // Roll awards, confirmed resets and migrations may already supply training.
  const trainingKey = key => key === "training" || key.startsWith("training.") || key === "-=training";
  if (Object.keys(nested ?? {}).some(trainingKey) ||
      Object.keys(change).some(key => key.startsWith("system.") && trainingKey(key.slice(7)))) return;

  const next = trainingChange(item, marks);
  if (!next) return;
  if (next.reset) {
    // Foundry pre-update hooks are synchronous. Only the Marks dialog can
    // ask before a rank reduction discards an existing dice allocation.
    throw Error("Use the Marks number on Skills & Stats to confirm the training reset for " + item.name + ".");
  }
  if (flat) change["system.training"] = next.training;
  else nested.training = next.training;
}
