> 來源：共用技能庫 `skill-1795622293959`，2026-12-19 遷移，原文未改。註：原檔引用的完整執行腳本 `過關技能檔.sh` 位於本機 MSI／box，未隨本 PR 一併收錄。

# 過關技能檔（工程師專用）

完整可執行腳本：MSI `C:\Users\DRAGON\Desktop\過關技能檔\過關技能檔.sh`（盒子備份 `/workspace/guoguan-skill/過關技能檔.sh`）。先開腳本，依步驟執行 `bash 過關技能檔.sh <函式名>`。

## 第一章 過關技能（12 步）
step1_symptoms → step2_check_prod → step3_sha_to_deploy → step4_vercel_status → step5_emergency_rollback → step6_parallel_diagnosis → step7_known_mechanism → step8_fix_rules → step9_full_tests → step10_push → step11_promote → step12_report

## 第二章 工程師專用危機處理協議（當下立即啟動；`crisis_all` 全印）
2.0 crisis_case_20261125 本次事件真相（證實／推測分開）
2.1 crisis_triggers 觸發條件 T1–T7
2.2 crisis_levels P0／P1／P2
2.3 crisis_0_5min 當下 5 分鐘：確認範圍、vercel rollback（備援 git revert＋promote）、驗證 dpl、暫停新版、通知威諺
2.4 crisis_5_15min 回滾後 10 分鐘手機模擬完整測試（含大量歷史資料老客戶）
2.5 crisis_notify 通知時機＋五行格式
2.6 crisis_customer_message 客戶安撫話術草稿（威諺決定是否發布）
2.7 crisis_forbidden 禁止事項
2.8 crisis_monitoring_plan 上線前防線＋自動監控（計畫，尚未實作）
2.9 crisis_postmortem 24 小時內復盤並寫回本檔

## 鐵律
1. 推送前必須有使用者本人親口同意；其他 agent 的同意不算。
2. 退版只能救急，不等於修好；退版後新推送必須手動 promote。
3. 不得假造結果；證實與推測分開寫。
4. 事件後把確認的真因補進 step7 與 crisis_case_*。
