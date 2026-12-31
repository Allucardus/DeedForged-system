// Draft rules entry point for the Attribute + Skill design. Pure; no Foundry state.
// Intentionally not wired into engine.mjs until actor, companion and builder flows
// can migrate together. The legacy runtime remains untouched on this branch.
import {die, rank as markRank} from './rules.mjs';

export const TRAINING_VERSION = 1;
export const SKILL_CHOICES = Object.freeze(['size', 'quantity']);
export const EFFECT_KEYS = Object.freeze(['R', 'A', 'D', 'H', 'V']);
const integer = (value, min, max, name) => {
  if (!Number.isInteger(value) || value < min || value > max) throw new RangeError(`${name} must be ${min}–${max}.`);
  return value;
};
const skillRank = value => integer(value, 0, 4, 'Skill rank');
const trainingState = (size, quantity) => ({version: TRAINING_VERSION, size, quantity});

// New rank-1 skill always has its trained d4. Higher tiers start with pending choices.
export function newSkillTraining(rank) {
  skillRank(rank);
  return trainingState(rank ? 1 : 0, 0);
}

// Legacy skills automatically increased size. If no allocation exists, preserve
// their old size; save this snapshot before the next Marks change. Do not silently
// apply the legacy fallback to new Skills or to a rank already advanced by Marks.
export function readSkillTraining(rank, saved) {
  skillRank(rank);
  if (saved == null || (typeof saved === 'object' && Object.keys(saved).length === 0)) return trainingState(rank, 0);
  if (saved.version !== TRAINING_VERSION) throw new Error('Unknown Skill training version; review before migration.');
  const size = integer(saved.size, rank ? 1 : 0, rank ? 4 : 0, 'Skill size');
  const quantity = integer(saved.quantity, 0, 3, 'Skill quantity');
  if (size + quantity > rank || (!rank && quantity)) throw new Error('Skill training exceeds the earned rank; reassign choices explicitly.');
  return trainingState(size, quantity);
}

// Pass the OLD rank and saved allocation before modifying Marks. On 0→1 the
// trained d4 is automatic; Ranks 2–4 leave the earned choices unspent.
export function advanceSkillTraining(oldRank, newRank, saved) {
  const current = readSkillTraining(oldRank, saved);
  skillRank(newRank);
  if (newRank < oldRank) throw new Error('Rank reduction requires an explicit training reset.');
  return oldRank === 0 && newRank > 0 ? newSkillTraining(newRank) : current;
}

export function pendingSkillChoices(rank, saved) {
  const state = readSkillTraining(rank, saved);
  return rank - state.size - state.quantity;
}

export function spendSkillChoice(rank, saved, choice) {
  const state = readSkillTraining(rank, saved);
  if (!SKILL_CHOICES.includes(choice)) throw new Error('Choose die size or quantity.');
  if (pendingSkillChoices(rank, state) < 1) throw new Error('No unspent Skill rank.');
  if (state.size < 1) throw new Error('Rank 1 establishes a trained d4 before quantity upgrades.');
  return readSkillTraining(rank, {...state, [choice]: state[choice] + 1});
}

// All dice in a Skill pool share one size. Permanent rank and temporary Effort
// are separate; Effort never spends or mutates the stored training choices.
export function skillDice(rank, saved, {label = 'Skill', sizeEffort = 0, quantityEffort = 0} = {}) {
  const {size, quantity} = readSkillTraining(rank, saved);
  integer(sizeEffort, 0, 2, 'Size Effort');
  integer(quantityEffort, 0, 2, 'Quantity Effort');
  if (sizeEffort + quantityEffort > 2) throw new Error('At most two extra actions may buy Effort.');
  if (size + sizeEffort > 4) throw new Error('Skill dice cannot exceed d10.');
  if (quantityEffort && size + sizeEffort === 0) throw new Error('Train the Skill die before adding quantity.');
  return Array.from({length: 1 + quantity + quantityEffort}, (_, i) => die(size + sizeEffort, `${label} ${i + 1}`));
}

// Attributes do not use the Skill allocation model. Higher ranks add the second
// die according to the book; the existing runtime needs its own Rank-8 migration.
export function attributeDice(rank, {label = 'Attribute', sizeEffort = 0} = {}) {
  integer(rank, 0, 8, 'Attribute rank');
  integer(sizeEffort, 0, 2, 'Attribute Effort');
  if (rank <= 4) {
    if (rank + sizeEffort > 4) throw new Error('Attribute die is already at its maximum.');
    return [die(rank + sizeEffort, label)];
  }
  const second = rank - 4;
  if (second + sizeEffort > 4) throw new Error('Attribute die is already at its maximum.');
  return [die(4, `${label} 1`), die(second + sizeEffort, `${label} 2`)];
}

