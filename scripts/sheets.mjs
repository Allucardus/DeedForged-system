import * as IdentitySheet from "./sheet-identity.mjs";
import {markTarget, markUpdate, railRows, injuryText, defenseView, turnLabel, wireSidebar} from "./sheet-sidebar.mjs";
import {tagRequirements,requirementText} from "./mechanical-tags.mjs";
import {pointDisplay, governingOptions} from "./sheet-points.mjs";
import {traitPanel, changeTrait} from "./sheet-traits.mjs";
import {applyTheme} from "./themes.mjs";
import {skillDisplay, learnedTalents, savePool, trainingChange} from "./sheet-growth.mjs";
import * as UR from "./unified-runtime.mjs";
import {GOAL_SOURCES} from "./character-goals.mjs";
import * as CN from "./conditions.mjs";
import {defeatState} from "./defeat-rules.mjs";
import * as RT from "./resource-trackers.mjs";
import {recipeSummary} from "./crafting-rules.mjs";
import * as I from "./identity.mjs";
import {chooseArtwork} from "./character-art.mjs";
import {captureView,restoreView,PreserveView} from "./view-state.mjs";
import * as SB from "./starter-builder.mjs";
import * as CP from "./companion-profile.mjs";
import * as G from "./equipment.mjs";
import {openEntryDetails} from "./entry-details.mjs";
import * as GA from "./gear-actions.mjs";
import {grantFreeMove} from "./movement.mjs";
import * as R from "./rules.mjs";
import * as U from "./ux-policy.mjs";
import {placeCompanion} from "./companion-marker.mjs";
import * as E from "./engine.mjs";
import * as X from "./expansions.mjs";
import * as A from "./abilities.mjs";
import {toneFor} from "./choices.mjs";
const { api,sheets }=foundry.applications;
const safe=fn=>async function(event,target){try{await fn.call(this,event,target)}catch(e){E.warn(e)}};
const getItem=(sheet,target)=>sheet.document.items.get(target.dataset.itemId??target.closest("[data-item-id]")?.dataset.itemId);
export async function runItem(a,i){
 E.owned(a);if(!i)throw Error("Choose an item.");
 I.assertTraitAccess(a,i);
 if(CP.isBond(i))return CP.open(a,i);
 if(i.type==="ability"&&i.system.kind==="defense")throw Error("Choose this power when defending against an attack.");
 if(E.isConsumable(i))return E.declareConsumable(a,i);
 if(i.type==="weapon"||i.type==="ability"&&(["physical","mental","control"].includes(i.system.kind)||R.supportKind(i.system.kind)))return E.declareAttack(a,i);
 return E.ordinary(a,i);
}
export async function endControlledTurn(a){
 E.owned(a);const combat=E.combatFor(a);
 if(!combat||!E.activeTurn(a))throw Error("Not this actor's turn.");
 const pending=(game.messages?.contents??[]).some(m=>m.getFlag(E.ID,"request")?.actorUuid===a.uuid&&["pending","committing"].includes(m.getFlag(E.ID,"status")));
 if(pending)throw Error("Finish or cancel the pending attack before ending this turn.");
 if(game.user.isGM)return combat.nextTurn();
 await E.chat(a,"End turn requested","<p>GM: advance to the next combatant.</p>",{endTurnRequest:{actor:a.uuid,combat:combat.id,turn:E.currentTurnKey(a)}});
}
export function actionReason(a,i=null){
 const locked=I.traitReason(a,i);if(locked)return locked;
 if(i&&!G.formAvailable(a,i))return "Not available in this form";
 if(i?.system.exceptional&&a.system.activeExceptional!==i.id)return "Select exceptional item in Gear";
 if(E.incapacitated(a))return defeatState(a.system).label;
 if(!E.combatFor(a))return "";
 if(i?.system.kind==="defense"&&i.type==="ability")return "Choose when defending";
 if(!E.activeTurn(a)&&!i?.system.reaction)return "Wait for your turn";
 if(i?.system.reaction&&!a.system.action.reaction)return "No reaction left";
 if(i?.type==="weapon"&&i.system.tags.includes("reload")&&!i.system.loaded)return "Reload first";
 if(!i?.system.reaction&&a.system.action.value<(i?.system.cost??1))return "Not enough actions";
 return "";
}
export async function editNamedNote(a,key=null){
 E.owned(a);const old=key?a.system.namedNotes?.[key]:null;if(key&&!old)throw Error("Note not found.");
 const f=await E.form(old?"Edit note • "+old.name:"Add note",E.field("Section name",'<input name="name" required maxlength="100" value="'+E.esc(old?.name??"")+'" placeholder="e.g. Quest clues">')+E.field("Note",'<textarea class="df-note-editor" name="text" rows="14" placeholder="Write your notes here...">'+E.esc(old?.text??"")+'</textarea>'),"Save note");
 if(!f?.name?.trim())return;const id=key??foundry.utils.randomID();
 await a.update({["system.namedNotes."+id]:{name:f.name.trim(),text:String(f.text??"")}});
}
export async function popNote(a,key){const note=a.system.namedNotes?.[key];if(!note)throw Error("Note not found.");if(a.isOwner||game.user.isGM)return editNamedNote(a,key);return E.form(note.name,'<div class="df-note-reading">'+E.esc(note.text).replace(/\n/g,"<br>")+"</div>","Close");}
const actorActions={
 editProfile:safe(async function(e,t){await IdentitySheet.editDescription(this.document,t.dataset.group)}),
 readStory:safe(async function(e,t){await IdentitySheet.readStory(this.document,t.dataset.field)}),
 editStory:safe(async function(e,t){await IdentitySheet.editStory(this.document,t.dataset.field)}),
 readOrigin:safe(async function(e,t){await IdentitySheet.openReference(t.dataset.uuid)}),
 readGoal:safe(async function(){await IdentitySheet.readGoal(this.document)}),
 setupGoals:safe(async function(){await IdentitySheet.setupGoalPack(this.document)}),
 storyGoal:safe(async function(){const {chooseStoryGoal}=await import("./point-pools.mjs");await chooseStoryGoal(this.document)}),
 changeTrait:safe(async function(e,t){
  await changeTrait(this.document,t.dataset.transition,t.dataset.trait);
 }),
 originPower:safe(async function(e,t){const trait=I.originTraits(this.document.system).find(x=>I.identityKey(x.name)===I.identityKey(t.dataset.trait));if(!trait)throw Error("Enter a trait with a valid origin first.");await E.createCustomAbility(this.document,{originTrait:trait.name})}),
 chooseArtwork:safe(async function(){await chooseArtwork(this.document)}),
 correctHealing:safe(async function(e,t){await E.correctHealing(this.document,t.dataset.kind)}),
 railMarks:safe(async function(e,t){
  const a=this.document,key=t.dataset.stat;
  E.owned(a);
  const {name,max}=markTarget(key);
  const current=()=>key==="MOV"?a.system.movement.marks:a.system.stats[key].marks;
  const before=current();
  const f=await E.form(name+" • "+a.name,E.field("Cumulative Marks (0–"+max+")",
   '<input type="number" name="marks" required min="0" step="1" max="'+max+'" value="'+before+'">'),"Save Marks");
  if(!f)return;
  // A roll on another client may have earned Marks while the dialog was open.
  if(current()!==before)throw Error("Marks changed. Reopen the editor to review the new total.");
  const update=markUpdate(key,f.marks);
  if(Number(f.marks)!==before)await a.update(update);
 }),
 adjustActionTracker:safe(async function(e,t){await E.adjustActionTracker(this.document,t.dataset.tracker,Number(t.dataset.delta))}),
 resetHealingSlot:safe(async function(e,t){await E.resetHealingSlot(this.document,t.dataset.kind)}),
 itemInfo:safe(async function(e,t){await openEntryDetails(this.document,getItem(this,t))}),
 noteAdd:safe(async function(){await editNamedNote(this.document)}),
 noteOpen:safe(async function(e,t){await popNote(this.document,t.dataset.key)}),
 noteRemove:safe(async function(e,t){const a=this.document,key=t.dataset.key;E.owned(a);if(await E.confirmation("Remove note","<p>Delete this note section?</p>"))await a.update({["system.namedNotes.-="+key]:null});}),
 notesOpen:safe(async function(){const a=this.document;const can=a.isOwner||game.user.isGM;if(!can)return E.form("Identity, equipment & notes",'<div class="df-note-reading">'+E.esc(a.system.biography).replace(/\n/g,"<br>")+"</div>","Close");const f=await E.form("Identity, equipment & notes",E.field("Notes",'<textarea class="df-note-editor" name="text" rows="15">'+E.esc(a.system.biography)+'</textarea>'),"Save");if(f)await a.update({"system.biography":f.text});}),
 conditionsOpen:safe(async function(){const a=this.document;await E.form("Conditions • "+a.name,"<div class=\"df-note-reading\">"+CN.conditionRows(a).map(v=>"<p><b>"+E.esc(v.name)+"</b> • "+E.esc(v.duration)+"<br>"+E.esc(v.text)+"</p>").join("")+"</div>","Close");}),
 formOpen:safe(async function(){const a=this.document;await E.form("Saved forms • "+a.name,"<p><b>Current form:</b> "+E.esc(a.system.activeForm||"Normal")+"</p>"+Object.values(a.system.forms??{}).map(x=>'<div class="df-panel"><b>'+E.esc(x.name)+'</b><p>'+E.esc(x.cost)+' action(s)</p>'+(x.image?'<img style="width:140px;max-height:140px;object-fit:contain" src="'+E.esc(x.image)+'" alt="">':"")+'</div>').join(""),"Close");}),
 gmOpen:safe(async function(){const a=this.document;E.requireGM();const fields=["tier","defense","traits","habitat","behavior","hook"];const labels={tier:"Tier",defense:"Default defense",traits:"Traits",habitat:"Habitat",behavior:"Behavior",hook:"Adventure hook"};const f=await E.form("Creature details • "+a.name,fields.map(k=>E.field(labels[k],'<textarea class="df-note-editor" name="'+k+'" rows="4">'+E.esc(a.system[k]??"")+'</textarea>')).join(""),"Save");if(f)await a.update(Object.fromEntries(fields.map(k=>["system."+k,f[k]??""])));}),

 formSave:safe(async function(){await GA.configureForm(this.document)}),formChange:safe(async function(){await GA.chooseForm(this.document)}),damageDefenses:safe(async function(){await GA.defenses(this.document)}),gearUse:safe(async function(e,t){await GA.useGear(this.document,getItem(this,t))}),major:safe(async function(e,t){await GA.selectExceptional(this.document,getItem(this,t))}),
 editMarks:safe(async function(e,t){const item=getItem(this,t);if(item)await editEntryMarks(this.document,item);}),
 editMode:safe(async function(){this.dfEditing=!this.dfEditing;this.activateUX();}),
 favorite:safe(async function(e,t){const a=this.document,i=getItem(this,t);E.owned(a);if(!i)return;const set=new Set(a.getFlag?.(E.ID,"favorites")??[]);set.has(i.id)?set.delete(i.id):set.add(i.id);await a.setFlag(E.ID,"favorites",[...set]);this.render({force:true});}),
 stat:safe(async function(e,t){await E.ordinary(this.document,null,{stat:t.dataset.stat})}),
 endTurn:safe(async function(){await endControlledTurn(this.document)}),
 movementPreview:safe(async function(){const a=this.document,p=E.strideState(a),rate=E.movementPlan(a,0).rate;await E.form("Movement budget • "+a.name,"<p>"+p.remaining.toFixed(1)+" ft. prepaid. "+rate+" ft. per Stride for current mode.</p>"+U.movementBudget({speed:rate,prepaid:p.remaining,actions:E.combatFor(a)?a.system.action.value:3}).map(x=>'<div class="df-move-band df-move-'+x.n+'"><b>'+x.feet+' ft.</b> • '+x.n+' additional action(s)</div>').join(""),"Close")}),

 adjustResources:safe(async function(){const a=this.document;E.owned(a);const s=a.system;const f=await E.form("Adjust combat resources • "+a.name,E.field("Actions remaining",E.number("actions",s.action.value,0,s.action.max))+E.field("Reaction remaining",E.number("reaction",s.action.reaction,0,1))+E.field("Physical health remaining",E.number("ph",s.ph.value,0,s.ph.max))+E.field("Mental health remaining",E.number("mh",s.mh.value,0,s.mh.max))+"<p>Manual correction only. No actions or Marks are spent. Normal round and turn resets still apply.</p>","Save");if(!f)return;const vals=[["actions",s.action.max],["reaction",1],["ph",s.ph.max],["mh",s.mh.max]];for(const [k,m] of vals)if(f[k]===""||!Number.isInteger(Number(f[k]))||Number(f[k])<0||Number(f[k])>m)throw Error("Enter valid whole numbers within the trackers.");await E.actionMutation(a,()=>a.update({"system.action.value":Number(f.actions),"system.action.reaction":Number(f.reaction),"system.ph.value":Number(f.ph),"system.mh.value":Number(f.mh)}));globalThis.Hooks?.callAll?.("deedforgedActionsChanged",a)}),
 companionSheet:safe(async function(e,t){const i=getItem(this,t);await CP.open(this.document,i)}),
 companionActivateNew:safe(async function(e,t){await CP.activate(this.document,getItem(this,t))}),
 companionCommandNew:safe(async function(e,t){await CP.command(this.document,getItem(this,t))}),
 companionLearn:safe(async function(e,t){await CP.learn(this.document,getItem(this,t))}),
 companionGrowth:safe(async function(e,t){await CP.upgrade(this.document,getItem(this,t))}),
 companionHardship:safe(async function(e,t){await CP.recordHardship(this.document,getItem(this,t))}),
 companionAdopt:safe(async function(e,t){await CP.adoptLegacy(this.document,getItem(this,t))}),
 companionMarker:safe(async function(e,t){await placeCompanion(this.document,getItem(this,t))}),
 companionActivate:safe(async function(e,t){await X.activate(this.document,getItem(this,t))}),
 companionCommand:safe(async function(e,t){await X.command(this.document,getItem(this,t))}),
 companionCare:safe(async function(e,t){await X.care(this.document,getItem(this,t))}),
 companionTrain:safe(async function(e,t){await X.train(this.document,getItem(this,t))}),
 projectWork:safe(async function(e,t){await X.work(this.document,getItem(this,t))}),
 projectClaim:safe(async function(e,t){await X.claim(this.document,getItem(this,t))}),
 craftDay:safe(async function(){await X.nextDay()}),
 roll:safe(async function(e,t){const i=getItem(this,t);if(!i)throw Error("Choose an item.");if(i?.type==="ability"&&i.system.kind==="defense")throw Error("Choose this power for the free first defense, or spend your reaction to reinforce or switch.");if(i?.type==="weapon"||i?.type==="ability"&&(["physical","mental","control"].includes(i.system.kind)||R.supportKind(i.system.kind)))await E.declareAttack(this.document,i);else await E.ordinary(this.document,i);}),
 ideas:safe(async function(){await E.showStarterIdeas()}),
 recovery:safe(async function(){await E.manualRecovery(this.document)}),
 consume:safe(async function(e,t){await E.declareConsumable(this.document,getItem(this,t))}),
 learn:safe(async function(e,t){
  const {openCompendiumBrowser}=await import("./compendium-browser.mjs");
  await openCompendiumBrowser(this.document,t?.dataset.types?.split(",")??[]);
 }),
 ability:safe(async function(){await E.createCustomAbility(this.document)}),
 starter:safe(async function(){await E.openStarter(this.document)}),
 healthMark:safe(async function(){await E.manualHealthMark(this.document)}),
 newitem:safe(async function(e,t){
  E.owned(this.document);const type=t?.dataset.type;
  if(type==="ability"){await E.createCustomAbility(this.document);return;}
  if(type==="companion")throw Error("Choose Companion Bond as an ability, then complete its sheet on the Companions tab.");
  const f=await E.form(type?"Add "+A.TYPES[type]:"Custom entry",
   E.field("Name",'<input name="name" required maxlength="100">')+
   (type?"":E.field("Type",E.select("type",Object.entries(A.TYPES).filter(([k])=>k!=="companion").map(([k,v])=>E.option(k,v)))))+(type==="weapon"?E.field("Damage type",E.select("damageType",[E.option("","Auto from weapon name"),...Object.entries(G.DAMAGE_TYPES).map(([k,v])=>E.option(k,v))])):""),"Create");
  if(!f||!f.name?.trim())return;
  const itemType=type??f.type;if(!Object.hasOwn(A.TYPES,itemType))throw Error("Choose an entry type.");
  if(itemType==="companion")throw Error("Choose Companion Bond as an ability first.");
  if(itemType==="ability"){
   const data=await E.customAbilityDraft(this.document,{name:f.name.trim()});if(!data)return;
   if(A.hasName(this.document,data.name))throw Error("Give each ability a distinct name.");
   await this.document.createEmbeddedDocuments("Item",[data]);return;
  }
  if(["skill","specialization"].includes(itemType)&&A.hasName(this.document,f.name,itemType))throw Error("That skill is already learned.");
  const data={name:f.name.trim(),type:itemType};
  if(itemType==="weapon")data.system={kind:"physical",weaponType:f.name.trim(),damageType:G.DAMAGE_TYPES[f.damageType]?f.damageType:G.damageType({name:f.name.trim()})};
  if(itemType==="armor")data.system={equipped:false};
  const [i]=await this.document.createEmbeddedDocuments("Item",[data]);i.sheet.render({force:true});
 }),

 editItem:safe(async function(e,t){getItem(this,t)?.sheet.render({force:true})}),
 deleteItem:safe(async function(e,t){const i=getItem(this,t);if(i&&await E.confirmation("Remove "+i.name,"<p>This removes this entry. Mastery belongs to the character’s specialization.</p>"))await i.delete()}),
 variant:safe(async function(e,t){const i=getItem(this,t);if(!i||i.type!=="ability")return;if(CP.isBond(i))throw Error("Learn a new Companion Bond instead; do not duplicate an existing companion sheet.");const f=await E.form("New independent variant",E.field("Name",`<input name="name" value="${E.esc(i.name+" Variant")}">`),"Learn at RP");if(!f||!f.name.trim())return;I.assertTraitAccess(this.document,i);const d=i.toObject();delete d._id;d.name=f.name.trim();if(A.hasName(this.document,d.name))throw Error("Give each independent variant a distinct name.");d.system={...d.system,marks:0,props:R.emptyProps(),key:R.slug(f.name)};await this.document.createEmbeddedDocuments("Item",[d]);}),
 upgrade:safe(async function(e,t){await E.upgrade(getItem(this,t))}),
 saveSkillPool:safe(async function(e,t){
  const select = t.closest("[data-item-id]").querySelector("[data-pool-choice]");
  if (!select.value) { select.focus(); throw Error("Choose a dice pool first."); }
  if (t.disabled) return;
  t.disabled = true;
  try { await savePool(this.document, getItem(this,t), select.value, E.growthFor); }
  finally { t.disabled = false; }
 }),
 talentGrowth:safe(async function(e,t){await E.chooseAttributeTalent(this.document,t.dataset.attribute,t.dataset.kind)}),
 equip:safe(async function(e,t){const i=getItem(this,t);if(i.type==="armor")await E.equipArmor(this.document,i);else await i.update({"system.equipped":!i.system.equipped})}),
 reload:safe(async function(e,t){const i=getItem(this,t);if(!i?.system.tags.includes("reload"))return;if(i.system.loaded)throw Error("Already loaded.");await E.spend(this.document,1);await i.update({"system.loaded":true});await E.chat(this.document,"Reload","<p>"+E.actionSummary(this.document,1)+"; weapon loaded.</p>")}),
 languagePractice:safe(async function(){const a=this.document;E.owned(a);const f=await E.form("Practice a language","<p>Record 1 Mark after a meaningful scene practicing with a speaker, teacher, or usable study material. A failed conversation may count. At 10 Marks you learn the language. Once per language per scene; random chat and repeated drills do not count.</p>"+E.field("Language",'<input name="language" maxlength="60" required>')+E.check("approved","GM agrees this is a meaningful new scene",game.user.isGM),"Record practice");if(!f)return;if(!f.approved)throw Error("GM approval is required.");const next=I.practiceLanguage(a.system,f.language,E.encounter(a));await a.update({"system.languageStudy":next.study,"system.knownLanguages":next.known});await E.chat(a,"Language practice","<p>"+E.esc(f.language)+" • "+next.marks+"/10 Marks"+(next.completed?" • Learned!":"")+"</p>");}),
 ridePilot:safe(async function(){await E.ridePilot(this.document)}),
 stride:safe(async function(){await E.move(this.document)}),freeMove:safe(async function(){grantFreeMove(this.document)}),
 simple:safe(async function(e,t){await E.simpleAction(this.document,t.dataset.kind)}),
 rest:safe(async function(){await E.rest(this.document)}),
 reset:safe(async function(){E.requireGM();if(await E.confirmation("Reset resources","<p>Refresh actions and reactions; restore armor display. Does not reset health or Marks. Intended for GM adjudication outside the automatic combat sequence.</p>"))await E.resetEncounter(this.document)}),
 challenge:safe(async function(){await E.newChallenge()}),
 import:safe(async function(){await E.importContent()}),
 initiative:safe(async function(){const a=this.document;if(!game.combat)throw Error("Create a combat encounter first.");await a.rollInitiative({createCombatants:false,rerollInitiative:true})}),
 condition:safe(async function(){E.requireGM();const a=this.document,f=await E.form("Adjudicate condition",E.field("Condition",E.select("kind",Object.entries(CN.CONDITIONS).sort((a,b)=>a[1].name.localeCompare(b[1].name)).map(([k,v])=>E.option(k,v.name))))+E.field("Track",E.select("track",[E.option("ph","Physical"),E.option("mh","Mental")]))+E.field("Turns remaining (0 = until removed)",E.number("turns",1,0,99))+E.check("remove","Remove this condition"),"Update");if(!f)return;if(f.remove)await a.update({["system.conditions.-="+f.kind]:null});else await a.update({["system.conditions."+f.kind]:{track:f.track,turns:Math.max(0,Math.min(99,Math.trunc(Number(f.turns)||0))),skipTurn:E.activeTurn(a)?a.system.turnKey:""}})}),
 assistGrant:safe(async function(){E.requireGM();const a=this.document;await a.update({"system.assist":{key:E.roundKey(a),used:false,source:"GM"}});ui.notifications.info("Assist reroll granted.")}),

 help:safe(async function(){await E.form("Deedforged • Quick reference","<p><b>Roll:</b> Attribute + governing Skill (including abilities); each die ≥ CR, RP rolls d4−1 for all checks. Novices start at 7 PH/MH with one trained d4 attribute. Natural trained groups of n matching dice each gain +n−1; only groups meeting CR after all modifiers grant n−1 extra Critical Boosts. RP and Equipment d4 cannot match. One-below threshold with no full successes = Minor Success.</p><p><b>Combat:</b> target a token, click a weapon or power die, and Roll now. The attacker rolls and pays actions immediately; the defender owner (or GM) chooses a free first defense or uses a reaction. The system compares stored dice. Assisted mode lets the attacker choose normal damage or request custom effects; the GM applies the result. Damage is one packet of 1+H. Physical armor reduces PH hits; mental armor reduces MH hits. Matching resistance reduces typed damage; matching weakness adds Harm. Minimum 1 unless Perfect Defense negates the hit. First defense sets the round base CR; each matchup applies +1 or −1, and all six basic defenses apply against any attack. One reaction can reinforce one hit or switch defense. Shield Block requires a shield and adds one base Melee Combat die. Matching trained defense dice grant one optional Perfect Defense charge per round; prevent all Harm from one hit, no reaction. Other effects still apply. Damage bonuses are limited once per attacker/target/round. Area attacks use one shared roll, compared to each target; full legal H applies per target. Area Points buy one distinct 5-ft square each, or four points for a 15-ft cone/20-ft-diameter burst. Three actions and one reaction per round. Charge a non-reaction attack or recovery ability instead of rolling; a second-round boost costs 2 actions, a third-round boost costs 3. Click the same ability to release by the end of your third turn. Actual Harm requires a free CR 3 concentration check (END + Stamina or PRE + Resolve); failure or inability to cast loses only the charge. Duration is purchased only in round one; later boosts apply on release only. No extra Mark awards or refund. Drag your token on your turn to spend movement actions automatically; measured cumulative distance rounds to the nearest 5 ft. Stride on the sheet prepays distance, so moving it does not charge twice. The token badge shows the current round defense CR and clears at the next round.</p><p><b>Healing:</b> 1 per full success + shared V (cap 2 base, 3 linked specialty, 4 mastery). No separate Stabilize action. Failed attempts do not close the slot. Stop after one successful heal per target and track. Potions restore 1 + full successes, limited by dose cap. Rest 1/3/6 per track; GM confirms long rests.</p><p><b>Marks:</b> skill/specialization/ability 10/30/60/100; stat 25/75/150/250/375/525/700/900; MOV, PH and MH each 8/20/35/55. PH/MH +1 maximum per rank from true hardship (one per track/challenge). Allocate reusable Ability Points before each use. Weapon attacks roll their broad combat Skill; weapon specializations grant one reusable Weapon Point per rank. A martial technique shares one budget (larger rank), not two. Read the included user guide for installation, workflows, and limits.</p>","Close")})
};
// Direct owner edits are independent of action spending and meaningful-use awards.
export function markEntry(a,i){
 const type=i.type,key=R.slug(i.system.weaponType||i.name);
 if(type==="mode")return {marks:i.system.modeMarks,max:55,kind:"movement",field:"system.modeMarks",doc:i};
 if(type==="weapon")throw Error("Weapons do not earn Marks. Edit the matching skill or specialization.");
 if(["skill","specialization","ability","companion"].includes(type))return {marks:i.system.marks,max:100,kind:"skill",field:"system.marks",doc:i};
 throw Error("This entry has no Marks tracker.");
}
export async function editEntryMarks(a,i){
 E.owned(a);const entry=markEntry(a,i),f=await E.form("Edit Marks • "+i.name,
  "<p>Set the total earned Marks. This changes rank immediately. You may add or subtract Marks to correct the tracker; this does not spend actions.</p>"+
  E.field("Cumulative Marks",E.number("marks",entry.marks,0,entry.max))+
  (i.type==="skill" ? "<p>10 Marks grants a trained d4. At 30 Marks, choose a pool in Growth and browse related specializations in the library.</p>" : "")+
  "<p>Rank thresholds: "+R.THRESHOLDS[entry.kind].slice(1).join(" / ")+".</p>","Save Marks");
 if(!f)return;
 const n=Number(f.marks);if(String(f.marks??"").trim()===""||!Number.isInteger(n)||n<0||n>entry.max)throw Error("Enter a whole number from 0 to "+entry.max+".");
 if(markEntry(a,i).marks!==entry.marks)throw Error("Marks changed while editing. Reopen the tracker.");
 const patch={[entry.field]:n};
 const change = trainingChange(i,n);
 if (change) {
  if (change.reset && !await E.confirmation("Reset skill training?",
    "<p>The current dice pool exceeds the corrected rank. Reset training and choose any remaining upgrades on the Growth tab?</p>")) return;
  patch["system.training"] = change.training;
 }
 if(i.type==="ability"&&R.rank(n)<E.propertyCount(i.system.props)){
  if(!await E.confirmation("Reset default effects?","<p>The saved effects exceed the new rank. Saving clears them. You can set new defaults on the Powers tab.</p>"))return;
  patch["system.props"]=R.emptyProps();
 }
 if(markEntry(a,i).marks!==entry.marks)throw Error("Marks changed while editing. Reopen the tracker.");
 await entry.doc.update(patch);
}
// Keep a single search field so the same query follows the player between tabs.
// The star filter is local to Play. It never hides a skill or an inventory entry.
function wireSheetSearch(root,sheet) {
 const input=root.querySelector("[data-df-search]");
 if(!input)return;
 const toggle=root.querySelector("[data-df-favorites]");
 const empty=root.querySelector("[data-df-no-matches]");
 const clear=root.querySelector("[data-df-clear-search]");
 input.value=sheet.dfQuery??"";
 function filter() {
  sheet.dfQuery=input.value;
  const query=input.value.trim().toLowerCase();
  const stars=!!toggle && !!sheet.dfStarsOnly;
  toggle?.setAttribute("aria-pressed",String(stars));
  let matches=0;
  for(const row of root.querySelectorAll("[data-df-search-row]")) {
   const quick=row.hasAttribute("data-df-quick");
   const starred=row.getAttribute("data-df-quick")==="favorite";
   row.hidden=(quick && stars && !starred) || !row.textContent.toLowerCase().includes(query);
   if(quick && !row.hidden) matches++;
  }
  if(empty)empty.hidden=matches>0;
 }
 // Edit details calls activateUX again on the same DOM.
 if(!input.dataset.wired) {
  input.dataset.wired="1";
  input.addEventListener("input",filter);
  toggle?.addEventListener("click",()=>{sheet.dfStarsOnly=!sheet.dfStarsOnly;filter()});
  clear?.addEventListener("click",()=>{
   sheet.dfStarsOnly=false;
   input.value="";
   filter();
   input.focus();
  });
 }
 filter();
}

