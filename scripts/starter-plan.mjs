import {boundTrait} from "./mechanical-tags.mjs";
import {validateStartingTraits} from "./next-rules.mjs";
import {makeOrder} from "./sep-wizard-adapter.mjs";
import {makeGoal, traitCategories} from "./character-goals.mjs";
import {checkout} from "./starter-shop.mjs";
import * as E from "./engine.mjs";
import * as R from "./rules.mjs";
import * as SK from "./skill-system.mjs";
import * as SB from "./starter-builder.mjs";
import * as I from "./identity.mjs";
import * as PB from "./power-builder.mjs";
import { validatedDialog } from "./validated-dialog.mjs";
function checked(result) {
  if (result.errors.length) throw Error(result.errors[0].message);
  return result.value;
}

// The item sheet stores UUIDs. The actor sheet stores the chosen trait's
// name and which of the four sources supplied it.
export function identityFor(hero, origins) {
  const identity = {
    ancestry: hero.ancestry.trim() || "Human",
    background: hero.background.trim()
  };
  const goal=hero.goal && makeGoal(hero.goal.id,hero.goal.title,hero.goal.description);
  if (goal) identity.personalGoal=goal;
  if (hero.traits.length > 4) throw Error("Choose at most four traits.");
  if (hero.requireIdentity && (!goal || hero.traits.length!==4)) throw Error("Choose one long-term personal goal and four distinct traits.");
  identity.traitBindings={version:1,entries:[]};
  for (let i = 1; i <= 4; i++) {
    const name = hero.traits[i - 1] || "";
    const traits = origins.filter(x => x.type === "originTrait" && I.identityKey(x.name) === I.identityKey(name));
    const custom = hero.custom.find(x => x.t === "originTrait" && x.n === name);
    const eligible=[...new Set(traits.flatMap(x=>traitCategories(x,identity,origins)))];
    if(!traits.length&&custom){
      if(custom.category==="universal")eligible.push("universal");
      else if(custom.category==="goal"&&goal&&custom.goalId===goal.id)eligible.push("goal");
      else for(const type of ["ancestry","background"])if(identity[type]&&custom.links?.some(n=>I.identityKey(n)===I.identityKey(identity[type])))eligible.push(type);
    }
    const preferred=hero.traitSources?.[name];
    const source=eligible.includes(preferred)?preferred:eligible[0];
    if (name && !source) throw Error("Review the origin for " + name + ".");
    if(name)identity.traitBindings.entries.push(boundTrait(name,traits.filter(x=>traitCategories(x,identity,origins).includes(source))));
    identity["originTrait" + i] = name;
    identity["originSource" + i] = source || ["ancestry","background","goal","universal"][i-1];
  }
  const errors = I.validateOrigin(identity);
  if (errors.length) throw Error(errors[0]);
  if(hero.requireIdentity)validateStartingTraits(identity);
  return identity;
}
function context(hero, identity, rank, otherNames) {
  return {
    gm: game.user.isGM,
    skills: SK.BASE_SKILLS,
    catalog: E.catalog,
    originTraits: I.originTraits(identity),
    startingRank: rank,
    names: () => otherNames,
    slot: otherNames.length + 1 + " of 3",
    excludeBond: otherNames.some(name => E.catalog.some(x => x.type === "ability" && x.name === name && x.system.kind === "bond") || hero.custom.some(x => x.n === name && x.k === "bond"))
  };
}

