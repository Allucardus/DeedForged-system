import {rewriteCriticalRule} from "./critical-rule-text.mjs";
// Published PDF books live separately from the system. Native journals remain local.
export const BOOK_REPO="https://github.com/Allucardus/Deedforge-PDF-s/blob/main/";
const filePattern=/^(?:systems\/deedforged\/)?assets\/(?:rules|expansions\/books)\/([A-Za-z0-9_.-]+\.pdf)$/;
const links=/(?:systems\/deedforged\/)?assets\/(?:rules|expansions\/books)\/([A-Za-z0-9_.-]+\.pdf)/g;
const retired="Deedforged_Defeat_and_Recovery.pdf";
const core="Deedforged_Universal_Core_Rules.pdf";
const renameBookFile=file=>Object.entries({"The_Lantern_at_Reedwater": "The_Beacon_at_Siltmere", "Fractured_Horizon": "Sunderspan_Cycle", "Worlds_Beyond": "Atlas_of_Uncharted_Worlds", "The_City_of_Glass": "The_Resonant_Spire", "Shadows_in_the_Dark": "Threshold_of_Dread", "The_City_That_Forgot_the_Sun": "The_Archive_of_Stolen_Names", "Starbound_Horizons": "Beyond_the_Last_Starway", "The_Silent_Signal": "Vespers_Last_Signal", "The_Museum_After_Midnight": "The_Alderwick_Exhibit", "The_Quiet_Orbit": "Crisis_at_Kestrel"}).reduce((s,[a,b])=>s.replaceAll(a,b),file);
const published=file=>BOOK_REPO+renameBookFile(file===retired?core:file);
export const externalBook=path=>{const value=String(path??"");const m=value.match(filePattern);return m?published(m[1]):value.startsWith(BOOK_REPO)&&filePattern.test("assets/rules/"+value.slice(BOOK_REPO.length))?published(value.slice(BOOK_REPO.length)):null;};
export const rewriteBookLinks=value=>String(value??"").replace(links,(_m,file)=>published(file)).replaceAll(BOOK_REPO+retired,BOOK_REPO+core).replace(/https:\/\/github\.com\/Allucardus\/Deedforge-PDF-s\/blob\/main\/[A-Za-z0-9_.-]+\.pdf/g,link=>published(link.slice(BOOK_REPO.length)));
export const BOOK_RULES_HTML='<aside style="background:#e5f0e8;color:#243b32;border-left:5px solid #315c58;padding:10px;margin:8px 0"><h3>Current rules: origin, languages, defense and defeat</h3><p>Choose ancestry, background, and one long-term Personal Goal. Blank ancestry means Human. Pick four distinct traits from ancestry, background, Personal Goal or Universal, in any combination. A trait only unlocks access to an ability, specialty or mastery; it gives no free power, rank, bonus, or extra slot. Learn linked options separately; all normal prerequisites apply. Log goal milestones with the Personal story goal button; GM confirms the existing +1 shared point once per hero per adventure. You know Common and your ancestry language; extra languages require GM approval. In Foundry open Identity to enter these choices.</p><p>Raw Potential rolls d4−1 everywhere, including defense and initiative. Ordinary checks: each naturally matching trained die gains +1 per additional matching die in its group; only groups meeting CR after all modifiers grant the same number of extra Critical Boosts. RP and Equipment d4 cannot match. Defense scores and Perfect Defense are unchanged. Novices start with 7 PH and 7 MH and one chosen d4 attribute.</p><p>Zero PH or MH incapacitates you, never automatically kills you. Stabilization restores no health. Death requires GM and player agreement. <a href="'+BOOK_REPO+'Deedforged_Universal_Core_Rules.pdf" target="_blank" rel="noopener">Defeat and recovery</a>.</p><p><a href="'+BOOK_REPO+'Deedforged_Origin_Traits_and_Languages.pdf" target="_blank" rel="noopener">Read the origin rules PDF</a></p></aside>';
export function externalPage(page){
 if(page.type==="pdf"&&externalBook(page.src)){const href=externalBook(page.src);return {...page,type:"text",src:null,text:{format:1,content:'<p>The PDF is published separately from Foundry. <a href="'+href+'" target="_blank" rel="noopener">Open or download this book</a>.</p>'}};}
 return page.text?.content?{...page,text:{...page.text,content:rewriteCriticalRule(rewriteBookLinks(page.text.content))}}:page;
}
export async function refreshWorldBookLinks(){
 if(!game.user.isGM)throw Error("GM only.");
 const updates=[];
 for(const j of game.journal?.contents??[])for(const p of j.pages??[]){const raw=p.toObject(),next=externalPage(raw);if(next.type!==raw.type||next.text?.content!==raw.text?.content)updates.push({j,p,next});}
 if(!updates.length){ui.notifications.info("No old Deedforged PDF links or critical rules found.");return;}
 const ok=await foundry.applications.api.DialogV2.confirm({window:{title:"Refresh old PDF links and critical rule"},content:"<p>"+updates.length+" journal pages contain old PDF links or the retired exact critical rule passage. Update only those exact links and rules? Old PDF pages become text links. No other text or character data changes.</p>"});
 if(!ok)return;
 for(const {p,next} of updates){const change={"text.content":next.text.content,"text.format":1};if(p.type!==next.type){change.type=next.type;change.src=null;}await p.update(change);}
 ui.notifications.info("Updated "+updates.length+" journal pages.");
}
