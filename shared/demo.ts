// The demo case for walkthroughs: Group 2 ("Fit for the Future") from the Quo Vadis worksheets,
// filled out with illustrative figures that match the demo asset register.
import type { CaseChallenge, CaseProfile } from "./types";

export const DEMO_TITLE = "Fit for the Future: youth employment in Banjul";

export const DEMO_PROFILE: CaseProfile = {
  who: "organisation",
  office:
    "Our national association in The Gambia. Two village sites near Banjul and a national office, about 90 staff. We run family-based care, a kindergarten, and a youth programme for young people leaving care.",
  programmes: "",
  served: "",
  scale: "",
  purpose: "Project costs, Partnerships",
  range: "USD 250,000 over two years; at least USD 150,000 to start",
  raised: "Nothing yet for this project",
  support: "Grants, Contributions and donations, In-kind support, Partnerships",
};

export const DEMO_CHALLENGE: CaseChallenge = {
  problem:
    "Young people leaving the protection system in Banjul face barriers to entering the labour market. Most leave care at 18 with no work experience, no professional network and skills that don't match what local employers need.",
  mission:
    "To increase youth employment in Banjul through market-driven vocational training and skills development. We want to reopen our idle vocational workshop and computer lab as a training hub for 60 care leavers and 60 young people from the community each year, with employers co-designing the courses and taking graduates as apprentices. With about USD 250,000 over two years we can run the pilot at Village site B. With USD 600,000 we could add a second hub in town and a small fund to help graduates start their own businesses.",
  stakeholders: "",
  value: "",
};

/** What Internal resources is for, pre-filled on that step. */
export const DEMO_PURPOSE = "Reopen the vocational workshop and computer lab at Village site B as a youth training hub for 120 young people a year.";

/** Facts to draw on when Pippa asks its follow-up questions. Shown on the case page in demo mode. */
export const DEMO_FACTS: { q: string; a: string }[] = [
  { q: "Trainers and costs", a: "6 trainers (carpentry, tailoring, digital, two mentors, one job coach) at about USD 9,000 a year each." },
  { q: "Employers", a: "Two hotels and a construction firm have said they would take apprentices. The Chamber of Commerce has offered to help design the courses." },
  { q: "Paying for itself", a: "Evening digital courses for paying adults in the computer lab. Furniture and uniforms made in the workshop, sold to schools and hotels." },
  { q: "Raised so far", a: "Nothing yet for this project. Core funds cover the buildings and existing staff." },
  { q: "The diaspora", a: "The Gambian diaspora is about 10% of the population and sends home over USD 500 million a year, around 22% of GDP. Many left looking for work themselves." },
  { q: "Government", a: "The Ministry of Youth runs a national apprenticeship scheme. We have not worked with it yet." },
  { q: "Results so far", a: "Of last year's 40 care leavers, 9 found steady work within a year." },
  { q: "What we won't do", a: "No loans in the first year. No funding tied to residential care expansion." },
];
