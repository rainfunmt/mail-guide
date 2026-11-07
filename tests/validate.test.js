const { test } = require("node:test");
const assert = require("node:assert/strict");
const { validateDraftInput, KEY_POINTS_MAX } = require("../lib/validate");

var BASE = {
  scenario: "apology",
  tone: "standard",
  relationship: "first_contact",
  key_points: "出貨延遲，想道歉"
};

test("a well-formed request passes validation", () => {
  var result = validateDraftInput(Object.assign({}, BASE, { dates: ["12月15日"], amounts: ["1200"], items: ["50個"] }));
  assert.equal(result.ok, true);
  assert.equal(result.value.scenario, "apology");
});

test("an unknown scenario value is rejected", () => {
  var result = validateDraftInput(Object.assign({}, BASE, { scenario: "something_else" }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.scenario);
});

test("an unknown tone value is rejected", () => {
  var result = validateDraftInput(Object.assign({}, BASE, { tone: "aggressive" }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.tone);
});

test("an unknown relationship value is rejected", () => {
  var result = validateDraftInput(Object.assign({}, BASE, { relationship: "stranger" }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.relationship);
});

test("empty key_points is rejected", () => {
  var result = validateDraftInput(Object.assign({}, BASE, { key_points: "   " }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.key_points);
});

test("key_points over the length limit is rejected", () => {
  var result = validateDraftInput(Object.assign({}, BASE, { key_points: "あ".repeat(KEY_POINTS_MAX + 1) }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.key_points);
});

test("missing optional fields (dates/amounts/items/recipient/company) default to empty", () => {
  var result = validateDraftInput(BASE);
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.dates, []);
  assert.deepEqual(result.value.amounts, []);
  assert.deepEqual(result.value.items, []);
  assert.equal(result.value.recipient, "");
});

test("a single string for dates is normalized into an array", () => {
  var result = validateDraftInput(Object.assign({}, BASE, { dates: "12月15日" }));
  assert.equal(result.ok, true);
  assert.deepEqual(result.value.dates, ["12月15日"]);
});
