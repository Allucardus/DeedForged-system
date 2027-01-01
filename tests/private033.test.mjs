import {readStockItems} from "./pack-fixtures.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import * as H from "../scripts/healing-tracker.mjs";
import * as R from "../scripts/rules.mjs";
import * as LC from "../scripts/language-crypto.mjs";
import {safeImagePath,isMessageRecipient} from "../scripts/chat-tools.mjs";
import {tokenArt} from "../scripts/image-hover.mjs";
import {diceFormula} from "../scripts/chat-dice.mjs";
import {duplicatePlan,alreadyImported} from "../scripts/catalog-migration.mjs";
const actor={name:"Patient",system:{ph:{value:6,max:10},mh:{value:4,max:10},healingLog:{}}};
test("Healing slots: failed PH attempt permits retries; actual success closes PH only",()=>{
 const a=structuredClone(actor),k="combat-1";let e=H.eligibility(a,"heal-ph",k);assert.ok(e.eligible);a.system.healingLog["heal-ph"]=R.nextHealing(e.state,false);
 assert.equal(H.slotText(H.eligibility(a,"heal-ph",k).state),"Available (1 failed attempt)");assert.ok(H.eligibility(a,"heal-ph",k).eligible);
 a.system.healingLog["heal-ph"]=R.nextHealing(H.eligibility(a,"heal-ph",k).state,true);
 assert.equal(H.eligibility(a,"heal-ph",k).eligible,false);assert.ok(H.eligibility(a,"heal-mh",k).eligible);assert.ok(H.eligibility(a,"heal-ph","combat-2").eligible);
 assert.match(H.badgeText(a.system.healingLog,k),/PH healed/);assert.throws(()=>H.assertEligible(a,"heal-ph",k),/Already healed/);
});
test("Repeated failures leave the matching track available; full targets cannot consume a slot",()=>{
 const a=structuredClone(actor),k="combat-1";a.system.healingLog["heal-mh"]={key:k,attempts:2,success:false};assert.equal(H.eligibility(a,"heal-mh",k).eligible,true);
 a.system.ph.value=10;assert.equal(H.eligibility(a,"heal-ph",k).eligible,false);assert.deepEqual(H.eligibility(a,"heal-ph",k).state,{key:k,attempts:0,success:false});
});
test("Language audience includes selected users and GMs; encrypted plaintext not exposed to unknown or nonrecipient",async()=>{
 const users=[{id:"sender",character:{system:{knownLanguages:"Trade, Deep"}}},{id:"knower",character:{system:{knownLanguages:"trade"}}},{id:"unknown",character:{system:{knownLanguages:"Other"}}},{id:"outsider",character:{system:{knownLanguages:"Trade"}}},{id:"gm",isGM:true}];
 const partition=LC.partitionRecipients(users,["knower","unknown"],"TRADE","sender");
 assert.deepEqual(partition.audience,["sender","knower","unknown","gm"]);
 const doc={getFlag:()=>({ciphertext:"opaque"}),whisper:partition.audience};assert.ok(isMessageRecipient(doc,"unknown"));assert.ok(!isMessageRecipient(doc,"outsider"));assert.deepEqual(partition.clear,["sender","knower","gm"]);
 const pairs=Object.fromEntries(await Promise.all(users.map(async u=>[u.id,await LC.makeIdentity()]))),keys=Object.fromEntries(await Promise.all(partition.clear.map(async id=>[id,await LC.exportPublic(pairs[id])])));
 const payload={text:"Secret route to the hidden room",image:"worlds/demo/private.webp",mode:"ic"},envelope=await LC.seal(payload,keys);
 assert.ok(!JSON.stringify(envelope).includes(payload.text));assert.ok(!JSON.stringify(envelope).includes(payload.image));
 for(const id of partition.clear)assert.deepEqual(await LC.unseal(envelope,id,pairs[id].privateKey),payload);
 for(const id of ["unknown","outsider"])assert.equal(await LC.unseal(envelope,id,pairs[id].privateKey),null);
 assert.equal(await LC.unseal(envelope,"knower",pairs.unknown.privateKey),null);assert.notEqual(LC.languageMask(),payload.text);
 assert.equal(pairs.knower.privateKey.extractable,false);
});
test("URL policy rejects executable paths, traversal, unencrypted addresses and credentials",()=>{
 for(const bad of ["javascript:alert(1)","data:image/svg+xml,<svg>","https://u:p@example.com/a.png","http://example.com/a.png","systems/deedforged/../a.png","systems/%252e%252e/a.png","https://example.com/a.svg","https://127.0.0.1/a.png","//evil/a.png"])assert.equal(safeImagePath(bad),null,bad);
 assert.deepEqual(safeImagePath("systems/deedforged/assets/x.webp"),{src:"systems/deedforged/assets/x.webp",remote:false});assert.equal(safeImagePath("https://example.com/a.png").remote,true);
});
test("Image hover falls back to token image without observer rights; hidden tokens never show to player",()=>{
 const t={visible:true,actor:{img:"secret.webp",testUserPermission:()=>false},document:{hidden:false,texture:{src:"public.webp"}}};
 assert.equal(tokenArt(t,{isGM:false}),"public.webp");assert.equal(tokenArt(t,{isGM:true}),"secret.webp");t.document.hidden=true;assert.equal(tokenArt(t,{isGM:false}),null);
});
test("Dice tray supports arbitrary adjustable generic dice and bounds",()=>{assert.equal(diceFormula({4:2,20:1},-3),"2d4 + 1d20 - 3");assert.equal(diceFormula({6:100},999),"30d6 + 100");assert.throws(()=>diceFormula({},0),/at least one/);});
test("Duplicate preview preserves actor copies, differing Marks/properties/quantity, and keeps link IDs",()=>{
 const stock=[{type:"ability",name:"Flare",system:{key:"flare"}}],folder={id:"stock"},a={id:"1",name:"Flare",type:"ability",system:{key:"flare",marks:10,props:{P:1},quantity:1},folder},b=structuredClone(a);b.id="2";const variant=structuredClone(a);variant.id="3";variant.system.props.P=2;
 const quantity=structuredClone(a);quantity.id="4";quantity.system.quantity=3;const owned=structuredClone(a);owned.id="5";owned.parent={};const marked=structuredClone(a);marked.id="6";marked.system.marks=20;
 const plan=duplicatePlan([a,b,variant,quantity,owned,marked],stock,i=>i.folder.id==="stock");assert.deepEqual(plan.map(x=>[x.item.id,x.keep.id]),[["2","1"]]);assert.ok(alreadyImported(a,stock[0],"stock"));assert.equal(a.id,"1");
});
test("Every canonical stock icon exists and identity is unique; character token index is complete",async()=>{
 const c=await readStockItems();assert.equal(c.length,591);assert.equal(new Set(c.map(i=>i.type+":"+i.system.key)).size,591);assert.equal(new Set(c.map(i=>i.img)).size,591);
 for(const i of c)await fs.access(new URL("../"+i.img.replace("systems/deedforged/",""),import.meta.url));
 const t=JSON.parse(await fs.readFile(new URL("../data/character-art.json",import.meta.url),"utf8"));assert.equal(t.length,160);assert.equal(new Set(t.map(i=>i.img)).size,160);for(const i of t)await fs.access(new URL("../"+i.img.replace("systems/deedforged/",""),import.meta.url));
});
