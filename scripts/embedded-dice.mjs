// The existing free-dice window owns the pool, calculator and native roll logic.
// This file only decides where the controls appear.
import { FACES, MODES, openDiceTray, wireDicePanel } from "./chat-dice.mjs";
import { applyTheme } from "./themes.mjs";

const system = "deedforged";
const preference = "embedFreeDice";
const collapsed = "collapseFreeDice";
const template = "systems/deedforged/templates/embedded-dice.hbs";

// Foundry moves its composer between the sidebar, notifications and popout.
// Follow the real input without ever moving it or touching the tab buttons.
export function findComposer(doc) {
  const input = doc.getElementById("chat-message");
  if (!input?.isConnected || !input.parentElement) return null;
  if (input.closest("#chat-notifications, .chat-notifications, nav, .tabs, [data-df-tray]")) return null;
  // A rich-text editor may wrap the native input. Stay outside the editable area.
  const wrapper = input.closest("prose-mirror, .editor, [contenteditable=true]") ?? input;
  if (!wrapper.parentElement || wrapper.parentElement.closest("[contenteditable=true]")) return null;
  return wrapper;
}

async function makePanel(doc) {
  const html = await foundry.applications.handlebars.renderTemplate(template, {
    faces:FACES, modes:Object.entries(MODES).map(([id,label])=>({id,label}))
  });
  const fragment = doc.createElement("template");
  fragment.innerHTML = html.trim();
  const panel = fragment.content.firstElementChild;
  if (!panel?.matches("[data-df-tray]")) throw Error("Invalid embedded tray template");
  wireDicePanel(panel);
  const toggle = panel.querySelector("[data-fold]");
  function fold(value) {
    panel.classList.toggle("df-folded",value);
    toggle.setAttribute("aria-expanded",String(!value));
  }
  fold(game.settings.get(system,collapsed));
  toggle.addEventListener("click",()=>{
    const next = !panel.classList.contains("df-folded");
    fold(next);
    game.settings.set(system,collapsed,next).catch(console.warn);
  });
  panel.querySelector("[data-pop]").addEventListener("click",()=>{
    openDiceTray().catch(error=>ui.notifications.warn(error.message));
  });
  return panel;
}

// Only one view may edit the shared dice pool. Closing the detached window
// rebuilds the embedded controls from the latest counts and modifier.
export function createDock({doc, build=makePanel, paint=applyTheme, schedule=callback=>requestAnimationFrame(callback)}) {
  let enabled=false, detached=false, queued=false, panel=null, loading=null;
  function remove() {
    panel?.remove();
    panel=null;
    loading=null;
  }
  function arrange() {
    queued=false;
    if (!enabled || detached) return;
    const anchor=findComposer(doc);
    if (!anchor) {
      panel?.remove();
      return;
    }
    if (!panel) {
      if (loading) return;
      // The user might change tabs or turn off the tray during the first fetch.
      const request=loading=build(doc);
      request.then(result=>{
        if (request!==loading) return;
        loading=null;
        panel=result;
        queue();
      }).catch(error=>{
        if (request!==loading) return;
        loading=null;
        console.warn("Deedforged | Unable to build inline dice. Use the toolbar tray.",error);
      });
      return;
    }
    if (anchor.previousElementSibling===panel) return;
    paint(panel);
    anchor.before(panel);
  }
  function queue() {
    // Let Foundry finish its render before checking the live composer.
    if (!enabled || detached || queued) return;
    queued=true;
    schedule(()=>{
      try { arrange(); }
      catch (error) {
        remove();
        console.warn("Deedforged | Could not dock dice. The toolbar tray is still available.",error);
      }
    });
  }
  return {
    queue,
    enable(value) { enabled=value; if (enabled) queue(); else remove(); },
    pop(value) { detached=value; if (detached) remove(); else queue(); }
  };
}

export function registerDock(hooks) {
  let dock;
  hooks.once("init",()=>{
    game.settings.register(system,preference,{
      name:"Show free dice above chat",
      hint:"Turn off to use only the separate dice tray in Token Controls.",
      scope:"client", config:true, type:Boolean, default:true,
      onChange:value=>dock?.enable(value)
    });
    game.settings.register(system,collapsed,{scope:"client",config:false,type:Boolean,default:false});
  });
  hooks.once("ready",()=>{
    dock=createDock({doc:document});
    dock.pop(!!document.getElementById("deedforged-free-dice"));
    dock.enable(game.settings.get(system,preference));
  });
  hooks.on("renderChatInput",()=>dock?.queue());
  hooks.on("renderChatLog",()=>dock?.queue());
  hooks.on("renderDeedforgedDiceTray",(_app,element)=>{
    dock?.pop(true);
    const panel=element.querySelector(".df-detached-dice-panel");
    if (panel) applyTheme(panel);
  });
  hooks.on("closeDeedforgedDiceTray",()=>dock?.pop(false));
}

if (globalThis.Hooks) registerDock(Hooks);
