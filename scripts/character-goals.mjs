// Long-term character goals: narrative pursuits, not extra powers or a new reward pool.
export const GOALS = [
 ["wealth","Accumulate Wealth","Build durable financial security, influence through commerce, or a fortune.","Earn a major contract; build a reserve; acquire a profitable asset.",["Entrepreneur","Deal Broker"]],
 ["protect","Protect Others","Keep a community, crew, family, or vulnerable people safe.","Establish a refuge; prevent a threat; train protectors.",["Protector","Devoted Guardian"]],
 ["knowledge","Seek Knowledge","Uncover, preserve, and share important knowledge.","Recover a lost record; solve a mystery; establish an archive.",["Scholar of Secrets","Investigator"]],
 ["exploration","Explore the Unknown","Map unfamiliar places and discover what lies beyond the known world.","Chart a route; discover a site; establish a safe expedition base.",["Trailblazer","Pathfinder"]],
 ["craft","Master a Craft","Develop remarkable expertise and create lasting works.","Complete a signature work; learn a rare method; mentor an apprentice.",["Inventor","Artisan"]],
 ["justice","Pursue Justice","Expose abuse, restore fairness, and challenge entrenched wrongdoing.","Collect evidence; protect a witness; help repair a wrong.",["Truth Seeker","Advocate"]],
 ["redemption","Seek Redemption","Make amends and become someone others can trust.","Repair a harm; keep a difficult promise; rebuild a relationship.",["Redeemer","Steadfast"]],
 ["community","Build a Legacy","Found or strengthen an institution, settlement, family, or lasting movement.","Recruit allies; secure resources; establish a new program.",["Community Builder","Leader"]],
 ["freedom","Defend Freedom","Help people escape coercion and gain lasting independence.","Create a safe route; break an unjust arrangement; build a support network.",["Liberator","Infiltrator"]],
 ["spirit","Understand the Unseen","Study spiritual, supernatural, or extraordinary phenomena.","Resolve a haunting; discover a ritual; learn from an unknown entity.",["Spirit Seeker","Mystic"]],
 ["healing","Heal and Restore","Improve lives through recovery, care, and restoration.","Treat a community; establish a clinic; discover a remedy.",["Healer","Restorer"]],
 ["excellence","Achieve Excellence","Pursue disciplined mastery and prove it through meaningful challenges.","Overcome a rival; pass a demanding trial; teach an advanced technique.",["Disciplined","Duelist"]],
 ["belonging","Find Belonging","Build trusted relationships and a place to call home.","Find an ally; reunite a family; help establish a durable home.",["Empath","Diplomat"]],
 ["survival","Secure Survival","Build resilience against hostile environments, disasters, or scarcity.","Stock a refuge; establish supplies; overcome a major hazard.",["Survivor","Resourceful"]],
 ["innovation","Advance Discovery","Develop new technologies, methods, or extraordinary capabilities.","Test a prototype; document a discovery; solve a practical problem.",["Innovator","Experimentalist"]],
 ["balance","Preserve Balance","Protect ecosystems, traditions, or fragile agreements from disruption.","Restore a damaged habitat; resolve a conflict; safeguard a resource.",["Steward","Mediator"]]
].map(([id,title,description,milestones,traits])=>Object.freeze({id,title,description,milestones,traits}));
export const UNIVERSAL_TRAITS = [
 ["Martial Training","Training in deliberate combat technique."],["Quick Reflexes","Practice reacting quickly to unexpected threats."],
 ["Iron Resolve","Remain focused through fear, pressure, and hardship."],["Arcane Study","Study extraordinary forces in a setting-appropriate form."],
 ["Field Medicine","Practical emergency care and restoration."],["Technical Aptitude","Work with tools, devices, and systems."],
 ["Animal Affinity","Build understanding and trust with creatures."],["Alertness","Observe subtle details and danger."],
 ["Athletic Training","Practice movement and physical challenges."],["Social Insight","Understand people and their motivations."],
 ["Quiet Step","Move deliberately and avoid notice."],["Adaptable","Find flexible approaches in unfamiliar situations."],["Shapeshifting","Training, lineage, mutation, magic or technology enabling an agreed alternate form. This trait grants no automatic form, power or bonus."]
];
export const GOAL_SOURCES=Object.freeze({ancestry:"Ancestry",background:"Background",goal:"Personal Goal",universal:"Universal"});
export function makeGoal(id,title="",description=""){
 const predefined=GOALS.find(g=>g.id===id);
 if(predefined)return {id,title:predefined.title,description:predefined.description,milestones:predefined.milestones,progress:[]};
 if(id==="custom"&&String(title).trim()&&String(description).trim())return {id:"custom",title:String(title).trim().slice(0,60),description:String(description).trim().slice(0,500),milestones:"Define recurring milestones with the GM.",progress:[]};
 return null;
}
export function appendMilestone(goal,note){
 const text=String(note??"").trim().slice(0,500);if(!goal?.id||!text)throw Error("Choose a personal goal and describe the milestone.");
 return {...goal,progress:[...(Array.isArray(goal.progress)?goal.progress:[]),text].slice(-100)};
}
export function traitCategories(trait,identity,origins){
 const s=trait?.system??{},name=String(trait?.name??"").trim().toLowerCase(),goal=identity?.personalGoal;
 if(s.category==="universal")return ["universal"];
 if(s.category==="goal")return goal?.id&&s.goalIds?.includes(goal.id)?["goal"]:[];
 return ["ancestry","background"].filter(type=>identity[type]&&origins.some(x=>x.type===type&&String(x.name).trim().toLowerCase()===String(identity[type]).trim().toLowerCase()&&s.originUuids?.includes(x.uuid)));
}
