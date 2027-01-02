import test from "node:test";
import assert from "node:assert/strict";
import * as I from "../scripts/identity.mjs";
import * as L from "../scripts/language-crypto.mjs";
import * as S from "../scripts/chat-speaker.mjs";
import * as C from "../scripts/map-counters.mjs";
import * as R from "../scripts/rules.mjs";
import * as PB from "../scripts/power-builder.mjs";
import * as B from "../scripts/book-links.mjs";
test("Default Common/Human, ancestry changes, additional custom languages deduplicated",()=>{
 assert.deepEqual(I.knownLanguages({}),["Common","Human"]);
 assert.deepEqual(I.knownLanguages({ancestry:"Elf",knownLanguages:"common,ElF; Trade\n Deep"}),["Common","Elf","Trade","Deep"]);
 assert.equal(L.knowsLanguage({character:{system:{ancestry:"Elf"}}},"ELF"),true);
 assert.equal(L.knowsLanguage({character:{system:{ancestry:"Elf",background:"Sailor"}}},"Human"),false);
});
test("Two origin slots require real origin, not extra benefits; trait checks preserve owned powers",()=>{
 const sys={ancestry:"Elf",background:"Miner",originTrait1:"Keen Sense",originSource1:"ancestry",originTrait2:"Stonewise",originSource2:"background"};
 assert.deepEqual(I.originTraits(sys),[{name:"Keen Sense",source:"ancestry",origin:"Elf",tags:["enhanced-senses"]},{name:"Stonewise",source:"background",origin:"Miner",tags:[]}]);assert.deepEqual(I.validateOrigin(sys),[]);
 const i={type:"ability",system:{originTrait:"keen sense",marks:30}};assert.doesNotThrow(()=>I.assertTraitAccess({system:sys},i));assert.throws(()=>I.assertTraitAccess({system:{...sys,originTrait1:""}},i),/Requires origin trait/);assert.equal(i.system.marks,30);
 assert.ok(I.validateOrigin({...sys,background:""}).length);assert.ok(I.validateOrigin({...sys,originTrait2:"KEEN SENSE"}).length);
 assert.equal(I.originTraits({...sys,background:""}).length,1);
});
test("Power design links origin trait without an extra rank or property",()=>{
 const ctx={gm:true,skills:["Perception"],catalog:[],names:()=>[],originTraits:[{name:"Keen Sense",origin:"Elf",source:"ancestry"}]};
 const raw={name:"Night Vision",kind:"utility",stat:"AWA",cost:1,description:"See in dim light",target:"self",parent:"Perception",originTrait:"Keen Sense"};
 const p=PB.validatePower(raw,ctx);assert.deepEqual(p.errors,[]);assert.equal(p.value.system.originTrait,"Keen Sense");assert.equal(p.value.system.marks,0);assert.equal(PB.validatePower({...raw,originTrait:"Flight"},ctx).errors[0].field,"originTrait");
});
test("GM controlled token uses token name; explicit OOC, roll and whisper are untouched",()=>{
 const token={actor:{id:"a",name:"Actor",isOwner:false},document:{id:"t",name:"Guard Captain",parent:{id:"s"}}};
 assert.deepEqual(S.typedSpeaker("Greetings",[token],{isGM:true}),{scene:"s",token:"t",actor:"a",alias:"Guard Captain"});
 for(const line of ["/ooc hello","/o hello","/roll 1d4","/w GM secret",""])assert.equal(S.typedSpeaker(line,[token],{isGM:true}),null);
 assert.equal(S.typedSpeaker("Greetings",[token],{isGM:false}),null);assert.equal(S.typedSpeaker("Greetings",[],{isGM:true}),null);
});
test("Portrait uses visible token art; hidden token, private outsider, remote paths and blind messages cannot leak",()=>{
 const token={hidden:false,texture:{src:"assets/guard.webp"},actor:{img:"assets/secret.webp",testUserPermission:()=>false}};
 const message={speaker:{scene:"s",token:"t",actor:"a"},visible:true,user:{avatar:"icons/svg/mystery-man.svg"}};
 const ctx={user:{id:"p"},scenes:new Map([["s",{tokens:new Map([["t",token]])}]])};
 assert.equal(S.portraitSource(message,ctx),"assets/guard.webp");token.hidden=true;assert.equal(S.portraitSource(message,ctx),null);token.hidden=false;
 assert.equal(S.portraitSource({...message,isContentVisible:false},ctx),null);assert.equal(S.portraitSource({...message,getFlag:()=>({}),whisper:["other"]},ctx),null);
 for(const path of ["https://x/a.png","../a.png","assets/%2e%2e/a.png","data:image/png","//x/a.webp","assets/bad.svg"])assert.equal(S.localPortraitPath(path),null);
});
test("Map counters are native movable Drawings with independent persistent labels and manual bounds",()=>{
 const a=C.counterDrawing({label:"Air supply",value:3},{userId:"gm",x:10,y:20,grid:100});const b=C.counterDrawing({label:"Gate",value:8},{userId:"gm",x:30,y:40});
 assert.equal(a.text,"Air supply\n3");assert.equal(a.locked,false);assert.equal(a.shape.type,"e");assert.equal(a.shape.width,a.shape.height);assert.equal(a.x,10);assert.equal(a.author,"gm");
 const s=a.flags.deedforged.mapCounter;assert.equal(C.counterChange(s,"minus").value,2);assert.equal(C.counterChange({...s,value:0},"minus").value,0);assert.equal(C.counterChange({...s,value:9},"reset").value,3);assert.equal(b.flags.deedforged.mapCounter.value,8);
});
test("Defense preserves RP rank and applies the same d4−1 rule",()=>{
 const pool=[R.die(0,"stat"),R.die(2,"skill")];const d=R.defensePool(pool);assert.deepEqual(d.map(x=>x.rank),[0,2]);assert.equal(d[0].sides,4);assert.equal(pool[0].rank,0);assert.equal(R.defenseScore(d.map((x,i)=>({...x,value:i+2}))),3);assert.equal(R.evaluate([{...pool[0],value:3}],3).successes,0);
});
test("External book references migrate only old local PDF links and preserve page ownership",()=>{
 const p={_id:"page",type:"pdf",src:"systems/deedforged/assets/rules/Deedforged_Starter_Rules.pdf",ownership:{default:2}};
 const n=B.externalPage(p);assert.equal(n.type,"text");assert.equal(n._id,p._id);assert.deepEqual(n.ownership,p.ownership);assert.ok(n.text.content.includes(B.BOOK_REPO));assert.equal(B.rewriteBookLinks("worlds/demo/notes.pdf"),"worlds/demo/notes.pdf");assert.equal(B.externalPage(n).text.content,n.text.content);
});
