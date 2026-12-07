# 織界 JSON 匯入格式

JSON 使用 UTF-8。一般備份是一個劇本；雲端與保護副本可包含整個書架。`version: 1` 保留原有意義，不得改成 2；新增 `schemaVersion: 2` 表示目前的擴充格式。舊檔缺少 schemaVersion 仍可直接匯入。所有新增欄位均選填。未識別的 JSON 欄位會原樣保留；HTML 仍經安全清理。不要在備份放帳密或 API secret。

## 劇本根物件

|欄位|型別|預設／用途|
|---|---|---|
|version|number|必填，固定 1|
|schemaVersion|number|省略視為舊版，載入補 2；新匯出為 2|
|name|string|未命名世界|
|nodes|Card[]|必填，最多 10000 張；id 不得重複|
|relations|Relation[]|必填，可空陣列|
|regions|Region[]|[]；舊分區框仍支援|
|calendars|Calendar[]|省略使用預設紀元；明確指定的陣列不被覆寫|
|currentYear|Year 或 null|省略採格蘭歷 139 年|
|layoutBackup|object 或省略|上次整理前的 positions: [{id,x,y}]、regions、view: {x,y,z}；只還原版面|
|primaryStoryId|string|original，書架主劇本 id|
|otherStories|[{id:string,world:劇本}]|[]，其他劇本；匯入書架備份會新增副本，保留原書架|

## Card

|欄位|型別|預設／用途|
|---|---|---|
|id|string|必填、非重複的穩定識別碼，建議 UUID|
|type|string|必填：world、continent、town、organization、character、event、task、foreshadow、note|
|name|string|必填，卡片標題|
|body|string|空字串；舊 HTML 與輕量 Markdown 可共存，顯示層轉換不改寫原文|
|x,y|number|0，白板座標，載入範圍 -100000 至 100000|
|parentId|string|空字串，指向上層 id；不自動改寫舊分類欄位|
|source|string|空字串（不顯示徽章）；非空選項 GM裁定／官網／玩家遭遇／玩家推測，既有值保留|
|lifeStatus|string|未知；人物可選 存活／死亡／封印／失蹤／未知|
|birth,death|Year 或 null|null，人物出生／死亡年份|
|yearStart,yearEnd|Year 或 null|null，事件起訖年份|
|aliases|string|空字串，多個別名以逗號、頓號或換行分隔|
|continent,town,organization,location|string|空字串，舊分類指向卡片 id，分別為大陸、出生／所在城鎮、組織、目前所在地；仍可編輯|
|treeParent|string|空字串，舊 Excel 樹圖的父節點；保留不改名|
|status|string|空字串；task 預設構想中，可用構想中／進行中／已完成／已捨棄；foreshadow 可用構想中／已埋下／已回收／已捨棄|
|category,memo|string|空字串，詞條分類與備註|
|pinned|boolean|false；固定白板位置並顯示角落釘選面板|
|image|string 或省略|主圖，data:image/png、jpeg、webp;base64,... 或白名單 HTTPS 圖片網址（規則見 A）|
|extraImages|string[]|[]，合併保留圖片，格式同 image|
|participantIds|string[]|[]，事件明確參與者；關係及內文提及的人物也列入年齡與一致性檢查|
|importedMentions|string[]|[]，匯入的提及卡片 id|
|inbox|boolean|false，待整理靈感|
|cardWidth,cardHeight|number 或省略|省略時依類型／size 與全文內容；既有自訂值優先，顯示寬 200–1000、高 200–1400|
|size|string|auto（預設）、xl、l、m、s、xs，詳見 D|
|collapsed|boolean|false，收合卡片內文，不刪內容|
|branchCollapsed|boolean|false，依 parentId 隱藏子孫；不刪資料|
|notesCollapsed|boolean|false，收合右側筆記編輯框|
|editorWidth,editorHeight|number 或省略|使用響應式預設；可由使用者拖曳調整|
|timelineOverrides|object|{}；鍵是自動辨識句子的 JSON signature 加出現序號，值見下節；外部程式建議用結構化年份而非自行建立鍵|
|mergedRecords|Card[]|[]；合併時保存來源完整資料，避免不同欄位值遺失|

Year = `{ "era": "格蘭歷", "year": 139 }`。era 是曆法名稱字串，可用古神歷／格蘭歷或自訂曆法；year 是整數，元年為 1。不確定時用 null，不用 0 表示未知。無法換算的紀元會警告，不猜測年齡。

## 關係、區域、曆法

Relation = `{id:string, from:string, to:string, label:string}`，各欄必填，from/to 是卡片 id。指向不存在 id 的關係仍保留並列入警告。分類由 label 推導，不修改 label：血緣、師徒、隸屬、同盟、敵對、其他。父母檢查中，`父親`、`母親`、`父母`、`父子`、`母女`、`父女`、`母子` 表示 from 是父母、to 是子女；`子女`、`兒子`、`女兒` 表示 from 是子女、to 是父母。單純「血緣」不推定方向。