// Keep the designer's answers in the draft. Rebuild the actual Item at
// confirmation so a stored draft can never supply its own stats or effects.
export async function designPower(hero, origins) {
  const ctx = context(hero, identityFor(hero, origins), SK.START_TIERS[hero.tier].rank, hero.powers);
  const names = [...E.catalog.filter(x => x.type === "ability").map(x => x.name), ...hero.custom.filter(x => x.t === "ability").map(x => x.n), ...Object.values(R.STATS)];
  ctx.names = () => names;
  return validatedDialog({
    title: "Design a starting power",
    label: "Add to draft",
    width: 700,
    content: raw => PB.powerFormHTML(raw, ctx),
    wire: (root, form) => PB.wirePowerForm(root, form, ctx),
    validate(raw) {
      const result = PB.validatePower(raw, ctx);
      if (result.errors.length) return result;
      const {
        name,
        system
      } = result.value;
      return {
        errors: [],
        value: {
          t: "ability",
          custom: true,
          raw,
          n: name,
          k: system.kind,
          d: system.description || "Companion bond",
          o: system.originTrait, traitRequirements:system.traitRequirements, key: "ability:"+system.key
        }
      };
    }
  });
}
export function prepareBuild(actor, {
  hero,
  origins,
  image
}) {
  const rules = SB.starterRules({});
  const tier = SK.START_TIERS[hero.tier];
  if (tier?.name !== rules.lockedTier || hero.one !== rules.oneShot) throw Error("The GM changed the starting rules. Reopen the builder and review your choices.");
  if (!hero.name.trim()) throw Error("Enter a hero name.");
  const identity = identityFor(hero, origins);
  const raw = {
    startingStat: Object.keys(R.STATS).find(k => R.STATS[k] === hero.stat)
  };
  hero.skills.forEach((name, i) => raw["skill" + i] = name);
  const selection = checked(SB.validateSkills(raw, {
    ...rules,
    existing: [],
    available: E.broadSkills()
  }));
  const preview = {
    system: identity,
    items: selection.picked.map(x => ({
      ...x,
      system: {
        ...x.system,
        marks: tier.marks
      }
    }))
  };
  if (hero.powers.length !== 3 || new Set(hero.powers.map(n => n.toLowerCase())).size !== 3) throw Error("Choose three different powers.");
  const powers = hero.powers.map((name, i) => {
    const stock = E.catalog.find(x => x.type === "ability" && x.name === name);
    let power;
    if (stock) {
      power = foundry.utils.deepClone(stock);
      delete power._id;
      power.system.marks = tier.marks;
      // Use the same default allocation as the power designer.
      const allocation = hero.allocations?.find(x => x.name === name);
      const raw = Object.fromEntries(Object.entries(allocation?.props || {}).map(([key, n]) => ["prop_" + key, n]));
      power.system.props = checked(PB.validateUpgrade(raw, power, tier.rank, {
        custom: !!allocation
      }));
    } else {
      const custom = hero.custom.find(x => x.t === "ability" && x.n === name);
      if (!custom?.raw) throw Error("Choose a replacement for " + name + ".");
      power = checked(PB.validatePower(custom.raw, context(hero, identity, tier.rank, hero.powers.slice(0, i))));
      if (power.name !== name) throw Error("Review " + name + " in the power designer.");
    }
    const issue = E.acquisitionIssue(preview, power);
    if (issue) throw Error(issue);
    if (power.system.kind !== "bond" && !SK.validStartProps(power.system.props, power.system, tier.rank)) throw Error("Review starting upgrades for " + name + ".");
    return power;
  });
  if (powers.filter(x => x.system.kind === "bond").length > 1) throw Error("Choose only one bond.");

  // Foundry may return the embedded documents in a different order.
  // Match the allocations by name again once their permanent IDs exist.
  function bonusFor(entries) {
    const values = {};
    entries.forEach((x, i) => values["item" + i] = hero.bonus[x.name] ?? 0);
    for (const [key, name] of Object.entries(R.STATS)) values["stat" + key] = hero.bonus[name] ?? 0;
    return checked(SB.validateBonus(values, entries));
  }
  if (rules.oneShot) bonusFor([...selection.picked, ...powers]);
  const patch = {
    name: hero.name.trim()
  };
  if (image && image !== actor.img) {
    patch.img = image;
    if (!actor.isToken && (!actor.prototypeToken?.texture?.src || actor.prototypeToken.texture.src === actor.img || actor.prototypeToken.texture.src.includes("mystery-man"))) patch["prototypeToken.texture.src"] = image;
  }
  const notes = [hero.concept.trim()].filter(Boolean);
  const order = makeOrder(actor,hero,E.themedEquipment);
  if ((actor.system.coins ?? 0) + order.coins > 999999)
    throw Error("The remaining coins would exceed the character's coin limit.");
  if (notes.length) patch["system.biography"] = [actor.system.biography, ...notes].filter(Boolean).join("\n\n");
  return {
    identity,
    patch,
    selection,
    powers,
    order,
    bonusFor
  };
}
