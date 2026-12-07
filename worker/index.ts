import { createRemoteJWKSet, jwtVerify } from "jose";
import type { AnalyzeRequest, CaseRecord, PursueOption, PursueResult, SearchRequest, Tool } from "../shared/types";
import { normalizeClarify, normalizeFunder, normalizePursue, normalizeResources, normalizeSearch, redactPursue } from "../shared/normalize";
import { CASE_Q_TOOL, CLARIFY_TOOL, FUNDER_TOOL, PURSUE_BRIEF, PURSUE_TOOL, RANGE_BRIEF, RANGE_Q_TOOL, RANGE_TOOL, RESOURCES_TOOL, caseLines, grantBrief, SEARCH_BRIEF, pursueContent, searchContent, systemPrompt, userContent } from "./prompts";
import playbook from "./playbook.md";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  ANTHROPIC_API_KEY: string;
  MODEL: string;
  DAILY_RUN_LIMIT: string;
  DAILY_CHAT_LIMIT?: string;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
  ADMIN_EMAILS: string;
  /** Comma-separated emails with full access (every funder route open). Admins always have it. */
  ONLINE_EMAILS?: string;
  DAILY_SEARCH_LIMIT?: string;
  /** Local development only (set in .dev.vars). Skips Access when present. */
  DEV_EMAIL?: string;
  /** Local testing only: point at a mock server instead of api.anthropic.com. */
  ANTHROPIC_URL?: string;
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
const fail = (status: number, message: string) => json({ error: message }, status);

// ---------- Auth: verify the Cloudflare Access token on every API call ----------

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

async function getEmail(req: Request, env: Env): Promise<string | null> {
  if (env.DEV_EMAIL) return env.DEV_EMAIL.toLowerCase();
  const token = req.headers.get("cf-access-jwt-assertion");
  if (!token || !env.ACCESS_AUD || !env.ACCESS_TEAM_DOMAIN) return null;
  jwks ??= createRemoteJWKSet(new URL(`${env.ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`));
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer: env.ACCESS_TEAM_DOMAIN, audience: env.ACCESS_AUD });
    return typeof payload.email === "string" ? payload.email.toLowerCase() : null;
  } catch {
    return null;
  }
}

// ---------- Daily cap ----------

async function takeQuota(env: Env, email: string, kind: "run" | "chat" | "search" = "run"): Promise<boolean> {
  if (isAdmin(env, email)) return true;
  const limit =
    kind === "chat" ? Number(env.DAILY_CHAT_LIMIT || "40") : kind === "search" ? Number(env.DAILY_SEARCH_LIMIT || "5") : Number(env.DAILY_RUN_LIMIT || "15");
  const today = new Date().toISOString().slice(0, 10);
  const day = kind === "run" ? today : `${today}:${kind}`;
  const row = await env.DB.prepare(
    `INSERT INTO usage (email, day, calls) VALUES (?1, ?2, 1)
     ON CONFLICT(email, day) DO UPDATE SET calls = calls + 1
     RETURNING calls`,
  ).bind(email, day).first<{ calls: number }>();
  return (row?.calls ?? 1) <= limit;
}

// ---------- Plans ----------

const emailList = (v?: string) => (v || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
const isAdmin = (env: Env, email: string) => emailList(env.ADMIN_EMAILS).includes(email);
const isOnline = (env: Env, email: string) => isAdmin(env, email) || emailList(env.ONLINE_EMAILS).includes(email);

// ---------- Anthropic ----------

type ContentBlock = { type: string; name?: string; input?: unknown; text?: string };
type Message = { role: "user" | "assistant"; content: unknown };

/** Pull a JSON object out of a text reply, in case the model answers in text instead of a tool call. */
function jsonFromText(text: string): Record<string, unknown> | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  try {
    const parsed = JSON.parse(candidate);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function callClaude(env: Env, tool: Tool, phase: "clarify" | "analyze", req: AnalyzeRequest, kase: CaseRecord | null) {
  const schema = phase === "clarify" ? CLARIFY_TOOL : tool === "funder" ? FUNDER_TOOL : RESOURCES_TOOL;
  // Some models reject a forced tool_choice, so we offer the tool, require it in the instructions,
  // and accept either a tool call or a JSON reply. If neither comes back, we ask once more.
  const system = `${systemPrompt(tool)}\n\n---\n\nOUTPUT RULE: Respond only by calling the "${schema.name}" tool with your full answer. Do not write anything outside the tool call.`;
  const messages: Message[] = [{ role: "user", content: userContent(req, kase, phase) }];

  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(env.ANTHROPIC_URL || "https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: env.MODEL,
        max_tokens: phase === "clarify" ? 4000 : 16000,
        system,
        tools: [schema],
        tool_choice: { type: "auto" },
        messages,
      }),
    });
    if (!res.ok) {
      const detail = await res.text();
      console.error("Anthropic error", res.status, detail.slice(0, 1000));
      throw new Error(explainAnthropicError(res.status, detail, env.MODEL));
    }
    const body = (await res.json()) as { content: ContentBlock[]; stop_reason?: string };
    const call = body.content.find((c) => c.type === "tool_use" && c.name === schema.name);
    if (call?.input && typeof call.input === "object") return call.input as Record<string, unknown>;

    const text = body.content.filter((c) => c.type === "text").map((c) => c.text ?? "").join("\n");
    const parsed = jsonFromText(text);
    if (parsed) return parsed;

    console.warn("No tool call on attempt", attempt + 1, "stop_reason:", body.stop_reason, text.slice(0, 300));
    if (body.stop_reason === "max_tokens") throw new Error("Pippa's answer was cut off because the documents are long. Try fewer pages.");
    // Retry with the same request plus an explicit reminder at the end.
    messages[0] = {
      role: "user",
      content: [...userContent(req, kase, phase), { type: "text", text: `Reminder: answer only by calling the "${schema.name}" tool.` }],
    };
  }
  throw new Error("Pippa couldn't produce a structured answer. Try again, or shorten the documents.");
}

