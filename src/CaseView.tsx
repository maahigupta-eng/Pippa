import { useEffect, useState, type ReactNode } from "react";
import type { CaseChallenge, CaseProfile, CaseRecord } from "../shared/types";
import { api } from "./api";
import AutoText from "./AutoText";
import { PursueCard } from "./Pursue";
import Thinking from "./Thinking";
import type { PursueResult } from "../shared/types";
import { PERSONAS, PURPOSES, lookInward, persona } from "../shared/personas";

const EMPTY_PROFILE: CaseProfile = { office: "", programmes: "", served: "", scale: "" };
const EMPTY_CHALLENGE: CaseChallenge = { problem: "", mission: "", stakeholders: "", value: "" };

const PROFILE_KEYS = ["office", "programmes", "served", "scale"] as const;

const CHALLENGE_KEYS = ["problem", "mission", "stakeholders", "value"] as const;

/** A small "See an example" link that opens one sample answer under a field. */
function Example({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="example">
      <button type="button" className="example-link" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Hide example" : "See an example"}
      </button>
      {open && <p className="example-box">{text}</p>}
    </div>
  );
}

const SUPPORT = ["Grant", "Loan", "In kind", "Partnership", "Investment", "Prize"];
const UPFRONT: [("range" | "raised" | "avoid" | "tiers"), string, string][] = [
  ["range", "The range", "What you need, and the least you'd accept. e.g. 150,000 ideal, 90,000 workable"],
  ["raised", "Raised internally", "What you've already covered from your own resources"],
  ["avoid", "Whose money you won't take", "Sectors, funders or investors that clash with your values"],
  ["tiers", "What more money buys", "Give us X and we deliver Y. Give us 2X and we deliver more"],
];

const countDone = (vals: (string | undefined)[]) => vals.filter((v) => v && v.trim()).length;

