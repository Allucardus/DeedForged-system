import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {bossSource,bossDefaults,BOSS_TIERS,BOSS_ART,BOSS_MECHANICS} from "../scripts/boss-design.mjs";
import {defeatState,defeatText} from "../scripts/defeat-rules.mjs";
import {profile,sampleParty,simulate} from "../scripts/encounter-math.mjs";
test("zero health is incapacitation, not automatic death",()=>{
 for(const ph of [0,1,7])for(const mh of [0,1,7])for(const stabilized of [true,false]){
 const d=defeatState({ph:{value:ph},mh:{value:mh},stabilized}); assert.equal(d.down,ph===0||mh===0);assert.equal(d.stable,stabilized&&d.down);
 }
 assert.match(defeatText,/Only the player and GM together/);
});
test("boss presets generate legal new solo sources and existing portraits",()=>{
 for(const t of BOSS_TIERS)for(const m of BOSS_MECHANICS){
 const s=bossSource(bossDefaults(t.name,m.key)); assert.equal(s.system.creatureRole,"Solo");assert.equal(s.system.ph.value,t.ph);assert.equal(s.system.action.max,3);assert.equal(s.items.length,3);assert.equal(s.prototypeToken.actorLink,false);assert.ok(profile(s).attacks.length);assert.match(s.system.bossMechanics,/Counterplay:/);
 }
 for(const [art] of BOSS_ART)for(const dir of ["portraits","tokens"])assert.ok(fs.existsSync(new URL("../assets/creatures/"+dir+"/"+art+".webp",import.meta.url)),art);
});
test("invalid boss controls cannot create illegal source",()=>{
 for(const patch of [{ph:0},{armor:4},{training:5},{cost:4},{range:-1},{name:" "},{counter:""},{phase:100},{mechanic:"unknown"}])assert.throws(()=>bossSource({...bossDefaults(),...patch}));
});
test("boss estimate is reproducible and action tax is supported",()=>{
 const p=sampleParty("Novice",4).map(a=>profile(a)),b=[profile(bossSource(bossDefaults()))],opts={trials:30,seed:71247};
 const r=simulate(p,b,opts);assert.deepEqual(r,simulate(p,b,opts));assert.equal(r.win+r.loss+r.timeout,1);assert.equal(simulate(p,b,{...opts,enemyTax:1}).actions.enemies,2);
});
