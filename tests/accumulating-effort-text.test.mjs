import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {readPackRows} from "./pack-fixtures.mjs";
import {CURRENT_CRITICAL_RULE,OLD_CHARGING_RULE,ACCUMULATING_EFFORT_RULE,CHARGING_RULE,ABILITY_POINTS_RULE,rewriteCriticalRule,renameAccumulatingEffortRule} from "../scripts/critical-rule-text.mjs";
import {EFFORT_DESCRIPTION_RENAMES,renameEffortDescription} from "../scripts/accumulating-effort-text.mjs";
import {externalPage} from "../scripts/book-links.mjs";
const read=async p=>await fs.readFile(new URL("../"+p,import.meta.url),"utf8");
test("older exact rules passages upgrade without duplicated rules",()=>{
 const prior=ACCUMULATING_EFFORT_RULE.replace("Accumulating Effort: when using an eligible non-reaction combat ability, choose to accumulate Effort on your turn instead of rolling.","Charge eligible non-reaction combat abilities on your turn instead of rolling.").replace("maintains the accumulated Effort; failure or Minor Success loses only the unreleased ability and spent actions","maintains the charge; failure or Minor Success loses only the unreleased charge and spent actions");
 assert.equal(CHARGING_RULE,ACCUMULATING_EFFORT_RULE);
 const expected=CURRENT_CRITICAL_RULE+" "+ACCUMULATING_EFFORT_RULE+" "+ABILITY_POINTS_RULE;
 for(const old of [OLD_CHARGING_RULE,prior,ACCUMULATING_EFFORT_RULE]){
  const text=CURRENT_CRITICAL_RULE+" "+old+" "+ABILITY_POINTS_RULE;
  assert.equal(rewriteCriticalRule(text),expected);
  const updated=externalPage({type:"text",text:{content:text}});
  assert.equal(updated.text.content,expected);
  assert.equal(externalPage(updated).text.content,expected);
 }
 assert.equal(rewriteCriticalRule(CURRENT_CRITICAL_RULE),expected);
 const other="Tusk Charge; three item charges; charged movement; one Perfect Defense charge.";
 assert.equal(renameAccumulatingEffortRule(other),other);
 assert.equal(renameEffortDescription(other),other);
});
test("stock concentration powers and native rules packs use Accumulating Effort",async()=>{
 const powers=JSON.parse(await read("data/concentration-abilities.json"));
 const native=(await readPackRows("powers")).filter(([k])=>k.startsWith("!items!")).map(([,v])=>v);
 for(const [old,next] of EFFORT_DESCRIPTION_RENAMES){
  assert.equal(renameEffortDescription(old),next);
  assert.equal(renameEffortDescription(next),next);
  const p=powers.find(x=>x.system.description.includes(next));
  assert.ok(p,next);
  const n=native.find(x=>x._id===p._id);
  assert.equal(n.system.description,p.system.description);
  assert.equal(n.system.tags,p.system.tags);
 }
 for(const file of ["data/starter-rules.json","data/journals.json","data/reedwater-adventure.json"]){
  const src=await read(file);assert.ok(src.includes(ACCUMULATING_EFFORT_RULE),file);
  assert.ok(!src.includes("Charge eligible non-reaction combat abilities"),file);
 }
 for(const pack of ["starter-rules","starter-adventures"]){
  const raw=JSON.stringify(await readPackRows(pack));
  assert.ok(raw.includes(ACCUMULATING_EFFORT_RULE),pack);
  assert.ok(!raw.includes("Charge eligible non-reaction combat abilities"),pack);
 }
});
test("activation, resume, concentration, and sheet badges use the new player-facing term",async()=>{
 const engine=await read("scripts/engine.mjs");
 for(const label of ["Begin Accumulating Effort instead of rolling now","Accumulating Effort • ","Cancel Accumulating Effort (no refund)","Accumulating Effort interrupted","Accumulated Effort released"])
  assert.ok(engine.includes(label),label);
 assert.ok(engine.includes("system.chargedAbility"),"saved schema remains compatible");
 assert.ok(engine.includes("Perfect Defense charge"),"unrelated charge terminology remains");
 for(const file of ["scripts/sheets.mjs","templates/actor/shared/item-groups.hbs","templates/actor/tabs/play.hbs"]){
  const text=await read(file);assert.ok(text.includes("Accumulating Effort"),file);
 }
});
