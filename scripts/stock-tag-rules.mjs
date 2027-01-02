// Stable stock keys and known pre-tag trait IDs; never infer new custom traits from name.
export const STOCK_TRAIT_TAGS = {
  "Mediator": "mediation",
  "Protector": "rescue-training",
  "Arcane Study": "arcane-training",
  "Disciplined": "disciplined-training",
  "Quick Reflexes": "quick-reflexes",
  "Keen Sense": "enhanced-senses",
  "Innovator": "engineering-innovation",
  "Mystic": "spiritual-study",
  "Quiet Step": "stealth-training",
  "Truth Seeker": "truth-seeking",
  "Trailblazer": "trail-reading",
  "Deal Broker": "contract-negotiation",
  "Machine Interface": "machine-interface",
  "Seafarer": "seafaring",
  "Infiltrator": "infiltration",
  "Pathfinder": "route-finding",
  "Liberator": "liberation",
  "Animal Affinity": "animal-affinity",
  "Winged": "flight-capable",
  "Devoted Guardian": "guardian-training",
  "Advocate": "advocacy",
  "Empath": "empathy",
  "Adaptable": "adaptability,environmental-adaptation",
  "Elemental Affinity": "elemental-affinity",
  "Diplomat": "diplomacy",
  "Spirit Seeker": "spirit-communication",
  "Investigator": "investigation",
  "Survivor": "survival-training",
  "Aquatic": "aquatic-adaptation",
  "Sure Footed": "sure-footed,climbing-training",
  "Iron Resolve": "mental-discipline",
  "Technical Aptitude": "technology-training",
  "Athletic Training": "athletic-training,climbing-training",
  "Social Insight": "social-insight",
  "Artisan": "craft-training",
  "Scholar of Secrets": "research-training",
  "Natural Weapons": "natural-weapon",
  "Field Medicine": "medical-training",
  "Resilient": "resilience",
  "Leader": "leadership",
  "Inventor": "invention",
  "Redeemer": "reconciliation",
  "Duelist": "dueling",
  "Construct": "artificial-body",
  "Martial Training": "martial-training",
  "Resourceful": "resourcefulness",
  "Community Builder": "community-building",
  "Entrepreneur": "entrepreneurship",
  "Healer": "healing-training",
  "Steward": "nature-stewardship",
  "Steadfast": "steadfastness",
  "Arcane Heritage": "innate-magic",
  "Restorer": "restoration",
  "Experimentalist": "experimentation",
  "Alertness": "alertness",
  "Shapeshifting": "shapeshifting"
};
export const STOCK_TRAIT_IDS = {
  "01bc7bf53b51706b": "mediation",
  "06a6c0bcf2fba6ee": "rescue-training",
  "06fdf3865219e4e6": "arcane-training",
  "2fdeeef01db03064": "disciplined-training",
  "35d0a1c12e7be8c1": "quick-reflexes",
  "3839c7ec0a6a93fc": "enhanced-senses",
  "43a42c423a07a36f": "engineering-innovation",
  "463bd3627f5c9bc5": "spiritual-study",
  "496a328570b6cc80": "stealth-training",
  "4b80bff7ac676883": "truth-seeking",
  "4cf09e64ae274ee5": "trail-reading",
  "5232df4303d703c5": "contract-negotiation",
  "554b913e2827e180": "machine-interface",
  "577e30cc42a14ba3": "seafaring",
  "5c68aa867d32daeb": "infiltration",
  "6407126348cf1c6a": "route-finding",
  "65e87e97652340e9": "liberation",
  "6857745b098dc93d": "animal-affinity",
  "6d341b0696fbb098": "flight-capable",
  "710847dd7110635a": "guardian-training",
  "74ae6f31dce517d6": "advocacy",
  "78592942a3eec781": "empathy",
  "81700f8977c02f90": "adaptability,environmental-adaptation",
  "8c7526b99f335b2c": "elemental-affinity",
  "8de3493cc16a3f91": "diplomacy",
  "8e691e585ce81a60": "spirit-communication",
  "991aaf2a60a1a4dd": "investigation",
  "995d8fb56349da98": "survival-training",
  "9b8e35dbebb28999": "aquatic-adaptation",
  "9bbe1e696320784b": "sure-footed,climbing-training",
  "a5500f119aa6bd3b": "mental-discipline",
  "a58397c571c8aa52": "technology-training",
  "a63106c170b44e7f": "athletic-training,climbing-training",
  "a65af89948ee2483": "social-insight",
  "a77c3e6bbd9a8cb9": "craft-training",
  "aaf7abd67301a882": "research-training",
  "ad6e887e7d663801": "natural-weapon",
  "b5c9d81cc30ddf31": "medical-training",
  "b9f63cb441c06460": "resilience",
  "bb92f3073d8f1334": "leadership",
  "c1b7798b99a00be0": "invention",
  "ca362117bed9325f": "reconciliation",
  "d4a59d179429974e": "dueling",
  "d883930335f0781b": "artificial-body",
  "d8849c02b4a86934": "martial-training",
  "d8a9c2167510cd85": "resourcefulness",
  "dc42b5e5e2d16578": "community-building",
  "dc8e401359e8f353": "entrepreneurship",
  "dd3c437a961c1437": "healing-training",
  "e106207f38e15551": "nature-stewardship",
  "e2ea09a9aac41c2b": "steadfastness",
  "e6a4dabd0b9f7b04": "innate-magic",
  "e938ae9bffc1d001": "restoration",
  "e9ee579ede72c54f": "experimentation",
  "ee4f2a8df8d9093c": "alertness"
};
export const STOCK_REQUIREMENTS = {
  "ability:counterspell": {
    "name": "Counterspell",
    "old": "Arcane Study",
    "requirements": {
      "version": 1,
      "all": "arcane-training",
      "any": "",
      "none": ""
    }
  },
  "ability:stabilize": {
    "name": "Rescue Ally",
    "old": "Protector",
    "requirements": {
      "version": 1,
      "all": "rescue-training",
      "any": "",
      "none": ""
    }
  },
  "ability:steady-heart": {
    "name": "Steady Heart",
    "old": "Steadfast",
    "requirements": {
      "version": 1,
      "all": "steadfastness",
      "any": "",
      "none": ""
    }
  },
  "ability:keen-senses": {
    "name": "Keen Senses",
    "old": "Keen Sense",
    "requirements": {
      "version": 1,
      "all": "enhanced-senses",
      "any": "",
      "none": ""
    }
  },
  "ability:scan-trace": {
    "name": "Scan Trace",
    "old": "Investigator",
    "requirements": {
      "version": 1,
      "all": "investigation",
      "any": "",
      "none": ""
    }
  },
  "ability:perfect-cut": {
    "name": "Perfect Cut",
    "old": "Disciplined",
    "requirements": {
      "version": 1,
      "all": "disciplined-training",
      "any": "",
      "none": ""
    }
  },
  "ability:restoration": {
    "name": "Restoration",
    "old": "Restorer",
    "requirements": {
      "version": 1,
      "all": "restoration",
      "any": "",
      "none": ""
    }
  },
  "ability:comforting-presence": {
    "name": "Comforting Presence",
    "old": "Redeemer",
    "requirements": {
      "version": 1,
      "all": "reconciliation",
      "any": "",
      "none": ""
    }
  },
  "ability:adaptive-skin": {
    "name": "Adaptive Skin",
    "old": "Adaptable",
    "requirements": {
      "version": 1,
      "all": "",
      "any": "environmental-adaptation,shapeshifting",
      "none": ""
    }
  },
  "ability:arcane-interference": {
    "name": "Arcane Interference",
    "old": "Arcane Study",
    "requirements": {
      "version": 1,
      "all": "arcane-training",
      "any": "",
      "none": ""
    }
  },
  "ability:blade-storm": {
    "name": "Blade Storm",
    "old": "Martial Training",
    "requirements": {
      "version": 1,
      "all": "martial-training",
      "any": "",
      "none": ""
    }
  },
  "ability:relentless-endurance": {
    "name": "Unbroken Resolve",
    "old": "Iron Resolve",
    "requirements": {
      "version": 1,
      "all": "mental-discipline",
      "any": "",
      "none": ""
    }
  },
  "ability:breath-attack": {
    "name": "Breath Attack",
    "old": "Elemental Affinity",
    "requirements": {
      "version": 1,
      "all": "elemental-affinity",
      "any": "",
      "none": ""
    }
  },
  "ability:repair-self": {
    "name": "Repair Self",
    "old": "Construct",
    "requirements": {
      "version": 1,
      "all": "artificial-body",
      "any": "",
      "none": ""
    }
  },
  "ability:emergency-shelter": {
    "name": "Emergency Shelter",
    "old": "Survivor",
    "requirements": {
      "version": 1,
      "all": "survival-training",
      "any": "",
      "none": ""
    }
  },
  "ability:fire-magic": {
    "name": "Fire Magic",
    "old": "Arcane Study",
    "requirements": {
      "version": 1,
      "all": "",
      "any": "arcane-training,innate-magic",
      "none": ""
    }
  },
  "ability:giant-reach": {
    "name": "Giant Reach",
    "old": "",
    "requirements": {
      "version": 1,
      "all": "shapeshifting",
      "any": "",
      "none": ""
    }
  },
  "ability:river-ear": {
    "name": "River Ear",
    "old": "Aquatic",
    "requirements": {
      "version": 1,
      "all": "aquatic-adaptation",
      "any": "",
      "none": ""
    }
  },
  "ability:focused-mind": {
    "name": "Focused Mind",
    "old": "Iron Resolve",
    "requirements": {
      "version": 1,
      "all": "mental-discipline",
      "any": "",
      "none": ""
    }
  },
  "ability:innate-illusion": {
    "name": "Innate Illusion",
    "old": "Arcane Heritage",
    "requirements": {
      "version": 1,
      "all": "innate-magic",
      "any": "",
      "none": ""
    }
  },
  "ability:regeneration": {
    "name": "Regeneration",
    "old": "Resilient",
    "requirements": {
      "version": 1,
      "all": "resilience",
      "any": "",
      "none": ""
    }
  },
  "ability:beast-shape": {
    "name": "Beast Shape",
    "old": "Natural Weapons",
    "requirements": {
      "version": 1,
      "all": "shapeshifting",
      "any": "",
      "none": ""
    }
  },
  "ability:astral-glimpse": {
    "name": "Astral Glimpse",
    "old": "Mystic",
    "requirements": {
      "version": 1,
      "all": "spiritual-study",
      "any": "",
      "none": ""
    }
  },
  "ability:energy-projection": {
    "name": "Energy Projection",
    "old": "Technical Aptitude",
    "requirements": {
      "version": 1,
      "all": "technology-training",
      "any": "",
      "none": ""
    }
  },
  "ability:arcane-grounding": {
    "name": "Arcane Grounding",
    "old": "Arcane Study",
    "requirements": {
      "version": 1,
      "all": "arcane-training",
      "any": "",
      "none": ""
    }
  },
  "ability:tumble": {
    "name": "Tumble",
    "old": "Athletic Training",
    "requirements": {
      "version": 1,
      "all": "athletic-training",
      "any": "",
      "none": ""
    }
  },
  "ability:spirit-question": {
    "name": "Spirit Question",
    "old": "Spirit Seeker",
    "requirements": {
      "version": 1,
      "all": "spirit-communication",
      "any": "",
      "none": ""
    }
  },
  "ability:silent-entry": {
    "name": "Silent Entry",
    "old": "Quiet Step",
    "requirements": {
      "version": 1,
      "all": "stealth-training",
      "any": "",
      "none": ""
    }
  },
  "ability:signal-shielding": {
    "name": "Signal Shielding",
    "old": "Technical Aptitude",
    "requirements": {
      "version": 1,
      "all": "technology-training",
      "any": "",
      "none": ""
    }
  },
  "ability:read-the-room": {
    "name": "Read the Room",
    "old": "Social Insight",
    "requirements": {
      "version": 1,
      "all": "social-insight",
      "any": "",
      "none": ""
    }
  },
  "ability:borrowed-features": {
    "name": "Borrowed Features",
    "old": "",
    "requirements": {
      "version": 1,
      "all": "shapeshifting",
      "any": "",
      "none": ""
    }
  },
  "ability:herbal-remedy": {
    "name": "Herbal Remedy",
    "old": "Healer",
    "requirements": {
      "version": 1,
      "all": "healing-training",
      "any": "",
      "none": ""
    }
  },
  "ability:transformation": {
    "name": "Transformation",
    "old": "",
    "requirements": {
      "version": 1,
      "all": "shapeshifting",
      "any": "",
      "none": ""
    }
  },
  "ability:disarming-cut": {
    "name": "Disarming Cut",
    "old": "Liberator",
    "requirements": {
      "version": 1,
      "all": "liberation",
      "any": "",
      "none": ""
    }
  },
  "ability:frost-magic": {
    "name": "Frost Magic",
    "old": "Arcane Study",
    "requirements": {
      "version": 1,
      "all": "",
      "any": "arcane-training,innate-magic",
      "none": ""
    }
  },
  "ability:skyborne-form": {
    "name": "Skyborne Form",
    "old": "",
    "requirements": {
      "version": 1,
      "all": "shapeshifting",
      "any": "",
      "none": ""
    }
  },
  "ability:field-calibrate": {
    "name": "Field Calibrate",
    "old": "Technical Aptitude",
    "requirements": {
      "version": 1,
      "all": "technology-training",
      "any": "",
      "none": ""
    }
  },
  "ability:mediation": {
    "name": "Mediation",
    "old": "Mediator",
    "requirements": {
      "version": 1,
      "all": "mediation",
      "any": "",
      "none": ""
    }
  },
  "ability:masterful-riposte": {
    "name": "Masterful Riposte",
    "old": "Duelist",
    "requirements": {
      "version": 1,
      "all": "dueling",
      "any": "",
      "none": ""
    }
  },
  "ability:signal-disruptor": {
    "name": "Signal Disruptor",
    "old": "Technical Aptitude",
    "requirements": {
      "version": 1,
      "all": "technology-training",
      "any": "",
      "none": ""
    }
  },
  "ability:feedback-jammer": {
    "name": "Feedback Jammer",
    "old": "Technical Aptitude",
    "requirements": {
      "version": 1,
      "all": "technology-training",
      "any": "",
      "none": ""
    }
  },
  "ability:rapid-ascent": {
    "name": "Rapid Ascent",
    "old": "Winged",
    "requirements": {
      "version": 1,
      "all": "",
      "any": "climbing-training,flight-capable",
      "none": ""
    }
  },
  "ability:force-magic": {
    "name": "Force Magic",
    "old": "Arcane Study",
    "requirements": {
      "version": 1,
      "all": "",
      "any": "arcane-training,innate-magic",
      "none": ""
    }
  },
  "ability:heat-sense": {
    "name": "Heat Sense",
    "old": "Keen Sense",
    "requirements": {
      "version": 1,
      "all": "enhanced-senses",
      "any": "",
      "none": ""
    }
  },
  "ability:tiny-shape": {
    "name": "Tiny Shape",
    "old": "",
    "requirements": {
      "version": 1,
      "all": "shapeshifting",
      "any": "",
      "none": ""
    }
  },
  "ability:interface-probe": {
    "name": "Interface Probe",
    "old": "Machine Interface",
    "requirements": {
      "version": 1,
      "all": "machine-interface",
      "any": "",
      "none": ""
    }
  },
  "ability:emergency-treatment": {
    "name": "Emergency Treatment",
    "old": "Field Medicine",
    "requirements": {
      "version": 1,
      "all": "medical-training",
      "any": "",
      "none": ""
    }
  },
  "ability:guardian-s-oath": {
    "name": "Guardian’s Oath",
    "old": "Devoted Guardian",
    "requirements": {
      "version": 1,
      "all": "guardian-training",
      "any": "",
      "none": ""
    }
  },
  "ability:safe-mark": {
    "name": "Safe Mark",
    "old": "Trailblazer",
    "requirements": {
      "version": 1,
      "all": "trail-reading",
      "any": "",
      "none": ""
    }
  },
  "ability:shapechanging": {
    "name": "Shapechanging",
    "old": "",
    "requirements": {
      "version": 1,
      "all": "shapeshifting",
      "any": "",
      "none": ""
    }
  },
  "specialization:nature-magic": {
    "name": "Nature Magic",
    "old": "Steward",
    "requirements": {
      "version": 1,
      "all": "nature-stewardship",
      "any": "",
      "none": ""
    }
  },
  "specialization:interface-security": {
    "name": "Interface Security",
    "old": "Technical Aptitude",
    "requirements": {
      "version": 1,
      "all": "technology-training",
      "any": "",
      "none": ""
    }
  },
  "specialization:construction": {
    "name": "Construction",
    "old": "Community Builder",
    "requirements": {
      "version": 1,
      "all": "community-building",
      "any": "",
      "none": ""
    }
  },
  "specialization:court-protocol": {
    "name": "Court Protocol",
    "old": "Diplomat",
    "requirements": {
      "version": 1,
      "all": "diplomacy",
      "any": "",
      "none": ""
    }
  },
  "specialization:cybernetic-care": {
    "name": "Cybernetic Care",
    "old": "Technical Aptitude",
    "requirements": {
      "version": 1,
      "all": "technology-training",
      "any": "",
      "none": ""
    }
  },
  "specialization:arbitration": {
    "name": "Arbitration",
    "old": "Advocate",
    "requirements": {
      "version": 1,
      "all": "advocacy",
      "any": "",
      "none": ""
    }
  },
  "specialization:command": {
    "name": "Command",
    "old": "Leader",
    "requirements": {
      "version": 1,
      "all": "leadership",
      "any": "",
      "none": ""
    }
  },
  "specialization:glasswork": {
    "name": "Glasswork",
    "old": "Artisan",
    "requirements": {
      "version": 1,
      "all": "craft-training",
      "any": "",
      "none": ""
    }
  },
  "specialization:artifice": {
    "name": "Artifice",
    "old": "Inventor",
    "requirements": {
      "version": 1,
      "all": "invention",
      "any": "",
      "none": ""
    }
  },
  "specialization:ritual-practice": {
    "name": "Ritual Practice",
    "old": "Scholar of Secrets",
    "requirements": {
      "version": 1,
      "all": "research-training",
      "any": "",
      "none": ""
    }
  },
  "specialization:lie-detection": {
    "name": "Lie Detection",
    "old": "Truth Seeker",
    "requirements": {
      "version": 1,
      "all": "truth-seeking",
      "any": "",
      "none": ""
    }
  },
  "specialization:dual-wielding": {
    "name": "Dual Wielding",
    "old": "Quick Reflexes",
    "requirements": {
      "version": 1,
      "all": "quick-reflexes",
      "any": "",
      "none": ""
    }
  },
  "specialization:commerce": {
    "name": "Commerce",
    "old": "Entrepreneur",
    "requirements": {
      "version": 1,
      "all": "entrepreneurship",
      "any": "",
      "none": ""
    }
  },
  "specialization:timeweaving": {
    "name": "Timeweaving",
    "old": "Arcane Study",
    "requirements": {
      "version": 1,
      "all": "arcane-training",
      "any": "",
      "none": ""
    }
  },
  "specialization:dimensional-binding": {
    "name": "Dimensional Binding",
    "old": "Experimentalist",
    "requirements": {
      "version": 1,
      "all": "experimentation",
      "any": "",
      "none": ""
    }
  },
  "specialization:cartography": {
    "name": "Cartography",
    "old": "Pathfinder",
    "requirements": {
      "version": 1,
      "all": "route-finding",
      "any": "",
      "none": ""
    }
  },
  "specialization:construct-link": {
    "name": "Construct Link",
    "old": "Machine Interface",
    "requirements": {
      "version": 1,
      "all": "machine-interface",
      "any": "",
      "none": ""
    }
  },
  "specialization:familiar-binding": {
    "name": "Familiar Binding",
    "old": "Animal Affinity",
    "requirements": {
      "version": 1,
      "all": "animal-affinity",
      "any": "",
      "none": ""
    }
  },
  "specialization:spiritbinding": {
    "name": "Spiritbinding",
    "old": "Spirit Seeker",
    "requirements": {
      "version": 1,
      "all": "spirit-communication",
      "any": "",
      "none": ""
    }
  },
  "specialization:empathy": {
    "name": "Empathy",
    "old": "Empath",
    "requirements": {
      "version": 1,
      "all": "empathy",
      "any": "",
      "none": ""
    }
  },
  "specialization:observation": {
    "name": "Observation",
    "old": "Alertness",
    "requirements": {
      "version": 1,
      "all": "alertness",
      "any": "",
      "none": ""
    }
  },
  "specialization:improvised-weapons": {
    "name": "Improvised Weapons",
    "old": "Resourceful",
    "requirements": {
      "version": 1,
      "all": "resourcefulness",
      "any": "",
      "none": ""
    }
  },
  "specialization:haunt-lore": {
    "name": "Haunt Lore",
    "old": "Mystic",
    "requirements": {
      "version": 1,
      "all": "spiritual-study",
      "any": "",
      "none": ""
    }
  },
  "specialization:engineering": {
    "name": "Engineering",
    "old": "Innovator",
    "requirements": {
      "version": 1,
      "all": "engineering-innovation",
      "any": "",
      "none": ""
    }
  },
  "specialization:balance": {
    "name": "Balance",
    "old": "Sure Footed",
    "requirements": {
      "version": 1,
      "all": "sure-footed",
      "any": "",
      "none": ""
    }
  },
  "specialization:psychological-warfare": {
    "name": "Psychological Warfare",
    "old": "Iron Resolve",
    "requirements": {
      "version": 1,
      "all": "mental-discipline",
      "any": "",
      "none": ""
    }
  },
  "specialization:infiltration": {
    "name": "Infiltration",
    "old": "Infiltrator",
    "requirements": {
      "version": 1,
      "all": "infiltration",
      "any": "",
      "none": ""
    }
  },
  "specialization:contracts": {
    "name": "Contracts",
    "old": "Deal Broker",
    "requirements": {
      "version": 1,
      "all": "contract-negotiation",
      "any": "",
      "none": ""
    }
  },
  "specialization:ship-systems": {
    "name": "Ship Systems",
    "old": "Seafarer",
    "requirements": {
      "version": 1,
      "all": "seafaring",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-agi-quiet-footsteps": {
    "name": "Quiet Footsteps",
    "old": "Quiet Step",
    "requirements": {
      "version": 1,
      "all": "stealth-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-agi-acrobatic-virtuoso": {
    "name": "Acrobatic Virtuoso",
    "old": "Athletic Training",
    "requirements": {
      "version": 1,
      "all": "athletic-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-mig-controlled-demolition": {
    "name": "Controlled Demolition",
    "old": "Technical Aptitude",
    "requirements": {
      "version": 1,
      "all": "technology-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-end-wilderness-hardiness": {
    "name": "Wilderness Hardiness",
    "old": "Survivor",
    "requirements": {
      "version": 1,
      "all": "survival-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-pre-inspiring-mentor": {
    "name": "Inspiring Mentor",
    "old": "Leader",
    "requirements": {
      "version": 1,
      "all": "leadership",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-agi-stage-precision": {
    "name": "Stage Precision",
    "old": "Adaptable",
    "requirements": {
      "version": 1,
      "all": "adaptability",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-pre-animal-rapport": {
    "name": "Animal Rapport",
    "old": "Animal Affinity",
    "requirements": {
      "version": 1,
      "all": "animal-affinity",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-agi-escape-artist": {
    "name": "Escape Artist",
    "old": "Infiltrator",
    "requirements": {
      "version": 1,
      "all": "infiltration",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-rea-master-engineer": {
    "name": "Master Engineer",
    "old": "Technical Aptitude",
    "requirements": {
      "version": 1,
      "all": "technology-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-awa-evidence-recognition": {
    "name": "Evidence Recognition",
    "old": "Investigator",
    "requirements": {
      "version": 1,
      "all": "investigation",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-awa-wilderness-sentinel": {
    "name": "Wilderness Sentinel",
    "old": "Alertness",
    "requirements": {
      "version": 1,
      "all": "alertness",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-agi-rapid-hands": {
    "name": "Rapid Hands",
    "old": "Quick Reflexes",
    "requirements": {
      "version": 1,
      "all": "quick-reflexes",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-pre-compassionate-listening": {
    "name": "Compassionate Listening",
    "old": "Empath",
    "requirements": {
      "version": 1,
      "all": "empathy",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-end-rescue-stamina": {
    "name": "Rescue Stamina",
    "old": "Protector",
    "requirements": {
      "version": 1,
      "all": "rescue-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-rea-master-theorist": {
    "name": "Master Theorist",
    "old": "Arcane Study",
    "requirements": {
      "version": 1,
      "all": "arcane-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-mig-rescue-specialist": {
    "name": "Rescue Specialist",
    "old": "Protector",
    "requirements": {
      "version": 1,
      "all": "rescue-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-pre-performance-presence": {
    "name": "Performance Presence",
    "old": "Adaptable",
    "requirements": {
      "version": 1,
      "all": "adaptability",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-rea-mechanical-analysis": {
    "name": "Mechanical Analysis",
    "old": "Technical Aptitude",
    "requirements": {
      "version": 1,
      "all": "technology-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-end-rescue-endurance": {
    "name": "Rescue Endurance",
    "old": "Protector",
    "requirements": {
      "version": 1,
      "all": "rescue-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-awa-forensic-eye": {
    "name": "Forensic Eye",
    "old": "Investigator",
    "requirements": {
      "version": 1,
      "all": "investigation",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-end-physical-discipline": {
    "name": "Physical Discipline",
    "old": "Athletic Training",
    "requirements": {
      "version": 1,
      "all": "athletic-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-rea-financial-analysis": {
    "name": "Financial Analysis",
    "old": "Resourceful",
    "requirements": {
      "version": 1,
      "all": "resourcefulness",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-mig-hauling": {
    "name": "Hauling",
    "old": "Survivor",
    "requirements": {
      "version": 1,
      "all": "survival-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-end-wilderness-veteran": {
    "name": "Wilderness Veteran",
    "old": "Survivor",
    "requirements": {
      "version": 1,
      "all": "survival-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-awa-environmental-watch": {
    "name": "Environmental Watch",
    "old": "Alertness",
    "requirements": {
      "version": 1,
      "all": "alertness",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-pre-community-luminary": {
    "name": "Community Luminary",
    "old": "Community Builder",
    "requirements": {
      "version": 1,
      "all": "community-building",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-awa-trail-reading": {
    "name": "Trail Reading",
    "old": "Trailblazer",
    "requirements": {
      "version": 1,
      "all": "trail-reading",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-pre-community-outreach": {
    "name": "Community Outreach",
    "old": "Community Builder",
    "requirements": {
      "version": 1,
      "all": "community-building",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-agi-silent-passage": {
    "name": "Silent Passage",
    "old": "Quiet Step",
    "requirements": {
      "version": 1,
      "all": "stealth-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-end-steady-recovery": {
    "name": "Steady Recovery",
    "old": "Disciplined",
    "requirements": {
      "version": 1,
      "all": "disciplined-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-pre-master-diplomat": {
    "name": "Master Diplomat",
    "old": "Diplomat",
    "requirements": {
      "version": 1,
      "all": "diplomacy",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-pre-negotiation-preparation": {
    "name": "Negotiation Preparation",
    "old": "Diplomat",
    "requirements": {
      "version": 1,
      "all": "diplomacy",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-awa-animal-observation": {
    "name": "Animal Observation",
    "old": "Animal Affinity",
    "requirements": {
      "version": 1,
      "all": "animal-affinity",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-rea-arcane-theory": {
    "name": "Arcane Theory",
    "old": "Arcane Study",
    "requirements": {
      "version": 1,
      "all": "arcane-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-rea-master-researcher": {
    "name": "Master Researcher",
    "old": "Scholar of Secrets",
    "requirements": {
      "version": 1,
      "all": "research-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-end-patient-watch": {
    "name": "Patient Watch",
    "old": "Alertness",
    "requirements": {
      "version": 1,
      "all": "alertness",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-agi-precision-technician": {
    "name": "Precision Technician",
    "old": "Technical Aptitude",
    "requirements": {
      "version": 1,
      "all": "technology-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-mig-master-smith-s-strength": {
    "name": "Master Smith’s Strength",
    "old": "Artisan",
    "requirements": {
      "version": 1,
      "all": "craft-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-mig-climbing-strength": {
    "name": "Climbing Strength",
    "old": "Trailblazer",
    "requirements": {
      "version": 1,
      "all": "trail-reading",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-end-disciplined-conditioning": {
    "name": "Disciplined Conditioning",
    "old": "Disciplined",
    "requirements": {
      "version": 1,
      "all": "disciplined-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-awa-wilderness-signs": {
    "name": "Wilderness Signs",
    "old": "Survivor",
    "requirements": {
      "version": 1,
      "all": "survival-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-rea-inventive-design": {
    "name": "Inventive Design",
    "old": "Inventor",
    "requirements": {
      "version": 1,
      "all": "invention",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-mig-heavy-labor": {
    "name": "Heavy Labor",
    "old": "Athletic Training",
    "requirements": {
      "version": 1,
      "all": "athletic-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-awa-master-tracker": {
    "name": "Master Tracker",
    "old": "Trailblazer",
    "requirements": {
      "version": 1,
      "all": "trail-reading",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-rea-medical-study": {
    "name": "Medical Study",
    "old": "Field Medicine",
    "requirements": {
      "version": 1,
      "all": "medical-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-pre-inspiring-example": {
    "name": "Inspiring Example",
    "old": "Leader",
    "requirements": {
      "version": 1,
      "all": "leadership",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-mig-rescue-lift": {
    "name": "Rescue Lift",
    "old": "Protector",
    "requirements": {
      "version": 1,
      "all": "rescue-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-mig-forge-work": {
    "name": "Forge Work",
    "old": "Artisan",
    "requirements": {
      "version": 1,
      "all": "craft-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-agi-acrobatic-control": {
    "name": "Acrobatic Control",
    "old": "Athletic Training",
    "requirements": {
      "version": 1,
      "all": "athletic-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-awa-social-signals": {
    "name": "Social Signals",
    "old": "Social Insight",
    "requirements": {
      "version": 1,
      "all": "social-insight",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-end-environmental-adaptation": {
    "name": "Environmental Adaptation",
    "old": "Adaptable",
    "requirements": {
      "version": 1,
      "all": "adaptability",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-rea-historical-research": {
    "name": "Historical Research",
    "old": "Scholar of Secrets",
    "requirements": {
      "version": 1,
      "all": "research-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-mig-enduring-laborer": {
    "name": "Enduring Laborer",
    "old": "Athletic Training",
    "requirements": {
      "version": 1,
      "all": "athletic-training",
      "any": "",
      "none": ""
    }
  },
  "attributeTalent:attribute-agi-disassembly": {
    "name": "Disassembly",
    "old": "Technical Aptitude",
    "requirements": {
      "version": 1,
      "all": "technology-training",
      "any": "",
      "none": ""
    }
  }
};
