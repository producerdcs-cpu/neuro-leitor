import { Router } from "express";
import multer from "multer";
import { randomUUID, randomBytes, createHash, timingSafeEqual } from "crypto";
import { processFile } from "../services/pipeline.js";
import { runCorrection } from "../services/correction.js";
import {
  createSession,
  getSession,
  saveSession,
  listSessions,
  deleteSession,
  purgeExpiredSessions,
} from "../store/sessions.js";

// --- Contenção Gate Aegis (2026-12-11) ---
// Sessões deixam de ser públicas: cada sessão nasce com um token de posse
// (32 bytes aleatórios) devolvido uma única vez ao cliente; o servidor
// guarda só o hash SHA-256. Sem posse, a API responde 404 (não confirma
// existência). Listagem só com token administrativo de ambiente.

const MAX_UPLOAD_BYTES =
  Math.max(1, Number(process.env.MAX_UPLOAD_MB) || 10) * 1024 * 1024;
const RATE_LIMIT_PER_HOUR = Math.max(
  1,
  Number(process.env.PROCESS_RATE_LIMIT_PER_HOUR) || 10
);
const RATE_WINDOW_MS = 60 * 60 * 1000;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
});

const router = Router();

// Rate limit em memória, por IP e por rota sensível. Mitigação por
// instância — teto duro pede limite na borda/provedor.
const hits = new Map();
function rateLimit(bucket) {
  return (req, res, next) => {
    const now = Date.now();
    const key = `${bucket}:${req.ip || req.socket?.remoteAddress || "unknown"}`;
    const recent = (hits.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
    if (recent.length >= RATE_LIMIT_PER_HOUR) {
      res.set("Retry-After", String(Math.ceil(RATE_WINDOW_MS / 1000)));
      return res
        .status(429)
        .json({ error: "Muitas requisições. Tente novamente mais tarde." });
    }
    recent.push(now);
    hits.set(key, recent);
    next();
  };
}

function hashToken(token) {
  return createHash("sha256").update(String(token)).digest();
}

function safeEqualHex(aHex, bBuffer) {
  try {
    const a = Buffer.from(String(aHex || ""), "hex");
    return a.length === bBuffer.length && timingSafeEqual(a, bBuffer);
  } catch {
    return false;
  }
}

function issueSession() {
  purgeExpiredSessions();
  const sessionToken = randomBytes(32).toString("base64url");
  const session = createSession(hashToken(sessionToken).toString("hex"));
  return { session, sessionToken };
}

function hasPossession(req, session) {
  const token = req.headers["x-session-token"];
  if (!token || !session?.ownerTokenHash) return false;
  return safeEqualHex(session.ownerTokenHash, hashToken(token));
}

function isAdmin(req) {
  const expected = process.env.ADMIN_TOKEN;
  const provided = req.headers["x-admin-token"];
  if (!expected || !provided) return false; // falha fechado sem variável
  return safeEqualHex(hashToken(expected).toString("hex"), hashToken(provided));
}

function publicSession(session) {
  if (!session) return session;
  const { ownerTokenHash, ...rest } = session;
  return rest;
}

// Validação de tipo por conteúdo (magic bytes), não pelo MIME declarado.
function detectContentKind(buffer) {
  if (!buffer?.length) return null;
  const head = buffer.subarray(0, 16);
  const ascii = (s, off = 0) =>
    head.subarray(off, off + s.length).toString("latin1") === s;
  if (ascii("%PDF-")) return "pdf";
  if (head[0] === 0x89 && ascii("PNG", 1)) return "image";
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "image";
  if (ascii("GIF8")) return "image";
  if (ascii("RIFF") && ascii("WEBP", 8)) return "image";
  if (ascii("RIFF") && ascii("WAVE", 8)) return "audio";
  if (ascii("ID3") || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0))
    return "audio";
  if (ascii("OggS")) return "audio";
  if (ascii("ftyp", 4)) return "audio"; // m4a/mp4
  const sample = buffer.subarray(0, 4096);
  if (!sample.includes(0)) {
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(sample);
      return "text";
    } catch {
      return null;
    }
  }
  return null;
}

const KIND_MIME = {
  pdf: "application/pdf",
  image: "image/png",
  audio: "audio/mpeg",
  text: "text/plain",
};

