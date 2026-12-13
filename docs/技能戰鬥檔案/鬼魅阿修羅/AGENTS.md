# 易經白話批次交接

共用話術檔由指定的 A 端寫入。每卦六爻一批。兩端在專案內以 PowerShell 7 執行 `scripts/asura-batch.ps1`，指定 `-Batch` 卦序及自己的 `-Role A` 或 `-Role B`。

- A 用 `-Action start` 開批。於一端讀取話術 JSON 及 SHA256，準備只含本批目標段號和條目的候選 JSON；使用 `-Action write -Candidate 候選檔 -ExpectedHash 讀取時的指紋`。寫入時鎖住共用檔，過期底稿須重讀。
- A 寫完六爻後以 `-Action ready` 標記可驗收並交給 B。驗收期間，A 的同批寫入會被拒絕。
- 每次交驗產生新時間戳及新章。B 開始驗收時從 status 取章，通過或退回均須用 `-Seal` 交回當次的章。
- B 只讀原文、話術與頁面，核驗三句分行直出、老師原文下置、點爻名展開對照及 320 像素窄屏流程。通過用 `-Action pass`。退件用 `-Action return -Line 爻位 -Sentence 當下處境|爻意|今日行動`。A 只提供該句要更換的樣板欄位或五層話術欄位，以 write 寫回後，必須再次 ready，由 B 使用新章驗收。
- 兩端可用 `-Action status` 查批次狀態。鎖衝突時保留現場；所有編輯均經同一入口，禁止從另一編輯器直接覆寫。
