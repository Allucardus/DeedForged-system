// Zero is defeat, not death. Pure rule helpers used by the UI and engine.
// Neither a roll, token status nor further Harm decides a player's fate.
export function defeatState(s){
 const ph=Number(s?.ph?.value??1)<=0,mh=Number(s?.mh?.value??1)<=0;
 const down=ph||mh,stable=false;
 return {down,ph,mh,stable,label:ph&&mh?"Downed & overwhelmed":ph?"Downed":mh?"Overwhelmed":"Active",
  help:down?(stable?"Stabilized; still incapacitated until both health tracks are above zero.":"No normal actions or reactions. Allies may treat or rescue you. No separate stabilization action. Zero health never causes automatic death."):"Both health tracks are above zero."};
}
export const defeatText="At 0 PH you are Downed; at 0 MH you are Overwhelmed. Either means no normal actions, reactions or active defense. There is no separate stabilization action; allies can carry, protect or heal you. Use eligible healing or safe rest; both tracks must be above 0 to act. No death saves, death clock, negative health or automatic death. Only the player and GM together may choose permanent character death. If the party is defeated, pause and choose a story consequence or rescue; do not assume everyone dies.";
