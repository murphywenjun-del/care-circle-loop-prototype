# Care Circle & Loop — Deliverable Handover

**Prepared for:** Southlake Health — Care Management Digital Supports
**Prepared by:** Ivy Team (prototype authors)
**Status:** Prototype / proof-of-concept · **All data synthetic · No PHI · Nothing leaves the machine**
**Repo:** `github.com/murphywenjun-del/care-circle-loop-prototype` (branches: `main` = source, `gh-pages` = live site)
**Live (public, no-AI fallback):** `https://murphywenjun-del.github.io/care-circle-loop-prototype/`
**Real-AI local run:** `http://localhost:8787` (see §5)

---

## 1. One-paragraph summary

This is a working web prototype of the **care-management loop** for a home-care pilot (Georgina, Southlake). A care manager (CM) opens a patient, **records or pastes a CM–patient conversation**, and the app **locally** (Ollama, no cloud) **splits the speakers, extracts the "care circle"** (every provider / family member / service, plus unmet care *gaps* and safety *risks*), the **CM confirms/edits each item**, the app **closes the loop** (turns each gap into an assigned follow-up and notifies the circle), and lets the **patient control who can see their circle** (PHIPA-style consent + access control). Everything is **client-side + one tiny local backend**; if the AI is offline the app **honestly falls back** to built-in rules and says so.

---

## 2. What's in the box

| File / dir | Role |
|---|---|
| `Southlake_Care_Circle.html` | **The deployed prototype** — single self-contained file (UI + logic + CSS). This is what's live on GitHub Pages and what the local backend serves. |
| `index.html` | Byte copy of the above (so the repo serves cleanly). |
| `backend/server.cjs` | **Zero-dependency Node backend** on `:8787`. Serves the UI **and** the AI API on the *same origin* (avoids https→http mixed-content), and **proxies to Ollama**. |
| `backend/run.sh` | One-shot demo starter: checks Ollama, lists models, pre-warms the model, starts the backend. |
| `AI-SETUP.md` | Short "demo-day" cheat sheet (superseded & expanded by this doc). |
| `README.md` | Original **React+FastAPI spec** (earlier generation) — keep for reference; the live version is the single-file + Ollama one. |
| `src/` (`App.tsx`, `data.ts`, `components/*`) | **Earlier React+Vite+TS generation** of the same prototype. Not the live artifact. |
| `server.py` | Earlier optional **FastAPI** data server (`:8000`). Not used by the live AI path. |
| `patients.json` | Synthetic patient fixture (3 patients). |

> Two generations coexist in the repo. **Handover & demo = the single-file version** (`Southlake_Care_Circle.html` + `backend/server.cjs`). The `src/` React tree is the prior iteration; treat it as reference.

---

## 3. The prototype — features & the demo loop

Six care views, each a "feature" the CM works in:

1. **Circle of Care** — hub-and-spoke of all providers/services (active / awaiting / historical, last-verified, owner).
2. **AI Extract (Voice Populate)** — record or paste a CM–patient conversation → **Ollama splits speakers** (CM vs Patient) → **Ollama extracts the care circle** (members + care *gaps* + safety *risks*) → CM **confirms/edits** each item → **complexity index** computed live.
3. **Close the loop** — "Confirm & close the loop" turns every open care **gap into an assigned follow-up** (auto-routed to the right owner: transport→Navigator, hospice→Palliative team, meds/falls→Family/SDM, else→CM), **notifies the circle via QR**, and tracks the tasks (Assigned → In progress → closed). Persists across refresh.
4. **Patient Card / QR Hub** — "who to contact" if/then guide + a **QR Connection Hub** (per-member connected/pending status, share/invite, print card).
5. **Patient Control & Consent** — the patient toggles **who can see their circle** (Full / Read-only / No access, per member) with **revoke + PHIPA audit log**; consent banners for recording, visibility, and QR one-pager sharing.
6. **Navigator / Transition** — 3-layer handoff status (**Task / Service / Need** are distinct), exception handling, and "deactivate ≠ discharge" managed/unmanaged transition.

**The loop, end to end (the thing to demo):**
`Start Visit → 🎙 record / paste → ✂ split speakers (AI) → ✨ extract care circle (AI) → CM confirms/edits → ✓ Confirm & close the loop (gaps → assigned follow-ups) → 🔔 notify circle via QR → follow-ups In progress`.

---

## 4. Architecture

```
 Browser (single-file HTML)
   │  Web Speech API (live mic, Chrome/Edge)
   │  localStorage  → per-patient cc:<pid>:* (extraction, confirmed circle,
   │                   patient-control choices, closed-loop + QR state) — survives refresh
   │
   ├─ OLLAMA online ─► POST /extract, /diarize ─► backend/server.cjs (:8787) ─► Ollama (:11434) ─► LLM (local)
   │
   └─ OLLAMA offline ─► built-in rule-based extractor (ccHeuristic) — labeled "AI offline · built-in rules"
```

