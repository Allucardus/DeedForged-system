// GM-local rollback of the most recent completed exchange. Never rewinds a
// later change, a turn transition, or the cost of an already rolled attack.
const history=new Map();
const clone=x=>JSON.parse(JSON.stringify(x));
function snapshot(a){const data=a.toObject();return {system:clone(data.system),items:(data.items??[]).map(i=>clone(i)).sort((x,y)=>x._id.localeCompare(y._id))};}
export function capture(actors,id){
 try{if(!game.user.isGM||actors.some(a=>!a.toObject))return null;return {id,entries:[...new Map(actors.map(a=>[a.uuid,a])).values()].map(a=>({a,before:snapshot(a)})),combat:game.combat?.id,round:game.combat?.round,turn:game.combat?.turn};}catch{return null;}
}
export function finish(record){
 if(!record)return;
 try{for(const row of record.entries)row.after=snapshot(row.a);history.clear();history.set(record.id,record);}catch{}
}
export const hasUndo=id=>history.has(id)&&!!game.user.isGM;
export async function undoResolution(id){
 if(!game.user.isGM)throw Error("GM only.");
 const record=history.get(id);if(!record)throw Error("Only the latest resolution in this GM session can be undone.");
 if(record.combat!==game.combat?.id||record.round!==game.combat?.round||record.turn!==game.combat?.turn)throw Error("The combat turn changed. Correct manually.");
 for(const row of record.entries)if(JSON.stringify(snapshot(row.a))!==JSON.stringify(row.after))throw Error("A character or item changed after this attack. Correct manually to avoid overwriting later events.");
 history.delete(id);
 for(const {a,before,after} of record.entries){
  const previous=new Map(before.items.map(i=>[i._id,i])),current=new Map(after.items.map(i=>[i._id,i]));
  const created=[...current.keys()].filter(k=>!previous.has(k)),deleted=[...previous.keys()].filter(k=>!current.has(k));
  if(created.length)await a.deleteEmbeddedDocuments("Item",created);
  if(deleted.length)await a.createEmbeddedDocuments("Item",deleted.map(k=>previous.get(k)),{keepId:true});
  const changed=before.items.filter(i=>current.has(i._id)&&JSON.stringify(i)!==JSON.stringify(current.get(i._id))).map(i=>({_id:i._id,system:i.system}));
  if(changed.length)await a.updateEmbeddedDocuments("Item",changed,{recursive:false});
  await a.update({system:before.system},{recursive:false});
 }
}
