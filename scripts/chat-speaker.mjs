// Native chat identity, using Foundry's per-message render hook only.
// No chat-input/sidebar markup changes, observers, global listeners or wrappers.
const ID="deedforged";
const styles=()=>globalThis.CONST?.CHAT_MESSAGE_STYLES??{OTHER:0,OOC:1,IC:2,EMOTE:3};
const docId=x=>typeof x==="string"?x:x?.id??x?._id;
export function chatAuthor(message,users){
 const value=message.author??message.user??message._source?.author??message._source?.user;
 return typeof value==="string"?users?.get?.(value)??null:value??null;
}
export function chatAuthorId(message){return docId(message.author??message.user??message._source?.author??message._source?.user);}
export function chatAuthorData(Chat,id){
 // Use the installed core's actual schema rather than relying on one v14 point release's alias.
 const fields=Chat?.schema?.fields??Chat?.schema;
 return fields&&Object.hasOwn(fields,"author")?{author:id}:{user:id};
}
export function selectedSpeaker(tokens,user,sceneId){
 const t=Array.from(tokens??[]).find(t=>t?.actor&&(user?.isGM||t.actor.isOwner||t.document?.isOwner));
 if(!t)return null;const d=t.document??t,actor=t.actor;
 if(!d.id||!actor.id)return null;
 return {scene:d.parent?.id??sceneId??null,token:d.id,actor:actor.id,alias:d.name??t.name??actor.name};
}
export function typedSpeaker(text,tokens,user,sceneId){
 const line=String(text??"").trim();if(!line||(/^\//.test(line)&&!/^\/(?:ic|em|emote|me)\s/i.test(line)))return null;
 return selectedSpeaker(tokens,user,sceneId);
}
export function localPortraitPath(value){
 const path=String(value??"").trim();if(!path||path.length>1000||/^[\/]/.test(path))return null;
 let decoded;try{decoded=decodeURIComponent(path);}catch{return null;}
 if(/[\u0000-\u001f\\:%?#<>"']/.test(decoded)||decoded.split("/").some(x=>!x||x==="."||x===".."))return null;
 if(!/\.(png|jpe?g|webp|gif|avif|svg)$/i.test(decoded)||/\.svg$/i.test(decoded)&&!decoded.startsWith("icons/svg/"))return null;
 return path;
}
export function canDecorate(message,user){
 if(!user?.id||message.visible===false||message.isContentVisible===false||message.blind&&!user.isGM)return false;
 const whisper=Array.from(message.whisper??[]).map(docId);
 if(message.getFlag?.(ID,"privateMessenger"))return whisper.includes(user.id);
 return !whisper.length||user.isGM||whisper.includes(user.id)||chatAuthorId(message)===user.id;
}
function speakerInfo(message,{user,scenes,actors,users,sceneId}){
 const speaker=message.speaker??{},scene=scenes?.get?.(docId(speaker.scene)),token=scene?.tokens?.get?.(docId(speaker.token));
 const actor=token?.actor??actors?.get?.(docId(speaker.actor))??message.speakerActor,author=chatAuthor(message,users);
 const canSeeActor=!!(user?.isGM||actor?.testUserPermission?.(user,"OBSERVER"));
 // Use current scene token vision when a placeable exists. For another scene,
 // only show token art when the user already has access to the actor.
 const liveVisibility=token?.object?.isVisible??token?.isVisible??token?.visible;
 const current=sceneId===undefined||docId(speaker.scene)===sceneId;
 const visibleToken=!!(token&&(user?.isGM||(!token.hidden&&liveVisibility!==false&&(current&&(liveVisibility===true||sceneId===undefined)||canSeeActor))));
 const hidden=!!(token&&!visibleToken);
 return {token,actor,author,canSeeActor,visibleToken,hidden};
}
export function portraitCandidates(message,context){
 if(!canDecorate(message,context.user))return [];
 const info=speakerInfo(message,context);
 if(info.hidden)return [];
 const {token,actor,author,visibleToken,canSeeActor}=info;
 const tokenImage=visibleToken?token.texture?.src:null,actorImage=canSeeActor?actor?.img:null,avatar=author?.avatar??author?.img;
 const mode=context.source??"token";
 // OOC really is the player; dice and IC messages use the speaker first.
 const ooc=message.style===styles().OOC||message.getFlag?.(ID,"privateMessenger")?.mode==="ooc";
 const ordered=ooc||mode==="avatar"?[avatar,actorImage,tokenImage]:mode==="actor"?[actorImage,tokenImage,avatar]:[tokenImage,actorImage,avatar];
 return [...new Set(ordered.map(localPortraitPath).filter(Boolean))];
}
export function portraitSource(message,context){return portraitCandidates(message,context)[0]??null;}
const hexColor=value=>/^#[0-9a-f]{6}$/i.test(String(value??""))?String(value):null;
function setting(key,fallback){try{return game.settings.get(ID,key)??fallback;}catch{return fallback;}}
export function renderPortrait(message,html,context){
 if(context.enabled===false||!canDecorate(message,context.user))return null;
 const root=html?.querySelector?html:html?.[0];
 if(!root||root.hidden||root.querySelector(".df-chat-portrait-wrap"))return null;
 const info=speakerInfo(message,context);
 if(info.hidden)return null;
 const doc=root.ownerDocument??globalThis.document;if(!doc?.createElement)return null;
 // Core and other message templates may use a sender, a differently named
 // heading, or no native header at all. Never insert into the chat composer.
 const header=root.querySelector(".message-header")??root.querySelector(":scope > header");
 const sender=header?.querySelector(".message-sender, .speaker, [data-role='speaker'], .message-author")??root.querySelector(".message-sender");
 const alias=String(message.alias??message.speaker?.alias??info.author?.name??sender?.textContent??"Speaker").trim();
 const badge=doc.createElement("span");badge.className="df-chat-portrait-wrap";badge.title=alias;badge.setAttribute("aria-hidden","true");
 const size=Math.max(24,Math.min(56,Number(context.size)||38));
 badge.style.setProperty("--df-portrait-size",size+"px");
 const color=context.playerColor!==false&&hexColor(info.author?.color);if(color)badge.style.setProperty("--df-portrait-border",color);
 const candidates=portraitCandidates(message,context);
 const initials=()=>{badge.replaceChildren();badge.textContent=alias.slice(0,1).toUpperCase()||"•";};
 function next(){
  while(candidates.length){
   const src=candidates.shift();let url;try{url=context.route?.(src)??src;}catch{continue;}
   const img=doc.createElement("img");img.className="df-chat-portrait";img.alt="";img.loading="lazy";img.referrerPolicy="no-referrer";
   img.addEventListener("error",next,{once:true});badge.replaceChildren(img);img.src=url;return;
  }
  initials();
 }
 next();
 if(sender){sender.classList.add("df-chat-portrait-host");sender.prepend(badge);}
 else if(header){header.prepend(badge);}
 else{
  // Custom cards without the core header: a self-contained identity line.
  const line=doc.createElement("div");line.className="df-chat-portrait-line";const name=doc.createElement("strong");name.textContent=alias;line.append(badge,name);root.prepend(line);
 }
 if(context.showPlayer&&info.author?.name&&info.author.name!==alias&&sender&&message.style!==styles().OOC){
  const label=doc.createElement("small");label.className="df-chat-portrait-player";label.textContent=" · "+info.author.name;sender.append(label);
 }
 return badge;
}
export function currentTokenSpeaker(){return selectedSpeaker(globalThis.canvas?.tokens?.controlled,game.user,globalThis.canvas?.scene?.id);}
export function registerChatSpeaker(){
 Hooks.once("init",()=>{
  const options={scope:"client",config:true};
  game.settings.register(ID,"chatPortraitEnabled",{...options,name:"Chat portraits",hint:"Show an identity portrait beside visible chat messages. Reload to apply to messages already displayed.",type:Boolean,default:true});
  game.settings.register(ID,"chatPortraitSource",{...options,name:"Chat portrait image",hint:"Choose the preferred image for character messages. OOC uses the player avatar. Missing images fall back safely.",type:String,choices:{token:"Token art",actor:"Character portrait",avatar:"Player avatar"},default:"token"});
  game.settings.register(ID,"chatPortraitSize",{...options,name:"Chat portrait size",hint:"Portrait size in pixels. Applies to newly rendered messages.",type:Number,range:{min:24,max:56,step:4},default:40});
  game.settings.register(ID,"chatPortraitColor",{...options,name:"Player-colored portrait border",type:Boolean,default:true});
  game.settings.register(ID,"chatPortraitPlayer",{...options,name:"Show player name beside character",type:Boolean,default:false});
 });
 Hooks.on("chatMessage",(_log,text,data)=>{
  const speaker=typedSpeaker(text,globalThis.canvas?.tokens?.controlled,game.user,globalThis.canvas?.scene?.id);
  if(speaker&&data)Object.assign(data,{speaker,style:/^\/(?:em|emote|me)\s/i.test(String(text).trim())?styles().EMOTE:styles().IC});
 });
 Hooks.on("renderChatMessageHTML",(m,html)=>{
  try{
   // Allow an independently installed portrait module to own its own UI, not two portraits.
   if(game.modules?.get?.("chat-portrait")?.active)return;
   renderPortrait(m,html,{user:game.user,scenes:game.scenes,actors:game.actors,users:game.users,sceneId:globalThis.canvas?.scene?.id??null,route:src=>foundry.utils.getRoute(src),enabled:setting("chatPortraitEnabled",true),source:setting("chatPortraitSource","token"),size:setting("chatPortraitSize",40),playerColor:setting("chatPortraitColor",true),showPlayer:setting("chatPortraitPlayer",false)});
  }catch(e){console.warn("Deedforged chat portrait:",e);}
 });
}
