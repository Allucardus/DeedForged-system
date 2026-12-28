import assert from "node:assert/strict";
import * as D from "../scripts/defense-rules.mjs";
import * as R from "../scripts/rules.mjs";
assert.equal(new Set(D.BASIC_DEFENSES.map(d=>d.stat)).size,6);
const choice=(key)=>{const d=D.BASIC_DEFENSES.find(d=>d.key===key);return [d.stat,d.skill,""];};
for(const [key,plus,minus] of [
 ["dodge",{ranged:true},{area:true}],
 ["parry",{weapon:true},{ranged:true}],
 ["brace",{area:true},{mental:true}],
 ["counter",{power:true},{weapon:true}],
 ["read",{mental:true},{area:true}],
 ["defy",{control:true},{physical:true}]
]){
 assert.equal(D.effectiveDefense(4,choice(key),plus).score,4); assert.equal(D.effectiveDefense(4,choice(key),plus).attackModifier,-1);
 assert.equal(D.effectiveDefense(4,choice(key),minus).score,4); assert.equal(D.effectiveDefense(4,choice(key),minus).attackModifier,1);
 assert.equal(D.effectiveDefense(4,choice(key),{}).score,4);
}
assert.equal(R.strikeCR(3,D.effectiveDefense(4,choice("dodge"),{area:true}).score),5);
assert.equal(D.effectiveDefense(null,choice("dodge"),{ranged:true}).score,null);
assert.equal(D.effectiveDefense(1,choice("dodge"),{area:true}).score,1);
assert.equal(D.effectiveDefense(4,choice("brace"),{area:true,mental:true}).score,4);
assert.equal(D.effectiveDefense(4,["AGI","Magic Shield","ability"],{area:true}).score,4);
console.log("PASS six stat defenses, fixed base, matchup-specific +1/−1, no natural-score creation, no stacking.");