/** Turn an Anthropic API error into a message that says what to fix. */
function explainAnthropicError(status: number, body: string, model: string): string {
  let msg = "";
  try {
    msg = (JSON.parse(body) as { error?: { message?: string } }).error?.message ?? "";
  } catch {
    msg = body.slice(0, 200);
  }
  const lower = msg.toLowerCase();
  if (status === 401) return "The AI key was rejected. Check the ANTHROPIC_API_KEY secret in Cloudflare (no spaces, the full key).";
  if (status === 403) return `The AI key doesn't have permission for this request. (${msg})`;
  if (lower.includes("credit balance")) return "The Anthropic account is out of credit. Add credit in the Anthropic console under Billing.";
  if (status === 404 || lower.includes("model")) return `The AI model "${model}" wasn't accepted. (${msg})`;
  if (status === 413) return "Those files are too large. Try fewer pages or paste the key sections.";
  if (status === 429) return "Too many requests to the AI service right now. Wait a minute and try again.";
  if (status === 529 || status >= 500) return "The AI service is busy. Try again in a minute.";
  return `The AI service returned an error (${status}): ${msg || "no details"}`;
}

// ---------- Helpers ----------

function validRequest(body: unknown): body is AnalyzeRequest {
  const b = body as AnalyzeRequest;
  return !!b && (b.tool === "funder" || b.tool === "resources") && !!b.need && Array.isArray(b.files);
}

function hasMaterial(req: AnalyzeRequest): boolean {
  const pasted = Object.values(req.pasted || {}).some((t) => (t || "").trim().length > 0);
  return req.files.length > 0 || pasted;
}

async function loadCase(env: Env, email: string, id?: string): Promise<CaseRecord | null> {
  if (!id) return null;
  const row = await env.DB.prepare("SELECT id, title, profile, challenge, updated_at FROM cases WHERE id = ?1 AND email = ?2")
    .bind(id, email).first<{ id: string; title: string; profile: string; challenge: string; updated_at: string }>();
  return row ? { id: row.id, title: row.title, profile: JSON.parse(row.profile), challenge: JSON.parse(row.challenge), updated_at: row.updated_at } : null;
}

// ---------- Schema (created on first use, so no manual console step) ----------

/** Bump when the Terms or Privacy Notice change materially; users are asked to accept again. */
const TERMS_VERSION = "2026-11-26";

let schemaReady = false;
async function ensureSchema(env: Env) {
  if (schemaReady) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS users (email TEXT PRIMARY KEY, created_at TEXT NOT NULL DEFAULT (datetime('now')))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS cases (id TEXT PRIMARY KEY, email TEXT NOT NULL, title TEXT NOT NULL, profile TEXT NOT NULL, challenge TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, email TEXT NOT NULL, case_id TEXT, tool TEXT NOT NULL, title TEXT NOT NULL, need TEXT NOT NULL, output TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS usage (email TEXT NOT NULL, day TEXT NOT NULL, calls INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (email, day))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS feedback (id TEXT PRIMARY KEY, email TEXT NOT NULL, kind TEXT NOT NULL, step TEXT, run_id TEXT, answers TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS consents (email TEXT NOT NULL, version TEXT NOT NULL, accepted_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (email, version))"),
  ]);
  schemaReady = true;
}

