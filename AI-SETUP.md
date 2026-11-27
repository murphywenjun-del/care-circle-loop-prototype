# Real-AI Mode — how to run it on demo day

This prototype ships with a **genuinely functional** AI loop, not just a simulation:

| Piece | What's real | When it's "on" |
|---|---|---|
| **Voice → AI extraction** | Real local **Ollama** (`gemma3:1b`) parses the CM–patient conversation and returns structured care-circle candidates + gaps + risks | backend running (see below) |
| **Live transcription** | Browser **Web Speech API** — the mic actually transcribes you speaking | Chrome + the site on `https` (GH Pages) or `localhost` |
| **Patient decides who sees their info** | Patient Control "who can see" toggles / Revoke / Limit **change the page** | always |
| **State persistence** | Confirmed extractions + Patient Control choices **survive refresh** (per-patient `localStorage`) | always |
| **Care complexity index** | Computed live from the extracted members / gaps / risks | after an extraction |

**Graceful degradation (the demo never breaks):** if the Ollama backend is offline, the
"✨ Extract care circle (AI)" button falls back to a built-in **rule-based** extractor and
labels it honestly — `Local AI offline · built-in rules in use` — instead of pretending.
So the flow works even with zero setup; the backend just makes it *actually* AI.

## Demo-day setup (2 steps, all on your machine)

1. **Start Ollama** (once): `ollama serve` — confirm the model is present: `ollama list`
   (you need `gemma3:1b`, the lightweight local model from the CCDM project).
2. **Start the backend + UI** (each demo session):
   ```bash
   cd ".../prototypes/care-circle-loop"
   bash backend/run.sh          # checks Ollama, pre-warms the model, serves the UI + API on :8787
   ```
   Then open **`http://localhost:8787`** — the backend serves the prototype UI *and* the AI
   API on the same origin, so there's no https→http mixed-content block and real AI works.
   (The public GH Pages URL is shareable but, on an https origin, the browser blocks the local
   API call — it honestly degrades to built-in rules. Use `http://localhost:8787` for the real-AI demo.)

## Then, in the browser

- Open the site (GH Pages `…/care-circle-loop-prototype/` **on the same machine** as the
  backend, so `http://localhost:8787` is reachable).
- Care Circle & Loop → **Voice Populate**. The status line should read
  `Local AI online · Ollama gemma3:1b` (green).
- Either **🎙 Live mic** (speak the conversation — real transcription) or **📋 Paste
  transcript** (type/paste it), then **✨ Extract care circle (AI)**.
- Watch it pull real candidate members/gaps/risks, then **CM confirms / edits** each item
  (Edit → Save). The **Care complexity** index updates, and everything **persists on refresh**.
- Patient Control tab: toggle "who can see my care circle" — the page updates and **remembers
  it across refreshes**.

## Notes / honest limits
- `gemma3:1b` is a 1B local model: extraction is fast (~5–15 s) but sometimes incomplete or
  slightly off — that's *on purpose* and is the PPT framing: **the AI drafts, a human (the CM)
  confirms.** Don't promise perfect extraction; say "the model proposes, the CM reviews."
- **Live mic** needs Chrome (or Edge) and a secure context (the GH Pages URL is https, so it
  works there). Firefox/Safari Web Speech support varies; use the Paste path as the reliable
  fallback.
- Data is **synthetic**. Nothing leaves this machine — Ollama + the backend are both local.
- The public GH Pages site **has no backend by design**; opened on a machine without
  `:8787` it honestly shows `AI offline · built-in rules`. Running `backend/run.sh` on the
  demo machine is what turns it on.

## Quick checks
```bash
curl -s localhost:8787/health        # {"ok":true,...,"modelAvailable":true}
curl -s localhost:8787/extract -X POST -H 'Content-Type: application/json' \
  -d '{"transcript":"my oncologist Dr Patel saw me, my daughter Helen helps","context":{"patientName":"John"}}'
```
