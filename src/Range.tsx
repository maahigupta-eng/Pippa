// Step 3: Determining the range of your ask. Pippa asks probing questions, then builds a tiered ask.
import { useEffect, useState } from "react";
import type { CaseRecord, RangeQuestions, RangeResult } from "../shared/types";
import { api } from "./api";
import AutoText from "./AutoText";
import Thinking from "./Thinking";
import { QuickFeedback } from "./Feedback";

export function RangeCard({ r }: { r: RangeResult }) {
  return (
    <div className="range-result">
      <div className="range-head">
        <p className="eyebrow">Recommended range</p>
        <p className="range-big">{r.recommended_range}</p>
        <p>{r.summary}</p>
      </div>
      <div className={`tiers n${r.tiers.length}`}>
        {r.tiers.map((t, i) => (
          <article key={i} className={`tier tier-${i}`}>
            <p className="tier-name">{t.name}</p>
            <p className="tier-amount">{t.amount}</p>
            <p className="tier-reach">{t.reach}</p>
            {t.delivers.length > 0 && (
              <>
                <p className="tier-k">Delivers</p>
                <ul>
                  {t.delivers.map((d, j) => (
                    <li key={j}>{d}</li>
                  ))}
                </ul>
              </>
            )}
            {t.costs.length > 0 && (
              <>
                <p className="tier-k">Where the money goes</p>
                <dl className="tier-costs">
                  {t.costs.map((c, j) => (
                    <div key={j}>
                      <dt>{c.item}</dt>
                      <dd>{c.amount}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
            {t.needs.length > 0 && (
              <>
                <p className="tier-k">Also needs</p>
                <ul>
                  {t.needs.map((d, j) => (
                    <li key={j}>{d}</li>
                  ))}
                </ul>
              </>
            )}
          </article>
        ))}
      </div>
      <div className="range-notes">
        {r.already_covered.length > 0 && <Note title="Already covered by what you hold" items={r.already_covered} />}
        {r.self_financing.length > 0 && <Note title="Ways it could pay for itself" items={r.self_financing} />}
        {r.before_paying.length > 0 && <Note title="Check before you pay for it" items={r.before_paying} />}
        {r.still_to_decide.length > 0 && <Note title="Still to decide" items={r.still_to_decide} />}
      </div>
    </div>
  );
}

function Note({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="range-note">
      <h3>{title}</h3>
      <ul>
        {items.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
    </section>
  );
}

export default function Range({ cases, onSaved }: { cases: CaseRecord[]; onSaved: () => void }) {
  const [current, setCurrent] = useState(cases[0]?.id ?? "");
  const [qs, setQs] = useState<RangeQuestions | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ id: string; output: RangeResult } | null>(null);
  const [busy, setBusy] = useState<"" | "questions" | "plan">("");
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);

  useEffect(() => {
    if (!current && cases.length) setCurrent(cases[0].id);
  }, [cases]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setQs(null);
    setAnswers({});
    setResult(null);
    setError(null);
    setApplied(false);
  }, [current]);

  const kase = cases.find((c) => c.id === current);

  async function ask() {
    setBusy("questions");
    setError(null);
    try {
      setQs(await api.rangeQuestions(current));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  async function build() {
    if (!qs) return;
    setBusy("plan");
    setError(null);
    try {
      const r = await api.rangePlan(current, qs.questions.map((q) => ({ question: q.question, answer: answers[q.id] || "" })));
      setResult({ id: r.id, output: r.output });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }
  async function useRange() {
    if (!kase || !result) return;
    const tiers = result.output.tiers.map((t) => `${t.name}: ${t.amount}, ${t.reach}`).join(". ");
    await api.saveCase({ ...kase, profile: { ...kase.profile, range: `${result.output.recommended_range}. ${tiers}` } });
    setApplied(true);
    onSaved();
  }

  if (!cases.length) {
    return (
      <section>
        <p className="eyebrow">Step 3 of 4</p>
        <h1>Determining the range of your ask</h1>
        <p className="lead">Pippa needs your case first.</p>
        <a className="primary btn-link" href="#/case">
          Build your case
        </a>
      </section>
    );
  }

  return (
    <section>
      <p className="eyebrow">Step 3 of 4</p>
      <h1>Determining the range of your ask</h1>
      <p className="lead">How much to ask for, and what each amount buys. With one amount you can do this much; with twice as much, this much more.</p>

      {cases.length > 1 && (
        <label className="field inline case-picker">
          <span>Case</span>
          <select value={current} onChange={(e) => setCurrent(e.target.value)}>
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
      )}

      {!qs && !busy && (
        <div className="range-start">
          <p>
            Pippa reads <b>{kase?.title}</b> and your internal resources, then asks a few questions about what the money would do.
          </p>
          <button className="primary" onClick={ask}>
            Ask me the questions
          </button>
        </div>
      )}
      {busy === "questions" && <Thinking kind="rangeq" />}
      {error && <div className="notice error">{error}</div>}

      {qs && !result && (
        <div className="range-qs">
          {qs.intro && <p className="lead small">{qs.intro}</p>}
          {qs.questions.map((q, i) => (
            <div className="field range-q" key={q.id}>
              <span className="field-label">
                {i + 1}. {q.question}
              </span>
              <span className="muted small">{q.why}</span>
              <AutoText minRows={2} value={answers[q.id] || ""} placeholder={`e.g. ${q.example}`} onChange={(v) => setAnswers({ ...answers, [q.id]: v })} />
            </div>
          ))}
          <div className="cta-row">
            <button className="primary" onClick={build} disabled={busy === "plan"}>
              {busy === "plan" ? "Building…" : "Build my range"}
            </button>
            <span className="muted small">Skip any question you can't answer yet.</span>
          </div>
          {busy === "plan" && <Thinking kind="range" />}
        </div>
      )}

      {result && (
        <>
          <RangeCard r={result.output} />
          <QuickFeedback step="range" runId={result.id} />
          <div className="cta-row range-actions">
            <button className="secondary" onClick={useRange} disabled={applied}>
              {applied ? "Saved to your case" : "Use this range in my case"}
            </button>
            <button className="link" onClick={() => setResult(null)}>
              Change my answers
            </button>
            <a className="primary btn-link next-big" href="#/external">
              Next: External resources →
            </a>
          </div>
          <p className="muted small">
            Saved to <a href={`#/run/${result.id}`}>your saved analyses</a>, where you can ask Pippa about it.
          </p>
        </>
      )}
    </section>
  );
}
