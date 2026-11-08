# 日文書信帖

**用固定範本骨架限制 AI 生成範圍的日文商務書信草稿工具** —— 不是直接把你的中文丟給 AI 翻譯，而是先套進事先寫好、校對過的範本骨架，AI 只能在骨架內填入你提供的事實，並附上事實比對與敬語檢查，降低措辭失禮或內容被憑空捏造的風險。

## 這是給誰用的

台灣的業務/工作者，需要用日文回覆日本客戶的商務信件（道歉、報價、催交期、拒絕這四種情境），但自己日文不夠熟練、擔心用詞失禮，或是怕直接丟給一般 AI 聊天工具會把自己口語化甚至帶情緒的中文原封不動翻成正式信件。

## Demo

- 截圖：【待補】
- 操作錄影 GIF：【待補】
- 線上連結（尚未上線——要先完成下方「部署 Demo」的一次性設定，GitHub Actions 跑完才會生效）：
  - 模板模式（完整版）：<https://rainfunmt.github.io/Japanese-email-reply-sample/>
  - AI 模式 Demo（貼自己的 Gemini 金鑰試用，見下方說明）：<https://rainfunmt.github.io/Japanese-email-reply-sample/demo.html>

## 功能

### 模板模式（不需要後端、不需要任何 API 金鑰）

- 4 種情境（道歉／報價／催交期／拒絕）× 3 種正式程度（一般丁寧／更委婉謙讓／嚴肅鄭重），共 12 份手寫校對過的日文範本（[`public/templates.json`](./public/templates.json)）。
- 依「對象關係」（初次接觸／長期往來客戶／上級或重要客戶）自動代換對應的敬語句子。
- 依情境提供「原因/補充說明」選單（如設備故障、原物料短缺、價格無法達成等），選了會把具體數字、日期自動代入範本正文。
- 以關鍵字比對你輸入的內容跟選擇的情境是否相符，疑似選錯情境時會先提醒、需要再按一次確認才會產生草稿。
- 每份草稿附上敬語等級標註（尊敬語/謙讓語/丁寧語…）與可依關係調整的建議。
- 草稿可直接在頁面上編輯、一鍵複製。

### AI 模式（需要後端伺服器 + 你自己的 Gemini API 金鑰）

- 呼叫 `POST /api/draft`，依你選的情境/語氣/對象關係，從對應範本骨架組出提示詞，請 Gemini（`gemini-3.5-flash-lite`）產生結構化 JSON 草稿（[`public/prompts/system.txt`](./public/prompts/system.txt)、[`lib/promptBuilder.js`](./lib/promptBuilder.js)）。
- 系統提示詞明確要求：金額/日期/數量/品名/人名/公司名只能用你提供的，缺少的地方用【】占位並列入「待確認事項」，不可以自己編造；也不可以自行承諾折扣、賠償、交期等你沒提供的條件。
- **事實比對**：自動檢查你填的日期/金額/數量品名，有沒有原封不動出現在 AI 寫的草稿裡（處理全形半形、千分位逗號、日期的三種常見寫法），沒找到的會列出警告（[`public/lib/factCheck.js`](./public/lib/factCheck.js)、[`docs/matching-rules.md`](./docs/matching-rules.md)）。
- **敬語 NG 規則檢查**：用規則（不是 AI）掃描草稿，目前有 3 條起始規則（如「おっしゃられる」這種二重敬語），命中會直接在日文本文裡標色，並列出原因與建議；新增規則只需要改 [`public/rules.json`](./public/rules.json)，不用改程式（[`public/lib/keigoRules.js`](./public/lib/keigoRules.js)）。
- 畫面上會顯示：件名、日文本文（可複製）、中文對照（可收合）、敬語等級標註、可以再調整的地方、待確認事項、事實比對警告、敬語規則命中。
- 失敗時（逾時/額度超過/伺服器錯誤）會顯示清楚的中文錯誤訊息，並**自動切回模板模式**幫你產生一份可用的草稿，不會卡住。
- 每個 IP 每天的呼叫次數有上限（預設 10 次，`.env` 的 `RATE_LIMIT_PER_DAY` 可調整），避免額度被濫用。
- 「其他」情境目前沒有範本骨架，模板模式和 AI 模式都不支援；請改選最接近的四種情境之一。

### AI 模式 Demo（[`public/demo.html`](./public/demo.html)，不需要我們的後端）

