import { useCallback, useEffect, useState } from "react";
import type { CaseRecord, RunRecord, Tool } from "../shared/types";
import { api } from "./api";
import CaseView from "./CaseView";
import ToolFlow from "./ToolFlow";
import About from "./About";
import { getWho, session, setWho } from "./session";
import External from "./External";
import Glossary from "./Glossary";
import FeedbackPage, { FeedbackAll, FeedbackNudge } from "./Feedback";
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
  | { name: "glossary" }
  | { name: "feedback" }
  | { name: "feedbackAll" }
  | { name: "start" }
  | { name: "tool"; tool: Tool }
  | { name: "saved" }
  | { name: "run"; id: string }
  | { name: "about" }
  | { name: "constitution" }
  | { name: "privacy" }
  | { name: "terms" }
  | { name: "contact" }
  | { name: "online" };

function readHash(): View {
  const h = location.hash.replace(/^#\/?/, "");
  if (h === "case" || h === "classroom") return { name: "classroom" };
  if (h === "grants" || h === "external") return { name: "external" };
  if (h === "start") return { name: "start" };
  if (h === "glossary") return { name: "glossary" };
  if (h === "feedback") return { name: "feedback" };
  if (h === "feedback/all") return { name: "feedbackAll" };
  if (h === "funder") return { name: "tool", tool: "funder" };
  if (h === "resources") return { name: "tool", tool: "resources" };
  if (h === "saved") return { name: "saved" };
  if (h.startsWith("run/")) return { name: "run", id: h.slice(4) };
  if (h === "about") return { name: "about" };
  if (h === "privacy") return { name: "privacy" };
  if (h === "terms") return { name: "terms" };
  if (h === "contact") return { name: "contact" };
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
        session.admin = !!m.admin;
        setOnline(!!m.online);
        setEmail(m.email);
        setAccepted(m.accepted);
      })
      .catch((e) => setAuthError(e.message));
    refreshCases();
  }, [refreshCases]);

  // The three steps of the method, in order; then the reference pages.
  // The course's three steps, in order, for everyone: Building your case, Internal resources, External resources.
  const activeWho = who ?? cases[0]?.profile.who ?? null;
  const [runs, setRuns] = useState<RunRecord[]>([]);
  useEffect(() => {
    api.runs().then(setRuns).catch(() => {});
  }, [view]);
  const flowStep =
    view.name === "classroom" ? 1 : view.name === "tool" && view.tool === "resources" ? 2 : view.name === "external" || (view.name === "tool" && view.tool === "funder") ? 3 : 0;
  const stepDone = [cases.length > 0, runs.some((r) => r.tool === "resources"), runs.some((r) => r.tool === "pursue" || r.tool === "funder")];
  const more: [string, string, boolean][] = [
    ["saved", "Saved", view.name === "saved" || view.name === "run"],
    ["glossary", "Glossary", view.name === "glossary"],
    ["about", "About", view.name === "about"],
    ["feedback", "Feedback", view.name === "feedback" || view.name === "feedbackAll"],
  ];

  // The legal pages stay readable while the acceptance prompt is showing.
  const showGate = accepted === false && view.name !== "privacy" && view.name !== "terms" && view.name !== "contact";

  return (
    <div className="shell">
      <header className="top no-print">
        <a className="brand" href="#/">
          <svg className="mark-c" viewBox="0 0 54 54" aria-hidden="true">
            <circle cx="27" cy="27" r="25" fill="none" stroke="currentColor" strokeWidth="2.6" />
            <path d="M27 7 L32 27 L27 24 L22 27Z" fill="#3f7a69" />
            <path d="M27 47 L22 27 L27 30 L32 27Z" fill="#f2d35b" stroke="currentColor" strokeWidth="1" />
            <circle cx="27" cy="27" r="2.2" fill="currentColor" />
          </svg> Pippa
        </a>
        <nav>
          <a href="#/" className={view.name === "home" ? "active" : ""}>
            Workspace
          </a>
          {more.map(([path, label, active]) => (
            <a key={path} href={`#/${path}`} className={active ? "active" : ""}>
              {label}
            </a>
          ))}
          <a href="https://pippa-site.maahigupta.workers.dev/" target="_blank" rel="noopener">
            Our story ↗
          </a>
        </nav>
      </header>

      <main>
        <ErrorBoundary resetKey={location.hash}>
        {authError && <div className="notice error">{authError}</div>}
        {!authError && view.name !== "feedback" && view.name !== "feedbackAll" && <FeedbackNudge onGo={() => go("feedback")} />}
        {view.name !== "home" && view.name !== "start" && (
          <button type="button" className="backlink no-print" onClick={() => (history.length > 1 ? history.back() : go(""))}>
            ← Back
          </button>
        )}
        {view.name === "glossary" && <Glossary />}
        {view.name === "feedback" && <FeedbackPage />}
        {view.name === "feedbackAll" && <FeedbackAll />}
        {view.name === "start" && <Start />}
        {view.name === "home" && <Home cases={cases} who={activeWho} />}
        {flowStep > 0 && (
          <div className="flow">
            <Stepper current={flowStep} done={stepDone} who={activeWho} />
            <div className="flow-main">
              {view.name === "classroom" && <CaseView cases={cases} onSaved={refreshCases} />}
              {view.name === "tool" && <ToolFlow key={view.tool} tool={view.tool} cases={cases} />}
              {view.name === "external" && <External cases={cases} />}
            </div>
          </div>
        )}
        {view.name === "saved" && <Saved />}
        {view.name === "run" && <RunView id={view.id} />}
        {view.name === "about" && <About />}
        {view.name === "privacy" && <Privacy />}
        {view.name === "terms" && <Terms />}
        {view.name === "contact" && <Contact />}
        </ErrorBoundary>
      </main>

      <footer className="no-print">
        <nav className="footer-links">
          <a href="#/privacy">Privacy Notice</a>
          <a href="#/terms">Terms of Use</a>
          <a href="#/glossary">Glossary</a>
          <a href="#/contact">Contact</a>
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
  researcher: "Start with what you already have. Then find the grants and fellowships your research deserves.",
  student: "Start with what you already have. Then find the scholarships and grants that fit your studies.",
  individual: "Start with what you already have. Then find the funding that fits your project.",
};

