# SetoTest 上傳結構

```
setogroup/
├─ SetoTest.html          ← 殼（介面，唔含任何題目）
└─ packs/
   ├─ index.json          ← 清單：圖書館「載入可用清單」讀呢個
   ├─ legacy-questions.json
   ├─ legacy-ordering.json
   └─ notes-core.json
```

## 加新題庫包
1. 把 `xxx.json`（或 `.txt`）放入 `packs/`。
2. 喺 `packs/index.json` 加一行：
   `{"id":"part1-01","name":"Part 1 第 1 卷","description":"52 題","file":"part1-01.json","version":1,"count":"52 題"}`
3. 手機圖書館撳「載入可用清單」→「加入」。改咗內容就將 `version` 加 1，圖書館會顯示「有新版」。

## 包格式（JSON）
```json
{ "format":"seto-pack", "id":"part1-01", "name":"Part 1 第 1 卷", "version":1,
  "questions":[{"topic":"","level":"B1","cat":"grammar","q":"…","options":["…","…","…"],
                "answer":"B","explain":"…","vocab":"word=中文|English；…"}],
  "orders":[{"topic":"","level":"B1","first":"…","items":[{"id":"a","text":"…","cue":"…","why":"…"}]}],
  "notes":[{"title":"1. …","blocks":[{"t":"p","x":"…"}]}] }
```
`questions`、`orders`、`notes` 都可以冇。`.txt` 就用貼上格式（✱ 標答案），入面可以混合選擇題同「排序｜」題。

## 注意
- 題目 id 由題目文字自動產生；改咗題目文字等於新題（舊錯題記錄唔會跟）。
- 舊題庫包入面嘅題目 id 保持 `b_0…b_549`，所以舊錯題記錄仍然有效。
- 用 `file://` 打開時 fetch 讀唔到網址，請用 GitHub Pages 網址。

## 生字包
包可以只含生字：`"vocab":["word=中文|English", …]`（或 `{word,zh,en,level}`）。貼上文字格式：
```
生字｜Road signs
程度：A2
stop=停|a sign telling you to stop
```
Flashcard 頂部「來源」下拉可以只睇某個包嘅生字。

## 模組
```
modules/
├─ index.json     ← 清單：{"modules":[{id,name,icon,description,file,version}]}
└─ bookmarks.js   ← export const meta={…}; export function mount(ctx){…}
```
主頁「模組登記表」→ 加入／移除。模組資料存喺 `eq_mod_<id>_*`，備份會包含。改咗模組要將 index.json 嘅 version 加 1。

## 製作工具 maker.html
開 `…/maker.html`：填選擇題／排序題／生字，或者貼上 Excel／CSV／文字格式，下載 JSON 放入 `packs/`。
「固定連結」模式整 `resources/links.json`。可以「載入現有 JSON」再修改，草稿自動存喺該部機。

## 固定連結
`resources/links.json`：`{"links":[{"group":"分組","title":"標題（可留空）","url":"https://…","note":"備註"}]}`
連結收藏模組（v2）會讀呢個檔，所有裝置一樣；標題留空會自動讀取。

## 專題練習包（自創）
`packs/topic-*.json`（選擇題）同 `packs/vocab-*.json`（字卡）按教學筆記各標題整理，可以逐個加入或刪除。
