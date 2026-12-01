// Pippa's follow-up questions: at most three, one at a time, in a window over the page.
import { useState } from "react";
import AutoText from "./AutoText";

export type FlowQuestion = { id: string; question: string; why?: string; example?: string };

export default function QuestionFlow({
  title,
  intro,
  questions,
  finishLabel,
  onFinish,
  onClose,
  prefill,
}: {
  title: string;
  intro?: string;
  questions: FlowQuestion[];
  finishLabel: string;
  onFinish: (answers: Record<string, string>) => void;
  onClose: () => void;
  /** Pre-filled answers, for the demo case. */
  prefill?: (q: FlowQuestion) => string;
}) {
  const qs = questions.slice(0, 3);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>(() => (prefill ? Object.fromEntries(qs.map((q) => [q.id, prefill(q)])) : {}));
  const q = qs[i];
  const last = i === qs.length - 1;
  const next = () => (last ? onFinish(answers) : setI(i + 1));

  if (!q) return null;
  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="qf-title">
      <div className="modal qflow">
        <div className="qflow-top">
          <p className="eyebrow" id="qf-title">
            {title}
          </p>
          <button type="button" className="qflow-x" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        {i === 0 && intro && <p className="qflow-intro">{intro}</p>}
        <div className="qflow-bar" aria-hidden="true">
          {qs.map((_, k) => (
            <span key={k} className={k <= i ? "on" : ""} />
          ))}
        </div>
        <div className="qflow-step" key={q.id}>
          <p className="qflow-n">
            Question {i + 1} of {qs.length}
          </p>
          <h2 className="qflow-q">{q.question}</h2>
          {q.why && <p className="qflow-why">{q.why}</p>}
          <AutoText
            minRows={3}
            value={answers[q.id] ?? ""}
            placeholder={q.example ? `For example: ${q.example}` : "A sentence or two is plenty."}
            onChange={(v) => setAnswers({ ...answers, [q.id]: v })}
          />
        </div>
        <div className="qflow-actions">
          {i > 0 ? (
            <button type="button" className="link" onClick={() => setI(i - 1)}>
              ← Back
            </button>
          ) : (
            <span />
          )}
          <div className="qflow-right">
            <button type="button" className="link" onClick={next}>
              Skip
            </button>
            <button type="button" className="primary" onClick={next}>
              {last ? finishLabel : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
