// Only visual preferences. Calendar arithmetic and public events remain separate.
export const THEMES=Object.freeze({
 fantasy:{label:"Medieval fantasy",background:"#eee2c6",surface:"#f8f0dc",text:"#382819",accent:"#865d28",today:"#6c4625",event:"#86602e",font:"serif",texture:"parchment",radius:3},
 scifi:{label:"Science fiction",background:"#101b2c",surface:"#172d40",text:"#dcf5ff",accent:"#52c4e6",today:"#146b8f",event:"#275f80",font:"mono",texture:"grid",radius:3},
 horror:{label:"Gothic horror",background:"#191416",surface:"#302326",text:"#f1e3dc",accent:"#ce707e",today:"#842b3b",event:"#773946",font:"serif",texture:"grain",radius:2},
 eastern:{label:"Eastern fantasy",background:"#f0e7d9",surface:"#fff8ed",text:"#352b27",accent:"#a53936",today:"#9a3631",event:"#9c4743",font:"serif",texture:"paper",radius:3},
 steampunk:{label:"Steampunk",background:"#38291e",surface:"#4d3926",text:"#fff0cd",accent:"#daa95f",today:"#95622e",event:"#89632f",font:"serif",texture:"metal",radius:8},
 modern:{label:"Modern",background:"#e8edf4",surface:"#ffffff",text:"#202c40",accent:"#365e91",today:"#315e93",event:"#496887",font:"sans",texture:"none",radius:7}
});
export const GENRE_THEME=Object.freeze({fantasy:"fantasy",scifi:"scifi",horror:"horror",steampunk:"steampunk",superhero:"modern",western:"fantasy",postapocalyptic:"horror",cyberpunk:"scifi",mixed:"modern",eastern:"eastern",modern:"modern"});
export const FONTS=Object.freeze({serif:"Georgia, 'Times New Roman', serif",sans:"Arial, sans-serif",mono:"Consolas, 'Courier New', monospace"});
export const TEXTURES=["none","parchment","grid","grain","paper","metal"];
export const CATEGORIES=Object.freeze({general:"General",festival:"Festival",downtime:"Downtime",quest:"Quest"});
const categoryDefaults={general:{icon:"•",color:"#86602e"},festival:{icon:"✦",color:"#8b5c24"},downtime:{icon:"☕",color:"#34705d"},quest:{icon:"⚑",color:"#405e9a"}};
const hex=/^#[0-9a-f]{6}$/i;
const own=(o,k)=>Object.hasOwn(o,k);
const string=(v,n)=>String(v??"").trim().slice(0,n);
const int=(v,lo,hi,fallback)=>{const num=Number(v);return Number.isInteger(num)&&num>=lo&&num<=hi?num:fallback;};
const color=(v,fallback)=>hex.test(String(v))?String(v).toLowerCase():fallback;
const pick=(v,choices,fallback)=>own(choices,v)?v:fallback;
// Only shared Foundry-relative image paths, no schemes, queries, traversal or CSS.
export function imagePath(value){
 const s=string(value,500);
 if(!s)return "";
 if(!/^[\p{L}\p{N} _./@+%()\-]+\.(?:png|jpe?g|webp|gif|avif)$/iu.test(s)||s.startsWith("/")||s.includes("%")||s.split("/").some(x=>!x||x===".."||x==="."))throw Error("Use an image path in Foundry Data (PNG, JPG, WebP, GIF or AVIF), without a URL or parent folders.");
 return s;
}
const safeImage=v=>{try{return imagePath(v)}catch{return ""}};
export function normalizeAppearance(raw={}){
 if(!raw||typeof raw!=="object")raw={};
 const mode=["auto",...Object.keys(THEMES),"custom"].includes(raw.mode)?raw.mode:"auto",custom=raw.custom??{},base=THEMES.fantasy;
 const categories=Object.fromEntries(Object.keys(CATEGORIES).map(k=>[k,{icon:string(raw.categories?.[k]?.icon,12)||categoryDefaults[k].icon,color:color(raw.categories?.[k]?.color,categoryDefaults[k].color)}]));
 const monthArt={};for(const [k,v] of Object.entries(raw.monthArt??{})){const n=int(k,1,24,0),path=safeImage(v);if(n&&path)monthArt[n]=path;}
 const seasons=(Array.isArray(raw.seasons)?raw.seasons:[]).slice(0,24).map(s=>({name:string(s?.name,48),months:[...new Set((Array.isArray(s?.months)?s.months:[]).map(m=>int(m,1,24,0)).filter(Boolean))],art:safeImage(s?.art)})).filter(s=>s.name&&s.months.length);
 const phases=Array.isArray(raw.phases)&&raw.phases.length===4?raw.phases.map((p,i)=>string(p,12)||["🌑","🌓","🌕","🌗"][i]):["🌑","🌓","🌕","🌗"];
 return {mode,custom:{...Object.fromEntries(["background","surface","text","accent","today","event"].map(k=>[k,color(custom[k],base[k])])),font:pick(custom.font,FONTS,base.font),texture:TEXTURES.includes(custom.texture)?custom.texture:base.texture,radius:int(custom.radius,0,16,base.radius)},
  fontSize:int(raw.fontSize,12,20,14),backgroundImage:safeImage(raw.backgroundImage),logo:safeImage(raw.logo),monthArt,seasons,categories,moonDays:int(raw.moonDays,0,1000,0),moonOffset:int(raw.moonOffset,0,999,0),phases,
  revision:int(raw.revision,0,Number.MAX_SAFE_INTEGER,0)};
}
export function resolveAppearance(raw,genre){
 const a=normalizeAppearance(raw),key=a.mode==="auto"?(GENRE_THEME[genre]??"modern"):a.mode;
 return {...a,key,palette:key==="custom"?a.custom:THEMES[key],themeLabel:key==="custom"?"Custom":THEMES[key].label};
}
export function contrastText(hexColor){
 const rgb=hexColor.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.179?"#111111":"#ffffff";
}
export function visualStyle(a){
 const p=a.palette;
 return {"--cal-bg":p.background,"--cal-surface":p.surface,"--cal-text":p.text,"--cal-accent":p.accent,"--cal-today":p.today,"--cal-today-text":contrastText(p.today),"--cal-event":p.event,"--cal-event-text":contrastText(p.event),"--cal-font":FONTS[p.font],"--cal-size":a.fontSize+"px","--cal-radius":p.radius+"px"};
}
export function styleString(a){return Object.entries(visualStyle(a)).map(([k,v])=>k+":"+v).join(";");}
export function artForMonth(a,month){
 const season=a.seasons.find(s=>s.months.includes(month));
 return {season:season?.name??"",art:a.monthArt[month]??season?.art??""};
}
export function phaseAt(a,ordinal){
 if(a.moonDays<1)return null;
 const index=Math.floor(((ordinal+a.moonOffset)%a.moonDays+a.moonDays)%a.moonDays/a.moonDays*4);
 return {icon:a.phases[index],label:["New moon","Waxing quarter","Full moon","Waning quarter"][index]};
}
export function decorateEvent(a,event){
 const category=own(CATEGORIES,event.category)?event.category:"general",style=a.categories[category];
 const bg=category==="general"?a.palette.event:style.color;
 return {...event,category,categoryLabel:CATEGORIES[category],icon:style.icon,color:bg,ink:contrastText(bg)};
}
export function exportAppearance(raw){const {revision,...appearance}=normalizeAppearance(raw);return JSON.stringify({format:"deedforged-calendar-appearance",version:1,appearance},null,2);}
export function importAppearance(json){
 const v=JSON.parse(json);if(v?.format!=="deedforged-calendar-appearance"||v.version!==1||!v.appearance||typeof v.appearance!=="object"||Array.isArray(v.appearance))throw Error("Select a Deedforged calendar appearance export (version 1).");
 // Invalid artwork in an import is rejected rather than silently dropped.
 const a=v.appearance;
 [a.backgroundImage,a.logo,...Object.values(a.monthArt??{}),...(Array.isArray(a.seasons)?a.seasons.map(s=>s.art):[])].forEach(imagePath);
 return normalizeAppearance(a);
}
