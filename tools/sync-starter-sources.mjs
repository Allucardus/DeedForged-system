import {ClassicLevel} from 'classic-level';import {readFileSync} from 'node:fs';import {isDeepStrictEqual} from 'node:util';
const db=new ClassicLevel('packs/starter-adventures',{valueEncoding:'json'});await db.open();
try{for(const [k,id] of [['silent','61a541cdb2ba334a'],['museum','f191bae12edd3c61']]){const native=await db.get('!adventures!'+id),src=JSON.parse(readFileSync('data/'+k+'-starter-adventure.json'));const differences=[];
function compare(a,b,path){if(isDeepStrictEqual(a,b))return;if(a&&b&&typeof a==='object'&&typeof b==='object'&&Object.keys(a).length===Object.keys(b).length){for(const k of Object.keys(a))compare(a[k],b[k],path+'.'+k);return;}differences.push({path,native:a,source:b});}
compare(native,src,'');console.log(k,differences);if(differences.some(d=>!d.path.endsWith('.system.rollSkill')))throw Error('Unexpected divergence; do not overwrite native adventure');if(differences.length)await db.put('!adventures!'+id,src);}}
finally{await db.close();}
