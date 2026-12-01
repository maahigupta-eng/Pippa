import { useEffect, useRef, useState } from "react";
import { FUNDER_TYPES, FUNDER_TYPE_HINT, INSTRUMENTS } from "../shared/funderMap";
import type { FunderResult, PursueOption, PursueResult } from "../shared/types";
import { session } from "./session";
import { api } from "./api";
import { FunderCard } from "./Results";
import Thinking from "./Thinking";

type Analysis = { open: boolean; loading: boolean; error?: string; result?: FunderResult; runId?: string };

/** One open route. It opens into a full Funder Check, run on demand from the case. */
function RouteCard({ o, caseId, index }: { o: PursueOption; caseId?: string; index: number }) {
  const [a, setA] = useState<Analysis>({ open: false, loading: false });
  const ref = useRef<HTMLLIElement>(null);
  const toggleRef = useRef<() => void>(() => {});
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
  toggleRef.current = () => {
    if (!a.open) void toggle();
  };
  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent).detail !== index) return;
      ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      toggleRef.current();
    };
    window.addEventListener("pippa-open-route", on);
    return () => window.removeEventListener("pippa-open-route", on);
  }, [index]);
  return (
    <li ref={ref} id={`route-${index}`} className={`lead-card route-card fit-${o.fit}` + (a.open ? " is-open" : "")}>
      <span className="route-rank">{index + 1}</span>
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

/** Who is most likely to fund you, and how: funder types down the side, kinds of support along the bottom. */
function FunderMap({ r }: { r: PursueResult }) {
  const rows = [...FUNDER_TYPES];
  const cols = [...INSTRUMENTS];
  const L = 150, T = 14, CW = 104, RH = 46;
  const W = L + cols.length * CW + 10, H = T + rows.length * RH + 40;
  const seen: Record<string, number> = {};
  const dots = r.options
    .map((o, i) => {
      const ry = rows.indexOf((o.funder_type || "") as (typeof rows)[number]);
      const cx = cols.indexOf((o.instrument || "") as (typeof cols)[number]);
      if (ry < 0 || cx < 0) return null;
      const k = `${ry}-${cx}`;
      const n = (seen[k] = (seen[k] ?? -1) + 1);
      const score = o.score ?? 60;
      return { o, i, x: L + cx * CW + CW / 2 + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 22, y: T + ry * RH + RH / 2, rad: 9 + score / 9 };
    })
    .filter(Boolean) as { o: PursueOption; i: number; x: number; y: number; rad: number }[];
  if (!dots.length) return null;
  const open = (i: number) => window.dispatchEvent(new CustomEvent("pippa-open-route", { detail: i }));
  return (
    <section className="fmap" data-jump="Map">
      <h3 className="res-h">Who is most likely to fund you, and how</h3>
      <p className="muted small">Bigger dots are better chances. Numbers are Pippa's ranking. Click a dot to open its analysis.</p>
      <div className="fmap-scroll">
        <svg viewBox={`0 0 ${W} ${H}`} className="fmap-svg" role="img" aria-label="Map of suggested funders and investors by type and kind of support">
          {rows.map((rw, y) => (
            <g key={rw} className="fmap-row">
              <rect x={L} y={T + y * RH} width={cols.length * CW} height={RH} className={y % 2 ? "band" : "band alt"} />
              <text x={L - 12} y={T + y * RH + RH / 2 + 5} className="fmap-ylab" textAnchor="end">
                <title>{FUNDER_TYPE_HINT[rw]}</title>
                {rw}
              </text>
            </g>
          ))}
          {cols.map((c, x) => (
            <g key={c}>
              <line x1={L + x * CW} x2={L + x * CW} y1={T} y2={T + rows.length * RH} className="fmap-grid" />
              <text x={L + x * CW + CW / 2} y={T + rows.length * RH + 24} className="fmap-xlab" textAnchor="middle">
                {c}
              </text>
            </g>
          ))}
          {dots.map(({ o, i, x, y, rad }) => (
            <g
              key={i}
              className={`fmap-dot fit-${o.fit}` + (o.locked ? " locked" : "")}
              style={{ animationDelay: `${150 + i * 140}ms` }}
              transform={`translate(${x} ${y})`}
              tabIndex={0}
              role="button"
              aria-label={`${i + 1}. ${o.route}${o.locked ? ", locked" : ""}`}
              onClick={() => open(i)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && open(i)}
            >
              <title>{`${i + 1}. ${o.route}`}</title>
              <circle r={rad} />
              <text y="5" textAnchor="middle">
                {i + 1}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <p className="fmap-key">
        <span className="k strong" /> Strong fit <span className="k good" /> Good fit <span className="k stretch" /> Stretch <span className="k locked" /> Locked
      </p>
    </section>
  );
}

export function PursueCard({ r, caseId }: { r: PursueResult; caseId?: string }) {
  return (
    <div className="result pursue-result">
      <header className="online-hero" data-jump="Summary">
        <p className="eyebrow">External resources</p>
        <h2>{r.options.length} routes worth pursuing</h2>
        <p className="hero-note">Open any route for a full analysis: fit, eligibility, the best way in, and what to say.</p>
        {r.summary && <p className="lead">{r.summary}</p>}
      </header>
      <FunderMap r={r} />
      <ol className="leads" data-jump="Routes">
        {r.options.map((o, i) =>
          o.locked ? (
            <li key={i} id={`route-${i}`} className="lead-card locked" aria-label={`${o.route}, locked`}>
              <span className="route-rank">{i + 1}</span>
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
            <RouteCard key={i} o={o} caseId={caseId} index={i} />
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
