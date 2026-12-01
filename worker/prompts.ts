import { persona } from "../shared/personas";
import playbook from "./playbook.md";
import type { AnalyzeRequest, CaseRecord, Tool } from "../shared/types";

/** The user's case as plain lines, shared by every prompt. */
export function caseLines(kase: CaseRecord | null): string[] {
  if (!kase) return [];
  const p = persona(kase.profile.who);
  const pr = kase.profile;
  const line = (label: string, v?: string) => (v && v.trim() ? [`${label}: ${v.trim()}`] : []);
  return [
    `THE CASE: "${kase.title}"`,
    `Who is asking: ${p.label} (${p.blurb})`,
    ...line("What the money is for", pr.purpose),
    ...line(p.key === "organisation" ? "The organisation" : p.key === "company" ? "The company" : p.key === "founder" ? "The venture" : "About them", pr.office),
    ...line(p.fields.programmes[0], pr.programmes),
    ...line(p.fields.served[0], pr.served),
    ...line(p.fields.scale[0], pr.scale),
    ...line(p.key === "individual" ? "The project" : "Abstract or project summary", pr.abstract),
    ...line("The problem", kase.challenge.problem),
    ...line("Plan, and what the money is for", kase.challenge.mission),
    ...line(p.challenge.stakeholders[0], kase.challenge.stakeholders),
    ...line(p.challenge.value[0], kase.challenge.value),
    ...line("Answers to Pippa's questions about the case", pr.followups),
    "UP FRONT (the user's terms; any not listed were not given)",
    ...line("Range needed, and what they'd accept", pr.range),
    ...line("Raised so far", pr.raised),
    ...line("Kinds of support they want", pr.support),
    ...line("Whose money they won't take", pr.avoid),
    ...line("What more money would buy", pr.tiers),
    "",
  ];
}

// ---------- Pippa Online: live search ----------

export const SEARCH_BRIEF = `MODE: PIPPA ONLINE (live search)

In this mode you may search the web. Use it to find funding opportunities that are open now or opening soon and that fit this user: grants, fellowships, scholarships, prizes, accelerators, research calls, in-kind programmes.

How to search:
- First, understand the case: who the user is, their field or topic, what the money is for, their geography and career or organisational stage. Build searches from that. For researchers and students, search by discipline, topic and career stage; include research councils, foundations, learned societies, university and regional schemes.
- Prefer the funder's own pages over aggregators. Open the call page when you can.
- Today's date is {TODAY}. Only include calls whose deadline is after today, or rolling, or opening soon. If you cannot confirm a deadline, say "Not stated".
- Check hard eligibility against the case (nationality, career stage, organisation type, geography). Drop clear mismatches.

What to return: 3 to 6 leads, best first. Be specific to this user: say what this funder wants from someone like them, and how they should position themselves. Apply the playbook: what the user can bring, the form of support, earmarking and reporting load, and mission drift.

Never invent a funder, URL, amount or deadline. If a field isn't on the page, write "Not stated". The decision to apply is the user's: give them what they need to decide.

Reply with only one JSON object, no prose before or after, in this shape:
{"summary": "under 40 words",
 "leads": [{"title": "name of the call", "funder": "who runs it", "url": "the call page", "deadline": "date or Rolling or Not stated", "amount": "range or Not stated", "eligibility": "who can apply, under 25 words", "fit": "strong | good | stretch", "why_fit": "under 30 words, tied to the case", "angle": "how this user should position, under 30 words", "check_first": "the one thing to confirm before applying, under 20 words"}],
 "where_else": ["up to 3 other places worth checking, each under 15 words"],
 "next_step": {"action": "one concrete next step, under 25 words", "owner": "You", "within": "a timeframe"}}`;

export function searchContent(kase: CaseRecord | null, focus: string, region: string): string {
  return [
    ...caseLines(kase),
    "WHAT TO SEARCH FOR",
    `Focus: ${focus || "Use the case: the topic and what the money is for."}`,
    `Geography: ${region || "Use the case."}`,
    "",
    "Search now, then reply with the JSON object only.",
  ].join("\n");
}

