import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {GOALS} from "../scripts/character-goals.mjs";
import {references, languageRows, goalJournal, goalEntry, setupGoalPack, editDescription, identityContext, readGoal} from "../scripts/sheet-identity.mjs";

test("Starting languages stay separate from study and custom languages",()=>{
 const s={ancestry:"Elf",knownLanguages:"common, ElF, River Sign, Goblin, goblin",
  languageStudy:{a:{name:"High Speech",marks:6},b:{name:"Goblin",marks:2},c:{name:"Old",marks:10}}};
 const result=languageRows(s);
 assert.deepEqual(result.starting,["Common","Elf"]);
 assert.deepEqual(result.learned,["Goblin","River Sign"]);
 assert.deepEqual(result.study,[{name:"High Speech",marks:6,max:10}]);
 assert.deepEqual(languageRows({}).starting,["Common","Human"]);
});

test("Origin references list visible copies without loading full packs",()=>{
 const item={type:"ancestry",name:"Elf",uuid:"Item.elf",visible:true};
 const pack={visible:true,documentName:"Item",index:[{...item,_id:"elf"}],metadata:{label:"Test"},getUuid:id=>"Pack."+id};
 const refs=references("ancestry"," ELF ",[item,{...item,visible:false}],[pack,{...pack,visible:false}]);
 assert.deepEqual(refs.map(x=>x.uuid),["Item.elf","Pack.elf"]);
 assert.deepEqual(references("background","Elf",[item],[pack]),[]);
 assert.deepEqual(references("ancestry","Custom",[item],[pack]),[]);
});

test("Personal goal journals match by ID after renaming and omit actor notes",()=>{
 const goal=GOALS[0], doc=goalJournal({...goal,progress:["private note"]});
 assert.ok(!JSON.stringify(doc).includes("private note"));
 assert.equal(doc.pages[0].type,"text");
 doc.name="Renamed";
 assert.equal(goalEntry([doc],goal),doc);
 assert.equal(goalEntry([doc],GOALS[1]),undefined);
});

test("GM setup is optional and does not duplicate entries or modify actors",async()=>{
 const rows=[],packs=new Map();
 const pack={documentName:"JournalEntry",collection:"world.deedforged-personal-goals",getIndex:async()=>rows};
 let consent=false;
 globalThis.game={user:{isGM:false},packs};
 globalThis.ui={notifications:{info(){}}};
 globalThis.foundry={applications:{api:{DialogV2:{confirm:async()=>consent}}},documents:{
  collections:{CompendiumCollection:{createCompendium:async data=>{
   assert.equal(data.type,"JournalEntry");packs.set(pack.collection,pack);return pack;
  }}},JournalEntry:{createDocuments:async data=>rows.push(...data)}
 }};
 const actor={sheet:{render(){}}};
 await assert.rejects(setupGoalPack(actor),/GM/);
 game.user.isGM=true;
 await setupGoalPack(actor);
 assert.equal(packs.size,0);
 consent=true;
 await setupGoalPack(actor);
 await setupGoalPack(actor);
 assert.equal(rows.length,GOALS.length);
});

test("Goal link opens the matching journal and falls back to the definition",async()=>{
 const goal=GOALS[0],actor={system:{personalGoal:goal}};
 let opened=false,preview=false;
 const pack={visible:true,documentName:"JournalEntry",getIndex:async()=>[{...goalJournal(goal),_id:"one"}],
  getDocument:async id=>({visible:true,sheet:{render(){opened=id;}}})};
 globalThis.game={packs:new Map([["world.deedforged-personal-goals",pack]])};
 globalThis.foundry={applications:{api:{DialogV2:{prompt:async args=>{preview=args.content;}}}}};
 await readGoal(actor);
 assert.equal(opened,"one");
 pack.visible=false;
 await readGoal(actor);
 assert.ok(preview.includes(goal.description));
});

test("Profile edits respect ownership and leave the existing biography intact",async()=>{
 const profile={age:"23"},actor={system:{biography:"Original"},getFlag:()=>profile,update:async data=>{actor.patch=data;}};
 globalThis.game={user:{isGM:false}};
 globalThis.foundry={applications:{api:{DialogV2:{prompt:async()=>({age:"24",height:"5 ft",badKey:"ignore"})}}}};
 await assert.rejects(editDescription(actor,"physical"),/own/);
 actor.isOwner=true;
 await editDescription(actor,"physical");
 assert.deepEqual(actor.patch,{"flags.deedforged.identityProfile.age":"24","flags.deedforged.identityProfile.height":"5 ft"});
 assert.equal(actor.system.biography,"Original");
 const v=identityContext(actor,{active:[],legacy:[]});
 assert.equal(v.hasNotes,true);
 assert.equal(v.physical[0].value,"23");
});

test("The Identity tab keeps all trait, origin, and language controls",()=>{
 const html=readFileSync(new URL("../templates/actor/tabs/identity.hbs",import.meta.url),"utf8");
 for(const action of ["originPower","languagePractice","changeTrait","readOrigin","readGoal","storyGoal","editStory","editProfile"])
  assert.ok(html.includes('data-action="'+action+'"'),action);
 for(const transition of ["add","retire","restore"])assert.ok(html.includes('data-transition="'+transition+'"'));
 assert.ok(html.includes('name="system.knownLanguages"'));
 assert.equal((html.match(/df-profile-column"/g)??[]).length,3);
});
