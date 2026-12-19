# Checklist E2E — OCR gratuito NeuroLeitor

Marque após o redeploy do patch `tesseract.js` em dependencies.

## Pré-requisitos

- [ ] Redeploy Render (Root = `server`) após merge em `main`
- [ ] Env: `OCR_PROVIDER=local` (sem chave paga)
- [ ] Frontend: https://neuro-leitor.vercel.app com `VITE_API_URL` apontando ao Render

## Testes

| # | Teste | Pass |
|---|--------|------|
| 1 | `curl` health → ok true | [ ] |
| 2 | Upload PNG texto PT via `/api/process` | [ ] |
| 3 | Resposta com `provider: "tesseract"` | [ ] |
| 4 | UI badge tesseract | [ ] |
| 5 | Visualizar mostra texto coerente | [ ] |
| 6 | Upload PDF → mock esperado (mime-not-image) até item PDF | [ ] |

## Se falhar (mock)

1. Logs Render: mensagem `[ocr] tesseract falhou`  
2. Imagem &lt; 2 MB, boa resolução  
3. Confirmar `npm ls tesseract.js` no build  
4. Aguardar cold start (1–2 min no free) e repetir  

© DcsProducer®