// Ability use shares the same Attribute + Skill pool as a weapon or basic task.
// There is deliberately no ability dice/props argument. Applicable equipment,
// matchup modifiers, armor/injury and retention are still the engine's job.
export function unifiedCheckPool({attributeRank, attributeName = 'Attribute', skillRank, skillName = 'Skill', training, effort = {}, minimumActions = 1, reaction = false}) {
  const attributeSize = effort.attributeSize ?? 0;
  const skillSize = effort.skillSize ?? 0;
  const skillQuantity = effort.skillQuantity ?? 0;
  const effectSteps = effort.effectSteps ?? 0;
  for (const [n, name] of [[attributeSize, 'Attribute size'], [skillSize, 'Skill size'], [skillQuantity, 'Skill quantity'], [effectSteps, 'Effect']]) integer(n, 0, 2, `${name} Effort`);
  integer(minimumActions, 1, 3, 'Minimum actions');
  const spent = attributeSize + skillSize + skillQuantity + effectSteps;
  if (reaction && (minimumActions > 1 || spent > 0)) throw new Error('A Reaction cannot buy Effort.');
  if (minimumActions + spent > 3) throw new Error('Effort exceeds the action budget.');
  return [...attributeDice(attributeRank, {label: attributeName, sizeEffort: attributeSize}), ...skillDice(skillRank, training, {label: skillName, sizeEffort: skillSize, quantityEffort: skillQuantity})];
}

// Existing ability's P/Q are retired and refunded as pending effect points, not
// multiplied or silently assigned to another property. Return a preview only;
// callers must preserve original data and have a GM resolve invalid/empty builds.
export function abilityEffectMigration({rank, props = {}, allowed = '', recoveryCap = 2}) {
  skillRank(rank);
  integer(recoveryCap, 2, 4, 'Recovery cap');
  const effectAllowed = EFFECT_KEYS.filter(key => String(allowed).includes(key)).join('');
  const effects = Object.fromEntries(EFFECT_KEYS.map(key => [key, integer(props[key] ?? 0, 0, 4, key)]));
  const retired = {P: integer(props.P ?? 0, 0, 4, 'Legacy Power'), Q: integer(props.Q ?? 0, 0, 4, 'Legacy Quantity')};
  const used = Object.values(effects).reduce((a, b) => a + b, 0);
  const retiredPoints = retired.P + retired.Q;
  if (used + retiredPoints > rank) throw new Error('Legacy ability allocation exceeds rank; review saved character.');
  const conflicts = EFFECT_KEYS.filter(key => effects[key] && (!effectAllowed.includes(key) || key === 'V' && effects[key] > recoveryCap));
  const pending = rank - used;
  return {effects, allowed: effectAllowed, retired, refunded: retiredPoints, pending, conflicts, needsReview: conflicts.length > 0 || (pending > 0 && !EFFECT_KEYS.some(key => effectAllowed.includes(key) && effects[key] < (key === 'V' ? recoveryCap : 4)))};
}

// No P/Q in ability upgrades. Keep their legacy schema fields until migration
// and backup are complete, rather than deleting fields and losing player choices.
export function spendAbilityEffect({rank, props, allowed, recoveryCap = 2}, key) {
  if (!EFFECT_KEYS.includes(key)) throw new Error('Abilities may upgrade effects only, not Power or dice Quantity.');
  const preview = abilityEffectMigration({rank, props, allowed, recoveryCap});
  if (preview.conflicts.length || preview.pending < 1 || !preview.allowed.includes(key) || preview.effects[key] >= (key === 'V' ? recoveryCap : 4)) throw new Error('No legal effect upgrade is available.');
  return {...preview.effects, [key]: preview.effects[key] + 1};
}

// Existing rank thresholds remain unchanged for Skill/Ability/Specialization.
export const rankFromSkillMarks = marks => markRank(marks, 'skill');

// Build a deterministic award plan. The engine still validates traits, action
// payment, ownership, encounter and meaningful use before committing it.
export function checkMarkAwards({attribute, skillId, parentSkillId, abilityId, actions = 1, meaningful = true}) {
  integer(actions, 1, 3, 'Paid actions');
  if (!meaningful) return {attribute: null, items: []};
  const items = new Map();
  const add = (id, marks) => { if (id) items.set(id, Math.max(items.get(id) ?? 0, marks)); };
  add(skillId, actions);
  add(parentSkillId, 1);
  add(abilityId, actions);
  return {attribute: attribute ? {key: attribute, marks: 1} : null, items: [...items].map(([id, marks]) => ({id, marks}))};
}