async function hasAccepted(env: Env, email: string): Promise<boolean> {
  const row = await env.DB.prepare("SELECT 1 AS ok FROM consents WHERE email = ?1 AND version = ?2").bind(email, TERMS_VERSION).first();
  return !!row;
}

// ---------- Routes ----------

/** Pippa Online: let the model search the web, then return leads as JSON. */
async function searchClaude(env: Env, kase: CaseRecord, body: SearchRequest) {
  const today = new Date().toISOString().slice(0, 10);
  const system = `${playbook}\n\n---\n\n${SEARCH_BRIEF.replace("{TODAY}", today)}`;
  const messages: Message[] = [{ role: "user", content: searchContent(kase, body.focus?.trim() || "", body.region?.trim() || "") }];
  const sources = new Map<string, string>();
  let text = "";
  for (let turn = 0; turn < 4; turn++) {
    const res = await fetch(env.ANTHROPIC_URL || "https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: env.MODEL,
        max_tokens: 6000,
        system,
        messages,
        tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 8 }],
      }),
    });
    const raw = await res.text();
    if (!res.ok) throw new Error(explainAnthropicError(res.status, raw, env.MODEL));
    const data = JSON.parse(raw) as { content: (ContentBlock & { citations?: { url?: string; title?: string }[] })[]; stop_reason: string };
    for (const b of data.content) {
      if (b.type === "text" && b.text) {
        text += b.text;
        for (const c of b.citations ?? []) if (c.url) sources.set(c.url, c.title || c.url);
      }
    }
    if (data.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: data.content });
  }
  const parsed = jsonFromText(text);
  if (!parsed) throw new Error("Pippa searched but couldn't put the results together. Try again, or narrow the focus.");
  return normalizeSearch(parsed, [...sources].map(([url, title]) => ({ url, title })), today);
}

/** External resources: Pippa searches the web, then returns ranked named funders and categories. */
async function pursueClaude(env: Env, kase: CaseRecord, context: string): Promise<PursueResult> {
  const today = new Date().toISOString().slice(0, 10);
  const system = `${playbook}\n\n---\n\n${PURSUE_BRIEF.replace("{TODAY}", today)}`;
  const messages: Message[] = [{ role: "user", content: pursueContent(kase, context) }];
  const found = new Set<string>();
  const note = (u?: string) => {
    if (!u) return;
    try {
      found.add(new URL(u).hostname.replace(/^www\./, ""));
    } catch {
      /* not a URL */
    }
  };
  for (let turn = 0; turn < 6; turn++) {
    const last = turn >= 4;
    const res = await fetch(env.ANTHROPIC_URL || "https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: env.MODEL,
        max_tokens: 8000,
        system,
        messages,
        tools: last ? [PURSUE_TOOL] : [{ type: "web_search_20250305", name: "web_search", max_uses: 8 }, PURSUE_TOOL],
        tool_choice: last ? { type: "tool", name: PURSUE_TOOL.name } : { type: "auto" },
      }),
    });
    const raw = await res.text();
    if (!res.ok) throw new Error(explainAnthropicError(res.status, raw, env.MODEL));
    const data = JSON.parse(raw) as { content: (ContentBlock & { citations?: { url?: string }[]; content?: unknown })[]; stop_reason?: string };
    for (const b of data.content) {
      for (const c of b.citations ?? []) note(c.url);
      if (b.type === "web_search_tool_result" && Array.isArray(b.content)) for (const r of b.content as { url?: string }[]) note(r.url);
    }
    const call = data.content.find((c) => c.type === "tool_use" && c.name === PURSUE_TOOL.name);
    const parsed = call?.input && typeof call.input === "object" ? call.input : jsonFromText(data.content.filter((b) => b.type === "text").map((b) => b.text || "").join(""));
    if (parsed) {
      const out = normalizePursue(parsed);
      // Keep only links on sites Pippa actually found while searching.
      out.options = out.options.map((o) => {
        if (!o.url) return o;
        try {
          const host = new URL(o.url).hostname.replace(/^www\./, "");
          return found.size === 0 || [...found].some((f) => host === f || host.endsWith("." + f) || f.endsWith("." + host)) ? o : { ...o, url: "" };
        } catch {
          return { ...o, url: "" };
        }
      });
      if (out.options.length) return out;
    }
    messages.push({ role: "assistant", content: data.content as ContentBlock[] });
    if (call) messages.push({ role: "user", content: [{ type: "tool_result", tool_use_id: (call as { id?: string }).id, is_error: true, content: "No usable options came through. Call where_to_pursue again with 3 to 5 options." }] });
    else if (data.stop_reason !== "pause_turn") messages.push({ role: "user", content: "Now call the where_to_pursue tool with what you found." });
  }
  throw new Error("Pippa searched but couldn't put the results together. Try again in a moment.");
}

