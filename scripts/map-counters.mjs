// Native Drawing documents are the persistent source; the pocket-watch is a local, permission-aware view.
import {validatedDialog,issue,validation} from "./validated-dialog.mjs";
import {esc} from "./choices.mjs";
const ID="deedforged",FLAG="mapCounter";
export const counterNumber=n=>Math.min(9999,Math.max(0,Math.trunc(Number(n)||0)));
export const counterLabel=s=>String(s??"").trim().replace(/[\r\n]+/g," ").slice(0,48);
export const counterSize=n=>Math.max(60,Math.min(200,Math.round(Number(n)||100)));
export const counterDiameter=(grid=100,size=100)=>Math.max(55,Math.round(grid*counterSize(size)/100));
export function counterState(data){const s={label:counterLabel(data.label)||"Countdown",value:counterNumber(data.value),start:counterNumber(data.start??data.value)};
 if(data.size!=null)s.size=counterSize(data.size);
 if(["everyone","gm","selected"].includes(data.audience)){s.audience=data.audience;s.viewers=data.audience==="selected"?[...new Set((Array.isArray(data.viewers)?data.viewers:[]).filter(v=>typeof v==="string"))]:[];}
 return s;
}
export const counterAudience=(d,s=counterState(d.getFlag(ID,FLAG)))=>s.audience??(d.hidden?"gm":"everyone");
export function counterVisibility(s){return {hidden:s.audience!=="everyone"};}
const transparent={textAlpha:0,fillAlpha:0,strokeAlpha:0};
const personalScale=()=>counterSize(game.settings.get(ID,"counterDisplayScale"));
export const counterText=data=>{const s=counterState(data);return s.label+"\n"+s.value;};
export function counterChange(data,operation,amount=1){const s=counterState(data);return {...s,value:operation==="reset"?s.start:counterNumber(s.value+(operation==="minus"?-amount:amount))};}
export function counterDrawing(data,{userId,x=0,y=0,grid=100,hidden=false}={}){
 const s=counterState(data),width=counterDiameter(grid,s.size),height=width;
 return {name:s.label,author:userId,x:Math.round(x),y:Math.round(y),shape:{type:"e",width,height},text:counterText(s),fontSize:Math.max(22,Math.min(44,Math.round(grid*.30))),fontFamily:"Signika",textColor:"#fff1d4",textAlpha:0,fillType:1,fillColor:"#172b33",fillAlpha:0,strokeColor:"#d3a75a",strokeWidth:4,strokeAlpha:0,hidden:s.audience?counterVisibility(s).hidden:!!hidden,locked:false,flags:{[ID]:{[FLAG]:s}}};
}
export const mapCounters=scene=>Array.from(scene?.drawings??[]).filter(d=>d.getFlag?.(ID,FLAG));
export const patch=s=>({name:s.label,text:counterText(s),["flags."+ID+"."+FLAG]:s});
let opened=false;
const sizes=[60,75,100,125,150,175,200];
const sizeOptions=value=>sizes.map(n=>'<option value="'+n+'" '+(n===counterSize(value)?"selected":"")+'>'+n+'%</option>').join("");
const audienceOptions=value=>[["everyone","Everyone"],["gm","GM only"],["selected","Selected players"]].map(([k,v])=>'<option value="'+k+'" '+(k===value?"selected":"")+'>'+v+'</option>').join("");
const players=()=>Array.from(game.users??[]).filter(u=>!u.isGM);
const audienceMarkup=(mode,ids=[],prefix="")=>'<label>Visible to <select '+(prefix?'name="audience"':'data-counter-audience')+'>'+audienceOptions(mode)+'</select></label><div class="df-counter-viewers" data-counter-viewers '+(mode==="selected"?"":"hidden")+'>'+players().map(u=>'<label><input type="checkbox" '+(prefix?'name="viewer_'+esc(u.id)+'"':'data-counter-viewer="'+esc(u.id)+'"')+' '+(ids.includes(u.id)?"checked":"")+'> '+esc(u.name)+'</label>').join("")+(players().length?"":"<small>No player accounts yet.</small>")+'</div>';
const selectedViewers=raw=>players().filter(u=>raw["viewer_"+u.id]).map(u=>u.id);
const wireAudience=(scope)=>{const a=scope.querySelector("[data-counter-audience], [name=audience]"),box=scope.querySelector("[data-counter-viewers]");if(a&&box)a.addEventListener("change",()=>{box.hidden=a.value!=="selected";});};
export function counterResizePatch(d,s,grid=100){
 const size=counterDiameter(grid,s.size),oldW=d.shape?.width??size,oldH=d.shape?.height??size;
 return {...patch(s),...counterVisibility(s),...transparent,shape:{type:"e",width:size,height:size},x:Math.round(d.x+(oldW-size)/2),y:Math.round(d.y+(oldH-size)/2)};
}
async function openPersonalSize(){
 const f=await validatedDialog({title:"Map counter display",width:380,label:"Save display size",initial:{size:personalScale()},content:r=>'<label>My counter size <select name="size">'+sizeOptions(r.size)+'</select></label><p>Changes only your view. The GM controls which counters you can see.</p>',validate:r=>validation([],counterSize(r.size))});
 if(f!=null){await game.settings.set(ID,"counterDisplayScale",f);queueWatches();}
}
export async function openMapCounters(){
 if(!game.user.isGM)return openPersonalSize();
 const scene=globalThis.canvas?.scene;if(!scene)throw Error("Open a scene first.");if(opened)return;opened=true;
 try{
  let initial={label:"",start:5,size:100,audience:"everyone"};
  for(;;){
   const rows=mapCounters(scene);
   // Upgrade legacy drawings in place without changing their count, visibility or center.
   for(const d of rows){const s=counterState(d.getFlag(ID,FLAG));if(s.size==null||!s.audience){const next=counterState({...s,size:s.size??100,audience:counterAudience(d,s)});await d.update(counterResizePatch(d,next,scene.grid?.size||100));}}
   const result=await validatedDialog({title:"Map counters • "+scene.name,width:550,label:"Create counter",initial,
    content:raw=>'<div class="df-map-counter-list"><button type="button" data-personal-size>My display size</button><p>Drag a watch to move it. Only the GM can change the count or audience.</p>'+rows.map(d=>{const s=counterState(d.getFlag(ID,FLAG));return '<section class="df-panel df-map-counter-row" data-counter-id="'+esc(d.id)+'"><label>Label <input data-counter-label maxlength="48" value="'+esc(s.label)+'"></label><div class="df-counter-value"><button type="button" data-counter-command="minus" aria-label="Decrease">−</button><input type="number" min="0" max="9999" step="1" aria-label="Current count" data-counter-number value="'+s.value+'"><button type="button" data-counter-command="plus" aria-label="Increase">+</button></div><div class="df-counter-settings"><label>Map size <select data-counter-size>'+sizeOptions(s.size)+'</select></label>'+audienceMarkup(counterAudience(d,s),s.viewers)+'</div><div class="df-toolbar"><button type="button" data-counter-command="save">Save changes</button><button type="button" data-counter-command="reset">Reset to '+s.start+'</button><button type="button" data-counter-command="move">Move</button><button type="button" data-counter-command="delete">Delete</button></div></section>';}).join("")+'<hr><h3>New counter</h3><label>Label <input name="label" maxlength="48" value="'+esc(raw.label??"")+'" placeholder="e.g. Reactor overload"></label><label>Starting number <input name="start" type="number" min="0" max="9999" step="1" value="'+esc(raw.start??5)+'"></label><div class="df-counter-settings"><label>Map size <select name="size">'+sizeOptions(raw.size)+'</select></label>'+audienceMarkup(raw.audience??"everyone",selectedViewers(raw),"new")+'</div></div>',
    validate:raw=>validation([...(!counterLabel(raw.label)?[issue("label","Give the new counter a label.")]:[]),...(!String(raw.start??"").trim()||!Number.isInteger(Number(raw.start))||Number(raw.start)<0||Number(raw.start)>9999?[issue("start","Use a whole number from 0 to 9999.")]:[]),...(raw.audience==="selected"&&!selectedViewers(raw).length?[issue("audience","Choose at least one player or GM only.")]:[])],raw),
    wire:root=>{root.querySelector("[data-personal-size]").onclick=()=>openPersonalSize();wireAudience(root.querySelector(".df-map-counter-list")?.lastElementChild??root);for(const row of root.querySelectorAll("[data-counter-id]")){wireAudience(row);for(const b of row.querySelectorAll("[data-counter-command]"))b.onclick=async()=>{if(!game.user.isGM||globalThis.canvas?.scene?.id!==scene.id)return;const d=scene.drawings.get(row.dataset.counterId);if(!d?.getFlag(ID,FLAG))return;const s=counterState(d.getFlag(ID,FLAG)),op=b.dataset.counterCommand;b.disabled=true;
     try{
      if(op==="delete"){const confirmed=await foundry.applications.api.DialogV2.confirm({window:{title:"Delete counter?"},content:"<p>Remove "+esc(s.label)+" from this map?</p>"});if(confirmed){await d.delete();row.remove();}return;}
      if(op==="move"){globalThis.canvas.drawings.activate();const placeable=d.object??globalThis.canvas.drawings.get(d.id);placeable?.control({releaseOthers:true});ui.notifications.info("Counter selected. Drag it using Drawing controls.");return;}
      let next=counterChange(s,op),change=patch(next);
      if(op==="save"){const audience=row.querySelector("[data-counter-audience]").value,viewers=[...row.querySelectorAll("[data-counter-viewer]:checked")].map(x=>x.dataset.counterViewer);if(audience==="selected"&&!viewers.length)throw Error("Choose at least one player or GM only.");next=counterState({...s,label:counterLabel(row.querySelector("[data-counter-label]").value)||s.label,value:counterNumber(row.querySelector("[data-counter-number]").value),size:row.querySelector("[data-counter-size]").value,audience,viewers});change=counterResizePatch(d,next,scene.grid?.size||100);}
      await d.update(change);row.querySelector("[data-counter-number]").value=String(next.value);row.querySelector("[data-counter-label]").value=next.label;
     }catch(e){ui.notifications.warn(e.message);}finally{b.disabled=false;}
    };}}
   });
   if(!result)break;if(globalThis.canvas?.scene?.id!==scene.id)throw Error("The active scene changed. Open the tool again.");
   const grid=scene.grid?.size||100,rect=globalThis.canvas?.dimensions?.sceneRect??{x:0,y:0,width:scene.width,height:scene.height};
   const shift=(mapCounters(scene).length%6)*Math.round(grid*.6);
   const x=rect.x+grid+shift,y=rect.y+grid+shift;
   await scene.createEmbeddedDocuments("Drawing",[counterDrawing({label:result.label,value:result.start,start:result.start,size:result.size,audience:result.audience,viewers:selectedViewers(result)},{userId:game.user.id,x,y,grid})]);initial={label:"",start:5,size:100,audience:"everyone"};
  }
 }finally{opened=false;}
}
// Only document changes are synchronized. No client message can mutate a counter.
export function canManageCounter(d,user,scene){return !!(user?.isGM&&d?.parent?.id===scene?.id&&d.getFlag?.(ID,FLAG));}
export function visibleCounter(d,user){const raw=d?.getFlag?.(ID,FLAG);if(!raw)return false;if(user?.isGM)return true;const s=counterState(raw),mode=counterAudience(d,s);return mode==="everyone"||(mode==="selected"&&s.viewers.includes(user?.id));}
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
  el.title=s.label+" • "+s.value+(user.isGM&&d.hidden?(counterAudience(d,s)==="selected"?" (selected players)":" (GM only)"):"");el.classList.toggle("df-watch-hidden",!!d.hidden&&user.isGM);
  const xy=drag?.key===key?drag:d,scale=Math.max(.01,Number(c.stage?.scale?.x)||1),size=counterDiameter(scene.grid?.size||100,s.size)*personalScale()/100,center=c.clientCoordinatesFromCanvas({x:xy.x+(d.shape?.width??size)/2,y:xy.y+(d.shape?.height??size)/2});
  el.style.left=center.x+"px";el.style.top=center.y+"px";el.style.width=el.style.height=size+"px";el.style.transform="translate(-50%, -50%) scale("+scale+")";
 }
 for(const el of [...layer.children])if(!shown.has(el.dataset.id))el.remove();
}
export function registerMapCounters(){
 Hooks.once("init",()=>game.settings.register(ID,"counterDisplayScale",{scope:"client",config:false,type:Number,default:100,onChange:queueWatches}));
 Hooks.on("canvasReady",queueWatches);Hooks.on("canvasPan",queueWatches);Hooks.on("canvasTearDown",removeWatches);Hooks.on("createDrawing",queueWatches);Hooks.on("updateDrawing",queueWatches);Hooks.on("deleteDrawing",queueWatches);
 // Guard normal client document operations as well as all controls. Native
 // Foundry Drawing permissions remain authoritative on the server.
 Hooks.on("preUpdateDrawing",(d)=>{if(d.getFlag?.(ID,FLAG)&&!game.user.isGM)return false;});
 Hooks.on("preDeleteDrawing",(d)=>{if(d.getFlag?.(ID,FLAG)&&!game.user.isGM)return false;});
 Hooks.on("getSceneControlButtons",controls=>{if(!controls.tokens?.tools)return;const tools=controls.tokens.tools;tools.deedCounters={name:"deedCounters",title:game.user.isGM?"Map counters / countdowns":"My map counter size",icon:"fa-solid fa-hourglass-half",order:Object.keys(tools).length,visible:true,button:true,onChange:()=>openMapCounters().catch(e=>ui.notifications.warn(e.message))};});
}
