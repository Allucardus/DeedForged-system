import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {planStockArtwork} from "../scripts/artwork.mjs";
const catalog=JSON.parse(await fs.readFile(new URL("../data/actors.json",import.meta.url),"utf8"));
const ad=JSON.parse(await fs.readFile(new URL("../data/reedwater-adventure.json",import.meta.url),"utf8"));
const face="icons/svg/mystery-man.svg";
const root={name:"Deedforged Creatures & Heroes"};
const fields=(a)=>({id:a.name,type:a.type,name:a.name,img:face,prototypeToken:{texture:{src:face},actorLink:a.type==="character",width:3},folder:{name:a.folderName,folder:root},system:{ph:{value:3,max:10}}});
const rat=fields(catalog[0]),wolf=fields(catalog[1]),guard=fields(catalog[48]),hero=fields(catalog[49]);
guard.folder={name:"Reedwater • heroes and creatures"};
hero.img="worlds/custom/portrait.webp";
const unrelated={...rat,id:"custom",folder:{name:"Custom"},img:face};
const renamed={...hero,id:"renamed",name:"A new name",flags:catalog[49].flags,folder:null};
const scene={id:"scene",tokens:[{id:"one",actorId:rat.id,texture:{src:face},x:105,y:204,width:3},{id:"two",actorId:wolf.id,texture:{src:"worlds/custom/token.webp"}},{id:"three",actorId:unrelated.id,texture:{src:face}},{id:"four",actorId:guard.id,texture:{src:face}}]};
const plan=planStockArtwork(catalog,[rat,wolf,guard,hero,unrelated,renamed],[scene]);
assert.equal(plan.actorPatches.length,5);
assert.equal(plan.tokenCount,2);
assert.deepEqual(plan.scenePatches[0].updates.map(x=>x._id),["one","four"]);
assert.equal(plan.actorPatches.find(x=>x.actor===hero).patch.img,undefined);
assert.equal(plan.actorPatches.find(x=>x.actor===guard).patch.img,catalog[48].img);
assert.ok(plan.actorPatches.every(x=>Object.keys(x.patch).every(k=>["img","prototypeToken.texture.src"].includes(k))));
assert.deepEqual(Object.keys(plan.scenePatches[0].updates[0]).sort(),["_id","texture.src"]);
assert.equal(rat.system.ph.value,3);assert.equal(scene.tokens[0].x,105);
for(const {actor,patch} of plan.actorPatches){if(patch.img)actor.img=patch.img;if(patch["prototypeToken.texture.src"])actor.prototypeToken.texture.src=patch["prototypeToken.texture.src"];}
for(const {scene,updates} of plan.scenePatches){for(const u of updates)scene.tokens.find(t=>t.id===u._id).texture.src=u["texture.src"];}
const repeat=planStockArtwork(catalog,[rat,wolf,guard,hero,unrelated,renamed],[scene]);assert.equal(repeat.actorPatches.length,0);assert.equal(repeat.tokenCount,0);
const allAssets=new Set();
for(const a of catalog){
 for(const path of [a.img,a.prototypeToken.texture.src]){
  assert.ok(!allAssets.has(path));allAssets.add(path);
  await fs.access(new URL("../"+path.replace("systems/deedforged/",""),import.meta.url));
 }
}
for(const a of ad.actors){
 const src=catalog.find(x=>x.name===a.name);assert.equal(a.img,src.img);assert.equal(a.prototypeToken.texture.src,src.prototypeToken.texture.src);
}
for(const s of ad.scenes)for(const t of s.tokens){assert.equal(t.texture.src,ad.actors.find(a=>a._id===t.actorId).prototypeToken.texture.src);}
assert.equal(allAssets.size,136);
console.log("PASS 136 art paths (including werewolf placeholder), native adventure references, stock-only actor and placed token refresh, provenance, custom artwork preservation and repeat safety.");
