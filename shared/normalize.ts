// Make AI output safe to display, whatever shape it came back in.
// Used by the Worker (before saving) and by the page (for older saved runs).
import type { ClarifyResult, Fit, FunderResult, Level, Opportunity, PursueResult, ResourcesResult, SearchResult, Verdict } from "./types";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

const PARAM = /<parameter name="([^"]*)">([\s\S]*?)(?=<parameter name=|<\/parameter>|$)/g;
/** Some replies leak tool markup into text, e.g. '<parameter name="route">Hold for now'. Strip it. */
const clean = (s: string): string =>
  s
    .replace(/<\/?parameter[^>]*>/g, " ")
    .replace(/<\/?(antml:)?(invoke|function_calls)[^>]*>/g, " ")
    .replace(/<\/?(item|point|li|step|entry|bullet)>/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
/** Turn leaked markup into an object: { route: "...", why: "..." }. */
function fromMarkup(s: string): Obj | null {
  if (!s.includes("<parameter")) return null;
  const out: Obj = {};
  for (const m of s.matchAll(PARAM)) out[m[1]] = clean(m[2]);
  return Object.keys(out).length ? out : null;
}
const asObj = (v: unknown): Obj | null => (isObj(v) ? v : typeof v === "string" ? fromMarkup(v) : null);
const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? clean(v) || fallback : typeof v === "number" ? String(v) : fallback);
/** Some replies pack a list into one string: "<item>A</item> <item>B</item>", or a JSON array. Split it. */
const TAGGED = /<(item|point|li|step|entry|bullet)>([\s\S]*?)<\/\1>/gi;
function splitPacked(s: string): string[] {
  const tagged = [...s.matchAll(TAGGED)].map((m) => str(m[2])).filter(Boolean);
  if (tagged.length) return tagged;
  const t = s.trim();
  if (t.startsWith("[") && t.endsWith("]")) {
    try {
      const arr = JSON.parse(t);
      if (Array.isArray(arr)) return arr.map((x) => str(x)).filter(Boolean);
    } catch {
      /* not JSON */
    }
  }
  return [str(s)].filter(Boolean);
}
const list = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.flatMap((x) => (typeof x === "string" ? splitPacked(x) : isObj(x) ? [Object.values(x).map((y) => str(y)).filter(Boolean).join(": ")] : [str(x)])).filter(Boolean)
    : typeof v === "string" && v
      ? splitPacked(v)
      : [];
const level = (v: unknown, fallback: Level = "medium"): Level => {
  const s = str(v).toLowerCase();
  return s === "low" || s === "medium" || s === "high" ? s : fallback;
};
const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : parseFloat(str(v));
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0;
};

const amount = (v: unknown): number => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
};

/** If the model wrapped its answer, e.g. { "funder_check": { ... } }, unwrap it. */
function unwrap(raw: unknown, marker: string): Obj {
  if (!isObj(raw)) return {};
  if (marker in raw) return raw;
  for (const v of Object.values(raw)) if (isObj(v) && marker in v) return v;
  return raw;
}

