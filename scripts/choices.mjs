// Common visual selection controls. All values remain the existing rules-engine IDs.
export const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const TONES=["neutral","skills","power","physical","mental","control","defense","healing","gear","movement","companion","craft"];
export const safeTone=t=>TONES.includes(t)?t:"neutral";
export function toneFor(value){
 const key=String(value??"");
 if(["MIG","AGI","END","ph","physical","damage","H","prone","disarmed","restrained"].includes(key))return "physical";
 if(["REA","AWA","PRE","mh","mental","frightened","distracted"].includes(key))return "mental";
 if(["heal-ph","heal-mh","cleanse","stabilize","V","short","night","day"].includes(key))return "healing";
 if(["defense","Defend","Reserve","parry","block","guard"].includes(key))return "defense";
 if(["control","A","D","impaired","staggered"].includes(key))return "control";
 if(["utility","ability","P","Q"].includes(key))return "power";
 if(["weapon","armor","gear","coins"].includes(key))return "gear";
 if(["mode","Stride","R","reposition"].includes(key))return "movement";
 if(key==="companion")return "companion";
 if(key==="project")return "craft";
 if(["skill","specialization"].includes(key))return "skills";
 return "neutral";
}
export const option=(value,label,selected=false,meta={})=>({value:String(value),label:String(label),selected:!!selected,...meta});
export function choiceMarkup(name,opts){
 if(!opts.length)return '<div class="df-choice-none">No eligible choices.</div>';
 let checked=opts.findLastIndex(o=>o.selected);
 if(checked<0)checked=0; // Preserve the original select's implicit first choice.
 const groups=new Map();
 opts.forEach((o,j)=>{const g=o.group??"";if(!groups.has(g))groups.set(g,[]);groups.get(g).push({o,j});});
 const filter=opts.length>10;
 return '<div class="df-choice-block">'+(filter?'<label class="df-choice-search"><span>Filter choices</span><input type="search" class="df-choice-filter" placeholder="Type to narrow the list" autocomplete="off"></label>':'')+
 '<div class="df-choice-list'+(filter?' df-choice-long':'')+'">'+[...groups].map(([group,entries])=>'<div class="df-choice-group">'+(group?'<div class="df-choice-heading">'+esc(group)+'</div>':'')+'<div class="df-choice-grid">'+entries.map(({o,j})=>'<label class="df-choice-card df-tone-'+safeTone(o.tone??toneFor(o.value))+'"><input type="radio" name="'+esc(name)+'" value="'+esc(o.value)+'"'+(j===checked?' checked':'')+'><span>'+esc(o.label)+'</span></label>').join("")+'</div></div>').join("")+'</div></div>';
}
// Install only on rendered dialogs. Selection is never silently changed by a filter.
export function wireChoiceFilters(root){
 if(!root?.querySelectorAll)return;
 for(const block of root.querySelectorAll(".df-choice-block")){
  const filter=block.querySelector(".df-choice-filter");
  if(!filter||filter.dataset.dfWired)return;
  filter.dataset.dfWired="1";
  const apply=()=>{
   const tokens=filter.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
   for(const group of block.querySelectorAll(".df-choice-group")){
    let visible=0;
    const groupName=group.querySelector(".df-choice-heading")?.textContent??"";
    for(const row of group.querySelectorAll(".df-choice-card")){
     const text=(groupName+" "+row.textContent).toLowerCase();
     const keep=row.querySelector("input[type=radio]")?.checked||tokens.every(t=>text.includes(t));
     row.hidden=!keep;if(keep)visible++;
    }
    group.hidden=!visible;
   }
  };
  filter.addEventListener("input",apply);
  block.addEventListener("change",e=>{if(e.target.matches?.("input[type=radio]"))apply();});
 }
}
