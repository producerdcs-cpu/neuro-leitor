import express from "express";
import cors from "cors";
import api from "./routes/api.js";

const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || "0.0.0.0";
const isProd = process.env.NODE_ENV === "production";

// CORS falhando fechado (Gate Aegis): em produção, CORS_ORIGIN é
// obrigatório, sem curinga e só com origens válidas — sem isso a API
// não sobe, em vez de aceitar qualquer origem com credenciais.
const rawOrigins = process.env.CORS_ORIGIN || (isProd ? "" : "http://localhost:5173");
const allowedOrigins = rawOrigins.split(",").map((s) => s.trim()).filter(Boolean);
if (isProd) {
  const invalid =
    allowedOrigins.length === 0 ||
    allowedOrigins.includes("*") ||
    allowedOrigins.some((o) => {
      try {
        const u = new URL(o);
        return u.protocol !== "https:" && u.hostname !== "localhost";
      } catch {
        return true;
      }
    });
  if (invalid) {
    console.error(
      "[boot] CORS_ORIGIN ausente ou inválido em produção (curinga não é aceito). Encerrando sem subir."
    );
    process.exit(1);
  }
}

const app = express();

app.use(
  cors({
    origin(origin, cb) {
      // Requests sem Origin (curl, health checks, same-origin)
      if (!origin) return cb(null, true);
      if (allowedOrigins.includes(origin)) {
        return cb(null, true);
      }
      // Em dev libera qualquer localhost
      if (!isProd && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        return cb(null, true);
      }
      cb(new Error(`CORS blocked: ${origin}`));
    },
    exposedHeaders: ["X-Session-Id"],
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));

app.get("/", (_req, res) => {
  res.json({
    name: "NeuroLeitor API",
    phase: 2,
    version: "0.2.1",
    env: isProd ? "production" : "development",
    docs: {
      health: "GET /api/health",
      process: "POST /api/process (multipart file)",
      correct: "POST /api/correct { text }",
      sessions: "POST /api/sessions (token de posse); GET|DELETE /api/sessions/:id com X-Session-Token",
    },
    privacy:
      "Sessões guardam jobs/correções por até 30 dias (SESSION_RETENTION_DAYS) e só são acessíveis com o token de posse; exclua a qualquer momento com o token. Não envie dados pessoais sensíveis.",
  });
});

app.use("/api", api);

app.use((err, _req, res, _next) => {
  console.error(err);
  const isCors = err.message?.startsWith("CORS");
  // Erro genérico ao cliente; detalhe só no log.
  res
    .status(isCors ? 403 : 500)
    .json({ error: isCors ? "Origem não permitida." : "Erro interno." });
});

app.listen(PORT, HOST, () => {
  console.log(`\n  🧠 NeuroLeitor API v0.2.1 — Fase 2`);
  console.log(`  → http://${HOST}:${PORT}`);
  console.log(`  → health: http://${HOST}:${PORT}/api/health`);
  console.log(`  → CORS: ${allowedOrigins.join(", ")}\n`);
});
