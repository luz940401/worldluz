# 白板效能量測

執行：`node tests/performance.cjs before|after`。使用 Puppeteer 透過 CDP 控制由 Playwright 啟動的 Edge（本機 Edge 不接受 Puppeteer 的預設啟動旗標）。Windows、headless、1600×1000，500 張卡、330 條關係、41 區域框，9 類型輪替，全部關係啟用。拖曳 2 秒；縮放 10 次；編輯包含兩個 animation frames 等待畫面提交。未作 CPU 節流，不代表所有中階筆電的保證。

| 指標 | 修改前 ms | B 完成後 ms |
|---|---:|---:|
| dragFrameMs | 198.95 | 16.97 |
| zoomFrameMs | 21.21 | 16.54 |
| editMs | 1020.10 | 100.90 |
| inspectorMs | 1079.90 | 48.40 |

拖曳由每秒約 5 幀提升為約 59 幀。測量結果會受系統負載、螢幕刷新率與卡片實際內容影響；長篇全文、圖片解碼與第一次匯入不包含在穩態拖曳數字中。

## A–D 全部完成後

相同測試、全部關係開啟，套用類型尺寸後的單次結果（2026-12-07）：

| 指標 | 最終 ms |
|---|---:|
| dragFrameMs | 17.06 |
| zoomFrameMs | 16.61 |
| editMs | 96.10 |
| inspectorMs | 51.70 |

約 58.6 fps；開啟檢視器 51.7ms。測試的拖曳以 Puppeteer 在頁面發送 pointer 事件並逐 rAF 取樣；縮放呼叫與滾輪共用的 zoom()。卡片內文為固定短篇，沒有讓 137 張真實遠端圖片同時下載，因此仍需在使用者筆電以實際備份確認首次圖片載入與長篇全文的體感。

驗證：npm test（11 項）、test:ui、test:campaign、test:board、layout-editor-ui、card-resize-ui、timeline-ui、terms-ui 均通過。示意截圖 `test-results/type-sizes.png` 顯示世界／城鎮／人物尺寸、從 memo 推導的真實 GitHub Pages 圖片及無來源徽章。截圖與原始量測 JSON 留在本機 test-results（Git 忽略）。

## 分類瀏覽（2026-12-07）

測試：`npm run test:reading`。使用可重現的 509 卡、332 關係、41 區域框 fixture（並非尚未取得的 v4.10 原始備份）。1600×1100 的 Edge headless，量測從選分類到兩個 animation frames 後；每次斷言小於 300ms。

| 分類 | 切換 ms |
|---|---:|
| place:deep | 119.8 |
| primordial | 22.2 |
| characters | 22.5 |
| organizations | 22.6 |
| dictionary | 22.9 |
| term:field | 32.9 |
| place:deep | 8.3 |

分類切換不呼叫白板排版、不修改故事資料。名稱／別名索引與收錄集合使用記憶體快取；格狀卡片只先解析首屏詞彙，其餘進入視窗時補上連結。原文由 inspector 或展開按鈕完整閱讀。