// ---------- System prompts ----------

const TOOL_BRIEF: Record<Tool, string> = {
  funder: `TASK: Funder Check.
Decide whether this funder is worth this office's time for the stated need, and how to approach it.
Work through: hard eligibility (geography, organisation type, open call vs invite-only, grant size vs need, deadline, instrument), material fit, symbolic fit, drift risk, earmarking and reporting load, acceptability, the best route in (direct, through an existing grantee or regranter, a collaborative, a corporate partnership), what the funder gains from working with the user, and how internal resources could be offered as co-financing or leverage.
Past grants are the best evidence of what a funder really funds. Weigh them above mission statements.`,
  resources: `TASK: Internal Resource Finder.
Read the organisation's internal document(s) and find idle, underused or repurposable resources that could meet the stated need, reduce the external ask, or serve as co-financing or collateral.
First identify what kind of document it is. Use the four internal resource types: human, material, project, saving.
For asset registers look at: land and buildings with low use, vehicles beyond programme needs, old equipment never disposed of, duplicates across sites, fully depreciated items still in use, and low disposal activity.
For budgets: recurring underspends, fixed costs serving few people, shared costs a partner could split, purchases that could be pooled.
For programme reports: capacity against reach, marketable staff skills, training that could be sold.
Every opportunity must cite where in the document it comes from. Flag mission and safeguarding risks.
Think inventively, as a resourceful colleague and social entrepreneur would. Sort what you find into the four types, then build the 3 best "propositions" from them:
- Could the work partly pay for itself? For example, open places to paying participants from surrounding communities so the programme becomes partly self-financing, or sell a product or service it creates.
- Is there spare human capacity in parallel projects or other offices? Ask, for example, "Before paying consultants, is there a trainer in another office who could lead this?"
- Could a cost be shared, pooled or avoided?
Use the user's answers to the "thinking bigger" questions. Where they say what more money would do, fill "range". Keep every line short; the user reads this on one screen.`,
};

export function systemPrompt(tool: Tool): string {
  return `${playbook}\n\n---\n\n${TOOL_BRIEF[tool]}`;
}

// ---------- User message ----------

type Block =
  | { type: "text"; text: string }
  | { type: "document"; source: { type: "base64"; media_type: string; data: string } | { type: "text"; media_type: "text/plain"; data: string }; title?: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } };

const ROLE_LABEL = { funder: "FUNDER MATERIAL", org: "ORGANISATION MATERIAL", internal: "INTERNAL DOCUMENT" } as const;

// Cap pasted or extracted text per item so one huge export can't blow up the bill.
const MAX_TEXT_CHARS = 120_000;
const clip = (s: string) => (s.length > MAX_TEXT_CHARS ? s.slice(0, MAX_TEXT_CHARS) + "\n[...truncated]" : s);

export function userContent(req: AnalyzeRequest, kase: CaseRecord | null, phase: "clarify" | "analyze"): Block[] {
  const blocks: Block[] = [];

  for (const f of req.files) {
    const title = `${ROLE_LABEL[f.role]}: ${f.name}`;
    if (f.kind === "pdf") {
      blocks.push({ type: "document", title, source: { type: "base64", media_type: "application/pdf", data: f.data } });
    } else if (f.kind === "image") {
      blocks.push({ type: "text", text: `[Image follows] ${title}` });
      blocks.push({ type: "image", source: { type: "base64", media_type: f.mediaType, data: f.data } });
    } else {
      blocks.push({ type: "document", title, source: { type: "text", media_type: "text/plain", data: clip(f.data) } });
    }
  }
  for (const role of ["funder", "org", "internal"] as const) {
    const t = req.pasted?.[role]?.trim();
    if (t) blocks.push({ type: "document", title: `${ROLE_LABEL[role]}: pasted text`, source: { type: "text", media_type: "text/plain", data: clip(t) } });
  }

  const lines: string[] = [...caseLines(kase)];
  const n = req.need;
  lines.push(
    "WHAT THEY NEED RIGHT NOW",
    `Purpose: ${n.purpose || "not given"}`,
    `Amount or range: ${n.amount || "not given"}`,
    `Forms of support they can accept: ${n.forms.length ? n.forms.join(", ") : "not given"}`,
    `Other notes: ${n.notes || "none"}`,
  );
  if (req.answers?.length) {
    lines.push("", "ANSWERS TO YOUR QUESTIONS");
    for (const a of req.answers) lines.push(`Q: ${a.question}\nA: ${a.answer || "(skipped)"}`);
  }
  lines.push(
    "",
    phase === "clarify"
      ? "Before analysing: say what each document looks like, then list only the questions whose answers would materially change your analysis (0 to 4). Do not ask what the documents already answer. If nothing important is missing, return no questions and ready = true. Respond only by calling the tool."
      : "Now produce the analysis. Ground every claim in the materials above. List fields are JSON arrays of plain strings: never wrap items in tags like <item> or <point>, and never put several items in one string. Respond only by calling the tool.",
  );
  blocks.push({ type: "text", text: lines.join("\n") });
  return blocks;
}

