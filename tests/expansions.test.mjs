import {readStockItems} from "./pack-fixtures.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import * as R from "../scripts/rules.mjs";
import * as X from "../scripts/expansions.mjs";
const read=n=>JSON.parse(readFileSync(new URL("../data/"+n+".json",import.meta.url)));
const catalog=await readStockItems(),adventures=read("expansion-adventures"),actors=read("actors");
test("companion penalty does not stack injury; movement and marks share core ranks",()=>{
 assert.equal(X.companionPenalty({value:7,max:10},3,5),1);
 assert.equal(X.companionPenalty({value:2,max:10},2,5),2);
 assert.equal(X.companionPenalty({value:10,max:10},0,5),Infinity);
 assert.equal(R.rank(10),1);assert.equal(R.speed(R.rank(30)),20);
 const st=R.healingState({key:"a",attempts:1,success:false},"a");
 assert.equal(R.canHeal(R.nextHealing(st,true)),false);
 assert.equal(R.canHeal(R.nextHealing(st,false)),false);
});
test("craft progress only full successes; two periods per day; construction uses full day",()=>{
 assert.equal(X.projectAdvance(1,3,0),1);assert.equal(X.projectAdvance(2,3,2),3);
 assert.equal(X.workLimit({}, "1",8),true);
 assert.equal(X.workLimit({day:"1",periods:1,long:true},"1",4),false);
 assert.equal(X.workLimit({day:"1",periods:1,long:false},"1",8),false);
 assert.equal(X.workLimit({day:"1",periods:1,long:false},"1",1),true);
 assert.equal(X.workLimit({day:"1",periods:2},"1",1),false);
 assert.equal(X.workLimit({day:"1",periods:2},"2",4),true);
});
test("seven native book packages agree with shared catalog and asset paths",()=>{
 assert.equal(adventures.length,7);const ids=new Set();
 const paths=new Set();
 for(const a of adventures){
  assert.ok(!ids.has(a._id));ids.add(a._id);assert.ok(a.description.includes("PDF"));
  const url=a.description.match(/href="(https:\/\/github\.com\/Allucardus\/Deedforge-PDF-s\/blob\/main\/[^"]+\.pdf)"/);assert.ok(url,"external PDF link");
  assert.ok(a.journal[0].pages.length>10);
  for(const i of a.items){const t=catalog.find(x=>x.name===i.name&&x.type===i.type);assert.deepEqual(i.system,t.system);}
  for(const creature of a.actors){assert.ok(actors.some(x=>x.name===creature.name));assert.ok(creature.items.at(-1).system.fixedH<=4);for(const path of [creature.img,creature.prototypeToken.texture.src]){assert.ok(!paths.has(path));paths.add(path);assert.ok(existsSync(new URL("../"+path.replace("systems/deedforged/",""),import.meta.url)));}}
 }
 assert.equal(paths.size,24);
 assert.equal(catalog.filter(x=>x.type==="ability"&&x.system.kind==="bond").length,12);
 assert.equal(catalog.filter(x=>x.type==="project").length,92);
 for(const i of catalog.filter(x=>x.type==="project")){const s=i.system;assert.equal(s.materialCost,Math.ceil(s.price/2));assert.ok(catalog.some(x=>x.name===s.projectProduct&&x.type===s.projectType));if(s.workHours===1)assert.ok(s.price<=4&&s.projectType==="gear");}
});
test("all new powers at Raw Potential with eligible property codes and named parent",()=>{
 for(const i of catalog.filter(x=>x.type==="ability"&&x.system.sourceBook)){
  const s=i.system;assert.ok(!s.marks&&R.legalProps(s.props??R.emptyProps(),{budget:0,allowed:s.allowed,damaging:["physical","mental"].includes(s.kind)}));assert.ok(catalog.some(x=>["skill","specialization"].includes(x.type)&&x.name===s.parent));assert.ok(s.cost>=1&&s.cost<=3);
  if(s.allowed.includes("H"))assert.ok(["physical","mental"].includes(s.kind));
  if(s.allowed.includes("V"))assert.ok(R.healKind(s.kind));
 }
});
