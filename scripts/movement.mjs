// v14 native movement workflow: preMoveToken is only called on the initiating
// client, moveToken on every client. Only the initiating client applies costs.
// Measure paths rather than straight-line distances, including terrain costs.
import * as E from "./engine.mjs";
const plans=new Map(),freeMoves=new Map(),freePaths=new Map();
const planId=(doc,m)=>doc.uuid+":"+m.id;
const isVoluntary=m=>["dragging","keyboard"].includes(m?.method);
const getSetting=()=>game.settings.get(E.ID,"trackMovement")!==false;
const now=()=>Date.now();
const activeToken=(a,doc)=>{
 const c=E.combatFor(a)?.combatant;
 return E.activeTurn(a)&&(!c?.tokenId||c.tokenId===doc.id)&&(!c?.token?.id||c.token.id===doc.id);
};
const field=(s,difficult)=>Math.max(0,Number(difficult?s?.distance:Math.max(s?.distance??0,s?.cost??0))||0);
const total=(m,difficult)=>field(m.passed,difficult)+field(m.pending,difficult);
function warn(message){ui.notifications.warn(message);return false;}
export function grantFreeMove(a){
 E.requireGM();freeMoves.set(a.uuid,now()+60000);
 ui.notifications.info("Free GM move armed for "+a.name+". Drag the token once within 60 seconds; no actions or advancement will be spent.");
}
// Pure preflight for ordinary movement. The approved total includes the whole
// pending path, so a long drag is rejected before any position is changed.
export function preMoveToken(doc,movement){
 const a=doc?.actor;if(!a||!E.combatFor(a)||!getSetting()||!isVoluntary(movement))return;
 const id=planId(doc,movement),prior=plans.get(id);
 if(freePaths.get(id)>now())return;
 if(game.user.isGM&&freeMoves.get(a.uuid)>now()){freeMoves.delete(a.uuid);freePaths.set(id,now()+60000);return;}
 // The GM may reposition any non-active token (forced movement, staging).
 if(!activeToken(a,doc)){if(game.user.isGM)return;return warn("Wait for your turn before moving this token.");}
 if(a.system.conditions.restrained)return warn("Restrained: voluntary movement is zero.");
 if(E.incapacitated(a))return warn("Incapacitated: cannot move.");
 if(prior){
  if(prior.turn!==E.currentTurnKey(a))return warn("The combat turn changed.");
  if(Math.max(0,Math.round((prior.rawStart+total(movement,prior.difficult))/5)*5-Math.round(prior.rawStart/5)*5)>prior.budget+1e-7)return warn("That path exceeds the remaining movement and actions.");
  if(!E.movementPending(a)){
   const remaining=Math.max(0,total(movement,prior.difficult)-prior.processed);
   try{E.requireAction(a,E.movementPlan(a,remaining).n,false,{movement:true});}catch(e){return warn(e.message);}
  }
  E.lockMovement(a,id);return;
 }
 if(E.movementPending(a)||E.actionBusy(a))return warn("Finish the current move before moving again.");
 const state=E.strideState(a),difficult=!!state.difficult,distance=total(movement,difficult);
 if(distance<=0){
  const from=movement.origin,to=movement.destination;
  if(from&&to&&["x","y","elevation"].some(k=>Number.isFinite(from[k])&&Number.isFinite(to[k])&&from[k]!==to[k]))return warn("Unmeasured path; ask the GM to use free movement or measure the path.");
  return; // rotation or no actual displacement
 }
 const plan=E.movementPlan(a,distance);
 try{E.requireAction(a,plan.n,false,{movement:true});}catch(e){return warn(e.message);}
 plans.set(id,{id,turn:E.currentTurnKey(a),difficult,budget:state.remaining+a.system.action.value*plan.rate,rawStart:Number(state.rawMoved)||0,processed:0,queue:Promise.resolve(),created:now()});
 // Remove abandoned plans (e.g. another hook rejected movement). No points
 // have been charged, and a new move is possible when the lock expires.
 for(const [key,p] of plans)if(now()-p.created>60000)plans.delete(key);
 E.lockMovement(a,id);
}
export function movedToken(doc,movement,_operation,user){
 if(user?.id!==game.user.id)return;
 const a=doc?.actor,id=planId(doc,movement),plan=plans.get(id);if(!a||!plan)return;
 // v14's passed section is cumulative for a movement ID. Deduct only the
 // newly traversed portion, so checkpoints and duplicate events cannot
 // spend the same distance twice.
 const passed=field(movement.passed,plan.difficult);
 const delta=Math.max(0,passed-plan.processed);
 plan.processed=Math.max(plan.processed,passed);
 plan.queue=plan.queue.catch(()=>{}).then(async()=>{if(delta>1e-7)await E.spendMapMovement(a,delta,plan.turn);}).catch(e=>E.warn(e));
 const queue=plan.queue;
 return queue.finally(()=>{
  if(plan.queue===queue)E.unlockMovement(a,id);
  if(field(movement.pending,plan.difficult)<=1e-7){/* Keep the processed tally briefly to deduplicate events. */}
 });
}
