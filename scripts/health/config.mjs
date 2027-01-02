// 首頁 17 卡手機健康檢查設定（只描述「要查什麼」，不含任何產品邏輯）。
// 卡片順序取自首頁 .home-feature-launch 捲動載入後的實際視覺順序。
export const HOME_CARD_SELECTOR = '.home-feature-launch';

export const CARDS = [
  { n: 1, id: 'tarot', href: '/tarot', name: '古老塔羅牌' },
  { n: 2, id: 'red-luan', href: '/red-luan-heartbeat', name: '桃花紅鸞心動' },
  { n: 3, id: 'numerology', href: '/numerology', name: '易經八卦' },
  { n: 4, id: 'ghost-asura', href: '/ghost-asura', name: '鬼魅阿修羅' },
  { n: 5, id: 'insight', href: '/insight', name: '易經紫微斗數' },
  { n: 6, id: 'match', href: '/match', name: '易經靈魂配對' },
  { n: 7, id: 'music', href: '/music', name: '生成一首歌', gated: true },
  { n: 8, id: 'zodiac', href: '/zodiac', name: '易經西洋星座' },
  { n: 9, id: 'bazi', href: '/bazi', name: '易經八字命盤' },
  { n: 10, id: 'nameology', href: '/nameology', name: '易經姓名學' },
  { n: 11, id: 'nameology-bazi', href: '/nameology?mode=bazi', name: '八字姓名學' },
  { n: 12, id: 'dual-chart', href: '/dual-chart', name: '紫微八字神煞', gated: true },
  { n: 13, id: 'star-beasts', href: '/star-beasts', name: '戰鬥神獸卡片' },
  { n: 14, id: '3d', href: '/3D', name: '立體太極模型' },
  { n: 15, id: 'nine-grid', href: '/nine-grid', name: '九宮格靈動數字' },
  { n: 16, id: 'twenty-five-grid', href: '/twenty-five-grid', name: '天地人二十五宮格' },
  { n: 17, id: 'number-fortune', href: '/number-fortune', name: '數字論好壞' },
];

// 首頁本身也當一列檢查（第 0 列），並在手機寬度做「早滑被拉回」檢查。
export const HOME = { n: 0, id: 'home', href: '/', name: '首頁' };

export const VIEWPORTS = [
  { width: 360, height: 780, mobile: true },
  { width: 390, height: 844, mobile: true },
  { width: 1280, height: 900, mobile: false },
];

// 子流程：寶珠大小不縮。盤面需要遊戲進行中才會出現；沒出現就誠實標 SKIP，不為了出盤面去開局（開局會寫帳本）。
export const SUBFLOWS = [
  {
    id: 'bead-size',
    href: '/beast-game/match3-hard',
    cellSelector: '[data-testid="match3-board"] [data-r]',
    minPx: 44, // Match3Board.module.css .orb min-width/min-height
  },
];

// 米其林門檻（業主訂）：品質 9.5／穩定 9／服務 8.5。
export const THRESHOLDS = {
  clsMax: 0.05, // 小於 0.05 才算過
  lateShiftAfterMs: 2500, // 這之後才發生的位移視為「延遲出現的內容」（例如晚到的離線橫幅）
  settleMs: 6000, // 載入後再觀察多久，才抓得到晚到的橫幅
  tapMinPx: 44,
  fontMinBodyPx: 14,
  fontHardMinPx: 12,
  fontSmallShareMax: 0.15, // 可見文字中 <14px 的字數比例上限
  contrastNormal: 4.5,
  contrastLarge: 3,
  lcpGoodMs: 2500,
  lcpPoorMs: 4000,
  earlySwipeAtMs: 400, // DOMContentLoaded 後多久開始滑
  earlySwipePx: 1500,
  earlySwipeWatchMs: 6000,
  earlySwipePullbackPx: 200,
  earlySwipeRuns: 2, // 拉回是時序問題，跑兩次、任一次被拉回就算 FAIL
  // 穩定即止：載入後至少等 settleMinMs；之後 DOM、版面位移、網路都安靜 settleQuietMs 就結束；最多 settleMs。
  // 晚到的錯誤條通常跟著一個請求（失敗才出現），請求進行中不算安靜，所以仍抓得到。
  settleMinMs: 2500,
  settleQuietMs: 1500,
  tbtGoodMs: 200,
  tbtPoorMs: 600,
  extrasSettleMs: 3500, // 五語／減少動態／返回重進那一輪的最長等待
  minCoverage: 0.9, // 涵蓋率低於這個就在報告標注意；--strict 時 exit 1
};

// 桌機（≥800px）門檻。擁有者尚未決定：預設 enabled=false＝桌機沿用手機標準（現狀）。
// 報告會另列「若用下列桌機提案值」的結果，等擁有者決定後把 enabled 改成 true（或執行時加 --desktop-profile）。
export const DESKTOP_PROFILE = {
  enabled: false,
  tapMinPx: 24, // WCAG 2.5.8（AA）最小 24px；手機維持 44
  fontMinBodyPx: 12, // 桌機看得較近，正文小字門檻提案 12px
  fontHardMinPx: 10,
  fontSmallShareMax: 0.15,
};

// 五語（台灣・中國・美國・日本・韓國）：網站以 localStorage 這個鍵記住閱讀語言（components/I18nDisplayLayer.tsx）。
export const I18N = { storageKey: 'interface-reading-language-v1', langs: ['zh-Hans', 'en', 'ja', 'ko'] };

export const MICHELIN_TARGETS = { quality: 9.5, stability: 9, service: 8.5 };

// 頁面上出現這些字樣視為「客戶看得到的錯誤」。
export const VISIBLE_ERROR_RE = /Application error|This page could not be found|Internal Server Error|Unhandled Runtime Error|Something went wrong|發生錯誤|出錯了|載入失敗|服務尚未就緒/;

// 本工具不會用的連接埠（他人服務或被保留）。
export const RESERVED_PORTS = [3010, 3092, 3227, 8888, 9333];

export const DISK = {
  minFreeGbForBuild: 6,
  minFreeGbForRun: 0.3,
  minFreeMemGbForBuild: 2, // next build 在這個 repo 常吃 2G 以上；不足就拒建，避免把同機其他 bot 擠到 OOM
};

// 本機伺服器常缺正式後端設定（Supabase 等），這些 API 回 503 只代表「本機環境沒接後端」，
// 在非正式站目標降為 WARN 並標明；正式站上一律照 FAIL。
export const LOCAL_ENV_GAP_APIS = [/\/api\/home-trust/, /\/api\/guestbook/];
