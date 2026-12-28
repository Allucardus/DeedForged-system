// Native Drawing documents are the persistent source; the pocket-watch is a local, permission-aware view.
import {validatedDialog,issue,validation} from "./validated-dialog.mjs";
import {esc} from "./choices.mjs";
const ID="deedforged",FLAG="mapCounter";
export const counterNumber=n=>Math.min(9999,Math.max(0,Math.trunc(Number(n)||0)));
export const counterLabel=s=>String(s??"").trim().replace(/[\r\n]+/g," ").slice(0,48);
export function counterState(data){return {label:counterLabel(data.label)||"Countdown",value:counterNumber(data.value),start:counterNumber(data.start??data.value)};}
export const counterText=data=>{const s=counterState(data);return s.label+"\n"+s.value;};
export function counterChange(data,operation,amount=1){const s=counterState(data);return {...s,value:operation==="reset"?s.start:counterNumber(s.value+(operation==="minus"?-amount:amount))};}
export function counterDrawing(data,{userId,x=0,y=0,grid=100,hidden=false}={}){
 const s=counterState(data),width=Math.max(160,Math.round(grid*1.75)),height=width;
 return {name:s.label,author:userId,x:Math.round(x),y:Math.round(y),shape:{type:"e",width,height},text:counterText(s),fontSize:Math.max(22,Math.min(44,Math.round(grid*.30))),fontFamily:"Signika",textColor:"#fff1d4",textAlpha:1,fillType:1,fillColor:"#172b33",fillAlpha:.9,strokeColor:"#d3a75a",strokeWidth:4,strokeAlpha:1,hidden:!!hidden,locked:false,flags:{[ID]:{[FLAG]:s}}};
}
export const mapCounters=scene=>Array.from(scene?.drawings??[]).filter(d=>d.getFlag?.(ID,FLAG));
export const patch=s=>({name:s.label,text:counterText(s),["flags."+ID+"."+FLAG]:s});
let opened=false;
export async function openMapCounters(){
 if(!game.user.isGM)throw Error("Only the GM can manage map counters.");
 const scene=globalThis.canvas?.scene;if(!scene)throw Error("Open a scene first.");if(opened)return;opened=true;
 try{
  let initial={label:"",start:5};
  for(;;){
   const rows=mapCounters(scene);
   const result=await validatedDialog({title:"Map counters • "+scene.name,width:580,label:"Create counter",initial,
    content:raw=>'<div class="df-map-counter-list"><p>Make a labeled counter, then use + or − to change it. Drag a watch by its face; click the − or + buttons on it to change the count. Show or Hide controls player visibility. Changes persist on this scene. Only the GM may adjust counters. Move selects the native drawing as a fallback.</p>'+rows.map(d=>{const s=counterState(d.getFlag(ID,FLAG));return '<section class="df-panel df-map-counter-row" data-counter-id="'+esc(d.id)+'"><label>Label <input data-counter-label maxlength="48" value="'+esc(s.label)+'"></label><div class="df-counter-value"><button type="button" data-counter-command="minus" aria-label="Decrease">−</button><input type="number" min="0" max="9999" step="1" aria-label="Current count" data-counter-number value="'+s.value+'"><button type="button" data-counter-command="plus" aria-label="Increase">+</button></div><div class="df-toolbar"><button type="button" data-counter-command="save">Save label / count</button><button type="button" data-counter-command="reset">Reset to '+s.start+'</button><button type="button" data-counter-command="visibility">'+(d.hidden?"Show":"Hide")+'</button><button type="button" data-counter-command="move">Move</button><button type="button" data-counter-command="delete">Delete</button></div></section>';}).join("")+'<hr><h3>New counter</h3><label>Label <input name="label" maxlength="48" value="'+esc(raw.label??"")+'" placeholder="e.g. Reactor overload"></label><label>Starting number <input name="start" type="number" min="0" max="9999" step="1" value="'+esc(raw.start??5)+'"></label><label><input name="hidden" type="checkbox" '+(raw.hidden?"checked":"")+'> Hide on map (GM only)</label></div>',
    validate:raw=>validation([...(!counterLabel(raw.label)?[issue("label","Give the new counter a label.")]:[]),...(!String(raw.start??"").trim()||!Number.isInteger(Number(raw.start))||Number(raw.start)<0||Number(raw.start)>9999?[issue("start","Use a whole number from 0 to 9999.")]:[])],raw),
    wire:root=>{for(const row of root.querySelectorAll("[data-counter-id]"))for(const b of row.querySelectorAll("[data-counter-command]"))b.onclick=async()=>{if(!game.user.isGM||globalThis.canvas?.scene?.id!==scene.id)return;const d=scene.drawings.get(row.dataset.counterId);if(!d?.getFlag(ID,FLAG))return;const s=counterState(d.getFlag(ID,FLAG)),op=b.dataset.counterCommand;b.disabled=true;
     try{
      if(op==="delete"){const confirmed=await foundry.applications.api.DialogV2.confirm({window:{title:"Delete counter?"},content:"<p>Remove "+esc(s.label)+" from this map?</p>"});if(confirmed){await d.delete();row.remove();}return;}
      if(op==="visibility"){await d.update({hidden:!d.hidden});b.textContent=d.hidden?"Show":"Hide";return;}
      if(op==="move"){globalThis.canvas.drawings.activate();const placeable=d.object??globalThis.canvas.drawings.get(d.id);placeable?.control({releaseOthers:true});ui.notifications.info("Counter selected. Drag it using Drawing controls.");return;}
      const next=op==="save"?{...s,label:counterLabel(row.querySelector("[data-counter-label]").value)||s.label,value:counterNumber(row.querySelector("[data-counter-number]").value)}:counterChange(s,op);
      const change=patch(next);if(op==="save"&&d.shape?.type!=="e"){const diameter=Math.max(160,Math.round((scene.grid?.size||100)*1.75));change.shape={type:"e",width:diameter,height:diameter};}
      await d.update(change);row.querySelector("[data-counter-number]").value=String(next.value);row.querySelector("[data-counter-label]").value=next.label;
     }catch(e){ui.notifications.warn(e.message);}finally{b.disabled=false;}
    };}
   });
   if(!result)break;if(globalThis.canvas?.scene?.id!==scene.id)throw Error("The active scene changed. Open the tool again.");
   const grid=scene.grid?.size||100,rect=globalThis.canvas?.dimensions?.sceneRect??{x:0,y:0,width:scene.width,height:scene.height};
   const shift=(mapCounters(scene).length%6)*Math.round(grid*.6);
   const x=rect.x+grid+shift,y=rect.y+grid+shift;
   await scene.createEmbeddedDocuments("Drawing",[counterDrawing({label:result.label,value:result.start,start:result.start},{userId:game.user.id,x,y,grid,hidden:result.hidden==="on"||result.hidden===true})]);initial={label:"",start:5};
  }
 }finally{opened=false;}
}
// Only document changes are synchronized. No client message can mutate a counter.
export function canManageCounter(d,user,scene){return !!(user?.isGM&&d?.parent?.id===scene?.id&&d.getFlag?.(ID,FLAG));}
export function visibleCounter(d,user){return !!(d?.getFlag?.(ID,FLAG)&&(!d.hidden||user?.isGM));}
export function clampCounterPoint(point,rect,size){return {x:Math.round(Math.max(rect.x,Math.min(rect.x+Math.max(0,rect.width-size),point.x))),y:Math.round(Math.max(rect.y,Math.min(rect.y+Math.max(0,rect.height-size),point.y)))};}
let layer,drag=null,frame=0;
const pending=new Set();
function removeWatches(){if(frame)cancelAnimationFrame(frame);frame=0;drag=null;layer?.remove();layer=null;pending.clear();}
function queueWatches(){if(frame)return;frame=requestAnimationFrame(()=>{frame=0;renderWatches();});}
function renderWatches(){
 const c=globalThis.canvas,scene=c?.scene;
 if(!c?.ready||!scene||!c.clientCoordinatesFromCanvas||!c.canvasCoordinatesFromClient){removeWatches();return;}
 if(!layer){layer=document.createElement("div");layer.className="df-counter-overlay";document.body.append(layer);}
 const user=game.user,shown=new Set();
 for(const d of mapCounters(scene)){
  if(!visibleCounter(d,user))continue;
  const key=d.id;shown.add(key);
  let el=[...layer.children].find(e=>e.dataset.id===key);
  if(!el){el=document.createElement("div");el.className="df-watch";el.dataset.id=key;
   const cap=document.createElement("span");cap.className="df-watch-crown";cap.setAttribute("aria-hidden","true");
   const face=document.createElement("div");face.className="df-watch-face";
   const label=document.createElement("span");label.className="df-watch-label";
   const val=document.createElement("strong");val.className="df-watch-number";
   face.append(label,val);el.append(cap,face);
   if(user.isGM){
    el.classList.add("df-watch-gm");
    for(const [op,txt] of [["minus","−"],["plus","+"]]){
     const b=document.createElement("button");b.type="button";b.className="df-watch-adjust "+op;b.textContent=txt;b.setAttribute("aria-label",op==="minus"?"Decrease counter":"Increase counter");
     b.addEventListener("pointerdown",e=>e.stopPropagation());b.addEventListener("click",async e=>{e.preventDefault();e.stopPropagation();const current=canvas.scene?.drawings?.get(key);if(!canManageCounter(current,game.user,canvas.scene)||pending.has(key))return;pending.add(key);b.disabled=true;try{await current.update(patch(counterChange(current.getFlag(ID,FLAG),op)));}catch(err){ui.notifications.warn(err.message);}finally{pending.delete(key);b.disabled=false;}});el.append(b);
    }
    face.addEventListener("pointerdown",e=>{const current=canvas.scene?.drawings?.get(key);if(e.button!==0||!canManageCounter(current,game.user,canvas.scene)||current.locked)return;e.preventDefault();e.stopPropagation();const start=c.canvasCoordinatesFromClient({x:e.clientX,y:e.clientY});drag={key,sceneId:canvas.scene.id,pointer:e.pointerId,dx:start.x-current.x,dy:start.y-current.y,x:current.x,y:current.y};face.setPointerCapture(e.pointerId);el.classList.add("df-watch-dragging");});
    face.addEventListener("pointermove",e=>{if(drag?.key!==key||drag.pointer!==e.pointerId)return;e.preventDefault();e.stopPropagation();const pos=c.canvasCoordinatesFromClient({x:e.clientX,y:e.clientY}),rect=c.dimensions?.sceneRect;if(!rect)return;Object.assign(drag,clampCounterPoint({x:pos.x-drag.dx,y:pos.y-drag.dy},rect,Math.max(d.shape.width,d.shape.height)));queueWatches();});
    const finish=async(e,commit)=>{if(drag?.key!==key||drag.pointer!==e.pointerId)return;const final=drag;drag=null;el.classList.remove("df-watch-dragging");try{if(face.hasPointerCapture(e.pointerId))face.releasePointerCapture(e.pointerId);const current=canvas.scene?.drawings?.get(key);if(commit&&canvas.scene?.id===final.sceneId&&canManageCounter(current,game.user,canvas.scene)&&!current.locked)await current.update({x:final.x,y:final.y});}catch(err){ui.notifications.warn(err.message);}finally{queueWatches();}};
    face.addEventListener("pointerup",e=>{e.stopPropagation();finish(e,true);});face.addEventListener("pointercancel",e=>finish(e,false));face.addEventListener("lostpointercapture",e=>finish(e,false));
   }
   layer.append(el);
  }
  const s=counterState(d.getFlag(ID,FLAG));el.querySelector(".df-watch-label").textContent=s.label;el.querySelector(".df-watch-number").textContent=String(s.value);
  el.title=s.label+" • "+s.value+(d.hidden?" (hidden from players)":"");el.classList.toggle("df-watch-hidden",!!d.hidden);
  const xy=drag?.key===key?drag:d,scale=Math.max(.01,Number(c.stage?.scale?.x)||1),size=Math.max(160,Math.min(d.shape?.width??175,d.shape?.height??175)),center=c.clientCoordinatesFromCanvas({x:xy.x+(d.shape?.width??size)/2,y:xy.y+(d.shape?.height??size)/2});
  el.style.left=center.x+"px";el.style.top=center.y+"px";el.style.width=el.style.height=size+"px";el.style.transform="translate(-50%, -50%) scale("+scale+")";
 }
 for(const el of [...layer.children])if(!shown.has(el.dataset.id))el.remove();
}
export function registerMapCounters(){
 Hooks.on("canvasReady",queueWatches);Hooks.on("canvasPan",queueWatches);Hooks.on("canvasTearDown",removeWatches);Hooks.on("createDrawing",queueWatches);Hooks.on("updateDrawing",queueWatches);Hooks.on("deleteDrawing",queueWatches);
 // Guard normal client document operations as well as all controls. Native
 // Foundry Drawing permissions remain authoritative on the server.
 Hooks.on("preUpdateDrawing",(d)=>{if(d.getFlag?.(ID,FLAG)&&!game.user.isGM)return false;});
 Hooks.on("preDeleteDrawing",(d)=>{if(d.getFlag?.(ID,FLAG)&&!game.user.isGM)return false;});
 Hooks.on("getSceneControlButtons",controls=>{if(!game.user.isGM||!controls.tokens?.tools)return;const tools=controls.tokens.tools;tools.deedCounters={name:"deedCounters",title:"Map counters / countdowns",icon:"fa-solid fa-hourglass-half",order:Object.keys(tools).length,visible:true,button:true,onChange:()=>openMapCounters().catch(e=>ui.notifications.warn(e.message))};});
}
