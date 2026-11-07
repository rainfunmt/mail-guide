const { SCENARIO_VALUES, TONE_VALUES, RELATIONSHIP_VALUES } = require("./mapping");

const KEY_POINTS_MAX = 500;
const SHORT_TEXT_MAX = 100; // recipient / company
const LIST_MAX_ITEMS = 20;
const LIST_ITEM_MAX = 200; // each entry in dates / amounts / items

function isNonEmptyString(v) {
  return typeof v === "string" && v.trim().length > 0;
}

// Checks one string value's type and length, pushing a message into
// `errors[fieldName]` if it fails either. Returns the trimmed string, or
// null if it was rejected. Shared by the single-value fields (recipient/
// company) and, per item, by validateStringList below.
function validateOneString(value, fieldName, maxLength, errors, isListItem) {
  if (typeof value !== "string") {
    errors[fieldName] = fieldName + (isListItem ? " 裡的每一項都必須是文字。" : " 必須是文字。");
    return null;
  }
  if (value.length > maxLength) {
    errors[fieldName] = fieldName + (isListItem ? " 裡每一項最多 " : " 最多 ") + maxLength + " 字。";
    return null;
  }
  return value.trim();
}

// dates / amounts / items are optional lists of free-text strings (the
// caller hasn't necessarily typed a date/amount yet). Accepts a single
// string too, and normalizes it to an array of trimmed strings.
function validateStringList(value, fieldName, errors) {
  if (value === undefined || value === null) { return []; }
  var list = Array.isArray(value) ? value : [value];
  if (list.length > LIST_MAX_ITEMS) {
    errors[fieldName] = fieldName + " 最多只能有 " + LIST_MAX_ITEMS + " 筆。";
    return [];
  }
  var out = [];
  for (var i = 0; i < list.length; i++) {
    var trimmed = validateOneString(list[i], fieldName, LIST_ITEM_MAX, errors, true);
    if (trimmed === null) { return []; }
    if (trimmed) { out.push(trimmed); }
  }
  return out;
}

// Validates the POST /api/draft request body. Returns { ok: true, value }
// or { ok: false, errors } where errors is a { field: message } map, so the
// caller can return a clear 400 instead of a generic "bad request".
function validateDraftInput(body) {
  var errors = {};
  body = body && typeof body === "object" ? body : {};

  if (!SCENARIO_VALUES.includes(body.scenario)) {
    errors.scenario = "scenario 必須是其中之一：" + SCENARIO_VALUES.join(", ");
  }
  if (!TONE_VALUES.includes(body.tone)) {
    errors.tone = "tone 必須是其中之一：" + TONE_VALUES.join(", ");
  }
  if (!RELATIONSHIP_VALUES.includes(body.relationship)) {
    errors.relationship = "relationship 必須是其中之一：" + RELATIONSHIP_VALUES.join(", ");
  }

  if (!isNonEmptyString(body.key_points)) {
    errors.key_points = "key_points 不能是空的，請填入想表達的重點。";
  } else if (body.key_points.length > KEY_POINTS_MAX) {
    errors.key_points = "key_points 最多 " + KEY_POINTS_MAX + " 字。";
  }

  ["recipient", "company"].forEach(function (field) {
    if (body[field] !== undefined && body[field] !== null) {
      validateOneString(body[field], field, SHORT_TEXT_MAX, errors, false);
    }
  });

  var dates = validateStringList(body.dates, "dates", errors);
  var amounts = validateStringList(body.amounts, "amounts", errors);
  var items = validateStringList(body.items, "items", errors);

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors: errors };
  }

  return {
    ok: true,
    value: {
      scenario: body.scenario,
      tone: body.tone,
      relationship: body.relationship,
      recipient: isNonEmptyString(body.recipient) ? body.recipient.trim() : "",
      company: isNonEmptyString(body.company) ? body.company.trim() : "",
      dates: dates,
      amounts: amounts,
      items: items,
      key_points: body.key_points.trim()
    }
  };
}

module.exports = { validateDraftInput, KEY_POINTS_MAX, SHORT_TEXT_MAX, LIST_MAX_ITEMS, LIST_ITEM_MAX };
