import {requirementText,registerTraitSources} from "./mechanical-tags.mjs";
import {linkedName} from "./unified-runtime.mjs";
import {isRangedWeapon} from "./targeting.mjs";
import {specializationName} from "./equipment.mjs";
import {advancementAllowed,traitState} from "./next-rules.mjs";
import {applyTheme,genreChoices} from "./themes.mjs";
import {GOAL_SOURCES, GOALS} from "./character-goals.mjs";
import * as E from "./engine.mjs";
import { STATS as attr, PROPS } from "./rules.mjs";
import { BOOKS } from "./catalog-ui.mjs";
import { KINDS as kinds } from "./abilities.mjs";
import { isBasicDefenseName, isGeneralCheck } from "./skill-system.mjs";
import { originTraits, ancestryName, identityKey } from "./identity.mjs";
const e = E.esc;
const books = {
  core: "Core rules",
  ...BOOKS
};
const paths = {
  ancestry: 'M12 21V11 M12 15L5 8 M12 12L19 5 M8 4H3V9 M16 4H21V9 M6 21H18',
  background: 'M3 7H21V20H3Z M8 7V4H16V7 M3 12H21 M10 12V14H14V12',
  originTrait: 'M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9Z',
  view: 'M2 12Q12 -3 22 12Q12 27 2 12Z M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
  skill: 'M12 2 21 12 12 22 3 12Z M12 7v10M8 12h8',
  specialization: 'M12 2v20M2 12h20M5 5l14 14M5 19 19 5M9 3h6M3 9v6M21 9v6M9 21h6',
  ability: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z',
  weapon: 'M3 21l7-7m-5-3 8 8m-2-3 9-9 1-5-5 1-9 9',
  armor: 'M12 2 21 6v5q-1 7-9 11-8-4-9-11V6Z M12 6v11',
  gear: 'M5 20V8h14v12ZM9 8V4h6v4M5 13h14M10 12v3h4v-3',
  mode: 'M2 7h13q5 0 3-4M2 12h18q4 0 1-4M5 17h9q4 0 2 4',
  project: 'M4 21l11-12M9 5l4-3 9 8-4 4ZM2 19l4 3',
  star: 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
  plus: 'M4 12h16M12 4v16',
  check: 'M4 12l5 5L20 6',
  lock: 'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  arrow: 'M7 4l8 8-8 8',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 6 0 0 1 16 0v2Z'
};
const icon = (k, c = '') => '<svg aria-hidden="true" class="' + c + '" viewBox="0 0 24 24"><path d="' + paths[k] + '"/></svg>';
const types = {
  all: 'All',
  skill: 'Skills',
  specialization: 'Specializations',
  ability: 'Powers',
  weapon: 'Weapons',
  armor: 'Armor',
  gear: 'Gear',
  mode: 'Movement',
  project: 'Crafting',
  ancestry: 'Ancestries', background: 'Backgrounds', originTrait: 'Origin Traits'
};
const tones = {
  ancestry:'#86d4b5', background:'#dfbe76', originTrait:'#bda4ee',
  physical: '#eca18b',
  mental: '#c5a8ef',
  control: '#dfbe76',
  defense: '#91beee',
  ability: '#83d6c3',
  armor: '#9cc3ed',
  gear: '#eab782',
  weapon: '#eba392',
  project: '#cca9ea',
  skill: '#8cd3cc',
  specialization: '#e4c182',
  mode: '#a9cced'
};
const cols = {
  ancestry:['Linked traits','Source'], background:['Linked traits','Source'],
  originTrait:['Linked origins','Source'],
  all: ['Category', 'Source', 'Requires'],
  skill: ['Attributes', 'Group', 'Source'],
  specialization: ['Parent skill', 'Grants', 'Requires'],
  ability: ['Governing skill', 'Actions', 'Range', 'Requires'],
  weapon: ['Style', 'Damage', 'Range', 'Price'],
  armor: ['Protection', 'Guard', 'Price'],
  gear: ['Group', 'Use', 'Price'],
  mode: ['Source', 'Requires'],
  project: ['Product', 'Rank', 'Difficulty', 'Materials']
};
const facets = {
  ancestry:['Trait'], background:['Trait'], originTrait:['Ancestry','Background'],
  all: ['Category'],
  skill: ['Attribute', 'Group'],
  specialization: ['Parent skill', 'Grants', 'Attribute', 'Rank needed'],
  ability: ['Governing skill', 'Power type', 'Actions', 'Range', 'Rank needed', 'Attribute', 'Damage'],
  weapon: ['Specialization', 'Style', 'Damage', 'Trait', 'Price'],
  armor: ['Protection', 'Guard', 'Price'],
  gear: ['Group', 'Use', 'Price'],
  mode: [],
  project: ['Product', 'Rank', 'Difficulty', 'Materials']
};
const cmp = new Intl.Collator('en', {
    numeric: true,
    sensitivity: 'base'
  }).compare,
  cap = s => s ? s[0].toUpperCase() + s.slice(1) : '—',
  coins = x => x == null ? '—' : x + 'c';
