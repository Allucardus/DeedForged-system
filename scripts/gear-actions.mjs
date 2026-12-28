import * as E from "./engine.mjs";
import * as G from "./equipment.mjs";
export async function selectExceptional(a,i){
 E.owned(a);if(!i?.system.exceptional||!i.system.quantity)throw Error("Choose a carried exceptional item.");
 const key=E.encounter(a);if(a.system.exceptionalScene===key&&a.system.activeExceptional&&a.system.activeExceptional!==i.id)throw Error("One exceptional item per scene. Change it in the next scene.");
 await a.update({"system.activeExceptional":i.id,"system.exceptionalScene":key});await i.update({"system.equipped":true});
}
export async function useGear(a,i){
 E.owned(a);if(!i?.system.quantity||!G.formAvailable(a,i))throw Error("Item unavailable.");
 if(i.system.exceptional&&a.system.activeExceptional!==i.id)await selectExceptional(a,i);
 if(E.isConsumable(i))return E.declareConsumable(a,i);
 const s=i.system,mode=s.itemUse,key=E.encounter(a);
 if(s.exceptional)await a.update({"system.exceptionalScene":key});
 if(!mode||mode==="passive")return E.chat(a,i.name,"<p>"+E.esc(s.description)+"</p><p>Passive while equipped; no action or Marks.</p>");
 if(mode==="challenge"&&s.itemUseKey===key)throw Error("Already used in this challenge.");
 if(mode==="charged"&&s.itemUses<1)throw Error("No charges left.");
 if(!await E.confirmation("Use "+i.name,"<p>"+E.esc(s.description)+"</p><p>"+s.cost+" action(s). No item Marks.</p>"))return;
 await E.spend(a,s.cost,s.reaction);
 const patch={};if(mode==="challenge")patch["system.itemUseKey"]=key;if(mode==="charged")patch["system.itemUses"]=s.itemUses-1;if(mode==="consumable")patch["system.quantity"]=s.quantity-1;
 if(Object.keys(patch).length)await i.update(patch);
 await E.chat(a,i.name,"<p>"+E.esc(s.description)+"</p><p>Activation paid. Apply the stated permission; the GM resolves any uncertain result with a normal check.</p>");
}
export async function configureForm(a){
 E.owned(a);const f=await E.form("Save transformation form",E.field("Form name",'<input name="name" required maxlength="80" placeholder="Wolf form">')+E.field("Token image",'<file-picker type="image" name="image"></file-picker>')+E.field("Actions to enter",E.number("cost",1,1,3))+"<p>Set a power's Form only field to this form name to make it usable only in this form. Leave blank for all forms.</p>","Save");
 if(!f?.name?.trim())return;const name=f.name.trim(),key=name.toLowerCase().replace(/[^a-z0-9]+/g,"-");if(!key||key==="normal")throw Error("Choose a unique form name other than Normal.");
 await a.update({["system.forms."+key]:{name,image:f.image??"",cost:Number(f.cost)||1}});
}
export async function changeForm(a,key,{paid=false}={}){
 E.owned(a);const forms=a.system.forms??{},entry=key?forms[key]??Object.values(forms).find(x=>x.name.toLowerCase()===String(key).toLowerCase()):null;
 if(key&&!entry)throw Error("Save this form first.");
 const name=entry?.name??"";if(name===a.system.activeForm)return;
 if(!paid)await E.spend(a,entry?.cost??1);
 const original=a.system.originalTokenImage||a.prototypeToken?.texture?.src||a.img,texture=entry?.image||original;
 await a.update({"system.activeForm":name,"system.originalTokenImage":original,...(a.isToken?{}:{"prototypeToken.texture.src":texture})});
 for(const token of globalThis.canvas?.scene?.tokens??[]){
  if(token.actor?.uuid!==a.uuid)continue;
  const prior=token.getFlag?.(E.ID,"formOriginalTexture")||token.texture.src;
  await token.update({"texture.src":entry?.image||prior,"flags.deedforged.formOriginalTexture":prior});
  if(!entry)await token.unsetFlag?.(E.ID,"formOriginalTexture");
 }
 await E.chat(a,"Transformation","<p>"+E.esc(name||"Normal form")+". Available powers and token appearance updated. Health, actions and Marks are shared.</p>");
}
export async function chooseForm(a){
 const f=await E.form("Change form",E.field("Form",E.select("form",[E.option("","Normal (1 action)"),...Object.entries(a.system.forms??{}).map(([k,v])=>E.option(k,v.name+" ("+v.cost+" actions)"))])),"Transform");
 if(f)await changeForm(a,f.form);
}
export async function defenses(a){
 E.requireGM();const opts=[...Object.entries(G.DAMAGE_TYPES),...Object.entries(G.MATERIAL_TYPES)];
 const f=await E.form("Damage defenses • "+a.name,"<p>0 means none. The highest matching resistance and weakness apply; each is capped at 3.</p>"+opts.map(([k,v])=>'<div class="df-grid2">'+E.field(v+" resistance",E.number("r_"+k,a.system.resistances?.[k]??0,0,3))+E.field(v+" weakness",E.number("w_"+k,a.system.weaknesses?.[k]??0,0,3))+"</div>").join(""),"Save");
 if(f){const resistances={},weaknesses={};for(const [k] of opts){resistances[k]=Math.max(0,Math.min(3,Number(f["r_"+k])||0));weaknesses[k]=Math.max(0,Math.min(3,Number(f["w_"+k])||0));}await a.update({"system.resistances":resistances,"system.weaknesses":weaknesses});}
}
