import * as E from "./engine.mjs";
import {sourceToken} from "./targeting.mjs";
const played=new Set();
// No remote URLs, traversal, executable extensions, or arbitrary HTML.
export function safeEffectAsset(value){
 const x=String(value??"").trim();
 if(!x||x.length>250||x.includes(".."))return "";
 if(/^(?:modules|systems|worlds)\/[a-z0-9_./ -]+\.(?:webm|mp4|webp|png)$/i.test(x))return x;
 return /^[a-z0-9_-]+(?:\.[a-z0-9_-]+)+$/i.test(x)&&!(/\.(?:js|html|svg|json|exe)$/i.test(x))?x:"";
}
// Registry lookup uses Sequencer's public API. All effects are installed media.
// Missing keys, missing modules, or private messages simply skip playback.
export function autoEffect(item,request,db=globalThis.Sequencer?.Database){
 if(!db?.getPathsUnder||!db?.entryExists)return {impact:"",projectile:false,cast:"",crit:""};
 let paths=[];try{paths=db.getPathsUnder("jb2a")??[];}catch{return {impact:"",projectile:false,cast:"",crit:""};}
 if(!Array.isArray(paths))return {impact:"",projectile:false,cast:"",crit:""};
 const available=paths.filter(p=>typeof p==="string"&&p.startsWith("jb2a.")&&safeEffectAsset(p)&&!/(?:loop|persistent|template|marker|token|tile)/i.test(p)&&db.entryExists(p)).sort();
 const pick=(patterns)=>{for(const pattern of patterns){const hit=available.find(p=>pattern.test(p));if(hit)return hit;}return "";};
 const s=item?.system??{},kind=s.kind??"",type=s.damageType??"",ranged=/ranged|thrown/i.test(request?.attackType??"")||/ranged|long-range|thrown/i.test(s.tags??"");
 let patterns;
 if(kind==="heal-ph"||kind==="heal-mh")patterns=[/cure_wounds/i,/healing/i,/bless/i];
 else if(type==="fire")patterns=ranged?[/fire_bolt/i,/fireball/i]:[/fire.*impact/i,/fire_burst/i];
 else if(type==="cold")patterns=[/ray_of_frost/i,/ice.*impact/i,/ice/i];
 else if(type==="lightning")patterns=[/lightning_bolt/i,/lightning/i];
 else if(type==="energy"||type==="force")patterns=[/eldritch_blast/i,/magic_missile/i,/energy_beam/i];
 else if(type==="psychic"||kind==="mental"||kind==="control")patterns=[/mind_sliver/i,/energy.*pulse/i,/impact/i];
 else if(type==="radiant")patterns=[/sacred_flame/i,/guiding_bolt/i,/impact/i];
 else if(item?.type==="weapon"&&ranged)patterns=[/arrow/i,/bullet/i,/bolt/i];
 else if(type==="slashing"||type==="piercing")patterns=[/sword/i,/dagger/i,/melee_attack/i,/impact/i];
 else patterns=[/hammer/i,/unarmed/i,/melee_attack/i,/impact/i];
 const impact=pick([...patterns,/impact/i]),projectile=ranged&&/arrow|bolt|bullet|blast|missile|beam|ray/i.test(impact);
 return {impact,projectile,cast:"",crit:pick([/impact.*yellow/i,/impact.*orange/i])};
}
export function publicAnimation(message){return !message?.blind&&!(message?.whisper?.length)&&message?.getFlag?.(E.ID,"status")==="resolved";}
export async function playResolvedEffects({message,actor,item,rows,request}){
 if(!E.isPrimaryGM()||!game.settings.get(E.ID,"animations")||game.settings.get(E.ID,"reduceEffects")||!game.modules.get("sequencer")?.active||!globalThis.Sequence||played.has(message.id)||!publicAnimation(message))return;
 let source;try{source=request?.targeting?.sourceUuid?await fromUuid(request.targeting.sourceUuid):sourceToken(actor,{combatant:game.combat?.combatant});}catch{return;}
 if(!source||source.actor?.uuid!==actor.uuid||source.hidden||source.parent?.id!==canvas.scene?.id||!source.object)return;
 const s=item.system,automatic=autoEffect(item,request),manual=safeEffectAsset(s.animation),cast=safeEffectAsset(s.animationCast)||automatic.cast,impact=manual||automatic.impact,miss=safeEffectAsset(s.animationMiss),crit=safeEffectAsset(s.animationCritical)||automatic.crit,projectile=manual?s.animationMode==="projectile":automatic.projectile;
 if(!cast&&!impact&&!miss&&!crit)return;
 const targets=[];
 for(const row of rows){const doc=row.targetUuid===actor.uuid&&item.system.self?source:await fromUuid(row.targetUuid);if(doc?.documentName!=="Token"||doc.hidden||doc.parent?.id!==canvas.scene?.id||!doc.object)return;targets.push({row,target:doc.object});}
 if(!targets.length)return;
 played.add(message.id);if(played.size>250)played.delete(played.values().next().value);
 const effect=(path,from,to,projectile=false)=>{if(!path)return Promise.resolve();try{const seq=new globalThis.Sequence();const fx=seq.effect().file(path);if(projectile&&from!==to)fx.atLocation(from).stretchTo(to);else fx.atLocation(to);return Promise.resolve(seq.play()).catch(e=>console.warn("Deedforged optional effect",e));}catch(e){console.warn("Deedforged optional effect",e);return Promise.resolve();}};
 // Rules are committed; delay belongs to visuals, not the combat workflow.
 if(cast)void effect(cast,source.object,source.object);
 const delay=Math.min(5000,Math.max(0,Number(s.animationDelay)||0));if(delay)await new Promise(r=>setTimeout(r,delay));
 if(source.parent?.id!==canvas.scene?.id)return;
 await Promise.all(targets.map(async({row,target})=>{if(target.document?.hidden)return;const hit=row.res.successes>0;await effect(hit?impact:miss,source.object,target,hit&&projectile);if(hit&&row.res.critical)await effect(crit,target,target);}));
}
