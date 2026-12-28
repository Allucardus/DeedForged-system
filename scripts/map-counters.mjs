// Scene-local counters use native movable Drawing documents, rather than a custom canvas layer.
import {validatedDialog,issue,validation} from "./validated-dialog.mjs";
import {esc} from "./choices.mjs";
const ID="deedforged",FLAG="mapCounter";
export const counterNumber=n=>Math.min(9999,Math.max(0,Math.trunc(Number(n)||0)));
export const counterLabel=s=>String(s??"").trim().replace(/[\r\n]+/g," ").slice(0,48);
export function counterState(data){return {label:counterLabel(data.label)||"Countdown",value:counterNumber(data.value),start:counterNumber(data.start??data.value)};}
export const counterText=data=>{const s=counterState(data);return s.label+"\n"+s.value;};
export function counterChange(data,operation,amount=1){const s=counterState(data);return {...s,value:operation==="reset"?s.start:counterNumber(s.value+(operation==="minus"?-amount:amount))};}
export function counterDrawing(data,{userId,x=0,y=0,grid=100,hidden=false}={}){
 const s=counterState(data),width=Math.max(180,Math.round(grid*2.7),s.label.length*12),height=Math.max(88,Math.round(grid*1.2));
 return {name:s.label,author:userId,x:Math.round(x),y:Math.round(y),shape:{type:"r",width,height},text:counterText(s),fontSize:Math.max(22,Math.min(44,Math.round(grid*.30))),fontFamily:"Signika",textColor:"#fff1d4",textAlpha:1,fillType:1,fillColor:"#172b33",fillAlpha:.9,strokeColor:"#d3a75a",strokeWidth:4,strokeAlpha:1,hidden:!!hidden,locked:false,flags:{[ID]:{[FLAG]:s}}};
}
const mapCounters=scene=>Array.from(scene?.drawings??[]).filter(d=>d.getFlag?.(ID,FLAG));
const patch=s=>({name:s.label,text:counterText(s),["flags."+ID+"."+FLAG]:s});
let opened=false;
export async function openMapCounters(){
 if(!game.user.isGM)throw Error("Only the GM can manage map counters.");
 const scene=globalThis.canvas?.scene;if(!scene)throw Error("Open a scene first.");if(opened)return;opened=true;
 try{
  let initial={label:"",start:5};
  for(;;){
   const rows=mapCounters(scene);
   const result=await validatedDialog({title:"Map counters • "+scene.name,width:580,label:"Create counter",initial,
    content:raw=>'<div class="df-map-counter-list"><p>Make a labeled counter, then use + or − to change it. Choose Move to select its drawing; drag it with the Drawing controls. Changes persist on this scene. Only the GM may adjust counters.</p>'+rows.map(d=>{const s=counterState(d.getFlag(ID,FLAG));return '<section class="df-panel df-map-counter-row" data-counter-id="'+esc(d.id)+'"><label>Label <input data-counter-label maxlength="48" value="'+esc(s.label)+'"></label><div class="df-counter-value"><button type="button" data-counter-command="minus" aria-label="Decrease">−</button><input type="number" min="0" max="9999" step="1" aria-label="Current count" data-counter-number value="'+s.value+'"><button type="button" data-counter-command="plus" aria-label="Increase">+</button></div><div class="df-toolbar"><button type="button" data-counter-command="save">Save label / count</button><button type="button" data-counter-command="reset">Reset to '+s.start+'</button><button type="button" data-counter-command="visibility">'+(d.hidden?"Show":"Hide")+'</button><button type="button" data-counter-command="move">Move</button><button type="button" data-counter-command="delete">Delete</button></div></section>';}).join("")+'<hr><h3>New counter</h3><label>Label <input name="label" maxlength="48" value="'+esc(raw.label??"")+'" placeholder="e.g. Reactor overload"></label><label>Starting number <input name="start" type="number" min="0" max="9999" step="1" value="'+esc(raw.start??5)+'"></label><label><input name="hidden" type="checkbox" '+(raw.hidden?"checked":"")+'> Hide on map (GM only)</label></div>',
    validate:raw=>validation([...(!counterLabel(raw.label)?[issue("label","Give the new counter a label.")]:[]),...(!String(raw.start??"").trim()||!Number.isInteger(Number(raw.start))||Number(raw.start)<0||Number(raw.start)>9999?[issue("start","Use a whole number from 0 to 9999.")]:[])],raw),
    wire:root=>{for(const row of root.querySelectorAll("[data-counter-id]"))for(const b of row.querySelectorAll("[data-counter-command]"))b.onclick=async()=>{if(!game.user.isGM||globalThis.canvas?.scene?.id!==scene.id)return;const d=scene.drawings.get(row.dataset.counterId);if(!d?.getFlag(ID,FLAG))return;const s=counterState(d.getFlag(ID,FLAG)),op=b.dataset.counterCommand;b.disabled=true;
     try{
      if(op==="delete"){const confirmed=await foundry.applications.api.DialogV2.confirm({window:{title:"Delete counter?"},content:"<p>Remove "+esc(s.label)+" from this map?</p>"});if(confirmed){await d.delete();row.remove();}return;}
      if(op==="visibility"){await d.update({hidden:!d.hidden});b.textContent=d.hidden?"Show":"Hide";return;}
      if(op==="move"){globalThis.canvas.drawings.activate();const placeable=d.object??globalThis.canvas.drawings.get(d.id);placeable?.control({releaseOthers:true});ui.notifications.info("Counter selected. Drag it using Drawing controls.");return;}
      const next=op==="save"?{...s,label:counterLabel(row.querySelector("[data-counter-label]").value)||s.label,value:counterNumber(row.querySelector("[data-counter-number]").value)}:counterChange(s,op);
      const change=patch(next);if(op==="save"&&d.shape?.width<next.label.length*12)change["shape.width"]=next.label.length*12;
      await d.update(change);row.querySelector("[data-counter-number]").value=String(next.value);row.querySelector("[data-counter-label]").value=next.label;
     }catch(e){ui.notifications.warn(e.message);}finally{b.disabled=false;}
    };}
   });
   if(!result)break;if(globalThis.canvas?.scene?.id!==scene.id)throw Error("The active scene changed. Open the tool again.");
   const grid=scene.grid?.size||100,rect=globalThis.canvas?.dimensions?.sceneRect??{x:0,y:0,width:scene.width,height:scene.height};
   const shift=(mapCounters(scene).length%6)*Math.round(grid*.6);
   const x=rect.x+grid+shift,y=rect.y+grid+shift;
   await scene.createEmbeddedDocuments("Drawing",[counterDrawing({label:result.label,value:result.start,start:result.start},{userId:game.user.id,x,y,grid,hidden:result.hidden==="on"})]);initial={label:"",start:5};
  }
 }finally{opened=false;}
}
export function registerMapCounters(){
 Hooks.on("getSceneControlButtons",controls=>{if(!game.user.isGM||!controls.tokens?.tools)return;const tools=controls.tokens.tools;tools.deedCounters={name:"deedCounters",title:"Map counters / countdowns",icon:"fa-solid fa-hourglass-half",order:Object.keys(tools).length,visible:true,button:true,onChange:()=>openMapCounters().catch(e=>ui.notifications.warn(e.message))};});
}
