// One actual recovery per track, at most two attempts. Derived from the engine log.
import * as R from "./rules.mjs";
export const HEAL_TRACKS=["heal-ph","heal-mh"];
export function eligibility(actor,kind,key){
 if(!HEAL_TRACKS.includes(kind))throw Error("Unknown healing track.");
 const track=kind.slice(-2),state=R.healingState(actor.system.healingLog?.[kind],key);
 return {track,state,eligible:R.canHeal(state)&&actor.system[track].value<actor.system[track].max,
 reason:state.success?"Already healed this "+track.toUpperCase()+" track":!R.canHeal(state)?"All "+track.toUpperCase()+" attempts used":actor.system[track].value>=actor.system[track].max?"At full "+track.toUpperCase():"Available"};
}
export function slotText(state){return state.success?"Healed ✓":state.extra?(state.attempts>=3?"3/3 attempts used":"Dramatic Recovery available (2/3)"):state.attempts>=2?"2/2 attempts used":state.attempts===1?"Retry available (1/2)":"Available (0/2)";}
export function assertEligible(actor,kind,key){
 const e=eligibility(actor,kind,key);
 if(!e.eligible)throw Error(actor.name+": "+e.reason+". Recipient already had a healing attempt that succeeded, two attempts, or is at full health.");
 return e;
}
export function badgeText(log,key){
 return HEAL_TRACKS.map(kind=>({kind,state:R.healingState(log?.[kind],key)})).filter(x=>x.state.success||!R.canHeal(x.state)).map(x=>x.kind.slice(-2).toUpperCase()+(x.state.success?" healed ✓":" care ×")).join(" · ");
}