const originPacks = {ancestries:'ancestry', backgrounds:'background', 'origin-traits':'originTrait'};
const originTypes = new Set(Object.values(originPacks));

// Origin references stay outside the learnable catalog. Keep native UUIDs,
// artwork and permissions; look in visible world Items and other Item packs too.
export async function loadBrowserOrigins(packs, worldItems=globalThis.game?.items??[]) {
  const result=new Map(),known=new Set();
  const add=(doc,location)=>{
    if (!doc?.uuid||!originTypes.has(doc.type)||doc.visible===false)return;
    const system=doc.toObject?.().system??doc.system;
    if (!system)return;
    result.set(doc.uuid,{name:doc.name,type:doc.type,system,img:doc.img??doc.toObject?.().img??"",uuid:doc.uuid,document:doc,location});
  };
  for(const doc of worldItems)add(doc,"World Items");
  await Promise.all(Object.entries(originPacks).map(async ([name,type])=>{
    const pack=packs.get('deedforged.'+name);
    if (!pack||pack.visible===false)return;
    known.add(pack);
    try {
      for(const doc of await pack.getDocuments())if(doc.type===type)add(doc,pack.metadata?.label??types[type]);
    } catch(error) {
      console.warn('Deedforged | Could not load '+name,error);
      globalThis.ui?.notifications?.warn('Unable to load '+types[type]+'. Other categories are still available.');
    }
  }));
  for(const pack of packs.values?.()??[]){
    if(known.has(pack)||pack.visible===false||(pack.documentName??pack.metadata?.type)!=="Item")continue;
    try{
      // Index only the desired item types. Never fetch all unrelated gear.
      const index=pack.getIndex?await pack.getIndex({fields:["type"]}):pack.index;
      if(!index)continue;
      for(const row of index.values?.()??index){
        if(!originTypes.has(row.type))continue;
        if(typeof pack.getDocument==="function")add(await pack.getDocument(row._id??row.id),pack.metadata?.label??"Compendium");
      }
    }catch(error){console.warn("Deedforged | Could not load custom origins",error);}
  }
  registerTraitSources(result.values());
  return [...result.values()].sort((a,b)=>a.type.localeCompare(b.type)||cmp(a.name,b.name)||a.uuid.localeCompare(b.uuid));
}
export function browserEntries(data) {
  const origins = new Map(data.filter(d=>d.uuid && ['ancestry','background'].includes(d.type)).map(d=>[d.uuid,d]));
  const traits = data.filter(d=>d.type==='originTrait');

  return data.map(({
    type: t,
    name: n,
    system: s
  }, id) => {
    if (['ancestry','background','originTrait'].includes(t)) {
      const uuid=data[id].uuid, isTrait=t==='originTrait';
      const related=(isTrait ? (s.originUuids||[]).map(u=>origins.get(u)).filter(Boolean)
        : traits.filter(d=>d.system.originUuids?.includes(uuid))).sort((a,b)=>cmp(a.name,b.name));
      const names=related.map(d=>d.name);
      const source=s.sourceBook || data[id].location || 'Unspecified';
      const v={Category:types[t], Source:source.replace(/, p{1,2}\. .*$/,''), Requires:isTrait?'GM approval':'—',
        Ancestry:related.filter(d=>d.type==='ancestry').map(d=>d.name),
        Background:related.filter(d=>d.type==='background').map(d=>d.name),
        Trait:isTrait?[]:names, [isTrait?'Linked origins':'Linked traits']:names.join(', ') || (s.category==='goal'?GOALS.filter(g=>s.goalIds?.includes(g.id)).map(g=>g.title).join(', '):GOAL_SOURCES[s.category]) || '—'};
      return {t,n,s,id,v,reference:true,related,key:t+':'+uuid,
        search:[n,types[t],source,s.description,s.mechanicalTags,...names].join(' ').toLowerCase()};
    }
    const pre = s.prerequisite || (t === 'specialization' ? s.parent : ''),
      req = Math.max(s.prereqRank || 0, t === 'specialization' && pre===s.parent ? 2 : 0),
      gm = ['mode', 'project'].includes(t);
    const item = data[id];
    // A prerequisite unlocks the entry. The governing skill supplies the dice.
    const power = t === 'ability' && s.kind !== 'bond';
    const weaponSpec = E.isWeaponSpecialization(item);
    const tags = (s.tags || '').split(/[,\s]+/).filter(Boolean),
      a = s.attributes || '',
      phys = /MIG|AGI|END/.test(a),
      mental = /REA|AWA|PRE/.test(a);
    const values = {
      Category: types[t],
      Source: books[s.sourceBook] || books.core,
      Attributes: a || '—',
      Attribute: a.split(/[ /,]+/).filter(Boolean).map(k => attr[k] || k),
      Group: t === 'gear' ? /potion|antidote|herbal|medical|medkit|medicine|bandage/i.test(n + s.tags) ? 'Healing & care' : /tool|kit|instrument|suppl|materials/i.test(n + s.tags) ? 'Tools & materials' : 'General gear' : phys && mental ? 'Flexible' : mental ? 'Mental' : 'Physical',
      'Governing skill': power ? linkedName(item,E.abilitySkillMap) || 'GM assignment needed' : '—',
      Grants: t === 'specialization' ? weaponSpec ? 'Weapon Points' : 'Specialization Points' : '—',
      Specialization: t === 'weapon' ? specializationName(item) || '—' : '—',
      'Power type': kinds[s.kind] || 'Other',
      Actions: s.reaction || s.kind === 'defense' ? 'Reaction' : s.cost ?? '—',
      Range: s.self ? 'Self' : tags.includes('weapon-range') ? 'Weapon' : s.baseRange == null ? '—' : (power ? E.abilityRange(item) : s.baseRange) + ' ft',
      'Parent skill': s.parent || '—',
      'Rank needed': pre ? 'Rank ' + req : 'None',
      Requires: [t==='specialization' && pre!==s.parent ? s.parent+' · 2' : '',pre?pre+' · '+req:gm?'GM approval':'',requirementText(item)!=='Universal'?requirementText(item):''].filter(Boolean).join(' · ') || '—',
      Style: isRangedWeapon(item) ? 'Ranged' : n === 'Unarmed' ? 'Unarmed' : 'Melee',
      Damage: cap(s.damageType),
      Trait: tags,
      Price: coins(s.price),
      Protection: tags.includes('shield') ? 'Shield' : cap(s.tags),
      Guard: s.guard ?? '—',
      Use: cap(s.itemUse || 'standard'),
      Product: types[s.projectType] || s.projectType,
      Rank: s.recipeRank ?? 0,
      Difficulty: 'CR ' + s.recipeCR,
      Materials: coins(s.materialCost)
    };
    const search = [n, values.Specialization, t==='weapon' && s.thrownRange ? 'Thrown Weapons' : '',
      power ? values['Power type'] : '', weaponSpec ? 'WP' : '',  requirementText(item), s.mechanicalTags, s.description, s.tags, t==="weapon"?s.skill:s.gearSkill, s.masterySkill, s.parent, s.damageType, s.sourceBook, values.Source, values.Attribute, ...cols[t].map(k => values[k]), types[t]].join(' ').toLowerCase();
    return {
      t,
      n,
      s,
      id,
      pre,
      req,
      gm,
      v: values,
      search,
      key: t + ":" + s.key
    };
  });
}
const norm = name => String(name ?? "").trim().toLowerCase();
const unique = x => x.t === "skill" || x.t === "specialization";

