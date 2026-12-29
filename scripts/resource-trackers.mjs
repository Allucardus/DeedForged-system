// Resource controls are projections of the existing Actor system data.
import * as R from "./rules.mjs";
import {slotText} from "./healing-tracker.mjs";
export function actionAdjustment(action,kind,delta){
 if(!["actions","reaction"].includes(kind)||![-1,1].includes(delta))throw Error("Invalid tracker correction.");
 const max=kind==="actions"?action.max:1,key=kind==="actions"?"value":"reaction";
 const value=R.clamp(action[key]+delta,0,max);
 return {key:"system.action."+key,value,changed:value!==action[key]};
}
export function healPip(state,kind){
 if(!R.healKind(kind))throw Error("Unknown healing track.");
 const maxAttempts=state.extra?3:2,available=R.canHeal(state),track=kind.slice(-2);
 return {kind,track,label:track.toUpperCase()+" heal",available,value:Number(available),attempts:state.attempts,maxAttempts,attemptText:state.attempts+"/"+maxAttempts+" attempts",status:slotText(state),resettable:state.attempts>0||state.success||!!state.extra};
}
export function healResetPatch(kind,key){
 if(!R.healKind(kind)||!key)throw Error("Unknown healing track or encounter.");
 // Explicit false also clears any previous Dramatic Recovery exception.
 return {["system.healingLog."+kind]:{key,attempts:0,success:false,extra:false}};
}
