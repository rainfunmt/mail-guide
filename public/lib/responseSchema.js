// JSON schema for Gemini's structured output (response_format.schema).
// Mirrors the 【輸出格式】 in prompts/system.txt exactly. Only JSON-Schema
// keywords Gemini actually enforces during constrained decoding are used
// (enum/format/properties/required/additionalProperties/items/minItems/
// maxItems) — length limits on strings are checked in our own code instead,
// since Gemini ignores minLength/maxLength during decoding.

const DRAFT_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    subject_ja: { type: "string" },
    body_ja: { type: "string" },
    body_zh: { type: "string" },
    keigo_notes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          phrase_ja: { type: "string" },
          level: { type: "string", enum: ["尊敬語", "謙譲語", "丁寧語", "クッション言葉", "其他"] },
          note: { type: "string" }
        },
        required: ["phrase_ja", "level", "note"]
      }
    },
    improvement_points: {
      type: "array",
      items: {
        type: "object",
        properties: {
          phrase_ja: { type: "string" },
          suggestion: { type: "string" },
          reason: { type: "string" }
        },
        required: ["phrase_ja", "suggestion", "reason"]
      }
    },
    facts_used: {
      type: "object",
      properties: {
        dates: { type: "array", items: { type: "string" } },
        amounts: { type: "array", items: { type: "string" } },
        items: { type: "array", items: { type: "string" } },
        names: { type: "array", items: { type: "string" } }
      },
      required: ["dates", "amounts", "items", "names"]
    },
    needs_human_check: { type: "array", items: { type: "string" } }
  },
  required: ["subject_ja", "body_ja", "body_zh", "keigo_notes", "improvement_points", "facts_used", "needs_human_check"]
};

// Minimal shape check beyond what the schema already constrains at
// generation time — mainly here so a malformed/truncated JSON.parse result
// (or a model that ignores the schema) is caught explicitly, with a clear
// reason, instead of surfacing as a confusing downstream crash.
function isValidDraftResponse(obj) {
  if (!obj || typeof obj !== "object") { return false; }
  var requiredStrings = ["subject_ja", "body_ja", "body_zh"];
  for (var i = 0; i < requiredStrings.length; i++) {
    if (typeof obj[requiredStrings[i]] !== "string") { return false; }
  }
  if (!Array.isArray(obj.keigo_notes) || !Array.isArray(obj.improvement_points) || !Array.isArray(obj.needs_human_check)) {
    return false;
  }
  if (!obj.facts_used || typeof obj.facts_used !== "object") { return false; }
  var factsLists = ["dates", "amounts", "items", "names"];
  for (var j = 0; j < factsLists.length; j++) {
    if (!Array.isArray(obj.facts_used[factsLists[j]])) { return false; }
  }
  return true;
}

var ResponseSchema = { DRAFT_RESPONSE_SCHEMA: DRAFT_RESPONSE_SCHEMA, isValidDraftResponse: isValidDraftResponse };
if (typeof module !== "undefined" && module.exports) {
  module.exports = ResponseSchema;
} else {
  window.ResponseSchema = ResponseSchema;
}
