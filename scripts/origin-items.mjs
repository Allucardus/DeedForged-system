import {PreserveView} from "./view-state.mjs";

const {StringField,ArrayField}=foundry.data.fields;
const text=()=>new StringField({required:true,nullable:false,initial:""});
class OriginData extends foundry.abstract.TypeDataModel {
  static defineSchema(){return {description:text(),sourceBook:text(),mechanicalTags:text()};}
}
class AncestryData extends OriginData {}
class BackgroundData extends OriginData {}
class TraitData extends OriginData {
  static defineSchema(){
    return {...super.defineSchema(),category:text(),goalIds:new ArrayField(text(),{required:true,nullable:false,initial:()=>[]}),originUuids:new ArrayField(text(),{required:true,nullable:false,initial:()=>[]})};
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
function linkedOrigins(links){
  const index=new Map(originSources().map(s=>[s.uuid,s]));
  return [...new Set(links)].map(uuid=>{
    const s=index.get(uuid);
    return s?{uuid,name:s.name,detail:label(s.type)+" · "+s.location}
      :{uuid,name:"Unavailable origin",detail:uuid};
  });
}

// Serialize rapid drops so a second edit reads the first saved update.
const pending=new WeakMap();
function editLink(sheet,uuid,add){
  const item=sheet.document;
  const task=(pending.get(item)??Promise.resolve()).then(async()=>{
    if(!sheet.isEditable||item.type!=="originTrait"||!uuid)return;
    const links=new Set(item.system.originUuids);
    if(add){
      if(!originSources().some(s=>s.uuid===uuid))
        return ui.notifications.warn("Drop an Ancestry or Background from Items or a visible compendium.");
      if(links.has(uuid))return ui.notifications.info("That origin is already linked.");
      links.add(uuid);
    }else if(!links.delete(uuid))return;
    await item.update({"system.originUuids":[...links]});
  }).catch(error=>ui.notifications.error(error.message));
  pending.set(item,task);
  return task;
}

const {api,sheets}=foundry.applications;
export class OriginSheet extends PreserveView(api.HandlebarsApplicationMixin(sheets.ItemSheetV2)){
  static DEFAULT_OPTIONS={
    classes:["deedforged","df-item"],position:{width:520,height:610},window:{resizable:true},
    form:{submitOnChange:true,closeOnSubmit:false},
    actions:{
      unlinkOrigin(event,target){return editLink(this,target.dataset.uuid,false);}
    }
  };
  static PARTS={main:{template:"systems/deedforged/templates/origin-item.hbs",scrollable:[".df-scroll"]}};
  async _prepareContext(options){
    const ctx=await super._prepareContext(options),doc=this.document;
    const trait=doc.type==="originTrait";
    return {...ctx,doc,sys:doc.system,gm:game.user.isGM,canEdit:this.isEditable,kind:label(doc.type),trait,
      linked:trait?linkedOrigins(doc.system.originUuids):[]};
  }
  async _onRender(context,options){
    await super._onRender(context,options);
    const zone=this.element.querySelector("[data-origin-drop]");
    if(!zone||!this.isEditable)return;
    zone.ondragover=event=>{
      event.preventDefault();
      event.stopPropagation();
      zone.classList.add("is-over");
    };
    zone.ondragleave=()=>zone.classList.remove("is-over");
    zone.ondrop=event=>{
      event.preventDefault();
      event.stopPropagation();
      zone.classList.remove("is-over");
      let data;
      try{data=JSON.parse(event.dataTransfer.getData("text/plain"));}catch{}
      if(data?.type!=="Item"||typeof data.uuid!=="string"||!data.uuid)
        return ui.notifications.warn("Drop an Ancestry or Background Item here.");
      return editLink(this,data.uuid,true);
    };
  }
}
