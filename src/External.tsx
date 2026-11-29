// External resources: who to ask, and how. Suggested routes for the chosen case, then a check on any one funder or investor.
import { useEffect, useState } from "react";
import type { CaseRecord, PursueResult } from "../shared/types";
import { lookInward } from "../shared/personas";
import { api } from "./api";
import { PursueCard } from "./Pursue";
import Thinking from "./Thinking";

export default function External({ cases }: { cases: CaseRecord[] }) {
  const [current, setCurrent] = useState<string>(cases[0]?.id ?? "");
  const [pursuing, setPursuing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pursued, setPursued] = useState<{ id: string; output: PursueResult } | null>(null);

  useEffect(() => {
    if (!current && cases.length) setCurrent(cases[0].id);
  }, [cases]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setPursued(null);
    setError(null);
  }, [current]);

  const kase = cases.find((c) => c.id === current);
  const inward = lookInward(kase?.profile.who);
  const step = inward ? 3 : 2;

  async function run() {
    if (!current) return;
    setPursuing(true);
    setError(null);
    try {
      const r = await api.pursue(current);
      setPursued({ id: r.id, output: r.output });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPursuing(false);
    }
  }

  if (!cases.length) {
    return (
      <section>
        <p className="eyebrow">Step 2</p>
        <h1>External resources</h1>
        <p className="lead">Pippa needs your case first. It takes about five minutes.</p>
        <a className="primary btn-link" href="#/case">
          Build your case
        </a>
      </section>
    );
  }

  return (
    <section>
      <p className="eyebrow">Step {step}</p>
      <h1>External resources</h1>
      <p className="lead">
        {inward
          ? "Which funders and investors fit your case and your terms, and how to approach them."
          : "Academic and individual work often comes with no funding attached. Pippa suggests named grants, fellowships and awards that fit your work, and checks any one in depth."}
      </p>

      {cases.length > 1 && (
        <div className="case-picker">
          <label className="field inline">
            <span>Case</span>
            <select value={current} onChange={(e) => setCurrent(e.target.value)}>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <section className="pursue-panel ext-panel">
        <div className="pursue-head">
          <div>
            <h2>{inward ? "Where to pursue" : "Grants and fellowships to pursue"}</h2>
            <p className="muted">
              Pippa reads <b>{kase?.title}</b> and your terms, then suggests the routes that fit. Open any route for a full analysis.
            </p>
          </div>
          <button className="primary" onClick={run} disabled={pursuing}>
            {pursuing ? "Thinking…" : pursued ? "Suggest again" : inward ? "Suggest where to pursue" : "Suggest grants"}
          </button>
        </div>
        {pursuing && <Thinking kind="pursue" />}
        {error && <div className="notice error">{error}</div>}
        {pursued && <PursueCard r={pursued.output} caseId={current} />}
        {pursued && (
          <p className="muted small">
            Saved to <a href={`#/run/${pursued.id}`}>your saved analyses</a>, where you can ask Pippa about it.
          </p>
        )}
      </section>

      <section className="ext-check">
        <div>
          <h2>Have a funder or investor in mind?</h2>
          <p className="muted">Upload their call, guidelines or annual report. Pippa checks the fit, eligibility and the best way in.</p>
        </div>
        <a className="secondary btn-link" href="#/funder">
          Check a funder or investor
        </a>
      </section>
    </section>
  );
}
