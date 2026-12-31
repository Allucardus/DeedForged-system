import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../scripts/rules.mjs";
import * as I from "../scripts/identity.mjs";
import * as G from "../scripts/equipment.mjs";
import * as U from "../scripts/ux-policy.mjs";
const d=(r,value,label="")=>({...R.die(r,label),value});
test("qualifying natural match adds to each die plus one Critical Boost per extra die",()=>{
 for(const [faces,cr,result,adjusted] of [[[3,3],6,0,[4,4]],[[4,4],3,3,[5,5]],[[5,5,5],5,5,[7,7,7]],[[2,2,4,4],5,3,[3,3,5,5]]]){
  const r=R.evaluate(faces.map(v=>d(3,v)),cr);assert.equal(r.successes,result);assert.deepEqual(r.faces.map(x=>x.adjusted),adjusted);assert.deepEqual(r.faces.map(x=>x.value),faces);
 }
 assert.equal(R.evaluate([d(0,4),d(1,4),d(1,4,"Equipment d4")],6).critical,false);
 assert.equal(R.evaluate([d(1,4),d(1,4)],5,1,{allowCritical:false}).successes,2);
});
test("both types of armor and resistances always leave one Harm on damaging hits",()=>{
 for(let h=0;h<=4;h++)for(let ph=0;ph<=3;ph++)for(let mh=0;mh<=3;mh++)for(let resistance=0;resistance<=3;resistance++)for(let weakness=0;weakness<=3;weakness++)for(const track of ["ph","mh"]){
  assert.equal(R.applyPacket({harmBonus:h,guard:ph,mentalArmor:mh,track,resistance,weakness}).damage,Math.max(1,1+h+weakness-(track==="ph"?ph:mh)-resistance));
 }
 const actor={system:{mentalArmor:2,resistances:{psychic:1}},items:[{type:"gear",system:{equipped:true,quantity:1,mentalArmor:3}}]};
 const defense=G.typedDefense(actor,{name:"Mind Blast",type:"ability",system:{damageType:"psychic",kind:"mental"}});
 assert.equal(defense.mentalArmor,3);assert.equal(U.recommendedDamage({successes:1,bonus:4,armor:1,track:"mh",damaging:true,...defense}).damage,1);
});
test("any failed heal remains available, basic and greater dose have minimum 1; success closes track",()=>{
 let s=R.healingState(null,"fight");for(let n=0;n<10;n++){s=R.nextHealing(s,false);assert.ok(R.canHeal(s));}
 assert.equal(R.healingState(s,"fight").attempts,10);
 assert.equal(R.potionHealing(0,2),1);assert.equal(R.potionHealing(2,2),2);assert.equal(R.potionHealing(3,4),4);
 assert.equal(R.canHeal(R.nextHealing(s,true)),false);
});
test("language uses ten meaningful distinct scenes, only completed language is known",()=>{
 let s={ancestry:"Elf",knownLanguages:"",languageStudy:{}};
 for(let n=1;n<=10;n++){const x=I.practiceLanguage(s,"Dwarven","scene"+n);assert.equal(x.marks,n);s={...s,languageStudy:x.study,knownLanguages:x.known};assert.equal(I.knownLanguages(s).includes("Dwarven"),n===10);if(n<10)assert.throws(()=>I.practiceLanguage(s,"dwarven","scene"+n));}
 assert.throws(()=>I.practiceLanguage(s,"Dwarven","scene11"));
});
