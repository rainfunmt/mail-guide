// Shared by the test files that exercise POST /api/draft over real HTTP
// (draftApi.test.js, aiRobustness.test.js): booting/tearing down an
// ephemeral instance of the app, and a small fetch wrapper for the route.
const app = require("../app");

function startTestServer() {
  return new Promise((resolve) => {
    var server = app.listen(0, () => {
      resolve({ server: server, baseUrl: "http://127.0.0.1:" + server.address().port });
    });
  });
}

function stopTestServer(server) {
  return new Promise((resolve) => server.close(resolve));
}

function postDraft(baseUrl, body) {
  return fetch(baseUrl + "/api/draft", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

module.exports = { startTestServer, stopTestServer, postDraft };