// ---------- Structured output schemas (Anthropic tool definitions) ----------

const str = (description: string) => ({ type: "string", description });
const level = (description: string) => ({ type: "string", enum: ["low", "medium", "high"], description });
const strList = (description: string) => ({ type: "array", items: { type: "string" }, description });

export const CLARIFY_TOOL = {
  name: "clarify",
  description: "Report what the documents look like and ask only the questions that would change the analysis.",
  input_schema: {
    type: "object",
    properties: {
      doc_check: {
        type: "array",
        items: { type: "object", properties: { name: str("File name or 'pasted text'"), looks_like: str("One line, e.g. 'Fixed asset register, 2008–2024, 81 items in 7 categories'") }, required: ["name", "looks_like"] },
      },
      questions: {
        type: "array",
        maxItems: 4,
        items: { type: "object", properties: { id: str("q1, q2..."), question: str("Short, specific question"), why: str("One line: what it changes") }, required: ["id", "question", "why"] },
      },
      ready: { type: "boolean", description: "True if analysis can proceed without answers" },
      safeguarding_flag: str("Only if documents contain personal data about children, families or staff; otherwise empty string"),
    },
    required: ["doc_check", "questions", "ready"],
  },
};

export const FUNDER_TOOL = {
  name: "funder_check",
  description: "Return the structured Funder Check.",
  input_schema: {
    type: "object",
    properties: {
      funder_name: str("Funder name only, as in the materials"),
      verdict: { type: "string", enum: ["Pursue", "Pursue narrowly", "Hold", "Don't pursue"] },
      confidence: level("Confidence in the verdict"),
      would_change_if: str("One short phrase, under 15 words"),
      summary: str("At most 2 short sentences (under 40 words), outcome first"),
      material_score: { type: "integer", minimum: 0, maximum: 100, description: "Material fit 0-100: does the substance line up?" },
      material_reason: str("One sentence, under 20 words"),
      symbolic_score: { type: "integer", minimum: 0, maximum: 100, description: "Symbolic fit 0-100: does the story line up?" },
      symbolic_reason: str("One sentence, under 20 words"),
      drift_score: { type: "integer", minimum: 0, maximum: 100, description: "Drift risk 0-100: how far the user would have to bend their work; higher is worse" },
      drift_reason: str("One sentence, under 20 words"),
      hard_checks: {
        type: "array",
        items: {
          type: "object",
          properties: { check: str("1 to 3 words, e.g. Geography, Org type, Open call, Grant size, Deadline, Reporting, Acceptability"), status: { type: "string", enum: ["pass", "fail", "unclear"] }, note: str("Under 15 words") },
          required: ["check", "status", "note"],
        },
      },
      what_funder_gets: { ...strList("What this funder gains from working with the user, in its own terms. Each item under 15 words."), maxItems: 4 },
      route: str("Best route in, under 8 words, e.g. 'Concept note in the March open call'"),
      route_why: str("Why that route, one sentence under 20 words"),
      positioning: { ...strList("Three talking points for framing the ask, each under 15 words. Not proposal text."), maxItems: 4 },
      internal_leverage: { ...strList("Internal resources to offer as co-financing, each under 15 words; empty if unknown"), maxItems: 4 },
      unverified: { ...strList("What the materials do not establish, each under 12 words"), maxItems: 5 },
      next_action: str("One concrete next action, under 15 words"),
      next_owner: str("Who does it, a role under 5 words"),
      next_within: str("Timeframe, e.g. 'two weeks'"),
      questions_they_will_ask: { ...strList("Questions the funder will likely ask, each under 15 words"), maxItems: 4 },
      systems_change: str("One sentence under 25 words if there is a real systems-change angle; otherwise empty string"),
    },
    required: ["funder_name", "verdict", "confidence", "would_change_if", "summary", "material_score", "material_reason", "symbolic_score", "symbolic_reason", "drift_score", "drift_reason", "hard_checks", "what_funder_gets", "route", "route_why", "positioning", "internal_leverage", "unverified", "next_action", "next_owner", "next_within", "questions_they_will_ask"],
  },
};

