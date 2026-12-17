const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";

export type FileType = "pdf" | "image" | "audio" | "text" | "unknown";

export interface ProcessResult {
  sessionId: string;
  sessionToken?: string;
  job: { id: string; filename: string; type: FileType; status: string; progress: number; result?: string; meta?: Record<string, unknown> };
  text: string;
  correctedText: string;
  corrections: CorrectionItem[];
  meta: Record<string, unknown>;
}

export interface CorrectionItem {
  id: string;
  original: string;
  suggestion: string;
  type: "ocr" | "spelling" | "grammar" | "context";
  confidence: number;
  fixed: boolean;
}

export interface HealthStatus {
  ok: boolean;
  service: string;
  version: string;
  phase: number;
  providers: { ocr: string; asr: string; correction: string };
  timestamp: string;
}

let sessionId: string | null =
  typeof localStorage !== "undefined" ? localStorage.getItem("neuro-session-id") : null;
// Token de posse da sessão: prova de que a sessão é deste navegador.
// Sem ele a API responde 404; nunca compartilhe este valor.
let sessionToken: string | null =
  typeof localStorage !== "undefined" ? localStorage.getItem("neuro-session-token") : null;

function rememberSession(id: string, token?: string) {
  sessionId = id;
  localStorage.setItem("neuro-session-id", id);
  if (token) {
    sessionToken = token;
    localStorage.setItem("neuro-session-token", token);
  }
}

function forgetSession() {
  sessionId = null;
  sessionToken = null;
  localStorage.removeItem("neuro-session-id");
  localStorage.removeItem("neuro-session-token");
}

function headers(extra: Record<string, string> = {}) {
  const h: Record<string, string> = { ...extra };
  if (sessionId) h["X-Session-Id"] = sessionId;
  if (sessionToken) h["X-Session-Token"] = sessionToken;
  return h;
}

export async function checkHealth(): Promise<HealthStatus | null> {
  try {
    const res = await fetch(`${API_URL}/api/health`, { signal: AbortSignal.timeout(45000) });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export async function ensureSession(): Promise<string> {
  if (sessionId && sessionToken) {
    try {
      const res = await fetch(`${API_URL}/api/sessions/${sessionId}`, {
        headers: headers(),
      });
      if (res.ok) return sessionId;
      forgetSession(); // expirada ou sem posse: nasce uma nova
    } catch {}
  }
  const res = await fetch(`${API_URL}/api/sessions`, { method: "POST" });
  if (!res.ok) throw new Error("Falha ao criar sessão");
  const data = await res.json();
  rememberSession(data.id, data.sessionToken);
  return data.id;
}

export interface OwnSession {
  id: string;
  jobs?: { id: string; filename?: string; status?: string }[];
  corrections?: unknown[];
  createdAt?: string;
  updatedAt?: string;
}

// Só a própria sessão é visível — a listagem pública foi removida.
export async function getOwnSession(): Promise<OwnSession | null> {
  if (!sessionId || !sessionToken) return null;
  const res = await fetch(`${API_URL}/api/sessions/${sessionId}`, {
    headers: headers(),
  });
  if (!res.ok) return null;
  return res.json();
}

export async function deleteOwnSession(): Promise<boolean> {
  if (!sessionId || !sessionToken) return false;
  const res = await fetch(`${API_URL}/api/sessions/${sessionId}`, {
    method: "DELETE",
    headers: headers(),
  });
  if (res.ok) forgetSession();
  return res.ok;
}

export async function processFile(file: File): Promise<ProcessResult> {
  await ensureSession();
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_URL}/api/process`, { method: "POST", headers: headers(), body: form });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `Process failed: ${res.status}`);
  }
  const data: ProcessResult = await res.json();
  if (data.sessionId) rememberSession(data.sessionId, data.sessionToken);
  return data;
}

export async function correctText(text: string) {
  await ensureSession().catch(() => null);
  const res = await fetch(`${API_URL}/api/correct`, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ text, sessionId }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || "Correction failed");
  }
  return res.json();
}

export function getApiUrl() { return API_URL; }
export function getSessionId() { return sessionId; }