export const SHEET_SECTIONS=["combat","identity","skills","powers","inventory","companions","craft","advancement","notes"];
export function showSheetSection(root,tab){
 if(!SHEET_SECTIONS.includes(tab))tab="combat";
 // Dock the existing label inside the weapon list on Play, or above the other tabs.
 const search=root.querySelector?.(".df-search-label");
 const slot=root.querySelector?.("[data-df-play-search]");
 const pane=root.querySelector?.(".df-tab-scroll");
 if(search && slot && pane) {
  // Identity has its own short lists. Preserve the search for the other tabs.
  search.hidden=tab==="identity";
  const destination=tab==="combat"?slot:pane;
  if(search.parentElement!==destination)destination.prepend(search);
 }
 for(const el of root.querySelectorAll("[data-df-tab]")){
  const visible=el.dataset.dfTab.split(" ").includes(tab);el.hidden=!visible;
  // A blank, closed details group is still opened on navigation so Add is visible.
  if(visible&&el.tagName==="DETAILS")el.open=true;
 }
 for(const el of root.querySelectorAll("[data-df-nav]")){
  const chosen=el.dataset.dfNav===tab;el.classList.toggle("df-selected",chosen);
  if(el.getAttribute("role")==="tab")el.setAttribute("aria-selected",String(chosen));
 }
 return tab;
}
export function markProgress(marks,kind="skill"){
 const levels=R.THRESHOLDS[kind],rank=R.rank(marks,kind),maxed=rank===levels.length-1;
 return {rank,marks,next:levels[Math.min(levels.length-1,rank+1)],stage:maxed?1:marks-levels[rank],stageMax:maxed?1:levels[rank+1]-levels[rank],maxed};
}
// Sort display lists only. Keep the actor's stored item order intact.
const sheetNames = new Intl.Collator(undefined, {sensitivity:"accent", numeric:true});
const byName = (left,right) => sheetNames.compare(left.name ?? "",right.name ?? "");

