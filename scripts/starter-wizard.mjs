import {itemTraitAccess,requirementText} from "./mechanical-tags.mjs";
import {poolRows} from "./starter-pools.mjs";
import {applyTheme} from "./themes.mjs";
import {quoteCart, reviewKey, settings as sepSettings} from "./sep-wizard-adapter.mjs";
import {GOALS, GOAL_SOURCES, makeGoal} from "./character-goals.mjs";
import * as E from "./engine.mjs";
import * as SK from "./skill-system.mjs";
import * as SB from "./starter-builder.mjs";
import * as I from "./identity.mjs";
import { loadBrowserOrigins } from "./compendium-browser.mjs";
import { designPower, identityFor } from "./starter-plan.mjs";
const route = path => E.esc(/^(?:https?:|\/)/i.test(path) ? path : foundry.utils.getRoute(path));
function wizardRows(origins,genre) {
  const names = new Map(origins.map(x => [x.uuid, x.name]));
  // Character identity is free text. Same-name reference copies share their links, but remain independent documents in the browser.
  const originRows=new Map();
  for(const origin of origins){
    const key=origin.type+':'+I.identityKey(origin.name),old=originRows.get(key);
    if(!old)originRows.set(key,{...origin,system:{...origin.system,originUuids:[...(origin.system.originUuids??[])]}});
    else old.system.originUuids=[...new Set([...old.system.originUuids,...(origin.system.originUuids??[])])];
  }
  const stock = [...E.catalog.filter(x=>x.type==='ability'),...E.themedEquipment.filter(x=>x.system.gearGenre===genre)].filter(x => ['weapon', 'armor', 'gear', 'ability'].includes(x.type) && !(x.type === 'ability' && (SK.isGeneralCheck(x.name) || SK.isBasicDefenseName(x.name))));
  return [...originRows.values(), ...E.broadSkills(), ...stock].map(({
    name,
    type,
    system: s,
    img
  }) => ({
    n: name,
    t: type,
    d: s.description || '',
    k: s.kind,
    p: s.prerequisite,
    r: s.prereqRank,
    o: s.originTrait, traitRequirements:s.traitRequirements, mechanicalTags:s.mechanicalTags,
    img: img ? route(img) : '',
    attr: s.attributes,
    key: type + ':' + s.key,
    price: s.price, sep: s.sepCost, starter: s.starterEligible, limit: s.starterLimit, gearCategory:s.gearCategory, gearKey:s.key, tags:s.tags,
    category: s.category, goalIds: s.goalIds || [], links: (s.originUuids || []).map(id => names.get(id)).filter(Boolean)
  })).sort((a, b) => a.n.localeCompare(b.n));
}
function mount(root, actor, art, origins, app) {
  // Outside the shadow root, Foundry sees the window host instead of the
  // focused input. Keep typing here so Space doesn't also pause the game.
  // Leave the browser's normal editing behavior and Foundry's Escape intact.
  function keepFieldKeysLocal(event) {
    if (event.key === "Escape") return;
    if (event.target.matches("input, textarea, select") || event.target.isContentEditable) {
      event.stopPropagation();
    }
  }
  root.addEventListener("keydown", keepFieldKeysLocal);
  root.addEventListener("keyup", keepFieldKeysLocal);

  const $ = s => root.querySelector(s),
    esc = x => String(x ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'),
    steps = ['Identity', 'Ancestry', 'Appearance', 'Background', 'Goals & traits', 'Skills', 'Powers', 'Equipment', 'Review'],
    titles = ['Who is your hero?', 'Choose an ancestry', 'Choose a portrait', 'What did you do before?', 'Choose a personal goal and four traits', 'Choose five skills', 'Choose three powers', 'Choose starting equipment', 'Review your hero'],
    tips = ['Start with a name and a short idea. You can change both later.', 'Your ancestry sets your starting language. Human is the default.', 'Choose a portrait or browse your files. Appearance has no effect on your abilities.', 'Pick a former occupation or leave it open. You can still learn any skill.', 'Set a long-term campaign goal, then choose four traits from any combination of the four sources.', 'Pick the broad skills you want your hero to be good at.', 'Browse the library or design a custom power.', 'Spend Starting Equipment Points on practical gear. Unused SEP convert to coins; use coins for other items.', 'Select Edit to revisit any choice. Your draft stays on this device.'],
    stats = ['Might', 'Agility', 'Endurance', 'Reason', 'Awareness', 'Presence'],
    attrs = ['Physical strength', 'Speed and coordination', 'Stamina and toughness', 'Analysis and invention', 'Noticing your surroundings', 'Influence and expression'],
    types = ['', 'ancestry', '', 'background', 'originTrait', 'skill', 'ability'],
    storeKey = JSON.stringify(["deedforged.starter.v1", game.world.id, game.user.id, actor.uuid]);
  const tiers = SK.START_TIERS;
  const rules = SB.starterRules({});
  const portraits = art.map(x => [x.name, route(x.img)]);
  const artLabels = art.map(x => x.ancestry);
  const sepConfig=sepSettings(actor),rows=wizardRows(origins,sepConfig.genre);
  function fresh() {
    const old = actor.img && !actor.img.includes('mystery-man') ? actor.img : '';
    const ancestry = I.ancestryName(actor.system);
    const first = art.findIndex(x => x.ancestry === ancestry);
    const traits = I.originTraits(actor.system);
    const custom = traits.filter(t => !rows.some(r => r.t === 'originTrait' && r.n === t.name)).map(t => ({
      t: 'originTrait',
      n: t.name,
      links: [t.origin], category: t.source, goalId: actor.system.personalGoal?.id,
      d: 'From the character sheet',
      custom: true
    }));
    return {
      name: actor.name,
      concept: '',
      pic: old ? -1 : Math.max(0, first),
      manualPic: !!old,
      upload: old,
      ancestry,
      background: actor.system.background || '',
      traits: traits.map(x => x.name), goal: actor.system.personalGoal?.id ? actor.system.personalGoal : null, traitSources: Object.fromEntries(traits.map(t=>[t.name,t.source])), requireIdentity: true,
      stat: '',
      skills: [],
      powers: [],
      cart: {},
      budget: sepConfig.budget,
      custom,
      bonus: {},
      step: 0,
      seen: 0
    };
  }
  // A draft belongs to this player, world and actor. Only the final review
  // writes to Foundry. A campaign change therefore applies to unfinished drafts.
  let h = fresh(),
    query = '',
    filter = '',
    eligible = true,
    page = 0,
    notice,
    adding = false,
    busy = false;
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey));
    if (saved) h = saved;
  } catch {}
  // An old wishlist was never permission to spend coins. Keep it visible
  // as a reminder while the player decides which items to buy.
  h.budget = sepConfig.budget;
  h.requireIdentity = true; h.traitSources ??= {}; h.goal ??= null; if(h.step>4&&(!h.goal||h.traits.length!==4))h.step=4;
  h.cart ??= {};
  if (h.gear?.length && h.step === 8) h.step = 7;
  function bill() {
    try {
      return {...quoteCart(h.cart, E.themedEquipment, sepConfig), error: ""};
    } catch (error) {
      // A reduced budget can invalidate a saved cart. Keep the sell buttons
      // working so the player can repair it without starting over.
      return {error: error.message};
    }
  }
  function balance(q) {
    return q.error ? "Review equipment" : q.spendable + " SEP available or " + q.coins + " coins after conversion";
  }
  // Compare checkout to what the player actually saw on Review.
  let sepReview;
  function receipt() {
    const q = bill();
    sepReview = q.error ? null : reviewKey(q);
    if (q.error) return q.error;
    return [...q.lines.map(x => x.quantity + " × " + x.item.name + " · " + x.cost + (x.mode === "sep" ? " SEP" : " coins")),
      q.spent + " of " + q.budget + " SEP spent on gear",
      q.remaining + " SEP × " + q.rate + " coins − " + q.cashSpent + " coins spent = " + q.coins + " coins left"
    ].join("\n");
  }
  // An allocation made at a different rank has a different point budget.
  if (!tiers[h.tier] || tiers[h.tier].name !== rules.lockedTier) h.allocations = [];
  h.allocations = h.allocations || [];
  h.tier = tiers.findIndex(t => t.name === rules.lockedTier);
  h.one = rules.oneShot;
  if (h.tier) h.stat = '';
  if (!h.tier && !h.stat && h.step > 5) h.step = 5;
  if (!h.one) h.bonus = {};
  if (!portraits[h.pic] && !(h.pic === -1 && h.upload)) h.pic = 0;
  const by = (t, n) => rows.find(r => r.t === t && r.n === n),
    portrait = () => h.pic === -1 ? route(h.upload) : portraits[h.pic][1],
    cardImg = r => r.img ? '<img alt="" src="' + r.img + '">' : '',
    group = () => ({
      4: 'traits',
      5: 'skills',
      6: 'powers'
    })[h.step],
    source = () => [h.ancestry, h.background],
    tier = () => tiers[h.tier],
    total = () => Object.values(h.bonus).reduce((a, b) => a + b, 0),
    findPower = n => by('ability', n) || h.custom.find(x => x.t === 'ability' && x.n === n),
    findTrait = n => by('originTrait', n) || h.custom.find(x => x.t === 'originTrait' && x.n === n);
  function traitSources(r){
    if(!r)return [];
    if(r.category==='universal')return ['universal'];
    if(r.category==='goal')return h.goal?.id&&(r.goalIds?.includes(h.goal.id)||r.goalId===h.goal.id)?['goal']:[];
    return ['ancestry','background'].filter(key=>h[key]&&r.links?.some(n=>I.identityKey(n)===I.identityKey(h[key])));
  }
  const traitLabel=r=>traitSources(r).map(k=>GOAL_SOURCES[k]).join(' / ') || (r?.category==='goal'?'Personal Goal':r?.links?.join(' or ')||'Unlinked trait');
  // Powers still check normal skill prerequisites as well as selected traits.
  function reason(r) {
    if (!r) return 'Missing entry';
    if (r.t === 'originTrait') return traitSources(r).length ? '' : 'Needs ' + (r.category==='goal' ? 'matching personal goal' : r.links.join(' or '));
    if (r.t !== 'ability') return '';
    try{
      const identity=identityFor(h,origins),item={type:r.t,system:{key:r.key?.split(':').slice(1).join(':'),originTrait:r.o,traitRequirements:r.traitRequirements}};
      if(!itemTraitAccess(identity,item).learn)return 'Requires '+requirementText(item);
    }catch(error){return error.message;}
    if (r.k === 'bond' && h.powers.some(n => n !== r.n && findPower(n)?.k === 'bond')) return 'Only one bond';
    if (r.p) {
      const rank = h.skills.includes(r.p) ? tier().rank : by('skill', r.p) ? 0 : -1;
      if (rank < (r.r || 0)) return 'Requires ' + r.p + ' at rank ' + (r.r || 0);
    }
    return '';
  }
  // Going back is always safe. Before moving forward, flag any choices that
  // no longer work after an earlier edit. Keep the choices visible for repair.
  function issue(i) {
    if (i === 7) return bill().error;
    if (i === 0 && !h.name.trim()) return 'Give your hero a name to continue.';
    if (i === 5 && h.skills.some(n => !by('skill', n))) return 'Replace unavailable skills.';
    if(i===4 && !makeGoal(h.goal?.id,h.goal?.title,h.goal?.description))return 'Choose a long-term personal goal.';
    if(i===4 && h.traits.length!==4)return 'Choose four distinct traits.';
    if (i === 4 && h.traits.some(n => reason(findTrait(n)))) return 'Remove the highlighted traits or change your origin.';
    if (i === 5 && !h.tier && !h.stat) return 'Choose one trained attribute.';
    if (i === 5 && h.skills.length !== 5) return 'Choose ' + (5 - h.skills.length) + ' more skill' + (h.skills.length === 4 ? '' : 's') + '.';
    if (i === 6 && h.powers.some(n => reason(findPower(n)))) return 'Review the highlighted powers after your changes.';
    if (i === 6 && h.powers.length !== 3) return 'Choose ' + (3 - h.powers.length) + ' more power' + (h.powers.length === 2 ? '' : 's') + '.';
    return '';
  }
  function tell(s) {
    clearTimeout(notice);
    $('#toast').textContent = s;
    notice = setTimeout(() => $('#toast').textContent = '', 2900);
  }
  function save() {
    try {
      localStorage.setItem(storeKey, JSON.stringify(h));
      $('#save').textContent = '✓ Draft saved locally';
    } catch {
      $('#save').textContent = 'Session only';
    }
  }
  function btn(a, label, v = '', cls = 'btn', disabled = false) {
    return '<button type="button" class="' + cls + '" data-a="' + a + '" data-v="' + esc(v) + '" ' + (disabled ? 'disabled' : '') + '>' + label + '</button>';
  }
  function field(id, label, value = '', placeholder = '', max = 60) {
    return '<label class="field">' + label + '<input id="' + id + '" maxlength="' + max + '" value="' + esc(value) + '" placeholder="' + esc(placeholder) + '"></label>';
  }
  function meter(n, m) {
    return '<div class="meter"><i style="width:' + 100 * n / m + '%"></i></div>';
  }
  function nav() {
    $('nav').innerHTML = '<div class="eyebrow">Your journey</div>' + meter(h.step + 1, steps.length) + steps.map((s, i) => btn('go', '<span>' + (i !== h.step && i < h.seen && !issue(i) ? '✓' : i + 1) + '</span>' + s, i, i === h.step ? 'current' : i < h.seen && !issue(i) ? 'done' : '', i > h.seen)).join('');
    $('footer').innerHTML = btn('go', '← &nbsp; Back', h.step - 1, 'btn', !h.step) + '<small class="' + (issue(h.step) && h.step !== 0 ? 'error' : '') + '">' + (h.step !== 0 && esc(issue(h.step)) || 'Step ' + (h.step + 1) + ' of ' + steps.length) + '</small>' + (h.step === 8 ? btn('finish', 'Apply build ✓', '', 'primary') : btn('next', 'Continue to ' + steps[h.step + 1] + ' &nbsp; →', '', 'primary'));
  }
  function summary() {
    let s = '<div class="hero"><div class="eyebrow">Your hero</div><div class="face"><img alt="" src="' + portrait() + '"></div><h2>' + esc(h.name.trim() || 'Unnamed hero') + '</h2><p>' + esc([h.ancestry, h.background].filter(Boolean).join(' · ')) + '</p>' + (h.step !== 2 && h.name.trim() ? btn('appearance', 'Change portrait', '', 'text') : '') + '</div><div class="stats">';
    const stat = (i, key, value, num, max) => btn('go', '<div class="flex"><small>' + key + '</small>' + (max ? '<b class="mint">' + num + ' / ' + max + '</b>' : '') + '</div>' + esc(value) + (max ? meter(num, max) : ''), i, 'stat', i > h.seen);
    s += tierSummary() + stat(4, 'Goals & traits', (h.goal?.title ? h.goal.title+' · ' : '')+h.traits.join(', '), h.traits.length, 4) + stat(5, 'Skills', h.skills.join(', '), h.skills.length, 5) + stat(6, 'Powers', h.powers.join(', '), h.powers.length, 3) + stat(7, 'Equipment', balance(bill())) + stat(1, 'Languages', [...new Set(['Common', h.ancestry])].join(', '));
    $('aside').innerHTML = s + '</div>';
    nav();
    save();
  }
  function identity() {
    return field('name', 'Hero name', h.name, 'e.g. Adrian Foxglove') + field('concept', 'Character concept <small>Optional</small>', h.concept, 'e.g. A highwayman who steals back the king’s taxes', 160) + '<div class="note">Next, choose your ancestry. You’ll pick your portrait on the following screen.</div>';
  }
  const similarArt = {
    Dragonkin: 'Dragonfolk',
    Kitsune: 'Foxfolk',
    Stoneborn: 'Lithic',
    Riverfolk: 'Amphibious',
    Skyfolk: 'Birdfolk',
    Beastkin: 'Feline'
  };
  const allPics = portraits.map((_, i) => i);
  let showAll = false,
    returnStep = null,
    expandedName = '';
  function matchingArt(name) {
    const label = Object.prototype.hasOwnProperty.call(similarArt, name) ? similarArt[name] : name;
    return allPics.filter(i => artLabels[i] === label);
  }
  function gallery() {
    const subset = matchingArt(h.ancestry);
    return showAll || !subset.length ? allPics : subset;
  }
  function appearance() {
    const subset = matchingArt(h.ancestry),
      pics = gallery(),
      count = Math.ceil(pics.length / 12);
    const approx = subset.length && artLabels[subset[0]] !== h.ancestry;
    const label = !subset.length ? 'No dedicated portraits for ' + esc(h.ancestry) + '. Showing the full gallery.' : approx ? 'Suggested artwork · ' + esc(artLabels[subset[0]]) + ' for ' + esc(h.ancestry) : esc(h.ancestry) + ' portraits';
    const toggle = subset.length ? btn('allPics', showAll ? 'Show suggested portraits' : 'Show all portraits (' + portraits.length + ')', '', 'text') : '';
    const paging = count > 1 ? '<div class="flex">' + btn('page', '‹', -1, 'btn') + '<small>' + (page + 1) + ' / ' + count + '</small>' + btn('page', '›', 1, 'btn') + '</div>' : '';
    return '<div class="bar"><h3>' + label + '</h3>' + toggle + '</div><div class="bar"><small>' + pics.length + ' portraits</small>' + paging + '</div>' + '<div class="avatars">' + pics.slice(page * 12, page * 12 + 12).map(k => btn('pic', '<img alt="' + esc(portraits[k][0]) + '" title="' + esc(portraits[k][0]) + '" src="' + portraits[k][1] + '">', k, h.pic === k ? 'pick' : '')).join('') + '</div>' + '<div class="bar"><small>Selected · ' + esc(h.pic < 0 ? 'Your portrait' : portraits[h.pic][0]) + '</small>' + btn('upload', '↑ Browse files', '', 'text') + '</div>' + (returnStep !== null ? btn('return', 'Return to ' + steps[returnStep], '', 'primary') : '');
  }
  function ancestryCard(r, pick) {
    const id = matchingArt(r.n)[0];
    const image = id === undefined ? '<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="29" r="14"/><path d="M12 72Q14 46 40 46T68 72Z"/></svg>' : '<img alt="" src="' + portraits[id][1] + '">';
    const links = rows.filter(x => x.links?.includes(r.n)).map(x => '<small>' + esc(x.n) + '</small>').join('');
    return '<button class="heritage ' + (pick ? 'pick' : '') + '" data-a="choose" data-v="' + esc(r.n) + '" aria-pressed="' + pick + '">' + image + '<span><b>' + esc(r.n) + (pick ? ' ✓' : '') + '</b><p>' + esc(r.d) + '</p>' + links + '</span></button>';
  }

  // Opening a description never buys anything. Only Buy and Sell change the cart.
  function shopRow(r, quote) {
    const open = expandedName === r.key, label=esc(r.n), key=esc(r.key);
    function trade(mode, price, limit = 1) {
      const id = mode + ':' + r.gearKey;
      const qty = h.cart[id] || 0;
      const available = mode === 'sep' ? quote.spendable : quote.coins;
      const disabled = quote.error || available < price || qty >= limit;
      const unit = mode === 'sep' ? ' SEP' : ' coins';
      const title = label + ' · ' + price + unit;
      return '<div class="trade"><small>' + price + unit + '</small>' +
        '<button aria-label="Sell ' + title + '" data-a="sell" data-v="' + esc(id) + '" ' + (qty ? '' : 'disabled') + '>−</button>' +
        '<b>' + esc(qty) + '</b><button aria-label="Buy ' + title + '" data-a="buy" data-v="' + esc(id) + '" ' + (disabled ? 'disabled' : '') + '>+</button></div>';
    }
    return '<div class="shop-row option-row"><button class="row-toggle" data-a="expand" data-v="'+key+'" aria-expanded="'+open+'">'+(open?'▾':'▸')+'</button><button class="row-name" data-a="expand" data-v="'+key+'">'+cardImg(r)+'<b>'+label+'</b></button><span class="gold">'+esc(r.gearCategory||r.t)+'</span>'+ (r.starter?trade('sep',r.sep,r.limit):'')+ (r.price>0?trade('coins',r.price,99):'')+(open?'<div class="row-body">'+esc(r.d)+(r.tags?'<p>'+esc(r.tags)+'</p>':'')+'</div>':'')+'</div>';
  }
  function choiceRow(r, pick, why, tag) {
    const open = expandedName === r.n;
    let upgrade = '';
    if (open && pick && r.t === 'ability' && !r.custom && r.k !== 'bond') {
      const allocation = h.allocations.find(x => x.name === r.n);
      const props = allocation ? allocation.props : {
        
      };
      const points = Object.entries(props).filter(([key,n])=>n&&!['P','Q'].includes(key)).map(([key,n])=>key+' +'+n).join(', ')||'Unspent effect points';
      upgrade = '<div class="bar">' + esc(points) + btn('upgrade', 'Adjust upgrades', r.n, 'text') + '</div>';
    }
    const status = why && !pick ? 'Locked' : pick ? '✓' : '+';
    const hint = why || tag;
    const label = h.step === 3 ? 'Choose' : pick ? 'Remove' : 'Add';
    const body = '<span class="row-name">' + cardImg(r) + '<b>' + esc(r.n) + '</b></span>' + '<span class="row-meta ' + (why ? 'error' : '') + '">' + esc(hint) + '</span><span class="row-action">' + status + '</span>';
    return '<div class="option-row ' + (pick ? 'picked' : '') + '">' + '<button class="row-toggle" data-a="expand" data-v="' + esc(r.n) + '" aria-label="Details for ' + esc(r.n) + '" aria-expanded="' + open + '">' + (open ? '▾' : '▸') + '</button>' + '<button data-a="choose" class="row-select" data-v="' + esc(r.n) + '" aria-pressed="' + pick + '" aria-label="' + label + ' ' + esc(r.n) + '" ' + (why && !pick ? 'disabled' : '') + '>' + body + '</button>' + (open ? '<div class="row-body">' + esc(r.d || 'No description supplied.') + upgrade + (why ? '<p class="error">' + esc(why) + '</p>' : '') + '</div>' : '') + '</div>';
  }
  function card(a, n, d, v, pick = false, extra = '', r = {}, disabled = false) {
    return btn(a, '<span class="flex">' + cardImg(r) + '<b>' + esc(n) + '</b><span class="' + (pick ? 'mint' : 'gold') + '">' + (pick ? '✓' : disabled ? '–' : '+') + '</span></span><p>' + esc(d) + '</p>' + extra, v, 'card' + (pick ? ' pick' : ''), disabled);
  }
  // The summary always shows the actual starting values for the saved tier.
  function tierSummary() {
    const t = tier();
    const lock = '<svg width="13" height="15" viewBox="0 0 16 18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="2" y="7" width="12" height="10" rx="2"/><path d="M5 7V5a3 3 0 0 1 6 0v2M8 11v3"/></svg>';
    return '<div class="tier-box"><div class="flex gold"><b>' + lock + esc(t.name) + '</b><small>GM tier</small></div>' + '<small>' + t.health + ' PH / ' + t.health + ' MH · Rank ' + t.rank + '</small>' + '<small>' + t.marks + ' Marks per skill and power</small>' + (h.tier ? '<small>' + t.statMarks + ' Marks per attribute</small>' : h.stat ? '<small>' + esc(h.stat) + ' trained · d4</small>' : '') + (h.one ? '<small class="mint">40 one-shot Marks available</small>' : '') + '</div>';
  }
  function training() {
    if (h.tier) return '<div class="note">' + tier().name + ' · All six attributes start with ' + tier().statMarks + ' Marks each. You can go straight to skills.</div>';
    return '<section class="training"><b class="gold">Train one attribute</b><small>Novice heroes roll d4 for the trained attribute and d4−1 for the others.</small>' + '<div class="grid">' + stats.map(n => btn('stat', (h.stat === n ? '✓ ' : '') + n, n, 'card' + (n === h.stat ? ' pick' : ''))).join('') + '</div>' + '<small>' + (h.stat ? esc(h.stat) + ' · ' + attrs[stats.indexOf(h.stat)] : 'Select an attribute, then choose your five skills below.') + '</small></section>';
  }
  function suggested() {
    return (by('background', h.background)?.d.split('choose freely)\n')[1] || '').replace(/\.$/, '').split(', ').filter(x => by('skill', x));
  }
  function list() {
    let i = h.step,
      g = group(),
      t = types[i],
      limit = {
        4: 4,
        5: 5,
        6: 3
      }[i],
      suggest = suggested(),
      out = '';
    if (i === 5) out += training();
    let chosen = g ? h[g] : [h[t]];
    if (i === 4) {
      out += '<section class="training"><b class="gold">Personal Goal</b><small>Choose one enduring campaign goal. Work toward milestones throughout play; the listed traits become available to select, not free traits.</small><details '+(!h.goal?'open':'')+'><summary>'+esc(h.goal?.title||'Choose a long-term goal')+'</summary><div class="choice-list">'+GOALS.map(g=>card('goal',g.title,g.description,g.id,h.goal?.id===g.id,'<small class="mint">Traits: '+esc(g.traits.join(', '))+'</small>')).join('')+card('goal','Custom goal','Define a recurring pursuit with your GM.','custom',h.goal?.id==='custom')+'</div></details>';
      if(h.goal?.id==='custom')out += field('goalTitle','Goal name',h.goal.title,'e.g. Restore my homeland')+field('goalDescription','Long-term pursuit and recurring milestones',h.goal.description,'What will you work toward?',500);
      else if(h.goal)out += '<div class="note">'+esc(h.goal.description)+'<br><b>Milestones:</b> '+esc(h.goal.milestones)+'<br><b>Available traits:</b> '+esc(GOALS.find(g=>g.id===h.goal.id)?.traits.join(', '))+'</div>';
      out += '</section><div class="note">Choose exactly four traits in any combination. They unlock powers, specialties, and mastery options; each still uses its normal slot or advancement.</div><div class="tags">'+['',...Object.keys(GOAL_SOURCES)].map(k=>btn('filter',GOAL_SOURCES[k]||'All',k,'chip'+(filter===k?' pick':''))).join('')+'</div>';
    }
    if (i === 5 && suggest.length === 5) out += '<div class="note">Suggested for ' + esc(h.background) + ' · ' + esc(suggest.join(', ')) + '<br>' + btn('suggest', 'Use these five skills', '', 'text') + '</div>';
    if (i === 6) out += '<div class="note">Abilities use Attribute + governing Skill. Expand a selected ability to assign optional effect upgrades.</div>';
    if (adding) out += '<div class="pane">' + field('customName', 'Custom ' + ['', 'ancestry', '', 'background', 'trait', '', 'power'][i], '', 'Name') + (i === 4 ? '<label class="field">Comes from<select id="from">' + Object.entries(GOAL_SOURCES).filter(([k])=>k==='universal'||k==='goal'&&h.goal||h[k]).map(([k,n]) => '<option value="'+k+'">' + esc(n) + '</option>').join('') + '</select></label>' : '') + '<div class="flex">' + btn('create', 'Use custom entry', '', 'primary') + btn('custom', 'Cancel') + '</div></div>';
    out += '<div class="sticky"><div class="bar"><input type="search" id="search" aria-label="Search" placeholder="Search ' + steps[i].toLowerCase() + '…" value="' + esc(query) + '">' + ([4, 6].includes(i) ? '<label><input id="eligible" type="checkbox" ' + (eligible ? 'checked' : '') + '> Eligible only</label>' : '') + ([1, 3, 4, 6].includes(i) ? btn('custom', adding ? 'Close' : '+ Custom', '', 'text') : '') + '</div>';
    if (i === 7) {
      const q = bill();
      if (h.gear?.length) out += '<small>Previous wishlist · ' + esc(h.gear.join(', ')) + ' (buy separately)</small>';
      out += '<div class="wallet" role="status"><span>Budget <b>' + h.budget + ' SEP</b></span>' +
        (q.error ? '<small class="error">' + esc(q.error) + ' Sell items or clear the cart.</small>' :
          '<span>Spent <b>' + q.spent + ' SEP · ' + q.cashSpent + ' coins</b></span><strong class="mint">' + balance(q) + '</strong>') +
        btn('empty','Clear cart','','text',!Object.keys(h.cart).length) + '</div>';
      out += '<div class="tags">' + ['', ...new Set(rows.filter(r => ['weapon','armor','gear'].includes(r.t)).map(r => r.gearCategory).filter(Boolean).sort()), 'cart'].map(k => btn('filter', k === 'cart' ? 'In cart ('+Object.values(h.cart).reduce((n,q)=>Number.isSafeInteger(q)?n+q:n,0)+')' : k || 'All', k, 'chip' + (filter === k ? ' pick' : ''))).join('') + '</div>';
      return out + '</div><div id="results" class="choice-list"></div>';
    }
    out += '<div class="tags">' + (limit ? '<small>' + chosen.length + ' / ' + limit + ' chosen</small>' : '') + chosen.filter(Boolean).map(n => {
      let why = g === 'powers' ? reason(findPower(n)) : g === 'traits' ? reason(findTrait(n)) : '';
      return btn(g ? 'remove' : 'stay', esc(n) + (why ? ' · ' + esc(why) : '') + (g ? ' ×' : ''), n, 'chip ' + (why ? 'error' : 'pick'));
    }).join('') + (i === 3 ? btn('clear', 'No background', '', 'chip' + (!h.background ? ' pick' : '')) : '') + '</div></div>';
    const compact = [3, 5, 6].includes(i);
    if (compact) out += '<div class="list-hint">▸ &nbsp; Expand for details · Select a row to ' + (i === 3 ? 'choose a background' : 'add or remove it') + '</div>';
    return out + '<div id="results" class="' + (compact ? 'choice-list' : i === 1 ? 'heritages' : 'cards') + '"></div>';
  }
  function results() {
    const i = h.step,
      t = types[i],
      g = group(),
      words = query.toLowerCase().trim().split(/\s+/),
      suggest = suggested();
    const quote = i === 7 ? bill() : null;
    let pool = i === 7 ? rows.filter(r => ['weapon','armor','gear'].includes(r.t) && r.n !== 'Unarmed'
      && (!filter || (filter === 'cart' ? (h.cart['sep:'+r.gearKey]||h.cart['coins:'+r.gearKey]) : r.gearCategory === filter))) :
      [...h.custom, ...rows].filter(r => r.t === t);
    if (i === 7 && filter === 'cart' && !pool.length) {
      $('#results').innerHTML = '<div class="pane">Your cart is empty. Choose All to browse equipment.</div>';
      return;
    }
    if (i === 5) pool.sort((a, b) => Number(suggest.includes(b.n)) - Number(suggest.includes(a.n)));
    $('#results').innerHTML = pool.map(r => {
      if (i === 7) {
        const label = [r.n,r.d,r.t,r.price].join(' ').toLowerCase();
        return words.every(w=>label.includes(w)) ? shopRow(r,quote) : '';
      }
      let pick = g ? h[g].includes(r.n) : h[t] === r.n,
        why = reason(r),
        tag = '';
      if (why && eligible && !pick) return '';
      if (i === 1 || i === 3) {
        let links = rows.filter(x => x.links?.includes(r.n)).map(x => x.n);
        if (links.length) tag = 'Linked traits · ' + links.join(', ');
      }
      if (i === 3 && !tag) tag = r.custom ? 'Custom' : r.d.includes('Suggested skills') ? '5 suggested skills' : '';
      if (i === 4) {if(filter && !traitSources(r).includes(filter) && !(r.category===filter&&!eligible))return ''; tag = traitLabel(r)+(r.mechanicalTags?' · '+r.mechanicalTags:'');}
      if (i === 5) tag = (suggest.includes(r.n) ? 'Suggested · ' : '') + (r.attr || '');
      if (i === 6) tag = r.custom ? 'Custom draft' : r.p ? r.p + ' · rank ' + (r.r || 0) : r.k === 'bond' ? 'Companion bond' : 'No listed skill requirement';
      if(i===6)tag+=' · '+requirementText({type:r.t,system:{key:r.key?.split(':').slice(1).join(':'),originTrait:r.o,traitRequirements:r.traitRequirements}});
      if (!words.every(w => (r.n + ' ' + r.d + ' ' + tag).toLowerCase().includes(w))) return '';
      if (i === 1) return ancestryCard(r, pick);
      if (i !== 4) return choiceRow(r, pick, why, tag);
      return card('choose', r.n, r.d, r.n, pick, '<small class="' + (why ? 'error' : 'mint') + '">' + esc(why || tag) + '</small>', r, !!why && !pick);
    }).join('') || '<div class="pane"><p>' + (i === 4 && eligible ? 'No matching traits. Choose another category or create a custom trait with GM approval.' : 'No matches. Try clearing the search or changing the filters.') + '</p></div>';
  }
  function renderSkillPools() {
    const rows = poolRows(h.skills, tier(), h.one ? h.bonus : null, h.skillPools);
    h.skillPools = rows.map(({name, selected}) => ({name, size:selected.size, count:selected.count}));
    const editable = rows.some(row => row.choices.length > 1);
    if (!editable) return '<div class="pane"><b class="gold">Skill dice</b><p>All five skills start at d4.</p></div>';

    const controls = rows.map(({name, earned, marks, choices, selected}, i) => {
      const label = esc(name) + ' · Rank ' + earned + ' · ' + marks + ' Marks';
      if (choices.length === 1) return '<div class="bar"><span>' + label + '</span><b>d4</b></div>';
      const options = choices.map(p => '<option value="' + p.size + ':' + p.count + '"' +
        (p === selected ? ' selected' : '') + '>' + esc(p.label) + '</option>').join('');
      return '<div class="bar"><label for="pool-' + i + '">' + label + '</label>' +
        '<select id="pool-' + i + '" data-pool="' + i + '">' + options + '</select></div>';
    });
    return '<div class="pane"><h3>Skill dice</h3><p>Choose the dice for each skill. The largest single die is selected by default. Attribute dice are added when you roll.</p>' + controls.join('') + '</div>';
  }

  // Keep the tier with the skills in Review so its Edit button returns to Skills.
  function review() {
    let lines = [h.name + ' · ' + (h.concept || 'No concept entered'), h.ancestry + ' · Languages: ' + [...new Set(['Common', h.ancestry])].join(', '), h.pic < 0 ? 'Chosen portrait' : portraits[h.pic][0], h.background || 'None', (h.goal?.title||'No goal')+' — '+(h.goal?.description||'')+'\n'+h.traits.map(n => n + ' (' + traitLabel(findTrait(n)) + ')').join(', '), tier().name + ' · Rank ' + tier().rank + ' · ' + tier().marks + ' Marks per skill and power · ' + tier().health + ' PH / ' + tier().health + ' MH' + (!h.tier ? ' · ' + h.stat + ' trained' : ' · ' + tier().statMarks + ' Marks per attribute') + '\n' + h.skills.join(', '), h.powers.map(n => n + (findPower(n).custom ? ' — ' + findPower(n).d : '')).join('\n'), receipt()];
    let marks = h.one ? '<div class="pane"><div class="bar"><h3>One-shot Marks</h3><b id="used">' + total() + ' / 40</b></div><p>Spend up to 20 per skill or power and 25 per attribute. Unspent Marks are lost at the table.</p><div class="marks">' + [...stats, ...h.skills, ...h.powers].map((n, i) => '<label>' + esc(n) + '<input type="number" min="0" max="' + (i < 6 ? 25 : 20) + '" data-mark="' + esc(n) + '" value="' + (Number(h.bonus[n]) || 0) + '"></label>').join('') + '</div></div>' : '';
    const dice = '<div id="skill-pools">' + renderSkillPools() + '</div>';
    const summaryRows = lines.map((l, i) => '<div class="pane"><div class="flex spread"><b class="gold">' +
      steps[i] + '</b>' + btn('go', 'Edit', i, 'text') + '</div><p>' + esc(l) + '</p></div>').join('');
    // Keep the choices above the long equipment receipt and beside bonus Marks.
    return '<div class="note">Apply this build to your sheet when ready. Purchases go into your inventory unequipped. Any coins left go to your sheet.</div>' +
      marks + dice + summaryRows;
  }
  function paint(keep = false) {
    let i = h.step,
      el = $('article'),
      y = el.scrollTop;
    el.innerHTML = '<div class="banner"><div class="eyebrow">Step 0' + (i + 1) + ' &nbsp; / &nbsp; 09 &nbsp; ◆ &nbsp; ' + steps[i] + '</div><h1>' + titles[i] + '</h1><p>' + tips[i] + '</p></div><div class="body">' + (i === 0 ? identity() : i === 2 ? appearance() : i === 8 ? review() : list()) + '</div>';
    if ($('#results')) results();
    el.scrollTop = keep ? y : 0;
    summary();
  }
  function go(i) {
    if (i < 0 || i >= steps.length) return;
    for (let j = 0; j < i; j++) if (issue(j)) {
      tell(issue(j));
      i = j;
      break;
    }
    expandedName = '';
    if (i === 2) {
      showAll = false;
      page = Math.max(0, Math.floor(gallery().indexOf(h.pic) / 12));
    } else returnStep = null;
    h.step = i;
    h.seen = Math.max(h.seen, i);
    query = filter = '';
    adding = false;
    eligible = true;
    paint();
    if (root.host.clientWidth <= 860) {
      $('nav .current').scrollIntoView({
        inline: 'center',
        block: 'nearest'
      });
      $('main').scrollTop = 0;
    }
  }
  root.addEventListener('click', async ev => {
    const b = ev.target.closest('button');
    if (!b || b.disabled || busy) return;
    let {
        a,
        v
      } = b.dataset,
      i = h.step,
      g = group(),
      t = types[i];
    if (i === 7 && ['buy','sell','empty'].includes(a)) {
      if (a === 'empty') {
        if (!confirm('Clear all starting equipment selections?')) return;
        h.cart = {};
        filter = query = '';
      } else {
        const qty = (h.cart[v] || 0) + (a === 'buy' ? 1 : -1);
        if (qty < 0) return;
        const next = {...h.cart, [v]:qty};
        if (!qty) delete next[v];
        try {
          if (a === 'buy') quoteCart(next, E.themedEquipment, sepConfig);
        } catch (error) { return tell(error.message); }
        h.cart = next;
      }
      paint(true);
      const same = Array.from(root.querySelectorAll('.trade button')).find(x=>x.dataset.v===v && x.dataset.a===a);
      if (same && !same.disabled) same.focus({preventScroll:true});
      return;
    }
    if(a==='goal'){if(h.goal?.id!==v)h.goal=v==='custom'?{id:'custom',title:'',description:''}:makeGoal(v);paint(true);return;}
    if (a === 'go') return go(+v);
    if (a === 'next') {
      if (issue(i)) {
        if (!i) $('#name').focus();
        return tell(issue(i));
      }
      return go(i + 1);
    }
    if (a === 'reset') {
      if (confirm('Clear this local draft and start over from the character sheet?')) {
        h = {
          ...fresh(),
          tier: h.tier,
          one: h.one,
          allocations: []
        };
        page = 0;
        go(0);
      }
      return;
    }
    if (a === 'upgrade') {
      busy = true;
      try {
        const stock = E.catalog.find(x => x.type === 'ability' && x.name === v);
        const previous = h.allocations.find(x => x.name === v);
        const power = {
          ...stock,
          system: {
            ...stock.system,
            props: previous?.props
          }
        };
        const props = await E.startingUpgrade(power, tier().rank);
        if (props) {
          h.allocations = h.allocations.filter(x => x.name !== v);
          h.allocations.push({
            name: v,
            props
          });
          paint(true);
        }
      } catch (error) {
        ui.notifications.error(error.message);
      } finally {
        busy = false;
      }
      return;
    }
    if (a === 'upload') {
      const FilePicker = foundry.applications.apps.FilePicker;
      const Picker = FilePicker.implementation ?? FilePicker;
      new Picker({
        type: 'image',
        callback: path => {
          h.upload = path;
          h.pic = -1;
          h.manualPic = true;
          paint(true);
        }
      }).render(true);
      return;
    }
    if (a === 'custom' && i === 6 || a === 'finish') {
      busy = true;
      $('#frame').inert = true;
      try {
        if (a === 'custom') {
          if (h.powers.length >= 3) return tell('Remove a power first.');
          const power = await designPower(h, origins);
          if (power) {
            h.custom.unshift(power);
            h.powers.push(power.n);
            query = '';
            paint(true);
          }
          return;
        }
        for (let j = 0; j < 8; j++) if (issue(j)) {
          go(j);
          return tell(issue(j));
        }
        if (!sepReview || sepReview !== reviewKey(bill())) {
          go(7);
          return tell("Equipment changed. Review your purchases again.");
        }
        if (!confirm("Are you sure you want to apply this build? It can't be undone.")) return;
        const image = h.pic === -1 ? h.upload : art[h.pic].img;
        await E.chooseStarter(actor, {
          hero: {...h, sepReview},
          skillPools: h.skillPools,
          origins: await loadBrowserOrigins(game.packs),
          image
        });
        if (actor.system.starterChosen) {
          try {
            localStorage.removeItem(storeKey);
          } catch {}
          await app.close();
        } else if (actor.system.starterDraft?.originSaved) {
          ui.notifications.info('Reopen the starter build on the sheet to finish saved choices.');
          await app.close();
        }
      } catch (error) {
        ui.notifications.error(error.message);
        if (actor.system.starterDraft?.originSaved) await app.close();
      } finally {
        busy = false;
        $('#frame').inert = false;
      }
      return;
    }
    if (a === 'expand') {
      expandedName = expandedName === v ? '' : v;
      const scroll = $('article'),
        top = b.getBoundingClientRect().top;
      results();
      const current = Array.from(root.querySelectorAll('.row-toggle')).find(el => el.dataset.v === v);
      if (current) {
        current.focus({
          preventScroll: true
        });
        scroll.scrollTop += current.getBoundingClientRect().top - top;
        if (expandedName) current.parentElement.scrollIntoView({
          block: 'nearest'
        });
      }
      return;
    }
    if (a === 'appearance') {
      returnStep = i;
      return go(2);
    }
    if (a === 'return') {
      const previous = returnStep;
      returnStep = null;
      return go(previous);
    }
    if (a === 'allPics') {
      showAll = !showAll;
      page = 0;
    }
    if (a === 'page') {
      const count = Math.ceil(gallery().length / 12);
      page = (page + Number(v) + count) % count;
    }
    if (a === 'pic') {
      h.pic = Number(v);
      h.manualPic = true;
    }
    if (a === 'stat' && !h.tier) h.stat = v;
    if (a === 'suggest') {
      if (h.skills.length && !confirm('Replace your chosen skills with the suggested five?')) return;
      h.skills = suggested();
    }
    if (a === 'clear') h.background = '';
    if (a === 'filter') {
      if (v === 'cart') query = '';
      filter = v;
      expandedName = '';
    }
    if (a === 'custom') adding = !adding;
    if (a === 'create') {
      const n = $('#customName').value.trim();
      if (!n) return tell('Fill in the custom entry first.');
      if ([...rows, ...h.custom].some(r => (r.t === t || i === 6 && ['skill', 'specialization'].includes(r.t)) && r.n.toLowerCase() === n.toLowerCase()) || stats.some(x => x.toLowerCase() === n.toLowerCase())) return tell('That name is already in use. Choose another.');
      if (g && h[g].length >= (i === 4 ? 4 : 3)) return tell('Remove an existing choice first.');
      h.custom.push({
        n,
        t,
        d: 'Custom entry',
        custom: true,
        category: i===4?$('#from').value:'', goalId: h.goal?.id, links: i === 4 && h[$('#from').value] ? [h[$('#from').value]] : []
      });
      v = n;
      adding = false;
      query = '';
      a = 'choose';
    }
    if (a === 'choose' || a === 'remove') {
      if (!g) {
        h[t] = v;
        // Never overwrite a portrait the player chose or uploaded.
        if (i === 1 && !h.manualPic) h.pic = matchingArt(v)[0] ?? 0;
      } else if (h[g].includes(v)) h[g] = h[g].filter(n => n !== v);else {
        if (h[g].length >= {
          traits: 4,
          skills: 5,
          powers: 3
        }[g]) return tell('Remove a choice before adding another.');
        h[g].push(v);
        if(i===4){const available=traitSources(findTrait(v));h.traitSources[v]=available.includes(filter)?filter:available[0];}
      }
    }
    for (let n of Object.keys(h.bonus)) if (![...stats, ...h.skills, ...h.powers].includes(n)) delete h.bonus[n];
    paint(true);
  });
  root.addEventListener('input', ev => {
    let el = ev.target;
    if(el.id==='goalTitle'||el.id==='goalDescription'){h.goal[el.id==='goalTitle'?'title':'description']=el.value;summary();return;}
    if (el.id === 'name' || el.id === 'concept') {
      h[el.id] = el.value;
      summary();
    }
    if (el.id === 'search') {
      query = el.value;
      results();
      // Keep the first matching item visible when filtering a long list.
      const pane = $('article'),
        sticky = $('.sticky');
      pane.scrollTop = Math.min(pane.scrollTop, pane.scrollTop + $('#results').getBoundingClientRect().top - pane.getBoundingClientRect().top - sticky.offsetHeight - 30);
    }
  });
  root.addEventListener('change', ev => {
    const el = ev.target;
    if (el.matches('select[data-pool]')) {
      const pick = h.skillPools[Number(el.dataset.pool)];
      const [size, count] = el.value.split(':').map(Number);
      Object.assign(pick, {size, count});
      save();
      return;
    }
    if(el.id==='goal'){h.goal=el.value==='custom'?{id:'custom',title:'',description:''}:makeGoal(el.value);paint(true);return;}
    if (el.id === 'eligible') {
      eligible = el.checked;
      results();
    }

    // Subtract the previous value first so editing a full allocation still works.
    if (el.dataset.mark) {
      let n = el.dataset.mark,
        v = Number(el.value);
      if (!Number.isInteger(v) || v < 0 || v > Number(el.max) || total() - (h.bonus[n] || 0) + v > 40) {
        el.value = h.bonus[n] || 0;
        tell('Use whole Marks within the individual limit and 40 total.');
        return;
      }
      h.bonus[n] = v;
      // Leave the Marks inputs in place so keyboard focus stays put.
      if (h.skills.includes(n)) $('#skill-pools').innerHTML = renderSkillPools();
      $('#used').textContent = total() + ' / 40';
      save();
    }
  });
  page = Math.max(0, Math.floor(h.pic / 12));
  go(h.step);
}

