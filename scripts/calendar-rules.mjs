import {CATEGORIES} from "./calendar-appearance.mjs";
// A campaign date is separate from combat, the Foundry clock, and crafting days.
// Month numbers are one-based. Year 1, month 1, day 1 is the calendar epoch.
export const CALENDAR_LIMITS=Object.freeze({year:999999,months:24,week:14,days:120,events:200});
const L=CALENDAR_LIMITS;
const eventCategory=v=>Object.hasOwn(CATEGORIES,v)?v:"general";
const text=(value,max)=>String(value??"").trim().slice(0,max);
const integer=(v,min,max,label)=>{
 const n=Number(v);
 if(String(v??"").trim()===""||!Number.isSafeInteger(n)||n<min||n>max)throw Error(label+" must be a whole number from "+min+" to "+max+".");
 return n;
};
const names=(list,max,label)=>{
 if(!Array.isArray(list)||!list.length||list.length>max)throw Error(label+" must have 1–"+max+" entries.");
 const rows=list.map(v=>text(v,48));
 if(rows.some(v=>!v)||new Set(rows.map(v=>v.toLowerCase())).size!==rows.length)throw Error(label+" must have different, nonblank names.");
 return rows;
};
export function defaultCalendar(){
 return {name:"Campaign Calendar",era:"",weekdays:["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],
  months:["January","February","March","April","May","June","July","August","September","October","November","December"]
   .map((name,i)=>({name,days:[31,28,31,30,31,30,31,31,30,31,30,31][i]})),
  firstWeekday:1,leapEvery:0,leapMonth:2,leapDays:1,date:{year:1,month:1,day:1},events:[],revision:0};
}
export function calendarConfig(raw){
 const name=text(raw.name,80);if(!name)throw Error("Enter a calendar name.");
 const weekdays=names(raw.weekdays,L.week,"Weekdays");
 const monthNames=names(raw.months?.map(m=>m.name),L.months,"Months");
 const months=monthNames.map((name,i)=>({name,days:integer(raw.months[i].days,1,L.days,"Days in "+name)}));
 const firstWeekday=integer(raw.firstWeekday,1,weekdays.length,"First weekday");
 const leapEvery=integer(raw.leapEvery??0,0,1000,"Leap interval");
 const leapMonth=leapEvery?integer(raw.leapMonth,1,months.length,"Leap month"):1;
 const leapDays=leapEvery?integer(raw.leapDays,1,30,"Extra leap days"):1;
 return {name,era:text(raw.era,40),weekdays,months,firstWeekday,leapEvery,leapMonth,leapDays};
}
export function daysInMonth(c,year,month){
 return c.months[month-1].days+(c.leapEvery>0&&year%c.leapEvery===0&&month===c.leapMonth?c.leapDays:0);
}
export function validateDate(c,date){
 const year=integer(date?.year,1,L.year,"Year"),month=integer(date?.month,1,c.months.length,"Month");
 return {year,month,day:integer(date?.day,1,daysInMonth(c,year,month),"Day")};
}
const clamp=(n,min,max)=>Math.min(max,Math.max(min,Number.isFinite(Number(n))?Math.floor(Number(n)):min));
export function clampDate(c,date){
 const year=clamp(date?.year,1,L.year),month=clamp(date?.month,1,c.months.length);
 return {year,month,day:clamp(date?.day,1,daysInMonth(c,year,month))};
}
const baseYear=c=>c.months.reduce((sum,m)=>sum+m.days,0);
function beforeYear(c,year){
 return (year-1)*baseYear(c)+(c.leapEvery?Math.floor((year-1)/c.leapEvery)*c.leapDays:0);
}
export function dateOrdinal(c,date){
 const d=validateDate(c,date);let n=beforeYear(c,d.year);
 for(let m=1;m<d.month;m++)n+=daysInMonth(c,d.year,m);
 return n+d.day-1;
}
export function ordinalDate(c,value){
 const last=beforeYear(c,L.year+1)-1,n=integer(value,0,last,"Calendar day");
 // Binary search is independent of the number of days skipped.
 let lo=1,hi=L.year;
 while(lo<hi){const m=Math.ceil((lo+hi)/2);if(beforeYear(c,m)<=n)lo=m;else hi=m-1;}
 const year=lo;let rest=n-beforeYear(c,year),month=1;
 while(rest>=daysInMonth(c,year,month)){rest-=daysInMonth(c,year,month);month++;}
 return {year,month,day:rest+1};
}
export function shiftDays(c,date,count){
 const delta=integer(count,-10000000,10000000,"Days to move");
 return ordinalDate(c,dateOrdinal(c,date)+delta);
}
export function shiftMonth(c,date,count){
 const i=(date.year-1)*c.months.length+date.month-1+count;
 if(!Number.isSafeInteger(i)||i<0||i>=L.year*c.months.length)throw Error("That month is outside this calendar.");
 const year=Math.floor(i/c.months.length)+1,month=i%c.months.length+1;
 return clampDate(c,{year,month,day:date.day});
}
export const weekdayIndex=(c,d)=>(dateOrdinal(c,d)+c.firstWeekday-1)%c.weekdays.length;
export const sameDate=(a,b)=>a.year===b.year&&a.month===b.month&&a.day===b.day;
export function formatDate(c,d){return c.weekdays[weekdayIndex(c,d)]+", "+c.months[d.month-1].name+" "+d.day+", "+d.year+(c.era?" "+c.era:"");}
export function readCalendar(value){
 if(!value||typeof value!=="object"||!Array.isArray(value.months))return defaultCalendar();
 const c=calendarConfig(value),date=validateDate(c,value.date);
 const events=(Array.isArray(value.events)?value.events:[]).slice(0,L.events).map(e=>({
  id:text(e.id,80),title:text(e.title,100),date:validateDate(c,e.date),category:eventCategory(e.category)
 })).filter(e=>e.id&&e.title);
 if(new Set(events.map(e=>e.id)).size!==events.length)throw Error("Calendar events contain duplicate IDs.");
 return {...c,date,events,revision:Number.isSafeInteger(value.revision)&&value.revision>=0?value.revision:0};
}
// Editing the calendar never deletes an event or silently moves one.
export function reconfigureCalendar(state,raw){
 const config=calendarConfig(raw);
 const date=validateDate(config,state.date);
 const events=state.events.map(e=>{
  try{return {...e,date:validateDate(config,e.date)}}
  catch{throw Error("Change or remove the event “"+e.title+"” before shortening its month or removing months.")}
 });
 return {...config,date,events,revision:state.revision};
}
export function addCalendarEvent(state,event){
 if(state.events.length>=L.events)throw Error("Calendar is full (200 events).");
 const title=text(event.title,100),id=text(event.id,80);if(!title||!id)throw Error("Enter an event name.");
 if(state.events.some(e=>e.id===id))throw Error("Event ID already exists.");
 return {...state,events:[...state.events,{id,title,date:validateDate(state,event.date),category:eventCategory(event.category)}]};
}
export function updateCalendarEvent(state,id,event){
 const title=text(event.title,100);if(!title)throw Error("Enter an event name.");
 if(!state.events.some(e=>e.id===id))throw Error("That event no longer exists.");
 const date=validateDate(state,event.date);
 return {...state,events:state.events.map(e=>e.id===id?{id,title,date,category:eventCategory(event.category??e.category)}:e)};
}
export function calendarGrid(c,view){
 const first={year:view.year,month:view.month,day:1},n=daysInMonth(c,first.year,first.month),offset=weekdayIndex(c,first);
 const cells=Array.from({length:offset},()=>({blank:true}));
 for(let day=1;day<=n;day++){
  const date={...first,day},events=c.events.filter(e=>sameDate(e.date,date));
  cells.push({day,today:sameDate(date,c.date),events:events.map(e=>({...e})),hasEvents:events.length>0});
 }
 while(cells.length%c.weekdays.length)cells.push({blank:true});
 return cells;
}
