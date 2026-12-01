// External resources: who is most likely to fund you, on a fit matrix. Each funder opens in its own window.
import { useEffect, useState } from "react";
import type { FunderResult, PursueOption, PursueResult } from "../shared/types";
import { session } from "./session";
import { api } from "./api";
import { FunderCard } from "./Results";
import { FUNDER_TYPES, INSTRUMENTS } from "../shared/funderMap";
import Thinking from "./Thinking";

const FIT: Record<string, string> = { strong: "Strong fit", good: "Good fit", stretch: "Stretch" };
const FIT_SAYS: Record<string, string> = { strong: "Pippa believes this is a strong fit", good: "Pippa believes this is a good fit", stretch: "Pippa believes this is a stretch" };
type Analysis = { loading: boolean; error?: string; result?: FunderResult; runId?: string };

// The fit matrix: kinds of funders down the side, kinds of aid along the bottom.
// Once Pippa has ranked its suggestions, the axes reorder so the strongest fits sit top right.
const W = 820, H = 486, X0 = 190, X1 = 800, Y0 = 40, Y1 = 400;
const norm = (v: string | undefined, list: readonly string[], fallback: string) => list.find((x) => x.toLowerCase() === (v || "").toLowerCase()) || fallback;

function orders(options: PursueOption[]) {
  const best = (key: "funder_type" | "instrument", list: readonly string[], fb: string) => {
    const m = new Map<string, number>();
    options.forEach((o, i) => {
      const k = norm(o[key], list, fb);
      if (!m.has(k)) m.set(k, i);
    });
    return m;
  };
  const fb = best("funder_type", FUNDER_TYPES, "Foundation");
  const ib = best("instrument", INSTRUMENTS, "Grant");
  // Rows: best-ranked funder kind at the top; unused kinds below, in their usual order.
  const rows = [...[...fb.entries()].sort((a, b) => a[1] - b[1]).map(([k]) => k), ...FUNDER_TYPES.filter((k) => !fb.has(k))];
  // Columns: unused kinds of aid on the left; used ones toward the right, best-ranked furthest right.
  const cols = [...INSTRUMENTS.filter((k) => !ib.has(k)), ...[...ib.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k)];
  return { rows, cols, usedRows: new Set(fb.keys()), usedCols: new Set(ib.keys()) };
}