router.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "neuro-leitor-api",
    version: "0.2.0",
    phase: 2,
    providers: {
      ocr: process.env.OCR_PROVIDER || "local",
      asr: process.env.ASR_PROVIDER || "local",
      correction: process.env.CORRECTION_PROVIDER || "local",
    },
    timestamp: new Date().toISOString(),
  });
});

router.post("/sessions", rateLimit("sessions"), (_req, res) => {
  const { session, sessionToken } = issueSession();
  res.status(201).json({ ...publicSession(session), sessionToken });
});

// Listagem pública removida: só administração, falhando fechado.
router.get("/sessions", (req, res) => {
  if (!isAdmin(req)) return res.status(404).json({ error: "Not found" });
  purgeExpiredSessions();
  res.json({ sessions: listSessions().map(publicSession) });
});

router.get("/sessions/:id", (req, res) => {
  const session = getSession(req.params.id);
  if (!session || (!hasPossession(req, session) && !isAdmin(req))) {
    return res.status(404).json({ error: "Session not found" });
  }
  res.json(publicSession(session));
});

router.delete("/sessions/:id", (req, res) => {
  const session = getSession(req.params.id);
  if (!session || (!hasPossession(req, session) && !isAdmin(req))) {
    return res.status(404).json({ error: "Session not found" });
  }
  deleteSession(req.params.id);
  res.json({ ok: true });
});

function uploadSingle(req, res, next) {
  upload.single("file")(req, res, (err) => {
    if (err) {
      const status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      return res.status(status).json({
        error:
          status === 413
            ? "Arquivo acima do tamanho máximo permitido."
            : "Upload inválido.",
      });
    }
    next();
  });
}

router.post("/process", rateLimit("process"), uploadSingle, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Arquivo obrigatório (field: file)" });
    }
    const kind = detectContentKind(req.file.buffer);
    if (!kind) {
      return res.status(415).json({
        error: "Tipo de arquivo não aceito. Envie PDF, imagem, áudio ou texto.",
      });
    }

    let sessionId = req.headers["x-session-id"] || req.body.sessionId;
    let session = sessionId ? getSession(sessionId) : null;
    let issuedToken = null;
    if (session && !hasPossession(req, session)) {
      // Sessão de outra pessoa (ou antiga, sem posse): não confirma
      // existência nem anexa nada a ela; nasce uma sessão nova.
      session = null;
      sessionId = null;
    }
    if (!session) {
      const issued = issueSession();
      session = issued.session;
      sessionId = session.id;
      issuedToken = issued.sessionToken;
    }

    const jobId = randomUUID();
    const job = {
      id: jobId,
      sessionId,
      filename: req.file.originalname,
      type: "unknown",
      status: "processing",
      progress: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    session.jobs.push(job);
    saveSession(session);

    const result = await processFile({
      buffer: req.file.buffer,
      mime: KIND_MIME[kind],
      filename: req.file.originalname,
      onProgress: (p) => {
        job.progress = p;
        job.updatedAt = new Date().toISOString();
      },
    });

    job.type = result.type;
    job.status = "done";
    job.progress = 100;
    job.result = result.correctedText || result.text;
    job.meta = result.meta;
    job.updatedAt = new Date().toISOString();

    if (result.corrections?.length) {
      session.corrections = [...(session.corrections || []), ...result.corrections];
    }
    saveSession(session);

    res.json({
      sessionId,
      ...(issuedToken ? { sessionToken: issuedToken } : {}),
      job,
      text: result.text,
      correctedText: result.correctedText,
      corrections: result.corrections,
      meta: result.meta,
    });
  } catch (err) {
    console.error("[process]", err);
    res.status(500).json({ error: "Falha ao processar o arquivo." });
  }
});

router.post("/correct", rateLimit("correct"), async (req, res) => {
  try {
    const text = req.body?.text;
    if (typeof text !== "string" || text.length > 20000) {
      return res
        .status(400)
        .json({ error: "Body { text: string } obrigatório (máx. 20000 caracteres)" });
    }
    const result = await runCorrection(text);
    const sessionId = req.headers["x-session-id"] || req.body.sessionId;
    if (sessionId) {
      const session = getSession(sessionId);
      if (session && hasPossession(req, session)) {
        session.corrections = [...(session.corrections || []), ...result.items];
        saveSession(session);
      }
    }
    res.json(result);
  } catch (err) {
    console.error("[correct]", err);
    res.status(500).json({ error: "Falha na correção." });
  }
});

export default router;