function summarizeItem(a,i){
 const growth = E.growthFor(a,i);
 const s=i.system,r=E.itemRank(i),p=s.props,mode=R.rank(s.modeMarks,"movement"),key=R.slug(s.weaponType||i.name);
 const progress=i.type==="mode"?markProgress(s.modeMarks,"movement"):i.type==="weapon"?markProgress(s.creatureBasic?s.marks:E.masteryItem(a,i)?.system.marks??0):markProgress(s.marks);
 return {
  ...skillDisplay(a,i,r,growth),
  points:pointDisplay(a,i,E),
  originTrait:requirementText(i)==="Universal"?"":requirementText(i),originLocked:!!I.traitReason(a,i),
  compact:["skill","specialization","ability"].includes(i.type)&&!CP.isBond(i),
  parentLabel:typeof s.parent==="string"?s.parent:"",
  progress,bond:CP.isBond(i),legacyBondId:s.legacyBondId,companion:i.type==="companion",project:i.type==="project",sourceBook:X.bookName(s.sourceBook),price:s.price,activeCompanion:a.system.activeCompanion===i.id,vit:s.vit,vitMax:s.vitMax,commandSkill:s.commandSkill,modeText:s.modeText,learnedTricks:s.learnedTricks,companionSpeed:R.speed(r),recipeRank:s.recipeRank,recipeRequirements:i.type==="project"?recipeSummary(s):"",recipeCR:s.recipeCR,recipeGoal:s.recipeGoal,projectPoints:s.projectPoints,projectPaid:s.projectPaid,projectClaimed:s.projectClaimed,workHours:s.workHours,materialCost:s.materialCost,traitBadges:G.traitBadges(i),damageType:G.DAMAGE_TYPES[G.damageType(i)],mastery:G.specializationName(i),formOnly:s.formOnly,formAvailable:G.formAvailable(a,i),exceptional:s.exceptional,majorActive:a.system.activeExceptional===i.id,itemUse:s.itemUse,itemUses:s.itemUses,trackMarks:["skill","specialization","ability","mode","companion"].includes(i.type),id:i.id,name:i.name,img:i.img,sort:i.sort??0,type:i.type,desc:s.description,rank:r,rankName:R.RANKS[r],marks:s.marks,next:R.THRESHOLDS.skill[Math.min(4,r+1)],attributes:s.attributes,parent:s.parent,prereq:s.prerequisite,kind:s.kind,ability:i.type==="ability",tagRule:tagRequirements(i),tagRuleText:requirementText(i),traitGated:["ability","skill","specialization","mastery","attributeTalent"].includes(i.type),weapon:i.type==="weapon",armor:i.type==="armor",mode:i.type==="mode",gear:i.type==="gear",consumable:E.isConsumable(i),quantity:s.quantity,equipped:s.equipped,loaded:s.loaded,reload:s.tags.includes("reload"),cost:i.type==="ability"&&s.kind==="defense"?"Defense":s.reaction?"Reaction":s.cost+" action(s)",properties:E.isWeaponSpecialization(i)?r+" reusable Weapon Points":i.type==="weapon"?E.weaponPoints(a,i)+" Weapon Points • "+E.weaponEffectProperties(i):i.type==="ability"?E.passiveConcentration(i)?"Passive concentration protection":E.abilityPoints(a,i)+" Ability Points • "+U.propertySummary(p):"",charged:i.type==="ability"&&a.system.chargedAbility?.id&&a.system.chargedAbility?.itemId===i.id,chargePending:i.type==="ability"&&a.system.chargedAbility?.itemId===i.id&&(a.system.chargedAbility?.pending??[]).length>0,abilityDice:i.type==="ability"?(UR.linkedName(i,E.abilitySkillMap)||"Assign Skill"):"",pending:growth.pending,range:E.abilityRange(i)+(p?.R??0)*5,weaponRange:E.usesWeaponRange(i),harm:["ability","weapon"].includes(i.type)?1+E.savedH(a,i):0,damage:["physical","mental"].includes(s.kind),tags:s.tags,guard:s.guard,modeSpeed:R.speed(mode),modeMarks:s.modeMarks,modeRank:mode,creatureBasic:s.creatureBasic};
}
// These stock powers predate the transformForm field. Match their catalog
// identifiers so renaming a learned power does not hide its controls.
const formPowers = new Set(["Beast Shape", "Shapechanging", "Tiny Shape", "Transformation"]);

