// Feedback from the pilot cohort. A quick rating under every result, and a fuller form for the focus group.
import { useEffect, useState } from "react";
import { api } from "./api";
import { session } from "./session";

/** Under each result: how useful was this, and what was missing. */
export function QuickFeedback({ step, runId }: { step: string; runId?: string }) {
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function send() {
    setError(null);
    try {
      await api.feedback({ kind: "quick", step, runId, answers: { rating, note } });
      setSent(true);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  if (sent) return <p className="qf qf-done">Thank you. This helps us improve Pippa.</p>;
  return (
    <div className="qf no-print">
      <p className="qf-q">How useful was this?</p>
      <div className="qf-scale" role="radiogroup" aria-label="How useful was this, from 1 to 5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} className={"qf-n" + (rating === n ? " on" : "")} onClick={() => setRating(n)}>
            {n}
          </button>
        ))}
        <span className="qf-ends">
          <span>Not useful</span>
          <span>Very useful</span>
        </span>
      </div>
      {rating > 0 && (
        <div className="qf-more">
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was missing, wrong or confusing? (optional)" />
          <button className="secondary" onClick={send}>
            Send feedback
          </button>
        </div>
      )}
      {error && <p className="notice error">{error}</p>}
    </div>
  );
}

const STEPS = ["Building your case", "Internal resources", "External resources", "Checking a funder or investor", "Ask Pippa", "All of it"];
const TOOL_STEP: Record<string, { key: string; label: string }> = {
  resources: { key: "s_internal", label: "Internal resources" },
  pursue: { key: "s_external", label: "External resources" },
  funder: { key: "s_funder", label: "Funder check" },
};
type Me = Awaited<ReturnType<typeof api.feedbackMe>>;
const days = (iso: string) => (Date.now() - new Date(iso.replace(" ", "T") + "Z").getTime()) / 864e5;

/** Every two weeks of use, a gentle nudge to give feedback. Snoozes for two weeks when dismissed. */
export function FeedbackNudge({ onGo }: { onGo: () => void }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let snooze = 0;
    try {
      snooze = Number(localStorage.getItem("pippa.fbSnooze") || 0);
    } catch {
      /* storage blocked */
    }
    if (Date.now() - snooze < 14 * 864e5) return;
    api
      .feedbackMe()
      .then((m) => {
        if (!m.first_use || !m.runs.length) return;
        if (days(m.last_feedback || m.first_use) >= 14) setShow(true);
      })
      .catch(() => {});
  }, []);
  if (!show) return null;
  const later = () => {
    try {
      localStorage.setItem("pippa.fbSnooze", String(Date.now()));
    } catch {
      /* storage blocked */
    }
    setShow(false);
  };
  return (
    <div className="fb-nudge no-print" role="status">
      <p>It's been two weeks. How is Pippa working for you? Two minutes of feedback shapes what we build next.</p>
      <div>
        <button className="primary" onClick={() => { later(); onGo(); }}>
          Give feedback
        </button>
        <button className="linkish" onClick={later}>
          Later
        </button>
      </div>
    </div>
  );
}
const SCALE = (name: string) => [1, 2, 3, 4, 5].map((n) => ({ name, n }));