// Keep the browser preview in sync with the same rules used at final review.
export function actorState(actor, entries) {
  const names = new Set([...actor.items].map(i => i.type + ":" + norm(i.name)));
  const reserved = new Set(entries.filter(unique).map(x=>norm(x.n)));
  const owned = new Set(entries.filter(x => names.has(x.t + ":" + norm(x.n))).map(x => x.id));
  const identity={ancestry:identityKey(ancestryName(actor.system)),background:identityKey(actor.system?.background)};
  const chosen=new Set(originTraits(actor.system).map(r=>identityKey(r.name)));
  for(const x of entries) if(x.reference && (x.t==='originTrait'?chosen.has(identityKey(x.n)):identity[x.t]===identityKey(x.n))) owned.add(x.id);
  const legacy=new Set(traitState(actor.system).legacy.map(identityKey));
  const campaign=actor.system?.starterChosen || (actor.system?.traitState?.version===1 && !actor.system?.starterDraft?.originSaved);
  function issue(x) {
    if (x.reference) {
      if(x.t!=='originTrait'||owned.has(x.id))return '';
      if(legacy.has(identityKey(x.n)))return 'Legacy trait · Ask the GM to reactivate it in Identity.';
      if(campaign && chosen.size>=8)return "All eight active trait slots are filled.";
      if(!campaign && chosen.size>=4)return 'All four trait slots are filled.';
      if(x.s.category==='universal')return '';
      if(x.s.category==='goal')return x.s.goalIds?.includes(actor.system?.personalGoal?.id)?'':'Requires matching personal goal.';
      if(!x.related.length)return 'No linked origin available. Check with your GM.';
      if(!x.related.some(d=>identity[d.type]===identityKey(d.name)))return 'No linked origin matches this character.';
      return '';
    }
    // Use plain catalog data here. An owned Item can retain Legacy access,
    // but that does not qualify a character to learn another copy.
    try {
      const reason=E.acquisitionIssue(actor,{type:x.t,name:x.n,system:x.s});
      if(reason)return reason;
    } catch (error) {
      return error.message || "Check prerequisites with the GM.";
    }
    if (x.t === "ability" && (owned.has(x.id) || reserved.has(norm(x.n)) || isGeneralCheck(x.n) || isBasicDefenseName(x.n))) return "Choose a distinct variant name in the review dialog.";
    return "";
  }
  return {
    owned,
    issue,
    legacy
  };
}

