> 來源：共用技能庫 `skill-1791099540412`，2026-12-19 遷移，原文未改。

# 四柱神煞權威運算核心（SKILL_SHENSHA_CORE｜LOCKED_STANDARD）

## 範圍
只負責四柱神煞判定。不碰排盤、十神、格局、旺衰、喜用、大運流年、紫微、易經。只讀已驗證通過的四柱。

## 鐵律
1. **啟動閘門**：FOUR_PILLARS_STATUS=PASSED 才啟動；否則 SHENSHA_ENGINE_STATUS=BLOCKED 並停止。禁止自補／自改／重排四柱或猜缺資料。
2. **單一權威母版** PRIMARY_SOURCE_MASTER：禁止多版本混算、多網站多數決、現代網站補公式、模型自推規則、古籍自動折衷。每條規則綁 source_master_id／title／version／volume／location／original_text。
3. **古籍轉程式**：原文 → 第一人轉譯 → 第二人獨立覆核 → 一致 → 結構化公式 → 測試案例 → 簽核 → VERIFIED → 發布。需 reviewer_1、reviewer_2、review_status、approved_at；只有 DOUBLE_APPROVED 進 production。
4. **三重綁定**：原文定位＋公式（anchorType／anchorValue／lookupValues）＋測試案例，缺一即 RULE_STATUS=INVALID 不計算。
5. **production 唯讀**：DRAFT→REVIEW→DOUBLE_APPROVED→TESTING→PASSED→PUBLISHED；禁止直接 UPDATE／DELETE；每次修改留 change_id、before/after、reason、changed_by、reviewed_by、published_at。
6. **版本控制**：SHENSHA_RULESET_x.y.z，不覆蓋舊版；每版留 rule_hash、source_hash、test_hash、release_note。
7. **啟動自檢**：SOURCE_MASTER、RULESET_VERSION、EXPECTED vs ACTUAL_RULE_COUNT、RULE_HASH、TEST_COUNT、ENGINE_VERSION；數量不符 → SHENSHA_ENGINE_READY=FALSE，回 SHENSHA_DATA_INCOMPLETE，前端不得顯示部分結果。
8. **每條必回**：狀態只允許 MATCHED／NOT_MATCHED／BLOCKED／ERROR；禁止 MAYBE／LIKELY／POSSIBLE／AI_GUESS。
9. **判定鏈**：shensha_name、anchor_type／pillar／value、lookup_values、matched_value／pillar／position、status、source_master_id／volume／location、rule_version、engine_version、calculation_trace。
10. **前端零運算**：前端不得有任何神煞公式、干支查表、命中邏輯；只讀後端 Result JSON（如 GET /api/shensha/result）做顯示、展開、分類、排序、說明。
11. **AI 永久隔離**：模型只讀 ShenshaResult JSON 做白話／老師版／故事化；不得改 status、anchor、lookup、matched_pillar、source、rule_version。
12. **防漂移**：每次產生 input_hash、ruleset_hash、engine_hash、result_hash；同三者卻不同 result → DETERMINISTIC_ERROR 禁止輸出。
13. **Golden Test**：程式／規則／資料庫／部署／伺服器任一變更都跑；既有 VERIFIED 結果無理由改變 → CI/CD FAIL 禁止部署。
14. **Shadow Migration**：新舊引擎平行比對（名稱、起算、查找字、命中、命中柱、來源、版本），狀態 SAME／DIFFERENT／OLD_ONLY／NEW_ONLY／SOURCE_CONFLICT；DIFFERENT 出差異報告，不靜默覆蓋。
15. **異常即停**：四柱未 PASSED、來源／規則缺失、未雙審、測試缺、數量不足、Hash 異常、新舊引擎異常、來源定位失效 → SHENSHA_ENGINE_STATUS=ERROR；禁止續算、補算、猜、用舊資料墊。

## 資料流
出生資料 → 八字核心排盤 → 四柱驗證 PASSED → 讀唯一母版 → 載入 VERIFIED 規則 → 完整性檢查 → Deterministic Engine → Golden Test／Runtime Validation → Result JSON → 前端顯示 → AI 解讀。

## 最終驗收（全 PASSED 才可上線）
四柱 Gate 鎖定、單一母版、雙人覆核、三綁定、Production 唯讀、版本控制、完整性檢查、前端零運算、AI 零判定、Golden Test、Result Hash 穩定、Shadow Migration、手機／平板／電腦結果一致、同盤重算一致。任一 FAIL 禁止上線。

## 顯示誠實（前端）
未啟動或 BLOCKED 時，格子顯示真實狀態（如「未校驗」／「暫停判定」），不可用模糊的「—」冒充「查過無命中」；「—」只用在已啟動、確實 NOT_MATCHED。

## 最高原則
四柱決定輸入；古籍規則決定判定；後端引擎決定結果；前端只顯示；AI 只解釋。任何一層不得越權。工程或規則變更先報再改。
