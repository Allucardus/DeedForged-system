import {CHARGE_CR} from "./charge-rules.mjs";
const tags=i=>String(i?.system?.tags??"").toLowerCase().split(/[,;\s]+/);
export const passiveWard=i=>i?.type==="ability"&&tags(i).some(t=>t.startsWith("conc-ward-"));
export function chargeDomain(i){const name=String(i?.system?.rollSkill??i?.system?.parent??"").toLowerCase();return name==="arcana"||name==="religion"?"magic":name==="technology"||name==="crafting"||name==="piloting"?"technology":"other";}
export const domainMatches=(scope,domain)=>scope==="any"||scope===domain;
export function wardBonus(items,track,domain){return Number(items.some(i=>tags(i).some(t=>t==="conc-ward-"+track||t==="conc-ward-"+domain||t==="conc-ward-any")));}
export function intervention(i){for(const t of tags(i)){const m=/^conc-(disrupt|pressure)-(any|magic|technology)-(ph|mh)-([012])$/.exec(t);if(m)return {kind:m[1],scope:m[2],track:m[3],modifier:Number(m[4])};}return null;}
export function concentrationCR({ward=0,pressure=0,modifier=0}={}){return Math.max(2,CHARGE_CR+Math.min(2,Math.max(0,pressure,modifier))-Math.min(1,Math.max(0,ward)));}