Region = `{name:string, subtitle:string, x:number,y:number,w:number,h:number,labelOnly?:boolean}`。labelOnly 預設 false，true 表示僅顯示分區標題。文字預設空字串，四個幾何數值必須有限且絕對值小於 100000。

Calendar = `{name:string,start:number,end:number|null,join:"next"|"same"}`。按由早到晚排列；start/end 為包含端點的年數，仍在使用可 end:null。join 指這個紀元第一年接續上一紀元的次年 next，或同年 same；第一項忽略 join。跨紀元排序需要前項 end。

預設：`[{"name":"古神歷","start":1,"end":633,"join":"next"},{"name":"格蘭歷","start":1,"end":null,"join":"next"}]`。絕對年份以第一紀元第一年為 0；古神歷633=632，格蘭歷1=633。年齡按年差計，不推定生日月份。

`timelineOverrides` 的每項值可以有 calendar:string、year:number|null、endCalendar:string、end:number|null、approx:boolean=false、kind:string=事件（事件／回憶／預言／傳聞／刻意設定）、relative:boolean=false、corrected:boolean=false、excluded:boolean=false。原句變更後舊鍵仍保留但不再套用。

## 安全與相容性

body 支援安全 HTML：div、p、br、b、strong、i、em、ul、ol、li，以及帶 data-ref 的內部 a 連結。script/style/iframe/object/svg/img 等會移除。圖片只放 image/extraImages。原始文字中的 `**粗體**`、`*斜體*`、`# 標題`、`- 清單`、`1. 清單`、`[[名稱或別名]]` 在閱讀時呈現；不執行 HTML 或 JavaScript。重複別名不任選連結對象。

不要將 schemaVersion 當成同步 revision。雲端 revision、owner、dirty、edited、衝突判定與保護副本由既有同步引擎管理，不是劇本 JSON 必要欄位；新增欄位隨整份劇本同步。

## 最小範例

```json
{
  "version": 1,
  "schemaVersion": 2,
  "name": "我的戰役",
  "currentYear": {"era":"格蘭歷","year":139},
  "nodes": [
    {"id":"world-1","type":"world","name":"質界","body":"戰役的主要世界","x":0,"y":0},
    {"id":"land-1","type":"continent","name":"晨曦大陸","parentId":"world-1","x":300,"y":0},
    {"id":"hero-1","type":"character","name":"艾倫","aliases":"小艾","parentId":"land-1","source":"GM裁定","lifeStatus":"存活","birth":{"era":"格蘭歷","year":110},"body":"**繪圖師**，來自 [[晨曦大陸]]。","x":600,"y":0}
  ],
  "relations": [],
  "regions": []
}
```

## 匯入模式

取代匯入：只取代當前劇本，可按復原；匯入前會保留保護副本。
合併匯入：先預覽卡片新增／更新／不變數量並確認。依 id 合併卡片與關係，同 id 以檔案為準，不在檔案內的保留。省略的劇本層欄位保留目前值；明確提供的 name/calendars/currentYear/regions 等以檔案為準。其他劇本書架不因單一劇本合併而消失。雲端衝突處理不受影響。

## 與 Excel 的區別

JSON 是完整且可往返的備份格式。Excel 是既有的故事整理交換表；本版補上世界類型與 parentId 樹狀銜接，但 Excel 仍不承載全部生命、來源、結構化年份及版面欄位。需要外部程式無損整理時，請以本文的 JSON 格式交換。

## 網址圖片（A）
`image` 與 `extraImages` 保留原欄位與預設值，也接受 HTTPS 圖片網址。允許網域集中於 `media.js` 的 `IMAGE_HOST_ALLOWLIST`，目前僅 `luz940401.github.io`；路徑副檔名限 png/jpg/jpeg/webp/gif 或無副檔名。不接受 HTTP、其他協定、帳密或自訂連接埠。既有 PNG/JPEG/WebP base64 仍支援。
沒有有效 `image` 時，從 `memo`、`body` 順序找第一個有效網址作封面；其餘出現在圖庫。推導結果不寫回備份或同步資料。使用「設為封面」才會改 `image`，原封面保留至 `extraImages`。移除封面後仍可能顯示備註內的推導圖片，移除原文網址即可停止推導。
圖片採延遲載入、非同步解碼、no-referrer；失敗時隱藏圖片並保留固定圖片框。縮放低於 35% 的新卡片不設定圖片 src。

## 顯示效能（B）
白板 DOM、連結名稱索引、解析內文、實際尺寸與視窗剔除快取都只存在記憶體，不增加 JSON 欄位。縮放低於 35% 只呈現標題與類型；低於 20% 不顯示線條標籤。「只顯示選中卡片的關係線」預設啟用，偏好存於此裝置 localStorage，不改故事資料。
關閉年表只標記 dirty；開啟時才延遲重新解析。同步仍逐次記錄編輯序號以防競爭遺失資料；本機 dirty metadata 寫入合併為 180ms，既有雲端上傳為 1200ms debounce，revision/owner/clean 狀態仍即時保存。

