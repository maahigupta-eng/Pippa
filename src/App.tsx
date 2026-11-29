import { useCallback, useEffect, useState } from "react";
import type { CaseRecord, RunRecord, Tool } from "../shared/types";
import { api } from "./api";
import CaseView from "./CaseView";
import ToolFlow from "./ToolFlow";
import About from "./About";
import Online from "./Online";
import { getWho, session, setWho } from "./session";
import External from "./External";
import Contact from "./Contact";
import { ConsentGate, Privacy, Terms } from "./Legal";
import { ResultView } from "./Results";
import { SITE } from "./config";
import ErrorBoundary from "./ErrorBoundary";
import { PERSONAS, SHORT_LABEL, lookInward, type PersonaKey } from "../shared/personas";

type View =
  | { name: "home" }
  | { name: "classroom" }
  | { name: "external" }
  | { name: "start" }
  | { name: "tool"; tool: Tool }
  | { name: "saved" }
  | { name: "run"; id: string }
  | { name: "about" }
  | { name: "privacy" }
  | { name: "terms" }
  | { name: "contact" }
  | { name: "online" };

function readHash(): View {
  const h = location.hash.replace(/^#\/?/, "");
  if (h === "case" || h === "classroom") return { name: "classroom" };
  if (h === "grants" || h === "external") return { name: "external" };
  if (h === "start") return { name: "start" };
  if (h === "funder") return { name: "tool", tool: "funder" };
  if (h === "resources") return { name: "tool", tool: "resources" };
  if (h === "saved") return { name: "saved" };
  if (h.startsWith("run/")) return { name: "run", id: h.slice(4) };
  if (h === "about") return { name: "about" };
  if (h === "privacy") return { name: "privacy" };
  if (h === "terms") return { name: "terms" };
  if (h === "contact") return { name: "contact" };
  if (h === "online") return { name: "online" };
  return { name: "home" };
}

export const go = (path: string) => {
  location.hash = `#/${path}`;
  window.scrollTo(0, 0);
};

export default function App() {
  const [view, setView] = useState<View>(readHash());
  const [email, setEmail] = useState<string | null>(null);
  const [accepted, setAccepted] = useState<boolean | null>(null);
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);
  const [online, setOnline] = useState(false);
  const [who, setWhoState] = useState<string | null>(getWho());
  useEffect(() => {
    const on = () => setWhoState(getWho());
    window.addEventListener("pippa-who", on);
    return () => window.removeEventListener("pippa-who", on);
  }, []);

  useEffect(() => {
    const onHash = () => {
      setView(readHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Sticky elements (the results jump bar) sit just under the header; keep its height in a CSS variable.
  useEffect(() => {
    const set = () => {
      const h = document.querySelector(".top")?.getBoundingClientRect().height ?? 0;
      document.documentElement.style.setProperty("--top-h", `${Math.round(h)}px`);
    };
    set();
    window.addEventListener("resize", set);
    return () => window.removeEventListener("resize", set);
  }, [online]);

  const refreshCases = useCallback(() => api.cases().then(setCases).catch(() => {}), []);

  useEffect(() => {
    api
      .me()
      .then((m) => {
        session.online = !!m.online;
        setOnline(!!m.online);
        setEmail(m.email);
        setAccepted(m.accepted);
      })
      .catch((e) => setAuthError(e.message));
    refreshCases();
  }, [refreshCases]);

  // The three steps of the method, in order; then the reference pages.
  // Course language: Building your case, Internal resources, External resources.
  // Researchers, students and individuals skip Internal resources.
  const activeWho = who ?? cases[0]?.profile.who ?? null;
  const inward = lookInward(activeWho ?? undefined);
  const extActive = view.name === "external" || (view.name === "tool" && view.tool === "funder");
  const steps: [string, string, string, boolean][] = inward
    ? [
        ["case", "1", "Building your case", view.name === "classroom"],
        ["resources", "2", "Internal resources", view.name === "tool" && view.tool === "resources"],
        ["external", "3", "External resources", extActive],
      ]
    : [
        ["case", "1", "Building your case", view.name === "classroom"],
        ["external", "2", "External resources", extActive],
      ];
  const needsStart = !activeWho && cases.length === 0;
  const more: [string, string, boolean][] = [
    ...(online ? ([["online", "Online", view.name === "online"]] as [string, string, boolean][]) : []),
    ["saved", "Saved", view.name === "saved" || view.name === "run"],
    ["about", "About", view.name === "about"],
  ];

  // The legal pages stay readable while the acceptance prompt is showing.
  const showGate = accepted === false && view.name !== "privacy" && view.name !== "terms" && view.name !== "contact";

  return (
    <div className="shell">
      <header className="top no-print">
        <a className="brand" href="#/">
          <span className="mark">P</span> Pippa
        </a>
        <nav>
          <ol className="stepnav">
            {steps.map(([path, num, label, active]) => (
              <li key={path}>
                <a href={`#/${path}`} className={active ? "active" : ""}>
                  <span className="stepnum">{num}</span>
                  {label}
                </a>
              </li>
            ))}
          </ol>
          <span className="navsep" aria-hidden="true" />
          {more.map(([path, label, active]) => (
            <a key={path} href={`#/${path}`} className={active ? "active" : ""}>
              {label}
            </a>
          ))}
        </nav>
        <span className="who">{email}</span>
      </header>

      <main>
        <ErrorBoundary resetKey={location.hash}>
        {authError && <div className="notice error">{authError}</div>}
        {(view.name === "start" || (view.name === "home" && needsStart)) && <Start />}
        {view.name === "home" && !needsStart && <Home cases={cases} who={activeWho} />}
        {view.name === "classroom" && <CaseView cases={cases} onSaved={refreshCases} />}
        {view.name === "external" && <External cases={cases} />}
        {view.name === "tool" && <ToolFlow key={view.tool} tool={view.tool} cases={cases} />}
        {view.name === "saved" && <Saved />}
        {view.name === "run" && <RunView id={view.id} />}
        {view.name === "about" && <About />}
        {view.name === "online" && <Online cases={cases} />}
        {view.name === "privacy" && <Privacy />}
        {view.name === "terms" && <Terms />}
        {view.name === "contact" && <Contact />}
        </ErrorBoundary>
      </main>

      <footer className="no-print">
        <nav className="footer-links">
          <a href="#/privacy">Privacy Notice</a>
          <a href="#/terms">Terms of Use</a>
          <a href="#/about">About</a>
          <a href="#/contact">Contact</a>
          <a href="https://pippa-site.maahigupta.workers.dev/">Pippa website</a>
        </nav>
        <p>Pippa uses AI. Check results before you act on them. Don't upload files that name children, families or staff.</p>
        <p>© 2026 Pippa</p>
      </footer>

      {showGate && <ConsentGate onAccepted={() => setAccepted(true)} />}
    </div>
  );
}

const HOME_HEAD: Record<PersonaKey, string> = {
  organisation: "Start with what you hold. Then find the funders and investors worth your time.",
  company: "Start with what you hold. Then find the investors and partners worth your time.",
  founder: "Start with what you hold. Then find the backers worth your time.",
  researcher: "Find the grants and fellowships your research deserves, and the right way to ask.",
  student: "Find the scholarships and grants that fit your studies, and the right way to apply.",
  individual: "Find the funding that fits your project, and the right way to ask.",
};

/** First screen: who are you? Each answer leads to its own set of screens. */
function Start() {
  const groups: [string, PersonaKey[]][] = [
    ["Organisations", ["organisation", "company", "founder"]],
    ["Individuals", ["researcher", "student", "individual"]],
  ];
  return (
    <section className="start">
      <h1>Who are you?</h1>
      <p className="lead">Pippa works differently for organisations and for individuals. Choose the one closest to you. You can change it later.</p>
      {groups.map(([g, keys]) => (
        <div key={g} className="start-group">
          <h2>{g}</h2>
          <div className="start-cards">
            {keys.map((k) => {
              const p = PERSONAS.find((x) => x.key === k)!;
              return (
                <button
                  key={k}
                  type="button"
                  className="start-card"
                  onClick={() => {
                    setWho(k);
                    go("");
                  }}
                >
                  <b>{SHORT_LABEL[k]}</b>
                  <span>{p.blurb}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}

function Home({ cases, who }: { cases: CaseRecord[]; who: string | null }) {
  const [runs, setRuns] = useState<RunRecord[] | null>(null);
  useEffect(() => {
    api.runs().then(setRuns).catch(() => setRuns([]));
  }, []);

  const lastOf = (tool: Tool) => runs?.find((r) => r.tool === tool);
  const fmt = (d: string) => new Date(d + "Z").toLocaleDateString(undefined, { day: "numeric", month: "short" });
  const key = (who || "organisation") as PersonaKey;
  const inward = lookInward(key);
  const caseDone = cases.length > 0;
  const resDone = !!lastOf("resources");
  const extDone = !!runs?.find((r) => r.tool === "pursue" || r.tool === "funder");
  const lastExt = runs?.find((r) => r.tool === "pursue" || r.tool === "funder");

  const caseStep = {
    path: "case",
    title: "Building your case",
    blurb: inward ? "Who you are, what you need, and the challenge you're taking on." : "Who you are, your abstract or project, and what the money is for.",
    status: caseDone ? `Done · ${cases[0].title}` : "Start here",
    done: caseDone,
    action: caseDone ? "Revisit" : "Build your case",
  };
  const resStep = {
    path: "resources",
    title: "Internal resources",
    blurb: "Find surplus space, equipment, skills, time and money you already hold.",
    status: resDone ? `Last run ${fmt(lastOf("resources")!.created_at)}` : "Not run yet",
    done: resDone,
    action: resDone ? "Run again" : "Look inward",
  };
  const extStep = {
    path: "external",
    title: "External resources",
    blurb: inward
      ? "Which funders and investors fit, and how to approach them. Check any one in depth."
      : "Grants, fellowships and awards that fit your work, each with a full analysis.",
    status: lastExt ? `Last run ${fmt(lastExt.created_at)}` : "Not run yet",
    done: extDone,
    action: extDone ? "Find more" : inward ? "Look outward" : "Find funding",
  };
  const steps = (inward ? [caseStep, resStep, extStep] : [caseStep, extStep]).map((st, i) => ({ ...st, n: i + 1 }));
  const next = steps.find((st) => !st.done)?.n ?? steps.length;

  return (
    <section className="landing">
      <div className="landing-head">
        <p className="eyebrow">
          Using Pippa as {/^[aeiou]/i.test(SHORT_LABEL[key]) ? "an" : "a"} {SHORT_LABEL[key].toLowerCase()}. <a href="#/start">Change</a>
        </p>
        <h1>{HOME_HEAD[key]}</h1>
        <p className="lead">{steps.length === 3 ? "Three steps." : "Two steps."} Pippa reads what you give it and tells you plainly what's worth pursuing.</p>
      </div>

      <ol className={"step-cards" + (steps.length === 2 ? " two" : "")}>
        {steps.map((st) => (
          <li key={st.n} className={`step-card ${st.n === next ? "is-next" : ""} ${st.done ? "is-done" : ""}`}>
            <a href={`#/${st.path}`}>
              <div className="step-card-top">
                <span className="step-badge">{st.done ? "✓" : st.n}</span>
                {st.n === next && <span className="next-tag">Next</span>}
              </div>
              <h2>{st.title}</h2>
              <p>{st.blurb}</p>
              <p className="step-status">{st.status}</p>
              <span className="step-action">{st.action} →</span>
            </a>
          </li>
        ))}
      </ol>

      {runs && runs.length > 0 && (
        <div className="recent">
          <div className="recent-head">
            <h3>Recent analyses</h3>
            <a href="#/saved">See all</a>
          </div>
          <ul>
            {runs.slice(0, 4).map((r) => (
              <li key={r.id}>
                <a href={`#/run/${r.id}`}>
                  <span className={`recent-dot ${r.tool}`} />
                  <span className="recent-title">{r.title.replace(/^Resource Finder:/, "Internal Resource Finder:")}</span>
                  <span className="muted small">{fmt(r.created_at)}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ul className="promises">
        <li>Works only from what you give it</li>
        <li>Asks before it answers</li>
        <li>Your material is never used to train AI</li>
      </ul>
    </section>
  );
}

function Saved() {
  const [runs, setRuns] = useState<RunRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => api.runs().then(setRuns).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  return (
    <section>
      <h1>Saved analyses</h1>
      {error && <div className="notice error">{error}</div>}
      {runs && runs.length === 0 && <p className="muted">Nothing saved yet. Every analysis you run is kept here for your access period.</p>}
      <ul className="runlist">
        {runs?.map((r) => (
          <li key={r.id}>
            <a href={`#/run/${r.id}`}>{r.title.replace(/^Resource Finder:/, "Internal Resource Finder:")}</a>
            <span className="muted">{new Date(r.created_at + "Z").toLocaleDateString()}</span>
            <button
              className="link"
              onClick={async () => {
                if (confirm("Delete this analysis?")) {
                  await api.deleteRun(r.id);
                  load();
                }
              }}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RunView({ id }: { id: string }) {
  const [run, setRun] = useState<RunRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.run(id).then(setRun).catch((e) => setError(e.message));
  }, [id]);
  if (error) return <div className="notice error">{error}</div>;
  if (!run?.output) return <p className="muted">Loading…</p>;
  return (
    <section>
      <div className="cta-row no-print">
        <a href="#/saved">← Saved analyses</a>
        <button onClick={() => window.print()}>Print or save as PDF</button>
      </div>
      <ResultView tool={run.tool} output={run.output} runId={run.id} caseId={run.case_id ?? undefined} />
    </section>
  );
}