/** One collapsible section of the case form. Collapsed, it shows a one-line summary. */
function CaseStep(props: { n: number; title: string; open: boolean; onToggle: () => void; summary: string; onNext?: () => void; children: ReactNode }) {
  return (
    <section className={"case-step" + (props.open ? " open" : "")} id={`case-step-${props.n}`}>
      <button type="button" className="case-step-head" onClick={props.onToggle} aria-expanded={props.open}>
        <span className="case-step-n">{props.n}</span>
        <span className="case-step-title">
          <b>{props.title}</b>
          {!props.open && <small>{props.summary}</small>}
        </span>
        <span className="case-step-chev" aria-hidden="true">
          {props.open ? "−" : "+"}
        </span>
      </button>
      {props.open && (
        <div className="case-step-body">
          {props.children}
          {props.onNext && (
            <button type="button" className="secondary case-next" onClick={props.onNext}>
              Next
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export default function CaseView({ cases, onSaved, focus }: { cases: CaseRecord[]; onSaved: () => void; focus?: "pursue" }) {
  const [current, setCurrent] = useState<string>("new");
  const [title, setTitle] = useState("");
  const [profile, setProfile] = useState<CaseProfile>(EMPTY_PROFILE);
  const [challenge, setChallenge] = useState<CaseChallenge>(EMPTY_CHALLENGE);
  const [status, setStatus] = useState<string | null>(null);
  const who = persona(profile.who);
  const inward = lookInward(profile.who);
  const [openStep, setOpenStep] = useState(0);
  const [pursuing, setPursuing] = useState(false);
  const [pursueError, setPursueError] = useState<string | null>(null);
  const [pursued, setPursued] = useState<{ id: string; output: PursueResult } | null>(null);
  async function runPursue() {
    if (current === "new") return;
    setPursuing(true);
    setPursueError(null);
    try {
      const r = await api.pursue(current);
      setPursued({ id: r.id, output: r.output });
    } catch (e) {
      setPursueError((e as Error).message);
    } finally {
      setPursuing(false);
    }
  }
  function goTo(i: number) {
    setOpenStep(i);
    setTimeout(() => document.getElementById(`case-step-${i + 1}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }

  useEffect(() => {
    if (focus !== "pursue" || current === "new") return;
    const t = setTimeout(() => document.getElementById("pursue")?.scrollIntoView({ behavior: "smooth", block: "start" }), 250);
    return () => clearTimeout(t);
  }, [focus, current]);

  useEffect(() => {
    if (current === "new" && cases.length && !title) setCurrent(cases[0].id);
  }, [cases]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const c = cases.find((x) => x.id === current);
    setTitle(c?.title ?? "");
    setProfile(c?.profile ?? EMPTY_PROFILE);
    setChallenge(c?.challenge ?? EMPTY_CHALLENGE);
    setStatus(null);
    setOpenStep(c ? 1 : 0);
    setPursued(null);
    setPursueError(null);
  }, [current, cases]);

  async function save(asNew = false) {
    setStatus("Saving…");
    try {
      const { id } = await api.saveCase({ id: current === "new" || asNew ? undefined : current, title, profile, challenge });
      onSaved();
      setCurrent(id);
      const nextStep = lookInward(profile.who) ? "Next: step 2, internal resources." : "Next: see the grants Pippa suggests below.";
      setStatus(asNew ? `Saved as a new case. ${nextStep}` : `Saved. ${nextStep}`);
    } catch (e) {
      setStatus((e as Error).message);
    }
  }

  function startNew() {
    setCurrent("new");
    setTitle("");
    setProfile(EMPTY_PROFILE);
    setChallenge(EMPTY_CHALLENGE);
    setStatus(null);
  }

  return (
    <section>
      <p className="eyebrow">Step 1</p>
      <h1>Your case</h1>
      <p className="lead">
        Tell Pippa who you are and what you need. Everything after builds on it, and Pippa tailors its advice to you. Come back whenever you
        want to rethink the problem.
      </p>

      {cases.length > 0 && (
        <div className="case-picker">
          <label className="field inline">
            <span>Case</span>
            <select value={current} onChange={(e) => (e.target.value === "new" ? startNew() : setCurrent(e.target.value))}>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
              <option value="new">+ New case</option>
            </select>
          </label>
          {current !== "new" && (
            <button type="button" className="secondary" onClick={startNew}>
              + Start a new case
            </button>
          )}
        </div>
      )}
      {current !== "new" ? (
        <p className="case-mode">
          You're editing <b>{cases.find((c) => c.id === current)?.title}</b>. Changes replace this case when you save. To keep it, use “Save as a
          new case”.
        </p>
      ) : (
        cases.length > 0 && <p className="case-mode new">New case. Your other cases stay as they are.</p>
      )}

      <CaseStep
        n={1}
        title="Who you are"
        open={openStep === 0}
        onToggle={() => setOpenStep(openStep === 0 ? -1 : 0)}
        summary={`${who.label}${profile.purpose ? `, ${profile.purpose.toLowerCase()}` : ""}`}
        onNext={() => goTo(1)}
      >
        <h3 className="step-q">Who are you?</h3>
        <div className="persona-grid" role="radiogroup" aria-label="Who are you?">
          {PERSONAS.map((p) => (
            <button
              type="button"
              key={p.key}
              role="radio"
              aria-checked={who.key === p.key}
              className={"persona" + (who.key === p.key ? " on" : "")}
              onClick={() => setProfile({ ...profile, who: p.key })}
            >
              <b>{p.label}</b>
              <span>{p.blurb}</span>
            </button>
          ))}
        </div>
        <h3 className="step-q">What are you looking for?</h3>
        <div className="chips" role="radiogroup" aria-label="What are you looking for?">
          {PURPOSES.map((x) => (
            <button
              type="button"
              key={x}
              role="radio"
              aria-checked={profile.purpose === x}
              className={"chip" + (profile.purpose === x ? " on" : "")}
              onClick={() => setProfile({ ...profile, purpose: x })}
            >
              {x}
            </button>
          ))}
        </div>
      </CaseStep>

      <CaseStep
        n={2}
        title={who.section}
        open={openStep === 1}
        onToggle={() => setOpenStep(openStep === 1 ? -1 : 1)}
        summary={title ? `${title}. ${countDone(PROFILE_KEYS.map((k) => profile[k]))} of 4 answered` : "Not started"}
        onNext={() => goTo(2)}
      >
        <label className="field">
          <span>Case title</span>
          <AutoText value={title} onChange={setTitle} placeholder={who.examples} />
        </label>
        {PROFILE_KEYS.map((k) => (
          <div className="field-group" key={k}>
          <label className="field">
            <span>{who.fields[k][0]}</span>
            <AutoText value={profile[k]} placeholder={who.fields[k][1]} onChange={(v) => setProfile({ ...profile, [k]: v })} />
          </label>
          <Example key={`${who.key}-${k}`} text={who.samples[k]} />
          </div>
        ))}
      </CaseStep>

      <CaseStep
        n={3}
        title={who.challengeTitle}
        open={openStep === 2}
        onToggle={() => setOpenStep(openStep === 2 ? -1 : 2)}
        summary={`${countDone(CHALLENGE_KEYS.map((k) => challenge[k]))} of 4 answered`}
      >
        {CHALLENGE_KEYS.map((k) => (
          <div className="field-group" key={k}>
          <label className="field">
            <span>{who.challenge[k][0]}</span>
            <AutoText minRows={3} value={challenge[k]} placeholder={who.challenge[k][1]} onChange={(v) => setChallenge({ ...challenge, [k]: v })} />
          </label>
          <Example key={`${who.key}-${k}`} text={who.samples[k]} />
          </div>
        ))}
      </CaseStep>

      <CaseStep
        n={4}
        title="Up front"
        open={openStep === 3}
        onToggle={() => setOpenStep(openStep === 3 ? -1 : 3)}
        summary={profile.range ? `Range: ${profile.range}` : "Your terms before any ask (optional)"}
      >
        <p className="muted small">Settle these before you ask anyone. Pippa uses them to rank funders and investors for you.</p>
        {UPFRONT.slice(0, 2).map(([k, label, hint]) => (
          <label className="field" key={k}>
            <span>{label}</span>
            <AutoText value={profile[k] || ""} placeholder={hint} onChange={(v) => setProfile({ ...profile, [k]: v })} />
          </label>
        ))}
        <h3 className="step-q">Support you'd prefer</h3>
        <div className="chips" role="group" aria-label="Support you'd prefer">
          {SUPPORT.map((x) => {
            const on = (profile.support || "").split(",").map((t) => t.trim()).filter(Boolean);
            const active = on.includes(x);
            return (
              <button
                type="button"
                key={x}
                aria-pressed={active}
                className={"chip" + (active ? " on" : "")}
                onClick={() => setProfile({ ...profile, support: (active ? on.filter((t) => t !== x) : [...on, x]).join(", ") })}
              >
                {x}
              </button>
            );
          })}
        </div>
        {UPFRONT.slice(2).map(([k, label, hint]) => (
          <label className="field" key={k}>
            <span>{label}</span>
            <AutoText value={profile[k] || ""} placeholder={hint} onChange={(v) => setProfile({ ...profile, [k]: v })} />
          </label>
        ))}
      </CaseStep>

      <div className="cta-row case-actions">
        <button className="primary" onClick={() => save(false)} disabled={!title.trim()}>
          {current === "new" ? "Save case" : "Save changes"}
        </button>
        {status && <span className="case-status">{status}</span>}
      </div>
      {current !== "new" && (
        <div className="cta-row case-more">
          <button className="secondary" onClick={() => save(true)} disabled={!title.trim()}>
            Save as a new case
          </button>
          <button
            className="link"
            onClick={async () => {
              if (confirm("Delete this case? Saved analyses stay.")) {
                await api.deleteCase(current);
                setCurrent("new");
                onSaved();
              }
            }}
          >
            Delete case
          </button>
        </div>
      )}
      {current !== "new" && (
        <section className="pursue-panel" id="pursue">
          <div className="pursue-head">
            <div>
              <h2>{inward ? "Where to pursue" : "Grants to pursue"}</h2>
              <p className="muted">
                {inward
                  ? "Pippa reads your case and your up-front terms, then suggests the routes that fit. Save first if you've made changes."
                  : "Academic and individual work often comes with no grant attached. Pippa reads your case and suggests named grants, fellowships and awards that fit. Save first if you've made changes."}
              </p>
            </div>
            <button className="primary" onClick={runPursue} disabled={pursuing}>
              {pursuing ? "Thinking…" : pursued ? "Suggest again" : inward ? "Suggest where to pursue" : "Suggest grants"}
            </button>
          </div>
          {pursuing && <Thinking kind="pursue" />}
          {pursueError && <div className="notice error">{pursueError}</div>}
          {pursued && <PursueCard r={pursued.output} />}
          {pursued && (
            <p className="muted small">
              Saved to <a href={`#/run/${pursued.id}`}>your saved analyses</a>, where you can ask Pippa about it.
            </p>
          )}
        </section>
      )}
    </section>
  );
}