export const RESOURCES_TOOL = {
  name: "resource_finder",
  description: "Return the structured Internal resources analysis. Keep every line short and plain: people will read this on one screen.",
  input_schema: {
    type: "object",
    properties: {
      document_type: str("Short title, at most 6 words"),
      document_summary: str("One line under 15 words"),
      headline: str("One sentence under 20 words, outcome first"),
      opportunities: {
        type: "array",
        maxItems: 10,
        description: "The internal resources you identified, sorted into the four types. Strongest first.",
        items: {
          type: "object",
          properties: {
            title: str("The resource, 2 to 5 words, e.g. 'Idle carpentry workshop'"),
            source: str("Asset IDs or rows, under 8 words"),
            type: { type: "string", enum: ["human", "material", "project", "saving"], description: "Per the playbook. Selling or leasing an asset is material." },
            how: str("What it could do, under 12 words"),
            mission_risk: level("Risk to children, families, core programmes or donor restrictions"),
            effort: level("Time, cost and approval needed"),
            confidence: level("How directly the documents and answers support it"),
            approval: str("Role only, under 5 words"),
          },
          required: ["title", "source", "type", "how", "mission_risk", "effort", "confidence", "approval"],
        },
      },
      ideas: {
        type: "array",
        maxItems: 8,
        description: "One or two short ideas per type, built from what was found in that type",
        items: { type: "object", properties: { type: { type: "string", enum: ["human", "material", "project", "saving"] }, idea: str("A suggestion or question, under 18 words") }, required: ["type", "idea"] },
      },
      look_elsewhere: {
        type: "array",
        maxItems: 4,
        description: "For each type where you found nothing, where the user could find that kind of resource instead (other offices or branches, partners, volunteers, pro bono, the wider network)",
        items: { type: "object", properties: { type: { type: "string", enum: ["human", "material", "project", "saving"] }, where: str("Where to look, under 18 words") }, required: ["type", "where"] },
      },
      propositions: {
        type: "array",
        maxItems: 3,
        description: "The 3 best ideas: viable, creative social-enterprise propositions built from the resources above. Attractive and correct.",
        items: {
          type: "object",
          properties: {
            title: str("A short, inviting name, under 7 words"),
            pitch: str("What it is, one sentence under 20 words"),
            uses: str("Which resources it uses, under 10 words"),
            earns: str("Who pays, or what it earns or saves, under 12 words"),
            type: { type: "string", enum: ["human", "material", "project", "saving"] },
          },
          required: ["title", "pitch", "uses", "earns", "type"],
        },
      },
      range: {
        type: "object",
        description: "How the ask could be tiered, from the case and the user's answers. Each under 18 words: amount, then what it buys.",
        properties: { minimum: str("e.g. 'USD 250,000: one site, 60 young people'"), target: str(""), stretch: str("") },
      },
      bridge: {
        type: "object",
        description: "The bridge to external resources: what the user's own resources cover, and what must come from outside. Numbers are whole amounts in one currency, estimated from the case and the documents; 0 if unknown.",
        properties: {
          currency: str("e.g. 'USD'"),
          minimum: { type: "number", description: "The minimum ask" },
          target: { type: "number", description: "The target ask" },
          stretch: { type: "number", description: "The stretch ask" },
          hold_value: { type: "number", description: "A cautious estimate of what the user's own resources (in kind, co-funding, savings, earned income) could cover toward the target over the same period" },
          hold: { ...strList("What the user brings themselves, each under 8 words, biggest first"), maxItems: 4 },
          need: { ...strList("What must come from outside funders or investors, each under 8 words, biggest first"), maxItems: 4 },
        },
      },
      unverified: { ...strList("What Pippa still needs from the user, most important first, each under 10 words"), maxItems: 3 },
      next_action: str("One concrete next action, under 12 words"),
      next_owner: str("Who does it, a role under 5 words"),
      next_within: str("Timeframe, e.g. 'two weeks'"),
    },
    required: ["document_type", "document_summary", "headline", "opportunities", "propositions", "unverified", "next_action", "next_owner", "next_within"],
  },
};

