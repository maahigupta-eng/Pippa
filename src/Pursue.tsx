import { useState } from "react";
import type { FunderResult, PursueOption, PursueResult } from "../shared/types";
import { session } from "./session";
import { api } from "./api";
import { FunderCard } from "./Results";
import Thinking from "./Thinking";

type Analysis = { open: boolean; loading: boolean; error?: string; result?: FunderResult; runId?: string };

/** One open route. It opens into a full Funder Check, run on demand from the case. */
function RouteCard({ o, caseId }: { o: PursueOption; caseId?: string }) {
  const [a, setA] = useState<Analysis>({ open: false, loading: false });
  async function toggle() {
    if (a.open) return setA({ ...a, open: false });
    if (a.result || !caseId) return setA({ ...a, open: true });
    setA({ open: true, loading: true });
    try {
      const r = await api.grantCheck(caseId, o);
      setA({ open: true, loading: false, result: r.output, runId: r.id });
    } catch (e) {
      setA({ open: true, loading: false, error: (e as Error).message });
    }
  }
  return (
    <li className={`lead-card route-card fit-${o.fit}` + (a.open ? " is-open" : "")}>
      <div className="lead-top">
        <span className={`fit-pill ${o.fit}`}>{FIT[o.fit]}</span>
        {o.form && <span className="lead-deadline">{o.form}</span>}
      </div>
      <h3>{o.route}</h3>
      {o.funder && <p className="route-funder">{o.funder}</p>}
      {o.why && <p className="lead-line">{o.why}</p>}
      {o.ask && (
        <p className="lead-line">
          <b>Ask for.</b> {o.ask}
        </p>
      )}
      {caseId ? (
        <button type="button" className={a.open ? "secondary route-toggle" : "primary route-toggle"} onClick={toggle} aria-expanded={a.open}>
          {a.open ? "Hide analysis" : a.result ? "Show full analysis" : "Open full analysis"}
        </button>
      ) : (
        <p className="muted small">Open this from Your case to run a full analysis.</p>
      )}
      {a.open && (
        <div className="route-analysis">
          {(o.criteria.length > 0 || o.watch_out) && (
            <div className="route-tests">
              {o.criteria.length > 0 && (
                <div>
                  <p className="lead-sub">A good match will</p>
                  <ul className="criteria">
                    {o.criteria.map((c, j) => (
                      <li key={j}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
              {o.watch_out && <p className="lead-check">Watch out: {o.watch_out}</p>}
            </div>
          )}
          {a.loading && <Thinking kind="funder" />}
          {a.error && <div className="notice error">{a.error}</div>}
          {a.result && <FunderCard r={a.result} />}
          {a.runId && (
            <p className="muted small">
              Saved to <a href={`#/run/${a.runId}`}>your saved analyses</a>, where you can ask Pippa about it.
            </p>
          )}
        </div>
      )}
    </li>
  );
}

const FIT: Record<string, string> = { strong: "Strong fit", good: "Good fit", stretch: "Stretch" };

export function PursueCard({ r, caseId }: { r: PursueResult; caseId?: string }) {
  return (
    <div className="result pursue-result">
      <header className="online-hero" data-jump="Summary">
        <p className="eyebrow">External resources</p>
        <h2>{r.options.length} routes worth pursuing</h2>
        <p className="hero-note">Open any route for a full analysis: fit, eligibility, the best way in, and what to say.</p>
        {r.summary && <p className="lead">{r.summary}</p>}
      </header>
      <ol className="leads" data-jump="Routes">
        {r.options.map((o, i) =>
          o.locked ? (
            <li key={i} className="lead-card locked" aria-label={`${o.route}, locked`}>
              <div className="lead-top">
                <span className={`fit-pill ${o.fit}`}>{FIT[o.fit]}</span>
                <span className="lock-tag">
                  <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
                    <rect x="3" y="7" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                  Locked
                </span>
              </div>
              <h3>{o.route}</h3>
              <div className="locked-body" aria-hidden="true">
                <p>Why it fits you, the tests a match must pass, the form of support and the ask.</p>
                <p>What to watch out for.</p>
              </div>
            </li>
          ) : (
            <RouteCard key={i} o={o} caseId={caseId} />
          ),
        )}
      </ol>
      {r.locked_count > 0 && (
        <section className="unlock" data-jump="Unlock">
          <div>
            <p className="online-title">{r.locked_count} more routes are ready</p>
            <p className="online-text">Upgrade to see every route, with the tests a match must pass and what to ask for.</p>
          </div>
          {session.online ? (
            <a className="upgrade open" href="#/online">
              Open Pippa Online
            </a>
          ) : (
            <button className="upgrade" disabled title="Coming soon">
              Upgrade
            </button>
          )}
        </section>
      )}
      {r.next_step.action && (
        <section className="nextstep" data-jump="Pippa suggests">
          <div className="nextstep-main">
            <p className="nextstep-label">Pippa suggests</p>
            <p className="nextstep-action">{r.next_step.action}</p>
            <dl className="nextstep-meta">
              <div>
                <dt>Who</dt>
                <dd>{r.next_step.owner}</dd>
              </div>
              <div>
                <dt>When</dt>
                <dd>Within {r.next_step.within}</dd>
              </div>
            </dl>
          </div>
        </section>
      )}
      <p className="ai-note">Suggested by AI from your case and terms. Test every funder or investor against the criteria before you approach them.</p>
    </div>
  );
}
