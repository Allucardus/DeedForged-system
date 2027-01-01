import test from 'node:test';
import assert from 'node:assert/strict';
import * as U from '../scripts/unified-skill-rules.mjs';
import {evaluate} from '../scripts/rules.mjs';

const sizes = dice => dice.map(d => [d.rank, d.sides]);
const state = (size, quantity) => ({version: 1, size, quantity});
const build = (...choices) => {
  const rank = choices.length + 1;
  return choices.reduce((allocation, choice) => U.spendSkillChoice(rank, allocation, choice), U.newSkillTraining(rank));
};

test('Rank 0 is exactly one RP die; rank 1 automatically establishes one d4', () => {
  assert.deepEqual(sizes(U.skillDice(0, U.newSkillTraining(0))), [[0, 4]]);
  assert.deepEqual(sizes(U.skillDice(1, U.newSkillTraining(1))), [[1, 4]]);
  assert.throws(() => U.spendSkillChoice(0, U.newSkillTraining(0), 'quantity'));
  assert.throws(() => U.spendSkillChoice(1, U.newSkillTraining(1), 'quantity'));
  assert.throws(() => U.readSkillTraining(1, state(0, 1)));
});

test('each Rank 2–4 allows one choice, and all ten fully invested rank/size/quantity pools are legal', () => {
  for (let rank = 1; rank <= 4; rank++) {
    for (let quantity = 0; quantity < rank; quantity++) {
      const size = rank - quantity;
      const allocation = build(...Array(size - 1).fill('size'), ...Array(quantity).fill('quantity'));
      assert.deepEqual(allocation, state(size, quantity));
      assert.equal(U.pendingSkillChoices(rank, allocation), 0);
      assert.deepEqual(sizes(U.skillDice(rank, allocation)), Array(quantity + 1).fill([size, [0, 4, 6, 8, 10][size]]));
      assert.throws(() => U.spendSkillChoice(rank, allocation, 'size'));
    }
  }
});

test('choose size after buying quantity upgrades all dice in the pool', () => {
  const a = build('quantity', 'size');
  assert.deepEqual(sizes(U.skillDice(3, a)), [[2, 6], [2, 6]]);
  assert.deepEqual(build('size', 'quantity'), a);
});

test('old Skills keep their current size; advance snapshot before Marks cross threshold', () => {
  assert.deepEqual(U.readSkillTraining(3, {}), state(3, 0));
  const a = U.advanceSkillTraining(3, 4);
  assert.deepEqual(a, state(3, 0));
  assert.equal(U.pendingSkillChoices(4, a), 1);
  assert.deepEqual(sizes(U.skillDice(4, U.spendSkillChoice(4, a, 'quantity'))), [[3, 8], [3, 8]]);
  assert.deepEqual(U.advanceSkillTraining(0, 2, state(0, 0)), state(1, 0));
  assert.throws(() => U.advanceSkillTraining(3, 2, state(3, 0)));
});

test('Mark thresholds are unchanged and cannot create rank 5 Skills', () => {
  for (const [marks, rank] of [[0, 0], [9, 0], [10, 1], [30, 2], [60, 3], [100, 4]]) assert.equal(U.rankFromSkillMarks(marks), rank);
  assert.throws(() => U.newSkillTraining(5));
  assert.throws(() => U.readSkillTraining(4, state(4, 1)));
  assert.throws(() => U.readSkillTraining(2, {version: 9, size: 2, quantity: 0}));
});

test('Fire Bolt and ordinary check use Reason plus Arcana only; old ability P/Q cannot enter the pool', () => {
  const args = {attributeRank: 2, attributeName: 'REA', skillRank: 3, skillName: 'Arcana', training: build('quantity', 'size')};
  const ordinary = U.unifiedCheckPool(args);
  const ability = U.unifiedCheckPool({...args, ability: {name: 'Fire Bolt', props: {P: 4, Q: 4, H: 2}}});
  assert.deepEqual(ordinary, ability);
  assert.deepEqual(sizes(ability), [[2, 6], [2, 6], [2, 6]]);
  const result = evaluate(ability.map((d, i) => ({...d, value: [4, 6, 6][i]})), 3);
  assert.equal(result.normalSuccesses, 3);
  assert.equal(result.criticalBonus, 1);
  assert.equal(result.successes, 4);
});

