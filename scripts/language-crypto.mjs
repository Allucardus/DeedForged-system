import {knownLanguages,listLanguages} from "./identity.mjs";
// Original language envelopes. Never write clear message text or its key into
// a ChatMessage. Unauthorized recipients receive a static language mask.
const utf=new TextEncoder(),dec=new TextDecoder();
const encode=b=>btoa(Array.from(new Uint8Array(b),x=>String.fromCharCode(x)).join(""));
const decode=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
export const normalizedLanguage=s=>String(s??"").trim().normalize("NFKC").toLowerCase();
export const languageList=listLanguages;
export const knowsLanguage=(user,language)=>!!user?.isGM||(user?.character?knownLanguages(user.character.system):languageList(user?.getFlag?.("deedforged","messengerLanguages"))).some(x=>normalizedLanguage(x)===normalizedLanguage(language));
export function partitionRecipients(users,recipientIds,language,senderId){
 const selected=new Set(recipientIds),all=users.filter(u=>selected.has(u.id)||u.isGM||u.id===senderId);
 return {audience:all.map(u=>u.id),clear:all.filter(u=>u.id===senderId||!language||knowsLanguage(u,language)).map(u=>u.id)};
}
export async function makeIdentity(){return crypto.subtle.generateKey({name:"RSA-OAEP",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},false,["encrypt","decrypt"]);}
export async function exportPublic(pair){return crypto.subtle.exportKey("jwk",pair.publicKey);}
export async function seal(payload,publicKeys){
 const key=await crypto.subtle.generateKey({name:"AES-GCM",length:256},true,["encrypt","decrypt"]),iv=crypto.getRandomValues(new Uint8Array(12)),raw=await crypto.subtle.exportKey("raw",key);
 const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,utf.encode(JSON.stringify(payload)));
 const envelopes={};for(const [id,jwk] of Object.entries(publicKeys)){const pub=await crypto.subtle.importKey("jwk",jwk,{name:"RSA-OAEP",hash:"SHA-256"},false,["encrypt"]);envelopes[id]=encode(await crypto.subtle.encrypt({name:"RSA-OAEP"},pub,raw));}
 return {v:1,iv:encode(iv),ciphertext:encode(ciphertext),envelopes};
}
export async function unseal(payload,id,privateKey){
 if(payload?.v!==1||!Object.hasOwn(payload.envelopes??{},id))return null;
 try{const raw=await crypto.subtle.decrypt({name:"RSA-OAEP"},privateKey,decode(payload.envelopes[id])),key=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:decode(payload.iv)},key,decode(payload.ciphertext))));}catch{return null;}
}
// A random, non-reversible mask; no substitution cipher and no plaintext length metadata.
export function languageMask(){const syllables=["vra","thol","esh","miri","zal","keth","oru","nin","sai","dren","yor","besh"];const bytes=crypto.getRandomValues(new Uint8Array(24));return Array.from({length:8},(_,k)=>[0,1,2].map(j=>syllables[bytes[k*3+j]%syllables.length]).join("")).join(" ")+".";}
