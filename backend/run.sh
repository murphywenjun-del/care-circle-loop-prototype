#!/usr/bin/env bash
# Southlake Care Circle & Loop — start the local AI backend for a demo.
# Usage:  bash backend/run.sh            (default: gemma3:1b)
#         OLLAMA_MODEL=llama3.1:latest bash backend/run.sh   (bigger model, slower)
set -e
cd "$(dirname "$0")/.."

echo "== 1. Ollama running? =="
if ! curl -s --max-time 3 http://localhost:11434/api/tags >/dev/null; then
  echo "  Ollama is NOT running. Start it first:  ollama serve   (or it may auto-start)"
fi
MODELS=$(curl -s --max-time 4 http://localhost:11434/api/tags | grep -o '"name":"[^"]*"' || true)
echo "  available models: ${MODELS:-<none>}"

MODEL="${OLLAMA_MODEL:-gemma3:1b}"
echo "== 2. pre-warming ${MODEL} (first call is slow) =="
curl -s --max-time 60 -X POST http://localhost:11434/api/generate \
  -d "{\"model\":\"${MODEL}\",\"prompt\":\"ok\",\"stream\":false,\"options\":{\"num_predict\":2}}" >/dev/null || echo "  (pre-warm skipped / model not pulled — try: ollama pull ${MODEL})"

echo "== 3. starting backend on :8787 (also serves the UI) =="
echo "   Then open:   http://localhost:8787"
echo "   (the backend serves the prototype UI AND the AI API on the same origin, so no mixed-content issues)"
echo "   Flow: Care Circle & Loop -> Voice Populate -> 'Paste transcript' or 'Live mic' -> 'Extract care circle (AI)'."
OLLAMA_MODEL="${MODEL}" PORT="${PORT:-8787}" node server.cjs
