// A pool belongs to a skill, even if Foundry returns the new Items in a
// different order. Use the base skill name until we have actual Item IDs.
import {mark, rank} from "./rules.mjs";
import {skillPools, trainingForPool} from "./next-rules.mjs";

export function poolRows(names, tier, bonus, saved = []) {
  return names.map(name => {
    const marks = mark(tier.marks, bonus?.[name] ?? 0);
    const earned = rank(marks);
    const choices = skillPools(earned);
    const prior = Array.isArray(saved) && saved.find(p => p?.name === name);
    // Keep the old dialog's first option when a rank changes or a draft
    // predates the picker. Rank one has only one possible result.
    const selected = choices.find(p => p.size === prior?.size && p.count === prior?.count) ?? choices[0];
    return {name, marks, earned, choices, selected};
  });
}

// Validate the submitted choices before the first actor update. The GM's
// tier and validated one-shot Marks determine which pools are legal.
export function checkPools(picks, names, tier, bonus) {
  const invalid = () => Error("Starting skills changed. Review your skill dice before applying.");
  if (!Array.isArray(picks) || picks.length !== names.length) throw invalid();
  return poolRows(names, tier, bonus).map(({name, earned}) => {
    const pick = picks.find(p => p?.name === name);
    if (!pick) throw invalid();
    trainingForPool(earned, pick.size, pick.count);
    return {name, size: pick.size, count: pick.count};
  });
}

// A resumed build may have been edited by the GM. Only reuse a choice
// when it still matches the skill's actual rank after bonus Marks.
export function savedPool(item, picks) {
  const choices = skillPools(rank(item.system.marks));
  if (choices.length === 1) return choices[0];
  const pick = Array.isArray(picks) && picks.find(p => p?.name === item.name);
  return choices.find(p => p.size === pick?.size && p.count === pick?.count);
}