/** The fit matrix. While Pippa is searching, markers drift and the diagonal scans; then they settle into place. */
export function FitChart({ options, thinking, active, onPick }: { options: PursueOption[]; thinking?: boolean; active?: number | null; onPick?: (i: number) => void }) {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (thinking) return setSettled(false);
    const t = requestAnimationFrame(() => requestAnimationFrame(() => setSettled(true)));
    return () => cancelAnimationFrame(t);
  }, [thinking, options.length]);
  const live = !thinking && settled && options.length > 0;
  const o = live ? orders(options) : { rows: [...FUNDER_TYPES], cols: [...INSTRUMENTS], usedRows: new Set<string>(), usedCols: new Set<string>() };
  const rh = (Y1 - Y0) / FUNDER_TYPES.length;
  const cw = (X1 - X0) / INSTRUMENTS.length;
  const rowY = (k: string) => Y0 + (o.rows.indexOf(k) + 0.5) * rh;
  const colX = (k: string) => X0 + (o.cols.indexOf(k) + 0.5) * cw;
  const seen = new Map<string, number>();
  const pos = options.map((op) => {
    const r = norm(op.funder_type, FUNDER_TYPES, "Foundation");
    const c = norm(op.instrument, INSTRUMENTS, "Grant");
    const key = r + "|" + c;
    const n = seen.get(key) || 0;
    seen.set(key, n + 1);
    return { x: colX(c), y: rowY(r), r, c, n };
  });
  // Markers sharing a cell sit side by side, centred in the cell.
  const counts = new Map<string, number>();
  pos.forEach((p) => counts.set(p.r + "|" + p.c, (counts.get(p.r + "|" + p.c) || 0) + 1));
  pos.forEach((p) => {
    const k = counts.get(p.r + "|" + p.c) || 1;
    const gap = Math.min(36, (cw - 30) / Math.max(1, k - 1));
    p.x += (p.n - (k - 1) / 2) * gap;
  });
  const act = active != null ? pos[active] : null;
  const mid = { x: (X0 + X1) / 2, y: (Y0 + Y1) / 2 };
  return (
    <div className="fit-scroll">
      <svg viewBox={`0 0 ${W} ${H}`} className={"fit-svg" + (thinking ? " thinking" : "")} role="img" aria-label="Funders and investors by kind of funder and kind of aid, ranked by fit">
        <defs>
          <linearGradient id="fitzone" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#2f5d50" stopOpacity="0" />
            <stop offset=".55" stopColor="#2f5d50" stopOpacity=".05" />
            <stop offset="1" stopColor="#2f5d50" stopOpacity=".2" />
          </linearGradient>
        </defs>
        <line x1={X0} y1={Y1} x2={X1} y2={Y1} className="fm-axis" />
        <line x1={X0} y1={Y0} x2={X0} y2={Y1} className="fm-axis" />
        {o.rows.map((k) => o.usedRows.has(k) && <line key={"r" + k} x1={X0} x2={X1} y1={rowY(k)} y2={rowY(k)} className="fm-guide" style={{ transform: "none" }} />)}
        {act && (
          <g className="fm-cross">
            <rect x={X0} y={act.y - rh / 2} width={X1 - X0} height={rh} />
            <rect x={act.x - cw / 2} y={Y0} width={cw} height={Y1 - Y0} />
          </g>
        )}
        <line x1={X0} y1={Y1} x2={X1} y2={Y0} className="fm-diag" />
        {thinking && <circle r="5" className="fit-scan" />}
        <text x={X1} y={Y0 - 12} textAnchor="end" className="fm-zone">
          Stronger fit, as Pippa believes ↗
        </text>
        <text x={X0} y={Y0 - 12} className="fm-zone dim">
          Toward the top right: the kinds of funder and aid that fit best
        </text>

        {FUNDER_TYPES.map((k) => (
          <text key={k} className={"fm-row" + (o.usedRows.has(k) ? " used" : "") + (act?.r === k ? " on" : "")} x={X0 - 12} y={0} textAnchor="end" style={{ transform: `translateY(${rowY(k) + 4}px)` }}>
            {k}
          </text>
        ))}
        {INSTRUMENTS.map((k) => (
          <text key={k} className={"fm-col" + (o.usedCols.has(k) ? " used" : "") + (act?.c === k ? " on" : "")} x={0} y={Y1 + 22} textAnchor="middle" style={{ transform: `translateX(${colX(k)}px)` }}>
            {k}
          </text>
        ))}
        <text x={18} y={(Y0 + Y1) / 2} className="fit-axtitle" transform={`rotate(-90 18 ${(Y0 + Y1) / 2})`} textAnchor="middle">
          Kinds of funders
        </text>
        <text x={(X0 + X1) / 2} y={Y1 + 56} className="fit-axtitle" textAnchor="middle">
          Kinds of aid
        </text>

        {thinking &&
          Array.from({ length: 7 }, (_, g) => (
            <g key={g} className={`fit-ghost g${g}`}>
              <circle r="9" />
            </g>
          ))}

        {!thinking &&
          options
            .map((op, i) => [op, i] as const)
            .sort((a, b) => (a[1] === active ? 1 : 0) - (b[1] === active ? 1 : 0))
            .map(([op, i]) => {
            const p = settled ? pos[i] : mid;
            const top = i < 3 && !op.locked;
            const tipLeft = pos[i].x > X1 - 200;
            return (
              <g
                key={i}
                className={`fit-pt fm-pt fit-${op.fit}` + (op.named === false ? " cat" : "") + (op.locked ? " locked" : "") + (active === i ? " active" : "")}
                style={{ transform: `translate(${p.x}px, ${p.y}px)`, transitionDelay: `${i * 90}ms` }}
                tabIndex={0}
                role="button"
                aria-label={`${i + 1}. ${op.route}${op.locked ? ", locked" : ""}`}
                onClick={() => onPick?.(i)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onPick?.(i)}
              >
                {top && <circle r="17" className="fit-pulse" />}
                <circle r="14" className="fm-dot" />
                <text y="5" textAnchor="middle" className="fm-num">
                  {i + 1}
                </text>
                <g className="fm-tip" transform={`translate(${tipLeft ? -20 : 20}, -24)`}>
                  <text textAnchor={tipLeft ? "end" : "start"} className="fit-name fm-name">
                    {op.route.length > 40 ? op.route.slice(0, 39) + "…" : op.route}
                  </text>
                </g>
              </g>
            );
          })}
      </svg>
      <div className="fm-legend" aria-hidden="true">
        <span><i className="lg lg-strong" />Strong fit</span>
        <span><i className="lg lg-good" />Good fit</span>
        <span><i className="lg lg-stretch" />Stretch</span>
        <span><i className="lg lg-named" />Named funder</span>
        <span><i className="lg lg-cat" />Category to explore</span>
      </div>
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
          <p>{[o.funder, o.funder_type, o.instrument].filter(Boolean).join(", ")}</p>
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
            {o.url && (
              <a className="rw-link" href={o.url} target="_blank" rel="noopener noreferrer">
                Open their page ↗
              </a>
            )}
            {(o.amount || o.deadline) && (
              <p className="rw-meta">
                {o.amount && o.amount !== "Not stated" && (
                  <span>
                    <b>Usual size</b>
                    {o.amount}
                  </span>
                )}
                {o.deadline && (
                  <span>
                    <b>Deadline</b>
                    {o.deadline}
                  </span>
                )}
              </p>
            )}
            {o.named === false && <p className="muted small">A kind of funder to explore. Pippa didn't narrow this to one name; use the tests below to judge any you find.</p>}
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
              <span className="pv-name">
                {o.route}
                {o.funder && o.named !== false ? <span className="pv-funder">, {o.funder}</span> : null}
                <span className={"pv-tag" + (o.named === false ? "" : " named")}>{o.named === false ? "Category" : "Named"}</span>
              </span>
              <span className="pv-meta">{o.locked ? "Locked" : FIT[o.fit]}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="pv-hint">Pippa ranks these by how well it believes each one fits your case. Toward the top right is a stronger fit. Click one to open it.</p>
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
