require("dotenv").config();

const path = require("path");
const express = require("express");
const draftRouter = require("./routes/draft");

const app = express();

app.use(express.json());

// Only ./public is served over HTTP — server.js, lib/, routes/, rules.json,
// prompts/system.txt and (critically) .env stay off the static route even
// though they live in the same project folder.
app.use(express.static(path.join(__dirname, "public")));

app.use("/api", draftRouter);

module.exports = app;
