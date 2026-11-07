const { SCENARIO_TO_TEMPLATE_ID, TONE_TO_VARIANT_KEY, RELATIONSHIP_TO_LABEL } = require("./mapping");
const { scenariosById } = require("./templates");

// Turns one scenario+tone's hand-written paragraphs into a plain-text
// skeleton for the prompt. {{REL}}/{{REASON}}/... are our own mustache
// placeholders (meant for in-browser string substitution in template
// mode) — here they're swapped for bracketed notes so Gemini reads them as
// "adjust this part", not as literal text to copy into body_ja.
//
// These notes are deliberately written in English, not Chinese/Japanese:
// real-world testing showed that a Chinese-language note like "原訂日期"
// sitting in the <template> block made the model echo that exact Chinese
// wording into the Japanese body_ja it generated (it apparently read the
// note as nearby "content" rather than purely as an instruction to itself).
// English notes don't get mistaken for Japanese or Chinese content this way.
var TOKEN_NOTES = {
  REL: "[INSTRUCTION: insert an opening honorific clause appropriate to the relationship, or omit if none fits]",
  REASON: "[INSTRUCTION: rewrite the reason/explanation from <key_points> as natural, fluent Japanese business prose — never copy the original <key_points> wording or language verbatim]",
  VALIDITY: "[INSTRUCTION: state the quotation's validity period using the date/duration the user provided]",
  ORIGINAL: "[INSTRUCTION: if the user gave the originally-promised date, mention it in natural Japanese]",
  DEADLINE: "[INSTRUCTION: if the user gave a new requested deadline, request it in natural Japanese]"
};

function buildTemplateSkeleton(scenarioId, toneKey) {
  var scenario = scenariosById[scenarioId];
  if (!scenario) { return ""; }
  var paragraphs = scenario.variants[toneKey] || scenario.variants.general;
  return paragraphs
    .join("\n\n")
    .replace(/\{\{(\w+)\}\}/g, function (m, key) { return TOKEN_NOTES[key] || ""; });
}

function joinList(list) {
  return list && list.length ? list.join("、") : "（未提供）";
}

// Builds the user message from the 【User message 範本】 given in the spec.
// `input` is the already-validated object from validate.js.
function buildUserMessage(input) {
  var templateId = SCENARIO_TO_TEMPLATE_ID[input.scenario];
  var toneKey = TONE_TO_VARIANT_KEY[input.tone];
  var relationshipLabel = RELATIONSHIP_TO_LABEL[input.relationship];
  var skeleton = buildTemplateSkeleton(templateId, toneKey);

  return [
    "場景：" + input.scenario,
    "語氣等級：" + input.tone,
    "對象關係：" + relationshipLabel,
    "收件人：" + (input.recipient || "（未提供）") + "（" + (input.company || "未提供") + "）",
    "日期：" + joinList(input.dates),
    "金額：" + joinList(input.amounts),
    "數量與品名：" + joinList(input.items),
    "",
    "（<key_points> 裡是使用者用自己的語言寫的重點，可能是中文、英文或日文；body_ja 必須整段改寫成通順自然的日文商務書信語氣，絕對不可以把 <key_points> 裡的任何中文或英文字句直接貼進日文正文裡。即使某個中文詞緊貼著日期或金額，例如「原訂10月25日」「大約50個」，也只有日期/金額本身可以原樣使用，「原訂」「大約」這類中文說明文字一律要翻成日文，不能保留中文原字。" +
      "範例：<key_points> 寫「原訂10月25日交貨」時，日文只能寫成「当初は2026年10月25日お届けのご予定でございましたが」這種完全是日文的句子，絕對不可以寫成「原訂2026年10月25日」或任何還留著「原訂」兩個中文字的寫法）",
    "<key_points>",
    input.key_points,
    "</key_points>",
    "",
    "（<template> 裡的 [INSTRUCTION: ...] 是寫給你的寫作指示，不是文字內容，絕對不要把 [INSTRUCTION: ...] 裡面的任何文字原封不動輸出到 subject_ja 或 body_ja）",
    "<template>",
    skeleton,
    "</template>"
  ].join("\n");
}

module.exports = { buildUserMessage, buildTemplateSkeleton, scenariosById };
