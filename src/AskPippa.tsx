import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Tool } from "../shared/types";
import { api } from "./api";

type Msg = { role: "user" | "assistant"; content: string; followups?: string[] };

const SUGGESTIONS: Record<Tool | "search" | "pursue" | "range", string[]> = {
  range: ["How do I justify the stretch amount to a funder?", "Which costs could a partner cover in kind?", "How would I explain the tiers in a concept note?", "What if I only get the minimum?"],
  pursue: ["Which route should I start with?", "How do I find funders that pass these tests?", "How should I pitch the top route?", "What would make the stretch options realistic?"],
  search: [
    "Which of these should I apply to first?",
    "How should I tailor my pitch for the top lead?",
    "What would make me more competitive?",
    "Draft an outline of what to say in the opening paragraph",
  ],
  resources: [
    "Which of the top ideas is easiest to start?",
    "Who would pay for the top idea, and how much?",
    "How could this become self-financing?",
    "What should I do first?",
  ],
  funder: [
    "Explain this recommendation in simpler words",
    "What would make this a better fit?",
    "Give me three lines for my first email to them",
    "What should I prepare before applying?",
  ],
};

/** Very small formatter: paragraphs, bullet lists and **bold**. */
function Formatted({ text }: { text: string }) {
  const bold = (s: string): ReactNode[] =>
    s.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part));
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={`l${blocks.length}`}>
          {list.map((l, i) => (
            <li key={i}>{bold(l)}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const m = line.match(/^([-*•]|\d+[.)])\s+(.*)$/);
    if (m) list.push(m[2]);
    else {
      flush();
      if (line) blocks.push(<p key={`p${blocks.length}`}>{bold(line)}</p>);
    }
  }
  flush();
  return <>{blocks}</>;
}

export default function AskPippa({ runId, tool }: { runId: string; tool: Tool | "search" | "pursue" | "range" }) {
  const [open, setOpen] = useState(false);
  const [big, setBig] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, busy]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: q }];
    setMsgs(next);
    setDraft("");
    setBusy(true);
    setError(null);
    try {
      const { answer, followups } = await api.ask(
        runId,
        next.map(({ role, content }) => ({ role, content })),
      );
      setMsgs([...next, { role: "assistant", content: answer, followups }]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Buttons elsewhere on the page ("Ask Pippa about this idea") open the chat with a question.
  const sendRef = useRef(send);
  sendRef.current = send;
  useEffect(() => {
    const on = (e: Event) => {
      setOpen(true);
      void sendRef.current(String((e as CustomEvent).detail || ""));
    };
    window.addEventListener("pippa-ask", on);
    return () => window.removeEventListener("pippa-ask", on);
  }, []);

  if (!open) {
    return (
      <button className="ask-fab no-print" onClick={() => setOpen(true)}>
        <span className="mark small">P</span> Ask Pippa
        {msgs.length > 0 && <span className="ask-badge">{msgs.filter((m) => m.role === "assistant").length}</span>}
      </button>
    );
  }

  return (
    <>
    {big && <div className="ask-scrim no-print" onClick={() => setBig(false)} />}
    <aside className={`ask-panel no-print ${big ? "big" : ""}`} aria-label="Ask Pippa about this analysis">
      <header className="ask-head">
        <div>
          <strong>Ask Pippa</strong>
          <p>About this analysis. Pippa can see the result and what you told it, not your original files.</p>
        </div>
        <div className="ask-controls">
          <button className="ask-ctl" onClick={() => setOpen(false)} aria-label="Minimise" title="Minimise (keeps the conversation)">
            –
          </button>
          <button className="ask-ctl" onClick={() => setBig(!big)} aria-label={big ? "Make smaller" : "Make bigger"} title={big ? "Make smaller" : "Make bigger"}>
            {big ? "⤡" : "⤢"}
          </button>
          <button
            className="ask-ctl"
            onClick={() => {
              if (msgs.length === 0 || confirm("Close and clear this conversation?")) {
                setMsgs([]);
                setBig(false);
                setOpen(false);
              }
            }}
            aria-label="Close and clear"
            title="Close and clear"
          >
            ✕
          </button>
        </div>
      </header>

      <div className="ask-body">
        {msgs.length === 0 && (
          <div className="ask-suggest">
            <p className="muted small">Try one of these, or type your own question:</p>
            {SUGGESTIONS[tool].map((s) => (
              <button key={s} className="suggest" onClick={() => send(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`bubble-wrap ${m.role}`}>
            <div className={`bubble ${m.role}`}>{m.role === "assistant" ? <Formatted text={m.content} /> : m.content}</div>
            {m.role === "assistant" && i === msgs.length - 1 && !busy && m.followups && m.followups.length > 0 && (
              <div className="followups">
                {m.followups.map((f) => (
                  <button key={f} className="suggest small" onClick={() => send(f)}>
                    {f}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div className="bubble assistant typing" aria-label="Pippa is typing">
            <span />
            <span />
            <span />
          </div>
        )}
        {error && <div className="notice error small">{error}</div>}
        <div ref={endRef} />
      </div>

      <form
        className="ask-form"
        onSubmit={(e) => {
          e.preventDefault();
          send(draft);
        }}
      >
        <textarea
          ref={inputRef}
          rows={2}
          value={draft}
          placeholder="Ask a question…"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(draft);
            }
          }}
        />
        <button className="primary" type="submit" disabled={!draft.trim() || busy}>
          Send
        </button>
      </form>
    </aside>
    </>
  );
}
