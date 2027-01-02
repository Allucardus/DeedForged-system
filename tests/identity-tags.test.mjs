import test from "node:test";
import assert from "node:assert/strict";
import {identityContext, traitBadges} from "../scripts/sheet-identity.mjs";

test("Tag badges preserve identifiers and distinguish setting-specific tags",()=>{
 assert.deepEqual(traitBadges("natural-weapon, claws, claws, moon-setting:lunar-cycle"),[
  {id:"natural-weapon",label:"Natural Weapon"},
  {id:"claws",label:"Claws"},
  {id:"moon-setting:lunar-cycle",label:"Moon Setting · Lunar Cycle"}
 ]);
 assert.deepEqual(traitBadges(""),[]);
});

function view(isGM, api, system, active){
 globalThis.game={user:{isGM},deedforged:{mechanicalTags:api}};
 const traits={managed:true,active:[active],legacy:[{name:"Old Gift",tags:"shapeshifting"}]};
 const context=identityContext({system,isOwner:true},traits);
 return {context,active,legacy:traits.legacy[0]};
}

test("Active and Legacy tags are readable by players and editable by GMs",()=>{
 const api={setTraitTags(){}};
 for(const gm of [true,false]){
  const {context,active,legacy}=view(gm,api,{starterChosen:true},{name:"Teeth",tags:"bite, fangs"});
  assert.equal(context.canEditSources,gm);
  assert.equal(active.canEditTags,gm);
  assert.equal(legacy.canEditTags,gm);
  assert.equal(active.badges[1].label,"Fangs");
  assert.equal(legacy.badges[0].id,"shapeshifting");
 }
});

test("An older sheet shows saved tags without guessing from a trait name or enabling edits",()=>{
 const system={traitBindings:{version:1,entries:[{name:"Teeth",tags:["bite"]}]}};
 const {active}=view(true,undefined,system,{name:"Teeth"});
 assert.equal(active.badges[0].id,"bite");
 assert.equal(active.canEditTags,false);
 assert.equal(view(true,undefined,{}, {name:"Natural Weapons"}).active.hasTagData,false);
 assert.equal(view(true,{setTraitTags(){}},system,{name:"Teeth",tags:""}).active.badges.length,0);
});