/** The focus-group form: structured, so answers can be compared across the cohort. */
export default function FeedbackPage() {
  const [a, setA] = useState<Record<string, string>>({});
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    api.feedbackMe().then((m) => {
      setMe(m);
      if (m.cases[0]) setA((x) => ({ used_for: m.cases[0], ...x }));
    }).catch(() => {});
  }, []);
  const used = me ? Object.entries(TOOL_STEP).filter(([t]) => me.runs.some((r) => r.tool === t)) : [];
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: string, v: string) => setA({ ...a, [k]: v });

  async function send() {
    setError(null);
    try {
      await api.feedback({ kind: "form", step: a.step || "", answers: { ...a, runs: (me?.runs || []).map((r) => r.id).join(" ") } });
      setSent(true);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const Scale = ({ k, label, low, high }: { k: string; label: string; low: string; high: string }) => (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="qf-scale" role="radiogroup" aria-label={label}>
        {SCALE(k).map(({ n }) => (
          <button key={n} type="button" role="radio" aria-checked={a[k] === String(n)} className={"qf-n" + (a[k] === String(n) ? " on" : "")} onClick={() => set(k, String(n))}>
            {n}
          </button>
        ))}
        <span className="qf-ends">
          <span>{low}</span>
          <span>{high}</span>
        </span>
      </div>
    </div>
  );

  if (sent)
    return (
      <section>
        <h1>Thank you</h1>
        <p className="lead">Your feedback goes straight to the team building Pippa. You can send more any time.</p>
        <button className="secondary" onClick={() => { setA({}); setSent(false); }}>
          Send more feedback
        </button>
      </section>
    );

  return (
    <section className="feedback-page">
      <h1>Feedback</h1>
      <p className="lead">You're one of the first people to use Pippa. Your feedback informs improvements to Pippa and its method. Only the Pippa team can read it.</p>
      {session.admin && (
        <p>
          <a href="#/feedback/all">See all feedback</a>
        </p>
      )}

      <div className="case-form">
        {me && me.runs.length > 0 && (
          <section className="cf-block fb-you">
            <h2 className="cf-h">{me.last_feedback ? "Since your last feedback" : "What you've done so far"}</h2>
            <ul className="fb-did">
              {used.map(([t, s]) => {
                const rs = me.runs.filter((r) => r.tool === t);
                return (
                  <li key={t}>
                    <b>{s.label}</b>, {rs.length === 1 ? "once" : `${rs.length} times`}
                    {rs[0].case_title ? ` on "${rs[0].case_title}"` : ""}
                  </li>
                );
              })}
            </ul>
            {used.map(([t, s]) => (
              <div key={t}>
                <Scale k={s.key} label={`How useful was the ${s.label} step?`} low="Not useful" high="Very useful" />
                <label className="field">
                  <span>Anything we should fix in {s.label}? (optional)</span>
                  <textarea rows={2} value={a[s.key + "_note"] || ""} onChange={(e) => set(s.key + "_note", e.target.value)} />
                </label>
              </div>
            ))}
          </section>
        )}
        <section className="cf-block">
          <h2 className="cf-h">About your use</h2>
          <label className="field">
            <span>Your role and office (optional)</span>
            <input value={a.role || ""} onChange={(e) => set("role", e.target.value)} placeholder="e.g. Resource mobilisation lead, national office" />
          </label>
          <div className="field">
            <span className="field-label">Which part are you giving feedback on?</span>
            <div className="chips">
              {STEPS.map((x) => (
                <button key={x} type="button" className={"chip" + (a.step === x ? " on" : "")} onClick={() => set("step", x)}>
                  {x}
                </button>
              ))}
            </div>
          </div>
          <label className="field">
            <span>What did you use Pippa for?</span>
            <textarea rows={2} value={a.used_for || ""} onChange={(e) => set("used_for", e.target.value)} placeholder="The case or challenge you worked on" />
          </label>
        </section>

        <section className="cf-block">
          <h2 className="cf-h">Your experience</h2>
          <Scale k="ease" label="How easy was it to use?" low="Very hard" high="Very easy" />
          <Scale k="useful" label="How useful were the results?" low="Not useful" high="Very useful" />
          <Scale k="accurate" label="How accurate were the results for your situation?" low="Often wrong" high="Spot on" />
          <Scale k="recommend" label="How likely are you to recommend Pippa to a colleague?" low="Not likely" high="Very likely" />
        </section>

        <section className="cf-block">
          <h2 className="cf-h">In your words</h2>
          <label className="field">
            <span>What was most useful?</span>
            <textarea rows={2} value={a.best || ""} onChange={(e) => set("best", e.target.value)} />
          </label>
          <label className="field">
            <span>What was confusing, wrong or missing?</span>
            <textarea rows={2} value={a.worst || ""} onChange={(e) => set("worst", e.target.value)} />
          </label>
          <label className="field">
            <span>Did Pippa lead to an action? A conversation, an application, a resource you'll use?</span>
            <textarea rows={2} value={a.action || ""} onChange={(e) => set("action", e.target.value)} />
          </label>
          <label className="field">
            <span>If you could change one thing, what would it be?</span>
            <textarea rows={2} value={a.change || ""} onChange={(e) => set("change", e.target.value)} />
          </label>
        </section>
      </div>
      {error && <p className="notice error">{error}</p>}
      <button className="primary" onClick={send} disabled={!a.step && !a.best && !a.worst && !a.change && !used.some(([, s]) => a[s.key])}>
        Send feedback
      </button>
    </section>
  );
}

/** Admins: every response in one table, with a CSV download. */
export function FeedbackAll() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof api.feedbackList>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.feedbackList().then(setRows).catch((e) => setError((e as Error).message));
  }, []);
  const keys = ["step", "role", "used_for", "rating", "ease", "useful", "accurate", "recommend", "s_internal", "s_internal_note", "s_external", "s_external_note", "s_funder", "s_funder_note", "best", "worst", "action", "change", "note", "runs"];
  function csv() {
    if (!rows) return;
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [["date", "email", "kind", ...keys].join(","), ...rows.map((r) => [r.created_at, r.email, r.kind, ...keys.map((k) => (k === "step" ? r.step || r.answers.step : r.answers[k]))].map(esc).join(","))];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "pippa-feedback.csv";
    link.click();
    URL.revokeObjectURL(url);
  }
  if (error) return <p className="notice error">{error}</p>;
  if (!rows) return <p className="muted">Loading…</p>;
  const avg = (k: string) => {
    const v = rows.map((r) => Number(r.answers[k])).filter((n) => n > 0);
    return v.length ? (v.reduce((x, y) => x + y, 0) / v.length).toFixed(1) : "–";
  };
  return (
    <section>
      <h1>All feedback</h1>
      <p className="lead">
        {rows.length} responses. Average usefulness {avg("useful")} (form) and {avg("rating")} (quick ratings), ease {avg("ease")}, recommend {avg("recommend")}.
      </p>
      <button className="secondary" onClick={csv} disabled={!rows.length}>
        Download CSV
      </button>
      <div className="table-wrap">
        <table className="fb-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Who</th>
              <th>Part</th>
              <th>Scores</th>
              <th>Comments</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="nowrap">{r.created_at.slice(0, 10)}</td>
                <td>{r.email}</td>
                <td>{r.step || String(r.answers.step || "")}</td>
                <td className="nowrap">
                  {["rating", "ease", "useful", "accurate", "recommend", "s_internal", "s_external", "s_funder"]
                    .filter((k) => r.answers[k])
                    .map((k) => `${k} ${r.answers[k]}`)
                    .join(", ")}
                </td>
                <td>{["note", "best", "worst", "action", "change"].map((k) => r.answers[k]).filter(Boolean).join(" / ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
