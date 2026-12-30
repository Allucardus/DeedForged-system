// Native, public world calendar. No sidebar mounting or dependency on animation modules.
import * as C from "./calendar-rules.mjs";
import {PreserveView} from "./view-state.mjs";
import {validatedDialog,validation,issue} from "./validated-dialog.mjs";
import {esc} from "./choices.mjs";
const ID="deedforged",KEY="campaignCalendar";
const {ApplicationV2,HandlebarsApplicationMixin}=foundry.applications.api;
export const canEditCalendar=user=>!!user?.isGM;
export function currentCalendar(settings=game.settings){return C.readCalendar(settings.get(ID,KEY));}
let queue=Promise.resolve();
export function mutateCalendar(update,{settings=game.settings,user=game.user,expectedRevision=null}={}){
 if(!canEditCalendar(user))return Promise.reject(Error("Only the GM can change the campaign calendar."));
 const work=queue.catch(()=>{}).then(async()=>{
  if(!canEditCalendar(user))throw Error("Only the GM can change the campaign calendar.");
  const old=currentCalendar(settings);
  if(expectedRevision!==null&&old.revision!==expectedRevision)throw Error("The calendar changed while this window was open. Reopen the editor.");
  const next=C.readCalendar({...update(old),revision:old.revision+1});
  await settings.set(ID,KEY,next);return next;
 });
 queue=work;return work;
}
const option=(v,label,selected)=>'<option value="'+v+'"'+(selected?' selected':'')+'>'+esc(label)+'</option>';
const field=(label,control)=>'<label class="df-builder-field"><span>'+esc(label)+'</span>'+control+'</label>';
const input=(name,value,type="text",attrs="")=>'<input type="'+type+'" name="'+name+'" value="'+esc(value)+'" '+attrs+'>';
const rows=(name,value)=>'<textarea name="'+name+'" rows="5">'+esc(value)+'</textarea>';
const num=(n,v,min,max)=>input(n,v,"number",'min="'+min+'" max="'+max+'" step="1"');
const caught=(fn,fieldName="")=>{try{return validation([],fn())}catch(e){return validation([issue(fieldName,e.message)])}};
function dateFields(raw,c){
 return field("Year",num("year",raw.year,1,C.CALENDAR_LIMITS.year))+
 field("Month",'<select name="month">'+c.months.map((m,i)=>option(i+1,m.name,Number(raw.month)===i+1)).join("")+'</select>')+
 field("Day",num("day",raw.day,1,150));
}
async function editDate(){
 if(!canEditCalendar(game.user))throw Error("GM only.");
 const state=currentCalendar();
 const date=await validatedDialog({title:"Set campaign date",label:"Set date",width:410,initial:state.date,
  content:raw=>dateFields(raw,state),validate:raw=>caught(()=>C.validateDate(state,raw))});
 if(date)await mutateCalendar(old=>({...old,date}),{expectedRevision:state.revision});
}
async function editConfig(){
 if(!canEditCalendar(game.user))throw Error("GM only.");
 const state=currentCalendar(),initial={name:state.name,era:state.era,weekdays:state.weekdays.join("\n"),
  months:state.months.map(m=>m.name+" | "+m.days).join("\n"),firstWeekday:state.firstWeekday,
  leapEvery:state.leapEvery,leapMonth:state.leapMonth,leapDays:state.leapDays};
 const config=await validatedDialog({title:"Customize campaign calendar",label:"Save calendar",width:570,initial,
  content:raw=>'<p>Use one weekday per line. Make as many as 14 weekdays. Enter each month as <b>Name | Days</b> (up to 24 months). Dates and event month numbers stay in place; invalid dates must be corrected first.</p>'+
   field("Calendar name",input("name",raw.name,"text",'maxlength="80"'))+field("Year / era label (optional)",input("era",raw.era,"text",'maxlength="40"'))+
   field("Weekday names",rows("weekdays",raw.weekdays))+field("Month names and lengths",rows("months",raw.months))+
   field("Weekday number on year 1, month 1, day 1",num("firstWeekday",raw.firstWeekday,1,14))+
   '<details><summary>Optional leap years</summary><p>Extra days are added in the chosen month every N years. 0 disables leap years. This is a simple repeating rule, not the Gregorian century rule.</p>'+
   field("Leap every N years",num("leapEvery",raw.leapEvery,0,1000))+field("Leap month number",num("leapMonth",raw.leapMonth,1,24))+
   field("Extra days",num("leapDays",raw.leapDays,1,30))+'</details>',
  validate:raw=>caught(()=>{
   const lines=s=>String(s??"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
   const months=lines(raw.months).map(line=>{const parts=line.split("|");if(parts.length!==2)throw Error("Write each month as Name | Days.");return {name:parts[0],days:parts[1]};});
   return C.reconfigureCalendar(state,{...raw,months,weekdays:lines(raw.weekdays)});
  })});
 if(config)await mutateCalendar(()=>config,{expectedRevision:state.revision});
}
async function editEvent(view,day,id=null){
 if(!canEditCalendar(game.user))throw Error("GM only.");
 const state=currentCalendar(),old=id?state.events.find(e=>e.id===id):null;
 if(id&&!old)throw Error("That event no longer exists.");
 const result=await validatedDialog({title:old?"Edit public calendar event":"Add public calendar event",label:old?"Save event":"Add event",width:450,
  initial:old?{...old.date,title:old.title}:{...C.clampDate(state,{...(view??state.date),day:day??(view??state.date).day}),title:""},
  content:raw=>'<p>Everyone in the world can read this event. Keep GM secrets in a private journal.</p>'+field("Event name",input("title",raw.title,"text",'maxlength="100"'))+dateFields(raw,state),
  validate:raw=>caught(()=>{if(!String(raw.title??"").trim())throw Error("Enter an event name.");return {title:raw.title,date:C.validateDate(state,raw)};})});
 if(result)await mutateCalendar(c=>id?C.updateCalendarEvent(c,id,result):C.addCalendarEvent(c,{...result,id:globalThis.crypto.randomUUID()}),{expectedRevision:state.revision});
}
const safe=fn=>async function(e,target){
 try{await fn.call(this,e,target);}catch(error){ui.notifications.warn(error.message);}
};
let calendarWindow;
const calendarWindows=new Set();
function refreshCalendar(){for(const app of calendarWindows)if(app.rendered)app.render();}
export class CampaignCalendar extends PreserveView(HandlebarsApplicationMixin(ApplicationV2)){
 static DEFAULT_OPTIONS={classes:["deedforged","df-campaign-calendar"],window:{title:"Deedforged • Campaign Calendar",resizable:true},
  position:{width:650,height:570},actions:{
   previous:safe(function(){const c=currentCalendar();this.view=C.shiftMonth(c,this.view??c.date,-1);this.render();}),
   next:safe(function(){const c=currentCalendar();this.view=C.shiftMonth(c,this.view??c.date,1);this.render();}),
   today:safe(function(){this.view=null;this.render();}),
   move:safe(async function(_e,t){await mutateCalendar(c=>({...c,date:C.shiftDays(c,c.date,Number(t.dataset.days)* (t.dataset.week==="true"?c.weekdays.length:1))}));this.view=null;this.render();}),
   setDate:safe(async function(){await editDate();this.view=null;this.render();}),
   configure:safe(async function(){await editConfig();this.view=null;this.render();}),
   addEvent:safe(async function(_e,t){const c=currentCalendar();await editEvent(this.view??c.date,t.dataset.day?Number(t.dataset.day):undefined);}),
   editEvent:safe(async function(_e,t){await editEvent(null,null,t.dataset.id);}),
   removeEvent:safe(async function(_e,t){
    if(!canEditCalendar(game.user))throw Error("GM only.");
    const old=currentCalendar(),event=old.events.find(x=>x.id===t.dataset.id);if(!event)return;
    if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Remove public event?"},content:"<p>Remove "+esc(event.title)+"?</p>"}))return;
    await mutateCalendar(c=>({...c,events:c.events.filter(e=>e.id!==event.id)}),{expectedRevision:old.revision});
   })
  }};
 static PARTS={main:{template:"systems/deedforged/templates/campaign-calendar.hbs",scrollable:[".df-scroll"]}};
 async _onRender(context,options){await super._onRender(context,options);calendarWindows.add(this);calendarWindow??=this;}
 async _onClose(options){calendarWindows.delete(this);if(calendarWindow===this)calendarWindow=null;await super._onClose?.(options);}
 async _prepareContext(options){
  const base=await super._prepareContext(options),c=currentCalendar(),view=C.clampDate(c,this.view??c.date);
  if(this.view)this.view=view;
  const monthEvents=c.events.filter(e=>e.date.year===view.year&&e.date.month===view.month).sort((a,b)=>a.date.day-b.date.day||a.title.localeCompare(b.title));
  return {...base,calendar:c,gm:canEditCalendar(game.user),dateLabel:C.formatDate(c,c.date),viewLabel:c.months[view.month-1].name+" "+view.year+(c.era?" "+c.era:""),
   columns:c.weekdays.length,cells:C.calendarGrid(c,view),monthEvents,atStart:view.year===1&&view.month===1,atEnd:view.year===C.CALENDAR_LIMITS.year&&view.month===c.months.length};
 }
}
export function openCalendar(){calendarWindow??=new CampaignCalendar();return calendarWindow.render({force:true});}
export function registerCampaignCalendar(){
 game.settings.register(ID,KEY,{name:"Campaign calendar",scope:"world",config:false,type:Object,default:C.defaultCalendar(),onChange:refreshCalendar});
 game.settings.registerMenu(ID,"openCalendar",{name:"Campaign calendar",label:"Open calendar",hint:"View the shared campaign calendar. Only a GM can change its date, structure and public events.",icon:"fa-solid fa-calendar-days",type:CampaignCalendar,restricted:false});
}
export function calendarControl(controls){
 const tools=controls.tokens?.tools;
 if(!tools)return;
 tools.deedCalendar={name:"deedCalendar",title:"Campaign calendar",icon:"fa-solid fa-calendar-days",order:Object.keys(tools).length,button:true,visible:true,onChange:openCalendar};
}
