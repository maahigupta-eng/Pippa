// External resources: who is most likely to fund you, on one fit line. Each funder opens in its own window.
import { useEffect, useState } from "react";
import type { FunderResult, PursueOption, PursueResult } from "../shared/types";
import { session } from "./session";
import { api } from "./api";
import { FunderCard } from "./Results";
import Thinking from "./Thinking";

const FIT: Record<string, string> = { strong: "Strong fit", good: "Good fit", stretch: "Stretch" };
const FIT_SAYS: Record<string, string> = { strong: "Pippa believes this is a strong fit", good: "Pippa believes this is a good fit", stretch: "Pippa believes this is a stretch" };
type Analysis = { loading: boolean; error?: string; result?: FunderResult; runId?: string };

// Chart geometry: the fit line runs from bottom-left (weaker) to top-right (stronger).
const W = 780, H = 400, X0 = 170, Y0 = 310, X1 = 740, Y1 = 40;
const along = (t: number) => ({ x: X0 + (X1 - X0) * t, y: Y0 + (Y1 - Y0) * t });
const NX = -(Y1 - Y0), NY = X1 - X0; // normal to the line
const NL = Math.hypot(NX, NY);
const ANG = (Math.atan2(Y1 - Y0, X1 - X0) * 180) / Math.PI;

function place(options: PursueOption[]) {
  return options.map((o, i) => {
    const n = options.length;
    const t = n < 2 ? 0.85 : 0.9 - (0.72 * i) / (n - 1);
    const p = along(t);
    return { x: p.x, y: p.y, lx: p.x, ly: p.y, side: 1 };
  });
}

/** The fit line. While Pippa is thinking, markers drift and the line scans; then they settle into rank. */
export function FitChart({ options, thinking, active, onPick }: { options: PursueOption[]; thinking?: boolean; active?: number | null; onPick?: (i: number) => void }) {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (thinking) return setSettled(false);
    const t = requestAnimationFrame(() => requestAnimationFrame(() => setSettled(true)));
    return () => cancelAnimationFrame(t);
  }, [thinking, options.length]);
  const pos = place(options);
  const ghosts = Array.from({ length: 6 }, (_, i) => i);
  return (
    <div className="fit-scroll">
    <svg viewBox={`0 0 ${W} ${H}`} className={"fit-svg" + (thinking ? " thinking" : "")} role="img" aria-label="Funders and investors ranked along a fit line">
      <defs>
        <linearGradient id="fitg" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#c9c4b6" />
          <stop offset="1" stopColor="#2f5d50" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((g) => (
        <g key={g} className="fit-grid">
          <line x1={X0} x2={X1} y1={Y0 + (Y1 - Y0) * g} y2={Y0 + (Y1 - Y0) * g} />
          <line y1={Y0} y2={Y1} x1={X0 + (X1 - X0) * g} x2={X0 + (X1 - X0) * g} />
        </g>
      ))}
      <line x1={X0} y1={Y0} x2={X0} y2={Y1 - 10} className="fit-axis" />
      <line x1={X0} y1={Y0} x2={X1 + 10} y2={Y0} className="fit-axis" />
      <text x={14} y={(Y0 + Y1) / 2} className="fit-axtitle" transform={`rotate(-90 14 ${(Y0 + Y1) / 2})`} textAnchor="middle">
        Kinds of funders
      </text>
      <text x={(X0 + X1) / 2} y={H - 8} className="fit-axtitle" textAnchor="middle">
        Kinds of aid
      </text>
      <text x={X0 + 30} y={Y0 - 8 + 22} className="fit-linelab" transform={`rotate(${ANG} ${X0 + 30} ${Y0 + 14})`}>
        Weaker fit
      </text>
      <text x={X1} y={Y1 + 22} className="fit-linelab" textAnchor="end" transform={`rotate(${ANG} ${X1} ${Y1 + 22})`}>
        Stronger fit, as Pippa believes
      </text>
      {!thinking &&
        options.map((o, i) => {
          const p = pos[i];
          const show = settled ? 1 : 0;
          return (
            <g key={`t${i}`} className={"fit-ticks" + (active === i ? " active" : "")} style={{ opacity: show, transitionDelay: `${300 + i * 90}ms` }}>
              <line x1={X0} x2={p.x} y1={p.y} y2={p.y} className="fit-proj" />
              <line x1={p.x} x2={p.x} y1={Y0} y2={p.y} className="fit-proj" />
              {o.funder_type && (
                <text x={X0 - 10} y={p.y + 4} textAnchor="end" className="fit-tick">
                  {o.funder_type}
                </text>
              )}
              {o.instrument && (
                <text x={p.x} y={Y0 + 20 + (i % 2) * 15} textAnchor="middle" className="fit-tick">
                  {o.instrument}
                </text>
              )}
            </g>
          );
        })}
      <line x1={X0} y1={Y0} x2={X1} y2={Y1} className="fit-line" stroke="url(#fitg)" />
      {thinking && <circle r="5" className="fit-scan" />}

      {thinking &&
        ghosts.map((g) => (
          <g key={g} className={`fit-ghost g${g}`}>
            <rect x="-6" y="-6" width="12" height="12" transform="rotate(45)" />
          </g>
        ))}

      {!thinking &&
        options.map((o, i) => {
          const p = pos[i];
          const start = along(0.5);
          const at = settled ? p : { ...start, lx: start.x, ly: start.y };
          const top = i < 3 && !o.locked;
          return (
            <g
              key={i}
              className={`fit-pt fit-${o.fit}` + (o.locked ? " locked" : "") + (active === i ? " active" : "")}
              style={{ transform: `translate(${at.x}px, ${at.y}px)`, transitionDelay: `${i * 90}ms` }}
              tabIndex={0}
              role="button"
              aria-label={`${i + 1}. ${o.route}${o.locked ? ", locked" : ""}`}
              onClick={() => onPick?.(i)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onPick?.(i)}
            >
              {top && <circle r="14" className="fit-pulse" />}
              <rect x="-7" y="-7" width="14" height="14" transform="rotate(45)" />
              <text x={-12} y={-12} textAnchor="end" className="fit-rank">
                {i + 1}
              </text>
              <text x={p.x > W - 180 ? 12 : p.x < 200 ? -12 : 0} y="-20" textAnchor={p.x > W - 180 ? "end" : p.x < 200 ? "start" : "middle"} className="fit-name">
                {o.route.length > 34 ? o.route.slice(0, 33) + "…" : o.route}
              </text>
            </g>
          );
        })}
    </svg>
    </div>
  );
}

