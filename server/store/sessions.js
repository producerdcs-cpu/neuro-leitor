import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { randomUUID } from "crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIR = process.env.SESSION_DIR || path.join(__dirname, "sessions");
const RETENTION_DAYS = Math.max(
  1,
  Number(process.env.SESSION_RETENTION_DAYS) || 30
);
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function ensureDir() {
  if (!fs.existsSync(DIR)) fs.mkdirSync(DIR, { recursive: true });
}

function sessionPath(id) {
  // Só UUID: bloqueia travessia de caminho via id forjado.
  if (!UUID_RE.test(String(id || ""))) return null;
  return path.join(DIR, `${id}.json`);
}

export function createSession(ownerTokenHash = null) {
  ensureDir();
  const now = new Date().toISOString();
  const session = {
    id: randomUUID(),
    // Só o hash do token de posse; o token em si nunca é gravado.
    ownerTokenHash,
    jobs: [],
    corrections: [],
    createdAt: now,
    updatedAt: now,
  };
  fs.writeFileSync(sessionPath(session.id), JSON.stringify(session, null, 2));
  return session;
}

export function getSession(id) {
  ensureDir();
  const p = sessionPath(id);
  if (!p || !fs.existsSync(p)) return null;
  try {
    return JSON.parse(fs.readFileSync(p, "utf-8"));
  } catch {
    return null;
  }
}

export function saveSession(session) {
  ensureDir();
  const p = sessionPath(session.id);
  if (!p) throw new Error("Invalid session id");
  session.updatedAt = new Date().toISOString();
  fs.writeFileSync(p, JSON.stringify(session, null, 2));
  return session;
}

export function listSessions(limit = 20) {
  ensureDir();
  return fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      try {
        return JSON.parse(fs.readFileSync(path.join(DIR, f), "utf-8"));
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
    .slice(0, limit);
}

export function deleteSession(id) {
  const p = sessionPath(id);
  if (p && fs.existsSync(p)) fs.unlinkSync(p);
  return true;
}

// Retenção: sessões vencidas (inclui as antigas, sem token de posse)
// são apagadas e o expurgo fica registrado em log.
export function purgeExpiredSessions(now = Date.now()) {
  ensureDir();
  const cutoff = now - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  let removed = 0;
  for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith(".json"))) {
    try {
      const s = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf-8"));
      const ts = Date.parse(s.updatedAt || s.createdAt || "");
      if (!Number.isNaN(ts) && ts < cutoff) {
        fs.unlinkSync(path.join(DIR, f));
        removed += 1;
      }
    } catch {
      // arquivo ilegível não derruba o expurgo
    }
  }
  if (removed > 0) {
    console.log(
      `[sessions] retenção ${RETENTION_DAYS}d: ${removed} sessão(ões) expirada(s) removida(s)`
    );
  }
  return removed;
}