// Each window has its own controls and filters. Only bookmarks persist.
export function mountBrowser(root, actor, data, initial) {
  const $ = id => root.getElementById(id),
    entries = browserEntries(data);
  let tab = "all",
    book = "",
    genre = "",
    hide = false,
    eligible = false,
    starOnly = false,
    sort = "Name",
    dir = 1;
  let selected = {},
    expanded = null,
    stars = new Set(),
    busy = false;
  let {
    owned,
    issue, legacy
  } = actorState(actor, entries);
  const storeKey = "deedforged.browser." + game.world.id + "." + game.user.id;
  try {
    const saved = new Set(JSON.parse(localStorage.getItem(storeKey) || "[]"));
    stars = new Set(entries.filter(x => saved.has(x.key)).map(x => x.id));
  } catch {/* Storage may be disabled. */}
  const setting = game.settings.get(E.ID, "genre");
  const settings=genreChoices();
  if (Object.hasOwn(settings,setting) && setting!=="mixed") genre=setting;
  const scope = () => entries.filter(x => tab === "all" || tab === x.t);
  function matching() {
    const words = $('query').value.trim().toLowerCase().split(/\s+/);
    const items = scope().filter(x => (!book || x.v.Source === book) && (!genre || !Object.hasOwn(settings,x.s.sourceBook) || x.s.sourceBook==='mixed' || x.s.sourceBook === genre) && (!hide || !owned.has(x.id)) && (!eligible || !issue(x) && !(unique(x) && owned.has(x.id))) && (!starOnly || stars.has(x.id)) && words.every(w => x.search.includes(w)) && Object.entries(selected).every(([k, opts]) => !opts.length || opts.some(o => [x.v[k]].flat().map(String).includes(o))));
    const value = x => sort === 'Name' ? x.n : x.v[sort];
    return items.sort((a, b) => dir * cmp(value(a), value(b)) || cmp(a.n, b.n));
  }
  const opt = (v, label, current) => '<option value="' + e(v) + '" ' + (String(v) === String(current) ? 'selected' : '') + '>' + e(label) + '</option>';
  const check = (id, label, on) => '<label class="opt"><input type="checkbox" id="' + id + '" ' + (on ? 'checked' : '') + '>' + label + '</label>';
  function filters() {
    const group = scope();
    $('filters').innerHTML = '<div class="pair"><h2>Filters</h2><button class="link" data-reset>Clear all</button><button id="closeFilter" data-close>Done</button></div><details open><summary>Library</summary><label>Genre<select id="genre">' + Object.entries({
      '': 'All genres',
      ...Object.fromEntries(Object.entries(settings).filter(([id])=>id!=="mixed").map(([id,name])=>[id,name+" + common"]))
    }).map(([v, n]) => opt(v, n, genre)).join('') + '</select></label><label>Sourcebook<select id="book">' + opt('', 'All sourcebooks', book) + [...new Set(entries.map(x => x.v.Source))].sort(cmp).map(b => opt(b, b, book)).join('') + '</select></label>' + check('hide', 'Hide owned entries', hide) + check('eligible', 'Eligible only', eligible) + '</details>' + facets[tab].map((k, i) => {
      const counts = new Map();
      for (const x of group) for (const v of [x.v[k]].flat()) if (v !== undefined && v !== '—') counts.set(String(v), (counts.get(String(v)) || 0) + 1);
      return '<details ' + (i === 0 ? 'open' : '') + '><summary>' + e(k) + '</summary>' + [...counts].sort(([a], [b]) => cmp(a, b)).map(([v, c]) => '<label class="opt"><input type="checkbox" data-key="' + e(k) + '" value="' + e(v) + '" ' + (selected[k]?.includes(v) ? 'checked' : '') + '>' + e(v) + '<small>' + c + '</small></label>').join('') + '</details>';
    }).join('');
  }
  function detail(x) {
    const s = x.s,
      why = issue(x),
      has = owned.has(x.id);
    if (x.reference) {
      const related=x.related.map(d=>'<button class="link" data-reference="'+e(d.uuid)+'">'+e(d.name)+'</button>').join(' · ');
      const status=x.t==='originTrait' && legacy.has(identityKey(x.n))?'Legacy trait · Ask the GM to reactivate it in Identity.':has?'Selected in Identity':why || (x.t==='originTrait'?'Matching origin · GM approval required':'Reference only');
      const img=data[x.id].img;
      const route=img&&(/^(?:https?:|\/)/i.test(img)?img:foundry.utils.getRoute(img));
      return '<div class="line"><h3 class="gold">'+e(x.n)+'</h3><small>'+e(s.sourceBook || data[x.id].location || "")+'</small></div>'+
        '<div class="origin-summary">'+(route?'<img class="origin-icon" alt="" src="'+e(route)+'">':'')+'<p class="origin-copy">'+e(s.description)+'</p></div>'+
        (related?'<p>'+(x.t==='originTrait'?'Linked origins':'Linked traits')+' · '+related+'</p>':'')+
        '<div class="line"><span class="'+(has?'teal':'gold')+'">'+e(status)+'</span>'+
        '<button class="btn" data-reference="'+e(data[x.id].uuid)+'">Open Item</button></div>'+
        '<small class="muted">Record your choices in Identity on the character sheet.</small>';
    }
    const item=data[x.id], power=x.t==="ability" && s.kind!=="bond";
    const spec=x.v.Grants==="Weapon Points";
    const learned=has && actor.items.find(i=>i.type===x.t && norm(i.name)===norm(x.n));
    const paused=learned && ["ability","skill","specialization"].includes(x.t) && !advancementAllowed(actor,learned);
    const fields = {
      Source: x.v.Source,
      ...Object.fromEntries(cols[x.t].map(k => [k, x.v[k]])),
      Attributes: ["gear","armor","mode"].includes(x.t)?null:s.attributes,
      Skill: x.t==="weapon" ? (isRangedWeapon(item) ? "Ranged Combat" : "Melee Combat") : s.gearSkill,
      Mastery: x.t==="weapon"?x.v.Specialization:s.masterySkill,
      'Power type': power ? x.v['Power type'] : null,
      'Weapon Points': x.t==="weapon" ? E.weaponPoints(actor,item)+" WP · "+(E.weaponEffectProperties(item)||"No adjustable effects") : null,
      'Thrown attack': x.t==="weapon" && s.thrownRange ? "Ranged Combat · Thrown Weapons · "+E.weaponPoints(actor,item,true)+" WP" : null,
      'Training': spec ? "Roll "+s.parent+". Each rank grants 1 reusable WP instead of extra dice." : null,
      'Allocation': power ? E.characterTechnique(actor,item) ? "AP for effects and WP for Harm share the higher rank limit." : "Ability Points refresh each use." : null,
      'Advancement': paused ? "Paused · Check active traits in Identity" : null,
      Damage: cap(s.damageType),
      Traits: s.tags,
      'Thrown range': s.thrownRange ? s.thrownRange + ' ft' : '',
      'Required trait': ['ability','specialization','attributeTalent'].includes(x.t) ? requirementText({type:x.t,system:s}) : null,
      Properties: power ? [...E.effectiveAllowed({...item,system:{...s,allowed:s.allowed||''},parent:actor})].map(k=>PROPS[k]||k).join(", ") : null,
      Hours: x.t==="project"?s.workHours:null,
      Goal: x.t==="project"?s.recipeGoal:null,
      Uses: s.itemMaxUses || null,
      Requires: x.v.Requires
    };
    return '<div class="line"><h3 class="gold">' + e(x.n) + '</h3><small>' + types[x.t] + '</small></div><p>' + e(s.description || 'No additional description in the catalog.') + '</p><div class="facts">' + Object.entries(fields).filter(([k, v]) => v != null && v !== '' && v !== '—').map(([k, v]) => '<span>' + k + '<b>' + e(v) + '</b></span>').join('') + '</div><div class="line">' + (has && unique(x) ? '<span class="teal">Already learned</span>' : (why ? '<span class="gold">' + e(why) + '</span>' : '') + '<button class="btn primary" data-add="' + x.id + '">' + (has && x.t === "ability" ? "Review variant" : why ? "Review options" : has ? "Add another" : "Review &amp; add") + '</button>') + '</div>';
  }
  function row(x, i) {
    const open = expanded === x.id,
      has = owned.has(x.id),
      why = issue(x),
      action = x.reference ? 'Show origin details' : has ? 'On character sheet. Show details' : why || 'Review and add',
      c = cols[tab];
    return '<tr class="item ' + (i % 2 ? 'alt ' : '') + (open ? 'open' : '') + '" data-row="' + x.id + '"><td><button class="name" aria-expanded="' + open + '">' + icon('arrow', 'arrow') + '<span class="glyph" style="--tone:' + (tones[x.t === 'ability' ? x.s.kind : x.t] || tones[x.t]) + '">' + icon(x.t) + '</span>' + e(x.n) + '</button></td>' + c.map((k, j) => '<td class="' + (j === 0 ? '' : j === 1 ? 'secondary' : 'optional') + (k === 'Requires' && why ? ' gold' : '') + '">' + e(x.v[k]) + '</td>').join('') + '<td><button class="star ' + (stars.has(x.id) ? 'active' : '') + '" data-star="' + x.id + '" title="Bookmark ' + e(x.n) + '" aria-pressed="' + stars.has(x.id) + '">' + icon('star') + '</button></td><td><button class="square ' + (!has && why ? 'locked' : '') + '" data-act="' + x.id + '" title="' + e(action) + '" aria-label="' + e(action + ' ' + x.n) + '">' + icon(has ? 'check' : why ? 'lock' : x.reference ? 'view' : 'plus') + '</button></td></tr>' + (open ? '<tr><td class="detail" colspan="' + (c.length + 3) + '">' + detail(x) + '</td></tr>' : '');
  }
  function render(top = true) {
    ({
      owned,
      issue, legacy
    } = actorState(actor, entries));
    const rows = matching(),
      list = $('list'),
      y = list.scrollTop;
    $('character').innerHTML = icon("user", "gold") + "<b>" + e(actor.name) + "</b>";
    $('stars').innerHTML = icon('star') + ' ' + stars.size;
    $('stars').className = 'btn star ' + (starOnly ? 'active' : '');
    $('stars').setAttribute('aria-pressed', starOnly);
    const chips = [...Object.entries(selected).flatMap(([k, a]) => a.map(v => [k, v])), ...[[book, 'book'], [genre, 'genre'], [hide && 'Unowned', 'hide'], [eligible && 'Eligible', 'eligible'], [starOnly && 'Bookmarks', 'stars']].filter(([v]) => v).map(([v, k]) => [k, v])];
    $('summary').innerHTML = '<b>' + rows.length + '</b><span class="muted">of ' + scope().length + ' ' + (tab === 'all' ? 'entries' : types[tab].toLowerCase()) + '</span>' + chips.map(([k, v]) => '<button class="chip" data-chip="' + e(k) + '" data-value="' + e(v) + '">' + e(v) + ' ×</button>').join('') + '<span class="spacer"></span><small class="hint">' + (['ancestry','background','originTrait'].includes(tab) ? 'Select a name for details' : '+ Review &nbsp; · &nbsp; ' + icon('lock') + ' Requirement') + '</small>';
    list.innerHTML = rows.length ? '<table><thead><tr>' + ['Name', ...cols[tab]].map((k, j) => '<th class="' + (j <= 1 ? '' : j === 2 ? 'secondary' : 'optional') + '" aria-sort="' + (k === sort ? dir > 0 ? 'ascending' : 'descending' : 'none') + '"><button data-sort="' + k + '" class="' + (k === sort ? 'gold' : '') + '">' + k + (k === sort ? dir > 0 ? ' ↑' : ' ↓' : '') + '</button></th>').join('') + '<th colspan="2">Options</th></tr></thead><tbody>' + rows.map(row).join('') + '</tbody></table>' : '<div class="empty"><h2>' + (starOnly && !stars.size ? 'No bookmarks yet' : 'No matching entries') + '</h2><button class="btn" data-reset>Clear filters and search</button></div>';
    list.scrollTop = top ? 0 : y;
  }
  function category(k) {
    tab = k;
    selected = {};
    expanded = null;
    sort = 'Name';
    dir = 1;
    $('tabs').innerHTML = Object.entries(types).map(([t, n]) => '<button data-tab="' + t + '" aria-pressed="' + (t === tab) + '">' + n + '</button>').join('');
    filters();
    $('filters').scrollTop = 0;
    render();
  }
  async function review(id) {
    if (busy || entries[id]?.reference) return;
    busy = true;
    $("app").setAttribute("aria-busy", "true");
    try {
      const item = await E.reviewCatalogItem(actor, data[id]);
      if (item) ui.notifications.info(E.esc(item.name) + " added to " + E.esc(actor.name) + ".");
    } catch (error) {
      E.warn(error);
    } finally {
      busy = false;
      $("app").removeAttribute("aria-busy");
      if (root.host.isConnected) render(false);
    }
  }
  root.addEventListener("click", ev => {
    const b = ev.target.closest('button'),
      d = b?.dataset || {},
      tr = ev.target.closest('[data-row]');
    if (d.reference) {
      const ref=data.find(item=>item.uuid===d.reference);
      if(ref?.document)Promise.resolve(ref.document.sheet.render({force:true})).catch(error=>E.warn(error));
      return;
    }
    if (d.tab) {
      category(d.tab);
      return;
    }
    if (b?.id === 'filterBtn' || 'close' in d) {
      $('filters').classList.toggle('show');
      return;
    }
    if ('reset' in d) {
      book = genre = $('query').value = '';
      hide = eligible = starOnly = false;
      category(tab);
      return;
    }
    if (d.sort) {
      dir = sort === d.sort ? -dir : 1;
      sort = d.sort;
      render();
      return;
    }
    if ("add" in d) {
      return review(+d.add);
    }
    if (d.chip) {
      const k = d.chip;
      if (k === 'book') book = '';else if (k === 'genre') genre = '';else if (k === 'stars') starOnly = false;else if (k === 'hide') hide = false;else if (k === 'eligible') eligible = false;else selected[k] = selected[k].filter(v => v !== d.value);
      filters();
      render();
      return;
    }
    if (b?.id === 'stars') {
      starOnly = !starOnly;
      if (starOnly) {
        book = genre = $('query').value = '';
        hide = eligible = false;
        category('all');
      } else render();
      return;
    }
    if ("star" in d) {
      const id = +d.star;
      stars.has(id) ? stars.delete(id) : stars.add(id);
      try {
        localStorage.setItem(storeKey, JSON.stringify([...stars].map(i => entries[i].key)));
      } catch {
        ui.notifications.warn("Bookmarks are only available in this window.");
      }
      render(false);
      return;
    }
    if (tr) {
      const id = +tr.dataset.row;
      if ('act' in d && !entries[id].reference && !owned.has(id) && !issue(entries[id])) {
        return review(id);
      }
      expanded = expanded === id ? null : id;
      render(false);
      if (expanded != null) {
        const panel = $('list').querySelector('.detail');
        if (panel.getBoundingClientRect().bottom > $('list').getBoundingClientRect().bottom) panel.scrollIntoView({
          block: 'nearest'
        });
      }
    }
  });
  root.addEventListener('change', ev => {
    const el = ev.target,
      k = el.dataset.key;
    if (k) {
      const a = selected[k] || [];
      selected[k] = el.checked ? [...a, el.value] : a.filter(v => v !== el.value);
    } else if (el.id === 'book') book = el.value;else if (el.id === 'genre') genre = el.value;else if (el.id === 'eligible') eligible = el.checked;else if (el.id === 'hide') hide = el.checked;else return;
    render();
  });
  $('query').oninput = () => render();
  root.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if ($("filters").classList.contains("show")) {
        event.stopPropagation();
        $("filters").classList.remove("show");
      }
      return;
    }
    if (event.target.matches("input,select")) event.stopPropagation();else if (event.key === "/" && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      event.stopPropagation();
      $("query").focus();
    }
  });
  $('searchLabel').insertAdjacentHTML('afterbegin', icon('search'));
  category(Object.hasOwn(types, initial) ? initial : "all");
  return () => render(false);
}
export async function openCompendiumBrowser(actor, requested = []) {
  E.owned(actor);
  await E.loadCatalog();
  const api = foundry.applications.api;
  class CompendiumBrowser extends api.ApplicationV2 {
    static DEFAULT_OPTIONS = {
      classes: ["df-compendium-window"],
      window: {
        title: "Deedforged • Learn / Equip",
        resizable: true
      },
      position: {
        width: 1120,
        height: 740
      }
    };
    async _renderHTML() {
      const host = document.createElement("div");
      host.style.cssText = "flex:1 1 0;min-height:0;min-width:0;height:100%;width:100%";
      applyTheme(host);
      // Isolate styles and IDs from the Foundry theme and other actor windows.
      const root = host.attachShadow({
        mode: "open"
      });
      const base = "systems/deedforged/";
      const [html, css] = await Promise.all([
        foundry.applications.handlebars.renderTemplate(base + "templates/compendium-browser.hbs", {}),
        fetch(foundry.utils.getRoute(base + "styles/compendium-browser.css"))
      ]);
      if (!css.ok) throw Error("Cannot load compendium browser styles (" + css.status + ")");
      const style = document.createElement("style");
      style.textContent = await css.text();
      root.innerHTML = html;
      root.prepend(style);
      this.refreshResults = mountBrowser(root, actor, [...E.catalog, ...await loadBrowserOrigins(game.packs)], requested[0]);
      return host;
    }
    _replaceHTML(host, content) {
      content.style.cssText += ";padding:0;overflow:hidden;min-height:0";
      content.textContent = "";
      content.append(host);
    }
    async _onFirstRender(context, options) {
      await super._onFirstRender(context, options);
      this.listeners = ["createItem", "updateItem", "deleteItem"].map(name => [name, Hooks.on(name, item => {
        if (item.parent === actor) this.refreshResults?.();
      })]);
      this.listeners.push(["updateActor", Hooks.on("updateActor", updated => {
        if (updated === actor) this.refreshResults?.();
      })]);
    }
    async _onClose(options) {
      for (const [name, id] of this.listeners ?? []) Hooks.off(name, id);
      await super._onClose(options);
    }
  }
  const app = new CompendiumBrowser();
  return app.render({
    force: true,
    position: {
      width: Math.min(1120, window.innerWidth - 24),
      height: Math.min(740, window.innerHeight - 36)
    }
  });
}