/** One funder or investor, in a window over the chart. */
function RouteWindow({
  o,
  i,
  a,
  caseId,
  onAnalyse,
  onClose,
}: {
  o: PursueOption;
  i: number;
  a?: Analysis;
  caseId?: string;
  onAnalyse: () => void;
  onClose: () => void;
}) {
  const [min, setMin] = useState(false);
  useEffect(() => setMin(false), [i]);
  if (min)
    return (
      <button type="button" className="rw-min" onClick={() => setMin(false)}>
        <span className="rw-rank">{i + 1}</span> {o.route}
      </button>
    );
  return (
    <div className="rw-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
    <aside className="rw" role="dialog" aria-modal="true" aria-label={o.route}>
      <header className="rw-head">
        <span className="rw-rank">{i + 1}</span>
        <div className="rw-title">
          <h2>{o.route}</h2>
          <p>{[o.funder, o.funder_type, o.instrument].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="rw-btns">
          <button type="button" aria-label="Minimise" onClick={() => setMin(true)}>
            –
          </button>
          <button type="button" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
      </header>
      <div className="rw-body">
        {o.locked ? (
          <div className="rw-locked">
            <p>This route is ready, but locked on your plan.</p>
            <p className="muted small">Upgrade to see why it fits, the tests a match must pass and what to ask for.</p>
          </div>
        ) : (
          <>
            <p className={`fit-pill ${o.fit}`}>{FIT_SAYS[o.fit] || FIT[o.fit]}</p>
            {o.why && <p className="rw-why">{o.why}</p>}
            <dl className="rw-facts">
              {o.ask && (
                <div>
                  <dt>Ask for</dt>
                  <dd>{o.ask}</dd>
                </div>
              )}
              {o.criteria.length > 0 && (
                <div>
                  <dt>A good match will</dt>
                  <dd>
                    <ul>
                      {o.criteria.map((c, j) => (
                        <li key={j}>{c}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              )}
              {o.watch_out && (
                <div>
                  <dt>Watch out</dt>
                  <dd>{o.watch_out}</dd>
                </div>
              )}
            </dl>
            {!a?.result && !a?.loading && caseId && (
              <button type="button" className="primary" onClick={onAnalyse}>
                Run the full analysis
              </button>
            )}
            {a?.loading && <Thinking kind="funder" />}
            {a?.error && <div className="notice error">{a.error}</div>}
            {a?.result && (
              <div className="rw-analysis">
                <FunderCard r={a.result} />
                {a.runId && (
                  <p className="muted small">
                    Saved to <a href={`#/run/${a.runId}`}>your saved analyses</a>, where you can ask Pippa about it.
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
    </div>
  );
}

export function PursueCard({ r, caseId }: { r: PursueResult; caseId?: string }) {
  const [active, setActive] = useState<number | null>(null);
  const [analyses, setAnalyses] = useState<Record<number, Analysis>>({});
  async function analyse(i: number) {
    if (!caseId) return;
    setAnalyses((m) => ({ ...m, [i]: { loading: true } }));
    try {
      const res = await api.grantCheck(caseId, r.options[i]);
      setAnalyses((m) => ({ ...m, [i]: { loading: false, result: res.output, runId: res.id } }));
    } catch (e) {
      setAnalyses((m) => ({ ...m, [i]: { loading: false, error: (e as Error).message } }));
    }
  }
  return (
    <div className="pursue-v2">
      {r.summary && <p className="pv-summary">{r.summary}</p>}
      <div className="pv-chart">
        <FitChart options={r.options} active={active} onPick={setActive} />
      </div>
      <ol className="pv-list">
        {r.options.map((o, i) => (
          <li key={i}>
            <button type="button" className={(active === i ? "on " : "") + (o.locked ? "locked" : "")} onClick={() => setActive(i)}>
              <span className={`pv-dot fit-${o.fit}`} />
              <span className="pv-n">{i + 1}</span>
              <span className="pv-name">{o.route}</span>
              <span className="pv-meta">{o.locked ? "Locked" : FIT[o.fit]}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="pv-hint">Pippa ranks these by how well it believes each one fits your case. The higher up the line, the stronger the fit. Click one to open it.</p>
      {r.locked_count > 0 && (
        <section className="unlock">
          <div>
            <p className="online-title">{r.locked_count} more routes are ready</p>
            <p className="online-text">Upgrade to open every route in full.</p>
          </div>
          <button className="upgrade" disabled title="Coming soon">
            Upgrade
          </button>
        </section>
      )}
      {active !== null && r.options[active] && (
        <RouteWindow o={r.options[active]} i={active} a={analyses[active]} caseId={caseId} onAnalyse={() => analyse(active)} onClose={() => setActive(null)} />
      )}
    </div>
  );
}
