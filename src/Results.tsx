import { useEffect, useState, type ReactNode } from "react";
import type { FunderResult, Level, Opportunity, PursueResult, RangeResult, ResourcesResult, SearchResult, Tool } from "../shared/types";
import { normalizeFunder, normalizeResources } from "../shared/normalize";
import AskPippa from "./AskPippa";
import { SearchCard } from "./Online";
import { PursueCard } from "./Pursue";
import { RangeCard } from "./Range";
import { session } from "./session";

// ---------- Small building blocks ----------

function money(n: number, cur: string) {
  if (n >= 1e6) return `${cur} ${(n / 1e6).toFixed(n % 1e6 >= 5e4 ? 1 : 0).replace(/\.0$/, "")} million`;
  return `${cur} ${Math.round(n).toLocaleString("en-US")}`;
}

/** The bridge from Step 2 to Step 3: what you bring, and what must come from outside. */
function Bridge({ b }: { b: NonNullable<ResourcesResult["bridge"]> }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOn(true), 120);
    return () => clearTimeout(t);
  }, []);
  const max = Math.max(b.stretch, b.target, b.minimum, 1);
  const pct = (n: number) => `${Math.min(100, (n / max) * 100)}%`;
  const hold = Math.min(b.hold_value, b.target);
  const outside = Math.max(0, b.target - hold);
  const ticks = (
    [
      ["Minimum", b.minimum],
      ["Target", b.target],
      ["Stretch", b.stretch],
    ] as [string, number][]
  ).filter(([, v]) => v > 0);
  return (
    <div className={"bridge" + (on ? " on" : "")}>
      <div className="br-ticks" aria-hidden="true">
        {ticks.map(([k, v]) => (
          <span key={k} className={`br-tick br-t-${k.toLowerCase()}`} style={{ left: pct(v) }}>
            <b>{k}</b>
            {money(v, b.currency)}
          </span>
        ))}
      </div>
      <div className="br-bar" role="img" aria-label={`You bring about ${money(hold, b.currency)}. About ${money(outside, b.currency)} must come from outside to reach the target.`}>
        <span className="br-hold" style={{ width: on ? pct(hold) : 0 }} />
        <span className="br-out" style={{ left: pct(hold), width: on ? pct(outside) : 0 }} />
        {b.stretch > b.target && <span className="br-stretch" style={{ left: pct(b.target), width: on ? pct(b.stretch - b.target) : 0 }} />}
      </div>
      <div className="br-key">
        <span>
          <i className="k-hold" /> You bring about <b>{money(hold, b.currency)}</b>
        </span>
        <span>
          <i className="k-out" /> From outside, to reach the target: <b>{money(outside, b.currency)}</b>
        </span>
        {b.stretch > b.target && (
          <span>
            <i className="k-stretch" /> More, to reach the stretch
          </span>
        )}
      </div>
      <div className="br-cols">
        <div className="br-col">
          <h3>What you bring</h3>
          <ul>
            {b.hold.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
        <div className="br-arrow" aria-hidden="true">
          <svg viewBox="0 0 40 24" width="40" height="24">
            <path d="M2 12h32M26 4l8 8-8 8" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        </div>
        <div className="br-col br-need">
          <h3>What you still need from outside</h3>
          <ul>
            {b.need.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
          <p className="br-next">This is what Step 3, External resources, looks for.</p>
        </div>
      </div>
    </div>
  );
}

const RISKISH = { low: "good", medium: "ok", high: "bad" } as const; // low is good
const CONF = { low: "bad", medium: "ok", high: "good" } as const; // high is good

function Pill({ level, invert, label }: { level: Level; invert?: boolean; label?: string }) {
  const cls = (invert ? RISKISH : CONF)[level] ?? "ok";
  return (
    <span className={`pill ${cls}`}>
      {label ? `${label}: ` : ""}
      {level}
    </span>
  );
}

/** A coloured, boxed section. tone sets the colour. */
function Box({ tone, icon, title, children, className = "" }: { tone: "green" | "amber" | "blue" | "grey" | "purple"; icon: string; title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`box box-${tone} ${className}`}>
      <h3 className="box-title">
        <span className="box-icon" aria-hidden="true">
          {icon}
        </span>
        {title}
      </h3>
      {children}
    </section>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="box-list">
      {items.map((x, i) => (
        <li key={i}>{x}</li>
      ))}
    </ul>
  );
}

