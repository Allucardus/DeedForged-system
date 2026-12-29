import {conditionRows} from "./conditions.mjs";
import {defeatState} from "./defeat-rules.mjs";
import {badgeText} from "./healing-tracker.mjs";
import * as E from "./engine.mjs";
import * as R from "./rules.mjs";
const overlays=new WeakMap();
function remove(t){const b=overlays.get(t);if(!b)return;try{b.parent?.removeChild(b);b.destroy({children:true})}catch{}overlays.delete(t);}
export function statusText(a,own){
 const conditions=conditionRows(a).map(v=>v.name+" "+(v.turns||"∞"));
 const defeat=defeatState(a.system),incapacitated=defeat.down,healed=badgeText(a.system.healingLog,E.healingEncounter(a)),suffix=healed?" · "+healed:"";
 if(own)return (incapacitated?(defeat.label+(defeat.stable?" · Stable":"")):a.system.action.value+"A · "+a.system.action.reaction+"R")+(conditions.length?" · "+conditions.join(", "):"")+suffix;
 return (incapacitated?(defeat.label+(defeat.stable?" · Stable":"")):R.injuryLabel(a.system.ph.value,a.system.ph.max))+suffix;
}
export function refreshStatus(t){
 if(!t?.actor||t.destroyed||t.isVisible===false||(!game.user.isGM&&t.document?.hidden)||!game.combat?.started||E.healingEncounter(t.actor)!==game.combat.id||typeof PIXI==="undefined"){if(t)remove(t);return;}
 const a=t.actor,own=a.isOwner||game.user.isGM,text=statusText(a,own),w=Number(t.w??100),h=Number(t.h??100),size=Math.max(11,Math.min(17,w*.13));
 const key=text+":"+size;if(overlays.get(t)?.dfKey===key)return;
 remove(t);
 try{
  const b=new PIXI.Container();b.dfKey=key;b.eventMode="none";b.interactiveChildren=false;b.name="deedforged-status";
  const style={fontFamily:"Arial",fontSize:size,fill:0xffffff,wordWrap:true,wordWrapWidth:Math.max(w,110)};
  const label=Number(String(PIXI.VERSION??"7").split(".")[0])>=8?new PIXI.Text({text,style}):new PIXI.Text(text,style);
  const bg=new PIXI.Graphics(),bw=label.width+8,bh=label.height+4;
  if(bg.roundRect&&bg.fill)bg.roundRect(0,0,bw,bh,4).fill({color:0x213336,alpha:.92});else bg.beginFill(0x213336,.92).drawRoundedRect(0,0,bw,bh,4).endFill();
  label.x=4;label.y=2;b.addChild(bg,label);t.addChild(b);b.x=(w-bw)/2;b.y=Math.max(0,h-bh-3);overlays.set(t,b);
 }catch(error){console.warn("Deedforged token status",error);}
}
export function refreshStatuses(){for(const t of globalThis.canvas?.tokens?.placeables??[])refreshStatus(t);}
export const destroyStatus=remove;
