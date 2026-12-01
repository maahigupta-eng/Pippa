// Glossary: the terms Pippa uses, then how to read its ratings and scores.
import { FunderLegend, ResourcesLegend } from "./Legend";

const GROUPS: [string, [string, string][]][] = [
  [
    "The method",
    [
      ["Building your case", "Who you are, the challenge you are taking on, and what the money is for. Everything else builds on it."],
      ["Internal resources", "What you already hold: people, space and equipment, spare capacity in programmes, and costs you could cut."],
      ["External resources", "Money and support from outside: funders and investors, partners, lenders and donors."],
      ["Range of your ask", "How much to ask for, in tiers: a minimum that still works, a target, and a stretch, each with what it buys."],
    ],
  ],
  [
    "Kinds of support",
    [
      ["Grant", "Money you don't repay, given for an agreed purpose."],
      ["Recoverable grant", "A grant you repay if the project earns money, and keep if it doesn't."],
      ["Loan", "Money you repay, usually with interest."],
      ["Impact investment", "Money invested to earn a return and to achieve a social or environmental result."],
      ["Equity investment", "Money given for a share of a company. Angel investors back early-stage companies; venture capital backs growing ones."],
      ["Angel investment", "Money from a person who backs an early-stage venture, usually for a share of it, often with advice and contacts too."],
      ["In kind", "Support given as goods, space, equipment or staff time instead of money."],
      ["Blended finance", "Grants, investment and loans combined in one deal, where public or philanthropic money lowers the risk for others."],
    ],
  ],
  [
    "In Pippa's results",
    [
      ["Co-financing", "The share of a project you cover yourself, in cash or in kind. Many funders and investors expect it."],
      ["Material fit", "Whether the substance lines up: focus, place, size of the award, kind of support, timing."],
      ["Symbolic fit", "Whether you share a language and values: how they talk about the problem, and what they want to be seen supporting."],
      ["Drift", "How far you would have to bend your work to fit a funder or investor."],
    ],
  ],
];

export default function Glossary() {
  return (
    <section className="glossary">
      <p className="eyebrow">Glossary</p>
      <h1>The words Pippa uses</h1>
      <p className="lead">Plain definitions first. How to read the ratings and scores is further down.</p>

      {GROUPS.map(([g, terms]) => (
        <div key={g} className="term-group">
          <h2>{g}</h2>
          <dl className="term-grid">
            {terms.map(([t, d]) => (
              <div key={t} className="term">
                <dt>{t}</dt>
                <dd>{d}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}

      <aside className="credit">
        <p className="credit-k">Where material and symbolic fit come from</p>
        <p>
          Pippa's two fit measures draw on <cite>Disciplining God: The Meaning of Sovereignty</cite> by Maahi Gupta (M.S. thesis, NYU Center for Global Affairs, 2026),
          which reads power through its material and symbolic sides.
        </p>
        <a href="https://radiant-paletas-a3a286.netlify.app/" target="_blank" rel="noopener noreferrer">
          Explore the research in Winston →
        </a>
      </aside>

      <h2 className="gl-h">How to read the ratings</h2>
      <ResourcesLegend open />
      <FunderLegend open />
    </section>
  );
}
