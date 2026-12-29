import {PreserveView} from "./view-state.mjs";

const {StringField,ArrayField}=foundry.data.fields;
const text=()=>new StringField({required:true,nullable:false,initial:""});
class OriginData extends foundry.abstract.TypeDataModel {
  static defineSchema(){return {description:text(),sourceBook:text()};}
}
class AncestryData extends OriginData {}
class BackgroundData extends OriginData {}
class TraitData extends OriginData {
  static defineSchema(){
    return {...super.defineSchema(),originUuids:new ArrayField(text(),{required:true,nullable:false,initial:()=>[]})};
  }
}
export const originModels=Object.freeze({ancestry:AncestryData,background:BackgroundData,originTrait:TraitData});
const isSource=type=>type==="ancestry"||type==="background";
const label=type=>game.i18n.localize("TYPES.Item."+type);

// Index only visible sources. Never load entire compendiums while editing a trait.
export function originSources(){
  const sources=[];
  for(const item of game.items){
    if(isSource(item.type)&&item.visible) sources.push({uuid:item.uuid,name:item.name,type:item.type,location:"World"});
  }
  for(const pack of game.packs.values()){
    if(pack.documentName!=="Item"||!pack.visible)continue;
    for(const item of pack.index.values()){
      if(isSource(item.type))sources.push({uuid:pack.getUuid(item._id),name:item.name,type:item.type,location:pack.metadata.label});
    }
  }
  return sources.sort((a,b)=>a.type.localeCompare(b.type)||a.name.localeCompare(b.name));
}

// Preserve unresolved links when editing another field or linking a new source.
export function originChoices(links,sources){
  const index=new Map(sources.map(s=>[s.uuid,s]));
  const selected=new Set(links);
  return {
    available:sources.filter(s=>!selected.has(s.uuid)),
    linked:[...selected].map(uuid=>index.get(uuid)??{uuid,missing:true})
  };
}

async function editLink(sheet,uuid,add){
  const item=sheet.document;
  if(!sheet.isEditable||item.type!=="originTrait"||!uuid)return;
  const links=new Set(item.system.originUuids);
  if(add){
    if(!originSources().some(s=>s.uuid===uuid))return ui.notifications.warn("Reopen this trait to refresh available origins.");
    links.add(uuid);
  }else links.delete(uuid);
  await item.update({"system.originUuids":[...links]});
}

const {api,sheets}=foundry.applications;
export class OriginSheet extends PreserveView(api.HandlebarsApplicationMixin(sheets.ItemSheetV2)){
  static DEFAULT_OPTIONS={
    classes:["deedforged","df-item"],position:{width:520,height:570},window:{resizable:true},
    form:{submitOnChange:true,closeOnSubmit:false},
    actions:{
      linkOrigin(){return editLink(this,this.element.querySelector("[data-origin-choice]")?.value,true);},
      unlinkOrigin(event,target){return editLink(this,target.dataset.uuid,false);}
    }
  };
  static PARTS={main:{template:"systems/deedforged/templates/origin-item.hbs",scrollable:[".df-scroll"]}};
  async _prepareContext(options){
    const ctx=await super._prepareContext(options),doc=this.document;
    const trait=doc.type==="originTrait";
    const choices=trait?originChoices(doc.system.originUuids,originSources()):{linked:[],available:[]};
    const row=s=>({...s,caption:s.missing?"Unavailable origin ("+s.uuid+")":label(s.type)+" · "+s.name+" ("+s.location+")"});
    return {...ctx,doc,sys:doc.system,canEdit:this.isEditable,kind:label(doc.type),trait,
      linked:choices.linked.map(row),available:choices.available.map(row)};
  }
}
