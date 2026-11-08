const VALID_SEVERITIES = ["高", "中", "低"];

// Node-only: reads rules.json straight from disk for the backend. require()d
// lazily (not at module top-level) because this file also loads as a plain
// <script src="lib/keigoRules.js"> in public/demo.html (no module system,
// no bundler) — a top-level `require("fs")` would throw there immediately.
// demo.html never calls loadRules(); it fetch()es rules.json itself and
// passes the parsed array straight to scanDraft()/scanField().
function loadRules(rulesPath) {
  var fs = require("fs");
  var path = require("path");
  rulesPath = rulesPath || path.join(__dirname, "..", "rules.json");
  var raw;
  try {
    raw = fs.readFileSync(rulesPath, "utf8");
  } catch (err) {
    throw new Error("找不到敬語規則檔：" + rulesPath);
  }

  var rules;
  try {
    rules = JSON.parse(raw);
  } catch (err) {
    throw new Error("rules.json 不是合法的 JSON：" + err.message);
  }

  if (!Array.isArray(rules)) {
    throw new Error("rules.json 的最外層必須是陣列。");
  }

  var seenIds = {};
  rules.forEach(function (rule, index) {
    var where = "rules.json 第 " + (index + 1) + " 條規則";
    if (!rule || typeof rule !== "object") {
      throw new Error(where + "：必須是物件。");
    }
    if (typeof rule.id !== "string" || !rule.id) {
      throw new Error(where + "：缺少 id。");
    }
    if (seenIds[rule.id]) {
      throw new Error(where + "：id「" + rule.id + "」重複。");
    }
    seenIds[rule.id] = true;
    ["pattern", "reason", "suggestion"].forEach(function (field) {
      if (typeof rule[field] !== "string" || !rule[field]) {
        throw new Error(where + "（" + rule.id + "）：缺少 " + field + "。");
      }
    });
    try {
      new RegExp(rule.pattern);
    } catch (err) {
      throw new Error(where + "（" + rule.id + "）：pattern 不是合法的正規表達式 — " + err.message);
    }
    if (VALID_SEVERITIES.indexOf(rule.severity) === -1) {
      throw new Error(where + "（" + rule.id + "）：severity 必須是「高」「中」或「低」。");
    }
  });

  return rules;
}

// Scans one field's text against every rule, returning every match
// (a rule can hit more than once in the same field).
function scanField(rules, fieldName, text) {
  var hits = [];
  if (typeof text !== "string" || !text) { return hits; }
  rules.forEach(function (rule) {
    var re = new RegExp(rule.pattern, "g");
    var m;
    while ((m = re.exec(text)) !== null) {
      hits.push({
        ruleId: rule.id,
        field: fieldName,
        matchedText: m[0],
        index: m.index,
        reason: rule.reason,
        suggestion: rule.suggestion,
        severity: rule.severity
      });
      // Guard against a zero-width pattern looping forever.
      if (m[0] === "") { re.lastIndex++; }
    }
  });
  return hits;
}

// Scans subject_ja and body_ja against all rules in rules.json.
function scanDraft(draft, rules) {
  rules = rules || loadRules();
  return scanField(rules, "subject_ja", draft.subject_ja)
    .concat(scanField(rules, "body_ja", draft.body_ja));
}

var KeigoRules = { loadRules: loadRules, scanDraft: scanDraft, scanField: scanField, VALID_SEVERITIES: VALID_SEVERITIES };
if (typeof module !== "undefined" && module.exports) {
  module.exports = KeigoRules;
} else {
  window.KeigoRules = KeigoRules;
}
