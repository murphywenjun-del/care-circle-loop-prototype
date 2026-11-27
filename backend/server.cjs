#!/usr/bin/env node
/**
 * Southlake Care Circle & Loop — local AI backend (zero-dependency Node).
 *
 * Runs on the presenter's machine on demo day. The static frontend
 * (GitHub Pages) calls this; if it's not running, the frontend falls back
 * to a built-in rule-based extractor so the demo still works.
 *
 * Usage:
 *   node backend/server.js
 *   OLLAMA_MODEL=gemma3:1b node backend/server.js   # pick a different local model
 *
 * Endpoints:
 *   GET  /health   -> Ollama reachability + models
 *   POST /extract  -> { transcript, context? } -> structured care-extraction JSON
 */

const http = require('http');
const { URL } = require('url');
const fs = require('fs');
const path = require('path');

const OLLAMA = process.env.OLLAMA_URL || 'http://localhost:11434';
const MODEL = process.env.OLLAMA_MODEL || 'gemma3:1b';
const PORT = process.env.PORT || 8787;

const SYSTEM_PROMPT =
  'Extract the care circle from this care conversation: every person, provider, family member, or service involved, plus unmet care needs (gaps) and safety concerns (risks). ' +
  'Reply only with JSON: {"members":[{"name":string,"role":string,"org":string,"relationship":string,"desc":string,"confidence":"high|medium|low"}],"gaps":[string],"risks":[]}. ' +
  'desc = a short phrase about what this person does in the care (their role, frequency, or institution, exactly as stated). Include the patient themselves as role "patient". ' +
  'gaps = care needs, follow-ups, or things not yet arranged/confirmed that are mentioned. Do not invent names that are not in the conversation. ' +
  'Example: input "I see Dr Patel at Southlake for chemo every other week, and my daughter Helen helps with my meds. I still need a ride to appointments." -> ' +
  '{"members":[{"name":"Dr Patel","role":"doctor","org":"Southlake","relationship":"oncologist","desc":"chemo every other week","confidence":"high"},{"name":"Helen","role":"daughter","org":"","relationship":"family / SDM","desc":"helps with medication","confidence":"high"},{"name":"John","role":"patient","org":"","relationship":"self","desc":"the patient","confidence":"high"}],"gaps":["ride to appointments not arranged"],"risks":[]}';

const DIARIZE_PROMPT =
  'This is a raw, unpunctuated transcript of a one-on-one conversation between a care manager (CM, Maria Okafor) and a patient (John Karras). ' +
  'Split it into clearly separated speaker turns — one turn per speaker-change, so expect SEVERAL short turns that alternate between CM and Patient. ' +
  'Add correct punctuation. Attribute each turn to "CM" (the care manager asking/checking) or "Patient" (John answering); use "Other" only for a genuine third party. ' +
  'Do not add or remove facts; keep every sentence exactly once. Reply only with JSON: {"turns":[{"speaker":"CM","text":"..."},{"speaker":"Patient","text":"..."}]}. ' +
  'Example: input "hi john who do you see and who helps you at home i see dr patel for my chemo and my daughter helps with my meds" -> ' +
  '{"turns":[{"speaker":"CM","text":"Hi John, who do you see, and who helps you at home?"},{"speaker":"Patient","text":"I see Dr. Patel for my chemo, and my daughter helps with my meds."}]}';

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

async function health() {
  const out = { ok: true, ollama: OLLAMA, model: MODEL };
  try {
    const r = await fetch(OLLAMA + '/api/tags', { signal: AbortSignal.timeout(4000) });
    const d = await r.json();
    out.models = (d.models || []).map((m) => m.name);
    // Ollama resolves a tag-less name to ":latest". Match the EXACT tag so a
    // green "modelAvailable" means this model will actually load, not merely
    // that a sibling tag in the same family exists (e.g. llama3.1:8b while only
    // llama3.1:latest is pulled).
    const norm = MODEL.includes(':') ? MODEL : MODEL + ':latest';
    out.modelAvailable = out.models.includes(norm);
    if (!out.modelAvailable) {
      out.hint = 'Model "' + MODEL + '" is not pulled. Run: ollama pull ' + norm + '  — or set OLLAMA_MODEL to a tag from `ollama list` (e.g. ' + out.models.join(', ') + ').';
    }
  } catch (e) {
    out.ok = false;
    out.error = 'Ollama unreachable: ' + e.message;
    out.models = [];
  }
  return out;
}

function parseJSON(text) {
  if (typeof text === 'string') {
    const m = text.match(/\{[\s\S]*\}/);
    if (m) {
      try { return JSON.parse(m[0]); } catch (_) {}
    }
    try { return JSON.parse(text); } catch (_) {}
  } else if (text && typeof text === 'object') {
    return text;
  }
  return null;
}