const VERDICTS: Verdict[] = ["Pursue", "Pursue narrowly", "Hold", "Don't pursue"];
function verdict(v: unknown): Verdict {
  const s = str(v).toLowerCase().replace(/[’`]/g, "'");
  if (s.includes("narrow")) return "Pursue narrowly";
  if (s.includes("don't") || s.includes("do not") || s.includes("not pursue")) return "Don't pursue";
  if (s.includes("hold")) return "Hold";
  if (s.includes("pursue")) return "Pursue";
  return VERDICTS.includes(v as Verdict) ? (v as Verdict) : "Hold";
}

function score(v: unknown, flatScore?: unknown, flatReason?: unknown) {
  if (flatScore !== undefined) return { score: num(flatScore), reason: str(flatReason) };
  const o = asObj(v);
  if (o) return { score: num(o.score ?? o.value), reason: str(o.reason ?? o.why ?? o.note) };
  return { score: num(v), reason: "" };
}

function step(r: Obj) {
  if (r.next_action !== undefined) return { action: str(r.next_action), owner: str(r.next_owner, "You"), within: str(r.next_within, "the next few weeks") };
  const o = asObj(r.next_step);
  if (o) return { action: str(o.action ?? o.step), owner: str(o.owner ?? o.who, "You"), within: str(o.within ?? o.when ?? o.timeframe, "the next few weeks") };
  return { action: str(r.next_step), owner: "You", within: "the next few weeks" };
}

export function normalizeFunder(raw: unknown): FunderResult {
  const r = unwrap(raw, "verdict");
  const s = asObj(r.scores) ?? {};
  const route = r.route !== undefined ? { route: r.route, why: r.route_why } : (asObj(r.route_in) ?? { route: str(r.route_in), why: "" });
  return {
    funder_name: str(r.funder_name, "Funder"),
    verdict: verdict(r.verdict),
    confidence: level(r.confidence),
    would_change_if: str(r.would_change_if),
    summary: str(r.summary),
    scores: {
      material: score(s.material ?? r.material_fit, r.material_score, r.material_reason),
      symbolic: score(s.symbolic ?? r.symbolic_fit, r.symbolic_score, r.symbolic_reason),
      drift: score(s.drift ?? r.drift_risk, r.drift_score, r.drift_reason),
    },
    hard_checks: (Array.isArray(r.hard_checks) ? r.hard_checks : []).filter(isObj).map((c) => {
      const st = str(c.status).toLowerCase();
      return { check: str(c.check ?? c.name), status: st === "pass" || st === "fail" ? st : "unclear", note: str(c.note ?? c.detail) } as FunderResult["hard_checks"][number];
    }),
    what_funder_gets: list(r.what_funder_gets),
    route_in: { route: str(route.route), why: str(route.why) },
    positioning: list(r.positioning),
    internal_leverage: list(r.internal_leverage),
    unverified: list(r.unverified),
    next_step: step(r),
    questions_they_will_ask: list(r.questions_they_will_ask),
    systems_change: str(r.systems_change),
  };
}

export function normalizeResources(raw: unknown): ResourcesResult {
  const r = unwrap(raw, "opportunities");
  const TYPES = ["human", "material", "project", "saving"];
  return {
    document_type: str(r.document_type, "Your documents"),
    document_summary: str(r.document_summary),
    headline: str(r.headline),
    opportunities: (Array.isArray(r.opportunities) ? r.opportunities : []).filter(isObj).map((o) => {
      const t = str(o.type).toLowerCase();
      return {
        title: str(o.title),
        source: str(o.source),
        type: (TYPES.includes(t) ? t : "material") as Opportunity["type"],
        how: str(o.how),
        mission_risk: level(o.mission_risk),
        effort: level(o.effort),
        confidence: level(o.confidence),
        approval: str(o.approval),
      };
    }),
    top: (Array.isArray(r.top) ? r.top : []).filter(isObj).map((t) => ({
      title: str(t.title),
      asset: str(t.asset),
      model: str(t.model),
      who_pays: str(t.who_pays),
      impact: str(t.impact),
      first_step: str(t.first_step),
      approver: str(t.approver),
    })),
    leverage: list(r.leverage),
    cautions: list(r.cautions),
    unverified: list(r.unverified),
    next_step: step(r),
    look_elsewhere: (Array.isArray(r.look_elsewhere) ? r.look_elsewhere : []).filter(isObj).map((x) => {
      const t = str(x.type).toLowerCase();
      return { type: (TYPES.includes(t) ? t : "human") as Opportunity["type"], where: str(x.where) };
    }).filter((x) => x.where),
    propositions: (Array.isArray(r.propositions) ? r.propositions : []).filter(isObj).map((x) => {
      const t = str(x.type).toLowerCase();
      return { title: str(x.title), pitch: str(x.pitch), uses: str(x.uses), earns: str(x.earns), type: (TYPES.includes(t) ? t : "project") as Opportunity["type"] };
    }).filter((x) => x.title),
    range: isObj(r.range) ? { minimum: str(r.range.minimum), target: str(r.range.target), stretch: str(r.range.stretch) } : undefined,
    bridge:
      isObj(r.bridge) && amount(r.bridge.target) > 0
        ? {
            currency: str(r.bridge.currency, "USD"),
            minimum: amount(r.bridge.minimum),
            target: amount(r.bridge.target),
            stretch: amount(r.bridge.stretch),
            hold_value: Math.max(0, amount(r.bridge.hold_value)),
            hold: list(r.bridge.hold).slice(0, 4),
            need: list(r.bridge.need).slice(0, 4),
          }
        : undefined,
    ideas: (Array.isArray(r.ideas) ? r.ideas : []).filter(isObj).map((x) => {
      const t = str(x.type).toLowerCase();
      return { type: (TYPES.includes(t) ? t : "material") as Opportunity["type"], idea: str(x.idea) };
    }).filter((x) => x.idea),
  };
}

export function normalizeClarify(raw: unknown): ClarifyResult {
  const r = unwrap(raw, "questions");
  return {
    doc_check: (Array.isArray(r.doc_check) ? r.doc_check : []).filter(isObj).map((d) => ({ name: str(d.name, "Document"), looks_like: str(d.looks_like) })),
    questions: (Array.isArray(r.questions) ? r.questions : [])
      .map((q, i) => (isObj(q) ? { id: str(q.id, `q${i + 1}`), question: str(q.question), why: str(q.why) } : { id: `q${i + 1}`, question: str(q), why: "" }))
      .filter((q) => q.question)
      .slice(0, 4),
    ready: r.ready === true,
    safeguarding_flag: str(r.safeguarding_flag),
  };
}

const FITS: Fit[] = ["strong", "good", "stretch"];
const safeUrl = (v: unknown): string => {
  const u = str(v);
  return /^https?:\/\//i.test(u) ? u : "";
};

export function normalizeSearch(raw: unknown, sources: { title: string; url: string }[] = [], searchedOn = ""): SearchResult {
  const r = unwrap(raw, "leads");
  const leads = (Array.isArray(r.leads) ? r.leads : [])
    .map((x) => asObj(x))
    .filter((x): x is Obj => !!x)
    .map((l) => {
      const fit = str(l.fit).toLowerCase() as Fit;
      return {
        title: str(l.title, "Untitled call"),
        funder: str(l.funder, "Not stated"),
        url: safeUrl(l.url),
        deadline: str(l.deadline, "Not stated"),
        amount: str(l.amount, "Not stated"),
        eligibility: str(l.eligibility),
        fit: FITS.includes(fit) ? fit : "good",
        why_fit: str(l.why_fit),
        angle: str(l.angle),
        check_first: str(l.check_first),
      };
    })
    .slice(0, 8);
  return {
    summary: str(r.summary),
    leads,
    where_else: list(r.where_else).slice(0, 4),
    next_step: step(r),
    searched_on: searchedOn,
    sources: sources.filter((s) => /^https?:\/\//.test(s.url)).slice(0, 20),
  };
}

export function normalizePursue(raw: unknown): PursueResult {
  const r = unwrap(raw, "options");
  const options = (Array.isArray(r.options) ? r.options : [])
    .map((x) => asObj(x))
    .filter((x): x is Obj => !!x)
    .map((o) => {
      const fit = str(o.fit).toLowerCase() as Fit;
      return {
        route: str(o.route, "Untitled route"),
        named: o.named === true || (o.named !== false && !!str(o.url)),
        url: /^https?:\/\//.test(str(o.url)) ? str(o.url) : "",
        deadline: str(o.deadline),
        amount: str(o.amount),
        funder: str(o.funder),
        funder_type: str(o.funder_type),
        instrument: str(o.instrument),
        score: typeof o.score === "number" ? Math.max(0, Math.min(100, Math.round(o.score))) : fit === "strong" ? 80 : fit === "stretch" ? 45 : 65,
        fit: FITS.includes(fit) ? fit : "good",
        why: str(o.why),
        criteria: list(o.criteria).slice(0, 5),
        form: str(o.form),
        ask: str(o.ask),
        watch_out: str(o.watch_out),
      };
    })
    .slice(0, 6);
  return { summary: str(r.summary), options, locked_count: 0, next_step: step(r) };
}

/** Free accounts see the first two options in full; the rest keep only their title. */
export function redactPursue(r: PursueResult, online: boolean, open = 2): PursueResult {
  if (online) return { ...r, locked_count: 0 };
  const options = r.options.map((o, i) =>
    i < open ? o : { route: o.route, named: o.named, fit: o.fit, funder_type: o.funder_type, instrument: o.instrument, score: o.score, why: "", criteria: [], form: "", ask: "", watch_out: "", locked: true },
  );
  return { ...r, options, locked_count: Math.max(0, r.options.length - open) };
}
