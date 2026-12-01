// How to read Pippa's ratings. Keep this in step with "Rating definitions" in worker/playbook.md:
// the AI rates by those definitions, and this panel shows users the same ones.

const LEVELS = {
  risk: {
    low: "Doesn't affect the people you serve or your core work. No restrictions on the resource. Easy to undo.",
    medium: "Touches the people you serve or your core work, uses a resource with unclear conditions, or takes time from current work. Manageable with care and approval.",
    high: "Could harm the people you serve, break a funding condition, pull resources from your core work, or be hard to undo (for example, selling land).",
  },
  effort: {
    low: "Can start within a month with the people you have and a simple sign-off. Little or no upfront cost.",
    medium: "One to three months. Some upfront cost, a partner, or senior approval.",
    high: "More than three months. Significant investment, legal work, or approval from the top.",
  },
  confidence: {
    high: "Your documents state the key facts directly, and your answers confirm them.",
    medium: "Some key facts are stated; others are estimated or assumed.",
    low: "Mostly inferred. The main facts (value, demand, restrictions) aren't in what you gave Pippa.",
  },
};

const TYPES: [string, string][] = [
  ["Human", "Staff skills or time offered to others for a fee, or shared with partners."],
  ["Material", "Buildings, land, equipment or vehicles used for the project, rented out, or sold."],
  ["Project", "Spare capacity in a running programme (a school, clinic, workshop) offered to others."],
  ["Saving", "A cost cut or avoided, freeing money for the project."],
];

function LevelTable() {
  const rows: [string, keyof typeof LEVELS][] = [
    ["Risk", "risk"],
    ["Effort", "effort"],
    ["Confidence", "confidence"],
  ];
  const cell = (cls: string, word: string, text: string) => (
    <td>
      <span className={`pill ${cls}`}>{word}</span>
      <div>{text}</div>
    </td>
  );
  return (
    <div className="table-wrap">
      <table className="legend-table">
        <thead>
          <tr>
            <th>Rating</th>
            <th>Best</th>
            <th>Middle</th>
            <th>Watch out</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, key]) => {
            const l = LEVELS[key];
            const conf = key === "confidence";
            return (
              <tr key={key}>
                <td className="nowrap">
                  <strong>{label}</strong>
                </td>
                {conf ? cell("good", "High", l.high) : cell("good", "Low", l.low)}
                {cell("ok", "Medium", l.medium)}
                {conf ? cell("bad", "Low", l.low) : cell("bad", "High", l.high)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ResourcesLegend({ open = false }: { open?: boolean }) {
  return (
    <details className="legend no-print" open={open}>
      <summary>Internal resources: how to read the ratings</summary>
      <p className="small muted">Green is better in every row: low risk, low effort, high confidence.</p>
      <LevelTable />
      <h4>Resource types</h4>
      <dl className="legend-types">
        {TYPES.map(([t, d]) => (
          <div key={t}>
            <dt>{t}</dt>
            <dd>{d}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export function FunderLegend({ open = false }: { open?: boolean }) {
  return (
    <details className="legend no-print" open={open}>
      <summary>Funder and investor check: how to read the scores</summary>
      <div className="table-wrap">
        <table className="legend-table">
          <thead>
            <tr>
              <th>Measure</th>
              <th>What it asks</th>
              <th>How to read the number</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="nowrap">
                <strong>Material fit</strong>
              </td>
              <td>Does the substance line up? Focus, geography, organisation type, size of the grant or investment, instrument, timing, and what they've actually funded before.</td>
              <td>70+ strong · 45–69 partial · under 45 weak</td>
            </tr>
            <tr>
              <td className="nowrap">
                <strong>Symbolic fit</strong>
              </td>
              <td>Does the story line up? Their language, values, theory of change, and what they want to be seen supporting.</td>
              <td>70+ strong · 45–69 partial · under 45 weak</td>
            </tr>
            <tr>
              <td className="nowrap">
                <strong>Drift risk</strong>
              </td>
              <td>How far you would have to bend your work to fit this funder.</td>
              <td>Higher is worse · under 30 little bending · 30–59 some · 60+ major</td>
            </tr>
          </tbody>
        </table>
      </div>
      <h4>Recommendations</h4>
      <dl className="legend-types">
        <div>
          <dt>Pursue</dt>
          <dd>Strong fit and eligible. Worth a full approach now.</dd>
        </div>
        <div>
          <dt>Pursue narrowly</dt>
          <dd>Worth it only for a specific angle or route, as described.</dd>
        </div>
        <div>
          <dt>Hold</dt>
          <dd>Possible, but a key fact is missing or the timing is wrong. Revisit when it changes.</dd>
        </div>
        <div>
          <dt>Don't pursue</dt>
          <dd>Ineligible, a poor fit, or the bending required isn't worth it.</dd>
        </div>
      </dl>
      <p className="small muted">
        Hard checks: <strong>pass</strong> means the materials confirm it, <strong>fail</strong> means they rule it out, <strong>unclear</strong>{" "}
        means they don't say.
      </p>
    </details>
  );
}
