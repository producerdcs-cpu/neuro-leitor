/**
 * NeuroLeitor OCR — caminho gratuito (Fase 3)
 * - Padrão: tesseract.js (por+eng) em imagens
 * - Fallback: local-mock (com log explícito)
 * - Opcional pago: OCR_PROVIDER=openai + OPENAI_API_KEY (não obrigatório)
 */
const OPENAI_KEY = process.env.OPENAI_API_KEY || "";
const PROVIDER = (process.env.OCR_PROVIDER || "local").toLowerCase();

export async function runOCR(buffer, mime = "image/png", filename = "file") {
  if (PROVIDER === "openai" && OPENAI_KEY) {
    try {
      return await ocrOpenAI(buffer, mime, filename);
    } catch (err) {
      console.warn("[ocr] openai falhou, tentando tesseract:", err?.message || err);
    }
  }
  return ocrLocal(buffer, mime, filename);
}

async function ocrLocal(buffer, mime, filename) {
  const isImage = typeof mime === "string" && mime.startsWith("image/");

  if (!isImage) {
    console.warn(
      `[ocr] mime=${mime} não é image/* — Tesseract de imagem não se aplica; usando local-mock (PDF = item futuro Fase 3)`
    );
    return mockResult(buffer, mime, filename, "mime-not-image");
  }

  try {
    const Tesseract = await import("tesseract.js");
    console.info(`[ocr] tesseract.js carregado · arquivo=${filename} · mime=${mime}`);
    const result = await Tesseract.recognize(buffer, "por+eng", {
      logger: (m) => {
        if (m?.status === "recognizing text" && m.progress != null) {
          // log esparso para não floodar o free tier
          if (Math.round(m.progress * 10) % 5 === 0) {
            console.info(`[ocr] progresso ${Math.round(m.progress * 100)}%`);
          }
        }
      },
    });
    const text = (result?.data?.text || "").trim();
    const conf = result?.data?.confidence ?? 0;
    console.info(
      `[ocr] provider=tesseract · conf=${conf} · words=${text.split(/\s+/).filter(Boolean).length}`
    );
    return {
      provider: "tesseract",
      text: text || `[OCR] Sem texto legível em ${filename}`,
      confidence: Math.min(1, Math.max(0, conf / 100)),
      pages: 1,
      words: text.split(/\s+/).filter(Boolean).length,
      filename,
    };
  } catch (err) {
    console.warn(
      "[ocr] tesseract falhou → local-mock:",
      err?.message || String(err)
    );
    return mockResult(buffer, mime, filename, err?.message || "tesseract-error");
  }
}

function mockResult(buffer, mime, filename, reason) {
  const sizeKb = Math.round((buffer?.length || 0) / 1024);
  return {
    provider: "local-mock",
    text:
      `Documento processado (local-mock): ${filename}\n` +
      `Tipo: ${mime} · ${sizeKb} KB\n` +
      `Motivo do fallback: ${reason}\n` +
      `NeuroLeitor — caminho gratuito. Instale tesseract.js no deploy e use image/png ou image/jpeg.\n` +
      `«Plataforma de Inteligência Bioneural.»`,
    confidence: 0.5,
    pages: mime === "application/pdf" ? 3 : 1,
    words: 48,
    filename,
    fallbackReason: reason,
  };
}

async function ocrOpenAI(buffer, mime, filename) {
  const b64 = buffer.toString("base64");
  const dataUrl = `data:${mime};base64,${b64}`;
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Extraia todo o texto legível. Responda só com o texto.",
            },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
      max_tokens: 2000,
    }),
  });
  if (!res.ok) throw new Error(`OpenAI OCR failed: ${res.status}`);
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content || "";
  return {
    provider: "openai",
    text,
    confidence: 0.95,
    pages: 1,
    words: text.split(/\s+/).filter(Boolean).length,
    filename,
  };
}
