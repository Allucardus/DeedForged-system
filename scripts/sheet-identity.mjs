import {applyTheme} from "./themes.mjs";
import * as E from "./engine.mjs";
import {GOALS} from "./character-goals.mjs";
import {ancestryName, identityKey, startingLanguages, knownLanguages, LANGUAGE_MARKS} from "./identity.mjs";

const physical = {age:"Age",pronouns:"Pronouns",height:"Height",weight:"Weight",eyes:"Eyes",hair:"Hair",features:"Distinguishing Features"};
const values = {ideals:"Ideals",bonds:"Bonds",flaws:"Flaws"};
const stories = {appearance:"Appearance",personality:"Personality",history:"Origin Story",motivations:"Motivations"};
const goalPack = "world.deedforged-personal-goals";
const readProfile = actor => actor.getFlag?.(E.ID,"identityProfile") ?? {};
const entries = (fields,profile) => Object.entries(fields).map(([key,label])=>({
 key,label,value:String(profile[key]??""),wide:key==="features"
}));

// Keep basic prose formatting. Never insert raw actor flags or copied event
// handlers into the sheet, even if someone bypassed the editor.
export function safeStory(html) {
 if(!html)return "";
 const source=document.createElement("template");
 source.innerHTML=String(html);
 const allowed=new Set("p br strong b em i u s del sub sup blockquote ul ol li h1 h2 h3 h4 h5 h6 hr code pre div".split(" "));
 function render(node){
  if(node.nodeType===3)return E.esc(node.textContent);
  const tag=node.localName;
  if(node.nodeType!==1 || ["script","style","iframe","object","svg","template"].includes(tag))return "";
  const text=Array.from(node.childNodes,render).join("");
  if(!allowed.has(tag))return text;
  return tag==="br" || tag==="hr" ? "<"+tag+">" : "<"+tag+">"+text+"</"+tag+">";
 }
 return Array.from(source.content.childNodes,render).join("");
}

// Preserve paragraph breaks as spaces in the preview. The reader uses
// the original formatted story, cleaned by the same filter as the editor.
function narrative(key, value){
 const html = safeStory(value);
 const label = stories[key];
 if(!html)return {key,label,preview:""};
 const copy = document.createElement("template");
 copy.innerHTML = html.replace(/<br>|<\/(p|div|li|h[1-6]|blockquote|pre)>/g,"$& ");
 return {key,label,preview:copy.content.textContent.replace(/\s+/g," ").trim()};
}

// A hidden tab has no width. Measure again when it opens or resizes.
export function watchPreviews(root){
 const rows = root.querySelectorAll(".df-story-preview");
 if(!rows.length || typeof ResizeObserver === "undefined")return;
 const observer = new ResizeObserver(entries=>{
  for(const {target} of entries){
   if(!target.clientWidth)continue;
   const button = target.parentElement.querySelector('[data-action="readStory"]');
   if(button)button.hidden = target.scrollHeight <= target.clientHeight + 1;
  }
 });
 for(const row of rows)observer.observe(row);
 return observer;
}

export async function readStory(actor,key){
 if(!Object.hasOwn(stories,key))throw Error("Unknown narrative field.");
 const html = safeStory(readProfile(actor)[key]);
 if(!html)return;
 const buttons = [{action:"close",label:"Close",default:true,callback:()=>false}];
 if(actor.isOwner)buttons.push({action:"edit",label:"Edit",callback:()=>true});
 const edit = await foundry.applications.api.DialogV2.wait({
  window:{title:stories[key]+" · "+actor.name,resizable:true},
  position:{width:Math.min(640, window.innerWidth-32)},
  content:'<article class="df-story-reader" tabindex="0">'+html+'</article>',
  buttons,rejectClose:false,render:(_event,dialog)=>applyTheme(dialog.element)
 });
 if(edit===true && actor.isOwner)await editStory(actor,key);
}

export function languageRows(system){
 const starting=startingLanguages(system), known=knownLanguages(system);
 const keys=list=>new Set(list.map(identityKey));
 const base=keys(starting), spoken=keys(known);
 const study=Object.values(system.languageStudy??{}).filter(row=>row?.name && row.marks<LANGUAGE_MARKS && !spoken.has(identityKey(row.name)))
  .map(row=>({name:row.name,marks:row.marks,max:LANGUAGE_MARKS})).sort((a,b)=>a.name.localeCompare(b.name));
 return {starting,learned:known.filter(name=>!base.has(identityKey(name))).sort((a,b)=>a.localeCompare(b)),study};
}

