// Covers the parts of POST /api/draft that don't require a real
// GEMINI_API_KEY: input validation (400) and the per-IP daily rate limit
// (429). The "valid request → Gemini response" path needs a real key and
// is meant to be checked manually (see README's curl example).
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

// Must run before requiring ./helpers (which requires ../app -> routes/draft,
// reading this env var at module-load time) — otherwise the route locks in
// the default limit instead of this test file's override.
process.env.RATE_LIMIT_PER_DAY = "2";

const { startTestServer, stopTestServer, postDraft: postDraftTo } = require("./helpers");

var server;
var baseUrl;

before(async () => {
  ({ server, baseUrl } = await startTestServer());
});

after(() => stopTestServer(server));

function postDraft(body) {
  return postDraftTo(baseUrl, body);
}

test("an invalid scenario value is rejected with 400 and a clear message", async () => {
  var res = await postDraft({ scenario: "nope", tone: "standard", relationship: "first_contact", key_points: "x" });
  assert.equal(res.status, 400);
  var json = await res.json();
  assert.equal(json.error, "validation_error");
  assert.ok(json.fields.scenario);
});

test("a request missing key_points is rejected with 400", async () => {
  var res = await postDraft({ scenario: "apology", tone: "standard", relationship: "first_contact" });
  assert.equal(res.status, 400);
  var json = await res.json();
  assert.ok(json.fields.key_points);
});

test("invalid requests above do NOT count against the daily quota (still 0 used so far)", async () => {
  // Sanity check for the ordering: validation runs before the rate limiter,
  // so the two 400s above must not have consumed any of the quota.
  var validBody = { scenario: "apology", tone: "standard", relationship: "first_contact", key_points: "x" };
  var first = await postDraft(validBody);
  var second = await postDraft(validBody);
  // Both pass validation and hit the (fake-key) Gemini call, which fails
  // upstream -> 502 — but NOT 429, proving the two earlier 400s weren't counted.
  assert.notEqual(first.status, 429);
  assert.notEqual(second.status, 429);
});

test("exceeding RATE_LIMIT_PER_DAY (set to 2 for this test file) returns 429 on the 3rd valid request", async () => {
  var validBody = { scenario: "apology", tone: "standard", relationship: "first_contact", key_points: "x" };
  var res = await postDraft(validBody);
  assert.equal(res.status, 429);
  var json = await res.json();
  assert.equal(json.error, "rate_limited");
});