// Keep the CSS and listeners inside this actor's window. Two players' sheets
// can be open at once without their controls sharing IDs or selection state.
const windows = new Map();
export async function openWizard(actor) {
  await E.loadCatalog();
  const previous = windows.get(actor.uuid);
  if (previous) {
    previous.bringToFront();
    return previous;
  }
  const base = 'systems/deedforged/';
  class StarterWizard extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS = {
      classes: ['df-starter-window'],
      window: {
        title: 'Deedforged • Create your starter build',
        resizable: true
      },
      position: {
        width: 1290,
        height: 820
      }
    };
    async _renderHTML() {
      const [html, css, art, origins] = await Promise.all([foundry.applications.handlebars.renderTemplate(base + 'templates/starter-wizard.hbs', {}), fetch(foundry.utils.getRoute(base + 'styles/starter-wizard.css')), fetch(foundry.utils.getRoute(base + 'data/character-art.json')), loadBrowserOrigins(game.packs)]);
      if (!css.ok || !art.ok) throw Error('Could not load starter styles or character artwork.');
      const host = document.createElement('div'),
        root = host.attachShadow({
          mode: 'open'
        });
      const style = document.createElement('style');
      style.textContent = await css.text();
      applyTheme(host);
      root.innerHTML = html;
      root.prepend(style);
      mount(root, actor, await art.json(), origins, this);
      return host;
    }
    _replaceHTML(host, content) {
      content.style.cssText += ';padding:0;overflow:hidden;min-height:0';
      content.replaceChildren(host);
    }
    async _onClose(options) {
      windows.delete(actor.uuid);
      await super._onClose(options);
    }
  }
  const app = new StarterWizard();
  windows.set(actor.uuid, app);
  try {
    return await app.render({
      force: true,
      position: {
        width: Math.min(1290, window.innerWidth - 24),
        height: Math.min(820, window.innerHeight - 36)
      }
    });
  } catch (error) {
    windows.delete(actor.uuid);
    throw error;
  }
}
