const { test } = require("node:test");
const assert = require("node:assert/strict");
const { checkFacts } = require("../public/lib/factCheck");

test("fullwidth digits in the draft match a halfwidth amount input", () => {
  var result = checkFacts({ amounts: ["1200"], dates: [], items: [] }, "合計金額は１２００円です。");
  assert.equal(result.missing.length, 0);
  assert.equal(result.matched.length, 1);
});

test("thousands-separator comma is ignored when matching an amount", () => {
  var result = checkFacts({ amounts: ["1200"], dates: [], items: [] }, "合計金額は1,200円です。");
  assert.equal(result.matched.length, 1);
  assert.equal(result.missing.length, 0);
});

test("¥-prefixed amount matches a plain-digit amount written with 円", () => {
  var result = checkFacts({ amounts: ["¥1,200"], dates: [], items: [] }, "合計は1200円となります。");
  assert.equal(result.matched.length, 1);
});

test("date notation 2026年12月15日 matches 12月15日 in the draft", () => {
  var result = checkFacts({ dates: ["2026年12月15日"], amounts: [], items: [] }, "発送予定日は12月15日です。");
  assert.equal(result.matched.length, 1);
  assert.equal(result.missing.length, 0);
});

test("date notation 2026年12月15日 matches 12/15 in the draft", () => {
  var result = checkFacts({ dates: ["2026年12月15日"], amounts: [], items: [] }, "発送予定日は12/15です。");
  assert.equal(result.matched.length, 1);
});

test("date notation 12/15 matches 2026年12月15日 in the draft", () => {
  var result = checkFacts({ dates: ["12/15"], amounts: [], items: [] }, "発送予定日は2026年12月15日です。");
  assert.equal(result.matched.length, 1);
});

test("a date with a conflicting year is NOT considered a match", () => {
  var result = checkFacts({ dates: ["2026年12月15日"], amounts: [], items: [] }, "発送予定日は2027年12月15日です。");
  assert.equal(result.matched.length, 0);
  assert.equal(result.missing.length, 1);
});

test("an amount missing from the draft is reported under missing", () => {
  var result = checkFacts({ amounts: ["50000"], dates: [], items: [] }, "詳細は別途ご案内いたします。");
  assert.equal(result.matched.length, 0);
  assert.deepEqual(result.missing, [{ type: "amount", value: "50000" }]);
});

test("an item (quantity + product name) found verbatim in the draft matches", () => {
  var result = checkFacts({ items: ["50個の部品A"], dates: [], amounts: [] }, "ご注文の50個の部品Aを発送いたします。");
  assert.equal(result.matched.length, 1);
});

test("no facts provided by the user produces no matched/missing entries", () => {
  var result = checkFacts({ dates: [], amounts: [], items: [] }, "お世話になっております。");
  assert.deepEqual(result, { matched: [], missing: [] });
});

test("a mix of matched and missing facts are both reported correctly", () => {
  var result = checkFacts(
    { dates: ["12月15日"], amounts: ["1,200"], items: ["部品B"] },
    "発送予定日は12月15日、金額は1200円です。"
  );
  assert.equal(result.matched.length, 2);
  assert.deepEqual(result.missing, [{ type: "item", value: "部品B" }]);
});