// Origins are stored as names. Look at visible indexes only, and show all
// matches when a world item and a pack entry share a name.
export function references(type,name,world=game.items,packs=game.packs){
 if(!name)return [];
 const refs=[];
 const matches=row=>row.type===type && identityKey(row.name)===identityKey(name);
 for(const item of world??[]){
  if(item.visible && matches(item))refs.push({uuid:item.uuid,source:"World Items"});
 }
 for(const pack of packs?.values?.()??[]){
  if(!pack.visible || pack.documentName!=="Item")continue;
  for(const row of pack.index.values()){
   if(matches(row))refs.push({uuid:pack.getUuid(row._id),source:pack.metadata.label});
  }
 }
 return refs;
}
// Use the tags saved with this character. A renamed or edited compendium
// entry may have different tags today, and another trait may share them.
export function traitBadges(value) {
 const tags = Array.isArray(value) ? value : String(value ?? "").split(",");
 const unique = new Set(tags.map(tag => tag.trim()).filter(Boolean));
 const title = part => part.split("-").map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
 return [...unique].map(id => ({id, label:id.split(":").map(title).join(" · ")}));
}

export function identityContext(actor,traits){
 const s=actor.system, profile=readProfile(actor);
 const origins=[["ancestry","Ancestry",ancestryName(s)],["background","Background",s.background]]
  .map(([key,label,name])=>({key,label,name,raw:s[key],refs:references(key,name)}));
 const api = game.deedforged?.mechanicalTags;
 const locked = s.starterChosen || s.starterDraft?.originSaved || s.traitState?.version === 1;
 const canEditSources = actor.isOwner && (game.user.isGM || !api || !locked);
 for(const row of [...traits.active,...traits.legacy]){
  row.refs = references("originTrait",row.name);
  // Older sheet builds have no tag editor. Keep their normal controls intact.
  const saved = s.traitBindings?.version === 1
   ? s.traitBindings.entries?.find(entry => identityKey(entry.name) === identityKey(row.name))
   : undefined;
  row.hasTagData = row.tags !== undefined || !!saved;
  row.badges = traitBadges(row.tags ?? saved?.tags);
  row.canEditTags = !!(game.user.isGM && traits.managed && row.tags !== undefined &&
   typeof api?.setTraitTags === "function");
 }
 const icons={personality:"fa-masks-theater",history:"fa-book-open",motivations:"fa-compass"};
 const story=key=>({...narrative(key,profile[key]),icon:icons[key]});
 const goal=GOALS.find(g=>g.id===s.personalGoal?.id);
 const pack=game.packs?.get?.(goalPack);
 return {
  canEditSources,origins,goal,goalReader:actor.type==="character" && actor.isOwner && (!game.user.isGM || actor.hasPlayerOwner) && game.actors?.get?.(actor.id)===actor,
  hasPack:!!pack?.visible,canSetup:game.user.isGM && (!pack || pack.visible && !pack.locked),
  languages:languageRows(s),physical:entries(physical,profile),values:entries(values,profile),
  appearance:story("appearance"),stories:["personality","history","motivations"].map(story),
  hasNotes:!!s.biography
 };
}

export async function openReference(uuid){
 const doc=await fromUuid(uuid);
 if(!doc?.visible || doc.documentName!=="Item")throw Error("This entry is no longer available.");
 await doc.sheet.render({force:true});
}

// The existing biography can contain equipment and wizard notes. Keep it
// untouched and write only the profile fields the player actually edited.
export async function editDescription(actor,group){
 E.owned(actor);
 const fields=group==="physical"?physical:values;
 const before=entries(fields,readProfile(actor));
 const form=await E.form(group==="physical"?"Physical Description":"Ideals, Bonds & Flaws",
  before.map(({key,label,value})=>E.field(label,'<textarea rows="2" maxlength="500" name="'+key+'">'+E.esc(value)+'</textarea>')).join(""),"Save");
 if(!form)return;
 const patch={},current=readProfile(actor);
 for(const {key,value} of before){
  if(typeof form[key]!=="string" || form[key]===value)continue;
  if(String(current[key]??"")!==value)throw Error("This field changed while you were editing. Reopen it to review.");
  patch["flags."+E.ID+".identityProfile."+key]=form[key].trim();
 }
 if(Object.keys(patch).length)await actor.update(patch);
}

