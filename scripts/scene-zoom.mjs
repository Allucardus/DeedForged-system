// Native viewport only: never modify a Scene, token, vision, ownership, or fog.
const ID="deedforged";
export function zoomFallbackAllowed({enabled,user,scene,ready,locked,defaultPrevented,modified,onBoard,dialogOpen=false}){
 return !!(enabled&&user&&!user.isGM&&scene&&ready&&!locked&&!defaultPrevented&&!modified&&onBoard&&!dialogOpen);
}
export function zoomTarget(scale,delta){return Math.max(0.1,Math.min(10,scale*Math.exp(-Math.sign(delta)*0.16)));}
let board,handler;
function detach(){if(board&&handler)board.removeEventListener("wheel",handler);board=null;handler=null;}
function locked(c){return !!(c?.scene?.getFlag?.(ID,"lockPlayerZoom")||c?.scene?.locked||game.modules?.get("LockView")?.active||game.modules?.get("lockview")?.active||game.modules?.get("zoom-pan-options")?.active);}
function attach(){
 detach();const c=globalThis.canvas;board=c?.app?.canvas??c?.app?.view??document.getElementById("board");if(!board?.addEventListener)return;
 handler=e=>{
  const current=globalThis.canvas,base=current?.stage?.scale?.x;
  if(!zoomFallbackAllowed({enabled:game.settings.get(ID,"playerZoomFallback"),user:game.user,scene:current?.scene,ready:current?.ready,locked:locked(current),defaultPrevented:e.defaultPrevented,modified:e.shiftKey||e.altKey||e.ctrlKey||e.metaKey,onBoard:e.target===board,dialogOpen:!!document.querySelector("dialog[open]")})||!Number.isFinite(base)||!e.deltaY)return;
  // Give Foundry (or a module) the first chance to handle the wheel. No fallback
  // on a handled wheel, locked scene, modified wheel, application or form.
  const sceneId=current.scene.id,delta=e.deltaY;
  requestAnimationFrame(()=>{
   if(e.defaultPrevented||!current.ready||current.scene?.id!==sceneId||locked(current)||!game.settings.get(ID,"playerZoomFallback")||current.stage?.scale?.x!==base)return;
   // Public pan is constrained by Foundry. This adjusts the local camera only.
   current.pan({scale:zoomTarget(base,delta)});
  });
 };
 board.addEventListener("wheel",handler,{passive:true});
}
export function registerSceneZoomSettings(){
 game.settings.register(ID,"playerZoomFallback",{name:"Player mouse-wheel zoom fallback",hint:"If the native wheel is not handled, permit local zoom on the viewed map. Turn off to honor a custom GM camera restriction. Disabled while known camera-control modules are active.",scope:"world",config:true,type:Boolean,default:true});
}
export function registerSceneZoom(){
 Hooks.on("canvasReady",attach);Hooks.on("canvasTearDown",detach);
}