**Key properties**
- **No cloud.** Ollama + the backend run **on the presenter's machine**; PHI (even synthetic) never leaves it.
- **Graceful, honest degradation.** No backend → the app still works with rules and **says so** (never pretends).
- **Same-origin serving.** `server.cjs` serves both the UI and the API on `:8787`, so opening `http://localhost:8787` gives real AI with **no mixed-content block**. (Opening the public **https** GitHub Pages URL on a machine *without* `:8787` correctly degrades to rules.)
- **Complexity index** is computed **client-side** from the extraction (deterministic; not the LLM).
- **State is per-patient `localStorage`** — refresh-safe; clearing site data resets the demo.

---

## 5. How to run it

**Mode A — public, no AI (zero setup):** open the GitHub Pages URL. Works, but AI shows *"AI offline · built-in rules."* Fine for layout/flow; not for the real-AI demo.

**Mode B — local, real AI (the demo path):** on the demo machine,
```bash
cd .../care-circle-loop
ollama serve                     # if not already running (once)
OLLAMA_MODEL=llama3.1:8b bash backend/run.sh    # serves UI + AI on :8787
```
Open **`http://localhost:8787`** → Care Circle & Loop → Voice Populate. The status line should read **`Local AI online · Ollama llama3.1:8b`** (green).

**Mode C — local UI only, external Ollama:** run the backend pointing at another Ollama host (a dedicated on-site box — see §7):
```bash
OLLAMA_URL=http://ai-box:11434 OLLAMA_MODEL=qwen2.5:14b node backend/server.cjs
```

---

## 6. Connecting Ollama on *their* PC (step by step)

This is how Southlake enables the AI part on a normal PC. All steps local; **no cloud account**.

**Step 1 — install Ollama**
- **Windows:** download `OllamaSetup.exe` from `https://ollama.com/download`, run it. It installs and starts a local Ollama server on **`http://localhost:11434`** automatically.
- **macOS:** download the `.pkg` from `ollama.com` (or `brew install ollama`).
- **Linux:** `curl -fsSL https://ollama.com/install.sh | sh`.
- Confirm it's running: `ollama list` (PowerShell / Terminal) and/or `curl http://localhost:11434/api/tags`.

**Step 2 — pull a model** (choose per §7; e.g. Llama 3.1 8B):
```bash
ollama pull llama3.1:8b
ollama list            # confirm "llama3.1:8b" is present
```
> Disk/RAM needed is in the table in §7 — pick the largest model the machine can hold.

**Step 3 — start the backend + UI** (from the repo folder):
```bash
# Windows (PowerShell):
$env:OLLAMA_MODEL="llama3.1:8b"; node backend\server.cjs
# macOS / Linux:
OLLAMA_MODEL=llama3.1:8b bash backend/run.sh     # or: OLLAMA_MODEL=llama3.1:8b node backend/server.cjs
```
It prints "starting backend on :8787". **The backend serves both the UI and the AI API on the same origin.**

**Step 4 — verify the AI is really on**
```bash
curl -s http://localhost:8787/health
# → {"ok":true,"ollama":"http://localhost:11434","model":"llama3.1:8b","modelAvailable":true,...}
```
Then open **`http://localhost:8787`**, go to Care Circle → Voice Populate: the status line must read **`Local AI online · Ollama llama3.1:8b`** (green). Try **Paste transcript → ✨ Extract** and watch real structured candidates return.

**If Ollama lives on a *different* box** (recommended, §7): set `OLLAMA_URL=http://<host>:11434` when starting the backend. (Note: opening the **https** GitHub Pages site cannot call a plain-**http** Ollama for mixed-content reasons — use the `http://localhost:8787` backend-served page, or run the backend on that host, for real AI.)

### Useful knobs (no code edits)
| Knob | Default | What it changes |
|---|---|---|
| `OLLAMA_MODEL` | `gemma3:1b` | Which local model the backend calls. **Set this to your chosen model.** |
| `OLLAMA_URL` | `http://localhost:11434` | Where Ollama runs (same PC or a dedicated on-site box). |
| `PORT` | `8787` | Backend port. |
| `window.__CC_AI_BACKEND` | auto (relative / `http://localhost:8787`) | In-browser override of the backend URL. |
| `AI_MODEL` (in HTML) | `gemma3:1b` | Label only; the real model comes from `/health`. |

---

## 7. AI model: what we used, why, and what we recommend

**What the team used for testing — and the constraint.** Our test machine ran **`gemma3:1b`** (a **1-billion-parameter** local model) **because the test PC's disk storage (and memory) could not comfortably hold a larger model.** A 1B model is fast and small but its extraction is **occasionally incomplete or slightly off** — that's *by design in the demo* (the framing is always: **"the AI drafts, the human CM confirms"**).

