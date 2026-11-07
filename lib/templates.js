// Loads public/templates.json once at module load and indexes it by scenario
// id. Shared by lib/mapping.js (derives the API-enum <-> template-id map)
// and lib/promptBuilder.js (looks up a scenario's variants) so the file is
// only read/parsed in one place.
const fs = require("fs");
const path = require("path");

const templatesData = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "public", "templates.json"), "utf8"));

const scenariosById = {};
templatesData.scenarios.forEach(function (s) { scenariosById[s.id] = s; });

module.exports = { templatesData, scenariosById };