// An existing form must stay reachable even after the power that granted it
// is removed. A custom power can opt in with the transformation tag.
export function playFeatures(system, items, bonds) {
 const showForms = Boolean(system.activeForm || Object.keys(system.forms ?? {}).length ||
  items.some(item => item.type === "ability" &&
   (formPowers.has(item.system.catalog) || item.system.transformForm?.trim() ||
    G.tags(item).includes("transformation"))));
 const playCompanion = bonds.find(bond => bond.active && bond.profile);
 return {showForms, playCompanion, playExtras:showForms || bonds.length > 0};
}

// Range and choices in the roll dialog can increase the base cost.
// A consumable always uses one action, regardless of its gear defaults.
export function playCost(item) {
 if (!E.isConsumable(item) && item.system.reaction) return {reaction:true, label:"1 reaction"};
 const count = E.isConsumable(item) ? 1 : item.system.cost ?? 1;
 return {actions:Array.from({length:count}, () => true), label:count === 1 ? "1 action" : count+" actions"};
}

export class DeedActorSheet extends api.HandlebarsApplicationMixin(sheets.ActorSheetV2){
 static DEFAULT_OPTIONS={classes:["deedforged","df-actor"],position:{width:1040,height:820},window:{resizable:true},form:{submitOnChange:true,closeOnSubmit:false},actions:actorActions};
 // Keep the whole sheet in one render so switching tabs keeps the same form and scroll area.
 // Foundry loads these partials before rendering actor.hbs, including on the first open.
 static PARTS = {
  main: {
   template: "systems/deedforged/templates/actor.hbs",
   templates: [
    "systems/deedforged/templates/actor/header.hbs",
    "systems/deedforged/templates/actor/health.hbs",
    "systems/deedforged/templates/actor/trackers.hbs",
    "systems/deedforged/templates/actor/navigation.hbs",
    "systems/deedforged/templates/actor/sidebar.hbs",
    "systems/deedforged/templates/actor/shared/search.hbs",
    "systems/deedforged/templates/actor/tabs/identity.hbs",
    "systems/deedforged/templates/actor/tabs/play.hbs",
    "systems/deedforged/templates/actor/tabs/notes-actions.hbs",
    "systems/deedforged/templates/actor/shared/gear-crafting.hbs",
    "systems/deedforged/templates/actor/shared/attributes.hbs",
    "systems/deedforged/templates/actor/shared/item-actions.hbs",
    "systems/deedforged/templates/actor/tabs/companions.hbs",
    "systems/deedforged/templates/actor/shared/item-groups.hbs",
    "systems/deedforged/templates/actor/tabs/growth.hbs",
    "systems/deedforged/templates/actor/tabs/notes.hbs"
   ],
   scrollable: [".df-scroll"]
  }
 };
 rememberTabView(){const root=this.element?.querySelector?.(".df-actor-layout");if(root){this.dfTabViews??=new Map();this.dfTabViews.set(this.dfTab??"combat",captureView(root));}}
 async _preRender(context,options){this.rememberTabView();await super._preRender?.(context,options);}
 activateUX({rerender=false}={}){
  const root=this.element?.querySelector?.(".df-actor-layout");if(!root)return;
  if(!rerender)this.rememberTabView();
  wireSidebar(root,game.user.id);
  this.dfStoryObserver?.disconnect();
  this.dfStoryObserver=IdentitySheet.watchPreviews(root);
  this.dfTab=showSheetSection(root,this.dfTab??"combat");
  if(!root.dataset.dfNavWired){
   root.dataset.dfNavWired="1";
   // Only the nine navigation buttons should respond to tab shortcuts.
   root.querySelector(".df-tabs")?.addEventListener("keydown",event=>{
    const tabs=[...event.currentTarget.querySelectorAll('[role="tab"]')];
    const index=tabs.indexOf(event.target);
    if(index<0 || event.altKey || event.ctrlKey || event.metaKey)return;
    const next={ArrowLeft:(index+tabs.length-1)%tabs.length,ArrowRight:(index+1)%tabs.length,Home:0,End:tabs.length-1};
    if(!Object.hasOwn(next,event.key))return;
    event.preventDefault();
    tabs[next[event.key]].focus();
    tabs[next[event.key]].click();
   });
   root.addEventListener("click",event=>{
    const button=event.target.closest?.("[data-df-nav]");
    if(!button||!root.contains(button))return;
    event.preventDefault();event.stopPropagation();
    if(button.dataset.dfNav===this.dfTab)return;
    this.rememberTabView();this.dfTab=showSheetSection(root,button.dataset.dfNav);
    const saved=this.dfTabViews?.get(this.dfTab);if(saved)restoreView(root,saved);else{const pane=root.querySelector(".df-tab-scroll");if(pane)pane.scrollTop=0;}
    this.refreshTargetingHints();
   });
  }
  root.classList.toggle("df-editing",!!this.dfEditing);
  const edit=root.querySelector("[data-action=editMode]");if(edit)edit.textContent=this.dfEditing?"Done editing":"Edit details";
  for(const el of root.querySelectorAll("[data-df-edit-only]"))el.hidden=!this.dfEditing;
  wireSheetSearch(root,this);
  restoreView(root,this.dfTabViews?.get(this.dfTab));
 }
 refreshActionTracker(){
  const root=this.element?.querySelector?.(".df-actor-layout");if(!root)return;
  const a=this.document,s=a.system.action;
  // Combat can advance without this actor being updated. Refresh the open
  // sheet using the same hook as the live action counters.
  const combat=E.combatFor(a),active=E.activeTurn(a);
  const end=root.querySelector("[data-action=endTurn]");
  if(end){
   end.disabled=!active||!a.isOwner;
   end.title=!combat?"Outside combat":!active?"Waiting for your turn":game.user.isGM?"Advance combat":"Request the GM to end your turn";
  }
  const setText=(selector,text)=>{
   const el=root.querySelector(selector);
   if(el&&el.textContent!==text)el.textContent=text;
  };
  setText("[data-df-turn-label]",turnLabel(combat,active));
  // Initiative can be rolled before the encounter starts. Keep zero visible.
  const initiative=root.querySelector('[data-action="initiative"]');
  if(initiative){
   const participant=game.combat?.combatants?.find(c=>c.actor?.uuid===a.uuid);
   const rolled=participant?.initiative!=null;
   setText("[data-df-initiative]",rolled?"Initiative "+participant.initiative:"Initiative");
   initiative.title=rolled?"Reroll initiative":"Roll initiative";
   initiative.setAttribute("aria-label",rolled?"Initiative "+participant.initiative+", reroll":"Roll initiative");
  }
  const defense=root.querySelector("[data-df-defense]");
  if(defense)defense.hidden=!combat;
  const free=root.querySelector('[data-action="freeMove"]');
  if(free)free.hidden=!combat;
  const rest=root.querySelector('[data-action="rest"]');
  if(rest){
   rest.disabled=!!combat;
   rest.title=combat?"Rest outside combat":"Choose a rest duration";
  }
  // Default to closed when combat starts, but leave the player's choice
  // alone during ordinary token movement and turn updates.
  const recovery=root.querySelector(".df-recovery");
  if(recovery){
   const state=String(!!combat);
   if(this.dfRecoveryCombat!==undefined && this.dfRecoveryCombat!==state)recovery.open=!combat;
   this.dfRecoveryCombat=state;
  }
  const view=defenseView(E.currentDefense(a),!!combat,s.reaction);
  for(const [key,value] of Object.entries(view))setText("[data-df-defense-"+key+"]",value);
  const reason=actionReason(a);
  for(const button of root.querySelectorAll(".df-turn-tools :is([data-action=stride],[data-action=ridePilot],[data-action=simple])")){
   button.disabled=!!reason;button.title=reason || button.dataset.dfHint || "";
  }
  // A new turn can unlock an attack without changing the Item itself.
  for(const row of root.querySelectorAll("[data-df-quick]")){
   const button=row.querySelector(".df-use");
   const item=a.items.get(row.dataset.itemId);
   if(!button || !item)continue;
   const blocked=actionReason(a,item);
   button.disabled=!!blocked;
   const hint=blocked || button.dataset.dfCost || "";
   button.title=hint;
   button.parentElement.title=hint;
   row.classList.toggle("df-unavailable",!!blocked);
   const summary=row.querySelector("summary");
   if(summary){
    summary.title=blocked || summary.dataset.dfName;
    if(blocked)summary.setAttribute("aria-label",button.dataset.dfCost+", "+blocked);
    else summary.removeAttribute("aria-label");
   }
   const note=row.querySelector("[data-df-blocked]");
   if(note && note.textContent!==blocked)note.textContent=blocked;
  }
  const count=root.querySelector("[data-df-actions-count]");if(count)count.textContent=s.value+" / "+s.max;
  const reaction=root.querySelector("[data-df-reactions-count]");if(reaction)reaction.textContent=s.reaction+" / 1";
  for(const [j,pip] of [...root.querySelectorAll("[data-df-action-pip]")].entries())pip.classList.toggle("on",j<s.value);
  root.querySelector("[data-df-reaction-pip]")?.classList.toggle("on",s.reaction>0);
  for(const elem of root.querySelectorAll("[data-df-heal-pip]")){
   const h=RT.healPip(E.healingState(a,elem.dataset.dfHealPip),elem.dataset.dfHealPip);
   elem.classList.toggle("on",h.available);elem.title=h.status;
   const cell=elem.closest("[data-df-heal-cell]");
   if(cell){const val=cell.querySelector("[data-df-heal-count]"),attempt=cell.querySelector("[data-df-heal-attempts]"),reset=cell.querySelector("[data-action=resetHealingSlot]");if(val)val.textContent=h.value+" / 1";if(attempt)attempt.textContent=h.attemptText;if(reset)reset.disabled=!h.resettable;}
  }
  for(const el of root.querySelectorAll("[data-action=adjustActionTracker]")){
   const value=el.dataset.tracker==="actions"?s.value:s.reaction,max=el.dataset.tracker==="actions"?s.max:1;
   el.disabled=Number(el.dataset.delta)<0?value<=0:value>=max;
  }

 }
 refreshTargetingHints(){
  const root=this.element?.querySelector?.(".df-actor-layout");if(!root)return;
  // Self is already shown in the row. Only add a second line for a real target.
  const targets=E.targetDocs();
  for(const el of root.querySelectorAll("[data-df-range-hint]")){
   const item=getItem(this,el);
   const hint=targets.length && !item?.system.self ? E.attackRangeHint(this.document,item,targets) : null;
   el.textContent=hint?.text??"";el.dataset.state=hint?.state??"neutral";el.hidden=!hint;
  }
 }
 async _onRender(context,options){await super._onRender?.(context,options);applyTheme(this.element);this.activateUX({rerender:true});this.refreshActionTracker();this.refreshTargetingHints();}

