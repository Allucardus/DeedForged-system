// Native sidebar recovery. Never replace core handlers, show forbidden tabs,
// or change navigation until the user asks for a visible, enabled native tab.
import * as E from "./engine.mjs";
const SELECTOR='nav [data-tab], #sidebar-tabs [data-tab], [data-tab][data-group="primary"]';
const installed=new WeakSet();
let sequence=0;
const rootOf=sidebar=>sidebar?.element?.querySelectorAll?sidebar.element:globalThis.document?.getElementById("sidebar");
const currentTab=s=>s?.tabGroups?.primary;
const enabled=()=>{try{return game.settings.get(E.ID,"sidebarRecovery")!==false;}catch{return true;}};
function visibleButton(b){
 if(!b||!b.dataset?.tab||!b.matches?.("button, a, [role=tab]")||b.disabled||b.getAttribute?.("aria-disabled")==="true"||b.closest?.("[hidden], [inert]"))return false;
 if(b.dataset.group&&b.dataset.group!=="primary")return false;
 if(b.getClientRects?.().length===0)return false;
 const css=b.ownerDocument?.defaultView?.getComputedStyle?.(b);
 return !css||css.visibility!=="hidden"&&css.display!=="none";
}
export function sidebarTabs(sidebar=globalThis.ui?.sidebar){
 const root=rootOf(sidebar);if(!root?.querySelectorAll)return [];
 const declared=sidebar.constructor?.TABS;
 return [...root.querySelectorAll(SELECTOR)].filter(b=>visibleButton(b)&&(!declared||Object.hasOwn(declared,b.dataset.tab))).map(b=>({
  id:b.dataset.tab,label:b.getAttribute("aria-label")??b.getAttribute("data-tooltip")??b.title??b.textContent??b.dataset.tab,button:b
 }));
}
export function requestedTab(event,sidebar){
 if(event.button!==0||event.shiftKey||event.altKey||event.ctrlKey||event.metaKey)return null;
 const b=event.target?.closest?.(SELECTOR);
 return sidebarTabs(sidebar).find(t=>t.button===b)?.id??null;
}
function popped(sidebar,id){const p=sidebar?.popouts?.[id]??sidebar?.popouts?.get?.(id);return !!(p&&(p.rendered||p.element?.isConnected));}
export async function showSidebarTab(id,sidebar=globalThis.ui?.sidebar){
 if(!sidebarTabs(sidebar).some(t=>t.id===id)||popped(sidebar,id)||typeof sidebar?.changeTab!=="function")return false;
 if(currentTab(sidebar)!==id)await sidebar.changeTab(id,"primary");
 if(currentTab(sidebar)===id){if(sidebar.expanded===false)sidebar.expand?.();return true;}
 return false;
}
export function attachSidebarRecovery(sidebar=globalThis.ui?.sidebar,{schedule=f=>setTimeout(f,90),onError=e=>console.warn("Deedforged sidebar recovery",e)}={}){
 const root=rootOf(sidebar);if(!root?.addEventListener||installed.has(root))return;
 installed.add(root);
 root.addEventListener("click",event=>{
  // Capture only the requested tab ID. Let native handlers complete normally.
  // Never prevent, stop or intercept other events. Rapid clicks cancel retries.
  const id=requestedTab(event,sidebar);if(!id)return;
  const ticket=++sequence;
  if(!enabled()||id===currentTab(sidebar)||popped(sidebar,id))return;
  schedule(async()=>{
   if(ticket!==sequence||!enabled()||rootOf(sidebar)!==root||id===currentTab(sidebar)||popped(sidebar,id))return;
   try{await showSidebarTab(id,sidebar);}catch(e){onError(e);}
  });
 },{capture:true});
}
export function sidebarDiagnostics(sidebar=globalThis.ui?.sidebar){
 const root=rootOf(sidebar);
 const tabs=sidebarTabs(sidebar).map(({id,button})=>{
  const r=button.getBoundingClientRect?.(),doc=button.ownerDocument;
  const hit=r&&doc?.elementFromPoint?.(r.left+r.width/2,r.top+r.height/2);
  return {id,clickReachesButton:hit?button.contains(hit):null,hit:hit?{tag:hit.tagName,id:hit.id??"",classes:typeof hit.className==="string"?hit.className:""}:null};
 });
 return {system:globalThis.game?.system?.version,foundry:globalThis.game?.version,activeTab:currentTab(sidebar),expanded:sidebar?.expanded,
  tabRoot:root?.id,tabs,chatEditor:!!globalThis.ui?.chat?.element?.querySelector?.("#chat-message"),
  diceTray:!!globalThis.ui?.chat?.element?.querySelector?.(".df-chat-dice"),
  activeModules:[...(globalThis.game?.modules??new Map()).values()].filter(m=>m.active).map(m=>m.id)};
}
export async function openSidebarNavigator(){
 const sidebar=globalThis.ui?.sidebar,tabs=sidebarTabs(sidebar).filter(t=>!popped(sidebar,t.id));
 if(!tabs.length){E.warn(Error("No available native sidebar tabs were detected. Run game.deedforged.sidebarDiagnostics() in F12 Console."));return;}
 const r=await E.form("Open sidebar tab",'<label>Section<select name="tab">'+tabs.map(t=>'<option value="'+E.esc(t.id)+'"'+(t.id===currentTab(sidebar)?' selected':'')+'>'+E.esc(t.label||t.id)+'</option>').join("")+'</select></label>',"Open");
 if(r?.tab&&!await showSidebarTab(r.tab,sidebar))E.warn(Error("Foundry did not activate that tab. Check active modules and the F12 Console."));
}
export function registerSidebarNavigation(){
 Hooks.on("renderSidebar",app=>attachSidebarRecovery(app));
 Hooks.on("ready",()=>attachSidebarRecovery());
 Hooks.on("getSceneControlButtons",controls=>{
  const t=controls.tokens?.tools;if(!t)return;
  t.deedSidebar={name:"deedSidebar",title:"Open sidebar tab",icon:"fa-solid fa-bars",order:Object.keys(t).length,visible:true,button:true,onChange:()=>openSidebarNavigator().catch(E.warn)};
 });
}
export function registerSidebarSettings(){
 game.settings.register(E.ID,"sidebarRecovery",{name:"Sidebar navigation recovery",hint:"If a visible native sidebar tab is clicked but doesn't open, retry once using Foundry's native navigation. Disable when troubleshooting a module that changes sidebar navigation.",scope:"client",type:Boolean,config:true,default:true});
}
