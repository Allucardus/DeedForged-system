import test from "node:test";
import assert from "node:assert/strict";
import * as S from "../scripts/chat-speaker.mjs";
import {recipientOptions,gmRecipientIds,selectedRecipientIds,recipientMarkup,selectRecipients,isMessageRecipient} from "../scripts/chat-tools.mjs";
import {partitionRecipients} from "../scripts/language-crypto.mjs";
const all=[{id:"player",name:"Player"},{id:"other",name:"Other"},{id:"gm",name:"Game Master",isGM:true,active:true},{id:"gm2",name:"Second GM",isGM:true}];
test("GM quick recipient choice excludes sender, selects only GMs and keeps the explicit selection",()=>{
 assert.deepEqual(gmRecipientIds(all,"player"),["gm","gm2"]);
 assert.deepEqual(gmRecipientIds(all,"gm"),["gm2"]);
 assert.deepEqual(gmRecipientIds([{id:"gm",isGM:true}],"gm"),[]);
 assert.ok(!recipientOptions(all,"player").some(u=>u.id==="player"));
 assert.deepEqual(selectedRecipientIds(all,"player",{to_player:true,to_other:true,to_gm:true,to_missing:true}),["gm","other"]);
 const checkboxes=Object.fromEntries(recipientOptions(all,"player").map(u=>["to_"+u.id,{checked:true}]));
 let events=0;selectRecipients({elements:{namedItem:k=>checkboxes[k]},dispatchEvent:e=>{assert.equal(e.type,"change");events++;}},recipientOptions(all,"player"),gmRecipientIds(all,"player"));
 assert.equal(checkboxes.to_other.checked,false);assert.equal(checkboxes.to_gm.checked,true);assert.equal(checkboxes.to_gm2.checked,true);assert.equal(events,1);
 const markup=recipientMarkup(all,"player",{});assert.match(markup,/GM only/);assert.match(markup,/Game Master \(GM\)/);assert.doesNotMatch(markup,/name="to_player"/);
 assert.match(recipientMarkup([all[2]],"gm",{}),/data-df-gm-only disabled/);
 assert.match(recipientMarkup([all[2]],"gm",{}),/No other GM account/);
 assert.deepEqual(partitionRecipients(all,gmRecipientIds(all,"player"),"unknown","player"),{audience:["player","gm","gm2"],clear:["player","gm","gm2"]});
});
test("v14 author field and user alias resolve with correct IDs",()=>{
 const gm=all[2],users=new Map([[gm.id,gm]]);
 assert.equal(S.chatAuthor({author:gm.id},users),gm);
 assert.equal(S.chatAuthor({user:gm},users),gm);
 assert.equal(S.chatAuthorId({author:gm}),gm.id);
 assert.deepEqual(S.chatAuthorData({schema:{fields:{author:{}}}},"gm"),{author:"gm"});
 assert.deepEqual(S.chatAuthorData({schema:{fields:{user:{}}}},"gm"),{user:"gm"});
});
test("chat portrait prioritization, visibility and missing/deleted token tolerance",()=>{
 const gm={id:"gm",avatar:"portraits/gm.webp",color:"#ffaa00",isGM:true},p={id:"p"};
 const actor={id:"a",img:"art/actor.webp",testUserPermission:()=>true};
 const token={id:"t",actor,texture:{src:"art/token.webp"},object:{isVisible:true},hidden:false};
 const ctx={user:p,scenes:new Map([["s",{tokens:new Map([["t",token]])}]]),actors:new Map([["a",actor]]),users:new Map([["gm",gm]]),sceneId:"s"};
 const message={author:gm,speaker:{scene:"s",token:"t",actor:"a",alias:"Guard"},style:2,visible:true,isContentVisible:true};
 assert.deepEqual(S.portraitCandidates(message,ctx),["art/token.webp","art/actor.webp","portraits/gm.webp"]);
 assert.equal(S.portraitSource(message,{...ctx,source:"actor"}),"art/actor.webp");
 assert.equal(S.portraitSource({...message,style:1},ctx),"portraits/gm.webp");
 assert.equal(S.portraitSource({...message,speaker:{actor:"a"}},ctx),"art/actor.webp");
 assert.equal(S.portraitSource({...message,speaker:{actor:"a"},blind:true},ctx),null);
 assert.equal(S.portraitSource({...message,whisper:[{id:"other"}]},ctx),null);
 assert.equal(S.portraitSource({...message,whisper:[{id:"p"}]},ctx),"art/token.webp");
 token.hidden=true;assert.equal(S.portraitSource(message,ctx),null);assert.equal(S.portraitSource(message,{...ctx,user:gm}),"art/token.webp");
 token.hidden=false;token.object.isVisible=false;assert.equal(S.portraitSource(message,ctx),null);
 token.object.isVisible=true;actor.testUserPermission=()=>false;
 assert.equal(S.portraitSource(message,{...ctx,sceneId:"other"}),null);
 assert.equal(S.portraitSource({...message,speaker:{actor:"a"}},ctx),"portraits/gm.webp");
 for(const url of ["https://example.com/x.webp","../private.png","assets/%252e%252e/private.png","data:image/png;base64,x","assets/no.svg"])assert.equal(S.localPortraitPath(url),null);
});
test("private message eligibility rejects outsiders and supports Foundry User documents",()=>{
 const m={getFlag:()=>({mode:"ic"}),whisper:[{id:"gm"},"p"],visible:true};
 assert.equal(isMessageRecipient(m,"gm"),true);
 assert.equal(isMessageRecipient(m,"p"),true);
 assert.equal(isMessageRecipient(m,"outsider"),false);
 assert.equal(isMessageRecipient({...m,visible:false},"gm"),false);
 assert.equal(S.canDecorate(m,{id:"outsider",isGM:true}),false);
});
test("native registration uses only per-message and chat input hooks, settings registered on init",()=>{
 const events=[],settings=[];
 globalThis.Hooks={on:(n,f)=>events.push([n,f]),once:(n,f)=>events.push([n,f])};
 globalThis.game={settings:{register:(...args)=>settings.push(args)}};
 try{
  S.registerChatSpeaker();
  assert.deepEqual(events.map(x=>x[0]),["init","chatMessage","renderChatMessageHTML"]);
  events[0][1]();assert.equal(settings.length,5);assert.ok(settings.every(x=>x[2].scope==="client"));
 }finally{delete globalThis.Hooks;delete globalThis.game;}
});

