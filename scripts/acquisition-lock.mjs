// Serialize requests for one actor/entry. Separate actors can acquire concurrently.
const queues=new Map();
export const acquisitionKey=(actor,type,name)=>(actor.uuid??actor.id??actor.name)+":"+type+":"+String(name).trim().toLowerCase();
export async function withAcquisitionLock(actor,type,name,fn){
 const key=acquisitionKey(actor,type,name),prior=queues.get(key)??Promise.resolve();
 const next=prior.catch(()=>{}).then(fn);queues.set(key,next);
 try{return await next}finally{if(queues.get(key)===next)queues.delete(key)}
}
