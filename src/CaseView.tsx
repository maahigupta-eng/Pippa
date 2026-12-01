import { useEffect, useState } from "react";
import type { CaseChallenge, CaseProfile, CaseRecord } from "../shared/types";
import { api } from "./api";
import AutoText from "./AutoText";
import { PERSONAS, SHORT_LABEL, optionsFor, persona } from "../shared/personas";
import { getWho, setWho } from "./session";

const EMPTY_PROFILE: CaseProfile = { office: "", programmes: "", served: "", scale: "" };
const EMPTY_CHALLENGE: CaseChallenge = { problem: "", mission: "", stakeholders: "", value: "" };

const PROFILE_KEYS = ["office", "programmes", "served", "scale"] as const;

const CHALLENGE_KEYS = ["problem", "mission", "stakeholders", "value"] as const;

/** A field label with an optional example answer that opens underneath. */
function FieldLabel({ label, example }: { label: string; example?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className="field-label-row">
        <span className="field-label">{label}</span>
        {example && (
          <button type="button" className="linklike small" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "Hide example" : "See an example"}
          </button>
        )}
      </span>
      {open && example && <p className="field-example">{example}</p>}
    </>
  );
}

/** A row of chips where several can be on. Stored as a comma-separated string. */
function MultiChips({ label, id, options, value, onChange }: { label: string; id: string; options: string[]; value: string; onChange: (v: string) => void }) {
  const on = value.split(",").map((t) => t.trim()).filter(Boolean);
  return (
    <div>
      <span className="cf-label" id={id}>
        {label}
      </span>
      <div className="chips" role="group" aria-labelledby={id}>
        {options.map((x) => {
          const active = on.includes(x);
          return (
            <button type="button" key={x} aria-pressed={active} className={"chip" + (active ? " on" : "")} onClick={() => onChange((active ? on.filter((t) => t !== x) : [...on, x]).join(", "))}>
              {x}
            </button>
          );
        })}
      </div>
    </div>
  );
}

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
        { key: "problem", label: "The challenge", hint: "What you're solving, for whom, and why now.", rows: 3 },
        { key: "mission", label: "Your plan and the ask", hint: "What you'll do, what you already have, what the money pays for, and what a smaller or larger amount would let you do.", rows: 5 },
      ];
    case "company":
      return [
        { key: "office", label: "Your company", hint: "Name, sector, where you work, and who you serve.", rows: 2 },
        { key: "problem", label: "The challenge", hint: "What you're trying to solve, and for whom.", rows: 3 },
        { key: "mission", label: "Your plan and the ask", hint: "What you'll do, what you already have, what the money pays for, and what a smaller or larger amount would let you do.", rows: 5 },
      ];
    default:
      return [
        { key: "office", label: "Your organisation", hint: "Name, where you work, size, and what you do for whom.", rows: 2 },
        { key: "problem", label: "The challenge", hint: "What you're trying to solve, and for whom.", rows: 3 },
        { key: "mission", label: "Your plan and the ask", hint: "What you'll do, what you already have, what the money pays for, and what a smaller or larger amount would let you do.", rows: 5 },
      ];
  }
}

// Unsaved edits survive moving between pages in the same session.
type Draft = { current: string; title: string; profile: CaseProfile; challenge: CaseChallenge };
const DRAFT_KEY = "pippa.caseDraft";
function readDraft(): Draft | null {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null");
  } catch {
    return null;
  }
}

