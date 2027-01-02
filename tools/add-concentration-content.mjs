import {ClassicLevel} from 'classic-level';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
const rows=[
 ["Counterspell","REA","Arcana","Arcane Study","control",1,true,"R","conc-disrupt-magic-mh-0 ranged","Opposed reaction against a magic ability using Accumulating Effort when the GM confirms the trigger. One Success forces a mental concentration check; it does not damage or impose another condition."],
 ["Arcane Interference","REA","Arcana","Arcane Study","control",2,false,"R","conc-disrupt-magic-mh-2 ranged","One Success forces a magic user who is Accumulating Effort to make a mental concentration check at CR 5 before protections; no Harm or other effects."],
 ["Signal Disruptor","REA","Technology","Technical Aptitude","control",1,false,"R","conc-disrupt-technology-mh-0 ranged","One Success forces a technology user who is Accumulating Effort to make a mental concentration check. No Harm or other effects."],
 ["Feedback Jammer","REA","Technology","Technical Aptitude","control",2,false,"R","conc-pressure-technology-mh-2 ranged","One Success raises the next concentration check for a matching ability using Accumulating Effort by 2 CR; the pressure is consumed by that check, never stacks, and expires when the accumulated Effort ends."],
 ["Breaking Feint","AGI","Melee Combat","","control",1,false,"","conc-disrupt-any-ph-0","One Success forces a target who is Accumulating Effort to make a physical concentration check. No Harm or other effects."],
 ["Disturbing Presence","PRE","Intimidation","","control",1,false,"R","conc-pressure-any-mh-1 ranged","One Success raises the next check for an opponent currently Accumulating Effort by 1 CR. Pressure is consumed by that check and does not stack."],
 ["Steady Body","END","Stamina","","utility",1,false,"","conc-ward-ph","Passive learned ability: reduce physical concentration CR by 1 (minimum 2); never stacks. No activation, roll, or extra Marks."],
 ["Focused Mind","PRE","Resolve","Iron Resolve","utility",1,false,"","conc-ward-mh","Passive learned ability: reduce mental concentration CR by 1 (minimum 2); never stacks. No activation, roll, or extra Marks."],
 ["Arcane Grounding","REA","Arcana","Arcane Study","utility",1,false,"","conc-ward-magic","Passive learned ability: reduce concentration CR by 1 while Accumulating Effort for a magic ability (minimum 2); never stacks."],
 ["Signal Shielding","REA","Technology","Technical Aptitude","utility",1,false,"","conc-ward-technology","Passive learned ability: reduce concentration CR by 1 while Accumulating Effort for a technology ability (minimum 2); never stacks."],
 ["Fire Magic","REA","Arcana","Arcane Study","physical",1,false,"RADH","ranged","Shape flame into a bolt, multi-square burst, or lasting hazardous area. Allocate reusable Ability Points before rolling. Fire Harm resolves once; ongoing effects use first-round purchased properties, with the GM confirming conditions."],
 ["Frost Magic","REA","Arcana","Arcane Study","physical",1,false,"RADH","ranged","Shape cold into a touch, ranged projectile, scattered squares, or a lasting slowing effect. Allocate reusable Ability Points; physical Harm resolves once."],
 ["Force Magic","REA","Arcana","Arcane Study","physical",1,false,"RAH","ranged","Shape a force attack at touch or range, including multiple selected squares when Area Points permit. Physical Harm resolves once."],
 ["Energy Projection","REA","Technology","Technical Aptitude","physical",1,false,"RAH","ranged","Direct an energy burst from appropriate setting technology. Choose range, area, or Harm with reusable Ability Points."]
];
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-');
const map=JSON.parse(readFileSync('data/ability-skill-map.json'));
const db=new ClassicLevel('packs/powers',{valueEncoding:'json'});await db.open();
const batch=[];
for(const [name,stat,skill,trait,kind,cost,reaction,allowed,tags,description] of rows){
 const key=slug(name),id=createHash('sha256').update('deedforged-local4-'+key).digest('hex').slice(0,16);
 const data={_id:id,name,type:"ability",img:"systems/deedforged/assets/icons/ability/"+key+".webp",system:{key,catalog:name,description,sourceBook:skill==="Technology"?"scifi":"powers",attributes:stat,cost,kind,baseRange:5,allowed,prerequisite:skill,prereqRank:0,parent:skill,rollSkill:skill,tags,area:false,self:tags.startsWith("conc-ward"),reaction,originTrait:trait,props:{P:0,Q:0,R:0,A:0,D:0,H:0,V:0},marks:0,...(kind==="physical"?{damageType:name==="Fire Magic"?"fire":name==="Frost Magic"?"cold":"force"}:{})},folder:null,sort:250000+rows.indexOf(rows.find(r=>r[0]===name))*1000,ownership:{default:0},effects:[],flags:{deedforged:{catalog:true}}};
 batch.push({type:"put",key:"!items!"+id,value:data});map[name]=skill;
}
await db.batch(batch);await db.close();
writeFileSync('data/ability-skill-map.json',JSON.stringify(Object.fromEntries(Object.entries(map).sort((a,b)=>a[0].localeCompare(b[0]))),null,2)+"\n");
writeFileSync('data/concentration-abilities.json',JSON.stringify(batch.map(b=>b.value),null,2)+"\n");
console.log('Added',batch.length,'powers');