 async _prepareContext(options){
  const ctx=await super._prepareContext(options),a=this.document,s=a.system,items=a.items.map(i=>summarizeItem(a,i)).sort(byName);const groups=[["Skills & specializations",["skill","specialization"],"skills"],["Powers & techniques",["ability"],"powers"],["Weapons",["weapon"],"inventory"],["Movement modes",["mode"],"skills"],["Armor & gear",["armor","gear"],"inventory"],["Companions & familiars",["companion"],"companions"],["Artisan projects",["project"],"craft"]].map(([title,types,tab])=>({title,tab,skillGroup:types.includes("skill"),compactGroup:types.includes("skill")||types.includes("ability"),companionGroup:types.includes("companion"),types:types.join(","),addTypes:types.filter(type=>type!=="companion").map(type=>({type,label:A.TYPES[type]})),items:items.filter(i=>types.includes(i.type))}));
  const statRows=Object.entries(R.STATS).map(([key,name])=>{const marks=s.stats[key].marks,r=R.rank(marks,"stat");return {key,name,marks,rank:r,die:R.ATTRIBUTE_DICE[r],...markProgress(marks,"stat")}});
  const hp=["ph","mh"].map(k=>({
   key:k,label:k==="ph"?"Physical health":"Mental health",value:s[k].value,max:s[k].max,
   pct:Math.floor(100*s[k].value/s[k].max),state:R.injuryLabel(s[k].value,s[k].max),
   penalty:injuryText(s[k]),slot:RT.healPip(E.healingState(a,"heal-"+k),"heal-"+k),
   progress:markProgress(s.healthMarks?.[k]??0,"health")
  }));
  const movement=markProgress(s.movement.marks,"movement");
  const speed=R.speed(movement.rank)-(s.guard.armor==="heavy"?5:0);
  const combat=E.combatFor(a),active=E.activeTurn(a);
  Object.assign(ctx,{
   railRows:railRows(statRows,movement,speed),
   defenseView:defenseView(E.currentDefense(a),!!combat,s.action.reaction),
   turnLabel:turnLabel(combat,active)
  });
  const favorites=a.getFlag?.(E.ID,"favorites")??[];
  const quick=items.filter(i=>i.formAvailable&&(i.weapon||i.ability&&i.kind!=="defense"&&!i.bond||i.consumable)).map(i=>({...i,playCost:playCost(a.items.get(i.id)),self:a.items.get(i.id).system.self,favorite:favorites.includes(i.id),reason:actionReason(a,a.items.get(i.id)),canReload:i.reload&&!i.loaded,quickAction:i.consumable?"consume":"roll"}));
  const pending = items.filter(i => i.pending > 0);
  const talentGrowth = E.talentGrowth(a).map(t => ({
   ...t, eligible:t.choices.length, mastery:t.kind === "mastery",
   options:t.choices.map(i => ({name:i.name, scope:i.system.talentScope})).sort(byName)
  }));
  // Count actionable rows. A single pool can spend several earned ranks.
  const growthCount = pending.length + talentGrowth.filter(t => t.eligible).length;
  const bonds = a.items.filter(CP.isBond).sort(byName).map(i=>{const p=CP.profile(i);return {id:i.id,name:i.name,profile:!!p,companionName:p?.name,kind:p?.kind,ph:p?.ph,mh:p?.mh,skills:[...(p?.skills??[])].sort(byName),abilities:p?.abilities?.map(b=>({name:b.name,marks:b.system.marks})).sort(byName),marks:i.system.marks,active:s.activeCompanion===i.id,speed:p?R.speed(R.rank(p.movement,"movement")):10};});
  const traitsPanel=traitPanel(a);
  const identityView=IdentitySheet.identityContext(a,traitsPanel);
  return {...ctx,traitsPanel,identityView,learnedTalents:learnedTalents(a.items),mentalArmorTotal:G.mentalArmorRating(a),defeat:defeatState(s),ancestryDisplay:I.ancestryName(s),startingLanguages:I.startingLanguages(s).join(", "),languageDisplay:I.knownLanguages(s).join(", "),languageStudy:Object.values(s.languageStudy??{}).filter(l=>l.marks<10).sort(byName),originTraits:I.originTraits(s),originSlots:[1,2,3,4].map(n=>({n,name:s["originTrait"+n],sources:Object.entries(GOAL_SOURCES).map(([key,label])=>({key,label,selected:s["originSource"+n]===key}))})),quick,pending,talentGrowth,growthCount,bonds,...playFeatures(s,a.items,bonds),namedNotes:Object.entries(s.namedNotes??{}).map(([key,v])=>({key,...v})).sort(byName),forms:Object.values(s.forms??{}),typedDefenses:[...Object.entries(s.resistances??{}).filter(([,v])=>v>0).map(([k,v])=>({label:k+" resistance "+v})),...Object.entries(s.weaknesses??{}).filter(([,v])=>v>0).map(([k,v])=>({label:k+" weakness "+v}))],actionReason:actionReason(a),activeTurn:active,doc:a,sys:s,owner:a.isOwner,gm:game.user.isGM,artisanDay:game.settings.get(E.ID,"artisanDay"),creature:a.type==="creature",paidStride:Number(E.strideState(a).remaining.toFixed(2)),inCombat:!!combat,showStarter:a.isOwner&&a.type==="character"&&!s.starterChosen,starterProgress:SB.starterProgress(a),stats:statRows,hp,groups,actDots:Array.from({length:s.action.max},(_,i)=>({on:i<s.action.value})),round:E.combatFor(a)?.round??"—",movementRank:movement.rank,movementSpeed:speed,conditions:CN.conditionRows(a),rankNames:R.RANKS,movementProgress:movement};
 }
}
// Embedded Items have an Actor parent. Library Items should keep their
// numeric field so authors can edit the template without awarding training.
function owningActor(item) {
 return item.parent?.documentName === "Actor" ? item.parent : item.actor;
}
const itemActions={
 editMarks:safe(async function(){
  const item = this.document;
  const actor = owningActor(item);
  if (actor && item.isOwner) await editEntryMarks(actor, item);
 }),
 upgrade:safe(async function(){await E.upgrade(this.document)})};
