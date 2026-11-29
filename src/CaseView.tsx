import { useEffect, useState } from "react";
import type { CaseChallenge, CaseProfile, CaseRecord } from "../shared/types";
import { api } from "./api";
import AutoText from "./AutoText";
import { PursueCard } from "./Pursue";
import Thinking from "./Thinking";
import type { PursueResult } from "../shared/types";
import { PERSONAS, SHORT_LABEL, lookInward, persona, purposesFor } from "../shared/personas";

const EMPTY_PROFILE: CaseProfile = { office: "", programmes: "", served: "", scale: "" };
const EMPTY_CHALLENGE: CaseChallenge = { problem: "", mission: "", stakeholders: "", value: "" };

const PROFILE_KEYS = ["office", "programmes", "served", "scale"] as const;

const CHALLENGE_KEYS = ["problem", "mission", "stakeholders", "value"] as const;

const SUPPORT = ["Grant", "Fellowship", "Loan", "In kind", "Partnership", "Investment", "Prize"];

type FieldKey = "office" | "problem" | "mission" | "abstract";
type FormField = { key: FieldKey; label: string; hint: string; rows: number };

/** The short form, tailored to who is asking. Three or four fields, no more. */
function formFor(who: string): FormField[] {
  const mission = { key: "mission" as const, label: "What the money is for", hint: "Writing time, fieldwork, archives, travel, publication costs. Add timing if it matters.", rows: 2 };
  switch (who) {
    case "researcher":
      return [
        { key: "office", label: "You", hint: "Role, career stage, institution or affiliation, and where you're based.", rows: 2 },
        { key: "abstract", label: "Abstract", hint: "Paste your abstract or project summary. It does most of the work.", rows: 7 },
        mission,
      ];
    case "student":
      return [
        { key: "office", label: "You", hint: "Programme, year, university, and where you're based.", rows: 2 },
        { key: "abstract", label: "Abstract or proposal summary", hint: "Paste your thesis or project abstract.", rows: 7 },
        { ...mission, hint: "Tuition, living costs, fieldwork, travel, conferences. Add timing if it matters." },
      ];
    case "individual":
      return [
        { key: "office", label: "You", hint: "Who you are, where you're based, and any track record.", rows: 2 },
        { key: "abstract", label: "The project", hint: "What it is, who it's for, and why it matters.", rows: 5 },
        { ...mission, hint: "What you'd spend it on, and by when." },
      ];
    case "founder":
      return [
        { key: "office", label: "Your venture", hint: "Name, stage, where you work, and who you serve.", rows: 2 },
        { key: "problem", label: "The problem", hint: "What you're solving, for whom, and why now.", rows: 3 },
        { key: "mission", label: "Your plan and the ask", hint: "What you'll do, what the money pays for, and what changes.", rows: 3 },
      ];
    default:
      return [
        { key: "office", label: "Your organisation", hint: "Name, where you work, size, and what you do for whom.", rows: 2 },
        { key: "problem", label: "The problem", hint: "What you're trying to solve, and for whom.", rows: 3 },
        { key: "mission", label: "Your plan and the ask", hint: "What you'll do, what the money pays for, and what changes.", rows: 3 },
      ];
  }
}

export default function CaseView({ cases, onSaved, focus }: { cases: CaseRecord[]; onSaved: () => void; focus?: "pursue" }) {
  const [current, setCurrent] = useState<string>("new");
  const [title, setTitle] = useState("");
  const [profile, setProfile] = useState<CaseProfile>(EMPTY_PROFILE);
  const [challenge, setChallenge] = useState<CaseChallenge>(EMPTY_CHALLENGE);
  const [status, setStatus] = useState<string | null>(null);
  const who = persona(profile.who);
  const inward = lookInward(profile.who);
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

      <div className="case-form">
        <section className="cf-block">
          <h2 className="cf-h">Who's asking</h2>
          <div className="cf-stack">
            <div>
              <span className="cf-label" id="cf-who">You are</span>
              <div className="chips" role="radiogroup" aria-labelledby="cf-who">
                {PERSONAS.map((p) => (
                  <button
                    type="button"
                    key={p.key}
                    role="radio"
                    aria-checked={who.key === p.key}
                    title={p.blurb}
                    className={"chip" + (who.key === p.key ? " on" : "")}
                    onClick={() => setProfile({ ...profile, who: p.key, purpose: purposesFor(p.key).includes(profile.purpose || "") ? profile.purpose : "" })}
                  >
                    {SHORT_LABEL[p.key]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="cf-label" id="cf-for">Looking for</span>
              <div className="chips" role="radiogroup" aria-labelledby="cf-for">
                {purposesFor(who.key).map((x) => (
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
            </div>
          </div>
        </section>

        <section className="cf-block">
          <h2 className="cf-h">The case</h2>
          <label className="field">
            <span>Title</span>
            <input className="cf-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={who.examples} />
          </label>
          {formFor(who.key).map((f) => {
            const inChallenge = f.key === "problem" || f.key === "mission";
            const value = inChallenge ? challenge[f.key as "problem" | "mission"] : (profile[f.key as "office" | "abstract"] ?? "");
            return (
              <label className="field" key={f.key}>
                <span>{f.label}</span>
                <AutoText
                  minRows={f.rows}
                  value={value}
                  placeholder={f.hint}
                  onChange={(v) => (inChallenge ? setChallenge({ ...challenge, [f.key]: v }) : setProfile({ ...profile, [f.key]: v }))}
                />
              </label>
            );
          })}
        </section>

        <section className="cf-block">
          <h2 className="cf-h">
            Your terms <small>Optional. Pippa uses them to rank what it suggests.</small>
          </h2>
          <div className="cf-grid2">
            <label className="field">
              <span>The range</span>
              <input value={profile.range || ""} onChange={(e) => setProfile({ ...profile, range: e.target.value })} placeholder="What you need, and the least you'd accept" />
            </label>
            <label className="field">
              <span>Already raised</span>
              <input value={profile.raised || ""} onChange={(e) => setProfile({ ...profile, raised: e.target.value })} placeholder="Anything already covered" />
            </label>
          </div>
          <span className="cf-label" id="cf-support">Support you'd prefer</span>
          <div className="chips" role="group" aria-labelledby="cf-support">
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
        </section>
      </div>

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
          {pursued && <PursueCard r={pursued.output} caseId={current} />}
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
