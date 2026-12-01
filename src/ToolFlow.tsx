import { DEMO_AMOUNT, DEMO_PURPOSE, DEMO_TITLE, demoAnswer } from "../shared/demo";
import { useEffect, useState } from "react";
import { getLast, setLast } from "./session";
import { persona } from "../shared/personas";
import { getWho } from "./session";
import type { AnalyzeRequest, Answer, CaseRecord, ClarifyResult, FileRole, FunderResult, Need, ResourcesResult, Tool, UploadedFile } from "../shared/types";
import { api } from "./api";
import AutoText from "./AutoText";
import QuestionFlow from "./QuestionFlow";
import CaseSoFar from "./CaseSoFar";
import { normalizeClarify } from "../shared/normalize";
import Thinking from "./Thinking";
import { ACCEPT, MAX_TOTAL_MB, readFile, totalSizeMB } from "./files";
import { ResultView } from "./Results";

const FORMS = ["Grant", "In-kind", "Corporate partnership", "Loan", "Recoverable grant", "Investment", "Angel investment", "Matching funds"];

const COPY: Record<Tool, { title: string; lead: string; needHint: string; slots: { role: FileRole; label: string; hint: string[] }[] }> = {
  resources: {
    title: "Internal resources",
    lead: "Look inward first. Pippa reads what you already hold for capacity that could fund the work, cut the external ask, or count as co-financing.",
    needHint: "What you're trying to fund or launch, and what would solve it: cash, space, equipment, staff time, a revenue stream.",
    slots: [
      {
        role: "internal",
        label: "Information on what you hold",
        hint: ["Asset registers (buildings, vehicles, equipment, land)", "Budgets with line items", "Programme reports (activities, capacity, reach)", "Raw exports are fine. Remove names of children, families and staff first."],
      },
    ],
  },
  funder: {
    title: "Funder and investor check",
    lead: "Is this funder or investor worth your time? Pippa scores the fit against what you need, checks eligibility, names the best route in, and says what you can offer them.",
    needHint: "What you're raising for (a programme, a gap, a specific cost) and roughly how much.",
    slots: [
      {
        role: "funder",
        label: "The funder's or investor's materials",
        hint: ["Mission and focus areas", "Past grantees: the best signal of what they really fund", "Geographies, grant sizes, eligibility, deadlines", "Annual reports, calls for proposals, US 990 filings"],
      },
      {
        role: "org",
        label: "Extra material on your side (optional)",
        hint: ["Anything your case doesn't cover: a concept note, a programme summary, results data"],
      },
    ],
  },
};

const DEMO_FILES: Partial<Record<FileRole, { url: string; name: string }>> = {
  internal: { url: "/demo/fixed-asset-register-2025.xlsx", name: "Fixed asset register 2025.xlsx" },
  funder: { url: "/demo/harbourline-call-2027.pdf", name: "Harbourline Foundation 2027 call.pdf" },
};

type Step = "input" | "asking" | "questions" | "running" | "result";

