// Phase 3: confirms that the dates / amounts / items the user typed in
// actually show up in the AI-generated Japanese draft, unchanged. See
// docs/matching-rules.md for the normalization rules in plain language.

// Fullwidth digits/punctuation -> halfwidth, so "１２００" and "1200" (and
// "／" vs "/", "，" vs ",") compare equal.
var FULLWIDTH_MAP = {
  "０": "0", "１": "1", "２": "2", "３": "3", "４": "4",
  "５": "5", "６": "6", "７": "7", "８": "8", "９": "9",
  "，": ",", "。": ".", "／": "/", "－": "-", "：": ":", "　": " "
};

function toHalfWidth(str) {
  return String(str).replace(/[０-９，。／－：　]/g, function (ch) { return FULLWIDTH_MAP[ch]; });
}

// --- amounts -----------------------------------------------------------

// "¥1,200" / "1,200円" / "1200円" / "1200" all normalize to the digit
// string "1200" (leading zeros stripped, thousands separators removed).
function normalizeAmount(raw) {
  var half = toHalfWidth(raw);
  var digits = half.replace(/[^\d]/g, "");
  if (!digits) { return null; }
  return String(parseInt(digits, 10));
}

// Finds every amount-looking substring in `text` (optional ¥, digits with
// optional thousands commas, optional 円) and returns their normalized
// digit strings.
function findAmountsIn(text) {
  var half = toHalfWidth(text);
  // Try the comma-grouped form first (it requires at least one ",ddd"
  // group, so "1200" never matches it) — otherwise fall back to a plain
  // digit run, which greedily grabs the whole number instead of stopping
  // after 3 digits.
  var re = /¥?\s?\d{1,3}(?:,\d{3})+円?|¥?\s?\d+円?/g;
  var matches = half.match(re) || [];
  return matches.map(normalizeAmount).filter(Boolean);
}

function amountFoundIn(amountRaw, bodyText) {
  var target = normalizeAmount(amountRaw);
  if (!target) { return false; }
  return findAmountsIn(bodyText).indexOf(target) !== -1;
}

function amountFoundAmong(amountRaw, bodyAmounts) {
  var target = normalizeAmount(amountRaw);
  return !!target && bodyAmounts.indexOf(target) !== -1;
}

// --- dates ---------------------------------------------------------------

// Extracts {year, month, day} (year may be null) from one of:
//   2026年12月15日 / 12月15日 / 2026/12/15 / 12/15
function extractDateParts(raw) {
  var half = toHalfWidth(raw);
  var m = half.match(/(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日/);
  if (m) {
    return { year: m[1] ? parseInt(m[1], 10) : null, month: parseInt(m[2], 10), day: parseInt(m[3], 10) };
  }
  m = half.match(/(?:(\d{4})[\/\-])?(\d{1,2})[\/\-](\d{1,2})/);
  if (m) {
    return { year: m[1] ? parseInt(m[1], 10) : null, month: parseInt(m[2], 10), day: parseInt(m[3], 10) };
  }
  return null;
}

function findDatesIn(text) {
  var half = toHalfWidth(text);
  var patterns = [/(?:\d{4}年)?\d{1,2}月\d{1,2}日/g, /(?:\d{4}[\/\-])?\d{1,2}[\/\-]\d{1,2}/g];
  var out = [];
  patterns.forEach(function (re) {
    var matches = half.match(re) || [];
    matches.forEach(function (m) {
      var parts = extractDateParts(m);
      if (parts) { out.push(parts); }
    });
  });
  return out;
}

// Two dates are the "same" if month+day match; a year is only compared
// when BOTH sides specify one (so "2026年12月15日" still matches "12/15").
function datesEqual(a, b) {
  if (a.month !== b.month || a.day !== b.day) { return false; }
  if (a.year != null && b.year != null && a.year !== b.year) { return false; }
  return true;
}

function dateFoundIn(dateRaw, bodyText) {
  var target = extractDateParts(dateRaw);
  if (!target) { return false; }
  return findDatesIn(bodyText).some(function (d) { return datesEqual(target, d); });
}

function dateFoundAmong(dateRaw, bodyDates) {
  var target = extractDateParts(dateRaw);
  return !!target && bodyDates.some(function (d) { return datesEqual(target, d); });
}

// --- free-text items (quantity + product name) --------------------------

function normalizeLoose(raw) {
  return toHalfWidth(raw).replace(/\s+/g, "");
}

function itemFoundIn(itemRaw, bodyText) {
  var needle = normalizeLoose(itemRaw);
  if (!needle) { return false; }
  return normalizeLoose(bodyText).indexOf(needle) !== -1;
}

function itemFoundAmong(itemRaw, normalizedBody) {
  var needle = normalizeLoose(itemRaw);
  return !!needle && normalizedBody.indexOf(needle) !== -1;
}

// --- public API ------------------------------------------------------------

// `input` is the validated request (has .dates/.amounts/.items arrays).
// `bodyJa` is the AI draft's body_ja (+ subject_ja, concatenated by the
// caller if both should be scanned). Returns { matched: [...], missing: [...] },
// each entry shaped { type, value }.
function checkFacts(input, bodyJa) {
  var matched = [];
  var missing = [];

  // Each of dates/amounts/items can have up to LIST_MAX_ITEMS (20) entries
  // (see validate.js) — extracting/normalizing the body once up front, and
  // matching each entry against that, avoids re-scanning the whole body
  // text from scratch per entry.
  var bodyDates = findDatesIn(bodyJa);
  var bodyAmounts = findAmountsIn(bodyJa);
  var normalizedBody = normalizeLoose(bodyJa);

  (input.dates || []).forEach(function (d) {
    (dateFoundAmong(d, bodyDates) ? matched : missing).push({ type: "date", value: d });
  });
  (input.amounts || []).forEach(function (a) {
    (amountFoundAmong(a, bodyAmounts) ? matched : missing).push({ type: "amount", value: a });
  });
  (input.items || []).forEach(function (i) {
    (itemFoundAmong(i, normalizedBody) ? matched : missing).push({ type: "item", value: i });
  });

  return { matched: matched, missing: missing };
}

var FactCheck = {
  checkFacts: checkFacts,
  normalizeAmount: normalizeAmount,
  amountFoundIn: amountFoundIn,
  extractDateParts: extractDateParts,
  dateFoundIn: dateFoundIn,
  itemFoundIn: itemFoundIn,
  toHalfWidth: toHalfWidth
};

// Lives under public/ so it can be loaded two ways with no build step:
// `require()`d by the Node backend (lib/gemini.js's caller, routes/draft.js),
// and loaded via a plain <script src="lib/factCheck.js"> by public/demo.html
// (the browser-only "try AI mode with your own key" page), which has no
// module system. Pure logic only — no fs/path — so this file works
// unchanged in both.
if (typeof module !== "undefined" && module.exports) {
  module.exports = FactCheck;
} else {
  window.FactCheck = FactCheck;
}
