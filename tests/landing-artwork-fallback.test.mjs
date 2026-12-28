import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {ART_LAYER_ID,syncLandingArtwork,removeLandingArtwork,defaultArtworkURL,artworkURL} from "../scripts/landing-artwork.mjs";
import {landingArtworkSource,landingMarkup,handleLandingAction,renderLandingHub,LANDING_ART} from "../scripts/landing.mjs";
class Node {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.listeners={};this.id="";this.parentElement=null;this.classList={add:()=>{}};}
 append(x){x.parentElement=this;this.children.push(x)}
 remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null}
 insertAdjacentElement(where,x){assert.equal(where,"afterend");const parent=this.parentElement;x.parentElement=parent;parent.children.splice(parent.children.indexOf(this)+1,0,x)}
 setAttribute(k,v){this[k]=v}
 addEventListener(k,fn){this.listeners[k]=fn}
 querySelectorAll(){return []}
 find(id){if(this.id===id)return this;for(const c of this.children){const found=c.find(id);if(found)return found;}}
}
globalThis.HTMLElement=Node;
const body=new Node("body"),wrapper=new Node("div"),board=new Node("canvas"),sidebar=new Node("aside");
board.id="board";wrapper.zIndex="0";body.append(wrapper);wrapper.append(board);body.append(sidebar);
globalThis.document={body,baseURI:"https://foundry.example/prefix/game",getElementById:id=>body.find(id),createElement:t=>new Node(t)};
globalThis.getComputedStyle=e=>({zIndex:e.zIndex??"auto"});
globalThis.canvas={app:{canvas:board}};
let dialog;
globalThis.foundry={utils:{getRoute:p=>"/prefix/"+p},applications:{api:{DialogV2:{prompt:async config=>{dialog=config;return {}}}}}};
globalThis.game={user:{isGM:false},actors:[],journal:[],scenes:[],settings:{get:()=>({})},world:{title:"Test"},system:{version:"0.2.7"}};
const scene={id:"home",flags:{deedforged:{landingScene:true}},levels:[]};
assert.equal(landingArtworkSource(scene),LANDING_ART);
const layer=syncLandingArtwork(scene,LANDING_ART);
assert.equal(layer.parentElement,body,"art is outside the canvas wrapper");
assert.deepEqual(body.children,[wrapper,layer,sidebar],"native controls remain after artwork");
const img=layer.children[0];
assert.equal(img.src,defaultArtworkURL());
assert.ok(layer.style.backgroundImage.startsWith('url("data:image/jpeg;base64,'));
img.listeners.error();assert.ok(img.src.startsWith("data:image/jpeg;base64,"));
const bytes=Buffer.from(img.src.split(",")[1],"base64");assert.equal(bytes[0],255);assert.equal(bytes[1],216);assert.equal(bytes.at(-2),255);assert.equal(bytes.at(-1),217);assert.ok(bytes.length>10000);
assert.equal(syncLandingArtwork(scene,LANDING_ART),layer,"same view does not reload artwork");
assert.ok(artworkURL("worlds/test/custom.webp").includes("/prefix/worlds/test/custom.webp"));
const custom=syncLandingArtwork(scene,"worlds/test/custom.webp");const c=custom.children[0];c.listeners.error();assert.equal(c.src,defaultArtworkURL());c.listeners.error();assert.ok(c.src.startsWith("data:image/jpeg"));
syncLandingArtwork(scene,LANDING_ART,{enabled:false});assert.equal(document.getElementById(ART_LAYER_ID),undefined);
syncLandingArtwork(scene,LANDING_ART);removeLandingArtwork();assert.equal(document.getElementById(ART_LAYER_ID),undefined);
const css=await readFile(new URL("../styles/deedforged.css",import.meta.url),"utf8");assert.match(css,/#df-landing-artwork\{[^}]+pointer-events:none/);assert.match(css,/object-fit:cover/);
assert.ok(landingMarkup({board:{},isGM:false}).includes('data-df-home="license"'));
assert.ok(landingMarkup({board:{},isGM:true}).includes('data-df-home="toggleArtwork"'));
await handleLandingAction("license");assert.ok(dialog.content.includes("TX 9-307-067"));
assert.ok(dialog.content.includes("Reserved Material"));
const notice=await readFile(new URL("../ORC-NOTICE.md",import.meta.url),"utf8");assert.ok(notice.includes("TX 9-307-067"));
console.log("PASS independent body artwork, native control order, embedded JPEG fallback, custom file fallback, hide/cleanup, ORC license access.");