async function toolCall(env: Env, system: string, content: string, tool: { name: string }, maxTokens = 6000): Promise<Record<string, unknown>> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(env.ANTHROPIC_URL || "https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: env.MODEL, max_tokens: maxTokens, system, tools: [tool], tool_choice: { type: "auto" }, messages: [{ role: "user", content }] }),
    });
    const raw = await res.text();
    if (!res.ok) throw new Error(explainAnthropicError(res.status, raw, env.MODEL));
    const data = JSON.parse(raw) as { content: ContentBlock[] };
    const call = data.content.find((c) => c.type === "tool_use" && c.name === tool.name);
    if (call?.input && typeof call.input === "object") return call.input as Record<string, unknown>;
    const parsed = jsonFromText(data.content.filter((x) => x.type === "text").map((x) => x.text || "").join(""));
    if (parsed) return parsed;
  }
  throw new Error("Pippa couldn't put that together. Try again in a moment.");
}

const arr = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => String(x ?? "")).filter(Boolean) : []);

async function rangeContext(env: Env, email: string, kase: CaseRecord): Promise<string> {
  const latest = await env.DB.prepare("SELECT output FROM runs WHERE email = ?1 AND case_id = ?2 AND tool = 'resources' ORDER BY created_at DESC LIMIT 1")
    .bind(email, kase.id).first<{ output: string }>();
  const lines = caseLines(kase);
  if (latest?.output) {
    try {
      const o = JSON.parse(latest.output) as { headline?: string; opportunities?: { title: string; how: string; type: string }[]; leverage?: string[]; bridge?: { hold?: string[]; need?: string[] } };
      lines.push("LATEST INTERNAL RESOURCES FINDINGS", o.headline || "", ...(o.opportunities || []).map((x) => `- [${x.type}] ${x.title}: ${x.how}`), ...(o.leverage || []).map((x) => `- Co-financing: ${x}`), "");
      if (o.bridge?.need?.length) lines.push("STILL NEEDED FROM OUTSIDE", ...o.bridge.need.map((x) => `- ${x}`), "");
    } catch { /* ignore */ }
  } else lines.push("(The user has not run Internal resources for this case yet.)", "");
  return lines.join("\n");
}

