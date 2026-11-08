const fs = require("fs");
const path = require("path");
const { GoogleGenAI } = require("@google/genai");
const { DRAFT_RESPONSE_SCHEMA, isValidDraftResponse } = require("../public/lib/responseSchema");
const { buildUserMessage } = require("./promptBuilder");

// gemini-3.8-flash ("our most intelligent Flash model") does internal
// reasoning/"thinking" by default and took 70-120s to answer even a
// one-line prompt in testing — way past any reasonable request timeout.
// gemini-3.5-flash-lite has no such "thinking" step: same JSON-schema
// output, same quality for this task, ~3-6s instead.
const MODEL = "gemini-3.5-flash-lite";
const TIMEOUT_MS = 20000;

var systemInstruction = fs.readFileSync(path.join(__dirname, "..", "public", "prompts", "system.txt"), "utf8");
var client = null;
function getClient() {
  // Lazily constructed so a missing GEMINI_API_KEY only breaks the first
  // actual AI-mode request, not server startup (template mode must still work).
  if (!client) { client = new GoogleGenAI({}); }
  return client;
}

function withTimeout(promise, ms) {
  var timeoutId;
  var timeout = new Promise(function (_, reject) {
    timeoutId = setTimeout(function () { reject(new Error("TIMEOUT")); }, ms);
  });
  return Promise.race([promise, timeout]).finally(function () { clearTimeout(timeoutId); });
}

async function callGeminiOnce(userMessage) {
  const interaction = await getClient().interactions.create({
    model: MODEL,
    input: userMessage,
    system_instruction: systemInstruction,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: DRAFT_RESPONSE_SCHEMA
    }
  });
  return JSON.parse(interaction.output_text);
}

// Classifies a failed attempt once, into a single `kind`, instead of
// re-deriving "is this a timeout / bad JSON / something else" separately
// for logging, the retry decision, and the final response.
function classifyFailure(err) {
  if (err && err.message === "TIMEOUT") { return "timeout"; }
  if (err instanceof SyntaxError || (err && err.message === "INVALID_SHAPE")) { return "malformed"; }
  return "other";
}

var FAILURE_RESPONSES = {
  timeout: { status: 504, error: "timeout", message: "AI 服務回應逾時，請稍後再試一次。" },
  malformed: { status: 502, error: "invalid_ai_response", message: "AI 回應格式異常，請稍後再試一次；若持續發生請改用模板模式。" },
  other: { status: 502, error: "ai_service_error", message: "AI 服務暫時無法使用，請稍後再試一次；若持續發生請改用模板模式。" }
};

// Calls Gemini to produce the structured draft JSON for `input` (already
// validated by validate.js). Retries once if the response doesn't parse as
// JSON or doesn't match the expected shape (phase 2 step 4); times out after
// 20s. Never logs `input` — only the kind of failure.
async function generateDraft(input) {
  var userMessage = buildUserMessage(input);
  var lastKind = "other";

  for (var attempt = 1; attempt <= 2; attempt++) {
    try {
      var parsed = await withTimeout(callGeminiOnce(userMessage), TIMEOUT_MS);
      if (isValidDraftResponse(parsed)) {
        return { ok: true, draft: parsed };
      }
      lastKind = "malformed";
      console.error("[gemini] attempt " + attempt + " returned an unexpected JSON shape");
    } catch (err) {
      lastKind = classifyFailure(err);
      if (lastKind === "timeout") {
        console.error("[gemini] attempt " + attempt + " timed out after " + TIMEOUT_MS + "ms");
      } else if (err instanceof SyntaxError) {
        console.error("[gemini] attempt " + attempt + " returned invalid JSON");
      } else {
        console.error("[gemini] attempt " + attempt + " failed: " + (err && (err.message || err.name)));
      }
    }

    // A timeout or an upstream/API error is not worth retrying a second
    // time within the same request (quota/outage won't resolve in a few
    // seconds) — only a malformed-JSON response gets the retry.
    if (lastKind !== "malformed") { break; }
  }

  return Object.assign({ ok: false }, FAILURE_RESPONSES[lastKind]);
}

module.exports = { generateDraft, MODEL };
