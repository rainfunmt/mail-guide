const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { loadRules, scanDraft } = require("../public/lib/keigoRules");

var rules = loadRules(); // real rules.json

test("「おっしゃられる」is flagged by the double-keigo-1 rule", () => {
  var hits = scanDraft({ subject_ja: "", body_ja: "部長がおっしゃられた内容です。" }, rules);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].ruleId, "double-keigo-1");
  assert.equal(hits[0].severity, "高");
});

test("clean text with no NG phrases produces no hits", () => {
  var hits = scanDraft({ subject_ja: "お見積りのご案内", body_ja: "お世話になっております。" }, rules);
  assert.deepEqual(hits, []);
});

test("multiple different rules can hit in the same draft", () => {
  var hits = scanDraft(
    { subject_ja: "", body_ja: "資料をご覧になられましたか。了解しました。" },
    rules
  );
  var ids = hits.map((h) => h.ruleId).sort();
  assert.deepEqual(ids, ["casual-ack", "double-keigo-2"]);
});

test("the same rule hitting twice in one field is reported twice", () => {
  var hits = scanDraft({ subject_ja: "", body_ja: "了解しました。後ほど了解です。" }, rules);
  var casualHits = hits.filter((h) => h.ruleId === "casual-ack");
  assert.equal(casualHits.length, 2);
});

test("a hit in subject_ja is reported with field: 'subject_ja'", () => {
  var hits = scanDraft({ subject_ja: "了解しました", body_ja: "" }, rules);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].field, "subject_ja");
});

test("loadRules throws a clear error when rules.json is not valid JSON", () => {
  var tmp = path.join(os.tmpdir(), "rules-broken-" + Date.now() + ".json");
  fs.writeFileSync(tmp, "{ not valid json ");
  assert.throws(() => loadRules(tmp), /不是合法的 JSON/);
  fs.unlinkSync(tmp);
});

test("loadRules throws a clear error when a rule is missing a required field", () => {
  var tmp = path.join(os.tmpdir(), "rules-missing-field-" + Date.now() + ".json");
  fs.writeFileSync(tmp, JSON.stringify([{ id: "x", pattern: "abc", reason: "r" }]));
  assert.throws(() => loadRules(tmp), /缺少 suggestion/);
  fs.unlinkSync(tmp);
});

test("loadRules throws a clear error when severity is not one of 高/中/低", () => {
  var tmp = path.join(os.tmpdir(), "rules-bad-severity-" + Date.now() + ".json");
  fs.writeFileSync(tmp, JSON.stringify([{ id: "x", pattern: "abc", reason: "r", suggestion: "s", severity: "urgent" }]));
  assert.throws(() => loadRules(tmp), /severity/);
  fs.unlinkSync(tmp);
});
