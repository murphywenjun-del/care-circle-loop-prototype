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
  'Extract the people, roles and organizations mentioned in this care conversation. ' +
  'Reply only with JSON: {"members":[{"name":string,"role":string,"org":string,"relationship":string,"confidence":string}],"gaps":[string],"risks":[string]}. ' +
  'confidence is "high","medium" or "low". gaps = care needs/follow-ups mentioned. risks = safety concerns mentioned. ' +
  'Do not invent names not in the conversation. ' +
  'Example: input "I saw Dr Smith and my daughter Jane" -> ' +
  '{"members":[{"name":"Dr Smith","role":"doctor","org":"","relationship":"my doctor","confidence":"high"},{"name":"Jane","role":"daughter","org":"","relationship":"family","confidence":"high"}],"gaps":[],"risks":[]}';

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
    const base = MODEL.split(':')[0];
    out.modelAvailable = out.models.some((n) => n.split(':')[0] === base || n === MODEL);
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
      options: { temperature: 0.1, num_predict: 700 }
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

  res.statusCode = 404;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ ok: false, error: 'not found' }));
});

server.listen(PORT, () => {
  console.log('[care-circle backend] listening on http://localhost:' + PORT);
  console.log('[care-circle backend] Ollama: ' + OLLAMA + ' · model: ' + MODEL);
  console.log('[care-circle backend] try: curl http://localhost:' + PORT + '/health');
});
