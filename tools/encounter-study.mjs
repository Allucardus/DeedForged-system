import fs from "node:fs";
import * as R from "../scripts/rules.mjs";
import {profile,sampleParty,tierHero,simulate,exactChance,seededRandom} from "../scripts/encounter-math.mjs";
const stock=JSON.parse(fs.readFileSync(new URL("../data/actors.json",import.meta.url)));
const reed=JSON.parse(fs.readFileSync(new URL("../data/reedwater-heroes.json",import.meta.url)));
const presets=new Map();
const party=(tier,n,boosts=true)=>{const key=[tier,n,boosts].join();if(!presets.has(key))presets.set(key,sampleParty(tier,n).map(a=>profile(a,{boosts})));return presets.get(key);};
const enemy=(name,n)=>{const key=name;if(!presets.has(key)){const a=stock.find(a=>a.name===name);if(!a)throw Error(name);presets.set(key,profile(a));}return Array(n).fill(presets.get(key));};
const heroes=reed.map(a=>profile(a));
const scenarios=[];
const add=(label,h,e,options={})=>scenarios.push({label,h,e,options});
const gob=n=>enemy("Goblin Scout",n);
for(let n of [1,2,3,4,5,6])add("Novice 4 vs "+n+" Goblin Scouts",party("Novice",4),gob(n));
for(let n of [2,3,5,6])add("Novice "+n+" vs 3 Goblin Scouts",party("Novice",n),gob(3));
for(const t of ["Beginner","Seasoned","Veteran"]){add(t+" 4 vs 4 Goblin Scouts",party(t,4),gob(4));add(t+" 4 vs 4 Dire Wolves",party(t,4),enemy("Dire Wolf",4));}
add("Reedwater Tamsin + first 3 vs 3 Goblins",heroes.slice(0,4),gob(3));
add("Reedwater full 6 vs 4 Roadside Bandits",heroes,enemy("Roadside Bandit",4));
add("Novice 4 vs 8 Cave Rats",party("Novice",4),enemy("Cave Rat",8));
add("Novice 4 vs Hill Giant",party("Novice",4),enemy("Hill Giant",1));
add("Veteran 4 vs Ancient Dragon",party("Veteran",4),enemy("Ancient Dragon",1));
add("Veteran 4 vs Ancient Dragon + 4 Dire Wolves",party("Veteran",4),[...enemy("Ancient Dragon",1),...enemy("Dire Wolf",4)]);
add("Novice 4 vs 3 Goblins, 1 hero action tax",party("Novice",4),gob(3),{heroTax:1});
add("Novice 4 vs 3 Goblins, no action boosts",party("Novice",4,false),gob(3));
const variant=(hp,armor)=>sampleParty("Novice",4).map(a=>{a.system.ph={value:hp,max:hp};a.system.mh={value:hp,max:hp};if(armor!==null)a.system.guard.max=armor;return profile(a)});
add("Novice 4 at 5 PH/MH vs 3 Goblins",variant(5,null),gob(3));
add("Novice 4 at 10 PH/MH vs 3 Goblins",variant(10,null),gob(3));
add("Novice 4 with armor 3 vs 3 Goblins",variant(7,3),gob(3));
add("Novice 4 vs 3 Goblins, CR 1",party("Novice",4),gob(3),{baseCR:1});
add("Novice 4 vs 3 Goblins, independent seed",party("Novice",4),gob(3),{seed:91837});
add("Reedwater 6 vs 4 Bandits, healing",heroes,enemy("Roadside Bandit",4),{healing:true});
add("Novice 4 vs 1 Roadside Bandit",party("Novice",4),enemy("Roadside Bandit",1));
add("Novice 4 vs 2 Roadside Bandits",party("Novice",4),enemy("Roadside Bandit",2));
add("Novice 4 vs 3 Roadside Bandits",party("Novice",4),enemy("Roadside Bandit",3));
add("Beginner 4 vs 2 Roadside Bandits",party("Beginner",4),enemy("Roadside Bandit",2));
add("Beginner 4 vs 2 Dire Wolves",party("Beginner",4),enemy("Dire Wolf",2));
add("Seasoned 4 vs 3 Dire Wolves",party("Seasoned",4),enemy("Dire Wolf",3));
add("Veteran 4 vs 6 Dire Wolves",party("Veteran",4),enemy("Dire Wolf",6));
add("Seasoned 4 vs Hill Giant",party("Seasoned",4),enemy("Hill Giant",1));
add("Veteran 4 vs Ancient Dragon, 1 hero action tax",party("Veteran",4),enemy("Ancient Dragon",1),{heroTax:1});
add("Veteran 4 vs Ancient Dragon, 1 boss action tax",party("Veteran",4),enemy("Ancient Dragon",1),{enemyTax:1});
const mental=Array.from({length:4},()=>profile(tierHero("Beginner","mental")));
const mentalEnemy=stock.find(a=>a.name==="Roadside Bandit");
const resistant=structuredClone(mentalEnemy);resistant.system.resistances={psychic:3};
const weak=structuredClone(mentalEnemy);weak.system.weaknesses={psychic:2};
// Resistance matters when there is more than 1 base Harm; compare otherwise identical profiles.
for(let i=0;i<mental.length;i++){const raw=tierHero("Beginner","mental");const p=raw.items.find(i=>i.type==="ability");p.system.props={P:1,H:1};mental[i]=profile(raw);}
add("Beginner 4 mental builds vs 3 Bandits",mental,enemy("Roadside Bandit",3));
add("Beginner 4 mental builds vs psychic resistance 3",mental,Array(3).fill(profile(resistant)));
add("Beginner 4 mental builds vs psychic weakness 2",mental,Array(3).fill(profile(weak)));
const trials=Number(process.argv[2]??2000);
const rows=[];
for(const {label,h,e,options} of scenarios){
 const r=simulate(h,e,{trials,seed:71247,...options});const row={scenario:label,party:h.length,enemies:e.length,...r};rows.push(row);
 console.log(label,JSON.stringify({win:r.win,loss:r.loss,down:r.anyDown,rounds:r.rounds,rating:r.rating,timeout:r.timeout}));
}
const exact=[];
for(const [name,ranks,cr,modifier] of [["RP + d4, CR 3",[0,1],3,0],["d4 + d4, CR 5",[1,1],5,0],["d6 + d6, CR 7",[2,2],7,0],["d10 triple, CR 11",[4,4,4],11,0],["d4 + d4 vs defense advantage",[1,1],4,-1],["d4 + d4 vs defense weakness",[1,1],4,1]]){
 const pool=ranks.map(r=>R.die(r)),p=exactChance(pool,cr,modifier),rng=seededRandom(84921);let hit=0,critical=0;
 for(let i=0;i<50000;i++){const result=R.evaluate(pool.map(d=>({...d,value:1+Math.floor(rng()*d.sides)})),cr,modifier);hit+=Number(result.successes>0);critical+=Number(result.critical);}
 exact.push({name,cr,modifier,exact:p,mcHit:hit/50000,mcCrit:critical/50000});
}
const path=new URL("../data/encounter-study.json",import.meta.url);
fs.writeFileSync(path,JSON.stringify({trials,baseCR:3,seed:71247,rows,exact},null,2)+"\n");
console.log("Saved",path.pathname);