export default function ToolFlow({ tool, cases }: { tool: Tool; cases: CaseRecord[] }) {
  const copy = COPY[tool];
  // The form survives moving between pages in the same session.
  const key = `pippa.form.${tool}`;
  const saved = (() => {
    try {
      return JSON.parse(sessionStorage.getItem(key) || "null") as { caseId: string; need: Need; files: UploadedFile[]; pasted: Partial<Record<FileRole, string>> } | null;
    } catch {
      return null;
    }
  })();
  const [caseId, setCaseId] = useState<string>(saved?.caseId ?? cases[0]?.id ?? "none");
  const [need, setNeed] = useState<Need>(saved?.need ?? { purpose: "", amount: "", forms: [], notes: "" });
  const [files, setFiles] = useState<UploadedFile[]>(saved?.files ?? []);
  const [pasted, setPasted] = useState<Partial<Record<FileRole, string>>>(saved?.pasted ?? {});
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify({ caseId, need, files, pasted }));
    } catch {
      try {
        sessionStorage.setItem(key, JSON.stringify({ caseId, need, files: [], pasted }));
      } catch {
        /* storage unavailable */
      }
    }
  }, [key, caseId, need, files, pasted]);
  const [clarify, setClarify] = useState<ClarifyResult | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ id: string; output: FunderResult | ResourcesResult } | null>(() => getLast(tool));
  const [step, setStep] = useState<Step>(() => (getLast(tool) ? "result" : "input"));
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);

  const effectiveCase = caseId === "none" ? undefined : caseId || cases[0]?.id || undefined;
  const isDemo = cases.find((c) => c.id === effectiveCase)?.title === DEMO_TITLE;
  useEffect(() => {
    if (isDemo && tool === "resources" && !need.purpose) setNeed((n) => ({ ...n, purpose: DEMO_PURPOSE, amount: n.amount || DEMO_AMOUNT }));
  }, [isDemo]); // eslint-disable-line react-hooks/exhaustive-deps
  const who = persona(cases.find((c) => c.id === effectiveCase)?.profile.who ?? getWho() ?? undefined);

  const [extra, setExtra] = useState<{ id: string; question: string; why: string }[]>([]);
  const request = (withAnswers?: Answer[]): AnalyzeRequest => ({ tool, caseId: effectiveCase, need, files, pasted, answers: withAnswers });

  async function addDemoFile(role: FileRole) {
    const d = DEMO_FILES[role];
    if (!d) return;
    setReading(true);
    try {
      const blob = await (await fetch(d.url)).blob();
      const f = await readFile(new File([blob], d.name, { type: blob.type }), role);
      setFiles((cur) => [...cur, f]);
    } catch {
      setError("Couldn't load the demo file.");
    } finally {
      setReading(false);
    }
  }

  async function addFiles(list: FileList | null, role: FileRole) {
    if (!list?.length) return;
    setError(null);
    setReading(true);
    try {
      const next = [...files];
      for (const f of Array.from(list)) next.push(await readFile(f, role));
      if (totalSizeMB(next) > MAX_TOTAL_MB) throw new Error(`Total upload is over ${MAX_TOTAL_MB} MB. Remove a file or paste key sections.`);
      setFiles(next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setReading(false);
    }
  }

  async function start() {
    setError(null);
    setStep("asking");
    try {
      // For internal resources, Pippa also asks a few "thinking bigger" questions about the case.
      const extraP =
        tool === "resources" && effectiveCase ? api.rangeQuestions(effectiveCase).then((x) => x.questions.map((q) => ({ id: q.id, question: q.question, why: q.why }))).catch(() => []) : Promise.resolve([]);
      const [c, more] = await Promise.all([api.clarify(request()).then(normalizeClarify), extraP]);
      setClarify(c);
      setExtra(more);
      if (c.questions.length === 0 && more.length === 0) return run([]);
      setStep("questions");
    } catch (e) {
      setError((e as Error).message);
      setStep("input");
    }
  }

  async function run(ans: Answer[]) {
    setError(null);
    setStep("running");
    try {
      const r = await api.analyze(request(ans));
      setResult(r);
      setLast(tool, r);
      setStep("result");
      window.scrollTo(0, 0);
    } catch (e) {
      setError((e as Error).message);
      setStep(clarify?.questions.length ? "questions" : "input");
    }
  }

  const hasMaterial = files.length > 0 || Object.values(pasted).some((t) => (t || "").trim());
  const canStart = need.purpose.trim() && hasMaterial && !reading;

  if (step === "result" && result) {
    return (
      <section>
        <div className="cta-row no-print">
          <button onClick={() => window.print()}>Print or save as PDF</button>
          <button
            onClick={() => {
              setResult(null);
              setLast(tool, null);
              setClarify(null);
              setAnswers({});
              setStep("input");
            }}
          >
            Run another
          </button>
          <a href="#/saved">Saved analyses</a>
        </div>
        <ResultView tool={tool} output={result.output} runId={result.id} />
      </section>
    );
  }

  return (
    <section>
      <p className="eyebrow">{tool === "resources" ? "Step 2 of 3" : "Step 3 of 3"}</p>
      <h1>{copy.title}</h1>
      <p className="lead">{copy.lead}</p>
      {step === "input" && tool === "resources" && cases.find((c) => c.id === effectiveCase) && <CaseSoFar kase={cases.find((c) => c.id === effectiveCase)!} compact />}
      {error && <div className="notice error">{error}</div>}

      {step === "input" || step === "asking" ? (
        <fieldset disabled={step === "asking"}>
          {cases.length > 0 ? (
            <label className="field inline">
              <span>Your case</span>
              <select value={effectiveCase ?? "none"} onChange={(e) => setCaseId(e.target.value)}>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
                <option value="none">No case, just this analysis</option>
              </select>
            </label>
          ) : (
            <div className="notice">
              No case yet. Pippa works without one, but the read is much sharper with it. <a href="#/case">Start with step 1: Building your case</a>.
            </div>
          )}

          <h2>What do you need right now?</h2>
          <label className="field">
            <span>Purpose</span>
            <AutoText minRows={3} value={need.purpose} placeholder={copy.needHint} onChange={(v) => setNeed({ ...need, purpose: v })} />
          </label>
          <label className="field">
            <span>Amount or range</span>
            <AutoText value={need.amount} placeholder={who.amountHint} onChange={(v) => setNeed({ ...need, amount: v })} />
          </label>
          <div className="field">
            <span>Support you can accept</span>
            <div className="chips">
              {FORMS.map((f) => (
                <label key={f} className={`chip ${need.forms.includes(f) ? "on" : ""}`}>
                  <input
                    type="checkbox"
                    checked={need.forms.includes(f)}
                    onChange={(e) => setNeed({ ...need, forms: e.target.checked ? [...need.forms, f] : need.forms.filter((x) => x !== f) })}
                  />
                  {f}
                </label>
              ))}
            </div>
          </div>
          <label className="field">
            <span>Anything else Pippa should know (optional)</span>
            <AutoText value={need.notes} placeholder="Constraints, timeline, what's off the table" onChange={(v) => setNeed({ ...need, notes: v })} />
          </label>

          {copy.slots.map((slot) => (
            <div key={slot.role}>
              <h2>{slot.label}</h2>
              <ul className="hint">
                {(slot.role === "internal" ? who.internalHint : slot.hint).map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
              <label className="drop">
                <input type="file" multiple accept={ACCEPT} onChange={(e) => addFiles(e.target.files, slot.role)} />
                <span>{reading ? "Reading…" : "Choose files: PDF, Word, Excel, CSV, text or photos of pages"}</span>
              </label>
              {isDemo && DEMO_FILES[slot.role] && !files.some((f) => f.name === DEMO_FILES[slot.role]!.name) && (
                <button type="button" className="linkish demo-file" onClick={() => addDemoFile(slot.role)}>
                  Use the demo file: {DEMO_FILES[slot.role]!.name}
                </button>
              )}
              <ul className="filelist">
                {files
                  .map((f, i) => ({ f, i }))
                  .filter(({ f }) => f.role === slot.role)
                  .map(({ f, i }) => (
                    <li key={i}>
                      {f.name}
                      <button className="link" onClick={() => setFiles(files.filter((_, j) => j !== i))}>
                        Remove
                      </button>
                    </li>
                  ))}
              </ul>
              <label className="field">
                <span>Or paste text</span>
                <AutoText minRows={4} value={pasted[slot.role] ?? ""} onChange={(v) => setPasted({ ...pasted, [slot.role]: v })} />
              </label>
            </div>
          ))}

          {step === "asking" ? (
            <Thinking kind="clarify" />
          ) : (
            <div className="cta-row">
              <button className="primary" onClick={start} disabled={!canStart}>
                Continue
              </button>
              {!need.purpose.trim() && <span className="muted">Say what you need first.</span>}
            </div>
          )}
        </fieldset>
      ) : null}

      {step === "questions" && clarify && (
        <QuestionFlow
          title="Pippa has a few questions"
          intro={clarify.safeguarding_flag || `Pippa has read ${clarify.doc_check.length === 1 ? "your information" : `${clarify.doc_check.length} files`}. Answer what you can; skip the rest.`}
          questions={[...clarify.questions.slice(0, extra.length ? 2 : 3), ...extra].slice(0, 3)}
          finishLabel="Run the analysis"
          prefill={isDemo ? (q) => demoAnswer(q.question, q.example, q.why) : undefined}
          onClose={() => setStep("input")}
          onFinish={(ans) =>
            run([...clarify.questions, ...extra].filter((q) => ans[q.id] !== undefined).map((q) => ({ id: q.id, question: q.question, answer: ans[q.id] ?? "" })))
          }
        />
      )}

      {step === "running" && <Thinking kind={tool} />}
      {step === "running" && cases.find((c) => c.id === effectiveCase) && (
        <div className="wait-case">
          <CaseSoFar kase={cases.find((c) => c.id === effectiveCase)!} withInternal={tool !== "resources"} waiting />
        </div>
      )}
    </section>
  );
}