const STEPS: [string, string, string][] = [
  ["case", "Building your case", "Who you are and what you need"],
  ["resources", "Internal resources", "What you already hold"],
  ["external", "External resources", "Who to ask, and how"],
];

/** The course's three steps, shown beside the work so people always know where they are. */
function Stepper({ current, done, who }: { current: number; done: boolean[]; who: string | null }) {
  const key = (who || "organisation") as PersonaKey;
  return (
    <aside className="stepper" aria-label="Workspace steps">
      <ol>
        {STEPS.map(([path, title, sub], i) => {
          const n = i + 1;
          const state = n === current ? "current" : done[i] ? "done" : "todo";
          return (
            <li key={path} className={`stepper-item ${state}`}>
              <a href={`#/${path}`} aria-current={n === current ? "step" : undefined}>
                <span className="stepper-dot">{state === "done" ? "✓" : n}</span>
                <span className="stepper-text">
                  <b>{title}</b>
                  <small>{sub}</small>
                </span>
              </a>
            </li>
          );
        })}
      </ol>
      <p className="stepper-who">
        As {/^[aeiou]/i.test(SHORT_LABEL[key]) ? "an" : "a"} {SHORT_LABEL[key].toLowerCase()}. <a href="#/start">Change</a>
      </p>
    </aside>
  );
}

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
                    go("case");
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
  const steps = [caseStep, resStep, extStep].map((st, i) => ({ ...st, n: i + 1 }));
  const next = steps.find((st) => !st.done)?.n ?? steps.length;

  return (
    <section className="landing2">
      <svg className="l2-mark" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="2.5" />
        <path d="M32 10 L38 32 L32 54 L26 32 Z" fill="#2f5d50" />
        <path d="M32 32 L38 32 L32 54 Z" fill="#f2d35b" />
      </svg>
      <h1 className="l2-name">Pippa</h1>
      <p className="l2-line">An advisor for resource mobilisation.</p>
      {caseDone ? (
        <a className="l2-start" href={`#/${steps[next - 1].path}`}>
          {steps.every((st) => st.done) ? "Open your case" : `Continue: ${steps[next - 1].title}`}
        </a>
      ) : (
        <a className="l2-start" href={who ? "#/case" : "#/start"}>
          Start
        </a>
      )}
      <ol className="l2-steps" aria-label="Steps">
        {steps.map((st) => (
          <li key={st.n} className={st.done ? "l2-done" : st.n === next ? "l2-next" : ""}>
            <a href={`#/${st.path}`}>
              <span>{st.done ? "✓" : st.n}</span>
              {st.title}
            </a>
          </li>
        ))}
      </ol>
      {who && (
        <p className="l2-who">
          Using Pippa as {/^[aeiou]/i.test(SHORT_LABEL[key]) ? "an" : "a"} {SHORT_LABEL[key].toLowerCase()}. <a href="#/start">Change</a>
        </p>
      )}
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
      <div className="saved-head">
        <h1>Saved analyses</h1>
        {runs && runs.length > 0 && (
          <button
            className="secondary danger"
            onClick={async () => {
              if (!confirm(`Delete all ${runs.length} saved analyses? This can't be undone.`)) return;
              try {
                await api.deleteAllRuns();
                try {
                  Object.keys(sessionStorage).filter((k) => k.startsWith("pippa.last.")).forEach((k) => sessionStorage.removeItem(k));
                } catch {
                  /* storage blocked */
                }
                load();
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            Delete all
          </button>
        )}
      </div>
      {error && <div className="notice error">{error}</div>}
      {runs && runs.length === 0 && <p className="muted">Nothing saved yet. Every analysis you run is kept here for your access period.</p>}
      <ul className="runlist">
        {runs?.map((r) => (
          <li key={r.id}>
            <a href={`#/run/${r.id}`}>{r.title.replace(/^(Internal )?Resource Finder:/, "Internal resources:").replace(/^Where to pursue:/, "External resources:")}</a>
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
