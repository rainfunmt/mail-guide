// Simple per-IP daily request counter, kept in memory. Good enough for a
// small homework/demo deployment; counts reset if the server restarts and
// aren't shared across multiple server instances. A real production
// deployment would move this to shared storage (e.g. Redis) instead.
//
// This only counts requests that passed validation (i.e. would actually
// call Gemini) — a request with bad input is rejected with 400 and never
// touches the quota, so garbage input can't be used to exhaust someone
// else's daily allowance.

function createDailyRateLimiter(limitPerDay) {
  var counts = new Map(); // ip -> { day: "YYYY-MM-DD", count: number }

  function todayKey() {
    return new Date().toISOString().slice(0, 10);
  }

  // Returns true if `ip` is still within today's quota (and records the
  // request), false if it's already over the limit.
  return function consume(ip) {
    ip = ip || "unknown";
    var day = todayKey();
    var entry = counts.get(ip);

    if (!entry || entry.day !== day) {
      entry = { day: day, count: 0 };
      counts.set(ip, entry);
    }

    entry.count += 1;
    return entry.count <= limitPerDay;
  };
}

module.exports = { createDailyRateLimiter };
