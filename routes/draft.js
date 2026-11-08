const express = require("express");
const { validateDraftInput } = require("../lib/validate");
const { createDailyRateLimiter } = require("../lib/rateLimit");
const { generateDraft } = require("../lib/gemini");
const { checkFacts } = require("../public/lib/factCheck");
const { scanDraft, loadRules } = require("../public/lib/keigoRules");

var rateLimitPerDay = parseInt(process.env.RATE_LIMIT_PER_DAY, 10);
if (!rateLimitPerDay || rateLimitPerDay <= 0) { rateLimitPerDay = 10; }
var consumeRateLimit = createDailyRateLimiter(rateLimitPerDay);

// Loaded once at require-time so a broken rules.json fails server startup
// immediately (phase 4 step 3), not on the first request.
var keigoRules = loadRules();

var router = express.Router();

router.post("/draft", async function (req, res) {
  // Validation first, THEN the daily quota — a request with bad input
  // (typo'd enum, missing key_points, ...) is rejected for free and never
  // counts against the IP's daily allowance.
  var result = validateDraftInput(req.body);
  if (!result.ok) {
    return res.status(400).json({ error: "validation_error", message: "請求內容有誤，請檢查以下欄位。", fields: result.errors });
  }

  if (!consumeRateLimit(req.ip)) {
    return res.status(429).json({
      error: "rate_limited",
      message: "今日的 AI 草稿產生次數已達上限（每日 " + rateLimitPerDay + " 次），請明天再試。"
    });
  }

  var outcome = await generateDraft(result.value);
  if (!outcome.ok) {
    return res.status(outcome.status).json({ error: outcome.error, message: outcome.message });
  }

  var draft = outcome.draft;
  var bodyForFactCheck = (draft.subject_ja || "") + "\n" + (draft.body_ja || "");
  var factsCheck = checkFacts(result.value, bodyForFactCheck);
  var keigoHits = scanDraft(draft, keigoRules);

  return res.status(200).json({
    draft: draft,
    facts_check: factsCheck,
    keigo_warnings: keigoHits
  });
});

module.exports = router;
