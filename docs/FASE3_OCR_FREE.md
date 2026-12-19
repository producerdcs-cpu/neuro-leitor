# Fase 3 — OCR gratuito (sem API paga)

**Data:** 2026-12-19 · **Marca:** DcsProducer® · **Repo:** neuro-leitor

## Princípio

Fase 3 **não exige** OpenAI nem créditos. O caminho canônico é:

1. `OCR_PROVIDER=local`
2. Dependência **`tesseract.js`** (agora em `dependencies`, não optional)
3. Upload de **imagem** (`image/png`, `image/jpeg`, `image/webp`)
4. Badge na UI: **`tesseract`** (sucesso) ou **`local-mock`** (fallback)

PDF nativo e Whisper/Vision ficam para itens seguintes da Fase 3.

## Render (plano free)

| Item | Valor |
|------|--------|
| Root Directory | `server` |
| Build | `npm install` (instala tesseract.js) |
| Start | `npm start` |
| Env | `OCR_PROVIDER=local` · **sem** `OPENAI_API_KEY` |
| Risco | Cold start lento · possível OOM em imagens grandes · rate limit |

**Dica:** use PNG/JPEG com texto nítido, &lt; 2 MB, para o free tier.

## Roteiro E2E (2)

### A) Health

```bash
curl -sS https://neuro-leitor.onrender.com/api/health
```

Esperado: `"ok":true` e `"providers":{"ocr":"local",...}`.

### B) OCR via API (imagem)

```bash
# Gere um PNG com texto ou use uma foto de documento legível
curl -sS -F "file=@./amostra.png" \
  https://neuro-leitor.onrender.com/api/process
```

No JSON de resposta, procure o campo do provider OCR:

| provider | Significado |
|----------|-------------|
| `tesseract` | **OK** — OCR real gratuito |
| `local-mock` | Fallback — ver logs Render (`tesseract falhou` / `mime-not-image`) |
| `openai` | Só se configurou chave (pago) |

### C) UI (Vercel)

1. Abra https://neuro-leitor.vercel.app  
2. Confirme header **Sistema Online**  
3. Upload de **imagem** (não PDF neste teste)  
4. Badge do provider deve mostrar **tesseract** (ou mock + motivo)  
5. Texto extraído visível em **Visualizar**

### D) Logs no Render

Após o upload, nos logs do serviço:

- `[ocr] tesseract.js carregado` → install OK  
- `[ocr] provider=tesseract` → sucesso  
- `[ocr] tesseract falhou → local-mock:` → investigar memória/timeout  

## Critério de pronto (item 1 da Fase 3)

- [ ] Health 200 com `ocr: local`  
- [ ] Pelo menos um upload de imagem com **`provider: tesseract`**  
- [ ] UI mostra badge tesseract (não só mock)  
- [ ] Sem `OPENAI_API_KEY` obrigatória  

## Fora deste item (próximos)

- PDF → texto (biblioteca free / pipeline separado)  
- ASR Whisper self-host (pesado no free)  
- Vision caption  

© DcsProducer® Creative Studio
