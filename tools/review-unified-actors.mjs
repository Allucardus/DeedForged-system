// Read-only JSON export audit. Usage: node tools/review-unified-actors.mjs data/actors.json data/reedwater-heroes.json
// Prints migration preview to stdout; never writes into a Foundry world or compendium.
import {readFileSync} from 'node:fs';
import {reviewActors} from '../scripts/unified-consistency.mjs';
const paths=process.argv.slice(2);
if(!paths.length)throw Error('Supply one or more actor export JSON files.');
const actors=paths.flatMap(path=>{const x=JSON.parse(readFileSync(path,'utf8'));if(Array.isArray(x))return x;if(Array.isArray(x.actors))return x.actors;if(x.items&&x.system)return [x];throw Error('Not an actor export: '+path)});
console.log(JSON.stringify(reviewActors(actors),null,2));