給想先試用、不想自己架伺服器的人：這個頁面不呼叫 `POST /api/draft`，而是**直接從瀏覽器呼叫 Gemini API**，用訪客自己貼上的金鑰（在 [Google AI Studio](https://aistudio.google.com/) 可以免費申請）。金鑰只留在那個分頁的記憶體裡，重新整理就消失，不會送到我們的伺服器（這頁本來就沒有後端）或存進瀏覽器儲存空間。

功能跟完整版 AI 模式一樣完整：一樣會做事實比對、敬語 NG 規則掃描，一樣會把產生的草稿、警告都顯示出來——因為 [`public/lib/factCheck.js`](./public/lib/factCheck.js)、[`public/lib/keigoRules.js`](./public/lib/keigoRules.js)、[`public/lib/responseSchema.js`](./public/lib/responseSchema.js) 寫成同一份檔案，後端用 `require()` 載入、demo 頁面用 `<script>` 標籤直接載入，兩邊共用同一份邏輯，不是分開維護兩份。唯一另外寫的部分是組提示詞那段（demo.html 裡自己有一份，邏輯跟 [`lib/promptBuilder.js`](./lib/promptBuilder.js) 一樣，因為後者會讀其他 Node 專用的檔案，沒辦法直接被純前端頁面載入）。

## 運作流程

```mermaid
flowchart TD
  U["輸入想表達的事 + 情境 / 對象關係 / 正式程度"] --> M{選擇模式}

  M -->|模板模式| T["前端直接套用 12 份手寫範本<br/>（純 JS 字串代換，不呼叫任何 API）"]
  T --> OUT1["顯示草稿 + 敬語標註 + 調整建議"]

  M -->|AI 模式| API["POST /api/draft"]
  API --> V{輸入驗證}
  V -->|不合法| E400["400：清楚的錯誤訊息"]
  V -->|合法| RL{"今日額度<br/>(每 IP)"}
  RL -->|超過| E429["429"]
  RL -->|OK| G["呼叫 Gemini<br/>gemini-3.5-flash-lite<br/>JSON 結構化輸出 + 逾時 20 秒"]
  G -->|逾時 / 5xx| FAIL["顯示中文錯誤訊息"]
  G -->|成功| FC["事實比對 facts_check"]
  FC --> KW["敬語 NG 規則掃描 keigo_warnings"]
  KW --> OUT2["顯示草稿 + 中文對照 + 待確認事項 + 警告"]

  E429 --> FAIL
  FAIL --> T
```

## 安裝與執行

```bash
npm install
```

```bash
npm start
```

開瀏覽器到 `http://localhost:3000`。因為頁面會用 `fetch` 讀取 `templates.json`，**不能直接雙擊 `public/index.html` 開啟**（瀏覽器會擋本機檔案的 fetch），一定要透過這個伺服器或其他 HTTP 伺服器開啟。

要用 AI 模式的話，複製 `.env.example` 為 `.env`，填入你自己的 `GEMINI_API_KEY`：

```bash
cp .env.example .env
```

跑測試：

```bash
npm test
```

用虛構資料跑 4 個情境、產生案例素材（需要 `.env` 裡的真實金鑰）：

```bash
npm run cases
```

## 部署 Demo（GitHub Pages）

`public/` 資料夾本身就是一份完整的靜態網站（`index.html` 模板模式 + `demo.html` AI 模式 Demo，都不需要後端），用 [`.github/workflows/pages.yml`](./.github/workflows/pages.yml) 這個 GitHub Actions 工作流程部署。

這個 repo 本來就是公開的，開通 Pages 不會多公開任何原本看不到的東西，只是多一個可以直接打開的網址；AI 模式 Demo 用的是訪客自己的金鑰，不會產生我們的費用，也可以隨時在設定裡一鍵關閉。

**一次性設定**（這一步我們沒辦法用程式自動做，需要你自己在 GitHub 網頁上按）：到這個 repo 的 Settings → Pages，把「Source」設定成「GitHub Actions」。設定好以後，之後每次 `public/` 資料夾有變動並推到 `main`，就會自動重新部署；也可以在 Actions 分頁手動觸發（workflow_dispatch）。

## 安全與隱私

- Gemini API 金鑰只存在後端的 `.env`，已被 `.gitignore` 排除，不會進 git 版本紀錄；伺服器只把 `public/` 目錄當靜態檔案送出，`.env` 和 `lib/`、`routes/` 等原始碼都不會被網頁直接存取到（見 [`app.js`](./app.js)）。`public/rules.json`、`public/prompts/system.txt` 本來就不是機密（沒有金鑰、沒有個資），刻意放在 `public/` 下讓前端和試用頁都能讀取。
- 所有測試與範例資料（[`scripts/run-cases.js`](./scripts/run-cases.js)、[`docs/cases.md`](./docs/cases.md)）都是虛構內容，不含真實客戶資訊。
- 後端不會把使用者輸入的內容（`key_points`、收件人、公司名等）寫進伺服器日誌，只記錄錯誤種類（見 [`lib/gemini.js`](./lib/gemini.js)）。
- **AI 產生的草稿僅供參考，正式發出前必須由熟悉日文商務書信的人工審閱**——這點寫在系統提示詞裡，畫面上也會提醒；事實比對和敬語規則檢查都只是輔助，不保證抓到所有問題。
- 💡 **小提醒**：單一個 AI 模型的判斷不一定可靠。正式發出前，建議把產生的草稿再貼到另一個 AI 模型（例如 ChatGPT、Claude）交叉比對一次，或是請熟悉日文商務書信的同事、合作夥伴過目確認——多一層檢查，對重要客戶或正式場合的信件尤其值得。

## 已知限制

- AI 模式目前只用 `gemini-3.5-flash-lite` 這一個 Gemini 模型，且需要你自己申請、自己付費的 API 金鑰。
- 每日次數限制是存在伺服器記憶體裡的計數，伺服器重啟就會歸零，多台伺服器之間也不會共用——是陽春版的濫用防護，不是正式產品等級的流量控制。
- 敬語 NG 規則目前只有 3 條起始規則（[`public/rules.json`](./public/rules.json)），不是完整的日文敬語檢查系統。
- 事實比對裡的「數量與品名」只做簡單的文字比對，寫法不同（例如 AI 改了量詞或語序）可能被誤判成「找不到」。
- 純靜態空間（例如 GitHub Pages）跑不了帶後端的完整版 AI 模式（需要 Node 後端 + 每日額度控制）；`demo.html` 是另一條路——瀏覽器直接呼叫 Gemini、用訪客自己的金鑰，所以可以放在純靜態空間，但沒有後端那套額度限制與伺服器端的錯誤處理。
- 「其他」情境沒有範本骨架，模板模式與 AI 模式（含 demo.html）都不支援。

## API 參考

`POST /api/draft`，欄位：

- `scenario`：`apology`｜`quotation`｜`delivery_reminder`｜`rejection`（必填）
- `tone`：`standard`｜`humble`｜`formal`（必填）
- `relationship`：`first_contact`｜`long_term`｜`senior_key`（必填）
- `key_points`：想表達的重點，必填，上限 500 字
- `recipient`、`company`、`dates`、`amounts`、`items`：選填

```bash
curl -X POST http://localhost:3000/api/draft \
  -H "Content-Type: application/json" \
  -d '{
    "scenario": "quotation",
    "tone": "standard",
    "relationship": "first_contact",
    "recipient": "山田様",
    "company": "山田商事株式会社",
    "dates": ["2026年12月15日"],
    "amounts": ["¥50,000"],
    "items": ["50個の部品A"],
    "key_points": "附上報價，說明金額與交期，有效期限一個月"
  }'
```

成功回傳 `{ draft, facts_check, keigo_warnings }`；送錯值回 `400`；超過每日額度回 `429`；AI 服務逾時/錯誤回 `502`/`504`，格式都是 `{ error, message }`，不會洩漏金鑰或內部細節。

## 案例集

[`docs/cases.md`](./docs/cases.md) 收集了用虛構資料跑出來的 4 個情境案例（AI 初稿、問題、人工修正對照），原始 API 回應存在 [`samples/raw/`](./samples/raw/)；測試結果彙整在 [`docs/test-results.md`](./docs/test-results.md)。

## 授權

[MIT License](./LICENSE)

---

## 聯絡方式

真實商業情境往往充滿個案差異，固定範本與現階段的 AI 模式都很難完整涵蓋所有狀況。如果在客戶回覆的用詞分寸、語氣拿捏，或特定情境的客製化需求上需要進一步協助，歡迎與我聯繫討論：GitHub [@rainfunmt](https://github.com/rainfunmt)

---

## 日文摘要

本ツールは、台湾の営業担当者が日本のお客様へ商務メールを作成する際に、失礼のない日本語表現で下書きを作成できるよう支援するものです。お詫び、お見積り、納期確認、お断りという4つの典型的な場面について、あらかじめ校閲済みのテンプレートを12種類ご用意しております。テンプレートモードでは外部APIを一切使用せず、固定された文面のみを使用するため、出力内容は常に安定しています。AIモードでは、同じテンプレートの骨格の範囲内でGemini APIを呼び出し、より柔軟な下書きを生成しますが、金額や日付などの事実情報はお客様がご入力いただいた内容のみを使用し、AIが独自に創作することはございません。生成された下書きは、日付・金額などの事実確認、および二重敬語など不適切な敬語表現の自動チェック機能を備えておりますが、あくまで補助的なものであり、送信前には日本語に精通した方による最終確認を必ずお願いいたします。本ツールは現在も開発段階にあり、至らぬ点があるかと存じますが、何卒ご理解のほどよろしくお願い申し上げます。
