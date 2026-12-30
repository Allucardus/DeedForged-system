// Character-owned weapon effects. Equipment never earns Marks.
import * as R from "./rules.mjs";
import {tags} from "./equipment.mjs";
import {isRangedWeapon} from "./targeting.mjs";
import * as AP from "./ability-points.mjs";
export const COMBAT_SKILLS=["Melee Combat","Ranged Combat"];
export const WEAPON_SPECIALIZATIONS=["Swordsmanship","Archery","Crossbows","Thrown Weapons","Polearms","Heavy Weapons","Daggers","Axes","Blunt Weapons","Shield Combat","Grappling","Unarmed Combat","Striking","Throws","Dual Wielding","Improvised Weapons","Firearms"];
export const isWeaponSpecialization=i=>i?.type==="specialization"&&(WEAPON_SPECIALIZATIONS.some(n=>n.toLowerCase()===String(i.name).toLowerCase())||/^Weapon Mastery:/i.test(i.name)||tags(i).includes("weapon-specialization"));
export const combatSkill=name=>COMBAT_SKILLS.includes(name);
export const pointsFor=i=>R.rank(i?.system?.marks??0);
export const KEYS=["H","R","A","D"];
export const fixed=(a,w)=>w?.system?.creatureBasic||a?.type==="creature"&&!a.system.advance;
export function properties(w,thrown=false){
 if(w?.type!=="weapon")return {};
 const s=w.system,t=tags(w),ranged=thrown||isRangedWeapon(w),out={};
 if(["physical","mental"].includes(s.kind))out.H=4;
 if(ranged)out.R=4;else if(t.includes("reach"))out.R=1;
 if(!thrown&&(!ranged&&(t.includes("cleave")||t.includes("sweep"))||ranged&&(t.includes("scatter")||t.includes("weapon-area")||/shotgun/i.test(w.name))))out.A=4;
 if(t.includes("weapon-duration")&&t.includes("grapple"))out.D=4;
 return out;
}
export const propertyName=(k,w,thrown=false)=>k==="R"?(thrown||isRangedWeapon(w)?"Range (+5 ft.)":"Reach (+5 ft.; max 1)"):k==="A"?"Sweep / scatter (one chosen square per point)":k==="H"?"Damage (+1 available Harm)":"Eligible restraint Duration";
const clean=(input,keys)=>{if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!keys.includes(k)))throw Error("Invalid effect allocation.");return Object.fromEntries(keys.map(k=>{const n=input[k]??0;if(!Number.isInteger(n)||n<0)throw Error("Effect points must be nonnegative integers.");return [k,n];}));};
export function validate(w,rank,input,{thrown=false,boosts=[]}={}){
 const cap=properties(w,thrown),p=clean(input,KEYS);
 if(KEYS.some(k=>p[k]>(cap[k]??0))||Object.values(p).reduce((a,b)=>a+b,0)>rank)throw Error("Allocate up to "+rank+" Weapon Points, using only this weapon's legal properties.");
 const result={...R.emptyProps(),...p};for(const k of boosts.filter(k=>KEYS.includes(k))){if(++result[k]>(cap[k]??0))throw Error("Weapon "+k+" exceeds its property cap.");}return result;
}
export const preset=(w,rank,thrown=false)=>Object.fromEntries(KEYS.map(k=>[k,k==="H"&&properties(w,thrown).H?rank:0]));
// Martial techniques share ONE rank budget. Ability points buy the technique's
// authored effects, weapon points supply Harm. Neither allocation is permanent.
export function techniqueAllocation({abilityRank,weaponRank,allowed,input,recoveryCap=2}){
 const p=clean(input,AP.KEYS),a=Object.values(p).reduce((x,y)=>x+y,0)-p.H;
 if(p.H>weaponRank||p.H>4||a>abilityRank||a+p.H>Math.max(abilityRank,weaponRank)||!R.legalProps({...p,H:0},{budget:abilityRank,allowed,damaging:true,vCap:recoveryCap}))throw Error("Martial technique uses one shared budget: up to "+Math.max(abilityRank,weaponRank)+" points total; non-H effects ≤ ability rank, H ≤ weapon specialization rank.");
 return p;
}
export function techniquePreset({abilityRank,weaponRank,allowed,preset,recoveryCap=2}){
 const p={...preset,H:0};p.H=Math.min(weaponRank,Math.max(abilityRank,weaponRank)-Object.values(p).reduce((a,b)=>a+b,0));
 return techniqueAllocation({abilityRank,weaponRank,allowed,input:p,recoveryCap});
}
export function footprint({points=0,shape="",cells=[]}={}){
 if(shape&&!(shape==="single"||shape==="custom"))throw Error("Weapons use only selected 5-ft squares, not ability area templates.");
 return AP.areaPlan({points,shape,cells});
}
