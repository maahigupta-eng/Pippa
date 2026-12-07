// Demo cases for walkthroughs. Each has a case, a pre-filled Internal resources form, demo files,
// and a bank of answers to the questions Pippa tends to ask, matched to each question by its words.
import type { CaseChallenge, CaseProfile } from "./types";

type Bank = { keys: string[]; a: string }[];
export interface Demo {
  key: string;
  /** Shown on the "Load a demo case" link. */
  label: string;
  title: string;
  profile: CaseProfile;
  challenge: CaseChallenge;
  purpose: string;
  amount: string;
  files: { internal?: { url: string; name: string }; funder?: { url: string; name: string } };
  bank: Bank;
}

// SOS: youth employment, drawn from the Quo Vadis worksheets, kept anonymous, illustrative figures.
const SOS_TITLE = "Youth skills and jobs hubs, Greater Banjul";

const SOS_PROFILE: CaseProfile = {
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

const SOS_CHALLENGE: CaseChallenge = {
  problem:
    "Young people leaving the protection system in Greater Banjul face barriers to entering the labour market, and so do many young people in the communities around us. Most leave school or care with no work experience, no professional network and skills that don't match what employers need.",
  mission:
    "Build a network of youth skills and jobs hubs across Greater Banjul, starting with our idle vocational workshop and computer lab at Village site B. Over three years, train 1,500 young people, about a third of them leaving care, in hospitality, construction trades, tailoring and digital skills designed with employers, and place at least 60% in jobs, apprenticeships or their own businesses. USD 900,000 runs the first hub for 500 young people. USD 2.4 million adds hubs in Banjul and Brikama and a placement team. USD 4.5 million adds a seed fund for young entrepreneurs and a joint apprenticeship standard with the Ministry of Youth that could be used nationally.",
  stakeholders: "",
  value: "",
};

const SOS_PURPOSE = "Reopen the vocational workshop and computer lab at Village site B as the first youth skills and jobs hub, then open two more.";
const SOS_AMOUNT = "USD 2.4 million over three years; at least USD 900,000 for the first hub";

const SOS_BANK: Bank = [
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


// Endeavour Scholarship Foundation. Public facts from endeavourscholarship.org, Kallman Worldwide and press
// coverage (2019 to 2026). Budget figures, the 2027 to 2028 plan and anything internal are illustrative until
// replaced with figures from Endeavour's own documents.
const END_TITLE = "Endeavour Scholarship: more Mission Teams, more funders";

const END_PROFILE: CaseProfile = {
  who: "organisation",
  office:
    "The Endeavour Scholarship Foundation, a US 501(c)(3) in Waldwick, New Jersey, founded in 2019 by Tom Kallman with Apollo 15 astronaut Al Worden. Kallman Worldwide, which organises the US presence at international airshows and defence shows, administers the programme.",
  programmes: "",
  served: "",
  scale: "",
  purpose: "Project costs, Scaling up, Partnerships",
  support: "Grants, Contributions and donations, In-kind support, Partnerships",
  range: "USD 500,000 a year funds 12 Mission Teams. At least USD 250,000 keeps six teams. Up to USD 750,000 adds an alumni network, follow-up grants for educators and four new countries.",
  raised: "The Kallman Foundation covers most of each year's cost. Corporate partner packages and individual gifts cover the rest.",
  followups: [
    "Staffing: the Foundation has no paid staff. Kallman Worldwide's team runs selection, travel and award ceremonies alongside its trade-show work.",
    "Partners: national space agencies (Bahrain's NSSA, the Polish Space Agency, the Mohammed Bin Rashid Space Centre), airshow organisers (AMDA Foundation, Experia Events, Targi Kielce), the RAF Air Cadets and AmCham Australia run selection in their countries. The U.S. Space & Rocket Center hosts every team and has paid for the Ukrainian team two years running.",
    "Earning money: companies buy partner packages, from USD 12,000 to USD 50,000 over two years, for logos on team apparel, the website and VIP places at award ceremonies.",
    "Results so far: 208 scholarships since 2019, including 36 educators, across 11 countries and 29 Mission Teams. There is no formal follow-up of what alumni go on to study or do.",
  ].join(" | "),
};

const END_CHALLENGE: CaseChallenge = {
  problem:
    "Talented secondary students and STEM teachers in many countries never get hands-on space and engineering experience. A week at Space Camp with flights, lodging and meals costs about USD 7,000 a scholar, far beyond most families and schools. Endeavour covers the full cost, but most of the money comes from one funder, so the number of teams each year depends on a single budget.",
  mission:
    "Grow from about six Mission Teams a year to twelve by 2028, across 15 countries, each team of five students aged 16 to 18 and one STEM educator, chosen by in-country panels and awarded at international airshows. Spread the funding across corporate partners, foundations, space agencies and individual donors so that no single funder pays more than a third. USD 250,000 a year keeps six teams. USD 500,000 funds twelve. USD 750,000 adds an alumni network, small grants for educators to run space projects at home, and four new countries in Africa and South Asia.",
  stakeholders: "",
  value: "",
};

const END_PURPOSE =
  "Fund the 2027 and 2028 Mission Teams from a wider base of funders, using what Endeavour already has: airshow audiences, partner agencies, alumni and astronaut ambassadors.";
const END_AMOUNT = "USD 500,000 a year for 12 Mission Teams; at least USD 250,000 to keep six teams";

const END_BANK: Bank = [
  { keys: ["airshow", "air show", "trade show", "event", "pavilion", "exhibitor", "booth", "ceremony", "audience"], a: "Kallman Worldwide runs the USA Partnership Pavilion at about nine airshows and defence shows a year, including Farnborough, Dubai, Singapore and Avalon. Thousands of aerospace and defence companies exhibit. Award ceremonies take place there." },
  { keys: ["match", "matching", "double"], a: "At Indo Pacific 2025, Kallman Worldwide matched every dollar given by exhibiting companies until the award ceremony." },
  { keys: ["space camp", "rocket center", "huntsville", "alabama", "tuition"], a: "The U.S. Space & Rocket Center hosts every team, has paid for the Ukrainian team two years running, and its Education Foundation sends the US teams." },
  { keys: ["astronaut", "ambassador", "worden", "duke", "celebrity", "name", "brand", "legacy"], a: "Apollo 16 astronaut Charlie Duke is an Endeavour ambassador, and former Shuttle commander Mike Bloomfield has presented awards. alworden.com lists the Foundation as part of Al Worden's legacy and sells limited-edition Apollo memorabilia." },
  { keys: ["alumni", "graduate", "former scholar", "network", "past recipient"], a: "208 scholars since 2019. Teams keep in touch informally after camp, but there is no alumni network or record of what they study next." },
  { keys: ["video", "application", "applicant", "content", "media", "photo", "story", "stories", "film"], a: "Every applicant submits a three-minute video. Hundreds are received each year and are not used after selection. A photo archive covers every class since 2019." },
  { keys: ["apparel", "logo", "uniform", "flight suit", "visibility", "recognition"], a: "Partner logos go on the team apparel, the website and the welcome kits. Teams wear the apparel at camp and at the award ceremony." },
  { keys: ["agency", "government", "ministry", "embassy", "public", "national"], a: "Space agencies in Bahrain and Poland co-run selection. Bahrain's NSSA has written the programme into its strategic plan. The Alabama Department of Commerce features the programme." },
  { keys: ["educator", "teacher", "school", "classroom", "lesson"], a: "36 educators have attended the week-long Educator Program and taken NASA-inspired lesson plans back to their schools. Each teaches hundreds of students a year." },
  { keys: ["staff", "volunteer", "panel", "team", "people", "judge"], a: "In-country panels of volunteers from partner agencies and schools score the videos and interview finalists. Kallman Worldwide staff handle travel and logistics." },
  { keys: ["flight", "airfare", "airline", "travel", "hotel", "lodging", "insurance"], a: "Airfare is the largest single cost. There is no airline or hotel partner yet." },
  { keys: ["restrict", "donor", "condition", "earmark", "tied"], a: "Individual gifts go to the scholarship fund without conditions. Partner packages are tied to the countries the partner chooses." },
  { keys: ["earn", "income", "fee", "sell", "revenue", "package", "sponsor", "corporate"], a: "Partner packages: Mercury from USD 12,000, Gemini from USD 25,000 and Apollo from USD 50,000, each over two years." },
  { keys: ["more money", "bigger", "scale", "stretch", "larger", "expand", "grow", "new countr"], a: "More money adds teams in new countries, an alumni network, and small grants for educators to run space projects at home." },
  { keys: ["raised", "already", "secured", "committed", "kallman foundation"], a: "The Kallman Foundation covers most of each year's cost. Partner packages and individual gifts cover the rest." },
  { keys: ["result", "outcome", "track record", "evidence", "data", "impact"], a: "208 scholarships across 11 countries since 2019. Scholars report plans for STEM degrees, but there is no systematic follow-up yet." },
];

export const DEMOS: Demo[] = [
  {
    key: "endeavour",
    label: "STEM scholarships (Endeavour)",
    title: END_TITLE,
    profile: END_PROFILE,
    challenge: END_CHALLENGE,
    purpose: END_PURPOSE,
    amount: END_AMOUNT,
    files: {
      internal: { url: "/demo/endeavour-programme-assets-2026.xlsx", name: "Endeavour programme assets 2026.xlsx" },
      funder: { url: "/demo/corvane-stem-access-2027.pdf", name: "Corvane Foundation 2027 call.pdf" },
    },
    bank: END_BANK,
  },
  {
    key: "sos",
    label: "youth skills hubs (SOS)",
    title: SOS_TITLE,
    profile: SOS_PROFILE,
    challenge: SOS_CHALLENGE,
    purpose: SOS_PURPOSE,
    amount: SOS_AMOUNT,
    files: {
      internal: { url: "/demo/fixed-asset-register-2025.xlsx", name: "Fixed asset register 2025.xlsx" },
      funder: { url: "/demo/harbourline-call-2027.pdf", name: "Harbourline Foundation 2027 call.pdf" },
    },
    bank: SOS_BANK,
  },
];

export const demoByTitle = (title?: string) => DEMOS.find((d) => d.title === title);

/** The best demo answer for a question Pippa asks, or its own example if nothing fits. */
export function demoAnswer(bank: Bank, question: string, example?: string, why?: string): string {
  const q = ` ${question} ${why || ""} `.toLowerCase();
  let best = { score: 0, a: "" };
  const has = (text: string, k: string) => new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${k.length <= 4 ? "s?\\b" : ""}`).test(text);
  const ql = question.toLowerCase();
  for (const b of bank) {
    const score = b.keys.filter((k) => has(q, k)).length + (b.keys.some((k) => has(ql, k)) ? 0.5 : 0);
    if (score > best.score) best = { score, a: b.a };
  }
  return best.a || example || "";
}
