// Maps the AI-mode API's English enum values to the ids/keys already used
// by templates.json and the template-mode frontend (index.html).
//
// SCENARIO_TO_TEMPLATE_ID is derived from templates.json's own
// `apiScenario` field (public/index.html derives its mirror-image
// SCENARIO_TO_API the same way) rather than being hand-typed here too —
// templates.json is the one place that has to be edited to add a scenario.
const { templatesData } = require("./templates");

const SCENARIO_TO_TEMPLATE_ID = {};
templatesData.scenarios.forEach(function (s) { SCENARIO_TO_TEMPLATE_ID[s.apiScenario] = s.id; });

const TONE_TO_VARIANT_KEY = {
  standard: "general",
  humble: "soft",
  formal: "formal"
};

const RELATIONSHIP_TO_LABEL = {
  first_contact: "初次接觸",
  long_term: "長期往來客戶",
  senior_key: "上級或重要客戶"
};

const SCENARIO_VALUES = Object.keys(SCENARIO_TO_TEMPLATE_ID);
const TONE_VALUES = Object.keys(TONE_TO_VARIANT_KEY);
const RELATIONSHIP_VALUES = Object.keys(RELATIONSHIP_TO_LABEL);

module.exports = {
  SCENARIO_TO_TEMPLATE_ID,
  TONE_TO_VARIANT_KEY,
  RELATIONSHIP_TO_LABEL,
  SCENARIO_VALUES,
  TONE_VALUES,
  RELATIONSHIP_VALUES
};
