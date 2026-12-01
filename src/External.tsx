// External resources: who to ask, and how. Suggested routes for the chosen case, then a check on any one funder or investor.
import { useEffect, useState } from "react";
import { getLast, setLast } from "./session";
import type { CaseRecord, PursueResult } from "../shared/types";
import { lookInward } from "../shared/personas";
import { api } from "./api";
import { FitChart, PursueCard } from "./Pursue";
import CaseSoFar from "./CaseSoFar";

export default function External({ cases }: { cases: CaseRecord[] }) {
  const [current, setCurrent] = useState<string>(cases[0]?.id ?? "");
  const [pursuing, setPursuing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pursued, setPursued] = useState<{ id: string; output: PursueResult } | null>(() => getLast("pursue." + (cases[0]?.id ?? "")));

  useEffect(() => {
    if (!current && cases.length) setCurrent(cases[0].id);
  }, [cases]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setPursued(getLast("pursue." + current));
    setError(null);
  }, [current]);

  const kase = cases.find((c) => c.id === current);
  const inward = lookInward(kase?.profile.who);

  async function run() {
    if (!current) return;
    setPursuing(true);
    setError(null);
    try {
      const r = await api.pursue(current);
      setPursued({ id: r.id, output: r.output });
      setLast("pursue." + current, { id: r.id, output: r.output });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPursuing(false);
    }
  }

  if (!cases.length) {
    return (
      <section>
        <p className="eyebrow">Step 3 of 3</p>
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
      <p className="eyebrow">Step 3 of 3</p>
      <h1>External resources</h1>
      <p className="lead">{inward ? "Who is most likely to fund you, and how to approach them." : "The grants, fellowships and awards most likely to fund your work."}</p>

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
            <h2>{pursued ? "Your funders and investors" : "Find who to ask"}</h2>
            <p className="muted">
              {pursued
                ? "Named funders that fit your case, and kinds of funder worth exploring. Click one to open it."
                : "Pippa weighs your case and your internal resources against funders and investors active in your field, and ranks those most likely to back you."}
            </p>
          </div>
          {!pursuing && (
            <button className="primary" onClick={run}>
              {pursued ? "Ask again" : "Find funders and investors"}
            </button>
          )}
        </div>
        {pursuing && (
          <div className="pv-thinking">
            <FitChart options={[]} thinking />
            <p className="pv-think-t">Pippa is determining which funders and investors fit your case best. This takes a minute or two.</p>
            {kase && (
              <div className="wait-case">
                <CaseSoFar kase={kase} withInternal waiting />
              </div>
            )}
          </div>
        )}
        {error && <div className="notice error">{error}</div>}
        {pursued && <PursueCard r={pursued.output} caseId={current} />}
        {pursued && (
          <p className="muted small">
            Saved to <a href={`#/run/${pursued.id}`}>your saved analyses</a>, where you can ask Pippa about it.
          </p>
        )}
        {pursued && (
          <p className="muted small">
            Where does Pippa look, and what does it leave out? <a href="#/constitution">Read Pippa's constitution</a>.
          </p>
        )}
      </section>

      {kase && !pursued && !pursuing && <CaseSoFar kase={kase} withInternal />}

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
