// Glossary: how to read Pippa's ratings, and the terms it uses. Linked from results and the footer.
import { FunderLegend, ResourcesLegend } from "./Legend";

const TERMS: [string, string][] = [
  ["Internal resources", "What your organisation, or you, already hold: people, buildings and equipment, spare capacity in programmes, and costs you could cut."],
  ["External resources", "Money and support from outside: funders and investors, partners, lenders and donors."],
  ["Range of your ask", "The amount you ask for, set out in tiers: the minimum that still works, a target, and a stretch, each with what it buys."],
  ["Co-financing", "The share of a project you cover yourself, in cash or in kind. Many funders and investors expect it."],
  ["In kind", "Support given as goods, space, equipment or staff time instead of money."],
  ["Recoverable grant", "A grant you repay if the project earns money, and keep if it doesn't."],
  ["Impact investment", "Money invested to earn a return and to achieve a social or environmental result."],
  ["Equity investment", "Money given in exchange for a share of a company. Angel investors do this for early-stage companies; venture capital for larger, growing ones."],
  ["Blended finance", "A mix of grants, investment and loans in one deal, where public or philanthropic money lowers the risk for others."],
  ["Drift", "How far you would have to bend your work to fit a funder or investor."],
];

export default function Glossary() {
  return (
    <section className="glossary">
      <h1>Glossary</h1>
      <p className="lead">How to read Pippa's ratings and scores, and what the terms mean.</p>
      <ResourcesLegend open />
      <FunderLegend open />
      <h2>Terms</h2>
      <dl className="terms">
        {TERMS.map(([t, d]) => (
          <div key={t}>
            <dt>{t}</dt>
            <dd>{d}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
