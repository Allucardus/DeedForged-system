// Native Foundry chat portraits and controlled-token speaker routing.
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
export function portraitSource(message,{user,scenes,actors,users}){
 if(message.visible===false||message.isContentVisible===false)return null;
 const privateFlag=message.getFlag?.("deedforged","privateMessenger");
 if(privateFlag&&!Array.from(message.whisper??[]).some(x=>(typeof x==="string"?x:x.id)===user?.id))return null;
 const speaker=message.speaker??{},scene=scenes?.get?.(speaker.scene),token=scene?.tokens?.get?.(speaker.token);
 const actor=token?.actor??actors?.get?.(speaker.actor),author=typeof message.user==="string"?users?.get?.(message.user):message.user;
 const canSeeActor=user?.isGM||actor?.testUserPermission?.(user,"OBSERVER");
 const visibleToken=token&&(user?.isGM||(!token.hidden&&token.visible!==false));
 // Never expose an image from a hidden token, including through its actor link.
 if(token&&!visibleToken)return null;
 return localPortraitPath(visibleToken?token.texture?.src:null)??localPortraitPath(canSeeActor?actor?.img:null)??localPortraitPath(author?.avatar??author?.img);
}
export function renderPortrait(message,html,context){
 const root=html?.querySelector?html:html?.[0];if(!root||root.hidden||message.visible===false||message.isContentVisible===false)return;
 const flag=message.getFlag?.("deedforged","privateMessenger");if(flag&&!Array.from(message.whisper??[]).some(x=>(typeof x==="string"?x:x.id)===context.user?.id))return;
 const sender=root.querySelector(".message-sender")??root.querySelector(".message-header");if(!sender||root.querySelector(".df-chat-portrait-wrap"))return;
 const alias=String(message.speaker?.alias??sender.textContent??"").trim();
 const badge=document.createElement("span");badge.className="df-chat-portrait-wrap";badge.title=alias;badge.setAttribute("aria-hidden","true");
 const initials=()=>{badge.replaceChildren();badge.textContent=alias.slice(0,1).toUpperCase()||"•";};
 const src=portraitSource(message,context);
 if(src){const img=document.createElement("img");img.className="df-chat-portrait";img.alt="";img.loading="lazy";img.referrerPolicy="no-referrer";img.addEventListener("error",initials,{once:true});img.src=context.route(src);badge.append(img);}else initials();
 sender.prepend(badge);
}
export function currentTokenSpeaker(){return selectedSpeaker(globalThis.canvas?.tokens?.controlled,game.user,globalThis.canvas?.scene?.id);}
export function registerChatSpeaker(){
 Hooks.on("chatMessage",(_log,text,data)=>{
  const speaker=typedSpeaker(text,globalThis.canvas?.tokens?.controlled,game.user,globalThis.canvas?.scene?.id);
  if(speaker&&data)Object.assign(data,{speaker,style:/^\/(?:em|emote|me)\s/i.test(String(text).trim())?(globalThis.CONST?.CHAT_MESSAGE_STYLES?.EMOTE??3):(globalThis.CONST?.CHAT_MESSAGE_STYLES?.IC??2)});
 });
 Hooks.on("renderChatMessageHTML",(m,html)=>renderPortrait(m,html,{user:game.user,scenes:game.scenes,actors:game.actors,users:game.users,route:src=>foundry.utils.getRoute(src)}));
}
