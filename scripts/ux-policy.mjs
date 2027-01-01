// Pure presentation policies; the existing engine remains the rules authority.
import * as R from "./rules.mjs";
export const CONDITION_COST={distracted:1,prone:2,disarmed:2,restrained:2,impaired:2,frightened:2,staggered:3};
export const CONDITION_NAMES={distracted:"Distract",prone:"Knock prone",disarmed:"Disarm",restrained:"Restrain",impaired:"Impair (remove 1 affected die)",frightened:"Frighten (remove 1 mental die)",staggered:"Stagger (lose 1 action next turn)"};
export const automationMode=()=>{try{const mode=game.settings.get("deedforged","automation");return ["manual","assisted","automatic"].includes(mode)?mode:"manual"}catch{return "manual"}};
export function affordableConditions(successes,{damage=false,discountDisarm=false}={}){
 return Object.keys(CONDITION_COST).filter(k=>CONDITION_COST[k]-(k==="disarmed"&&discountDisarm?1:0)+(damage?1:0)<=successes);
}
export function recommendedDamage({successes,bonus,armor,track,damaging,resistance=0,weakness=0,mentalArmor=0}){
 if(!damaging||successes<1)return null;
 const result=R.applyPacket({harmBonus:bonus,guard:armor,track,bypass:0,resistance,weakness,mentalArmor});
 return {form:{damage:"on",harm:String(bonus),bypass:"0",condition:"",extra:"0",note:""},...result};
}
export function movementBudget({speed,prepaid=0,actions=0}){
 if(!Number.isFinite(speed)||speed<=0)return [];
 return Array.from({length:actions+1},(_,n)=>({n,feet:Math.round((prepaid+n*speed)*100)/100})).filter(x=>x.feet>0);
}
export const PROPERTY_HELP={P:"Improve the power die",Q:"Add another power die (cannot exceed die rank)",R:"Add 5 ft. to normal range",A:"Buy one 5-ft area square (standard templates cost 4)",D:"Increase duration",H:"Add 1 to available Harm bonus",V:"Add 1 to shared recovery bonus (maximum 2)"};
export function propertySummary(p){return Object.keys(PROPERTY_HELP).filter(k=>!["P","Q"].includes(k)&&p?.[k]>0).map(k=>R.PROPS[k]+" "+p[k]).join(" · ")||"No effect preset";}
