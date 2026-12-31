import assert from "node:assert/strict";

// Foundry v14 adds document defaults and moves scene backgrounds into levels.
// Verify every authored source field; normalize only known schema migrations
// and HTML entity serialization, and reject missing records or changed arrays.
export function assertNativeAdventure(native, source) {
 const expected = structuredClone(source);
 for (const scene of expected.scenes) {
  const actual = native.scenes.find(s => s._id === scene._id);
  assert.ok(actual, `Missing scene ${scene.name}`);
  const level = actual.levels?.find(l => l._id === actual.initialLevel);
  assert.ok(level, `${scene.name}: missing initial level`);
  const {src, ...textures} = scene.background;
  assert.equal(level.background.src, src, `${scene.name}: background`);
  for (const [key,value] of Object.entries(textures)) assert.deepEqual(level.textures[key],value,`${scene.name}: ${key}`);
  if (Object.hasOwn(scene,"thumbnail")) assert.equal(actual.thumb,scene.thumbnail,`${scene.name}: thumbnail`);
  // Legacy templates may only disappear when empty; non-empty authored data
  // must be migrated explicitly, rather than ignored by this test.
  assert.deepEqual(scene.templates,[]);
  assert.deepEqual(actual.templates??[],[]);
  delete scene.background;delete scene.thumbnail;delete scene.templates;
 }
 const html = value => value.replace(/&#x27;|&#39;|&apos;/g,"'").replace(/&quot;/g,'"');
 const compare=(actual, expected, path)=>{
  if(Array.isArray(expected)) {
   assert.ok(Array.isArray(actual),path);assert.equal(actual.length,expected.length,path);
   expected.forEach((value,index)=>compare(actual[index],value,`${path}[${index}]`));
  } else if(expected && typeof expected === "object") {
   assert.ok(actual && typeof actual === "object",path);
   for(const [key,value] of Object.entries(expected)) {
    assert.ok(Object.hasOwn(actual,key),`${path}.${key}: missing authored field`);
    compare(actual[key],value,`${path}.${key}`);
   }
  } else if(path.endsWith(".text.content") && typeof expected==="string") {
   assert.equal(html(actual),html(expected),path);
  } else assert.deepEqual(actual,expected,path);
 };
 compare(native,expected,source.name);
}
