// "Your case so far": the picture Pippa is building, shown after each step and grown at the next.
import { useEffect, useState } from "react";
import type { CaseRecord, ResourcesResult } from "../shared/types";
import { normalizeResources } from "../shared/normalize";
import { SHORT_LABEL, type PersonaKey } from "../shared/personas";
import { api } from "./api";

const first = (t: string, n = 140) => {
  const s = (t || "").trim().split(/(?<=[.!?])\s/)[0] || "";
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
};
const TYPE_NAME: Record<string, string> = { human: "Human", material: "Material", project: "Project", saving: "Saving" };

export default function CaseSoFar({ kase, withInternal = false, compact = false, waiting = false }: { kase: CaseRecord; withInternal?: boolean; compact?: boolean; waiting?: boolean }) {
  const [res, setRes] = useState<ResourcesResult | null>(null);
  useEffect(() => {
    if (!withInternal) return;
    let live = true;
    api
      .runs()
      .then((rs) => rs.find((r) => r.tool === "resources" && r.case_id === kase.id))
      .then((r) => (r ? api.run(r.id) : null))
      .then((r) => live && r?.output && setRes(normalizeResources(r.output as ResourcesResult)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [kase.id, withInternal]);

  const c = kase.challenge;
  const stake = (c.stakeholders || "")
    .split(/[;,]\s*/)
    .map((x) => x.trim())
    .filter((x) => x && x.length < 60)
    .slice(0, 6);
  const counts = res ? Object.entries(res.opportunities.reduce<Record<string, number>>((m, o) => ({ ...m, [o.type]: (m[o.type] || 0) + 1 }), {})) : [];

  return (
    <section className={"sofar" + (compact ? " compact" : "")} aria-label="Your case so far">
      <div className="sofar-head">
        <p className="eyebrow">{waiting ? "While you wait: the case Pippa has built" : "Your case so far"}</p>
        {!waiting && (
          <a href="#/case" className="sofar-edit">
            Edit
          </a>
        )}
      </div>
      <h2 className="sofar-title">{kase.title}</h2>
      {waiting && (c.stakeholders || c.value) && (
        <p className="sofar-said">
          From your problem and mission, Pippa identified {c.value ? "the value proposition" : ""}
          {c.value && c.stakeholders ? " and " : ""}
          {c.stakeholders ? "who is involved" : ""}.{withInternal ? " It is now weighing these against what you hold." : " Next it adds what you hold."}
        </p>
      )}
      <p className="sofar-who">{SHORT_LABEL[(kase.profile.who || "organisation") as PersonaKey]}</p>
      <dl className="sofar-grid">
        {c.problem && (
          <div>
            <dt>Problem</dt>
            <dd>{first(c.problem)}</dd>
          </div>
        )}
        {c.mission && (
          <div>
            <dt>Mission</dt>
            <dd>{first(c.mission)}</dd>
          </div>
        )}
        {!compact && c.value && (
          <div>
            <dt>Value, as Pippa reads it</dt>
            <dd>{first(c.value)}</dd>
          </div>
        )}
        {kase.profile.range && (
          <div>
            <dt>Range</dt>
            <dd>{first(kase.profile.range, 90)}</dd>
          </div>
        )}
      </dl>
      {!compact && stake.length > 0 && (
        <>
        <p className="sofar-chips-t">Who is involved, as Pippa reads it</p>
        <ul className="sofar-chips" aria-label="Stakeholders">
          {stake.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        </>
      )}
      {res && (
        <div className="sofar-internal">
          <p className="sofar-k">From Internal resources</p>
          <p className="sofar-line">{res.headline}</p>
          <p className="sofar-counts">
            {counts.map(([t, n]) => (
              <span key={t}>
                {TYPE_NAME[t] || t} <b>{n}</b>
              </span>
            ))}
          </p>
          {(res.propositions || []).length > 0 && (
            <ol className="sofar-ideas">
              {(res.propositions || []).map((p, i) => (
                <li key={i}>{p.title}</li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
