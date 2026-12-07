# 白板效能量測

執行：`node tests/performance.cjs before|after`。使用 Puppeteer 透過 CDP 控制由 Playwright 啟動的 Edge（本機 Edge 不接受 Puppeteer 的預設啟動旗標）。Windows、headless、1600×1000，500 張卡、330 條關係、41 區域框，9 類型輪替，全部關係啟用。拖曳 2 秒；縮放 10 次；編輯包含兩個 animation frames 等待畫面提交。未作 CPU 節流，不代表所有中階筆電的保證。

| 指標 | 修改前 ms | B 完成後 ms |
|---|---:|---:|
| dragFrameMs | 198.95 | 16.97 |
| zoomFrameMs | 21.21 | 16.54 |
| editMs | 1020.10 | 100.90 |
| inspectorMs | 1079.90 | 48.40 |

拖曳由每秒約 5 幀提升為約 59 幀。測量結果會受系統負載、螢幕刷新率與卡片實際內容影響；長篇全文、圖片解碼與第一次匯入不包含在穩態拖曳數字中。
