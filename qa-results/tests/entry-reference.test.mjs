import {readStockItems} from "./pack-fixtures.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as D from "../scripts/defense-rules.mjs";
import * as R from "../scripts/rules.mjs";
import * as E from "../scripts/engine.mjs";
import * as G from "../scripts/equipment.mjs";
import {detailMarkup,entryDetails,attackMatchups} from "../scripts/entry-details.mjs";
import {planCreatureReference} from "../scripts/creature-reference.mjs";
const read=n=>JSON.parse(fs.readFileSync(new URL("../data/"+n+".json",import.meta.url)));
const actors=read("actors"),catalog=await readStockItems(),ref=read("creature-reference-updates");
function mock(a){const x=structuredClone(a);x.system.stats??={};x.items=x.items.map(i=>({...i,id:i._id??i.name,system:{props:R.emptyProps(),marks:0,attributes:"MIG",tags:"",quantity:1,cost:1,allowed:"PQ",baseRange:5,...i.system,props:{...R.emptyProps(),...i.system.props}}}));x.items.get=id=>x.items.find(i=>i.id===id);return x;}
for(const stock of actors){
 const a=mock(stock);
 for(const i of a.items){
  assert.ok(i.system.description,"Stock description: "+stock.name+"/"+i.name);
  const html=detailMarkup(a,i);assert.ok(html.includes("df-info-basics")&&html.includes("Description"),i.name);
  if(["physical","mental","control"].includes(i.system.kind)&&["ability","weapon"].includes(i.type))assert.ok(html.includes("Against the six defenses"),i.name);
 }
 if(a.type==="creature"){const list=E.defenseChoices(a,"physical");assert.ok(list.length>=7,a.name);const d=D.preferredBasicDefense(a.system.defense);assert.equal(list[1].stat,d.stat);assert.ok([d.skill,d.specialization].includes(list[1].name));}
}
const wolf=mock(actors.find(a=>a.name==="Werewolf")),dragon=mock(actors.find(a=>a.name==="Ancient Dragon"));
assert.equal(wolf.system.weaknesses.silver,2);
const silver={name:"Silvered dagger",type:"weapon",system:{damageType:"piercing",kind:"physical",tags:"silvered"}};
const p=R.applyPacket({harmBonus:1,guard:1,...G.typedDefense(wolf,silver)});
assert.equal(p.damage,3);assert.match(G.harmBreakdown(p,{type:"piercing"}),/weakness 2.*armor 1.*resistance 0/);
const fire={name:"Fire Bolt",type:"ability",system:{kind:"physical",damageType:"fire",tags:"ranged",props:{A:0}}};
assert.equal(G.typedDefense(dragon,fire).resistance,2);
assert.equal(R.applyPacket({harmBonus:0,guard:3,...G.typedDefense(dragon,fire)}).damage,1);
assert.equal(R.applyPacket({harmBonus:2,guard:3,track:"mh",resistance:1,weakness:1}).damage,3);
const dodge=["AGI","Acrobatics",""],parry=["MIG","Melee Combat",""];
assert.equal(D.effectiveDefense(4,dodge,D.attackContext(fire,{attackType:"Ranged"})).score,4);
assert.equal(D.effectiveDefense(4,dodge,D.attackContext(fire,{attackType:"Ranged"}, {A:1})).score,4);
assert.equal(D.effectiveDefense(4,parry,D.attackContext(silver,{attackType:"Melee"})).score,4);
assert.equal(D.effectiveDefense(4,parry,D.attackContext(silver,{attackType:"Thrown (ranged)"})).score,4);
assert.equal(D.effectiveDefense(4,["REA","Warding",""],{power:true}).score,4);
const legacy=mock(actors.find(a=>a.name==="Werewolf"));
const legacyRef=ref.profiles.Werewolf[0];legacy.system.weaknesses={silver:3};legacy.system.defense=legacyRef.defense.old;
for(const i of legacy.items)for(const c of legacyRef.items.filter(c=>c.name===i.name))for(const [k,v] of Object.entries(c.fields??{}))i.system[k]=v.old;
legacy.items.find(i=>i.name==="Bite").system.description="My custom bite.";
const plan=planCreatureReference(legacy,ref);assert.ok(plan);assert.equal(plan.actor["system.weaknesses"],undefined,"preserve custom silver rating");assert.ok(!plan.updates.some(p=>p._id===legacy.items.find(i=>i.name==="Bite").id&&p["system.description"]));
// Check the actual controls in each partial. An extra button on Growth
// should never mask a missing info button in the inventory.
for (const [path,count] of [["tabs/play",1],["shared/item-groups",2],["tabs/growth",1]]) {
 const partial=fs.readFileSync(new URL("../templates/actor/"+path+".hbs",import.meta.url),"utf8");
 assert.ok((partial.match(/data-action="itemInfo"/g)??[]).length>=count,path);
}
const hero=mock(actors.find(a=>a.type==="character"));for(const i of catalog){const obj={...i,system:{...i.system,props:{...R.emptyProps(),...i.system.props},marks:0}};assert.ok(detailMarkup(hero,obj).includes("Description"));}
console.log("PASS all stock rules cards and catalog entries, six creature defenses, actual attack-mode matchup, typed Harm and safe legacy migration.");
const learnedSword={name:"Swordsmanship",type:"specialization",system:{marks:30,parent:"Melee Combat",attributes:"MIG",props:R.emptyProps(),tags:"",description:"Sword technique"}};
const swordDetails=entryDetails(hero,learnedSword);
assert.deepEqual(swordDetails.basics.find(([k])=>k==="Weapon Points"),["Weapon Points","2 reusable"]);
assert.ok(!swordDetails.basics.some(([k])=>k==="Skill dice"));
assert.ok(!entryDetails(hero,{...fire,system:{...fire.system,marks:30,rollSkill:"Arcana",attributes:"REA"}}).basics.some(([k])=>k==="Power dice"));

// A utility power uses the same range normalization as the roll dialog.
const light = {type:"ability",name:"Light",system:{kind:"utility",baseRange:10,allowed:"R",rollSkill:"Arcana",marks:10,props:{R:1}}};
const facts = Object.fromEntries(entryDetails(hero,light).basics);
assert.equal(facts.Range, "10 ft.");
assert.equal(facts["Governing Skill"], "Arcana");
assert.equal(facts["Allowed effects"], "Range");
