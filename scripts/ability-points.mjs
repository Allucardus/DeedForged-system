// Reusable rank points and footprint budgets. A saved allocation is a preset,
// not a permanent expenditure; NPCs retain their fixed authored effects.
import * as R from "./rules.mjs";
export const KEYS=["R","A","D","H","V"];
export const pointsFor=i=>R.rank(i?.system?.marks??0);
export const fixedEffects=(a,i)=>a?.type==="creature"&&!a.system.advance||i?.system?.kind==="bond";
export function validateAllocation(a,i,allocation,{allowed="",recoveryCap=2,mastery=false}={}){
 if(!allocation||typeof allocation!=="object"||Array.isArray(allocation)||Object.keys(allocation).some(k=>!KEYS.includes(k)))throw Error("Invalid Ability Point allocation.");
 const p=R.emptyProps();for(const k of KEYS){const v=allocation[k]??0;if(!Number.isInteger(v)||v<0)throw Error("Ability Points must be nonnegative integers.");p[k]=v;}
 if(mastery&&p.H)throw Error("This technique uses weapon mastery for Harm.");
 if(!R.legalProps(p,{budget:pointsFor(i),allowed,damaging:["physical","mental"].includes(i.system.kind),vCap:recoveryCap}))throw Error("Allocate at most "+pointsFor(i)+" legal Ability Points; property caps still apply.");
 return Object.fromEntries(KEYS.map(k=>[k,p[k]]));
}
export function preset(a,i,options){const p=Object.fromEntries(KEYS.map(k=>[k,Number(i?.system?.props?.[k]??0)]));if(options.mastery)p.H=0;if(fixedEffects(a,i))return p;try{return validateAllocation(a,i,p,options);}catch{return Object.fromEntries(KEYS.map(k=>[k,0]));}}
export function normalAbilityRange(i){const n=i?.system?.baseRange??5;if(i?.type!=="ability"||n!==10||i.parent?.type==="creature"&&!i.parent.system.advance)return n;const tag=String(i.system.tags??"");return /(?:^|[,;\s])(?:inherent-range|weapon-range|reach|long-range)(?:$|[,;\s])/.test(tag)?n:5;}
export const AREA_SHAPES={custom:"Custom 5-ft squares",cone:"15-ft cone",burst:"20-ft-diameter burst",innate:"Printed innate area",single:"Single target"};
export function areaPlan({points=0,innate=false,shape="",cells=[]}={}){
 if(!Number.isInteger(points)||points<0||points>4||!Array.isArray(cells)||cells.some(c=>typeof c!=="string"||!c))throw Error("Invalid Area Points.");
 const mode=shape|| (points?"custom":innate?"innate":"single");
 if(!Object.hasOwn(AREA_SHAPES,mode))throw Error("Unknown area shape.");
 const distinct=new Set(cells).size;
 if(mode==="custom"&&(points<1||distinct>points))throw Error("Custom area requires one Ability Point/Effort per selected 5-ft square ("+points+" available).");
 if((mode==="cone"||mode==="burst")&&points<4)throw Error("The standard template costs four Area Points.");
 if(mode==="innate"&&(!innate||points))throw Error("Innate area is the printed base effect only.");
 if(mode==="single"&&(distinct>1||points))throw Error("Choose a legal area shape for this activation.");
 return {shape:mode,label:AREA_SHAPES[mode],points,distinct,area:mode!=="single"};
}
export const areaText=plan=>plan.shape==="custom"?plan.points+" × 5-ft square(s), separate squares allowed":plan.label;
