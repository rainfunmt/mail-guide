#!/usr/bin/env node
// Runs one fictional request per scenario through the real POST /api/draft
// (so the saved files are exactly what a client would receive — draft +
// facts_check + keigo_warnings, not just the raw Gemini call), and saves
// each response UNMODIFIED to samples/raw/<scenario>.json. Needs a real
// GEMINI_API_KEY in .env. All input data below is fictional.
require("dotenv").config();

const fs = require("fs");
const path = require("path");
const app = require("../app");

const CASES = {
  apology: {
    scenario: "apology",
    tone: "standard",
    relationship: "first_contact",
    recipient: "田中様",
    company: "田中貿易株式会社",
    dates: ["2026年11月20日"],
    amounts: [],
    items: ["100個の電子部品C"],
    key_points: "出貨比原訂日期晚了5天，原因是海外港口塞船，想跟客戶道歉並說明原因，之後會準時出貨"
  },
  quotation: {
    scenario: "quotation",
    tone: "standard",
    relationship: "first_contact",
    recipient: "鈴木様",
    company: "鈴木商會",
    dates: ["2026年12月1日"],
    amounts: ["¥120,000"],
    items: ["20台のセンサーユニット"],
    key_points: "提供報價，說明金額與交期，有效期限一個月"
  },
  delivery_reminder: {
    scenario: "delivery_reminder",
    tone: "humble",
    relationship: "long_term",
    recipient: "高橋様",
    company: "高橋製作所",
    dates: ["2026年10月25日"],
    amounts: [],
    items: ["50箱の梱包資材"],
    key_points: "東西還沒收到，想禮貌詢問進度，不要催太兇，原訂10月25日交貨"
  },
  rejection: {
    scenario: "rejection",
    tone: "formal",
    relationship: "senior_key",
    recipient: "伊藤様",
    company: "伊藤工業株式会社",
    dates: [],
    amounts: [],
    items: [],
    key_points: "客戶要求降價15%，但原物料成本上升，無法接受，想禮貌地拒絕，可說明狀況改變歡迎再談"
  }
};

async function main() {
  if (!process.env.GEMINI_API_KEY) {
    console.error("缺少 GEMINI_API_KEY（請在 .env 填好），無法產生真實樣本。");
    process.exit(1);
  }

  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const baseUrl = "http://127.0.0.1:" + server.address().port;

  const outDir = path.join(__dirname, "..", "samples", "raw");
  fs.mkdirSync(outDir, { recursive: true });

  for (const [name, body] of Object.entries(CASES)) {
    process.stdout.write("Running case: " + name + " ... ");
    const res = await fetch(baseUrl + "/api/draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const json = await res.json();
    fs.writeFileSync(path.join(outDir, name + ".json"), JSON.stringify(json, null, 2) + "\n");
    console.log("HTTP " + res.status + " -> samples/raw/" + name + ".json");
    if (res.status === 429) {
      console.log("  (額度已滿，若要重跑全部 4 個案例，可暫時用 RATE_LIMIT_PER_DAY=100 node scripts/run-cases.js)");
    }
  }

  server.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