async function handleApi(req: Request, env: Env, url: URL): Promise<Response> {
  const email = await getEmail(req, env);
  if (!email) return fail(401, "Please sign in with the email you were invited on.");
  await ensureSchema(env);
  await env.DB.prepare("INSERT OR IGNORE INTO users (email) VALUES (?1)").bind(email).run();
  const path = url.pathname.replace(/\/+$/, "");
  const method = req.method;

  if (path === "/api/me" && method === "GET") {
    return json({ email, admin: isAdmin(env, email), online: isOnline(env, email), accepted: await hasAccepted(env, email), termsVersion: TERMS_VERSION });
  }

  if (path === "/api/consent" && method === "POST") {
    await env.DB.prepare("INSERT OR IGNORE INTO consents (email, version) VALUES (?1, ?2)").bind(email, TERMS_VERSION).run();
    return json({ ok: true });
  }

  // Delete everything Pippa holds about this user (Privacy Notice: right to erasure).
  if (path === "/api/me/data" && method === "DELETE") {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM runs WHERE email = ?1").bind(email),
      env.DB.prepare("DELETE FROM cases WHERE email = ?1").bind(email),
      env.DB.prepare("DELETE FROM usage WHERE email = ?1").bind(email),
      env.DB.prepare("DELETE FROM consents WHERE email = ?1").bind(email),
      env.DB.prepare("DELETE FROM users WHERE email = ?1").bind(email),
      env.DB.prepare("DELETE FROM feedback WHERE email = ?1").bind(email),
    ]);
    return json({ ok: true });
  }

  // Cases
  if (path === "/api/cases" && method === "GET") {
    const { results } = await env.DB.prepare("SELECT id, title, profile, challenge, updated_at FROM cases WHERE email = ?1 ORDER BY updated_at DESC")
      .bind(email).all<{ id: string; title: string; profile: string; challenge: string; updated_at: string }>();
    return json(results.map((r) => ({ ...r, profile: JSON.parse(r.profile), challenge: JSON.parse(r.challenge) })));
  }
  if (path === "/api/cases" && method === "POST") {
    const c = (await req.json()) as CaseRecord;
    if (!c?.title?.trim()) return fail(400, "Give the case a title.");
    const id = c.id || crypto.randomUUID();
    await env.DB.prepare(
      `INSERT INTO cases (id, email, title, profile, challenge) VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT(id) DO UPDATE SET title = ?3, profile = ?4, challenge = ?5, updated_at = datetime('now')
       WHERE cases.email = ?2`,
    ).bind(id, email, c.title.trim(), JSON.stringify(c.profile), JSON.stringify(c.challenge)).run();
    return json({ id });
  }
  const caseMatch = path.match(/^\/api\/cases\/([\w-]+)$/);
  if (caseMatch && method === "DELETE") {
    await env.DB.prepare("DELETE FROM cases WHERE id = ?1 AND email = ?2").bind(caseMatch[1], email).run();
    return json({ ok: true });
  }

  // Runs (saved analyses)
  if (path === "/api/runs" && method === "DELETE") {
    await env.DB.prepare("DELETE FROM runs WHERE email = ?1").bind(email).run();
    return json({ ok: true });
  }
  if (path === "/api/runs" && method === "GET") {
    const { results } = await env.DB.prepare("SELECT id, tool, title, case_id, created_at FROM runs WHERE email = ?1 ORDER BY created_at DESC LIMIT 100")
      .bind(email).all();
    return json(results);
  }
  const runMatch = path.match(/^\/api\/runs\/([\w-]+)$/);
  if (runMatch && method === "GET") {
    const r = await env.DB.prepare("SELECT id, tool, title, case_id, need, output, created_at FROM runs WHERE id = ?1 AND email = ?2")
      .bind(runMatch[1], email).first<{ need: string; output: string }>();
    if (!r) return fail(404, "Not found.");
    const output = JSON.parse(r.output);
    return json({ ...r, need: JSON.parse(r.need), output: (r as { tool?: string }).tool === "pursue" ? redactPursue(output, isOnline(env, email), 3) : output });
  }
  if (runMatch && method === "DELETE") {
    await env.DB.prepare("DELETE FROM runs WHERE id = ?1 AND email = ?2").bind(runMatch[1], email).run();
    return json({ ok: true });
  }

  // Ask Pippa: follow-up questions about one saved analysis
  if (path === "/api/ask" && method === "POST") {
    if (!(await hasAccepted(env, email))) return fail(403, "Please accept the Terms of Use and Privacy Notice first (reload the page).");
    const body = (await req.json().catch(() => null)) as { runId?: string; messages?: { role: string; content: string }[] } | null;
    if (!body?.runId || !Array.isArray(body.messages) || body.messages.length === 0) return fail(400, "Ask a question first.");
    const run = await env.DB.prepare("SELECT tool, title, need, output FROM runs WHERE id = ?1 AND email = ?2")
      .bind(body.runId, email).first<{ tool: Tool; title: string; need: string; output: string }>();
    if (!run) return fail(404, "Couldn't find that analysis.");
    if (!(await takeQuota(env, email, "chat"))) return fail(429, "You've reached today's limit for Ask Pippa. It resets at midnight UTC.");

    const history = body.messages
      .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
      .slice(-10)
      .map((m) => ({ role: m.role as "user" | "assistant", content: m.content.slice(0, 2000) }));
    if (history[0]?.role !== "user") history.shift();
    if (!history.length) return fail(400, "Ask a question first.");

    const shown =
      (run.tool as string) === "pursue" ? JSON.stringify(redactPursue(JSON.parse(run.output) as PursueResult, isOnline(env, email), 3)) : run.output;
    const system = `${systemPrompt(run.tool === "resources" ? "resources" : "funder")}

---

MODE: FOLLOW-UP QUESTIONS. The analysis below is finished. The user is asking about it.
- Answer in plain, warm, short language: at most 120 words. Bullets only for lists of 3 or more.
- Ground answers in the analysis and the user's stated need and answers. You no longer have the original documents; if a question needs them, say so and suggest what to check.
- You may explain terms, reasoning and ratings, suggest how to explain or pitch something, or help the user decide what to do first.
- Never invent facts, figures or funder details. Never write a full proposal; short talking points are fine.
- If the analysis and the user's answers do not contain what is needed, say plainly that you do not know and what to check. Do not give links, amounts or deadlines that are not in the analysis.
- After your answer, write a line with only "---", then up to 3 short follow-up questions the user might want to ask next, one per line. Write them in the user's voice, each under 10 words, specific to this analysis.

THE ANALYSIS (${run.title}):
${shown}${(run.tool as string) === "pursue" ? "\n\nSome options are locked for this account. Never describe a locked option beyond its title; if asked, say it unlocks with an upgraded plan." : ""}

WHAT THE USER TOLD PIPPA:
${run.need}`;

    const res = await fetch(env.ANTHROPIC_URL || "https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: env.MODEL, max_tokens: 4000, system, messages: history }),
    });
    if (!res.ok) {
      const detail = await res.text();
      console.error("Anthropic error (ask)", res.status, detail.slice(0, 1000));
      return fail(502, explainAnthropicError(res.status, detail, env.MODEL));
    }
    const out = (await res.json()) as { content: { type: string; text?: string }[] };
    const full = out.content.filter((c) => c.type === "text").map((c) => c.text ?? "").join("\n").trim();
    // Split off the follow-up suggestions after the "---" line.
    const parts = full.split(/\n\s*-{3,}\s*\n/);
    const answer = (parts.length > 1 ? parts.slice(0, -1).join("\n") : full).trim();
    const followups =
      parts.length > 1
        ? parts[parts.length - 1]
            .split("\n")
            .map((l) => l.replace(/^\s*([-*•]|\d+[.)])\s*/, "").trim())
            .filter((l) => l.length > 3 && l.length < 120)
            .slice(0, 3)
        : [];
    return json({ answer: answer || "Sorry, I couldn't come up with an answer. Try asking another way.", followups });
  }

  // AI: clarify, then analyze
  if ((path === "/api/clarify" || path === "/api/analyze") && method === "POST") {
    const phase = path === "/api/clarify" ? "clarify" : "analyze";
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return fail(400, "Couldn't read the request.");
    }
    if (!validRequest(body)) return fail(400, "Something is missing from the form.");
    if (!hasMaterial(body)) return fail(400, "Add at least one document or paste some text.");
    if (!body.need.purpose?.trim()) return fail(400, "Say what you need right now. Pippa scores everything against it.");
    if (!(await hasAccepted(env, email))) return fail(403, "Please accept the Terms of Use and Privacy Notice first (reload the page).");
    if (phase === "analyze" && !(await takeQuota(env, email))) return fail(429, `You've reached today's limit of ${env.DAILY_RUN_LIMIT || "15"} analyses. It resets at midnight UTC.`);

    const kase = await loadCase(env, email, body.caseId);
    try {
      const raw = await callClaude(env, body.tool, phase, body, kase);
      if (phase === "clarify") return json(normalizeClarify(raw));
      const out = body.tool === "funder" ? normalizeFunder(raw) : normalizeResources(raw);

      const id = crypto.randomUUID();
      const title =
        body.tool === "funder"
          ? `Funder Check: ${"funder_name" in out ? out.funder_name : "funder"}`
          : `Internal resources: ${"document_type" in out ? out.document_type : "document"}`;
      await env.DB.prepare("INSERT INTO runs (id, email, case_id, tool, title, need, output) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)")
        .bind(id, email, kase?.id ?? null, body.tool, title, JSON.stringify({ need: body.need, answers: body.answers ?? [] }), JSON.stringify(out))
        .run();
      return json({ id, title, output: out });
    } catch (e) {
      return fail(502, e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  // Where to pursue: options from the case and up-front terms. Two open; the rest for upgraded accounts.
  if (path === "/api/pursue" && method === "POST") {
    if (!(await hasAccepted(env, email))) return fail(403, "Please accept the Terms of Use and Privacy Notice first (reload the page).");
    const body = (await req.json().catch(() => null)) as { caseId?: string } | null;
    if (!body?.caseId) return fail(400, "Save your case first. Pippa works from it.");
    const kase = await loadCase(env, email, body.caseId);
    if (!kase) return fail(404, "That case wasn't found. Save it first.");
    if (!(await takeQuota(env, email, "run"))) return fail(429, `You've reached today's limit of ${env.DAILY_RUN_LIMIT || "15"} analyses. It resets at midnight UTC.`);
    try {
      const out = await pursueClaude(env, kase, await rangeContext(env, email, kase));
      const id = crypto.randomUUID();
      const title = `External resources: ${kase.title}`;
      await env.DB.prepare("INSERT INTO runs (id, email, case_id, tool, title, need, output) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)")
        .bind(id, email, kase.id, "pursue", title, "{}", JSON.stringify(out))
        .run();
      return json({ id, title, output: redactPursue(out, isOnline(env, email), 3) });
    } catch (e) {
      return fail(502, e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  // Feedback from the pilot cohort: quick ratings on results, and a fuller form
  if (path === "/api/feedback" && method === "POST") {
    const b = (await req.json().catch(() => null)) as { kind?: string; step?: string; runId?: string; answers?: Record<string, unknown> } | null;
    if (!b?.answers || typeof b.answers !== "object") return fail(400, "Nothing to send.");
    const answers = JSON.stringify(b.answers).slice(0, 8000);
    await env.DB.prepare("INSERT INTO feedback (id, email, kind, step, run_id, answers) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
      .bind(crypto.randomUUID(), email, b.kind === "form" ? "form" : "quick", (b.step || "").slice(0, 40), b.runId || null, answers).run();
    return json({ ok: true });
  }
  if (path === "/api/feedback/me" && method === "GET") {
    const last = await env.DB.prepare("SELECT max(created_at) AS t FROM feedback WHERE email = ?1 AND kind = 'form'").bind(email).first<{ t: string | null }>();
    const first = await env.DB.prepare("SELECT min(created_at) AS t FROM runs WHERE email = ?1").bind(email).first<{ t: string | null }>();
    const since = last?.t || "1970-01-01";
    const { results: runs } = await env.DB.prepare(
      "SELECT r.id, r.tool, r.title, r.created_at, c.title AS case_title FROM runs r LEFT JOIN cases c ON c.id = r.case_id WHERE r.email = ?1 AND r.created_at > ?2 ORDER BY r.created_at DESC LIMIT 20",
    )
      .bind(email, since)
      .all<Record<string, string>>();
    const { results: cases } = await env.DB.prepare("SELECT title FROM cases WHERE email = ?1 ORDER BY updated_at DESC LIMIT 3").bind(email).all<{ title: string }>();
    return json({ last_feedback: last?.t || null, first_use: first?.t || null, runs, cases: cases.map((c) => c.title) });
  }
  if (path === "/api/feedback" && method === "GET") {
    if (!isAdmin(env, email)) return fail(403, "Only admins can read feedback.");
    const { results } = await env.DB.prepare("SELECT id, email, kind, step, run_id, answers, created_at FROM feedback ORDER BY created_at DESC LIMIT 1000").all<Record<string, string>>();
    return json(results.map((r) => ({ ...r, answers: JSON.parse(r.answers || "{}") })));
  }

  // Determining the range of your ask: questions, then the tiered ask
  if (path === "/api/range" && method === "POST") {
    if (!(await hasAccepted(env, email))) return fail(403, "Please accept the Terms of Use and Privacy Notice first (reload the page).");
    const body = (await req.json().catch(() => null)) as { caseId?: string; phase?: "questions" | "plan"; answers?: { question: string; answer: string }[] } | null;
    if (!body?.caseId) return fail(400, "Choose a case first.");
    const kase = await loadCase(env, email, body.caseId);
    if (!kase) return fail(404, "That case wasn't found. Save it first.");
    const system = `${playbook}\n\n---\n\n${RANGE_BRIEF}`;
    const ctx = await rangeContext(env, email, kase);
    try {
      if ((body.phase as string) === "case") {
        const needStake = !kase.challenge.stakeholders?.trim();
        const needValue = !kase.challenge.value?.trim();
        const o = await toolCall(
          env,
          `${playbook}\n\n---\n\nMODE: STRENGTHENING THE CASE\nThe user has just written their problem and mission. Do two things. First, work out the rest of the case yourself so the user does not have to: the stakeholder segment (everyone affected, who could pay, partner or give, and who might resist) and the value proposition (what each main stakeholder gains). Base these only on what the case says; do not invent facts. Second, ask exactly 3 short, smart questions that would most sharpen the case before they look at internal and external resources: a missing fact or figure, a stakeholder who could pay or partner, a way the work could earn money. Plain words, under 25 words each.`,
          `${caseLines(kase).join("\n")}\n${needStake ? "" : "The user already gave a stakeholder segment; return stakeholders empty.\n"}${needValue ? "" : "The user already gave a value proposition; return value empty.\n"}Respond only by calling the tool.`,
          CASE_Q_TOOL,
          2500,
        );
        const stakeholders = needStake ? String(o.stakeholders || "").trim() : "";
        const value = needValue ? String(o.value || "").trim() : "";
        if (stakeholders || value) {
          const challenge = { ...kase.challenge, stakeholders: kase.challenge.stakeholders || stakeholders, value: kase.challenge.value || value };
          await env.DB.prepare("UPDATE cases SET challenge = ?1 WHERE id = ?2 AND email = ?3").bind(JSON.stringify(challenge), kase.id, email).run();
        }
        const qs = (Array.isArray(o.questions) ? o.questions : []) as Record<string, unknown>[];
        return json({
          intro: String(o.intro || ""),
          stakeholders,
          value,
          questions: qs.slice(0, 3).map((q, i) => ({ id: `c${i + 1}`, question: String(q.question || ""), why: String(q.why || ""), example: String(q.example || "") })).filter((q) => q.question),
        });
      }
      if (body.phase !== "plan") {
        const o = await toolCall(env, system, `${ctx}\nAsk 2 or 3 creative questions that will help Pippa find business opportunities in this case and set the range of the ask. Respond only by calling the tool.`, RANGE_Q_TOOL, 2500);
        const qs = (Array.isArray(o.questions) ? o.questions : []) as Record<string, unknown>[];
        return json({
          intro: String(o.intro || ""),
          questions: qs.map((q, i) => ({ id: String(q.id || `q${i + 1}`), question: String(q.question || ""), why: String(q.why || ""), example: String(q.example || "") })).filter((q) => q.question),
        });
      }
      if (!(await takeQuota(env, email, "run"))) return fail(429, `You've reached today's limit of ${env.DAILY_RUN_LIMIT || "15"} analyses. It resets at midnight UTC.`);
      const answers = (body.answers || []).filter((a) => a.answer?.trim()).map((a) => `Q: ${a.question}\nA: ${a.answer.trim()}`).join("\n\n");
      const o = await toolCall(env, system, `${ctx}\nTHE USER'S ANSWERS\n${answers || "(none given)"}\n\nBuild the tiered ask. Respond only by calling the tool.`, RANGE_TOOL, 6000);
      const tiers = (Array.isArray(o.tiers) ? o.tiers : []) as Record<string, unknown>[];
      const out = {
        summary: String(o.summary || ""),
        recommended_range: String(o.recommended_range || ""),
        tiers: tiers.map((t) => ({
          name: String(t.name || ""), amount: String(t.amount || ""), reach: String(t.reach || ""), delivers: arr(t.delivers), needs: arr(t.needs),
          costs: (Array.isArray(t.costs) ? t.costs : []).map((c: Record<string, unknown>) => ({ item: String(c.item || ""), amount: String(c.amount || "") })).filter((c: { item: string }) => c.item),
        })),
        already_covered: arr(o.already_covered), self_financing: arr(o.self_financing), before_paying: arr(o.before_paying), still_to_decide: arr(o.still_to_decide),
      };
      if (!out.tiers.length) return fail(502, "Pippa couldn't build the tiers. Try again in a moment.");
      const id = crypto.randomUUID();
      const title = `Range of the ask: ${kase.title}`;
      await env.DB.prepare("INSERT INTO runs (id, email, case_id, tool, title, need, output) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)")
        .bind(id, email, kase.id, "range", title, JSON.stringify({ answers: body.answers || [] }), JSON.stringify(out)).run();
      return json({ id, title, output: out });
    } catch (e) {
      return fail(502, e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  // Full Funder Check on one route from "Where to pursue"
  if (path === "/api/grant-check" && method === "POST") {
    if (!(await hasAccepted(env, email))) return fail(403, "Please accept the Terms of Use and Privacy Notice first (reload the page).");
    const body = (await req.json().catch(() => null)) as { caseId?: string; option?: PursueOption } | null;
    if (!body?.caseId || !body.option?.route) return fail(400, "Choose a route to analyse.");
    const kase = await loadCase(env, email, body.caseId);
    if (!kase) return fail(404, "That case wasn't found. Save it first.");
    if (!(await takeQuota(env, email, "run"))) return fail(429, `You've reached today's limit of ${env.DAILY_RUN_LIMIT || "15"} analyses. It resets at midnight UTC.`);
    const o = body.option;
    const areq: AnalyzeRequest = {
      tool: "funder",
      caseId: kase.id,
      need: {
        purpose: kase.challenge.mission || kase.profile.purpose || kase.title,
        amount: kase.profile.range || "",
        forms: (kase.profile.support || "").split(",").map((t) => t.trim()).filter(Boolean),
        notes: "",
      },
      files: [],
      pasted: { funder: grantBrief(o) },
    };
    try {
      const out = normalizeFunder(await callClaude(env, "funder", "analyze", areq, kase));
      const id = crypto.randomUUID();
      const title = `Funder Check: ${out.funder_name || o.route}`;
      await env.DB.prepare("INSERT INTO runs (id, email, case_id, tool, title, need, output) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)")
        .bind(id, email, kase.id, "funder", title, JSON.stringify({ need: areq.need, answers: [] }), JSON.stringify(out))
        .run();
      return json({ id, title, output: out });
    } catch (e) {
      return fail(502, e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  return fail(404, "Unknown endpoint.");
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(req, env, url);
      } catch (e) {
        console.error(e);
        return fail(500, "Something went wrong on Pippa's side.");
      }
    }
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
