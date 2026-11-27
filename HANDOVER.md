# Care Circle & Loop — Deliverable Handover

**Prepared for:** Southlake Health — Care Management Digital Supports
**Prepared by:** the prototype team
**Status:** Prototype / proof-of-concept · **All data synthetic · No PHI · Nothing leaves the machine**
**Real-AI local run:** `http://localhost:8787` (see §5)

---

## 1. One-paragraph summary

This is a working web prototype of the **care-management loop** for a home-care pilot (Georgina, Southlake). A care manager (CM) opens a patient, **records or pastes a CM–patient conversation**, and the app **locally** (Ollama, no cloud) **splits the speakers, extracts the "care circle"** (every provider / family member / service, plus unmet care *gaps* and safety *risks*), the **CM confirms/edits each item**, the app **closes the loop** (turns each gap into an assigned follow-up and notifies the circle), and lets the **patient control who can see their circle** (PHIPA-style consent + access control). Everything is **client-side + one tiny local backend**; if the AI is offline the app **honestly falls back** to built-in rules and says so.

---

## 2. What's in the box

| File / dir | Role |
|---|---|
| `Southlake_Care_Circle.html` | **The deployed prototype** — single self-contained file (UI + logic + CSS). This is what the local backend serves. |
| `index.html` | Byte copy of the above (so the folder serves cleanly). |
| `backend/server.cjs` | **Zero-dependency Node backend** on `:8787`. Serves the UI **and** the AI API on the *same origin* (avoids https→http mixed-content), and **proxies to Ollama**. |
| `backend/run.sh` | One-shot demo starter: checks Ollama, lists models, pre-warms the model, starts the backend. |
| `AI-SETUP.md` | Short "demo-day" cheat sheet (superseded & expanded by this doc). |
| `README.md` | Original **React+FastAPI spec** (earlier generation) — keep for reference; the live version is the single-file + Ollama one. |
| `src/` (`App.tsx`, `data.ts`, `components/*`) | **Earlier React+Vite+TS generation** of the same prototype. Not the live artifact. |
| `server.py` | Earlier optional **FastAPI** data server (`:8000`). Not used by the live AI path. |
| `patients.json` | Synthetic patient fixture (3 patients). |

> Two generations coexist in this deliverable. **Handover & demo = the single-file version** (`Southlake_Care_Circle.html` + `backend/server.cjs`). The `src/` React tree is the prior iteration; treat it as reference.

---

## 3. The prototype — features & the demo loop

### 3.1 Left-side navigation — the 8 tabs in 3 sections

The left sidebar is the app's top-level structure: **3 sections, 8 tabs**. Picking a patient in **Register** scopes every other tab to that patient.

**Daily work**

| Tab | What it shows |
|---|---|
| **Worklist** (`commandView`) | The CM's daily command view: metric tiles (**My panel**, **Today's actions** + overdue count) and an alert banner — "what do I do today?" |
| **Register** (`registerView`) | The searchable, filterable **patient list** (name · OHIP · next action · owner · source); filter by risk or category, or search text. This is where you pick a patient. |
| **Care plan** (`carePlanView`) | The selected patient's **8-field care plan** — a standing, versioned plan, not a live form. |
| **Care Circle & Loop** (`careCircleView`) | **The heart of the product** — the 6 sub-tabs detailed in 3.2/3.4 (Circle + QR hub · AI Extract · Voice Populate · Patient Card · Consent & Access · Navigator/Transition/Clinical). |

**Coordination**

| Tab | What it shows |
|---|---|
| **Huddle prep** (`huddleView`) | The next team huddle (date/time, chair, supervisor, attendees) with **Export PDF agenda** and **▶ Start meeting mode**. |
| **Loopbacks** (`loopbackView`) | Patient-grouped **loopback** items (after-hours / return-to-loop events), sorted most-recent-first with urgent flagged — where "after-hours call → callback" lives. |
| **Capacity** (`capacityView`) | A **service-capacity / onboarding** board by category (Hospice & on-call, Community nursing, Pharmacy, …) with **stale / blocked** counts, panel reassignment, and an audit log. |

**Admin**

| Tab | What it shows |
|---|---|
| **Team & access** (`teamView`) | **Provider onboarding & access management** (PHIPA circle-of-care, ONE ID authenticated, audited reassignments): **Reassign Maria's panel** and **+ Onboard provider**. |