export async function editStory(actor,key){
 E.owned(actor);
 if(!Object.hasOwn(stories,key))throw Error("Unknown narrative field.");
 const before=readProfile(actor)[key]??"";
 const value=safeStory(before);
 // Edit outside the actor form so a tracker refresh cannot submit or discard a draft.
 const result=await foundry.applications.api.DialogV2.prompt({
  window:{title:stories[key]+" · "+actor.name,resizable:true},position:{width:620},
  rejectClose:false,content:'<div data-df-story-editor></div>',
  render:(_event,dialog)=>{
   const host=dialog.element.querySelector("[data-df-story-editor]");
   if(!host || host.childElementCount)return;
   const editor=foundry.applications.elements.HTMLProseMirrorElement.create({
    name:"story",value,documentUUID:actor.uuid,collaborate:false,toggled:false,height:310
   });
   host.append(editor);
   for(const event of ["keydown","keyup"])host.addEventListener(event,e=>{
    if(e.key!=="Escape")e.stopPropagation();
   });
  },
  ok:{label:"Save",callback:async(_event,button)=>{
   const editor=button.form.querySelector("prose-mirror");
   if(!editor)throw Error("Editor unavailable. No text was changed.");
   await editor.save();
   if(typeof editor.value!=="string")throw Error("Could not read the editor.");
   return {html:safeStory(editor.value)};
  }}
 });
 if(!result || result.html===value)return;
 if((readProfile(actor)[key]??"")!==before)throw Error("This entry changed. Reopen it before editing again.");
 await actor.update({["flags."+E.ID+".identityProfile."+key]:result.html});
}

// Goal definitions stay authoritative for the wizard. The optional world
// journal holds references only, never a hero's private progress.
export function goalJournal(goal){
 return {name:goal.title,flags:{deedforged:{goalId:goal.id}},pages:[{
  name:goal.title,type:"text",text:{format:1,content:"<p>"+E.esc(goal.description)+"</p><h2>Possible Milestones</h2><p>"+E.esc(goal.milestones)+"</p><h2>Associated Traits</h2><p>"+E.esc(goal.traits.join(", "))+"</p>"}
 }]};
}
const goalIndex=pack=>pack.getIndex({fields:["flags.deedforged.goalId"]});
export function goalEntry(index,goal){
 const rows=Array.from(index.values());
 return rows.find(row=>row.flags?.deedforged?.goalId===goal.id) ??
  rows.find(row=>!row.flags?.deedforged?.goalId && row.name===goal.title);
}
export async function setupGoalPack(actor){
 E.requireGM();
 if(!await E.confirmation("Personal Goals Compendium","Create a world journal compendium or add missing standard goals? Existing entries and actor data will stay intact. Custom goals stay on their characters."))return;
 let pack=game.packs.get(goalPack);
 if(!pack)pack=await foundry.documents.collections.CompendiumCollection.createCompendium({
  name:"deedforged-personal-goals",label:"Deedforged Personal Goals",type:"JournalEntry",
  ownership:{PLAYER:"OBSERVER",ASSISTANT:"OWNER"}
 });
 if(pack.documentName!=="JournalEntry" || pack.locked)throw Error("The Personal Goals pack must be an unlocked journal compendium.");
 const index=await goalIndex(pack);
 const missing=GOALS.filter(g=>!goalEntry(index,g));
 if(missing.length)await foundry.documents.JournalEntry.createDocuments(missing.map(goalJournal),{pack:pack.collection});
 ui.notifications.info("Personal Goals · "+missing.length+" entries added.");
 actor.sheet.render();
}
export async function readGoal(actor){
 const goal=GOALS.find(g=>g.id===actor.system.personalGoal?.id);
 if(!goal)throw Error("Custom goals are recorded on the character.");
 const pack=game.packs.get(goalPack);
 if(pack?.visible && pack.documentName==="JournalEntry"){
  const row=goalEntry(await goalIndex(pack),goal);
  const doc=row && await pack.getDocument(row._id);
  if(doc?.visible)return doc.sheet.render({force:true});
 }
 return E.form(goal.title,goalJournal(goal).pages[0].text.content,"Close");
}