**Recommendation.** For production use Southlake should run a **larger local model** — this is a **drop-in change** (just set `OLLAMA_MODEL`; no code changes, and it keeps the **"no cloud / PHI stays on-site"** constraint intact). In order:

| Model | Approx. disk (Q4) | RAM needed | Inference (CPU) | Notes |
|---|---|---|---|---|
| `gemma3:1b` (what we tested) | ~0.5 GB | ~2–3 GB | fast (~5–15 s) | minimum; extraction sometimes incomplete |
| **`llama3.1:8b`** ⭐ recommended | ~4.9 GB | ~8 GB | ~15–45 s | best quality/size; our stated production target |
| `gemma2:9b` / `mistral:7b` | ~5 GB | ~8 GB | ~15–45 s | good alternatives |
| **`qwen2.5:14b`** | ~9 GB | ~16 GB | ~40–90 s | clearly better structured extraction; fewer missed members |
| `llama3.1:70b` | ~40 GB | ~48 GB+ | GPU only | highest quality; needs a GPU box |

**Best practice for handover:** put the bigger model on a **dedicated on-site "PHI-safe AI box"** (ideally with a GPU, e.g. 12–16 GB VRAM → 8B/14B run in seconds), and point the backend at it:
```bash
OLLAMA_URL=http://<ai-box>:11434 OLLAMA_MODEL=qwen2.5:14b node backend/server.cjs
```
This (a) removes the disk ceiling of each workstation, (b) makes extraction fast + reliable, and (c) keeps PHI strictly on-site. Do **not** substitute a cloud LLM API — that would breach the on-site-PHI constraint.

> **Honest expectation-setting for any stakeholder:** even a strong local model *proposes*; the CM *decides*. Never promise "perfect extraction" — the human-in-the-loop confirm step is a feature, not a fallback.

---

## 8. What's real vs. what's mocked (be transparent)

| Capability | Real? | Notes |
|---|---|---|
| Ollama extraction / diarization | **Real** (when `:8787` backend + Ollama running) | structured JSON, human-confirms |
| Live mic transcription | **Real** — browser **Web Speech API** | Chrome/Edge + secure context; **Paste transcript** is the reliable fallback |
| Speaker split, care-circle extract, complexity index | **Real** (AI + client-side compute) | complexity is deterministic, not LLM |
| Confirmed circle / patient-control / closed-loop + QR state | **Real** — `localStorage`, survives refresh | per-patient |
| QR *delivery* / scanning, "QR connected" | **Mock/staged** | status toggles + PHIPA log; no real QR link yet |
| ConnectingOntario handoff, PDF export, confirm-emails | **Mock** (now route / copy / print — real next-step, not a fake claim) | labelled in-app |
| Patient data | **Synthetic** | 3 fictional patients; **no PHI** |

---

## 9. Known limitations & open items

- **Model quality** scales with the model (§7) — 1B is the demo floor; 8B/14B is the target.
- **Live mic** needs Chrome/Edge + a secure context; Firefox/Safari Web Speech varies → use **Paste transcript** as the reliable path.
- **CPU latency** for 8B/14B — use a GPU box or accept ~15–90 s.
- **Single-file HTML is large** (~450 KB) — fine for a prototype, not a production build path.
- **Open product items:** (a) QR delivery mechanism still unconfirmed (Miro D2 §09) — currently staged; (b) "Invite to circle" adds a pending member in-session but is not yet persisted across refresh; (c) larger model on a dedicated box.

---

## 10. Verification checklist (do these before a demo)

```bash
ollama list                                   # your model is present
curl -s localhost:8787/health                 # {"ok":true,"modelAvailable":true,...}
curl -s localhost:8787/extract -X POST -H 'Content-Type: application/json' \
  -d '{"transcript":"I see Dr Patel at Southlake for chemo; my daughter Helen helps with meds; I still need a ride to appointments","context":{"patientName":"John Karras"}}'
# → structured members / gaps / risks
```
In `http://localhost:8787`: Care Circle → Voice Populate → status **green "Local AI online · Ollama <model>"** → record/paste → ✂ split → ✨ extract → **✓ Confirm & close the loop** → follow-ups assigned → 🔔 notify.

---

## 11. Contacts & next steps

- **Prototype owners:** Team 27
- **Primary contact:** Team 27 *(add a named owner + email for Southlake's records)*
- **Suggested next steps for Southlake:**
  1. Provision the on-site AI box (§7) with **`llama3.1:8b`** (min) or **`qwen2.5:14b`** (better).
  2. Re-run the verification checklist (§10) on that box.
  3. Confirm the **QR delivery** mechanism (Miro D2 §09) so the staged QR step can go real.
  4. Decide data flow: keep synthetic, or wire to a staging EMR/registry (PHI-safe).

---

*All patient names and data in this prototype are synthetic. The system is local-only by design: Ollama and the backend run on-site; no PHI is transmitted to any cloud service.*
