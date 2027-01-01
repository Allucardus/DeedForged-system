import assert from "node:assert/strict";
import test from "node:test";
import * as PB from "../scripts/power-builder.mjs";
import * as SB from "../scripts/starter-builder.mjs";
import * as R from "../scripts/rules.mjs";
import {captureView,restoreView} from "../scripts/view-state.mjs";
import {validatedDialog} from "../scripts/validated-dialog.mjs";
const ctx={gm:false,skills:["Arcana","Melee Combat"],catalog:[{name:"Arcana",type:"skill"}],names:()=>["Ember"],startingRank:1};
const valid={name:"Ice dart",kind:"physical",stat:"REA",description:"A cold dart.",damageType:"cold",target:"ranged",range:"25",cost:"1",parent:"Arcana",approved:"on"};
test("power checklist requires missing details and distinguishes each named variant",()=>{
 const empty=PB.validatePower({},ctx);assert.ok(empty.errors.some(x=>x.field==="name"));assert.ok(empty.errors.some(x=>x.field==="kind"));assert.ok(empty.errors.some(x=>x.field==="description"));
 for(const field of ["name","kind","description","stat","damageType","approved"]){const raw={...valid,[field]:""};assert.ok(PB.validatePower(raw,ctx).errors.some(x=>x.field===field),field);}
 assert.ok(PB.validatePower({...valid,name:"Ember"},ctx).errors.some(x=>x.field==="name"));
 assert.ok(PB.validatePower({...valid,name:"Arcana"},ctx).errors.some(x=>x.field==="name"));
 const saved=PB.validatePower(valid,ctx);assert.deepEqual(saved.errors,[]);assert.equal(saved.value.system.marks,10);assert.equal(saved.value.system.props.P,0);
 const range=PB.validatePower({...valid,customUpgrades:"on",prop_P:"0",prop_R:"1"},ctx);assert.deepEqual(range.errors,[]);assert.equal(range.value.system.props.R,1);
 assert.equal(PB.validatePower({...valid,customUpgrades:"on",prop_P:"0",prop_Q:"1"},ctx).value.system.props.Q,0);
 assert.ok(PB.validatePower({...valid,range:"23"},ctx).errors.some(x=>x.field==="range"));
 assert.ok(PB.validatePower({...valid,kind:"heal-ph"},ctx).errors.some(x=>x.field==="cost"));
 const healing=PB.validatePower({...valid,kind:"heal-ph",cost:"2",target:"self",damageType:""},ctx);assert.deepEqual(healing.errors,[]);assert.equal(healing.value.system.cost,2);assert.equal(healing.value.system.self,true);
 const bond=PB.validatePower({name:"Owl familiar",kind:"bond",approved:"on"},ctx);assert.deepEqual(bond.errors,[]);assert.equal(bond.value.system.kind,"bond");
 const martial=PB.validatePower({...valid,parent:"Melee Combat",target:"touch"},ctx);assert.equal(martial.value.system.masterySkill,"weapon");assert.ok(!martial.value.system.allowed.includes("H"));
 assert.ok(PB.powerFormHTML({description:"<script>bad</script>"},ctx).includes("&lt;script&gt;"));
});
test("validating new starter choices and optional Marks",()=>{
 const names=["Athletics","Acrobatics","Stamina","Stealth","Melee Combat"],available=names.map(name=>({name})),sc={existing:[],available};
 const raw={...Object.fromEntries(names.map((name,i)=>["skill"+i,name])),startingStat:"MIG"};
 assert.deepEqual(SB.validateSkills(raw,sc).errors,[]);
 assert.ok(SB.validateSkills({...raw,skill4:"Stealth"},sc).errors.length);
 assert.ok(SB.validateSkills({...raw,tier:"Veteran",oneShotMarks:"on"},sc).errors.length);
 assert.ok(SB.validateBonus({item0:21},available).errors.length);
 assert.ok(SB.validateBonus({item0:20,item1:20,statMIG:1},available).errors.length);
 assert.deepEqual(SB.validateBonus({item0:20,statMIG:20},available).errors,[]);
});
test("scroll and expanded rows restore after content replacement",()=>{
 const scroll={scrollTop:217,scrollLeft:5,dataset:{}},detail={open:true,dataset:{itemId:"power"}};
 const root={querySelectorAll:s=>s===".df-scroll"?[scroll]:s==="details"?[detail]:[]};
 const snapshot=captureView(root);scroll.scrollTop=0;scroll.scrollLeft=0;detail.open=false;restoreView(root,snapshot);
 assert.equal(scroll.scrollTop,217);assert.equal(scroll.scrollLeft,5);assert.equal(detail.open,true);
});
test("real subclass submission guard does not invoke Foundry close until valid or canceled",async()=>{
 const OldFormData=globalThis.FormData;let opened,baseSubmits=0,focus=0,fields={name:""};
 class MockFormData{constructor(form){return Object.entries(fields)}}
 class MockDialog extends EventTarget{
  constructor(config){super();this.config=config;this.form={dataset:{},elements:[{name:"name",focus:()=>focus++}],addEventListener(){}};this.element={querySelector:()=>null,querySelectorAll:()=>[]};opened=this;}
  async render(){await this._onRender();}
  async _onRender(){}
  async _onSubmit(){baseSubmits++;this.config.submit();this.dispatchEvent(new Event("close"));}
 }
 globalThis.FormData=MockFormData;globalThis.document={createElement:()=>({innerHTML:""})};globalThis.foundry={applications:{api:{DialogV2:MockDialog}}};
 try{
  const promise=validatedDialog({title:"Test",content:()=>"",validate:raw=>raw.name?{value:raw.name,errors:[]}:{value:null,errors:[{field:"name",message:"Enter a name"}]}});
  await new Promise(resolve=>setImmediate(resolve));
  const button={dataset:{action:"confirm"},form:opened.form};await opened._onSubmit(button,{preventDefault(){},stopImmediatePropagation(){}});
  assert.equal(baseSubmits,0);assert.equal(focus,1);fields={name:"Saved"};await opened._onSubmit(button,{});assert.equal(await promise,"Saved");assert.equal(baseSubmits,1);
  fields={name:""};const canceled=validatedDialog({title:"Test",content:()=>"",validate:()=>({errors:[{field:"name",message:"missing"}]})});
  await new Promise(resolve=>setImmediate(resolve));await opened._onSubmit({dataset:{action:"cancel"},form:opened.form},{});assert.equal(await canceled,null);
 }finally{globalThis.FormData=OldFormData;delete globalThis.document;delete globalThis.foundry;}
});