test("message-local renderer creates one portrait, retries broken image and preserves surrounding chat markup",()=>{
 class El{
  constructor(tag,doc){this.tag=tag;this.ownerDocument=doc;this.children=[];this.classes=new Set();this.classList={add:c=>this.classes.add(c)};this.style={setProperty:(k,v)=>{this[k]=v}};this.events={};}
  set className(value){this.classes=new Set(value.split(/\s+/));}
  get className(){return [...this.classes].join(" ");}
  get textContent(){return this.text??this.children.map(x=>x.textContent).join("");}
  set textContent(value){this.text=String(value);}
  setAttribute(k,v){this[k]=v;}
  addEventListener(n,fn){this.events[n]=fn;}
  append(...items){this.children.push(...items);}
  prepend(...items){this.children.unshift(...items);}
  replaceChildren(...items){this.children=items;this.text=undefined;}
  querySelector(selector){
   const s=selector.split(",").map(x=>x.trim());
   const matches=el=>s.some(x=>x.startsWith(".")&&el.classes.has(x.slice(1))||x===":scope > header"&&el.tag==="header");
   for(const child of this.children){if(matches(child))return child;const found=child.querySelector(selector);if(found)return found;}
   return null;
  }
 }
 const doc={createElement:tag=>new El(tag,doc)},root=doc.createElement("article"),header=doc.createElement("header"),sender=doc.createElement("h4"),body=doc.createElement("div");
 header.className="message-header";sender.className="message-sender";sender.textContent="Guard";body.className="message-content";body.textContent="Attack result";header.append(sender);root.append(header,body);
 const gm={id:"gm",avatar:"art/backup.webp",color:"#bb9933"},actor={img:"art/actor.webp",testUserPermission:()=>true},token={actor,texture:{src:"art/token.webp"},object:{isVisible:true}};
 const ctx={user:{id:"p"},scenes:new Map([["s",{tokens:new Map([["t",token]])}]]),users:new Map([["gm",gm]]),sceneId:"s",route:x=>"/"+x,size:40};
 const message={speaker:{scene:"s",token:"t",alias:"Guard"},author:gm,style:2};
 const badge=S.renderPortrait(message,root,ctx);
 assert.ok(badge);assert.equal(badge["--df-portrait-size"],"40px");assert.equal(badge["--df-portrait-border"],"#bb9933");assert.equal(sender.children[0],badge);assert.equal(badge.children[0].src,"/art/token.webp");
 badge.children[0].events.error();assert.equal(badge.children[0].src,"/art/actor.webp");
 badge.children[0].events.error();assert.equal(badge.children[0].src,"/art/backup.webp");
 badge.children[0].events.error();assert.equal(badge.textContent,"G");
 assert.equal(S.renderPortrait(message,root,ctx),null);assert.equal(sender.children.length,1);assert.equal(body.textContent,"Attack result");
 const alternate=doc.createElement("article");S.renderPortrait(message,alternate,ctx);assert.ok(alternate.querySelector(".df-chat-portrait-line"));
 const hidden=doc.createElement("article");token.hidden=true;assert.equal(S.renderPortrait(message,hidden,ctx),null);assert.equal(hidden.children.length,0);
});
