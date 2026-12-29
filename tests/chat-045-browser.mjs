// Optional DOM integration test. Requires Playwright and installed Chromium.
// Does not pretend to run Foundry's licensed server or actual chat template.
import {createRequire} from "node:module";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,dirname,extname} from "node:path";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";
const require=createRequire(import.meta.url);
const {chromium}=require("playwright");
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const server=createServer(async (req,res)=>{
 const pathname=new URL(req.url,"http://localhost").pathname;
 if(pathname==="/"){res.setHeader("content-type","text/html");return res.end('<!doctype html><link rel="stylesheet" href="/styles/deedforged.css"><main id="fixture"></main>');}
 const p=resolve(root,"."+pathname);
 if(!p.startsWith(root+"/")){res.statusCode=403;return res.end();}
 try{
  const type={".mjs":"text/javascript",".css":"text/css",".webp":"image/webp"}[extname(p)];
  if(type)res.setHeader("content-type",type);
  res.end(await readFile(p));
 }catch{res.statusCode=404;res.end("not found");}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
 const page=await browser.newPage({viewport:{width:760,height:850}});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("http://127.0.0.1:"+server.address().port);
 const result=await page.evaluate(async()=>{
  const S=await import("/scripts/chat-speaker.mjs"),M=await import("/scripts/chat-tools.mjs");
  const root=document.querySelector("#fixture"),asset="assets/expansions/creatures/marsh-hound-token.webp";
  const gm={id:"gm",name:"GM",avatar:asset,color:"#bb8844",isGM:true},player={id:"p",name:"Player"};
  const actor={id:"a",img:asset,testUserPermission:()=>true};
  const token={actor,texture:{src:"assets/missing-image.webp"},hidden:false,object:{isVisible:true}};
  const ctx={user:player,scenes:new Map([["s",{tokens:new Map([["t",token]])}]]),actors:new Map([["a",actor]]),users:new Map([["gm",gm]]),sceneId:"s",route:s=>"/"+s,size:40,showPlayer:true};
  const m={speaker:{scene:"s",token:"t",actor:"a",alias:"Hound"},author:gm,style:2,visible:true,isContentVisible:true};
  const card=(html)=>{const node=document.createElement("article");node.innerHTML=html;root.append(node);return node;};
  const normal=card('<header class="message-header"><h4 class="message-sender">Hound</h4></header><section class="message-content">Attack result</section>');
  S.renderPortrait(m,normal,ctx);S.renderPortrait(m,normal,ctx);
  const alternate=card('<header><div>Other heading</div></header><div class="message-content">Spoken line</div>');
  S.renderPortrait(m,alternate,ctx);
  const fallback=card('<div class="message-content">Custom card</div>');S.renderPortrait(m,fallback,ctx);
  const secret=card('<header class="message-header"><h4 class="message-sender">Hidden</h4></header>');
  S.renderPortrait({...m,whisper:["other"]},secret,ctx);
  token.hidden=true;const hidden=card('<header class="message-header"><h4 class="message-sender">Hidden token</h4></header>');S.renderPortrait(m,hidden,ctx);token.hidden=false;
  const recipientForm=document.createElement("form");
  recipientForm.innerHTML=M.recipientMarkup([gm,player,{id:"other",name:"Other Player"}],player.id,{to_other:true});
  root.append(recipientForm);
  const options=M.recipientOptions([gm,player,{id:"other",name:"Other Player"}],player.id);
  recipientForm.querySelector("[data-df-gm-only]").addEventListener("click",()=>M.selectRecipients(recipientForm,options,M.gmRecipientIds(options,player.id)));
  recipientForm.querySelector("[data-df-gm-only]").click();
  await new Promise(r=>setTimeout(r,400));
  const image=normal.querySelector(".df-chat-portrait");
  return {one:normal.querySelectorAll(".df-chat-portrait-wrap").length,visible:image?.complete&&image?.naturalWidth>0&&image.getBoundingClientRect().width>20,failedTokenRecovered:image?.src.endsWith(asset),alternate:alternate.querySelectorAll(".df-chat-portrait-wrap").length,fallback:fallback.querySelector(".df-chat-portrait-line strong")?.textContent,hidden:hidden.querySelectorAll(".df-chat-portrait-wrap").length,secret:secret.querySelectorAll(".df-chat-portrait-wrap").length,content:normal.querySelector(".message-content").textContent,selected:[...new FormData(recipientForm).keys()],currentOption:!!recipientForm.querySelector('[name="to_p"]')};
 });
 assert.deepEqual(result,{one:1,visible:true,failedTokenRecovered:true,alternate:1,fallback:"Hound",hidden:0,secret:0,content:"Attack result",selected:["to_gm"],currentOption:false});assert.deepEqual(errors,[]);
 console.log("PASS Chromium DOM: native-header and custom-card portrait, image error fallback, no duplicates, private/hidden token protection, GM-only quick selection, sender excluded.");
}finally{await browser?.close();await new Promise(r=>server.close(r));}
