import test from "node:test";
import assert from "node:assert/strict";
import {pointDisplay,governingOptions} from "../scripts/sheet-points.mjs";
import * as AP from "../scripts/ability-points.mjs";
import * as WP from "../scripts/weapon-points.mjs";

const actor = {type:"character",system:{traitState:{version:1,active:[],legacy:["Alertness"]}},
  items:[{name:"Arcana",type:"skill",system:{marks:30,training:{version:1,size:1,quantity:1}}}]};
const engine = {abilityPoints:(_,i)=>AP.pointsFor(i),abilityRange:AP.normalAbilityRange,
  weaponPoints:(_,i,thrown)=>thrown?1:3,masteryItem:()=>({name:"Swordsmanship"}),
  weaponEffectProperties:i=>Object.keys(WP.properties(i)).join(", "),
  effectiveAllowed:()=>"RADH", recoveryCapFor:()=>2, passiveConcentration:()=>false,
  characterTechnique:(_,i)=>!!i.system.masterySkill,abilitySkillMap:{}};
const power = overrides=>({name:"Flame",type:"ability",system:{marks:30,rollSkill:"Arcana",
  kind:"physical",props:{R:1,H:1},baseRange:5,...overrides}});
const show = data=>pointDisplay(actor,power(data),engine);

test("A power uses the learned pool and its own reusable rank",()=>{
  const p=show();
  assert.equal(p.skill,"Arcana · 2d4");
  assert.equal(p.badge,"2 AP");
  assert.equal(p.harm,2);
  assert.equal(p.range,10);
  assert.ok(p.canEdit);
});
test("Technique limits come from the higher rank, with remaining room for Harm",()=>{
  const p=show({masterySkill:"Swordsmanship"});
  assert.equal(p.total,3);
  assert.equal(p.defaults,"Range 1 · Harm 2");
  assert.equal(p.harm,3);
});
test("Legacy powers keep their effects but cannot save a new preset",()=>{
  const p=show({originTrait:"Alertness"});
  assert.equal(p.canEdit,false);
  assert.equal(p.locked,true);
  assert.equal(p.defaults,show().defaults);
});
test("A thrown attack can use different Weapon Points",()=>{
  const p=pointDisplay(actor,{type:"weapon",system:{kind:"physical",thrownRange:20,tags:[]}},engine);
  assert.equal(p.badge,"3 WP");
  assert.equal(p.thrown.badge,"1 WP");
});
test("Unassigned, catalog and custom governing skills stay distinct",()=>{
  assert.equal(show({rollSkill:""}).skill,"GM assignment needed");
  assert.equal(show({rollSkill:"Sorcery"}).skill,"Sorcery · RP");
  const options=governingOptions(power({rollSkill:"Sorcery"}),{Flame:"Arcana"});
  assert.deepEqual(options.filter(o=>o.selected).map(o=>o.value),["Sorcery"]);
  assert.equal(options[0].label,"Default · Arcana");
});
test("An outdated preset falls back without modifying stored effects",()=>{
  const props={H:4};
  const p=show({marks:0,props});
  assert.equal(p.canEdit,false);
  assert.equal(p.harm,1);
  assert.equal(props.H,4);
});
test("Fixed creatures and companion bonds keep their own sheet controls",()=>{
  assert.equal(pointDisplay({type:"creature"},power(),engine),null);
  assert.equal(show({kind:"bond"}),null);
});