/** Collapsed by default: things most readers can skip. */
function More({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <details className="more">
      <summary>
        {title}
        {count !== undefined && <span className="count">{count}</span>}
      </summary>
      <div className="more-body">{children}</div>
    </details>
  );
}

function NextStep({ s }: { s: { action: string; owner: string; within: string } }) {
  if (!s.action) return null;
  return (
    <section className="nextstep" data-jump="Pippa suggests">
      <div className="nextstep-main">
        <p className="nextstep-label">Pippa suggests</p>
        <p className="nextstep-action">{s.action}</p>
        <dl className="nextstep-meta">
          <div>
            <dt>Who</dt>
            <dd>{s.owner}</dd>
          </div>
          <div>
            <dt>When</dt>
            <dd>Within {s.within}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

const AiNote = () => <p className="ai-note">Generated by AI from what you gave Pippa. Check facts against the original sources before acting.</p>;

/** Sticky row of section links, built from the [data-jump] markers inside the result. */
function JumpBar() {
  const [items, setItems] = useState<{ label: string; el: Element }[]>([]);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const els = [...document.querySelectorAll(".result [data-jump]")];
    setItems(els.map((el) => ({ label: el.getAttribute("data-jump") || "", el })));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(els.indexOf(e.target));
        });
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  if (items.length < 3) return null;
  return (
    <nav className="jumpbar no-print" aria-label="Sections">
      {items.map((it, i) => (
        <button key={i} className={i === active ? "on" : ""} onClick={() => it.el.scrollIntoView({ behavior: "smooth", block: "start" })}>
          {it.label}
        </button>
      ))}
    </nav>
  );
}

/** The result plus the Ask Pippa panel. */
export function ResultView({ tool, output, runId, caseId }: { tool: Tool | "search" | "pursue" | "range"; output: unknown; runId?: string; caseId?: string }) {
  return (
    <>
      {tool !== "resources" && tool !== "pursue" && <JumpBar key={runId || tool} />}
      {tool === "range" ? (
        <RangeCard r={output as RangeResult} />
      ) : tool === "pursue" ? (
        <PursueCard r={output as PursueResult} caseId={caseId} />
      ) : tool === "search" ? (
        <SearchCard r={output as SearchResult} />
      ) : tool === "funder" ? (
        <FunderCard r={output as FunderResult} />
      ) : (
        <ResourcesCard r={output as ResourcesResult} />
      )}
      {runId && <AskPippa runId={runId} tool={tool} />}
    </>
  );
}

// ---------- Funder check ----------

const VERDICT_TONE: Record<string, string> = { Pursue: "good", "Pursue narrowly": "teal", Hold: "ok", "Don't pursue": "bad" };
const VERDICT_LINE: Record<string, string> = {
  Pursue: "Worth a full approach now.",
  "Pursue narrowly": "Worth it, but only through a specific angle.",
  Hold: "Not yet. A key fact is missing or the timing is off.",
  "Don't pursue": "Not worth your time for this ask.",
};

function Gauge({ label, value, invert, reason }: { label: string; value: number; invert?: boolean; reason: string }) {
  const good = invert ? 100 - value : value;
  const cls = good >= 70 ? "good" : good >= 45 ? "ok" : "bad";
  const word = invert ? (value < 30 ? "Little bending" : value < 60 ? "Some bending" : "Major bending") : value >= 70 ? "Strong" : value >= 45 ? "Partial" : "Weak";
  return (
    <div className="gauge">
      <div className="gauge-top">
        <span className="gauge-label">{label}</span>
        <span className={`gauge-word ${cls}`}>{word}</span>
      </div>
      <div className="gauge-num">
        {value}
        <span>/100</span>
      </div>
      <div className="bar">
        <div className={`fill ${cls}`} style={{ width: `${Math.max(3, Math.min(100, value))}%` }} />
      </div>
      {reason && <p className="gauge-reason">{reason}</p>}
    </div>
  );
}

