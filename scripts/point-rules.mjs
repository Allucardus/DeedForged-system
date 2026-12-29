// Shared, genre-neutral point rules. Only the primary GM commits world ledger changes.
export const POINT_EFFECTS=Object.freeze({
 secondChance:{side:"player",cost:1,name:"Second Chance",text:"Reroll one eligible die before the result is final; keep the new face. No repeat reroll."},
 insight:{side:"player",cost:1,name:"Flash of Insight",text:"Ask the GM for a useful clue."},
 luck:{side:"player",cost:1,name:"Stroke of Luck",text:"Add a small, believable story advantage with GM agreement."},
 unbreakable:{side:"player",cost:2,name:"Unbreakable",text:"Reduce incoming Harm by 2 after reductions; a damaging hit still deals at least 1."},
 surge:{side:"player",cost:2,name:"Surge of Power",text:"One temporary eligible property or trained die rank step; obey all caps and costs."},
 defy:{side:"player",cost:2,name:"Defy Defeat",text:"Stay at 1 PH or MH instead of falling to zero; once per hero per encounter."},
 recovery:{side:"player",cost:2,name:"Dramatic Recovery",text:"After at least one failed healing check, restore 1 point on that track immediately; uses the successful-heal slot. No extra action."},
 escalation:{side:"gm",cost:1,name:"Escalation",text:"Advance a declared clock one step."},
 complication:{side:"gm",cost:1,name:"Complication",text:"Introduce a fair story consequence; a meaningful complication accepted by the party may earn +1 player point."},
 desperate:{side:"gm",cost:1,name:"Desperate Foe",text:"Reroll one enemy die before the result is final; keep the new face. No repeat reroll."},
 hazard:{side:"gm",cost:1,name:"Environmental Hazard",text:"Introduce a minor, warned hazard with counterplay."},
 reinforcements:{side:"gm",cost:2,name:"Reinforcements",text:"Introduce a small group of Mobs; no surprise extra actions."},
 lair:{side:"gm",cost:2,name:"Lair Activation",text:"Trigger a declared lair mechanic, with its full warning and counterplay."},
 contingency:{side:"gm",cost:2,name:"Villain’s Contingency",text:"Use a previously established backup plan; never undo a victory arbitrarily."}
});
export function resetPointPools(p,kind,key,reason,time=Date.now()){
 if(!["adventure","downtime"].includes(kind)||!String(key).trim())throw Error("Choose a distinct reset event.");
 if(kind==="downtime"&&(p.resets??[]).includes(key))throw Error("That downtime event has already reset the pools.");
 return {...p,player:p.size,gm:p.size,epoch:(p.epoch??0)+1,claimed:kind==="adventure"?[]:[...p.claimed],requests:[],actionKeys:[],defied:kind==="adventure"?[]:[...(p.defied??[])],resets:kind==="adventure"?[]:[...(p.resets??[]),key],history:[...p.history,{side:"both",amount:0,reason,time}].slice(-100)};
}
export function spendEffect(p,{id,effect,epoch,context="",defyKey="",reason=""},time=Date.now()){
 const rule=POINT_EFFECTS[effect];if(!rule)throw Error("Invalid point effect.");
 if(epoch!==p.epoch)throw Error("This request expired at a pool reset.");
 if(!id||(p.requests??[]).includes(id))throw Error("This request has already been spent.");
 if(!String(reason).trim())throw Error("A reason is required.");
 if(rule.cost>p[rule.side])throw Error("Not enough shared points.");
 if(context&&(p.actionKeys??[]).includes(context))throw Error("A point effect was already used on this check/action.");
 if(effect==="defy"&&(!defyKey||(p.defied??[]).includes(defyKey)))throw Error("Defy Defeat is once per hero per encounter.");
 return {...p,[rule.side]:p[rule.side]-rule.cost,requests:[...(p.requests??[]),id],actionKeys:context?[...(p.actionKeys??[]),context]:[...(p.actionKeys??[])],defied:effect==="defy"?[...(p.defied??[]),defyKey]:[...(p.defied??[])],history:[...p.history,{side:rule.side,amount:-rule.cost,reason:rule.name+": "+String(reason).slice(0,120),time}].slice(-100)};
}
export function authorizeExtraHeal(state){
 if(state.success||state.attempts<1)throw Error("Dramatic Recovery requires a failed healing attempt and an unused successful-heal slot.");
 return {...state,success:true};
}
