import test from "node:test";import assert from "node:assert/strict";
import {recipePlan,recipeEligibility} from "../scripts/crafting-rules.mjs";
const skill=(name,marks,type="skill",parent="")=>({name,type,system:{marks,parent}});
test("Simple recipes need no specialty; complex recipes require actual training",()=>{
 assert.equal(recipeEligibility({items:[]},{recipeRank:0,projectProduct:"Rope"}).ok,true);
 const recipe={recipeRank:2,projectProduct:"Spectral Scanner"};
 const plan=recipePlan(recipe);assert.equal(plan.specialty,"Artificing");assert.equal(plan.support[0].skill,"Technology");
 const a={items:[skill("Crafting",30),skill("Artificing",10,"specialization","Crafting")]};
 assert.equal(recipeEligibility(a,recipe).ok,false);
 a.items.push(skill("Technology",30));assert.equal(recipeEligibility(a,recipe).ok,true);
});
test("Master recipes require actual master specialty",()=>assert.equal(recipePlan({recipeRank:4,projectProduct:"Small tower"}).specialtyRank,4));
