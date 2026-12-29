// Read-only diagnostics. No sidebar handlers, tab activation, mutation
// observers, application hooks, global listeners or automatic recovery.
const SELECTOR='nav [data-tab], #sidebar-tabs [data-tab], [data-tab][data-group="primary"]';
const rootOf=sidebar=>sidebar?.element?.querySelectorAll?sidebar.element:globalThis.document?.getElementById("sidebar");
function describe(el){
 if(!el)return null;
 return {tag:el.tagName,id:el.id??"",classes:typeof el.className==="string"?el.className:""};
}
function layout(el){
 const css=el?.ownerDocument?.defaultView?.getComputedStyle?.(el);
 return {hidden:!!el?.hidden,display:css?.display??null,visibility:css?.visibility??null,rectCount:el?.getClientRects?.().length??null};
}
export function sidebarDiagnostics(sidebar=globalThis.ui?.sidebar){
 const root=rootOf(sidebar),declared=sidebar?.constructor?.TABS;
 const tabs=[...root?.querySelectorAll?.(SELECTOR)??[]].filter(b=>b.dataset?.tab&&b.matches?.("button, a, [role=tab], [data-action=tab], [data-action=changeTab]")).map(button=>{
  const r=button.getBoundingClientRect?.(),doc=button.ownerDocument;
  const hit=r&&doc?.elementFromPoint?.(r.left+r.width/2,r.top+r.height/2);
  return {id:button.dataset.tab,group:button.dataset.group??null,action:button.dataset.action??null,selected:button.classList?.contains?.("active")??false,disabled:!!button.disabled,layout:layout(button),clickReachesButton:hit?button.contains(hit):null,hit:describe(hit)};
 });
 const panels=[...root?.querySelectorAll?.(".tab[data-tab], [data-tab][data-group]")??[]].filter(el=>!el.matches?.("button, a, [role=tab]")).map(el=>({id:el.id,tab:el.dataset?.tab,group:el.dataset?.group,selected:el.classList?.contains?.("active")??false,layout:layout(el)}));
 return {system:globalThis.game?.system?.version,foundry:globalThis.game?.version,activeTab:sidebar?.tabGroups?.primary,tabGroups:{...sidebar?.tabGroups},expanded:sidebar?.expanded,tabRoot:root?.id,declaredTabs:declared?Object.keys(declared):[],tabs,panels,
  chatEditor:!!globalThis.ui?.chat?.element?.querySelector?.("#chat-message"),
  inlineDiceTray:!!root?.querySelector?.(".df-chat-dice, .df-native-tray"),
  detachedDiceTray:!!globalThis.document?.getElementById?.("deedforged-free-dice"),
  activeModules:[...(globalThis.game?.modules??new Map()).values()].filter(m=>m.active).map(m=>m.id)};
}