async function extract(input) {
  const transcript = String((input && input.transcript) || '').trim();
  const context = (input && input.context) || {};
  if (!transcript) {
    return { ok: true, model: MODEL, source: 'empty', data: { members: [], gaps: [], risks: [], summary: 'No transcript provided.' } };
  }
  const userPrompt =
    'Patient: ' + (context.patientName || 'unknown') + '\n' +
    transcript + '\nReturn the JSON now.';

  const r = await fetch(OLLAMA + '/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      format: 'json',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt }
      ],
      options: { temperature: 0.1, num_predict: 350 }
    }),
    signal: AbortSignal.timeout(150000)
  });
  const d = await r.json();
  let text = (d && d.message && d.message.content) || '';
  let data = parseJSON(text);
  if (!data || !Array.isArray(data.members)) {
    // normalize: accept either {members:...} or a bare array
    data = {
      members: Array.isArray(data) ? data : (Array.isArray(data && data.members) ? data.members : []),
      gaps: (data && data.gaps) || [],
      risks: (data && data.risks) || [],
      summary: (data && data.summary) || text
    };
  }
  return { ok: true, model: MODEL, source: 'ollama', raw: text, data };
}

async function diarize(input) {
  const transcript = String((input && input.transcript) || '').trim();
  const context = (input && input.context) || {};
  if (!transcript) return { ok: true, model: MODEL, source: 'empty', turns: [] };
  const userPrompt =
    'Patient: ' + (context.patientName || 'John Karras') + '\n' +
    'CM: ' + (context.cmName || 'Maria Okafor') + '\nRAW TRANSCRIPT:\n' + transcript + '\nReturn the JSON now.';
  const r = await fetch(OLLAMA + '/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      messages: [
        { role: 'system', content: DIARIZE_PROMPT },
        { role: 'user', content: userPrompt }
      ],
      options: { temperature: 0.1, num_predict: 480 }
    }),
    signal: AbortSignal.timeout(150000)
  });
  const d = await r.json();
  let text = (d && d.message && d.message.content) || '';
  let obj = parseJSON(text);
  let turns = (obj && Array.isArray(obj.turns)) ? obj.turns : (Array.isArray(obj) ? obj : []);
  turns = turns
    .map((t) => ({
      speaker: t.speaker === 'CM' || t.speaker === 'Patient' ? t.speaker : 'Other',
      text: String(t.text || t.sentence || '').trim()
    }))
    .filter((t) => t.text);
  var fellBack = !turns.length;
  if (fellBack) turns = [{ speaker: 'Other', text: transcript }];
  return { ok: true, model: MODEL, source: fellBack ? 'fallback' : 'ollama', raw: text, turns };
}

const server = http.createServer(async (req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  const u = new URL(req.url, 'http://localhost:' + PORT);

  if (u.pathname === '/health') {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(await health()));
    return;
  }

  // Serve the single-file UI over http so a browser at http://localhost:PORT can
  // reach the API on the SAME origin (no https→http mixed-content block).
  if (u.pathname === '/' && req.method === 'GET') {
    const root = path.join(__dirname, '..');
    const cand = [path.join(root, 'Southlake_Care_Circle.html'), path.join(root, 'index.html')].filter((f) => fs.existsSync(f));
    if (cand.length) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(fs.readFileSync(cand[0]));
    } else {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<h1>care-circle backend</h1><p>UI file not found. API: <code>/health</code>, <code>POST /extract</code>.</p>');
    }
    return;
  }

  if (u.pathname === '/extract' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', async () => {
      let input = {};
      try { input = JSON.parse(body || '{}'); } catch (_) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: false, error: 'body must be JSON' }));
        return;
      }
      res.setHeader('Content-Type', 'application/json');
      try {
        const out = await extract(input);
        res.end(JSON.stringify(out));
      } catch (e) {
        res.end(JSON.stringify({ ok: false, model: MODEL, error: e.message, data: null }));
      }
    });
    return;
  }

  if (u.pathname === '/diarize' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', async () => {
      let input = {};
      try { input = JSON.parse(body || '{}'); } catch (_) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ ok: false, error: 'body must be JSON' }));
        return;
      }
      res.setHeader('Content-Type', 'application/json');
      try {
        const out = await diarize(input);
        res.end(JSON.stringify(out));
      } catch (e) {
        res.end(JSON.stringify({ ok: false, model: MODEL, error: e.message, turns: [] }));
      }
    });
    return;
  }

  res.statusCode = 404;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ ok: false, error: 'not found' }));
});

server.listen(PORT, () => {
  console.log('[care-circle backend] listening on http://localhost:' + PORT);
  console.log('[care-circle backend] Ollama: ' + OLLAMA + ' · model: ' + MODEL);
  console.log('[care-circle backend] try: curl http://localhost:' + PORT + '/health');
});
