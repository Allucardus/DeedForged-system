import {safeImagePath} from "./chat-tools.mjs";
let timer,preview;
function clear(){clearTimeout(timer);preview?.remove();preview=null;}
function show(path,label){clear();const safe=safeImagePath(path);if(!safe||safe.remote||typeof document==="undefined")return;timer=setTimeout(()=>{const box=document.createElement("aside");box.className="df-image-hover";const img=document.createElement("img");img.src=foundry.utils.getRoute(safe.src);img.alt=label??"Artwork";const caption=document.createElement("div");caption.textContent=label??"Artwork";box.append(img,caption);document.body.append(box);preview=box;},450);}
export function tokenArt(t,user){if(!t||t.isVisible===false||t.visible===false||t.document?.hidden&&!user.isGM)return null;const a=t.actor;return a&&(user.isGM||a.isOwner||a.testUserPermission?.(user,"OBSERVER"))?a.img||t.document.texture.src:t.document?.texture?.src;}
export function registerImageHover(){
 Hooks.on("hoverToken",(token,hovered)=>{if(!hovered)return clear();const art=tokenArt(token,game.user);if(art)show(art,token.name);});
 Hooks.on("canvasTearDown",clear);
 if(typeof document!=="undefined"){document.addEventListener("pointerover",e=>{const im=e.target.closest?.(".deedforged img");if(!im||im.closest(".df-native-tray"))return;show(im.getAttribute("src"),im.alt||im.title||"Artwork");});document.addEventListener("pointerout",e=>{if(e.target.closest?.(".deedforged img"))clear();});document.addEventListener("keydown",e=>{if(e.key==="Escape")clear();});}
}
