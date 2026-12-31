import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {RESOURCE_LEVELS, partySEPPlan} from "../scripts/next-rules.mjs";
import {settings, quoteCart, reviewKey, makeOrder, deliverSEP} from "../scripts/sep-wizard-adapter.mjs";

const stock = JSON.parse(readFileSync(new URL("../data/themed-equipment.json",import.meta.url)));
const key = name => stock.find(r => r.name === name && r.system.gearGenre === "fantasy").system.key;
const sep = name => "sep:" + key(name);
const coins = name => "coins:" + key(name);
function world(overrides = {}) {
  const prefs = {resourceLevel:"standard", genre:"fantasy", sepRate:5, ...overrides};
  const actor = {
    id:"hero", uuid:"Actor.hero", type:"character", isOwner:true, items:[], system:{coins:0},
    async update(patch) {
      for (const [path,value] of Object.entries(patch)) this.system[path.slice(7)] = value;
    },
    async createEmbeddedDocuments(type, docs) {
      assert.equal(type, "Item");
      this.items.push(...docs);
    }
  };
  globalThis.game = {actors:[actor], user:{isGM:false}, settings:{get:(_,key)=>prefs[key]}};
  return {actor,prefs,quote:cart=>quoteCart(cart,stock,settings(actor))};
}

test("Every tier and genre converts only its assigned budget at both GM rates",()=>{
  for (const genre of new Set(stock.map(i=>i.system.gearGenre))) {
    for (const [resourceLevel,budget] of Object.entries(RESOURCE_LEVELS)) {
      for (const sepRate of [4,5]) {
        const {quote} = world({genre,resourceLevel,sepRate});
        assert.equal(quote({}).coins,budget*sepRate);
        const row = stock.find(i=>i.system.gearGenre===genre && i.system.starterEligible && i.system.sepCost<=budget);
        assert.equal(quote({["sep:"+row.system.key]:1}).spendable,budget-row.system.sepCost);
      }
    }
  }
});

test("A coin purchase reserves enough SEP, including partial conversions",()=>{
  const {quote} = world();
  const cart = {[coins("Dagger")]:1};
  assert.equal(quote(cart).coins,46);
  assert.equal(quote(cart).spendable,9);
  const mixed = {...cart,[sep("Dagger")]:1};
  assert.equal(quote(mixed).coins,41);
  assert.equal(quote(mixed).cashSpent,4);
  assert.equal(quote(mixed).lines.length,2);
  delete mixed[coins("Dagger")];
  assert.equal(quote(mixed).coins,45);
});

test("Exact payment, free clothing, limits, cash-only items and foreign stock",()=>{
  const {quote} = world();
  const cart = {[coins("Heavy Armor")]:1,[sep("Clothing")]:1};
  assert.equal(quote(cart).coins,0);
  assert.throws(()=>quote({...cart,[sep("Dagger")]:1}),/budget/);
  assert.throws(()=>quote({[sep("Clothing")]:2}),/quantity/);
  assert.throws(()=>quote({[sep("Veilcutter")]:1}),/available/);
  assert.throws(()=>quote({[coins("Dagger")]:0.5}),/quantity/);
  assert.throws(()=>quote({["coins:"+stock.find(x=>x.system.gearGenre==="modern").system.key]:1}),/genre/);
  assert.throws(()=>quote({oldKey:1}),/old cart/);
});

test("The GM assigns shared SEP before multiplayer checkout",()=>{
  const {actor,prefs,quote}=world();
  game.actors.push({...actor,id:"ally"});
  assert.throws(()=>settings(actor),/allocate/);
  prefs.sepParty=partySEPPlan({members:["hero","ally"],allocations:{hero:3,ally:6},rate:4});
  assert.equal(quote({}).budget,8);
  assert.equal(quote({}).coins,32);
  assert.equal(prefs.sepParty.unallocated,1);
  assert.throws(()=>settings({id:"outsider"}),/not included/);
});

test("A changed review cannot start the build, even if the cart still fits",()=>{
  const {actor,prefs,quote}=world();
  const cart = {[sep("Light Armor")]:1};
  const hero = {cart,sepReview:reviewKey(quote(cart))};
  assert.equal(makeOrder(actor,hero,stock).coins,45);
  prefs.sepRate=4;
  assert.throws(()=>makeOrder(actor,hero,stock),/Reopen/);
  prefs.sepRate=5;
  const changed = structuredClone(stock);
  changed.find(i=>i.system.key===key("Light Armor")).system.sepCost=2;
  assert.throws(()=>makeOrder(actor,hero,changed),/Reopen/);
  assert.deepEqual(actor.system,{coins:0});
});

test("Checkout checks ownership and current settings before any delivery",async()=>{
  const {actor,prefs}=world();
  const order=makeOrder(actor,{cart:{}},stock);
  actor.isOwner=false;
  await assert.rejects(deliverSEP(actor,order,stock),/ownership/);
  actor.isOwner=true;
  prefs.resourceLevel="poor";
  await assert.rejects(deliverSEP(actor,order,stock),/settings changed/);
  assert.equal(actor.system.sepReceipt,undefined);
});

test("Retry after an interrupted inventory write does not duplicate items or coins",async()=>{
  const {actor}=world();
  const order=makeOrder(actor,{cart:{[sep("Light Armor")]:1,[coins("Dagger")]:1}},stock);
  order.config=Object.fromEntries(Object.entries(order.config).reverse());
  const create=actor.createEmbeddedDocuments;
  actor.createEmbeddedDocuments=async function(type,docs){
    await create.call(this,type,docs.slice(0,1));
    throw Error("interrupted");
  };
  await assert.rejects(deliverSEP(actor,order,stock),/interrupted/);
  actor.createEmbeddedDocuments=create;
  await deliverSEP(actor,order,stock);
  await deliverSEP(actor,order,stock);
  assert.deepEqual(actor.items.map(i=>i.name),["Light Armor","Dagger"]);
  assert.ok(actor.items.every(i=>i.system.equipped===false));
  assert.equal(actor.system.coins,41);
  assert.equal(actor.system.sepReceipt.completed,true);
});
