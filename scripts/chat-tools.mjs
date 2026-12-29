import {knownLanguages} from "./identity.mjs";
import {currentTokenSpeaker,chatAuthor,chatAuthorId,chatAuthorData} from "./chat-speaker.mjs";
import * as E from "./engine.mjs";
import {validatedDialog,issue,validation} from "./validated-dialog.mjs";
import * as LC from "./language-crypto.mjs";
const FLAG="deedforged",KEY="messengerKey",MSG="privateMessenger";
const esc=E.esc,users=()=>Array.from(game.users?.contents??game.users?.values?.()??game.users??[]);
export function recipientOptions(all,senderId){
 return Array.from(all??[]).filter(u=>u?.id&&u.id!==senderId).sort((a,b)=>Number(!!b.isGM)-Number(!!a.isGM)||String(a.name).localeCompare(String(b.name)));
}
export function gmRecipientIds(all,senderId){return recipientOptions(all,senderId).filter(u=>u.isGM).map(u=>u.id);}
export function selectedRecipientIds(all,senderId,raw){return recipientOptions(all,senderId).filter(u=>raw["to_"+u.id]).map(u=>u.id);}
export function recipientMarkup(all,senderId,raw){
 const options=recipientOptions(all,senderId),gms=options.filter(u=>u.isGM),players=options.filter(u=>!u.isGM);
 const row=u=>'<label class="df-recipient-'+(u.isGM?'gm':'player')+'"><input type="checkbox" name="to_'+esc(u.id)+'" '+(raw["to_"+u.id]?"checked":"")+'> <span>'+esc(u.name)+(u.isGM?' (GM)':'')+' '+(u.active?'●':'○')+'</span><small class="df-recipient-key">'+(u.getFlag?.(FLAG,KEY)?'Ready':'Key needed')+'</small></label>';
 return '<section class="df-recipient-section"><div class="df-recipient-heading"><h3>Recipients</h3><button type="button" class="df-recipient-quick" data-df-gm-only '+(!gms.length?'disabled':'')+'>GM only</button></div><h4>Game Masters</h4><div class="df-recipient-group">'+(gms.map(row).join("")||'<p>No other GM account is available.</p>')+'</div><h4>Players</h4><div class="df-recipient-group">'+(players.map(row).join("")||'<p>No other players are available.</p>')+'</div><p><small>Choose one or more people. Your own name is excluded; a copy is kept in your history. All GMs receive a readable copy for oversight.</small></p></section>';
}
export function selectRecipients(form,options,ids){
 const selected=new Set(ids);
 for(const u of options){const box=form.elements.namedItem("to_"+u.id);if(box)box.checked=selected.has(u.id);}
 form.dispatchEvent(new Event("change",{bubbles:true}));
}
const identityName=()=>String(game.world?.id??game.world?.name??"world")+":"+game.user.id;
let identityPromise,open=false,lastRead=0,unread=0;
const readKey=()=> "deedforged:read:"+identityName();
const stampRead=()=>{lastRead=Date.now();try{localStorage.setItem(readKey(),String(lastRead));}catch{} };
function db(){return new Promise((resolve,reject)=>{const req=indexedDB.open("deedforged-messenger-v1",1);req.onupgradeneeded=()=>req.result.createObjectStore("keys");req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function localIdentity(){
 if(!globalThis.crypto?.subtle||!globalThis.indexedDB)throw Error("Secure messenger requires HTTPS or localhost, Web Crypto and browser storage.");
 const d=await db(),name=identityName();
 try{let pair=await new Promise((resolve,reject)=>{const req=d.transaction("keys").objectStore("keys").get(name);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  if(!pair){pair=await LC.makeIdentity();await new Promise((resolve,reject)=>{const tx=d.transaction("keys","readwrite");tx.objectStore("keys").put(pair,name);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
  const pub=await LC.exportPublic(pair),old=game.user.getFlag(FLAG,KEY);
  if(JSON.stringify(pub)!==JSON.stringify(old))await game.user.setFlag(FLAG,KEY,pub);
  return pair;
 }finally{d.close();}
}
async function syncLanguage(){if(!game.user?.setFlag)return;const list=game.user.character?knownLanguages(game.user.character.system):[];if(JSON.stringify(game.user.getFlag(FLAG,"messengerLanguages"))!==JSON.stringify(list))await game.user.setFlag(FLAG,"messengerLanguages",list);}
const identity=()=>identityPromise??=(localIdentity().catch(e=>{identityPromise=null;throw e;}));
export function safeImagePath(raw){
 const s=String(raw??"").trim();if(!s||s.length>1000||/[\u0000-\u001f\\]/.test(s))return null;
 if(/^https:\/\//i.test(s)){try{const u=new URL(s);if(u.username||u.password||/^(?:localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2[0-9]|3[01])\.|\[)/i.test(u.hostname)||!(/\.(?:png|jpe?g|webp|gif|avif)$/i.test(u.pathname)))return null;return {src:u.href,remote:true};}catch{return null;}}
 let decoded;try{decoded=decodeURIComponent(s);}catch{return null;}
 if(decoded.includes("%")||! /^(?:systems|modules|worlds|assets|storage|icons)\//.test(decoded)||decoded.split("/").some(x=>x===".."||x==="."||x==="")||/[:?#<>"'\\]/.test(decoded)||!(/\.(?:png|jpe?g|webp|gif|avif)$/i.test(decoded)))return null;
 return {src:s,remote:false};
}
function renderImage(path,parent){
 const imgPath=safeImagePath(path);if(!imgPath)return;
 const make=()=>{const im=document.createElement("img");im.className="df-chat-image";im.alt="Shared image";im.loading="lazy";im.referrerPolicy="no-referrer";im.src=imgPath.remote?imgPath.src:foundry.utils.getRoute(imgPath.src);im.style.maxWidth="100%";parent.append(im);};
 if(imgPath.remote){const btn=document.createElement("button");btn.type="button";btn.textContent="Load external image";btn.title=new URL(imgPath.src).hostname;btn.onclick=()=>{btn.remove();make();};parent.append(btn);}else make();
}
function renderPayload(parent,payload){parent.replaceChildren();const p=document.createElement("p");p.textContent=payload.text??"";p.className="df-message-text";parent.append(p);if(payload.image)renderImage(payload.image,parent);}
const isWhisperAllowed=()=>game.user.isGM||game.user.can?.("MESSAGE_WHISPER")===true;
const flags=m=>m.getFlag?.(FLAG,MSG);
export const isMessageRecipient=(m,id)=>!!flags(m)&&m.visible!==false&&Array.from(m.whisper??[]).some(u=>(typeof u==="string"?u:u?.id??u?._id)===id);
const visible=m=>isMessageRecipient(m,game.user.id);
async function decodeMessage(m){
 const envelope=flags(m);if(!visible(m))return null;if(!Object.hasOwn(envelope.envelopes??{},game.user.id))return {text:envelope.mask??"Unfamiliar language."};
 try{return await LC.unseal(envelope,game.user.id,(await identity()).privateKey)??{text:"Encrypted message — this browser has no matching key."};}catch{return {text:"Encrypted message — secure key unavailable."};}
}
function actorForSender(){const a=globalThis.canvas?.tokens?.controlled?.map(t=>t.actor).find(a=>a?.isOwner)??game.user.character;return a?.isOwner||game.user.isGM?a:null;}
async function prepareMessage(raw){
 if(!isWhisperAllowed())throw Error("Your user role cannot send private messages.");
 const actor=actorForSender(),language=String(raw.language??"").trim(),text=String(raw.message??"").trim(),img=String(raw.image??"").trim();
 if(!text&&!img)throw Error("Enter a message or image path.");
 if(text.length>4000)throw Error("Limit messages to 4,000 characters.");
 if(img&&!safeImagePath(img))throw Error("Choose a supported local or HTTPS image path.");
 if(language&&(!actor||!knownLanguages(actor.system).some(x=>LC.normalizedLanguage(x)===LC.normalizedLanguage(language))))throw Error("The speaking character does not know that language.");
 const all=users(),selected=selectedRecipientIds(all,game.user.id,raw);
 if(!selected.length)throw Error("Choose at least one recipient.");
 const {audience,clear}=LC.partitionRecipients(all,selected,language,game.user.id);
 await identity();
 const keyset={};for(const id of clear){const u=all.find(x=>x.id===id),key=u?.getFlag?.(FLAG,KEY);if(!key)throw Error((u?.name??"Recipient")+" needs to open Deedforged Messenger in a secure browser once before receiving encrypted messages.");keyset[id]=key;}
 const envelope=await LC.seal({text,image:img,mode:raw.mode==="ic"?"ic":"ooc"},keyset);
 return {...chatAuthorData(foundry.documents.ChatMessage,game.user.id),style:raw.mode==="ic"?2:1,speaker:raw.mode==="ic"&&actor?(currentTokenSpeaker()??foundry.documents.ChatMessage.getSpeaker({actor})): {alias:game.user.name},whisper:audience,content:"<p>Deedforged private message (encrypted)</p>",flags:{[FLAG]:{[MSG]:{...envelope,language,mask:language?LC.languageMask():"Encrypted message.",mode:raw.mode==="ic"?"ic":"ooc",participants:audience}}}};
}
function partitionMissing(raw,all){const selected=selectedRecipientIds(all,game.user.id,raw);if(!selected.length)return [];const {clear}=LC.partitionRecipients(users(),selected,raw.language??"",game.user.id);return clear.filter(id=>!users().find(u=>u.id===id)?.getFlag?.(FLAG,KEY)).map(id=>issue("",(users().find(u=>u.id===id)?.name??"Recipient")+" must register their secure messenger key."));}
function history(){return Array.from(game.messages?.contents??game.messages??[]).filter(visible).slice(-50);}
function initials(data){return String(data??"").slice(0,60);}
async function historyMarkup(){
 const rows=await Promise.all(history().map(async m=>({m,data:await decodeMessage(m)})));
 return rows.map(({m,data})=>{const author=chatAuthor(m,game.users);const x=flags(m),name=initials(m.speaker?.alias??author?.name??"Speaker");return '<div class="df-message-row" data-history="'+esc(m.id)+'"><b>'+esc(name)+'</b> <small>'+esc(x.mode==="ic"?"IC":"OOC")+(x.language?" · "+esc(x.language):"")+'</small><p>'+esc(data?.text??"Encrypted")+'</p>'+(data?.image?'<small>Image attached; view in chat.</small>':'')+'<button type="button" data-reply="'+esc(m.id)+'">Reply</button></div>';}).join("");
}
function setUnread(n){unread=n;if(typeof document!=="undefined")for(const b of document.querySelectorAll('[data-tool="deedMessenger"],[data-control="deedMessenger"]')){b.title="Private messenger"+(n?" ("+n+" unread)":"");b.classList.toggle("df-unread",n>0);}}
export async function openMessenger(){
 if(open)return;if(!isWhisperAllowed()){ui.notifications.warn("Your role cannot whisper.");return;}open=true;try{
 await identity();await syncLanguage();stampRead();setUnread(0);
 let draft={mode:currentTokenSpeaker()?"ic":"ooc"};for(;;){
  const all=recipientOptions(users(),game.user.id),actor=actorForSender(),languages=actor?knownLanguages(actor.system):[],markup=await historyMarkup();
  const f=await validatedDialog({
   title:"Private messenger",label:"Send encrypted message",width:690,initial:draft,
   content:raw=>'<div class="df-messenger"><p class="df-builder-help">Private messages use secure-browser keys. Players understand languages known by their assigned character.</p><section class="df-message-history">'+(markup||"<p>No private messages yet.</p>")+'</section>'+recipientMarkup(all,game.user.id,raw)+'<div class="df-builder-grid"><label>Speak as<select name="mode"><option value="ooc" '+(raw.mode!=="ic"?"selected":"")+'>Player (OOC)</option><option value="ic" '+(raw.mode==="ic"?"selected":"")+'>Character (IC)</option></select></label><label>Language<select name="language"><option value="">No language filter</option>'+languages.map(x=>'<option value="'+esc(x)+'" '+(raw.language===x?"selected":"")+'>'+esc(x)+'</option>').join("")+'</select></label></div><label>Message<textarea rows="4" name="message" maxlength="4000">'+esc(raw.message??"")+'</textarea></label><label>Optional image path/HTTPS URL<input name="image" value="'+esc(raw.image??"")+'" placeholder="Image path or https://…"></label></div>',
   validate:raw=>validation([
    ...(!selectedRecipientIds(all,game.user.id,raw).length?[issue("","Choose a recipient, or click GM only.")]:[]),
    ...(!String(raw.message??"").trim()&&!String(raw.image??"").trim()?[issue("message","Enter a message or image.")]:[]),
    ...(raw.image&&!safeImagePath(raw.image)?[issue("image","Invalid image URL/path.")]:[]),
    ...partitionMissing(raw,all)],raw),
   wire:(root,form)=>{
    root.querySelector("[data-df-gm-only]")?.addEventListener("click",()=>selectRecipients(form,all,gmRecipientIds(all,game.user.id)));
    for(const button of root.querySelectorAll("[data-reply]"))button.addEventListener("click",()=>{
     const m=history().find(x=>x.id===button.dataset.reply);if(!m)return;
     selectRecipients(form,all,flags(m)?.participants??[]);
    });
   }
  });
  if(!f)break;
  try{await foundry.documents.ChatMessage.create(await prepareMessage(f));draft={mode:currentTokenSpeaker()?"ic":"ooc"};stampRead();setUnread(0);}catch(e){ui.notifications.warn(e.message);draft=f;}
 }
 }finally{open=false;}
}
export async function shareImage(){
 const f=await validatedDialog({title:"Share image in chat",label:"Share image",width:560,content:raw=>'<p>Only an explicit local file or HTTPS image URL is used. External images load only when a viewer clicks.</p><label>Image path<input name="path" value="'+esc(raw.path??"")+'" placeholder="worlds/…/image.webp"></label><label>Upload/paste/drop image (requires Upload New Files)<input type="file" name="upload" accept="image/png,image/jpeg,image/webp,image/gif"></label><p>Shared images are public. For a private link, use the encrypted messenger.</p><p data-upload-status></p>',validate:raw=>validation(safeImagePath(raw.path)?[]:[issue("path","Enter or upload a valid image path.")],raw),wire:(root,form)=>{
  const fileInput=form.elements.namedItem("upload"),path=form.elements.namedItem("path"),status=root.querySelector("[data-upload-status]");
  const upload=async file=>{if(!file)return;try{if(!game.user.isGM&&game.user.can?.("FILES_UPLOAD")!==true)throw Error("You do not have Upload New Files permission.");if(!/^image\/(?:png|jpeg|webp|gif)$/.test(file.type)||file.size>5*1024*1024)throw Error("Use PNG, JPG, WebP or GIF up to 5 MB.");const ext={ "image/png":"png","image/jpeg":"jpg","image/webp":"webp","image/gif":"gif"}[file.type],safe=new File([file],crypto.randomUUID()+"."+ext,{type:file.type});status.textContent="Uploading…";const result=await foundry.applications.apps.FilePicker.uploadPersistent("deedforged","",safe);const p=result.path??result.url;if(!safeImagePath(p))throw Error("Upload returned an unsupported path.");path.value=p;status.textContent="Ready";form.dispatchEvent(new Event("input",{bubbles:true}));}catch(e){status.textContent=e.message;}};
  fileInput.addEventListener("change",()=>upload(fileInput.files[0]));root.addEventListener("paste",e=>{const file=Array.from(e.clipboardData?.files??[]).find(x=>x.type.startsWith("image/"));if(file){e.preventDefault();upload(file);}});root.addEventListener("dragover",e=>e.preventDefault());root.addEventListener("drop",e=>{e.preventDefault();upload(e.dataTransfer?.files?.[0]);});
 }});
 if(!f)return;const Chat=foundry.documents.ChatMessage;if(f.audience==="gm"&&!isWhisperAllowed())throw Error("Private messages are disabled for your role.");await Chat.create({...chatAuthorData(Chat,game.user.id),speaker:currentTokenSpeaker()??Chat.getSpeaker({actor:actorForSender()}),content:"<p>Shared image</p>",flags:{[FLAG]:{sharedImage:safeImagePath(f.path).src}}});
}
export function registerChatTools(){
 Hooks.on("getSceneControlButtons",controls=>{if(!controls.tokens?.tools)return;const t=controls.tokens.tools;for(const [name,title,icon,func] of [["deedMessenger","Private messenger","fa-solid fa-envelope",openMessenger],["deedShareImage","Share image","fa-solid fa-image",shareImage]])t[name]={name,title,icon,order:Object.keys(t).length,button:true,onChange:()=>func().catch(E.warn)};});
 Hooks.on("renderChatMessageHTML",(m,html)=>{const el=html.querySelector(".message-content")??html;
  if(flags(m)){if(!visible(m)){html.hidden=true;html.style.display="none";html.replaceChildren();return;}const target=document.createElement("div");target.className="df-private-message";el.replaceChildren(target);const f=flags(m),label=document.createElement("small");label.textContent=(f.mode==="ic"?"IC":"OOC")+(f.language?" · "+f.language:"")+" · Private";el.prepend(label);decodeMessage(m).then(data=>{if(data)renderPayload(target,data);}).catch(()=>{});}
  const path=m.getFlag?.(FLAG,"sharedImage");if(path&&m.visible!==false&&m.isContentVisible!==false){renderImage(path,el);}
 });
 Hooks.on("createChatMessage",m=>{if(!visible(m))return;const author=chatAuthorId(m);if(author!==game.user.id){setUnread(unread+1);ui.notifications.info("Deedforged: new private message. Reopen messenger to refresh history.");}});
 Hooks.on("ready",()=>{if(globalThis.indexedDB&&globalThis.crypto?.subtle)identity().then(syncLanguage).catch(e=>console.warn("Deedforged secure messenger:",e.message));try{lastRead=Number(localStorage.getItem(readKey()))||0;setUnread(history().filter(m=>Number(m.timestamp)>lastRead&&chatAuthorId(m)!==game.user.id).length);}catch{}});
 Hooks.on("updateActor",(a,change)=>{if(a.id===game.user.character?.id&&("system" in change||"system.knownLanguages" in change||"system.ancestry" in change))syncLanguage().catch(E.warn);});
 Hooks.on("updateUser",(u,change)=>{if(u.id===game.user.id&&"character" in change)syncLanguage().catch(E.warn);});
}
