import type { PursueResult } from "../shared/types";
import { session } from "./session";

const FIT: Record<string, string> = { strong: "Strong fit", good: "Good fit", stretch: "Stretch" };

export function PursueCard({ r }: { r: PursueResult }) {
  return (
    <div className="result pursue-result">
      <header className="online-hero" data-jump="Summary">
        <p className="eyebrow">Where to pursue</p>
        <h2>{r.options.length} routes worth pursuing</h2>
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
            <li key={i} className={`lead-card fit-${o.fit}`}>
              <div className="lead-top">
                <span className={`fit-pill ${o.fit}`}>{FIT[o.fit]}</span>
                {o.form && <span className="lead-deadline">{o.form}</span>}
              </div>
              <h3>{o.route}</h3>
              {o.why && <p className="lead-line">{o.why}</p>}
              {o.criteria.length > 0 && (
                <>
                  <p className="lead-sub">A good match will</p>
                  <ul className="criteria">
                    {o.criteria.map((c, j) => (
                      <li key={j}>{c}</li>
                    ))}
                  </ul>
                </>
              )}
              {o.ask && (
                <p className="lead-line">
                  <b>Ask for.</b> {o.ask}
                </p>
              )}
              {o.watch_out && <p className="lead-check">Watch out: {o.watch_out}</p>}
            </li>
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