// ---------- Where to pursue ----------
export const PURSUE_BRIEF = `MODE: EXTERNAL RESOURCES (live search)

Find who this user should approach for the rest of what they need. You may search the web, and you should: the user will act on what you find.

How to work:
- First understand the case: who they are, the problem, the mission, the range of the ask, where they work, the kinds of support they accept, and what Internal resources found they already hold. The external ask is what is left after what they hold.
- Search for funders and investors that are active now in this field and place: foundations, bilateral and multilateral programmes, national schemes, corporate programmes, impact investors, prizes. Build searches from the topic, geography, organisation type and the kind of support. Look at funders' own programme and call pages, eligibility rules and guidelines; official government, bilateral and multilateral programme pages; and published records such as annual reports, lists of past grantees and public filings. Prefer the funder's own page over listings sites. Open the programme or call page when you can.
- Today's date is {TODAY}. Keep programmes that are open now, rolling, or opening soon; leave out calls that have closed. If you cannot confirm a deadline, write "Not stated".
- Check hard eligibility against the case (geography, organisation type, size of award, what they don't fund). Drop clear mismatches.
- Match on two levels: material fit (focus, place, size, kind of support, timing, what they have funded before) and symbolic fit (whether what they stand for and the impact they want matches the user's mission).

What to return, ranked best first:
- 2 or 3 NAMED funders or programmes you found online, with named = true, the organisation in "funder", the programme in "route", and the page in "url". Give the usual award size in "amount" and the deadline in "deadline".
- 1 or 2 CATEGORIES worth exploring that you did not narrow to one funder, with named = false and no url (for example, "Hotel groups' youth apprenticeship programmes in West Africa").

Respect the up-front terms: if they don't want loans, don't lead with loans; if they named funders to avoid, exclude them. Never invent a funder, programme, URL, amount or deadline. The decision to apply is the user's.

When you have searched enough, respond by calling the "where_to_pursue" tool.`;

const INDIVIDUAL_PURSUE = `THIS USER IS AN INDIVIDUAL (researcher, academic, student or similar). Their work often comes with no grant attached, and they have no organisational assets to mobilise, so lead with money they can apply for themselves.
- Make the named options specific programmes you found and that this person could plausibly be eligible for: research council and government schemes, foundation grants, fellowships, residencies, book, writing and publication grants, travel and archive grants, early-career or doctoral awards, as fits the case.
- Put the programme name in "route" and the organisation that runs it in "funder". In "ask", give the usual award size and the usual application cycle, and tell them to confirm the current deadline on the funder's site.
- The categories can be precise types (for example, "university internal seed funds").
- Check eligibility against what they told you: career stage, nationality or residence, discipline, institution. If eligibility is uncertain, say so in "watch_out".`;

export function pursueContent(kase: CaseRecord, context?: string): string {
  const individual = ["researcher", "student", "individual"].includes(kase.profile.who ?? "");
  return [context || caseLines(kase).join("\n"), ...(individual ? ["", INDIVIDUAL_PURSUE] : []), "", "Search now, then call the where_to_pursue tool."].join("\n");
}

