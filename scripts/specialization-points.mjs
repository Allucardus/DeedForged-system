// Earned nonweapon specialization ranks grant reusable roll boosts, not a second Skill pool.
import * as R from "./rules.mjs";
import * as WP from "./weapon-points.mjs";
export const KEYS = Object.freeze(["S","N"]);
export const isSkillSpecialization = item => item?.type === "specialization" && !WP.isWeaponSpecialization(item);
export const pointsFor = item => isSkillSpecialization(item) ? R.rank(item.system.marks??0) : 0;
export const MAX_SKILL_DICE = 6; // Existing four trained dice plus two Effort dice.
export function allocate(points, _attributeDice, skillDice, input=null) {
 const caps={S:4-skillDice[0].rank,N:Math.max(0,MAX_SKILL_DICE-skillDice.length)};
 const p={S:0,N:0};
 if(input===null){
  // Default is deterministic for previews, NPCs, and old callers; players may choose.
  for(const key of KEYS){if(key==="N"&&skillDice[0].rank+p.S===0)continue;p[key]=Math.min(points,caps[key]);points-=p[key];}
 }else{
  if(typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>k!=="T"&&!KEYS.includes(k)))throw Error("Invalid Specialization Points allocation.");
  // Old branch requests may contain a zero T field. Never accept an Attribute boost.
  if(Object.hasOwn(input,"T")&&input.T!==0)throw Error("Specialization Points cannot boost the Attribute die.");
  for(const key of KEYS){const n=input[key]??0;if(!Number.isInteger(n)||n<0||n>caps[key])throw Error("Specialization "+R.BOOST_NAMES[key]+" exceeds the legal dice pool.");p[key]=n;}
  if(KEYS.reduce((sum,key)=>sum+p[key],0)>points)throw Error("Specialization Points exceed earned rank.");
  if(p.N&&skillDice[0].rank+p.S===0)throw Error("Train the Skill die before adding quantity.");
 }
 return p;
}
export function apply(points, attributes, skills, input=null, label="Skill") {
 const p=allocate(points,attributes,skills,input);
 // Attribute dice are unchanged; only ordinary Effort or eligible gear can boost them.
 const ad=attributes.slice();
 const sd=skills.map(d=>p.S?R.die(d.rank+p.S,d.label):d);
 for(let j=0;j<p.N;j++)sd.push(R.die(sd[0].rank,label+" "+(sd.length+1)));
 return {attributes:ad,skills:sd,allocation:p};
}