export function FunderCard({ r: raw }: { r: FunderResult }) {
  const r = normalizeFunder(raw);
  const tone = VERDICT_TONE[r.verdict] ?? "ok";
  const sc = r.scores;
  const hasScores = [sc.material, sc.symbolic, sc.drift].some((x) => x.score > 0 || x.reason);
  return (
    <article className="result">
      <header className={`hero hero-${tone}`} data-jump="Recommendation">
        <p className="eyebrow">Pippa's recommendation for {r.funder_name}</p>
        <div className="hero-verdict">
          <span className="hero-word">{r.verdict}</span>
          <span className="hero-conf">Confidence: {r.confidence}</span>
        </div>
        <p className="hero-sub">{VERDICT_LINE[r.verdict]}</p>
        {r.summary && <p className="hero-text">{r.summary}</p>}
        {r.would_change_if && (
          <p className="hero-note">
            <strong>Would change if:</strong> {r.would_change_if}
          </p>
        )}
      </header>

      {hasScores ? (
        <>
          <div className="gauges" data-jump="Scores">
            <Gauge label="Material fit" value={r.scores.material.score} reason={r.scores.material.reason} />
            <Gauge label="Symbolic fit" value={r.scores.symbolic.score} reason={r.scores.symbolic.reason} />
            <Gauge label="Drift risk" value={r.scores.drift.score} reason={r.scores.drift.reason} invert />
          </div>
          <p className="muted small score-note">These scores are Pippa's estimate from the funder's material and your case. They show how strong the fit looks, not the chance of being funded.</p>
          <a className="glossary-link" href="#/glossary">How to read these scores</a>
        </>
      ) : (
        <p className="muted small">Fit scores weren't returned for this run. The recommendation rests on the reasoning above.</p>
      )}

      {r.hard_checks.length > 0 && (
        <section className="checks" data-jump="Eligibility">
          <h3 className="section-title">Eligibility checks</h3>
          <div className="elig-grid">
            {r.hard_checks.map((c, i) => (
              <div className={`elig elig-${c.status}`} key={i}>
                <span className="elig-icon" aria-label={c.status}>
                  {c.status === "pass" ? "✓" : c.status === "fail" ? "✕" : "?"}
                </span>
                <div>
                  <strong>{c.check}</strong>
                  {c.note && <p>{c.note}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="box-row" data-jump="Route in">
        {r.route_in.route && (
          <Box tone="blue" icon="→" title="Best route in">
            <p className="box-lead">{r.route_in.route}</p>
            {r.route_in.why && <p>{r.route_in.why}</p>}
          </Box>
        )}
        {r.what_funder_gets.length > 0 && (
          <Box tone="green" icon="✓" title="What they get from you">
            <Bullets items={r.what_funder_gets} />
          </Box>
        )}
      </div>

      <div className="box-row" data-jump="The ask">
        {r.positioning.length > 0 && (
          <Box tone="blue" icon="✎" title="How to frame the ask">
            <ol className="box-list numbered">
              {r.positioning.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ol>
          </Box>
        )}
        {r.internal_leverage.length > 0 && (
          <Box tone="green" icon="⌂" title="What to bring">
            <Bullets items={r.internal_leverage} />
          </Box>
        )}
      </div>

      {r.systems_change && (
        <Box tone="purple" icon="◎" title="Bigger picture: systems change">
          <p>{r.systems_change}</p>
        </Box>
      )}

      <NextStep s={r.next_step} />

      <div className="mores">
        {r.questions_they_will_ask.length > 0 && (
          <More title="Questions they'll probably ask you" count={r.questions_they_will_ask.length}>
            <Bullets items={r.questions_they_will_ask} />
          </More>
        )}
        {r.unverified.length > 0 && (
          <More title="What Pippa couldn't confirm" count={r.unverified.length}>
            <Bullets items={r.unverified} />
          </More>
        )}
      </div>
      <AiNote />
    </article>
  );
}

// ---------- Internal resources ----------

const TYPE_LABEL: Record<Opportunity["type"], string> = { human: "Human", material: "Material", project: "Project", saving: "Saving" };

const rank = (o: Opportunity) => ({ low: 2, medium: 1, high: 0 })[o.mission_risk] + ({ low: 2, medium: 1, high: 0 })[o.effort] + ({ high: 2, medium: 1, low: 0 })[o.confidence];

function OppCard({ o }: { o: Opportunity }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`opp-card type-${o.type}`}>
      <span className="type-tag">{TYPE_LABEL[o.type]}</span>
      <h4>{o.title}</h4>
      <p>{o.how}</p>
      <div className="opp-pills">
        <Pill level={o.mission_risk} invert label="Risk" />
        <Pill level={o.effort} invert label="Effort" />
        <Pill level={o.confidence} label="Confidence" />
      </div>
      {(o.source || o.approval) && (
        <>
          <button className="link details-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
            {open ? "Hide details" : "Where this comes from"}
          </button>
          {open && (
            <dl className="opp-details">
              {o.source && (
                <>
                  <dt>From your document</dt>
                  <dd>{o.source}</dd>
                </>
              )}
              {o.approval && (
                <>
                  <dt>Who approves</dt>
                  <dd>{o.approval}</dd>
                </>
              )}
            </dl>
          )}
        </>
      )}
    </div>
  );
}

const ICON: Record<Opportunity["type"], ReactNode> = {
  human: <path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm8 1a3 3 0 1 0 0-6M2.5 20c.6-3.4 3.3-5.5 6.5-5.5s5.9 2.1 6.5 5.5M16 14.6c2.6.3 4.7 2.2 5.2 5.4" />,
  material: <path d="M3 10.5 12 4l9 6.5M5 9v11h14V9M10 20v-6h4v6" />,
  project: <path d="M4 7h16v12H4zM9 7V5h6v2M4 12h16M11 12v2h2v-2" />,
  saving: <path d="M12 3v18M16.5 7.5C16 5.9 14.3 5 12 5c-2.6 0-4.5 1.3-4.5 3.2 0 4.6 9 2.4 9 7.1 0 2-2 3.2-4.5 3.2-2.4 0-4.2-1-4.8-2.8" />,
};
const QUADS: [Opportunity["type"], string, string][] = [
  ["human", "Human", "People and skills"],
  ["material", "Material", "Space and equipment"],
  ["project", "Project", "Spare programme capacity"],
  ["saving", "Saving", "Costs cut or avoided"],
];
const RISK_DOT: Record<string, string> = { low: "good", medium: "ok", high: "bad" };

/** Ask Pippa about something on the page: opens the chat and sends the question. */
export function askPippa(text: string) {
  window.dispatchEvent(new CustomEvent("pippa-ask", { detail: text }));
}

/** What Pippa found, sorted into the four kinds of internal resource from the course. */
function Quadrants({ r }: { r: ResourcesResult }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section className="quads-wrap" data-jump="What you hold">
      <p className="hover-note">
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M8 7v4M8 4.6v.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        Hover over an item, or tap it, to see how Pippa suggests using it.
      </p>
      <div className="quads">
        {QUADS.map(([t, name, sub]) => {
          const found = r.opportunities.filter((o) => o.type === t);
          return (
            <div key={t} className={`quad quad-${t}` + (found.length ? "" : " empty")}>
              <div className="quad-top">
                <span className="quad-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    {ICON[t]}
                  </svg>
                </span>
                <div>
                  <p className="quad-name">{name}</p>
                  <p className="quad-sub">{sub}</p>
                </div>
                <span className="quad-count">{found.length}</span>
              </div>
              {found.length > 0 ? (
                <ul className="quad-chips">
                  {found.map((o, i) => (
                    <li
                      key={i}
                      title={o.how}
                      tabIndex={0}
                      role="button"
                      aria-expanded={open === `${t}-${i}`}
                      className={open === `${t}-${i}` ? "open" : ""}
                      onClick={() => setOpen(open === `${t}-${i}` ? null : `${t}-${i}`)}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOpen(open === `${t}-${i}` ? null : `${t}-${i}`)}
                    >
                      <span className="chip-t">
                        <span className={`dot ${RISK_DOT[o.mission_risk] || "ok"}`} aria-label={`${o.mission_risk} risk`} />
                        {o.title}
                      </span>
                      {open === `${t}-${i}` && o.how && <span className="chip-how">{o.how}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="quad-else">
                  <p className="quad-k">Not in your information. Where to look</p>
                  <ul>
                    {(r.look_elsewhere || []).filter((x) => x.type === t).map((x, i) => (
                      <li key={i}>{x.where}</li>
                    ))}
                    {!(r.look_elsewhere || []).some((x) => x.type === t) && <li>Other offices, partners and volunteers in your network</li>}
                  </ul>
                </div>
              )}
              {(r.ideas || []).filter((x) => x.type === t).length > 0 && (
                <ul className="quad-ideas">
                  {(r.ideas || [])
                    .filter((x) => x.type === t)
                    .slice(0, 2)
                    .map((x, i) => (
                      <li key={i}>{x.idea}</li>
                    ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      <p className="quad-key">
        <span className="dot good" /> Low risk <span className="dot ok" /> Medium <span className="dot bad" /> High.{" "}
        <a href="#/glossary">What the ratings mean</a>
      </p>
    </section>
  );
}

export function ResourcesCard({ r: raw }: { r: ResourcesResult }) {
  const r = normalizeResources(raw);
  const props = r.propositions || [];
  const range = r.range && (r.range.minimum || r.range.target || r.range.stretch) ? r.range : null;
  const pages: { key: string; label: string; body: ReactNode }[] = [
    {
      key: "hold",
      label: "What you hold",
      body: (
        <>
          {r.headline && <h2 className="res-headline">{r.headline}</h2>}
          {r.opportunities.length > 0 || (r.look_elsewhere || []).length > 0 ? (
            <Quadrants r={r} />
          ) : (
            <p className="muted">Pippa didn't find much here. Try a budget or programme report.</p>
          )}
        </>
      ),
    },
  ];
  if (props.length)
    pages.push({
      key: "ideas",
      label: "Top ideas",
      body: (
        <>
          <h2 className="res-headline">Pippa's top {props.length === 1 ? "idea" : `${props.length} ideas`}</h2>
          <p className="ideas-note">These are starting points to build on, the way you'd brainstorm with a colleague. Ask Pippa about any of them, push back, and shape your own.</p>
          <ol className="props">
            {props.map((p, i) => (
              <li key={i} className={`prop prop-${p.type}`}>
                <span className="prop-n">{i + 1}</span>
                <div className="prop-body">
                  <p className="prop-title">{p.title}</p>
                  <p className="prop-pitch">{p.pitch}</p>
                  <p className="prop-meta">
                    <span>
                      <b>Uses</b> {p.uses}
                    </span>
                    <span>
                      <b>Earns</b> {p.earns}
                    </span>
                  </p>
                  <button
                    type="button"
                    className="linklike small"
                    onClick={() => askPippa(`Help me think through this idea: "${p.title}". ${p.pitch} What would it take to make it work, who would pay, and what could go wrong?`)}
                  >
                    Ask Pippa about this idea
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </>
      ),
    });
  if (range || r.bridge)
    pages.push({
      key: "range",
      label: "Your range",
      body: (
        <>
          <h2 className="res-headline">{r.bridge ? "What you hold, and what you still need" : "The range of your ask"}</h2>
          {r.bridge && <p className="muted">Pippa's estimate of how far your own resources go toward the ask, and what has to come from funders and investors.</p>}
          {r.bridge && <Bridge b={r.bridge} />}
          {range && !r.bridge && (
            <div className="range-strip">
              {(
                [
                  ["Minimum", range.minimum],
                  ["Target", range.target],
                  ["Stretch", range.stretch],
                ] as [string, string | undefined][]
              )
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className={`rs rs-${k.toLowerCase()}`}>
                    <span className="rs-k">{k}</span>
                    <span className="rs-v">{v}</span>
                  </div>
                ))}
            </div>
          )}
        </>
      ),
    });
  if (r.unverified.length)
    pages.push({
      key: "needs",
      label: "Still needs",
      body: (
        <>
          <h2 className="res-headline">What Pippa still needs</h2>
          <p className="muted">The answers that would change these results most. Most important first.</p>
          <ol className="needs-list">
            {r.unverified.slice(0, 3).map((u, i) => (
              <li key={i}>{u}</li>
            ))}
          </ol>
          <a className="needs-link" href="#/case">
            Go back to Building your case to add this →
          </a>
        </>
      ),
    });
  return (
    <article className="result res-v2">
      <Pager pages={pages} finish={{ href: "#/external", label: "Next: External resources →" }} />
      <AiNote />
    </article>
  );
}

/** Short pages, one at a time, like the website: tabs on top, Back and Next at the bottom. */
export function Pager({ pages, finish }: { pages: { key: string; label: string; body: ReactNode }[]; finish?: { href: string; label: string } }) {
  const [i, setI] = useState(0);
  const go = (n: number) => {
    setI(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const last = i === pages.length - 1;
  return (
    <div className="pager">
      <nav className="pager-tabs" aria-label="Result pages">
        {pages.map((p, k) => (
          <button key={p.key} type="button" className={k === i ? "on" : k < i ? "seen" : ""} aria-current={k === i ? "page" : undefined} onClick={() => go(k)}>
            <span>{k + 1}</span>
            {p.label}
          </button>
        ))}
      </nav>
      <div className="pager-page" key={pages[i].key}>
        {pages[i].body}
      </div>
      <div className="pager-nav">
        {i > 0 ? (
          <button type="button" className="secondary" onClick={() => go(i - 1)}>
            ← {pages[i - 1].label}
          </button>
        ) : (
          <span />
        )}
        {!last ? (
          <button type="button" className="primary" onClick={() => go(i + 1)}>
            {pages[i + 1].label} →
          </button>
        ) : (
          finish && (
            <a className="primary btn-link" href={finish.href}>
              {finish.label}
            </a>
          )
        )}
      </div>
    </div>
  );
}
