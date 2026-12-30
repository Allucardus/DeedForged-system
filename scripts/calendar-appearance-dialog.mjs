import * as A from "./calendar-appearance.mjs";
import {esc} from "./choices.mjs";
import {validatedDialog,validation,issue,readFields} from "./validated-dialog.mjs";
const label=(name,control)=>'<label class="df-builder-field"><span>'+esc(name)+'</span>'+control+'</label>';
const input=(name,value,type="text",attrs="")=>'<input type="'+type+'" name="'+name+'" value="'+esc(value)+'" '+attrs+'>';
const select=(name,choices,value)=>'<select name="'+name+'">'+Object.entries(choices).map(([v,t])=>'<option value="'+esc(v)+'"'+(v===value?' selected':'')+'>'+esc(t)+'</option>').join("")+'</select>';
const area=(name,value,rows=3)=>'<textarea name="'+name+'" rows="'+rows+'">'+esc(value)+'</textarea>';
const colorKeys=["background","surface","text","accent","today","event"];
const labels={background:"Background",surface:"Day cards / buttons",text:"Text",accent:"Borders / accents",today:"Current day",event:"General event"};
const options={auto:"Automatic — campaign genre",...Object.fromEntries(Object.entries(A.THEMES).map(([k,v])=>[k,v.label])),custom:"Custom"};
export const toForm=(raw)=>{
 const a=A.normalizeAppearance(raw);
 return {mode:a.mode,fontSize:a.fontSize,backgroundImage:a.backgroundImage,logo:a.logo,
  monthArt:Object.entries(a.monthArt).map(([m,p])=>m+" | "+p).join("\n"),
  seasons:a.seasons.map(s=>s.name+" | "+s.months.join(",")+" | "+s.art).join("\n"),
  moonDays:a.moonDays,moonOffset:a.moonOffset,phases:a.phases.join(" | "),
  font:a.custom.font,texture:a.custom.texture,radius:a.custom.radius,...Object.fromEntries(colorKeys.map(k=>[k,a.custom[k]])),
  ...Object.fromEntries(Object.keys(A.CATEGORIES).flatMap(k=>[[k+"Icon",a.categories[k].icon],[k+"Color",a.categories[k].color]]))};
};
const lines=v=>String(v??"").split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
const monthNumber=v=>{const n=Number(v);if(!Number.isInteger(n)||n<1||n>24)throw Error("Artwork month numbers must be 1–24.");return n;};
const num=(raw,k,min,max)=>{const n=Number(raw[k]);if(String(raw[k]??"").trim()===""||!Number.isInteger(n)||n<min||n>max)throw Error(k+" must be a whole number from "+min+" to "+max+".");return n;};
export function fromForm(raw){
 const monthArt={};
 for(const line of lines(raw.monthArt)){const p=line.split("|").map(s=>s.trim());if(p.length!==2)throw Error("Month art: enter Month number | image path.");const m=monthNumber(p[0]);if(Object.hasOwn(monthArt,m))throw Error("Enter only one artwork path per month.");monthArt[m]=A.imagePath(p[1]);}
 const occupied=new Set(),seasons=lines(raw.seasons).map(line=>{
  const p=line.split("|").map(s=>s.trim());if(p.length!==3||!p[0])throw Error("Season: enter Name | month numbers separated by commas | optional image path.");
  const months=[...new Set(p[1].split(",").map(monthNumber))];for(const m of months){if(occupied.has(m))throw Error("A month can belong to only one season.");occupied.add(m);}
  return {name:p[0],months,art:A.imagePath(p[2])};
 });
 const phases=String(raw.phases??"").split("|").map(s=>s.trim());
 if(phases.length!==4||phases.some(p=>!p||p.length>12))throw Error("Enter exactly four short moon phase icons separated by |.");
 return A.normalizeAppearance({mode:raw.mode,custom:{...Object.fromEntries(colorKeys.map(k=>[k,raw[k]])),font:raw.font,texture:raw.texture,radius:num(raw,"radius",0,16)},
  fontSize:num(raw,"fontSize",12,20),backgroundImage:A.imagePath(raw.backgroundImage),logo:A.imagePath(raw.logo),monthArt,seasons,moonDays:num(raw,"moonDays",0,1000),moonOffset:num(raw,"moonOffset",0,999),phases,
  categories:Object.fromEntries(Object.keys(A.CATEGORIES).map(k=>[k,{icon:raw[k+"Icon"],color:raw[k+"Color"]}]))});
}
const count=(n,v,min,max)=>input(n,v,"number",'min="'+min+'" max="'+max+'" step="1"');
const pathField=(n,v)=>input(n,v,"text",'placeholder="worlds/my-world/art/calendar.webp" maxlength="500"');
const artUrl=path=>path?(foundry.utils?.getRoute?.(path)??path):"";
function renderPreview(root,a,month){
 const p=root.querySelector("[data-cal-preview]");if(!p)return;
 p.dataset.texture=a.palette.texture;p.dataset.theme=a.key;
 for(const [k,v] of Object.entries(A.visualStyle(a)))p.style.setProperty(k,v);
 const setText=(k,v)=>{const el=p.querySelector('[data-preview="'+k+'"]');if(el)el.textContent=v;};
 const setImg=(k,path)=>{const img=p.querySelector('[data-preview="'+k+'"]');if(!img)return;img.hidden=!path;if(path){const src=artUrl(path);if(img.getAttribute("src")!==src)img.setAttribute("src",src);}else img.removeAttribute("src");};
 const art=A.artForMonth(a,month);
 setText("theme",a.themeLabel);setText("season",art.season);setImg("background",a.backgroundImage);setImg("logo",a.logo);setImg("art",art.art);
 const phase=A.phaseAt(a,0);setText("moon",phase?.icon??"");
 for(const k of Object.keys(A.CATEGORIES)){const event=A.decorateEvent(a,{category:k}),el=p.querySelector('[data-preview="'+k+'"]');if(el){el.textContent=event.icon+" "+event.categoryLabel;el.style.backgroundColor=event.color;el.style.color=event.ink;}}
}
export async function editAppearance(state,genre,month){
 const initial=toForm(state);
 const preview='<div class="df-cal-preview df-calendar" data-cal-preview><img class="df-cal-background" data-preview="background" alt="" hidden><header class="df-cal-header"><img class="df-cal-logo" data-preview="logo" alt="" hidden><div><h2 data-preview="theme">Calendar</h2><p class="df-cal-current" data-preview="season"></p></div><span data-preview="moon"></span></header><img class="df-cal-month-art" data-preview="art" alt="" hidden><div class="df-cal-preview-days"><div class="df-cal-day">1<span class="df-cal-event-tag" data-preview="general"></span></div><div class="df-cal-day is-today">2<span class="df-cal-event-tag" data-preview="festival"></span></div><div class="df-cal-day">3<span class="df-cal-event-tag" data-preview="downtime"></span></div><div class="df-cal-day">4<span class="df-cal-event-tag" data-preview="quest"></span></div></div></div>';
 return validatedDialog({title:"Calendar appearance",label:"Save appearance",width:640,initial,
  content:r=>preview+label("Theme",select("mode",options,r.mode))+label("Calendar font size",count("fontSize",r.fontSize,12,20))+
   '<details><summary>Custom palette and typography</summary><p>Custom colors apply only when Custom is chosen. Copy the active preset to customize it.</p><button type="button" data-cal-copy>Copy current preset to Custom</button><div class="df-cal-color-fields">'+colorKeys.map(k=>label(labels[k],input(k,r[k],"color"))).join("")+'</div>'+
   label("Font",select("font",{serif:"Serif",sans:"Sans serif",mono:"Monospace"},r.font))+label("Texture",select("texture",Object.fromEntries(A.TEXTURES.map(k=>[k,k])),r.texture))+label("Corner rounding",count("radius",r.radius,0,16))+'</details>'+
   '<details><summary>Artwork and logo</summary><p>Use paths to shared images in Foundry Data. Month art overrides the season art. The preview uses the month currently being viewed.</p>'+
   label("Background image (optional)",pathField("backgroundImage",r.backgroundImage))+label("Campaign logo (optional)",pathField("logo",r.logo))+label("Month art: Month number | image path",area("monthArt",r.monthArt))+
   label("Seasons: Name | month numbers (comma separated) | optional image path",area("seasons",r.seasons))+'</details>'+
   '<details><summary>Event categories and moon phases</summary><p>All events are public. General event color comes from the theme. Other categories have their own colors. Moon phases are approximate, cosmetic and optional.</p><div class="df-cal-color-fields">'+Object.entries(A.CATEGORIES).map(([k,t])=>label(t+" icon",input(k+"Icon",r[k+"Icon"],"text",'maxlength="12"'))+(k==="general"?"":label(t+" color",input(k+"Color",r[k+"Color"],"color")))).join("")+'</div>'+
   label("Days per lunar cycle (0 disables)",count("moonDays",r.moonDays,0,1000))+label("Lunar phase offset (days)",count("moonOffset",r.moonOffset,0,999))+label("Four phase icons, separated by |",input("phases",r.phases))+'</details>'+
   '<details><summary>Import / export appearance</summary><p>Copy the exported JSON to another campaign. Images must exist in the receiving world; no dates or events are included.</p><textarea data-cal-transfer rows="4" placeholder="Paste appearance JSON here"></textarea><div class="df-cal-transfer"><button type="button" data-cal-export>Export into box</button><button type="button" data-cal-import>Load from box</button></div><p data-cal-transfer-status role="status"></p></details>',
  validate:r=>{try{return validation([],fromForm(r))}catch(e){return validation([issue("",e.message)])}},
  wire:(root,form)=>{
   // General event color follows the active palette; keep its unused default for round trips.
   const read=()=>({...readFields(form),generalColor:initial.generalColor});
   const refresh=()=>{try{renderPreview(root,A.resolveAppearance(fromForm(read()),genre),month)}catch{}};
   const assign=values=>{for(const [k,v] of Object.entries(values)){const el=form.elements.namedItem(k);if(el)el.value=v;}form.dispatchEvent(new Event("input",{bubbles:true}));};
   const status=root.querySelector("[data-cal-transfer-status]"),transfer=root.querySelector("[data-cal-transfer]");
   root.querySelector("[data-cal-copy]")?.addEventListener("click",()=>{try{const t=A.resolveAppearance(fromForm(read()),genre);assign({...t.palette,mode:"custom"});}catch(e){status.textContent=e.message;}});
   root.querySelector("[data-cal-export]")?.addEventListener("click",()=>{try{transfer.value=A.exportAppearance(fromForm(read()));transfer.focus();transfer.select();status.textContent="Appearance ready to copy.";}catch(e){status.textContent=e.message;}});
   root.querySelector("[data-cal-import]")?.addEventListener("click",()=>{try{assign(toForm(A.importAppearance(transfer.value)));status.textContent="Loaded into preview. Save to apply to this world.";}catch(e){status.textContent=e.message;}});
   form.addEventListener("input",refresh);form.addEventListener("change",refresh);refresh();
  }});
}
