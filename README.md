# 中山大學網路程式設計研究社 第十五屆官方網站

本專案為國立中山大學網路程式設計研究社（NSYSUMIS Web Design Club）第十五屆官方網站原始碼。網站以 GitHub Pages 提供靜態頁面，使用原生 JavaScript 讀取依主題拆分的 Minified JSON。

## 📁 專案檔案架構

```text
NsysuWebDesignClub15th/
├── data/
│   ├── source/              # 可直接閱讀、編輯的 JSON 原始資料
│   │   ├── site.json        # 社團名稱、導覽列、學期選單、教材與社群設定
│   │   ├── news.json        # 最新消息與輪播內容
│   │   ├── home.json        # 指導教授與社團目的
│   │   ├── courses/         # 各學期課程、講師、日期與每週大綱
│   │   ├── staff/           # 各屆幹部資料
│   │   ├── members/         # 各學期報名名單
│   │   ├── experiences/     # 各學年度參與心得
│   │   ├── projects.json    # 歷屆黑客松成果
│   │   ├── history.json     # 歷屆網站與幹部名單
│   │   ├── hackathons/      # 活動內容、題目與照片清單
│   │   └── records.json     # 社課紀錄（目前停用）
│   ├── dist/                # 自動產生的壓縮 JSON（含內容雜湊的檔名）
│   └── manifest.json        # 自動產生的資料索引與 CDN 設定
├── scripts/
│   └── build-data.mjs       # 產生壓縮 JSON 與索引
├── class/                   # 課程詳細資訊與每週大綱頁面
│   ├── class.html
│   └── class2.html
├── css/
│   ├── site.css             # 共用配色、導覽與頁尾樣式
│   ├── home.css             # 首頁版面
│   └── pages.css            # 課程、歷屆網研與黑客松版面
├── js/
│   ├── data-loader.js       # JSON 載入、快取、備援及 HTML 範本渲染
│   ├── include.js           # 共用導覽列和教材載入
│   ├── navigation.js        # 導覽選單與錨點狀態
│   └── home.js              # 首頁學期、心得及輪播切換
├── images/                  # 原有圖片素材，依屆數及全站共用素材分類
├── index.html               # 社團首頁
├── navbar.html              # 共用導覽列範本
├── history.html             # 歷屆網研
├── 115_1_hak.html           # 115-1 黑客松活動詳細頁
├── robots.txt
└── License.txt
```

## 💡 資料維護與發布

1. 編輯對應的 `data/source/*.json` 或子資料夾內的 JSON。
2. 執行 `node scripts/build-data.mjs`，自動更新 `data/dist/` 和 `data/manifest.json`。需要 Node.js 18 以上版本，無須安裝 npm 套件。
3. 透過本機 HTTP 伺服器預覽，確認網頁顯示與互動功能。
4. 將原始資料、產生的壓縮檔案和索引一起提交到 GitHub。GitHub Pages 發布後，網站就能讀取新資料。

HTML 內的 `data-source` 指向索引中的資料名稱，例如 `courses/115-1`。以 `data-text`、`data-name`、`data-attr-*` 及 `<template data-repeat>` 將 JSON 欄位填入網頁。內文若需要換行或程式碼格式，可使用 `data-rich` 支援的基本行內標籤，例如 `<br>`、`<strong>` 和 `<code>`。

### 課程與學期設定

- `data/source/courses/115-1.json` 同時提供首頁課程卡片、課程詳細頁及導覽列教材連結的資料。
- `data/source/site.json` 的 `semesters` 控制首頁學期選單的顯示，`materialCourses` 依課程 ID 設定教材選單與順序。
- 第二學期課程及報名名單保留既有的資料，預設隱藏。正式開放前請更新該學期資料，並設定 `semesters` 中對應的 `visible` 為 `true`。
- 在 `data/source/records.json` 將 `published` 改為 `true`，即可開放目前隱藏的社課紀錄區。請先更新欲公開的簡報內容。
- 社員心得依學年度拆分，首次點選指定年度時才下載該年度資料。

### CDN、版本與備援

`data/manifest.json` 由本站讀取，記錄每份資料的路徑、SHA-256 與 CDN 使用設定。公開且較穩定的內容優先從 jsDelivr 載入。

```text
https://cdn.jsdelivr.net/gh/NsysuWebDesignClub-ORG/NsysuWebDesignClub15th@main/data/dist/<資料檔>.<內容雜湊>.min.json
```

每次資料變更都會自動產生不同檔名，即使 CDN 仍快取舊版，也能依新索引取得正確檔案。若 CDN 載入失敗、逾時或檔案雜湊不符，將改讀 GitHub Pages 中同版本的壓縮 JSON。每個頁面會共用相同資料的載入 Promise。

最新消息、全站設定、社課紀錄和報名名單均使用同源 JSON。開發時透過 localhost 或 127.0.0.1 預覽，所有資料直接由本機 HTTP 伺服器提供。

### 圖片素材分類規範

- `images/ui/` 存放全站共用的 Logo、Favicon、社群圖示、輪播箭頭與樣式背景底紋。
- `images/10th/` ～ `images/14th/` 存放歷屆黑客松回顧照及活動照片。
- `images/15th/` 存放本屆幹部、社課及活動照片。

JSON 中的圖片及站內頁面路徑以網站根目錄為基準。例如 `images/15th/cm1.webp`，在首頁與 `class/` 子目錄都可以正常載入。

## 🔒 個資與姓名編碼

社員報名名單已依學期拆成 JSON，每筆包含編號、UTF-8 Base64 編碼姓名、系級及報名課程清單。現有的編碼姓名保留原值，其餘名單中的姓名亦使用相同方式編碼，瀏覽器載入資料後會自動解碼顯示。

新增資料時，可以使用 Node.js 將姓名轉換成 Base64 後填入 `nameBase64` 欄位。

```javascript
Buffer.from("學生姓名", "utf-8").toString("base64")
```

Base64 為可還原的編碼，公開 GitHub 儲存庫及網站上的 JSON 仍可被讀取。報名名單由本站提供，避免透過 jsDelivr 的長期檔案快取發布。移除任何公開資料前，也應考量 Git 的歷史版本與既有快取。

## 🚀 本地開發與預覽

本站使用 `fetch()` 非同步載入導覽列及 JSON，請透過本機 HTTP 伺服器開啟。

```bash
node scripts/build-data.mjs
python -m http.server 8000
```

開啟瀏覽器訪問 [http://localhost:8000](http://localhost:8000) 即可預覽網站。