test('attribute ranks 5–8 keep the fixed second die, not Skill allocations', () => {
  for (const [rank, pool] of [[5, [[4,10],[1,4]]], [6, [[4,10],[2,6]]], [7, [[4,10],[3,8]]], [8, [[4,10],[4,10]]]]) assert.deepEqual(sizes(U.attributeDice(rank)), pool);
  assert.deepEqual(sizes(U.attributeDice(5, {sizeEffort: 1})), [[4,10],[2,6]]);
  assert.throws(() => U.attributeDice(4, {sizeEffort: 1}));
  assert.throws(() => U.attributeDice(8, {sizeEffort: 1}));
});

test('Effort upgrades the Skill pool temporarily, respects total actions and never mutates training', () => {
  const allocation = build('quantity');
  const args = {attributeRank: 1, skillRank: 2, training: allocation};
  assert.deepEqual(sizes(U.unifiedCheckPool({...args, effort: {skillSize: 1, skillQuantity: 1}})), [[1,4],[2,6],[2,6],[2,6]]);
  assert.deepEqual(allocation, state(1,1));
  assert.throws(() => U.unifiedCheckPool({...args, minimumActions: 2, effort: {skillSize: 1, skillQuantity: 1}}));
  assert.throws(() => U.unifiedCheckPool({...args, reaction: true, effort: {skillQuantity: 1}}));
  assert.throws(() => U.unifiedCheckPool({...args, minimumActions: 2, reaction: true}));
  assert.throws(() => U.skillDice(0, state(0,0), {quantityEffort: 1}));
});

test('ability migration refunds old die upgrades without losing legal effect purchases', () => {
  const initial = {P: 2, Q: 1, H: 1};
  const migrated = U.abilityEffectMigration({rank: 4, props: initial, allowed: 'PQRH'});
  assert.deepEqual(migrated.effects, {R: 0, A: 0, D: 0, H: 1, V: 0});
  assert.equal(migrated.refunded, 3);
  assert.equal(migrated.pending, 3);
  assert.equal(migrated.allowed, 'RH');
  assert.equal(migrated.needsReview, false);
  assert.deepEqual(initial, {P: 2, Q: 1, H: 1});
});

test('unspendable or inconsistent migrated abilities require review, not silent changes', () => {
  assert.equal(U.abilityEffectMigration({rank: 2, props: {P: 2}, allowed: 'PQ'}).needsReview, true);
  assert.deepEqual(U.abilityEffectMigration({rank: 3, props: {V: 3}, allowed: 'V'}).conflicts, ['V']);
  assert.throws(() => U.abilityEffectMigration({rank: 1, props: {P: 2}, allowed: 'PQ'}));
  assert.throws(() => U.abilityEffectMigration({rank: 4, props: {H: 5}, allowed: 'H'}));
});

test('abilities may buy only effect properties; preserve spending caps and explicit eligibility', () => {
  const setup = {rank: 3, props: {R: 1, H: 1}, allowed: 'RH'};
  assert.deepEqual(U.spendAbilityEffect(setup, 'H'), {R: 1, A: 0, D: 0, H: 2, V: 0});
  assert.throws(() => U.spendAbilityEffect(setup, 'P'));
  assert.throws(() => U.spendAbilityEffect(setup, 'Q'));
  assert.throws(() => U.spendAbilityEffect(setup, 'A'));
});

test('meaningful ability check earns Attribute, Skill and ability Marks once, plus parent once', () => {
  const a = U.checkMarkAwards({attribute: 'REA', skillId: 'arcana', abilityId: 'bolt', actions: 2});
  assert.deepEqual(a, {attribute: {key: 'REA', marks: 1}, items: [{id: 'arcana', marks: 2}, {id: 'bolt', marks: 2}]});
  const spec = U.checkMarkAwards({attribute: 'REA', skillId: 'fire', parentSkillId: 'arcana', abilityId: 'bolt', actions: 3});
  assert.deepEqual(spec.items, [{id: 'fire', marks: 3}, {id: 'arcana', marks: 1}, {id: 'bolt', marks: 3}]);
  assert.deepEqual(U.checkMarkAwards({attribute: 'REA', skillId: 'arcana', abilityId: 'bolt', meaningful: false}), {attribute: null, items: []});
});
