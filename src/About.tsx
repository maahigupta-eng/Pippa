import { TEAM } from "./config";

const PRINCIPLES = [
  { k: "Reads first", t: "Pippa works from your case and your documents. Nothing is assumed, and missing facts are listed as missing." },
  { k: "Shows its working", t: "Every finding points to the line, row or page behind it, so you can check it in seconds." },
  { k: "Leaves the call to you", t: "Pippa weighs the evidence and sets out the trade-offs. The decision is always yours." },
];

const STEPS = [
  { n: 1, title: "Building your case", text: "Who you are, what you need, and the challenge you are taking on. The form changes with who is asking." },
  { n: 2, title: "Internal resources", text: "Your registers, budgets and reports, read for capacity that is idle, underused or shareable, and ranked by risk, effort and confidence." },
  { n: 3, title: "External resources", text: "Which funders and investors fit your case, and a full check on any one: eligibility, fit, the route in, and what the partnership offers them." },
];

const CONSTITUTION: { k: string; tone: string; items: string[] }[] = [
  {
    k: "What Pippa reads",
    tone: "read",
    items: [
      "Your case: the problem, the mission, the range and the terms you set.",
      "Your files: asset registers, budgets, reports, or a funder's call. Every Internal resources finding comes from these, and points back to the line it came from.",
      "Its method: the Quo Vadis approach to social enterprise and resource mobilisation, and two fit measures, material and symbolic, from Disciplining God (Maahi Gupta, NYU, 2026).",
    ],
  },
  {
    k: "Where it looks for funders and investors",
    tone: "look",
    items: [
      "Funders' own pages: programme pages, calls for proposals, eligibility rules and guidelines.",
      "Official sources: government, bilateral and multilateral programme pages.",
      "Published records: annual reports, lists of past grantees, and public filings such as US 990s.",
      "Only what is open to the public. Pippa can't read pages behind a login or paywall, or sites that block automated reading.",
    ],
  },
  {
    k: "What it keeps",
    tone: "keep",
    items: [
      "Funders and investors that fit your case on both measures: what they fund, and what they stand for.",
      "Calls that are open now, rolling, or opening soon.",
      "Two or three named funders, each linked to the page Pippa found, and one or two kinds of funder worth exploring.",
      "Award sizes and deadlines as the page states them. Where a page doesn't say, Pippa writes \"Not stated\".",
    ],
  },
  {
    k: "What it leaves out",
    tone: "reject",
    items: [
      "Calls that have closed.",
      "Funders whose rules rule you out: the wrong country, type of organisation or size, or something they don't fund.",
      "Funders you asked to avoid, and kinds of support you said you won't take.",
      "Listings sites, when the funder's own page is available.",
      "Anything it can't stand behind. Pippa never invents a funder, programme, link, amount or deadline, and drops any link it didn't find itself.",
    ],
  },
  {
    k: "How it advises",
    tone: "advise",
    items: [
      "It ranks by how well it believes each option fits, and says why.",
      "It names what to watch out for, and what it couldn't confirm.",
      "It asks when information is missing, instead of guessing.",
      "It suggests. You decide.",
    ],
  },
  {
    k: "Your information",
    tone: "data",
    items: [
      "Files are read for your analysis and not kept.",
      "Results stay in your account until you delete them.",
      "Nothing you share trains AI models.",
      "Remove names of children, families and staff before you upload.",
    ],
  },
];

export default function About() {
  return (
    <article className="about">
      <header className="about-hero">
        <p className="eyebrow">About Pippa</p>
        <h1>An advisor for resource mobilisation.</h1>
        <p className="lead">
          External funding is harder to win and comes with more conditions. The strongest asks now start from your internal resources, what
          you already hold. Pippa does the reading that takes most people weeks, and hands the judgement back to you.
        </p>
      </header>

      <section className="about-principles">
        {PRINCIPLES.map((p) => (
          <div key={p.k} className="principle">
            <h2>{p.k}</h2>
            <p>{p.t}</p>
          </div>
        ))}
      </section>

      <section>
        <h2>How it works</h2>
        <ol className="about-steps">
          {STEPS.map((s) => (
            <li key={s.n}>
              <span className={`about-n n${s.n}`}>{s.n}</span>
              <div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="muted small">Ask Pippa sits beside every result: press on a finding, test a framing, or ask what would change the recommendation.</p>
      </section>

      <section id="constitution" className="constitution">
        <h2>Pippa's constitution</h2>
        <p className="lead">Where Pippa's information comes from, what it keeps, what it leaves out, and how it advises.</p>
        <div className="const-grid">
          {CONSTITUTION.map((c) => (
            <div key={c.k} className={`const-card const-${c.tone}`}>
              <h3>{c.k}</h3>
              <ul>
                {c.items.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2>Meet the team</h2>
        <div className="about-team">
          {TEAM.map((m) => (
            <div key={m.name} className={`about-person tone-${m.tone}`}>
              <img src={m.photo} alt={m.name} width={88} height={88} />
              <div>
                <h3>{m.name}</h3>
                <p className="about-role">{m.role}</p>
                <p>{m.line}</p>
                <p className="about-links">
                  {m.email && <a href={`mailto:${m.email}`}>Email</a>}
                  {m.linkedin && (
                    <a href={m.linkedin} target="_blank" rel="noreferrer">
                      LinkedIn
                    </a>
                  )}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </article>
  );
}