## 來源徽章（C）
缺少或空字串 `source` 的預設值為空字串，選單顯示「（無）」，不顯示徽章。既有 `source: "GM裁定"` 是明確資料，仍原樣保留並顯示，不擅自清空。玩家推測繼續採虛線樣式。

## 卡片尺寸（D）

新增選填 `size: "auto" | "xl" | "l" | "m" | "s" | "xs"`，缺少或無效時視為 `"auto"`。純顯示欄位，隨原本 JSON 同步，不改分類語意。舊的 `cardWidth`／`cardHeight` 若存在仍優先；選擇尺寸等級會清除該卡自訂寬高，可復原。

| 類型 | 寬 | 最小高度 | 標題 px | 縮圖高度 |
|---|---:|---:|---:|---:|
|world|560|360|28|220|
|continent|460|300|24|180|
|town|360|240|20|140|
|organization|300|200|18|120|
|event|270|180|16|110|
|character|240|170|16|100|
|foreshadow / task / note|210|140|14|80|

手動 xl/l/m/s/xs 對應世界／大陸／城鎮／組織／筆記的尺寸。未知類型的尺寸查詢回退 225×170、標題18、縮圖100（匯入類型驗證仍維持既有合法類型清單）。最小高度不是裁切高度；長文仍可完整展開或自行收合。

不會在載入／匯入時修改 x/y。「依大小重新排開」先保存可下載保護副本，再用實際寬高對全部卡片檢查碰撞，跨區域框也會比較。按原 y/x 順序處理，同列（原始 y 差不超過 24px）優先向右推，其餘向下推，卡片之間預留 24px。固定卡片不移動；若兩張固定卡片本來就重疊，會提示先解除固定，不會套用半成品。區域歸屬採操作前最大交疊面積，只用於擴大原區域框，不限制碰撞比較範圍。復原與復原排列都能還原位置及區域框。

## 舊固定高度重算

「依新寬度重算高度」是使用者主動操作，不在載入時自動執行。先保存保護副本，再刪除 `size` 缺少或為 `auto` 且有數值 `cardHeight` 的卡片高度，改依現有寬度、類型最小高度與完整內容計算。保留 `cardWidth`、座標、區域框、正文及手動尺寸等級。無新欄位；可用復原／重做恢復原 `cardHeight`。建議先重算高度，再「依大小重新排開」。

### 閱讀與排版的顯示上限
卡片的最大高度只屬顯示設定，不寫入 JSON：筆記／伏筆／任務 600px，人物／事件／組織／城鎮 700px，大陸 900px，世界 1000px。超出內文可在卡內捲動，原文完整保留。排版測量暫時使用完整內容與固定圖片框，與目前縮放無關；不改 view 或資料。排開後的區域框依成員最終座標重新計算，包含原成員、最終落在框內的卡與同名城鎮／大陸卡；可用復原排列還原。

## 分類瀏覽與詞彙庫（只讀）
分類頁與詞彙庫不新增任何 JSON 欄位，不修改卡片座標、區域框或分支收合狀態。分類選擇只存此瀏覽器 localStorage，按劇本 id 分開。編輯仍透過既有 inspector。
地點收錄取聯集：主卡、同名或別名區域內的卡（左上座標）、town/location/continent/organization 欄位指向主卡、關係線的一層鄰居，以及 body/memo 中提及名稱或別名。每張卡可同時標示多個收錄理由。詞彙重名時不猜測指向。
原初收錄「創世（太初創世紀）」區域和 category 含「創世」的卡；神祇分類比對名稱或 category 的神祇／神明／神靈／遠古存在／上古存在。其他固定分類依 type、source 或 GM 待補 category 判斷；GM 待補也收錄正文／備註的「（待確認）」。
新頁面與 inspector 的「閱讀與詞彙連結」預覽採至少兩字、最長詞優先、每段同一詞條只連一次，不連自己。原編輯器保留原文，不把自動連結寫回 body。地點、世界與組織連結開啟對應分類；其他詞條開啟 inspector。詞彙庫的詞條頁列出主卡及所有提及它的卡。

## 時間線／現況（只讀）
新頁面直接使用 worldTimeline.extract／assess 與 offsets，包含 birth、death、yearStart、yearEnd、文字年份及 timelineOverrides；excluded 的時間點不列入，無法換算的時間置於待定位。依絕對年份排序、按紀元分段，加入 currentYear 的現在標記，不寫回任何日期。
現況近五年含目前年度及前四年，依既有紀元換算；事件範圍與此期間重疊也收錄。進行中的任務限定 status=進行中；未揭露伏筆排除已回收／已揭露／已捨棄／已完成；待確認項目來自 body/memo 的（待確認）或 category 含 GM 待補。地點篩選使用分類瀏覽的同一個聯集規則。「只看事件」只限制上半部時間軸，現況仍保留任務與伏筆。
