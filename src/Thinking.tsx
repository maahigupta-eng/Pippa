import { useEffect, useState } from "react";

const STEPS: Record<string, string[]> = {
  clarify: ["Reading your documents", "Checking them against your case", "Working out what's missing"],
  resources: ["Reading your documents", "Checking against your case and need", "Looking for idle or underused capacity", "Checking mission and safeguarding risks", "Writing it up"],
  pursue: ["Reading your case", "Weighing your terms", "Matching routes to your constraints", "Ranking them for you", "Writing it up"],
  search: ["Reading your case", "Searching for open calls", "Checking deadlines and eligibility", "Weighing the fit for you", "Writing it up"],
  rangeq: ["Reading your case", "Reading your internal resources", "Working out what to ask you"],
  range: ["Reading your answers", "Separating what you hold from what you need", "Costing each tier", "Looking for ways it could pay for itself", "Writing it up"],
  funder: ["Reading the funder's or investor's materials", "Checking eligibility", "Scoring material and symbolic fit", "Working out what you can offer them", "Writing it up"],
};

// A small, gentle pause for the person watching the box.
const CALM = [
  "While you wait…",
  "Breathe in slowly…",
  "…and let it out.",
  "Unclench your jaw.",
  "Drop your shoulders.",
  "Look at something far away for a moment.",
  "Blink. Slowly.",
  "Sit back. Pippa's got this.",
  "You just did all of that, didn't you.",
];

function Calm() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1 >= CALM.length ? 1 : n + 1)), 4500);
    return () => clearInterval(t);
  }, []);
  return (
    <p className="calm" aria-hidden="true" key={i}>
      {CALM[i]}
    </p>
  );
}

/** Shown while Pippa is working: a spinner, the current stage, and elapsed time. */
export default function Thinking({ kind }: { kind: "clarify" | "resources" | "funder" | "search" | "pursue" | "range" | "rangeq" }) {
  const steps = STEPS[kind];
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  // Move through the stages at a steady pace, then hold on the last one.
  const index = Math.min(steps.length - 1, Math.floor(seconds / (kind === "clarify" || kind === "rangeq" ? 6 : kind === "search" ? 14 : 10)));

  return (
    <>
    <div className="thinking" role="status" aria-live="polite">
      <div className="thinking-head">
        <span className="spinner" aria-hidden="true" />
        <strong>{steps[index]}…</strong>
        <span className="muted small">{seconds}s</span>
      </div>
      <ol className="thinking-steps">
        {steps.map((s, i) => (
          <li key={s} className={i < index ? "done" : i === index ? "now" : ""}>
            {s}
          </li>
        ))}
      </ol>
      <p className="muted small">
        {kind === "clarify" || kind === "rangeq" ? "Usually 15 to 40 seconds." : kind === "search" ? "Live search takes one to three minutes." : "Usually 30 to 90 seconds. Long documents take longer."} You can keep this tab open
        and come back.
      </p>
    </div>
    <Calm />
    </>
  );
}
