import {STATS, THRESHOLDS, injury} from "./rules.mjs";

// The same thresholds drive the sidebar editor and the existing Growth rules.
export function markTarget(key) {
  const moving = key === "MOV";
  if (!moving && !Object.hasOwn(STATS, key)) throw Error("Unknown attribute.");
  return {
    name: moving ? "Movement" : STATS[key],
    path: moving ? "system.movement.marks" : "system.stats." + key + ".marks",
    max: THRESHOLDS[moving ? "movement" : "stat"].at(-1)
  };
}

export function markUpdate(key, raw) {
  const {path, max} = markTarget(key);
  const value = Number(raw);
  if (!String(raw ?? "").trim() || !Number.isInteger(value) || value < 0 || value > max) {
    throw Error("Enter a whole number from 0 to " + max + ".");
  }
  return {[path]: value};
}

export function railRows(stats, movement, feet) {
  // Use the speed the sheet already calculated, including the armor adjustment.
  return [...stats, {...movement, key:"MOV", name:"Movement", movement:true, die:feet+" ft."}].map(row => ({
    ...row,
    percent: Math.max(0, Math.min(100, row.stage * 100 / (row.stageMax || 1))),
    icon: row.movement ? "fa-shoe-prints" : ["fa-dice-d4","fa-dice-d4","fa-dice-d6","fa-dice-d8","fa-dice-d10"][row.rank] ?? ""
  }));
}

export function injuryText({value, max}) {
  if (value <= 0) return "No actions";
  const count = injury(value, max);
  return count ? count + (count === 1 ? " die removed" : " dice removed") : "";
}

export function defenseView(defense, inCombat, reaction) {
  if (!inCombat) return {state:"Outside combat", label:"", help:"Choose a defense when attacked."};
  if (!defense) return {state:"Not rolled", label:"", help:"Choose a defense when first attacked. Your first defense is free."};
  const domain = ({ph:"Physical", mh:"Mental"})[defense.domain] ?? defense.domain;
  return {
    state: defense.score == null ? "Base CR" : "CR " + (defense.score + 1),
    label: [domain, defense.label].filter(Boolean).join(" · "),
    help: "Before range and other modifiers. " + (reaction ? "React to reinforce or switch." : "Reaction spent.")
  };
}

export function turnLabel(combat, active) {
  if (!combat) return "Outside combat";
  return (active ? "Your turn" : "Waiting") + " · Round " + (combat.round ?? "—");
}

// Remember this client's preference only. A temporary narrow window must never
// overwrite the player's normal layout or change another user's character.
export function wireSidebar(root, userId) {
  const fold = root.querySelector("[data-df-fold]");
  if (!fold || fold.dataset.wired) return;
  fold.dataset.wired = "1";
  const key = "deedforged.sheet.compact." + userId;
  let compact = false;
  try { compact = localStorage.getItem(key) === "true"; } catch { /* Storage may be disabled. */ }
  const apply = () => {
    root.classList.toggle("df-compact-rail", compact);
    fold.setAttribute("aria-expanded", String(!compact));
    fold.title = compact ? "Expand attributes" : "Collapse attributes";
    fold.setAttribute("aria-label", fold.title);
  };
  apply();
  fold.addEventListener("click", () => {
    compact = !compact;
    apply();
    try { localStorage.setItem(key, String(compact)); } catch { /* Still works in this window. */ }
  });
}