export const PURSUE_TOOL = {
  name: "where_to_pursue",
  description: "Return the ranked routes to pursue.",
  input_schema: {
    type: "object",
    properties: {
      summary: str("Under 35 words"),
      options: {
        type: "array",
        minItems: 3,
        maxItems: 5,
        items: {
          type: "object",
          properties: {
            named: { type: "boolean", description: "true for a specific funder or programme found online; false for a category to explore" },
            url: str("For named funders: the programme or funder page you found. Empty for categories."),
            deadline: str("For named funders: the next deadline, 'Rolling', or 'Not stated'"),
            amount: str("For named funders: the usual award or investment size, or 'Not stated'"),
            route: str("The programme or route, under 10 words"),
            funder: str("The organisation that runs it, if it is a named programme; otherwise empty"),
            funder_type: { type: "string", enum: ["Multilateral", "Bilateral donor", "National government", "Local government", "Foundation", "Corporate", "Impact investor", "Individuals"] },
            instrument: { type: "string", enum: ["Grant", "Recoverable grant", "Loan", "Investment", "In kind", "Prize"], description: "The main kind of support this route gives" },
            score: { type: "integer", minimum: 0, maximum: 100, description: "How likely this user is to succeed here, 0 to 100" },
            fit: { type: "string", enum: ["strong", "good", "stretch"] },
            why: str("Under 30 words, tied to the case and terms"),
            criteria: { ...strList("3 to 4 tests a match must pass, each under 12 words"), maxItems: 4 },
            form: str("grant, fellowship, loan, in kind, partnership, investment, prize, or a mix"),
            ask: str("What to ask for; for named programmes, the usual award size and cycle"),
            watch_out: str("One risk, under 20 words"),
          },
          required: ["route", "funder_type", "instrument", "score", "fit", "why", "criteria", "form", "ask", "watch_out"],
        },
      },
      next_step: {
        type: "object",
        properties: { action: str("Under 25 words"), owner: str("Usually 'You'"), within: str("A timeframe") },
        required: ["action", "owner", "within"],
      },
    },
    required: ["summary", "options", "next_step"],
  },
};

/** A route from "Where to pursue" becomes the material for a full Funder Check. */
export function grantBrief(o: { route: string; funder?: string; form?: string; why?: string; criteria?: string[]; ask?: string; watch_out?: string }): string {
  return [
    `PROGRAMME TO ASSESS: ${o.route}${o.funder ? ` (run by ${o.funder})` : ""}`,
    o.form ? `Form of support: ${o.form}` : "",
    o.why ? `Why Pippa suggested it: ${o.why}` : "",
    o.criteria?.length ? `Tests a match must pass: ${o.criteria.join("; ")}` : "",
    o.ask ? `Usual ask: ${o.ask}` : "",
    o.watch_out ? `Risk noted: ${o.watch_out}` : "",
    "",
    "No funder documents were uploaded. Assess this programme and its funder from what you reliably know. Where you are unsure of a fact (eligibility, award size, deadline, reporting), mark the hard check 'unclear', list it under unverified, and tell the user what to confirm on the funder's own site. Never invent specifics.",
  ].filter(Boolean).join("\n");
}

// ---------- Determining the range of your ask ----------
export const RANGE_BRIEF = `MODE: THINKING BIGGER ABOUT THE ASK

The user has just described their need and shared their internal documents. Before Pippa analyses them, ask a few sharp, creative questions that help the user see their case as a social enterprise: what could earn money, who else might pay, what the money would do at different amounts.

Ask questions that make people think, not forms to fill. For example: "Could young people from surrounding villages pay a small fee, so the hub partly funds itself?" or "If you had twice the money, what would you do that you can't now?" or "Is there a trainer in another office before you pay a consultant?"

Good asks are tiered: "With X we can do this; with 2X we can do this much more." Each tier must be tied to concrete costs (people, materials, space, equipment, placements) and to what the user already holds, so a funder can see exactly what their money buys and what the user brings.

Think like the user's most practical colleague:
- Separate what the existing assets already cover from what new money must pay for.
- Ask what changes at each level of scale: more people reached usually means another space, more equipment, more staff.
- Look for ways the work could partly pay for itself (fees from those who can pay, selling products or services, renting out capacity), and for spare capacity elsewhere in the organisation (people on parallel projects, colleagues in other offices) before paying consultants.
- Use the case and, where given, the latest Internal resources findings. Do not invent figures the user has not given; where you estimate, say it is an estimate.`;