export class DeedItemSheet extends PreserveView(api.HandlebarsApplicationMixin(sheets.ItemSheetV2)){
 static DEFAULT_OPTIONS={classes:["deedforged","df-item"],position:{width:560,height:700},window:{resizable:true},form:{submitOnChange:true,closeOnSubmit:false},actions:itemActions};
 static PARTS={main:{template:"systems/deedforged/templates/item.hbs",scrollable:[".df-scroll"]}};
 async _prepareContext(options){const ctx=await super._prepareContext(options),i=this.document,s=i.system,r=E.itemRank(i);
  // The item window must use the same Marks and dice as the actor sheet.
  // An unowned library entry still needs an editable numeric field.
  const actor = owningActor(i);
  const actorSkill = !!actor && ["skill","specialization"].includes(i.type);
  const growth = actorSkill ? E.growthFor(actor,i) : null;
  const display = actorSkill ? skillDisplay(actor,i,r,growth) : null;
  const power = i.type === "ability" && s.kind !== "bond";
  const points = pointDisplay(actor,i,E);
  const governing = power ? governingOptions(i,E.abilitySkillMap) : null;
  return {...ctx,actorSkill,points,governing,actorPower:power && actor?.type==="character",damageTypes:Object.entries(G.DAMAGE_TYPES).map(([key,label])=>({key,label,selected:key===G.damageType(i)})),useModes:["","passive","at-will","challenge","charged","consumable"].map(key=>({key,selected:key===s.itemUse})),gear:i.type==="gear",doc:i,sys:s,owner:i.isOwner,gm:game.user.isGM,companion:i.type==="companion",project:i.type==="project",animationModes:[{key:"target",label:"At target",selected:s.animationMode!=="projectile"},{key:"projectile",label:"From attacker to target",selected:s.animationMode==="projectile"}],sourceBook:X.bookName(s.sourceBook),ability:i.type==="ability",tagRule:tagRequirements(i),tagRuleText:requirementText(i),traitGated:["ability","skill","specialization","mastery","attributeTalent"].includes(i.type),weapon:i.type==="weapon",armor:i.type==="armor",mode:i.type==="mode",skill:["skill","specialization"].includes(i.type),rank:R.RANKS[r],die:display?.die ?? R.DICE[r],pending:actorSkill ? growth.pending : i.type==="ability"?0:Math.max(0,r-E.propertyCount(s.props)),properties:Object.entries(R.PROPS).map(([key,label])=>({key,label,value:s.props[key]??0,max:key==="V"?2:4})),kinds:["utility","physical","mental","control","heal-ph","heal-mh","stabilize","cleanse","defense","bond"].map(k=>({key:k,label:A.KINDS[k],tone:toneFor(k),selected:k===s.kind}))};}
}