export default function CaseView({ cases, onSaved }: { cases: CaseRecord[]; onSaved: () => void }) {
  const [draft] = useState<Draft | null>(readDraft);
  const [current, setCurrent] = useState<string>(draft?.current ?? "new");
  const [title, setTitle] = useState("");
  const [profile, setProfile] = useState<CaseProfile>(EMPTY_PROFILE);
  const [challenge, setChallenge] = useState<CaseChallenge>(EMPTY_CHALLENGE);
  const [status, setStatus] = useState<string | null>(null);
  const who = persona(profile.who);
  const [pickWho, setPickWho] = useState(false);
  useEffect(() => {
    if (current === "new" && cases.length && !title && !draft) setCurrent(cases[0].id);
  }, [cases]); // eslint-disable-line react-hooks/exhaustive-deps

  const [usedDraft, setUsedDraft] = useState(false);
  useEffect(() => {
    if (draft && !usedDraft && draft.current === current) {
      setTitle(draft.title);
      setProfile(draft.profile);
      setChallenge(draft.challenge);
      setUsedDraft(true);
      return;
    }
    const c = cases.find((x) => x.id === current);
    setTitle(c?.title ?? "");
    setProfile(c?.profile ?? { ...EMPTY_PROFILE, who: getWho() || EMPTY_PROFILE.who });
    setChallenge(c?.challenge ?? EMPTY_CHALLENGE);
    setStatus(null);
  }, [current, cases]);

  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ current, title, profile, challenge }));
    } catch {
      /* storage full or unavailable */
    }
  }, [current, title, profile, challenge]);

  async function save(asNew = false) {
    setStatus("Saving…");
    try {
      const { id } = await api.saveCase({ id: current === "new" || asNew ? undefined : current, title, profile, challenge });
      onSaved();
      setCurrent(id);
      setWho(profile.who || "organisation");
      const nextStep = "Next: internal resources.";
      setStatus(asNew ? `Saved as a new case. ${nextStep}` : `Saved. ${nextStep}`);
    } catch (e) {
      setStatus((e as Error).message);
    }
  }

  function startNew() {
    setCurrent("new");
    setTitle("");
    setProfile({ ...EMPTY_PROFILE, who: getWho() || EMPTY_PROFILE.who });
    setChallenge(EMPTY_CHALLENGE);
    setStatus(null);
  }

  return (
    <section>
      <p className="eyebrow">Step 1 of 3</p>
      <h1>Building your case</h1>
      <p className="lead">
        Tell Pippa who you are and what you need. Everything after builds on this, and Pippa tailors its advice to you. Come back whenever you
        want to rephrase, and Pippa will readjust accordingly.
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
            <p className="cf-who-line">
              You're building this case as {/^[aeiou]/i.test(SHORT_LABEL[who.key]) ? "an" : "a"} <b>{SHORT_LABEL[who.key].toLowerCase()}</b>.{" "}
              <button type="button" className="linklike" onClick={() => setPickWho(!pickWho)} aria-expanded={pickWho}>
                {pickWho ? "Done" : "Change"}
              </button>
            </p>
            {pickWho && (
              <div className="chips" role="radiogroup" aria-label="Who are you?">
                {PERSONAS.map((p) => (
                  <button
                    type="button"
                    key={p.key}
                    role="radio"
                    aria-checked={who.key === p.key}
                    title={p.blurb}
                    className={"chip" + (who.key === p.key ? " on" : "")}
                    onClick={() => {
                      setProfile({ ...profile, who: p.key, purpose: "", support: "" });
                      setPickWho(false);
                    }}
                  >
                    {SHORT_LABEL[p.key]}
                  </button>
                ))}
              </div>
            )}
            <MultiChips label="What it's for" id="cf-for" options={optionsFor(who.key).forWhat} value={profile.purpose || ""} onChange={(v) => setProfile({ ...profile, purpose: v })} />
            <MultiChips label="Kind of support" id="cf-support" options={optionsFor(who.key).support} value={profile.support || ""} onChange={(v) => setProfile({ ...profile, support: v })} />
            <p className="muted small">Choose as many as apply.</p>
          </div>
        </section>

        <section className="cf-block">
          <h2 className="cf-h">Your case</h2>
          <label className="field">
            <span>Title</span>
            <input className="cf-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={who.examples} />
          </label>
          {formFor(who.key).map((f) => {
            const inChallenge = f.key === "problem" || f.key === "mission";
            const value = inChallenge ? challenge[f.key as "problem" | "mission"] : (profile[f.key as "office" | "abstract"] ?? "");
            return (
              <div className="field" key={f.key}>
                <FieldLabel label={f.label} example={f.key === "abstract" ? who.samples.abstract : who.samples[f.key as "office" | "problem" | "mission"]} />
                <AutoText
                  minRows={f.rows}
                  value={value}
                  placeholder={f.hint}
                  onChange={(v) => (inChallenge ? setChallenge({ ...challenge, [f.key]: v }) : setProfile({ ...profile, [f.key]: v }))}
                />
              </div>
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
              <AutoText minRows={1} value={profile.range || ""} onChange={(v) => setProfile({ ...profile, range: v })} placeholder="What you need, and the least you'd accept" />
            </label>
            <label className="field">
              <span>Already raised</span>
              <AutoText minRows={1} value={profile.raised || ""} onChange={(v) => setProfile({ ...profile, raised: v })} placeholder="Anything already covered" />
            </label>
          </div>
        </section>
      </div>

      <div className="cta-row case-actions">
        <button className="primary" onClick={() => save(false)} disabled={!title.trim()}>
          {current === "new" ? "Save case" : "Save changes"}
        </button>
        {status && <span className="case-status">{status}</span>}
        {current !== "new" && (
          <a className="primary btn-link next-big" href="#/resources">
            Next: Internal resources →
          </a>
        )}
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
    </section>
  );
}
