// The demo case for walkthroughs. Drawn from the youth employment cases in the Quo Vadis worksheets,
// kept anonymous, with illustrative figures that match the demo asset register.
import type { CaseChallenge, CaseProfile } from "./types";

export const DEMO_TITLE = "Youth skills and jobs hubs, Greater Banjul";

export const DEMO_PROFILE: CaseProfile = {
  who: "organisation",
  office:
    "A national child-care organisation in The Gambia. Two village sites near Banjul and a national office, about 90 staff. We run family-based care, a kindergarten, and a programme for young people leaving care.",
  programmes: "",
  served: "",
  scale: "",
  purpose: "Project costs, Partnerships, Scaling up",
  support: "Grants, Contributions and donations, In-kind support, Partnerships",
  range: "USD 2.4 million over three years. At least USD 900,000 for the first hub. Up to USD 4.5 million with a seed fund for young entrepreneurs.",
  raised: "Nothing yet for this project. Core funds cover the buildings and existing staff.",
  followups: [
    "Staffing: each hub needs 14 trainers, mentors and job coaches at about USD 11,000 a year each.",
    "Employers: 12 employers, including two hotel groups, a construction firm and a mobile network, have signed letters of intent to take apprentices. The Chamber of Commerce will co-design the courses.",
    "Earning money: paid evening courses for adults, and furniture and uniforms made in the workshop for schools and hotels, could cover about 15% of running costs by year three.",
    "Results so far: of last year's 40 care leavers, 9 found steady work within a year.",
  ].join(" | "),
};

export const DEMO_CHALLENGE: CaseChallenge = {
  problem:
    "Young people leaving the protection system in Greater Banjul face barriers to entering the labour market, and so do many young people in the communities around us. Most leave school or care with no work experience, no professional network and skills that don't match what employers need.",
  mission:
    "Build a network of youth skills and jobs hubs across Greater Banjul, starting with our idle vocational workshop and computer lab at Village site B. Over three years, train 1,500 young people, about a third of them leaving care, in hospitality, construction trades, tailoring and digital skills designed with employers, and place at least 60% in jobs, apprenticeships or their own businesses. USD 900,000 runs the first hub for 500 young people. USD 2.4 million adds hubs in Banjul and Brikama and a placement team. USD 4.5 million adds a seed fund for young entrepreneurs and a joint apprenticeship standard with the Ministry of Youth that could be used nationally.",
  stakeholders: "",
  value: "",
};

/** Internal resources form, pre-filled for the demo case. */
export const DEMO_PURPOSE = "Reopen the vocational workshop and computer lab at Village site B as the first youth skills and jobs hub, then open two more.";
export const DEMO_AMOUNT = "USD 2.4 million over three years; at least USD 900,000 for the first hub";

/** Answers to the questions Pippa tends to ask later on. Matched to each question by its words. */
const BANK: { keys: string[]; a: string }[] = [
  { keys: ["restrict", "donor", "grant agreement", "funded by", "condition", "reuse", "re-use", "free to use", "tools", "workshop", "sewing", "machine"], a: "The workshop, sewing machines and computer lab came from a donor project that ended in 2019. The restriction period in that agreement has passed." },
  { keys: ["computer", "lab", "evening", "weekend", "digital"], a: "The school uses the computer lab in school hours only. It is empty in the evenings and at weekends." },
  { keys: ["vehicle", "sell", "land cruiser", "pickup", "car", "dispos"], a: "The two Land Cruisers and the broken pickup could be sold. The minibus is free outside school runs." },
  { keys: ["land", "plot", "hectare", "farm", "borehole"], a: "The 3.2-hectare plot with a borehole has been unused since 2018. The town-centre plot on the main road is also unused." },
  { keys: ["staff", "colleague", "volunteer", "youth worker", "mentor", "empty office", "team"], a: "Two of our youth workers already mentor care leavers. Two offices at the national office have been empty since the 2024 restructure." },
  { keys: ["kindergarten", "afternoon", "classroom"], a: "The kindergarten is empty after 1pm and could host theory classes in the afternoon." },
  { keys: ["guest", "hotel", "accommodat", "room"], a: "The guesthouse is used about 30 nights a year and could host visiting trainers or run as a training hotel." },
  { keys: ["solar", "energy", "power", "generator", "electric"], a: "The solar array produces a surplus at midday that we don't use. It could run the workshop machines." },
  { keys: ["employer", "business", "company", "partner", "apprentice", "chamber"], a: "12 employers have signed letters of intent to take apprentices, including two hotel groups, a construction firm and a mobile network." },
  { keys: ["earn", "income", "fee", "sell", "revenue", "pay for itself", "paying"], a: "Paid evening courses for adults, and furniture and uniforms made in the workshop for schools and hotels." },
  { keys: ["diaspora", "abroad", "remittance"], a: "About 10% of Gambians live abroad and send home over USD 500 million a year. Many left looking for work themselves." },
  { keys: ["government", "ministry", "public", "policy", "national"], a: "The Ministry of Youth runs a national apprenticeship scheme. We have not worked with it yet but would like to." },
  { keys: ["more money", "bigger", "scale", "stretch", "larger", "expand", "second", "grow"], a: "More money adds hubs in Banjul and Brikama, a placement team, and a seed fund for graduates who want to start businesses." },
  { keys: ["raised", "already", "secured", "committed"], a: "Nothing yet for this project. Core funds cover the buildings and existing staff." },
  { keys: ["result", "outcome", "track record", "evidence", "data"], a: "Of last year's 40 care leavers, 9 found steady work within a year. We track every care leaver for two years after they leave." },
];

/** The best demo answer for a question Pippa asks, or its own example if nothing fits. */
export function demoAnswer(question: string, example?: string, why?: string): string {
  const q = ` ${question} ${why || ""} `.toLowerCase();
  let best = { score: 0, a: "" };
  const has = (text: string, k: string) => new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${k.length <= 4 ? "s?\\b" : ""}`).test(text);
  const ql = question.toLowerCase();
  for (const b of BANK) {
    const score = b.keys.filter((k) => has(q, k)).length + (b.keys.some((k) => has(ql, k)) ? 0.5 : 0);
    if (score > best.score) best = { score, a: b.a };
  }
  return best.a || example || "";
}
