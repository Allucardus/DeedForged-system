// Pure multi-round Effort lifecycle. Charges preserve already-paid actions and
// selected Effort, not a rolled attack or a target. Normal property caps apply.
export const CHARGE_CR=3;
export const eligibleCharge=i=>i?.type==="ability"&&!i.system.reaction&&!/\bconc-(?:disrupt|pressure|ward)-/.test(i.system.tags??"")&&["physical","mental","control","heal-ph","heal-mh","cleanse"].includes(i.system.kind);
export const chargeRound=(charge,combat)=>charge?.id&&charge.combat===combat?.id&&Number.isInteger(combat.round)?combat.round-charge.round+1:0;
export const currentCharge=(charge,combat)=>chargeRound(charge,combat)>=1&&chargeRound(charge,combat)<=3;
export function beginCharge({id,combat,round,itemId,stat,skillId,weaponId,minimum,boosts,ph,mh,allocation=null,areaShape=""}){
 if(!id||!combat||!itemId||!Number.isInteger(round)||round<1||!Number.isInteger(minimum)||minimum<1||minimum>3||!Array.isArray(boosts)||minimum+boosts.length>3)throw Error("Invalid first round of Accumulating Effort.");
 return {id,combat,round,itemId,stat,skillId:skillId??"",weaponId:weaponId??"",minimum,boosts:[...boosts],firstBoosts:[...boosts],allocation,areaShape,pending:[],pressure:0,paid:[minimum+boosts.length,0,0],ph,mh};
}
export function addChargeBoost(charge,combat,key,available){
 const n=chargeRound(charge,combat);
 if(key==="D")throw Error("Duration must be purchased in the first round of Accumulating Effort.");
 if(n<2||n>3||charge.paid[n-1]||available<n||typeof key!=="string"||!key)throw Error("Buy at most one extra boost in round 2 (2 actions) or round 3 (3 actions).");
 const paid=[...charge.paid];paid[n-1]=n;
 return {...charge,paid,boosts:[...charge.boosts,key]};
}
export function validateCharge(charge,combat,f,minimum){
 if(charge?.pending?.length)throw Error("Resolve concentration before releasing.");
 if(!currentCharge(charge,combat)||charge.id!==f.chargeId||charge.itemId!==f.itemId||charge.stat!==f.stat||charge.skillId!==(f.skillId??"")||charge.weaponId!==(f.weaponId??"")||f.reaction||minimum>charge.minimum||!Array.isArray(charge.paid)||charge.paid.length!==3||charge.paid[0]<charge.minimum||charge.paid[0]>3||![0,2].includes(charge.paid[1])||![0,3].includes(charge.paid[2])||charge.paid.slice(chargeRound(charge,combat)).some(Boolean)||charge.boosts.length!==charge.paid[0]-charge.minimum+Number(!!charge.paid[1])+Number(!!charge.paid[2])||JSON.stringify(charge.boosts)!==JSON.stringify(f.boosts)||f.actions!==minimum+charge.boosts.length||JSON.stringify(charge.allocation??null)!==JSON.stringify(f.allocation??null)||charge.boosts.slice(charge.paid[0]-charge.minimum).includes("D"))throw Error("Accumulating Effort payment or selection is no longer valid. Check range and accumulated Effort.");
 return true;
}
export const spentChargeActions=c=>c.paid.reduce((a,b)=>a+b,0);
export const chargeMarkActions=c=>Math.min(3,c.minimum+c.boosts.length);
export const harmTracks=(c,s)=>["ph","mh"].filter(t=>Number(s[t]?.value)<Number(c[t]));
export const concentrationBlocked=(system,item)=>!item||!eligibleCharge(item)||system.ph?.value<=0||system.mh?.value<=0||!!(system.conditions?.incapacitated||system.conditions?.unconscious||system.conditions?.silenced&&item.system.tags?.includes("verbal")||system.conditions?.disarmed&&item.system.masterySkill==="weapon");

export const firstRoundBoosts=c=>c.firstBoosts??c.boosts.slice(0,c.paid[0]-c.minimum);
export const chargePending=c=>Array.isArray(c?.pending)?c.pending:[];
