import * as A from "./abilities.mjs";
import {esc,option,toneFor} from "./choices.mjs";
export const BOOKS={powers:"Beyond the Ordinary",origins:"Ancestries & Origins",gm:"Game Master's Guide",scifi:"Beyond the Last Starway / Science Fiction",horror:"Threshold of Dread / Horror",artisan:"Artisan's Handbook",companions:"Companions and Familiars"};
export const TYPE_LABELS={skill:"Skills",specialization:"Specializations",ability:"Powers & techniques",weapon:"Weapons",armor:"Armor",gear:"Gear & supplies",mode:"Movement modes",companion:"Companions & familiars",project:"Artisan projects"};
const low=s=>String(s??"").trim().toLowerCase();
export function subgroup(i){
 const s=i.system??{};
 if(i.type==="ability")return A.KINDS[s.kind]??"Other powers";
 if(i.type==="specialization")return "Focus • "+(s.parent||"Other");
 if(i.type==="skill"){
  const stat=String(s.attributes??""),physical=/MIG|AGI|END/.test(stat),mental=/REA|AWA|PRE/.test(stat);
  return physical&&mental?"Flexible skills":mental?"Mental skills":physical?"Physical skills":"Other skills";
 }
 if(i.type==="weapon"){
  if(/unarmed/i.test(s.skill??""))return "Unarmed";
  if(/ranged/i.test(s.skill??"")||/\branged\b/.test(s.tags??""))return "Ranged weapons";
  return "Melee weapons";
 }
 if(i.type==="armor")return /shield/i.test(s.tags??"")?"Shields":"Armor & clothing";
 if(i.type==="gear"){
  if(/potion|antidote|herbal|medical|medkit|medicine|bandage/i.test((s.tags??"")+" "+i.name))return "Healing & care";
  return /tool|kit|instrument|suppl|materials/i.test((s.tags??"")+" "+i.name)?"Tools & materials":"General gear";
 }
 if(i.type==="project")return "Make • "+(TYPE_LABELS[s.projectType]??s.projectType??"Other");
 if(i.type==="companion")return s.companionKind||"Companions";
 return TYPE_LABELS[i.type]??i.type;
}
export function itemTone(i){
 if(i.type==="ability")return toneFor(i.system.kind);
 if(i.type==="weapon")return "physical";
 if(i.type==="armor")return "defense";
 return toneFor(i.type);
}
const orderedTypes=Object.keys(TYPE_LABELS);
export function categoryOptions(entries,selected="all"){
 const seen=orderedTypes.filter(type=>entries.some(i=>i.type===type));
 const opts=[option("all","All available • "+entries.length,selected==="all",{tone:"neutral",group:"Search all"})];
 if(seen.length===1){
  const type=seen[0],groups=new Map();
  for(const i of entries){const k=subgroup(i);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i);}
  if(groups.size>1)for(const [key,list] of [...groups].sort((a,b)=>a[0].localeCompare(b[0])))opts.push(option("group:"+type+":"+key,key+" • "+list.length,selected==="group:"+type+":"+key,{tone:itemTone(list[0]),group:TYPE_LABELS[type]}));
 }else{
  for(const type of seen){const count=entries.filter(i=>i.type===type).length;opts.push(option("type:"+type,TYPE_LABELS[type]+" • "+count,selected==="type:"+type,{tone:toneFor(type),group:"Choose a category"}));}
 }
 return opts;
}
export function filterCatalog(entries,category="all",query=""){
 const tokens=low(query).split(/\s+/).filter(Boolean);
 const groups=new Map();
 entries.forEach((item,index)=>{
  const s=item.system??{},group=subgroup(item),type=TYPE_LABELS[item.type]??item.type;
  if(category!=="all"&&category!=="type:"+item.type&&category!=="group:"+item.type+":"+group)return;
  const source=BOOKS[s.sourceBook]??s.sourceBook??"Core";
  const text=low([item.name,type,group,item.type,s.kind,s.parent,s.prerequisite,s.tags,s.sourceBook,source,s.description].join(" "));
  if(!tokens.every(t=>text.includes(t)))return;
  const label=type===group?type:type+" · "+group,key=item.type+"\0"+group;
  if(!groups.has(key))groups.set(key,{label,tone:itemTone(item),type:item.type,entries:[]});
  groups.get(key).entries.push({item,index});
 });
 return [...groups.values()].sort((a,b)=>orderedTypes.indexOf(a.type)-orderedTypes.indexOf(b.type)||a.label.localeCompare(b.label)).map(g=>({...g,entries:g.entries.sort((a,b)=>a.item.name.localeCompare(b.item.name))}));
}
export const PAGE_SIZE=14;
export function catalogPage(groups,page,size=PAGE_SIZE){
 const all=groups.flatMap(g=>g.entries.map(e=>({...e,label:g.label,tone:g.tone})));
 const total=all.length,pages=Math.max(1,Math.ceil(total/size)),p=Math.max(0,Math.min(pages-1,page));
 const slice=all.slice(p*size,(p+1)*size),result=[];
 for(const e of slice){let group=result.at(-1);if(group?.label!==e.label){group={label:e.label,tone:e.tone,entries:[]};result.push(group);}group.entries.push(e);}
 return {page:p,pages,total,groups:result,indices:slice.map(e=>e.index)};
}
const info=i=>{
 const s=i.system??{};
 return [BOOKS[s.sourceBook]??s.sourceBook??"Core",s.price?s.price+" coins":"",s.prerequisite?"Requires "+s.prerequisite+" • rank "+(s.prereqRank||"RP"):""].filter(Boolean).join(" · ");
};
export function catalogRows(page){
 return '<div class="df-catalog-list df-catalog-results">'+page.groups.map(g=>'<section class="df-catalog-category df-tone-'+g.tone+'"><h3>'+esc(g.label)+'</h3>'+g.entries.map(({item:i,index})=>'<label class="df-catalog-choice"><input type="radio" name="entry" value="'+index+'"'+(page.indices.length===1?" checked":"")+'><span><strong>'+esc(i.name)+'</strong><small class="df-catalog-meta">'+esc(info(i))+'</small><small class="df-catalog-desc">'+esc(i.system.description||"")+'</small></span></label>').join("")+'</section>').join("")+'</div>';
}
export const step=(n,label)=>'<div class="df-catalog-step"><span>'+n+' of 3</span><strong>'+esc(label)+'</strong></div>';
export function reviewMarkup(item){
 const s=item.system??{};
 return '<div class="df-catalog-review df-tone-'+itemTone(item)+'"><h3>'+esc(item.name)+'</h3><small>'+esc(TYPE_LABELS[item.type]+" · "+subgroup(item))+'</small><p>'+esc(info(item))+'</p><p>'+esc(s.description||"No additional description.")+'</p></div>';
}
