import type { AnalyzeRequest, CaseRecord, RangeQuestions, RangeResult, ClarifyResult, FunderResult, PursueOption, PursueResult, ResourcesResult, RunRecord, SearchRequest, SearchResult } from "../shared/types";

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers || {}) },
    credentials: "same-origin",
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* non-JSON, e.g. an Access login page */
  }
  if (!res.ok) {
    const msg = (data as { error?: string } | null)?.error;
    throw new Error(msg || (res.status === 401 ? "Your session expired. Reload the page to sign in again." : `Request failed (${res.status}).`));
  }
  return data as T;
}

export const api = {
  me: () => call<{ email: string; admin: boolean; online?: boolean; accepted: boolean; termsVersion: string }>("/api/me"),
  pursue: (caseId: string) => call<{ id: string; title: string; output: PursueResult }>("/api/pursue", { method: "POST", body: JSON.stringify({ caseId }) }),
  grantCheck: (caseId: string, option: PursueOption) =>
    call<{ id: string; title: string; output: FunderResult }>("/api/grant-check", { method: "POST", body: JSON.stringify({ caseId, option }) }),
  caseQuestions: (caseId: string) => call<RangeQuestions & { stakeholders?: string; value?: string }>("/api/range", { method: "POST", body: JSON.stringify({ caseId, phase: "case" }) }),
  rangeQuestions: (caseId: string) => call<RangeQuestions>("/api/range", { method: "POST", body: JSON.stringify({ caseId, phase: "questions" }) }),
  rangePlan: (caseId: string, answers: { question: string; answer: string }[]) =>
    call<{ id: string; title: string; output: RangeResult }>("/api/range", { method: "POST", body: JSON.stringify({ caseId, phase: "plan", answers }) }),
  feedback: (b: { kind: "quick" | "form"; step?: string; runId?: string; answers: Record<string, unknown> }) =>
    call<{ ok: true }>("/api/feedback", { method: "POST", body: JSON.stringify(b) }),
  feedbackMe: () =>
    call<{ last_feedback: string | null; first_use: string | null; runs: { id: string; tool: string; title: string; created_at: string; case_title: string | null }[]; cases: string[] }>("/api/feedback/me"),
  feedbackList: () => call<{ id: string; email: string; kind: string; step: string; run_id: string | null; answers: Record<string, unknown>; created_at: string }[]>("/api/feedback"),
  search: (b: SearchRequest) => call<{ id: string; title: string; output: SearchResult }>("/api/search", { method: "POST", body: JSON.stringify(b) }),
  consent: () => call<{ ok: true }>("/api/consent", { method: "POST" }),
  deleteMyData: () => call<{ ok: true }>("/api/me/data", { method: "DELETE" }),
  cases: () => call<CaseRecord[]>("/api/cases"),
  saveCase: (c: Partial<CaseRecord>) => call<{ id: string }>("/api/cases", { method: "POST", body: JSON.stringify(c) }),
  deleteCase: (id: string) => call<{ ok: true }>(`/api/cases/${id}`, { method: "DELETE" }),
  runs: () => call<RunRecord[]>("/api/runs"),
  run: (id: string) => call<RunRecord>(`/api/runs/${id}`),
  deleteAllRuns: () => call<{ ok: true }>("/api/runs", { method: "DELETE" }),
  deleteRun: (id: string) => call<{ ok: true }>(`/api/runs/${id}`, { method: "DELETE" }),
  clarify: (req: AnalyzeRequest) => call<ClarifyResult>("/api/clarify", { method: "POST", body: JSON.stringify(req) }),
  ask: (runId: string, messages: { role: "user" | "assistant"; content: string }[]) =>
    call<{ answer: string; followups: string[] }>("/api/ask", { method: "POST", body: JSON.stringify({ runId, messages }) }),
  analyze: (req: AnalyzeRequest) =>
    call<{ id: string; title: string; output: FunderResult | ResourcesResult }>("/api/analyze", { method: "POST", body: JSON.stringify(req) }),
};
