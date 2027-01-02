import {itemDependsOnTrait,tagsForTrait,parseTags,setTraitTags} from "./mechanical-tags.mjs";
import {identityKey, originTraits} from "./identity.mjs";
import {traitState, transitionTrait, advancementAllowed} from "./next-rules.mjs";
import {previewTraitState} from "./unified-consistency.mjs";
import {validatedDialog, issue, validation} from "./validated-dialog.mjs";
import {esc} from "./choices.mjs";

const byName = (a,b) => a.name.localeCompare(b.name);
const same = (a,b) => identityKey(a) === identityKey(b);
const managed = actor => actor.type === "character" && (actor.system.starterChosen ||
  (actor.system.traitState?.version === 1 && !actor.system.starterDraft?.originSaved));

export function traitPanel(actor) {
  const s = actor.system;
  const {active,legacy} = traitState(s);
  // Look up the original source even when a trait has moved to Legacy.
  const origins = originTraits({...s,traitState:null});
  function row(name) {
    const source = origins.find(x => same(x.name,name));
    const links = [...actor.items].filter(i => itemDependsOnTrait(s,i,name))
      .map(i => ({name:i.name, locked:!advancementAllowed(actor,i)})).sort(byName);
    return {name, origin:source?.origin ?? "Campaign", tags:tagsForTrait(s,name).join(", "),links};
  }
  const history = game.user.isGM ? (s.traitChangeLog ?? []).slice().reverse().map(entry => ({
    trait:entry.trait, reason:entry.reason, destination:entry.to === "active" ? "Active" : "Legacy",
    date:entry.at ? new Date(entry.at).toLocaleDateString() : ""
  })) : [];
  return {
    managed:managed(actor), stored:s.traitState?.version === 1, history,
    active:active.map(row).sort(byName), legacy:legacy.map(row).sort(byName),
    inCombat:!!game.combat?.started, full:active.length >= 8
  };
}

// A prerequisite skill can affect a power even if the power doesn't
// name this trait. Ask Growth what would change before the GM confirms.
export function affectedEntries(actor, trait, to) {
  const next = previewTraitState({...traitState(actor.system),trait,to,approved:true});
  const after = {items:actor.items,system:{...actor.system,traitState:{version:1,...next}}};
  return [...actor.items].filter(i => advancementAllowed(actor,i) !== advancementAllowed(after,i))
    .map(i => i.name).sort((a,b)=>a.localeCompare(b));
}

function checkAccess(actor) {
  if (!game.user.isGM || !managed(actor)) throw Error("Only the GM can manage campaign traits on a completed character.");
  if (game.combat?.started) throw Error("Trait changes are unavailable during combat.");
}

function checkRequest(actor, action, name) {
  checkAccess(actor);
  const state = traitState(actor.system);
  if (!["add","retire","restore"].includes(action)) throw Error("Unknown trait action.");
  if (action === "add") {
    if (!name || name.length > 60) throw Error("Enter a trait name of up to 60 characters.");
    if (state.active.some(t => same(t,name))) throw Error("This trait is already active.");
    if (state.legacy.some(t => same(t,name))) throw Error("Use Reactivate on the existing Legacy trait.");
  } else if (!state[action === "retire" ? "active" : "legacy"].includes(name)) {
    throw Error("The trait list changed. Reopen the Identity tab.");
  }
  const to = action === "retire" ? "legacy" : "active";
  previewTraitState({...state,trait:name,to,approved:true});
  return to;
}

const busy = new WeakSet();
export async function changeTrait(actor, action, name = "") {
  if (busy.has(actor)) throw Error("Finish the open trait change first.");
  checkAccess(actor);
  if(action==="tags"){
    const choice=await validatedDialog({title:"Approve mechanical tags",label:"Save tags",initial:{tags:tagsForTrait(actor.system,name).join(", ")},content:raw=>'<p>'+esc(name)+'</p><label class="df-field">Tags<input name="tags" value="'+esc(raw.tags)+'"></label><label class="df-field">Reason<input name="reason" value="'+esc(raw.reason)+'"></label>',validate:raw=>{try{const tags=parseTags(raw.tags);if(!String(raw.reason??"").trim())throw Error("Enter the reason for the change.");return validation([],{tags,reason:raw.reason});}catch(error){return validation([issue("tags",error.message)],null);}}});
    if(choice)return setTraitTags(actor,name,choice.tags,choice.reason);
    return;
  }
  const adding = action === "add", retiring = action === "retire";
  const label = adding ? "Add active trait" : retiring ? "Move to Legacy" : "Reactivate";
  const snapshot = JSON.stringify(traitState(actor.system));
  let impact = "";
  if (!adding) {
    const to = checkRequest(actor,action,name);
    const entries = affectedEntries(actor,name,to);
    impact = entries.length ? '<p>Advancement ' + (retiring ? 'pauses' : 'resumes') +
      ' for <b>' + entries.map(esc).join(", ") + '</b>.</p>' : '<p>No learned entries change advancement eligibility.</p>';
  }
  busy.add(actor);
  try {
    const choice = await validatedDialog({
      title:label, label, width:510,
      content:raw => '<p><b>' + esc(actor.name) + '</b></p>' +
        (adding ? '<label class="df-field">Trait name<input name="trait" maxlength="60" value="' + esc(raw.trait) + '"></label><label class="df-field">Approved mechanical tags<input name="tags" value="' + esc(raw.tags) + '" placeholder="natural-weapon, claws"></label>'
          : '<p><b>' + esc(name) + '</b> · ' + (retiring ? 'Active → Legacy' : 'Legacy → Active') + '</p>') +
        impact + (retiring ? '<p>Learned entries keep their Marks and remain usable. This trait no longer qualifies the hero for new entries.</p>' : '') +
        '<label class="df-field">Milestone or downtime reason<textarea name="reason" rows="3" maxlength="500">' + esc(raw.reason) + '</textarea></label>' +
        '<label class="df-check"><input type="checkbox" name="approved" ' + (raw.approved ? "checked" : "") + '> I confirm the hero is eligible and has earned this change.</label>',
      validate:raw => {
        const errors = [];
        const trait = adding ? String(raw.trait ?? "").trim() : name;
        const reason = String(raw.reason ?? "").trim();
        try { checkRequest(actor,action,trait); }
        catch (error) { errors.push(issue(adding ? "trait" : "",error.message)); }
        if (!reason || reason.length > 500) errors.push(issue("reason","Enter a milestone or downtime reason."));
        if (!raw.approved) errors.push(issue("approved","Confirm eligibility to continue."));
        let tags;try{if(adding)tags=parseTags(raw.tags);}catch(error){errors.push(issue("tags",error.message));}
        return validation(errors,{trait,reason,tags});
      }
    });
    if (!choice) return;
    if (snapshot !== JSON.stringify(traitState(actor.system))) throw Error("Traits changed while the dialog was open. Review the new list first.");
    const to = checkRequest(actor,action,choice.trait);
    // Only the engine transition writes state and history.
    return await transitionTrait(actor,choice.trait,to,{reason:choice.reason,approved:true,eligible:true,tags:choice.tags});
  } finally {
    busy.delete(actor);
  }
}