> **Also reachable (not a sidebar tab):** the **One-page / QR card** (`onePageView`) — a printable coordination one-pager (CM + GP + SDM + latest loopback), reached via **Prepare secure share** in the Patient Card / QR hub.

### 3.2 The six features (what each view does)

All six live in the **Care Circle & Loop** view as sub-tabs, plus the global register. Clicking a patient in the left register loads their full card.

| # | Feature (sub-tab) | What's on screen | Key actions (real buttons) | Real vs. mock | State lives in |
|---|---|---|---|---|---|
| 1 | **Circle of Care** (`circle`) | Hub-and-spoke of the whole circle: every provider / family / service with status (**Connected / Awaiting / Historical**), last-verified date, and owner. The **QR Connection Hub** sits at the top (per-member connected/pending + stats). | `Share` (flip a member to connected), `+ Invite to circle`, `🖨 Print QR card` | Members/status real; QR *delivery* staged | `qrShared` (per patient) + `circleHandoffs` |
| 2 | **AI Extract** (`extract`) | A CM–patient transcript with extracted **members / gaps / risks**, each with a confidence flag and a "needs CM review" checklist. | `Run AI extraction`, `Confirm flagged items` | AI (Ollama) or rule-fallback | `cc:<pid>:ai` / `confirmed` |
| 3 | **Voice Populate** (`voice`) = "Start Visit" | The core AI loop: **record (live mic) or paste** a conversation → **✂ Split speakers (AI)** → **✨ Extract care circle (AI)** → CM confirms/edits → **complexity index** updates. | `▶ Start`, `✂ Split`, `✨ Extract`, `✎ Edit`, `💾 Save`, **`Confirm & close the loop`**, `Discard` | Real (Web Speech + Ollama) | `cc:<pid>:script` / `ai` / `loop` |
| 4 | **Close the loop** (inside Voice) | Turns every open care **gap into an assigned follow-up** (auto-routed: transport→Navigator, hospice/palliative→Palliative team, meds/falls/home→Family-SDM, else→CM), **notifies the circle via QR**, tracks tasks **Assigned → In progress → closed**. | `🔔 Notify circle via QR`, `Open loop tasks →` | Real (client logic) | `cc:<pid>:loop` (survives refresh) |
| 5 | **Patient Card / QR** + **Consent & Access** | "Who to contact" if/then guide; **the patient controls who can see their circle** (Full / Read-only / No access per member), with **revoke** + a **PHIPA audit log**; consent banners for recording, visibility, and QR sharing. | per-member access toggles, `Revoke`, `Confirm consent & send` | Real (toggles + log) | `localStorage` per patient |
| 6 | **Navigator / Transition / Clinical** | 3-layer handoff status (**Task / Service / Need** kept distinct), exception handling (waiting / ineligible / can't contact), and **managed / unmanaged / in-transition** workflow with goal progress — **"deactivate ≠ discharge"**. | `Advance handoff`, `Review transition`, `Record clinical note` | Real (status model) | `circleTransitions` / `circleHandoffs` |

### 3.3 The demo register (5 synthetic patients)

| Patient | Age | Conditions | Register segment | Risk | Top action | Good for showing |
|---|---|---|---|---|---|---|
| **John Karras** ⭐ | 73 M | Stage IV NSCLC · HF NYHA III | 4 – Active | 🔴 red | After-hours dyspnea loopback — review in 24 h | **The full AI loop** (5-person circle, unsigned escalation plan, a clear gap) |
| Rita Feldman | 81 F | Metastatic breast ca · COPD GOLD III | 4 – Identified | 🔴 red | ACP checkpoint missed after 14 days | Missed-checkpoint / follow-up discipline |
| Naveen Patel | 76 M | Advanced Parkinson · mild cognitive impairment | 4 – Identified | 🟠 amber | Caregiver phone unconfirmed in 90 days | Caregiver contact / safety-net gap |
| Grace Lam | 69 F | Pancreatic adeno · CKD stage 4 | 4 – Active | 🟠 amber | Med reconciliation overdue after home-care referral | Medication safety / overdue follow-up |
| William Cho | 84 M | End-stage CHF · CKD5 (no dialysis by choice) | 4 – End-stage / imminent | 🟢 green | Six-week SDM check-in due | Comfort-focused / imminent transition |

> **Lead the demo with John Karras.** He has a rich, realistic 5-person circle (Maria Okafor CM · Dr. Karen Lai GP · S. Tran community nurse · Dr. M. Patel palliative · Helen Karras daughter/SDM), an unsigned escalation plan (4 days overdue), and a clear care gap ("ride to appointments") — so every step of the loop has something real to show.

### 3.4 Detailed view-by-view reference

Each of the six views is a sub-tab under **Care Circle & Loop**; selecting a patient in the left register loads their full card. What each view shows and does:

**① Circle of Care (`circle`) — the "who + where we stand" overview.**
- A **Shared care circle** note at the top (editable) stating the patient's current **blocker** and the CM's **recommendation**.
- **People in this care circle** card: every team member (role + name + connection status `Connected`).
- **Shared care plan** card: the standing goals — *Care preferences*, *ACP / DNR*, *Escalation plan* — each with a state (`Confirmed` / `On file` / `Needs confirmation`).
- **Loop closure snapshot** card: counts of *tasks closed*, *service connection pending*, *patient needs unmet*.
- The **QR Connection Hub** sits above all of this: per-member **connected / pending** status, live stats (QR Connected / Pending), and actions **`Share`** (flip a member to connected + PHIPA log), **`+ Invite to circle`** (add a pending member), **`🖨 Print QR card`**.
- Real: member list, status, QR connection state (persists). Staged: physical QR *delivery* (no real scan link yet).

**② AI Extract (`extract`) — "what the AI thinks changed, for the CM to sign off."**
- A clear banner: **"AI assisted draft · Staff review required — confirm before adding to the record."**
- **Source note** card (the synthetic CM note that triggered the review).
- **Suggested updates** card: AI-extracted editable fields (e.g. *Change in condition*, *Follow-up*, *Escalation*) with a **Confirm flagged items** action; unconfirmed items are flagged, not written.
- This is the "the model proposes, the human decides" principle made explicit: nothing reaches the record until the CM confirms.

**③ Voice Populate / "Start Visit" (`voice`) — the core AI loop.**
- **Input:** 🎙 live mic (browser **Web Speech API**) **or** paste a transcript.
- **✂ Split speakers (AI):** Ollama *diarizes* the raw blob into **CM vs Patient** turns with correct punctuation.
- **✨ Extract care circle (AI):** Ollama returns **members + care gaps + safety risks**; each renders as a card with a confidence tag.
- **✎ Edit / 💾 Save:** the CM corrects any field (edits persist per-patient).
- **Confirm & close the loop:** turns every open **gap into an assigned follow-up** and locks the circle (see 3.5).
- A **Care complexity index** updates live from the extraction.

**④ Patient Card / contact card (`patientCard`).**
- A plain-language **who-to-contact** card: patient name/age/segment, **care manager + phone**, **after-hours guidance** ("use the escalation plan; call 911 for emergencies"), and a coordination summary.
- **Print**, and **Prepare secure share** → routes to **Consent & Access** (the patient must confirm before the card goes out — see ⑤).

**⑤ Consent & Access (patient control).**
- **Consent banners:** conversation recording (granted, auto-stops, 30-day retention), care-circle visibility (who has read access), and **QR one-pager sharing** (pending → **[Confirm consent & send]**).
- **Access control list:** each circle member with a **Full / Read-only / No access** selector + **Revoke**; every change writes a **PHIPA audit-log** entry.
- This is the patient's decision surface: *they* choose who sees their circle; the app enforces + logs it.

**⑥ Navigator / Transition / Clinical — the "does the loop actually close" tracking.**
- **Navigator:** handoff items (CM → CHR tasks → Navigator) where **Task, Service, and Need are tracked separately**; **Update outcomes** advances each (Task→Closed, Service→Connected, Need→Met).
- **Transition:** current status (**Active care management** vs **Ready for managed follow-up**), **goals met (N of 3) + %**, stability days, next check-in — embodying **"deactivate ≠ discharge."**
- **Clinical:** a family-reported change → **CM in-scope assessment** → hospital-partner coordination. Explicit scope note: *the CM acts within RN scope and does not diagnose or replace the clinical team.*

### 3.5 How the loop closes (state model & data flow)

The whole product is one pipeline; every stage persists per-patient (`cc:<pid>:…`) so it **survives a refresh**:

```
transcript (record/paste)  ──►  diarize (CM vs Patient)  ──►  extract (members + gaps + risks)
        cc:<pid>:script            (Ollama /diarize)              (Ollama /extract, rule-fallback)
                                                            cc:<pid>:ai
   CM confirms/edits  ──►  "Confirm & close the loop"  ──►  each GAP → a task routed to an owner
        cc:<pid>:confirmed          cc:<pid>:loop                  + 🔔 notify circle via QR
                                                                          + Open loop tasks → (Assigned → In progress)
```

- **Gap → task routing** (deterministic, client-side): *transport/ride → Navigator · Karen*; *hospice/palliative → Palliative team*; *meds/falls/home/caregiver → Family/SDM · Helen*; *everything else → CM · Maria Okafor*.
- **Complexity index** = deterministic function of (members, gaps, risks) → Low / Medium / High / Complex band. Not an LLM call.
- **Human-in-the-loop is the point:** the model *proposes*; the CM *decides*. Offline, the extractor is replaced by a **rule-based fallback** and the UI **says so** ("AI offline · built-in rules") — it never pretends.

### 3.6 Worked example — what the AI I/O looks like (John Karras)

To set expectations, here is a representative input and what the AI returns for John (illustrative; a bigger model returns more complete results):

**Raw transcript (as recorded, unpunctuated):**
```
hi john checking in after the after hours call how are you feeling
im a bit short of breath at night dr patel at southlake sees me for the chemo and the comfort plan
my gp is dr karen lai at georgina my daughter helen is helping with the meds but shes getting tired
my home nurse comes on tuesdays and we still need a ride to appointments the escalation plan hasnt been signed yet
```
**After ✂ Split (diarize):** CM: *"Hi John, checking in after the after-hours call. How are you feeling?"* · Patient: *"I'm a bit short of breath at night. Dr. Patel at Southlake sees me… my daughter Helen is helping with the meds… we still need a ride to appointments. The escalation plan hasn't been signed yet."*

**After ✨ Extract:**
- **Members:** Dr. M. Patel (palliative · Southlake), Dr. Karen Lai (GP · Georgina), Helen Karras (daughter / SDM), home nurse (S. Tran · atHome), John Karras (patient)
- **Gaps:** "ride to appointments not arranged" · "escalation plan unsigned"
- **Risks:** after-hours dyspnea · SDM (Helen) exhausted

> **Framing to keep consistent with stakeholders:** the model *proposes*, the CM *decides*. Quality scales with the model size (§7) — on a 1B model expect the draft to occasionally miss a member or gap; on 8B/14B it is materially more complete. Either way the CM's confirm step is what makes it trustworthy.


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
- **Same-origin serving.** `server.cjs` serves both the UI and the API on `:8787`, so opening `http://localhost:8787` gives real AI with **no mixed-content block**.
- **Complexity index** is computed **client-side** from the extraction (deterministic; not the LLM).
- **State is per-patient `localStorage`** — refresh-safe; clearing site data resets the demo.

---

## 5. How to run it

**Local, real AI (the run path):** on the demo machine,
```bash
cd .../care-circle-loop
ollama serve                     # if not already running (once)
ollama list                      # see which model/tags are actually pulled
# start with a model you HAVE — either of these:
OLLAMA_MODEL=gemma3:1b bash backend/run.sh        # smallest & fastest, best default on an 8GB box
# or, on a bigger machine:
OLLAMA_MODEL=llama3.1:latest bash backend/run.sh  # larger, slower; use the exact tag from `ollama list`
```
Open **`http://localhost:8787`** → Care Circle & Loop → Voice Populate. The status line reads **`Local AI online · Ollama <your model>`** (green).

> **Green = Ollama is reachable, not necessarily that your exact model loaded.** `/health` now checks the **exact tag** (a tag-less name resolves to `:latest`). If `OLLAMA_MODEL` is a tag you haven't pulled (e.g. `llama3.1:8b` when only `llama3.1:latest` is there), `/health` reports `modelAvailable:false` with a hint to `ollama pull` it (or switch to a tag you have). With the wrong/missing tag, extraction silently returns empty even though the light is green.

**Mode C — local UI only, external Ollama:** run the backend pointing at another Ollama host (a dedicated on-site box — see §7):
```bash
OLLAMA_URL=http://ai-box:11434 OLLAMA_MODEL=<a tag you pulled, e.g. qwen2.5:14b> node backend/server.cjs
```

---

## 6. Connecting Ollama on *their* PC (step by step)

This is how Southlake enables the AI part on a normal PC. All steps local; **no cloud account**.

**Step 1 — install Ollama**
- **Windows:** download `OllamaSetup.exe` from `https://ollama.com/download`, run it. It installs and starts a local Ollama server on **`http://localhost:11434`** automatically.
- **macOS:** download the `.pkg` from `ollama.com` (or `brew install ollama`).
- **Linux:** `curl -fsSL https://ollama.com/install.sh | sh`.
- Confirm it's running: `ollama list` (PowerShell / Terminal) and/or `curl http://localhost:11434/api/tags`.

**Step 2 — pull a model** (choose per §7):
```bash
ollama pull gemma3:1b       # small/fast default — reliable on an 8GB machine
# ollama pull llama3.1:8b  # or a bigger one on a larger box
ollama list                 # note the EXACT tag Ollama installed
```
> **Use the exact tag that shows in `ollama list`.** `ollama pull llama3.1` may install `llama3.1:latest`, not `llama3.1:8b`. Disk/RAM needed is in the §7 table — pick the largest model the machine can hold; on an 8GB box the 1B default is the safe choice.

**Step 3 — start the backend + UI** (from the project folder):
```bash
# Windows (PowerShell):
$env:OLLAMA_MODEL="gemma3:1b"; node backend\server.cjs
# macOS / Linux:
OLLAMA_MODEL=gemma3:1b bash backend/run.sh     # or: OLLAMA_MODEL=gemma3:1b node backend/server.cjs
```
(substitute your own `OLLAMA_MODEL` for the tag you pulled in Step 2). It prints "starting backend on :8787". **The backend serves both the UI and the AI API on the same origin.**

**Step 4 — verify the AI is really on**
```bash
curl -s http://localhost:8787/health
# → {"ok":true,"ollama":"http://localhost:11434","model":"gemma3:1b","modelAvailable":true}
#   if modelAvailable is false, a "hint" tells you which tag to `ollama pull`
```
Then open **`http://localhost:8787`**, go to Care Circle → Voice Populate: the status line must read **`Local AI online · Ollama <your model>`** (green). Try **Paste transcript → ✨ Extract** and watch real structured candidates return.

**If Ollama lives on a *different* box** (recommended, §7): set `OLLAMA_URL=http://<host>:11434` when starting the backend. The page is served over `http://localhost:8787`, so it can reach a plain-http Ollama at that URL — point `OLLAMA_URL` at the host where Ollama runs for real AI.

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

**Recommendation.** For production use Southlake should run a **larger local model** — a **drop-in change** (just set `OLLAMA_MODEL`; no code changes; keeps the **no-cloud / PHI-stays-on-site** constraint). **Pick by machine tier (RAM):**

> **8 GB workstation → `gemma3:1b` (1B).** 16 GB / dedicated box → `llama3.1:8b` / 8–9B. 32 GB / GPU box → `qwen2.5:14b` (14B). GPU workstation → `llama3.1:70b`. Bigger = better extraction but slower + more RAM; **1B is the reliable floor.**

| Tier — fits on | Model | disk (Q4) | RAM | Inference (CPU) | Notes |
|---|---|---|---|---|---|
| **T1 · 8 GB workstation** | `gemma3:1b` ⭐ (what we tested) | ~0.5 GB | ~2–3 GB | fast (~5–15 s) | the safe default on an 8 GB box; extraction sometimes incomplete → "AI drafts, CM confirms" |
| **T2 · 16 GB / dedicated on-site box** | **`llama3.1:8b`** ⭐ recommended | ~4.9 GB | ~8 GB | ~15–45 s | best quality/size; our stated production target |
| T2 · 16 GB | `gemma2:9b` / `mistral:7b` | ~5 GB | ~8 GB | ~15–45 s | good alternatives |
| **T3 · 32 GB / GPU box** | **`qwen2.5:14b`** ⭐ | ~9 GB | ~16 GB | ~40–90 s | clearly better structured extraction; fewer missed members |
| **T4 · GPU workstation** | `llama3.1:70b` | ~40 GB | ~48 GB+ | GPU only | highest quality; needs a GPU box |

> **On an 8 GB box, don't set it to 8B just because it "fits."** An 8B model's ~8 GB RAM barely fits and, on CPU, it thrashes / can hang — we saw exactly that. **On 8 GB, use `gemma3:1b`** (or the tag that's actually there from `ollama list`); move to 8–14B only when you have **≥16 GB** (or a GPU).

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
