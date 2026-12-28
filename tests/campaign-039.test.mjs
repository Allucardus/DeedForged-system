import test from "node:test";import assert from "node:assert/strict";import {PORTALS,memoryDelta} from "../scripts/campaign-memory.mjs";
test("Portal catch-up is capped and never removes earned marks",()=>{
 assert.equal(memoryDelta(25,20,30),5);assert.equal(memoryDelta(60,20,30),0);assert.equal(memoryDelta(0,40,100),40);assert.equal(PORTALS.length,4);assert.equal(memoryDelta(240,100,250),10);
});
