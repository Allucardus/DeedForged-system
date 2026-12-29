// A client-side badge derived from the real round defense: no token flags,
// world document edits or extra effects to clean up between rounds.
import * as E from "./engine.mjs";
const badges=new WeakMap();
export function badgeState(a,previews=null,targetUuid=null){
 if(!a||!E.combatFor(a)||E.incapacitated(a))return null;
 const key=E.roundKey(a),messages=game.messages?.contents??Array.from(game.messages??[]);
 // Immediately after the GM has validated the roll, show the proposed
 // permanent round score while the hit's effects are being chosen. A
 // temporary reinforce never replaces the stored round score.
 let state=E.currentDefense(a);
 if(previews instanceof Map){const p=previews.get(a.uuid+":"+key);if(p)state=p;}else for(const msg of [...messages].reverse()){
  if(!["pending","committing"].includes(msg.getFlag?.(E.ID,"status")))continue;
  const preview=msg.getFlag?.(E.ID,"defensePreview");
  const p=Array.isArray(preview)?preview.find(x=>x.actorUuid===a.uuid&&x.state?.key===key):null;
  if(p){state=p.state;break;}
 }
 // A verified native defense response can appear before GM damage adjudication.
 // A switch replaces the displayed round defense, while a reinforce retains the prior score.
 const live=E.pendingDefensePreview(a,targetUuid,messages);if(live?.key===key)state=live;
 if(!state?.choice||state.key!==key)return null;
 return {key,domain:state.domain,score:state.score,label:state.label,
  text:(state.domain==="mh"?"MH":"PH")+(Number.isFinite(state.score)?" DEF "+state.score:" BASE")+(state.perfectReady&&!state.perfectSpent?" • PERFECT":"")};
}
function remove(token){
 const badge=badges.get(token);if(!badge)return;
 try{badge.parent?.removeChild(badge);if(!badge.destroyed)badge.destroy({children:true});}catch{}badges.delete(token);
}
function makeText(text,size){
 const style={fontFamily:"Arial",fontSize:size,fontWeight:"bold",fill:0xffffff};
 const version=Number(String(PIXI.VERSION??"7").split(".")[0]);
 return version>=8?new PIXI.Text({text,style}):new PIXI.Text(text,style);
}
export function refreshDefenseBadge(token,previews=null){
 if(!token||!token.actor)return;
 const state=badgeState(token.actor,previews,token.document?.uuid);
 if(!state||token.destroyed||token.isVisible===false||(!game.user.isGM&&token.document?.hidden)){remove(token);return;}
 if(typeof PIXI==="undefined"||typeof token.addChild!=="function")return;
 const width=Number(token.w??token.bounds?.width??100),height=Number(token.h??token.bounds?.height??100);
 const size=Math.max(16,Math.min(32,Math.min(width,height)*0.23));
 const signature=state.text+":"+size;let badge=badges.get(token);
 if(badge?.destroyed||badge&&badge.parent!==token){remove(token);badge=null;}
 if(!badge||badge.dfSignature!==signature){
  remove(token);
  badge=new PIXI.Container();badge.name="deedforged-defense";badge.dfSignature=signature;badge.eventMode="none";badge.interactiveChildren=false;badge.zIndex=1000;
  const text=makeText(state.text,size),padding=Math.max(4,size*0.28),w=text.width+padding*2,h=text.height+padding,background=new PIXI.Graphics(),color=state.domain==="mh"?0x57427d:0x215c53;
  if(typeof background.roundRect==="function"&&typeof background.fill==="function"){
   background.roundRect(0,0,w,h,6).fill({color,alpha:0.98}).stroke({color:0xd9c68f,width:1.5});
  }else{background.lineStyle(1.5,0xd9c68f,1).beginFill(color,0.98).drawRoundedRect(0,0,w,h,6).endFill();}
  text.x=padding;text.y=padding/2;badge.addChild(background,text);token.addChild(badge);badges.set(token,badge);
 }
 // Large, centered badge over the top of the token portrait; no HUD interaction.
 badge.x=(width-badge.width)/2;badge.y=-Math.min(5,height*.05);
}
export function refreshAllDefenseBadges(){
 const tokens=globalThis.canvas?.tokens?.placeables??[];
 const previews=new Map();for(const msg of game.messages?.contents??Array.from(game.messages??[])){if(!["pending","committing"].includes(msg.getFlag?.(E.ID,"status")))continue;for(const p of msg.getFlag?.(E.ID,"defensePreview")??[]){if(p?.state?.key)previews.set(p.actorUuid+":"+p.state.key,p.state)}}
 for(const token of tokens){try{refreshDefenseBadge(token,previews)}catch(e){console.error("Deedforged defense badge",e);}}
}
export function destroyDefenseBadge(token){remove(token);}