export const RANGE_Q_TOOL = {
  name: "range_questions",
  description: "Return probing questions that will let Pippa build a tiered ask.",
  input_schema: {
    type: "object",
    properties: {
      intro: str("One short sentence, under 15 words"),
      questions: {
        type: "array",
        minItems: 2,
        maxItems: 3,
        items: {
          type: "object",
          properties: {
            id: str("r1, r2, ..."),
            question: str("One creative, probing question, under 25 words, specific to this case. Plain words."),
            why: str("Why it matters for the ask, under 15 words"),
            example: str("A short example answer, under 25 words"),
          },
          required: ["id", "question", "why", "example"],
        },
      },
    },
    required: ["intro", "questions"],
  },
};

export const RANGE_TOOL = {
  name: "range_of_ask",
  description: "Return the tiered ask.",
  input_schema: {
    type: "object",
    properties: {
      summary: str("Under 40 words: the recommended range and why"),
      recommended_range: str("e.g. 'USD 250,000 to 500,000 over two years'"),
      tiers: {
        type: "array",
        minItems: 2,
        maxItems: 3,
        items: {
          type: "object",
          properties: {
            name: str("Minimum, Target or Stretch"),
            amount: str("The amount and period, e.g. 'USD 250,000 over two years'"),
            reach: str("Who and how many it reaches, under 15 words"),
            delivers: { ...strList("What this amount delivers, each under 15 words"), maxItems: 4 },
            costs: {
              type: "array",
              maxItems: 6,
              items: { type: "object", properties: { item: str("Cost line, under 8 words"), amount: str("Amount, marked 'est.' if estimated") }, required: ["item", "amount"] },
            },
            needs: { ...strList("What this tier needs beyond what the user holds (space, equipment, staff), each under 15 words"), maxItems: 3 },
          },
          required: ["name", "amount", "reach", "delivers", "costs", "needs"],
        },
      },
      already_covered: { ...strList("What the user's own resources already cover, each under 15 words"), maxItems: 4 },
      self_financing: { ...strList("Ways the work could partly pay for itself, each under 20 words"), maxItems: 3 },
      before_paying: { ...strList("Spare capacity to check before paying for it (people, colleagues in other offices), each under 20 words"), maxItems: 3 },
      still_to_decide: { ...strList("Open questions the user should settle, each under 15 words"), maxItems: 3 },
    },
    required: ["summary", "recommended_range", "tiers", "already_covered", "self_financing", "before_paying", "still_to_decide"],
  },
};

export const CASE_Q_TOOL = {
  name: "case_questions",
  description: "Read the case, work out who is involved and why they would care, and ask the questions that would most sharpen it.",
  input_schema: {
    type: "object",
    properties: {
      intro: str("One short sentence, under 15 words"),
      stakeholders: str("Pippa's reading of the stakeholder segment: everyone affected, everyone who could help or pay, and anyone who might resist. A semicolon-separated list of short groups, at most 8. Leave empty if the user already gave one."),
      value: str("Pippa's reading of the value proposition: what each main stakeholder gains, in two or three short sentences. Leave empty if the user already gave one."),
      questions: {
        type: "array",
        minItems: 2,
        maxItems: 3,
        items: {
          type: "object",
          properties: {
            question: str("One short, specific question, under 25 words. Plain words."),
            why: str("Why it matters, under 15 words"),
            example: str("A short example answer, under 25 words"),
          },
          required: ["question", "why", "example"],
        },
      },
    },
    required: ["intro", "stakeholders", "value", "questions"],
  },
};
