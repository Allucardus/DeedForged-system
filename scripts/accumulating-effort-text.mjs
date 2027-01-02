// Exact stock concentration descriptions. Item charges, movement, and Perfect
// Defense are separate concepts and must keep their existing terminology.
export const EFFORT_DESCRIPTION_RENAMES=Object.freeze([
 ["Opposed reaction against a charging magic ability when the GM confirms the trigger.","Opposed reaction against a magic ability using Accumulating Effort when the GM confirms the trigger."],
 ["One Success forces a charging magic user to make a mental concentration check at CR 5 before protections;","One Success forces a magic user who is Accumulating Effort to make a mental concentration check at CR 5 before protections;"],
 ["One Success forces a charging technology user to make a mental concentration check.","One Success forces a technology user who is Accumulating Effort to make a mental concentration check."],
 ["for a matching active charge by 2 CR; the pressure is consumed by that check, never stacks, and expires with the charge.","for a matching ability using Accumulating Effort by 2 CR; the pressure is consumed by that check, never stacks, and expires when the accumulated Effort ends."],
 ["One Success forces a charging target to make a physical concentration check.","One Success forces a target who is Accumulating Effort to make a physical concentration check."],
 ["for a currently charging opponent by 1 CR.","for an opponent currently Accumulating Effort by 1 CR."],
 ["while charging a magic ability (minimum 2);","while Accumulating Effort for a magic ability (minimum 2);"],
 ["while charging a technology ability (minimum 2);","while Accumulating Effort for a technology ability (minimum 2);"]
]);
export const renameEffortDescription=text=>EFFORT_DESCRIPTION_RENAMES.reduce((s,[old,next])=>s.replaceAll(old,next),String(text??""));
