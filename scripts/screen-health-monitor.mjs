#!/usr/bin/env node

import { appendFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync, openSync, closeSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { canRecoverService } from './screen-health-recovery-policy.mjs';
import { TIMED_OUT_MARKER, runWithTimeoutRetry, warmUpUrls, assessEnvironment } from './screen-health-stability.mjs';

const execFileAsync = promisify(execFile);

const PROJECT_ROOT = process.cwd();
const PORT = Number(process.env.SCREEN_HEALTH_PORT || 8888);
const BASE_URL = process.env.SCREEN_HEALTH_BASE_URL || `http://localhost:${PORT}`;
const TIMEOUT_MS = Number(process.env.SCREEN_HEALTH_TIMEOUT_MS || 12000);
const WATCH_INTERVAL_MS = Number(process.env.SCREEN_HEALTH_INTERVAL_MS || 30000);
const STARTUP_TIMEOUT_MS = Number(process.env.SCREEN_HEALTH_STARTUP_TIMEOUT_MS || 65000);
const args = new Set(process.argv.slice(2));
const WATCH = args.has('--watch');
// Recovery must be explicitly requested. A routine check may never alter app
// functionality, content, cards, or customer data.
const AUTO_REPAIR = args.has('--recover-server');
const MOBILE_FIRST = args.has('--mobile-first');
const CLEAR_CACHE_DURING_REPAIR = args.has('--clear-cache');
const REPORT_DIR = path.join(PROJECT_ROOT, 'reports', 'screen-health');
const REPORT_FILE = path.join(REPORT_DIR, 'latest.json');
const LOG_FILE = path.join(REPORT_DIR, 'monitor.log');
const NEXT_OUT_LOG = path.join(PROJECT_ROOT, '.screen-health-next.out.log');
const NEXT_ERR_LOG = path.join(PROJECT_ROOT, '.screen-health-next.err.log');

const CARD_ROUTES = [
  { id: 'CARD_01', module: 'nameology', title: 'AI 姓名學', path: '/nameology' },
  { id: 'CARD_BEAST_GAME', module: 'beast_game_lineup', title: '神獸決鬥組陣台', path: '/beast-game' },
  { id: 'CARD_STAR_BEASTS', module: 'star_beasts', title: '神獸圖鑑與本人神獸入口', path: '/star-beasts' },
  { id: 'CARD_02', module: 'ziwei', title: '紫微斗數', path: '/insight' },
  { id: 'CARD_03', module: 'numerology', title: '易經論數字', path: '/numerology' },
  { id: 'CARD_04', module: 'soul_match', title: '靈魂配對', path: '/match' },
  { id: 'CARD_05', module: 'music', title: 'AI 專屬生命歌曲', path: '/music' },
  { id: 'CARD_06', module: 'bazi', title: 'AI 八字命盤', path: '/bazi' },
  { id: 'CARD_07', module: 'zodiac', title: 'AI 西洋星座', path: '/zodiac' },
  { id: 'CARD_08', module: 'tarot', title: 'AI 塔羅牌', path: '/tarot' },
  { id: 'CARD_09', module: 'growth_center', title: 'AI 個人成長中心', path: '/growth-center' },
  { id: 'CARD_NAMEOLOGY_BAZI', module: 'nameology_bazi', title: '姓名學與八字入口', path: '/nameology?mode=bazi' },
  { id: 'CARD_DUAL_CHART', module: 'dual_chart', title: '易經神煞入口', path: '/dual-chart' },
  { id: 'CARD_GHOST_ASURA', module: 'ghost_asura', title: '鬼魅阿修羅入口', path: '/ghost-asura' },
  { id: 'CARD_RED_LUAN', module: 'red_luan', title: '紅鸞心動入口', path: '/red-luan-heartbeat' },
  { id: 'CARD_3D', module: 'taiji_3d', title: '立體太極模型入口', path: '/3D' },
  { id: 'CARD_NINE_GRID', module: 'nine_grid', title: '九宮格與生命密碼入口', path: '/nine-grid' },
];

const HEALTH_ROUTES = [
  { id: 'HOME', module: 'home', title: '首頁太極核心', path: '/' },
  { id: 'READY', module: 'ready', title: 'Next.js Ready', path: '/internal/health/ready' },
];

// These primary experiences are rendered on the homepage rather than at their
// own routes. Keep their structural checks beside the normal route scan so a
// mobile-first health report does not accidentally treat a reachable homepage
// as proof that its primary actions are still available.
const HOME_COMPONENT_CHECKS = [
  {
    id: 'HOME_TAIJI',
    module: 'taiji_evolution',
    title: '首頁太極演化與層數控制',
    path: '/',
    sourcePath: 'components/TaijiSystem.tsx',
    requiredMarkers: [
      'aria-label="太極演化系統"',
      'aria-label="太極二十四層預覽控制"',
      'aria-label="選擇太極演化層數"',
      'Array.from({ length: 24',
      'onClick={() => selectJourneyStep(layer)}',
    ],
  },
  {
    id: 'HOME_QUEST',
    module: 'today_direction_quest',
    title: '今日定向關卡',
    path: '/',
    sourcePath: 'components/TodayDirectionQuest.tsx',
    requiredMarkers: [
      'id="today-direction-quest"',
      'data-quest-action="start"',
      '90 秒',
      '免填資料',
      'stage === \'area\'',
    ],
  },
  {
    id: 'HOME_GROWTH',
    module: 'home_growth_entry',
    title: '易經個人成長中心入口',
    path: '/',
    sourcePath: 'app/page.tsx',
    requiredMarkers: [
      'home-growth-entry',
      'aria-label="八張探索卡片連結"',
      'HOME_GROWTH_MODULE_GUIDES',
      'href="/growth-center"',
    ],
    expectedOccurrences: [{ marker: "id: '", count: 8, within: 'HOME_GROWTH_MODULE_GUIDES' }],
  },
  {
    id: 'HOME_ENTRY_MAP',
    module: 'home_navigation_and_entries',
    title: '首頁快速入口、推薦與服務入口',
    path: '/',
    sourcePath: 'app/page.tsx',
    requiredMarkers: [
      '<HomeQuickNavigation />',
      'HOME_QUICK_NAV',
      'id="home-eight-card-route"',
      'href="/match"',
      'href="/music"',
      'href="/nameology"',
      'href="/numerology"',
      'href="/bazi"',
      'href="/zodiac"',
      '<TarotEntryCard />',
      'href="/star-beasts"',
      'FeatureVisitorCounter featureKey="home"',
      '<LineVipShareCard friendHref={lineFriendHref} onShare={handleLineShare} />',
    ],
  },
];

// LEVEL_01 is a sensor-driven mobile experience. A reachable homepage alone
// cannot prove that the motion physics, audio guard, re-entry path and the
// LEVEL_02–24 firewall remain intact, so run its deterministic checks as part
// of every health scan. These tests use synthetic sensor values only.
const BEHAVIOR_CHECKS = [
  {
    id: 'CARD_REQUEST_LIFECYCLE',
    module: 'card_request_lifecycle',
    title: '數字、八字與紅鸞換人重算、舊回應隔離及失敗重試',
    path: '/',
    script: 'test:card-request-lifecycle',
    timeoutMs: 60000,
  },
  {
    id: 'BAZI_ZIWEI_SHARED_PILLARS',
    module: 'bazi_ziwei_shared_pillars',
    title: '八字與紫微共用四柱、日期與未知時辰交叉核對',
    path: '/dual-chart',
    script: 'test:bazi-ziwei-cross',
    timeoutMs: 60000,
  },
  {
    id: 'BAZI_OUTPUT_CONSISTENCY',
    module: 'bazi_output_consistency',
    title: '八字逐項輸出、進度勾選與校驗範圍一致',
    path: '/bazi',
    script: 'test:bazi-output-availability',
  },
  {
    id: 'BAZI_SERVICE_AVAILABILITY',
    module: 'bazi_service_availability',
    title: '八字神煞、老師判讀與配對補強實際放行狀態',
    path: '/bazi',
    script: 'check:bazi-service-health',
  },
  {
    id: 'BAZI_SHENSHA_LIVE_FLOW',
    module: 'bazi_shensha_live_flow',
    title: '神煞出生資料到真實API與四柱顯示的固定命例核對',
    path: '/dual-chart',
    script: 'test:iching-shensha-live-api', // npm script renamed in 3b19d01（神煞易經→易經神煞）
    timeoutMs: 120000,
  },
  {
    id: 'BAZI_SOURCE_REGISTRY_COMPLETE',
    module: 'bazi_source_registry',
    title: '八字來源登記完整性（未驗證或缺古籍來源即失敗）',
    path: '/dual-chart',
    script: 'check:bazi-registry-completeness',
  },
  {
    // 「擋得對」(test:bazi-traditional-gate) 不能代替「功能完整」：任一客戶功能未放行即失敗並列名。
    id: 'BAZI_FEATURE_COMPLETE',
    module: 'bazi_feature_complete',
    title: '八字客戶功能完整（排盤、五項神煞、老師判讀、五神、紅鸞皆須放行）',
    path: '/bazi',
    script: 'test:bazi-feature-complete',
  },
  {
    id: 'HOME_TAIJI_LEVEL01_MOTION',
    module: 'taiji_level_01_motion',
    title: '第一層太極手機感測、慣性、水平儀與回場',
    path: '/',
    script: 'test:taiji-level-01',
  },
  {
    id: 'TAIJI_IOS',
    module: 'taiji_ios_visibility',
    title: '太極在 Apple 手機可見（圖案與遊戲）',
    script: 'test:taiji-ios',
  },
  {
    id: 'HOME_TAIJI_LEVEL01_UI',
    module: 'taiji_level_01_ui',
    title: '第一層太極啟動與降級介面邊界',
    path: '/',
    script: 'test:taiji-level-01-ui',
  },
  {
    id: 'ICHING_NO_FABRICATED_HOUR',
    module: 'iching_no_fabricated_hour',
    title: '易經起卦不得代填午時；無時辰改給補時辰出路',
    script: 'test:iching-hour',
  },
  {
    id: 'BEAST_STAKE_REWARD',
    module: 'beast_stake_reward',
    title: '押注獎勵：後端結算、沒收明確告知、重播不重複發獎',
    script: 'test:beast-stake',
  },
  {
    id: 'BEAST_CHARGE_RELEASE',
    module: 'beast_charge_release',
    title: '衝鋒釋出：只放行通過審查的素材，未過的不上場',
    script: 'test:beast-release',
    timeoutMs: 60000,
  },
  {
    id: 'BEAST_RELEASE_AUDIT',
    module: 'beast_release_audit',
    title: '釋出稽核：技能檔庫與實際檔案逐張對得上',
    script: 'check:beast-releases',
    timeoutMs: 60000,
  },
  {
    id: 'BEAST_PRODUCTION_RETRY',
    module: 'beast_production_retry',
    title: '重產流程：身分對應、明確細修、三次上限',
    script: 'test:beast-retry',
  },
  {
    id: 'BEAST_BATTLEFIELD',
    module: 'beast_battlefield',
    title: '神獸戰場：一卡一區、合法位置唯一來源、雙方分離',
    script: 'test:beast-battlefield',
    timeoutMs: 60000,
  },
  {
    id: 'BEAST_BATTLE_BRIDGE',
    module: 'beast_battle_bridge',
    title: '戰場接戰鬥：橋接只翻譯不當裁判，勝負只來自核心',
    script: 'test:beast-bridge',
    timeoutMs: 60000,
  },
  {
    id: 'BEAST_WEAPONS',
    module: 'beast_weapons',
    title: '暴風型武器：部位對得上文件、六十把不重複、聲音只有一個來源',
    script: 'test:beast-weapons',
    timeoutMs: 60000,
  },
  {
    id: 'BEAST_ELEMENT_CONCEPT',
    module: 'beast_element_concept',
    title: '核心概念：相生相剋大於戰鬥力，帶剋的低戰力打得贏',
    script: 'test:beast-element-concept',
    timeoutMs: 90000,
  },
  {
    id: 'BEAST_GUARDIANS',
    module: 'beast_guardians',
    title: '四大神獸：二十八宿歸屬不重不漏，強弱標示不說謊',
    script: 'test:beast-guardians',
    timeoutMs: 60000,
  },
  {
    id: 'NO_FABRICATED_COUNTERS',
    module: 'no_fabricated_counters',
    title: '禁止作假：計數器沒有憑空底數，也不會自己長大',
    script: 'test:no-fake-counters',
  },
  {
    id: 'BEAST_REWARD_CLAIM',
    module: 'beast_reward_claim',
    title: '獎勵儀式：發獎不等於入袋，領了才算收藏',
    script: 'test:beast-reward',
    timeoutMs: 60000,
  },
  {
    id: 'BEAST_CHARGE_CLIP',
    module: 'beast_charge_clip',
    title: '六秒影片播放條件與玩家音訊路徑（不含逐片驗收）',
    script: 'test:beast-clip',
  },
  {
    id: 'BEAST_BEAST_VOICE',
    module: 'beast_beast_voice',
    title: '本體叫聲：六十張各有來源、對手完全靜音',
    script: 'test:beast-voice',
  },
  {
    id: 'BEAST_CARD_SPEC',
    module: 'beast_card_spec',
    title: '神獸卡正統規格：63×88、四處共用、放牌不跳版',
    script: 'test:beast-card-spec',
  },
  {
    id: 'BEAST_CARD_GAME_CORE',
    module: 'beast_card_game_core',
    title: '神獸公平性：六十張、三席十二氣、技能對象與一千局抽樣',
    script: 'test:beast-fairness',
    timeoutMs: 45000,
  },
  {
    id: 'BEAST_ORB_TREASURES',
    module: 'beast_orb_treasures',
    title: '寶珠二十五法寶：同色4至8盾精確發獎、五色只升盾、消耗及保存',
    script: 'test:beast-match3-treasures',
  },
  {
    id: 'BEAST_ORB_AUTHORITY',
    module: 'beast_orb_authority',
    title: '寶石捷連線：獨立終局預期、後端確認、畫面與重送保存一致',
    script: 'test:beast-orb-authority',
    timeoutMs: 180000,
  },
  {
    id: 'BEAST_ORB_LAYOUT_STABILITY',
    module: 'beast_orb_layout',
    title: '寶石捷連線：短螢幕靜止盤面與捲軸切換不抖動',
    script: 'test:beast-layout-stability',
    timeoutMs: 180000,
  },
  {
    id: 'BEAST_ORB_REPLAY',
    module: 'beast_orb_replay',
    title: '寶珠逐輪真實連線：5/6/7顆、保留珠、手機桌面先標示再消除',
    script: 'test:beast-match3-replay',
    timeoutMs: 240000,
  },
  {
    id: 'BEAST_ORB_DROP_RENDER_STABILITY',
    module: 'beast_orb_render_stability',
    title: '寶石捷連線：掉珠狀態僅按變化更新、接取計數與手動攻擊正常',
    script: 'test:beast-drop-render-stability',
    timeoutMs: 180000,
  },
  {
    id: 'BEAST_INTERACTIVE',
    module: 'beast_interactive',
    title: '新回合制：六十張定位、能量、補位與一千場煙霧抽樣',
    script: 'test:beast-interactive',
    timeoutMs: 45000,
  },
  {
    id: 'STAR_BEAST_SELF_ENTRY_API',
    module: 'star_beast_self_entry_api',
    title: '本人神獸入口：無假時辰、生日核對與對戰陣容限制',
    script: 'test:star-beast-entry-api',
    timeoutMs: 45000,
  },
  {
    id: 'HEALTH_RECOVERY_POLICY',
    module: 'health_recovery_policy',
    title: '健康檢查復原界線：規則失敗不重啟服務',
    script: 'test:screen-health-policy',
  },
  {
    id: 'HEALTH_STABILITY',
    module: 'health_stability',
    title: '健檢穩定性：只重試逾時、斷言不重試、不穩照實標示、預熱後量環境',
    script: 'test:screen-health-stability',
  },
  {
    id: 'THREE_IN_ONE_INTEGRATION',
    module: 'three_in_one_integration',
    title: '三合一整合：八字×紫微四柱核對，缺一不成立',
    script: 'test:three-in-one',
  },
  {
    id: 'THREE_CORE_TRADITIONAL_DEFECTS',
    module: 'three_core_traditional_defects',
    title: '三核心原典缺陷：禁止以流程通過代替算法正確',
    script: 'check:three-core-traditional-health',
  },
  {
    id: 'MEIHUA_ORIGINAL_CASES',
    module: 'meihua_original_cases',
    title: '梅花原典取數算例（不代表生辰流程已核實）',
    script: 'test:meihua-original-cases',
  },
  {
    // 路由 200 不代表客戶填得進去：2026-09-15 正式站手機上，生日一湊齊元件就重掛、
    // 鍵盤收掉，後面打的字全部消失，健檢卻照樣綠燈。這一項用真的 Chrome、手機寬度逐鍵走完整張表。
    id: 'ZIWEI_FORM_FILL',
    module: 'ziwei_form_fill',
    title: '紫微表單手機實填：逐鍵輸入焦點不跑、送出後出三柱',
    path: '/insight',
    script: 'test:ziwei-form-fill',
    timeoutMs: 150000,
  },
  {
    // 老師在 AI 失敗時會安靜改走本地後備文字，API 照樣 200，路由健檢看不出來。
    // 2026-09-15 Gemini 月度花費上限用完，全站老師都在走後備，健檢卻綠燈。
    id: 'AI_TEACHER_AVAILABILITY',
    module: 'ai_teacher_availability',
    title: '紫微老師輸出與八字後端校驗契約（不代表八字進階服務可用）',
    script: 'test:ai-teacher-availability',
    timeoutMs: 40000,
  },
  {
    id: 'AI_CUSTOMER_MESSAGE',
    module: 'ai_customer_message',
    title: 'AI 失敗時客戶只看到中文，不看到額度、金鑰、網址原文',
    script: 'test:ai-customer-message',
  },
  {
    id: 'ZIWEI_DISPLAY_ONLY',
    module: 'ziwei_display_only',
    title: '紫微前端只顯示：塔羅、老師合盤、年齡由後端算，畫面無內部用語',
    script: 'test:ziwei-display-only',
  },
  {
    id: 'HOME_TAIJI_LEVEL02_24_LOCK',
    module: 'taiji_level_02_24_lock',
    title: '太極第 2～24 層隔離鎖定',
    path: '/',
    script: 'test:taiji-lock',
  },
];

function nowIso() {
  return new Date().toISOString();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function ensureReportDir() {
  await mkdir(REPORT_DIR, { recursive: true });
}

async function log(message, type = 'INFO') {
  await ensureReportDir();
  const line = `[${nowIso()}] [${type}] ${message}`;
  console.log(line);
  await appendFile(LOG_FILE, `${line}\n`, 'utf8');
}

function routeUrl(routePath) {
  return `${BASE_URL}${routePath}`;
}

async function fetchRoute(routePath) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const startedAt = Date.now();

  try {
    const response = await fetch(routeUrl(routePath), {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache',
        'User-Agent': MOBILE_FIRST
          ? 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36 Tiandiren-Mobile-Health/1.0'
          : 'Tiandiren-Screen-Health-Monitor/1.0',
        ...(MOBILE_FIRST ? { 'Viewport-Width': '390', 'Sec-CH-UA-Mobile': '?1' } : {}),
      },
      signal: controller.signal,
    });
    const text = await response.text();
    return {
      ok: response.status >= 200 && response.status < 400,
      status: response.status,
      durationMs: Date.now() - startedAt,
      length: text.length,
      text,
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      durationMs: Date.now() - startedAt,
      length: 0,
      error: error instanceof Error ? error.message : String(error),
      text: '',
    };
  } finally {
    clearTimeout(timeout);
  }
}

function hasBrokenHtml(text) {
  return [
    'Application error',
    'Internal Server Error',
    'NEXT_HTTP_ERROR_FALLBACK',
    '__next_error__',
  ].some((marker) => text.includes(marker));
}

async function checkRoute(route) {
  const response = await fetchRoute(route.path);
  const minLength = route.path === '/internal/health/ready' ? 2 : 500;
  const pageLooksHealthy = response.ok && response.length >= minLength && !hasBrokenHtml(response.text);
  const status = pageLooksHealthy ? 'PASSED' : 'FAILED';
  return {
    ...route,
    status,
    httpStatus: response.status,
    durationMs: response.durationMs,
    htmlLength: response.length,
    error: response.error || null,
    issue: pageLooksHealthy
      ? null
      : response.error || `route ${route.path} returned status ${response.status} with ${response.length} bytes`,
  };
}

// A route can return valid HTML while its Next.js CSS asset is missing. That
// leaves mobile customers with a white, unstyled page even though a basic HTTP
// health check says the homepage is available. Verify the delivered stylesheet
// includes the primary homepage quest module, which is deliberately a visual
// (not just structural) health signal.
async function checkHomeVisualStyles() {
  const startedAt = Date.now();
  const home = await fetchRoute('/');
  // Next serves app/page.css in dev and content-hashed chunks in production.
  // Only follow stylesheets linked by this page, never arbitrary HTML URLs.
  const links = home.text.match(/<link\b[^>]*>/gi) ?? [];
  const paths = links
    .filter(link => /\srel=["']stylesheet["']/i.test(link))
    .map(link => link.match(/\shref=["'](\/_next\/static\/css\/(?:app\/page|[a-f0-9]+)\.css(?:\?[^"']*)?)["']/i)?.[1]?.replaceAll('&amp;', '&'))
    .filter(Boolean);
  const devPath = paths.find(path => path.startsWith('/_next/static/css/app/page.css'));
  const cssPaths = devPath ? [devPath] : [...new Set(paths)];

  if (!home.ok || !cssPaths.length) {
    return {
      id: 'HOME_VISUAL_STYLES',
      module: 'home_visual_styles',
      title: '首頁手機視覺樣式',
      path: '/',
      status: 'FAILED',
      httpStatus: home.status,
      durationMs: Date.now() - startedAt,
      htmlLength: home.length,
      error: home.error || null,
      issue: 'homepage did not provide its page stylesheet',
    };
  }

  const requiredMarkers = ['TodayDirectionQuest_quest'];
  const sheets = await Promise.all(cssPaths.map(async path => ({ path, css: await fetchRoute(path) })));
  const { path: cssPath, css } = sheets.find(sheet => !sheet.css.ok)
    ?? sheets.find(sheet => requiredMarkers.every(marker => sheet.css.text.includes(marker)))
    ?? sheets[0];
  const missingMarkers = requiredMarkers.filter((marker) => !css.text.includes(marker));
  const issue = !css.ok
    ? css.error || `homepage stylesheet returned status ${css.status}`
    : missingMarkers.length > 0
      ? `homepage stylesheet is incomplete: missing ${missingMarkers.join(', ')}`
      : null;

  return {
    id: 'HOME_VISUAL_STYLES',
    module: 'home_visual_styles',
    title: '首頁手機視覺樣式',
    path: cssPath,
    status: issue ? 'FAILED' : 'PASSED',
    httpStatus: css.status,
    durationMs: Date.now() - startedAt,
    htmlLength: css.length,
    error: css.error || null,
    issue,
  };
}

async function checkHomeComponent(component) {
  const startedAt = Date.now();
  const sourceFile = path.join(PROJECT_ROOT, component.sourcePath);

  try {
    const source = await readFile(sourceFile, 'utf8');
    const missingMarkers = component.requiredMarkers.filter((marker) => !source.includes(marker));
    let occurrenceIssue = null;

    for (const rule of component.expectedOccurrences ?? []) {
      const start = source.indexOf(rule.within);
      const scope = start >= 0 ? source.slice(start, source.indexOf('];', start) + 2) : '';
      const count = scope.split(rule.marker).length - 1;
      if (count !== rule.count) {
        occurrenceIssue = `${rule.within} expected ${rule.count} entries, found ${count}`;
        break;
      }
    }

    const issue = missingMarkers.length > 0
      ? `missing mobile interaction markers: ${missingMarkers.join(', ')}`
      : occurrenceIssue;

    return {
      id: component.id,
      module: component.module,
      title: component.title,
      path: component.path,
      sourcePath: component.sourcePath,
      status: issue ? 'FAILED' : 'PASSED',
      httpStatus: null,
      durationMs: Date.now() - startedAt,
      htmlLength: source.length,
      error: null,
      issue,
    };
  } catch (error) {
    return {
      id: component.id,
      module: component.module,
      title: component.title,
      path: component.path,
      sourcePath: component.sourcePath,
      status: 'FAILED',
      httpStatus: null,
      durationMs: Date.now() - startedAt,
      htmlLength: 0,
      error: error instanceof Error ? error.message : String(error),
      issue: 'unable to read homepage card source',
    };
  }
}

/**
 * 共用的神獸 TypeScript 編譯，整場健檢只做一次。
 *
 * 五支守門測試都以編譯開頭、都寫到同一個 .beast-game-build/。
 * 循序跑時只是浪費四次各 1.4 秒；改成並行之後會互相覆蓋輸出——
 * 那種錯不會每次發生，只會偶爾紅一次，最難查。所以先編好再放行。
 */
async function runSharedBeastBuild() {
  const startedAt = Date.now();
  try {
    await execFileAsync(
      process.platform === 'win32' ? 'cmd.exe' : 'npm',
      process.platform === 'win32' ? ['/d', '/s', '/c', 'npm.cmd run build:beast'] : ['run', 'build:beast'],
      { cwd: PROJECT_ROOT, windowsHide: true, timeout: 120000, maxBuffer: 1024 * 1024 },
    );
    await log(`神獸測試產物編譯完成（${Date.now() - startedAt}ms），子行程不再重複編譯`, 'INFO');
  } catch (error) {
    // 編不起來就讓各支自己編——寧可慢，也不要因為這一步而整場紅。
    await log(`共用編譯沒成功，改由各支自行編譯：${error instanceof Error ? error.message : String(error)}`, 'WARN');
  }
}

// 逾時類失敗（環境慢）重試一次，通過就標 flaky；斷言失敗永遠不重試。規則見 screen-health-stability.mjs。
function checkHealthScript(check) {
  return runWithTimeoutRetry(() => checkHealthScriptOnce(check));
}

async function checkHealthScriptOnce(check) {
  const startedAt = Date.now();
  // npm.cmd is a batch file on Windows and cannot be spawned directly with
  // execFile. Run it through cmd.exe so a healthy verification is never
  // mistaken for a failed service and sent through recovery.
  const command = process.platform === 'win32' ? 'cmd.exe' : 'npm';
  const commandArgs = process.platform === 'win32'
    ? ['/d', '/s', '/c', `npm.cmd run ${check.script}`]
    : ['run', check.script];

  try {
    const { stdout, stderr } = await execFileAsync(command, commandArgs, {
      cwd: PROJECT_ROOT,
      windowsHide: true,
      timeout: check.timeoutMs ?? TIMEOUT_MS,
      // 共用的 TypeScript 產物在下面編過一次了，子行程不必各編各的。
      env: { ...process.env, SCREEN_HEALTH_BASE_URL: BASE_URL, BEAST_BUILD_READY: '1' },
      maxBuffer: 1024 * 1024,
    });
    return {
      ...check,
      status: 'PASSED',
      sourcePath: null,
      httpStatus: null,
      durationMs: Date.now() - startedAt,
      htmlLength: 0,
      error: null,
      issue: null,
      output: `${stdout}${stderr}`.trim().slice(-2000),
    };
  } catch (error) {
    // execFile 的 timeout 會直接殺掉子行程，訊息裡沒有逾時字樣；補上記號才分得出「被殺」和「斷言失敗」。
    const detail = (error instanceof Error ? error.message : String(error)) + (error && error.killed === true ? ` ${TIMED_OUT_MARKER}` : '');
    // 檢查腳本多把逐項結果印在 stdout；execFile 的 error.message 只帶 stderr，失敗項目名稱會被吃掉。
    // 把 ERROR／NOT READY／FAIL／UNAVAILABLE／UNRESOLVED／SUMMARY 行帶進 issue，讓報告直接列出未放行的 claim／功能。
    const childStdout = error && typeof error.stdout === 'string' ? error.stdout : '';
    const namedLines = childStdout.split(/\r?\n/).filter((line) => /^(ERROR|NOT READY|FAIL|UNAVAILABLE|UNRESOLVED|SUMMARY)\b/.test(line.trim()));
    const named = namedLines.length ? `\n${namedLines.join('\n').slice(0, 3000)}` : '';
    return {
      ...check,
      status: 'FAILED',
      sourcePath: null,
      httpStatus: null,
      durationMs: Date.now() - startedAt,
      htmlLength: 0,
      error: detail,
      issue: `${check.title} verification failed: ${detail}${named}`,
      output: `${childStdout}${error && typeof error.stderr === 'string' ? error.stderr : ''}`.trim().slice(-2000),
    };
  }
}

// 神煞列畫面檢查：阻斷式。以真實 calculateDualChart＋真實閘門渲染雙命盤 PillarGrid，
// 後端未完成運算、API 未回傳、前端只顯示待核／受限／資料缺漏或佔位內容時一律 FAILED。
// 檢查本身跑不起來也視為 FAILED，避免只憑頁面可開啟就誤判健康。
async function checkDualChartShenShaDisplay() {
  const check = {
    id: 'DUAL_CHART_SHENSHA_DISPLAY',
    module: 'dual_chart_shensha_display',
    title: '易經神煞：四柱神煞後端運算到前端顯示',
    path: '/dual-chart',
  };
  const startedAt = Date.now();
  let stdout = '';
  let runError = null;
  try {
    ({ stdout } = await execFileAsync(process.execPath, ['scripts/dual-chart-iching-shensha-display-check.cjs'], {
      cwd: PROJECT_ROOT, windowsHide: true, timeout: 120000, maxBuffer: 1024 * 1024,
    }));
  } catch (error) {
    stdout = error && typeof error.stdout === 'string' ? error.stdout : '';
    runError = error instanceof Error ? error.message : String(error);
  }
  const jsonLine = stdout.split(/\r?\n/).reverse().find((line) => line.startsWith('SHENSHA_DISPLAY_JSON:'));
  let parsed = null;
  try {
    parsed = jsonLine ? JSON.parse(jsonLine.slice('SHENSHA_DISPLAY_JSON:'.length)) : null;
  } catch {
    parsed = null;
  }
  const warnings = parsed ? parsed.warnings : [`檢查無法執行：${runError || '沒有輸出結果'}`];
  return {
    ...check,
    status: warnings.length ? 'FAILED' : 'PASSED',
    sourcePath: 'app/dual-chart/BaziChart.tsx',
    httpStatus: null,
    durationMs: Date.now() - startedAt,
    htmlLength: 0,
    error: runError,
    issue: warnings.length ? warnings.join('；') : null,
    warnings,
    output: stdout.trim().slice(-2000),
  };
}

async function scanScreenHealth() {
  const startedAt = nowIso();
  const routes = [];

  // 預熱：先用長逾時把每個頁面各打兩輪（只 GET）。開發伺服器第一次編譯一頁常超過 12 秒，
  // 不預熱的話冷頁面會被誤判成壞掉；第二輪的耗時同時用來判斷環境是否偏慢。
  const warmUp = assessEnvironment(await warmUpUrls([...HEALTH_ROUTES, ...CARD_ROUTES].map((route) => routeUrl(route.path))));
  await log(
    `Warm-up: ${warmUp.count} pages, median ${warmUp.medianMs}ms, slowest ${warmUp.slowest ? `${warmUp.slowest.url} ${warmUp.slowest.ms}ms` : 'n/a'}${warmUp.slow ? ' — environment is SLOW' : ''}.`,
    warmUp.slow ? 'WARN' : 'INFO',
  );
  if (warmUp.slow) {
    // 只發警告、不算失敗、不重啟：環境慢時其他項目的逾時失敗要先懷疑環境，不要先懷疑程式。
    routes.push({
      id: 'ENV_SLOW',
      title: '環境偏慢（逾時類失敗請先懷疑環境）',
      path: null,
      status: 'WARNING',
      httpStatus: null,
      durationMs: warmUp.maxMs,
      issue: `預熱後頁面耗時中位數 ${warmUp.medianMs}ms、最慢 ${warmUp.slowest ? `${warmUp.slowest.url} ${warmUp.slowest.ms}ms` : ''}；開發伺服器可能已膨脹，建議重啟（清 8888 再開）後重跑。`,
    });
  }

  for (const route of [...HEALTH_ROUTES, ...CARD_ROUTES]) {
    const result = await checkRoute(route);
    routes.push(result);
    await log(`${result.status} ${result.title} ${result.path} (${result.httpStatus}, ${result.durationMs}ms)`, result.status === 'PASSED' ? 'INFO' : 'WARN');
  }

  const visualStyles = await checkHomeVisualStyles();
  routes.push(visualStyles);
  await log(`${visualStyles.status} ${visualStyles.title} CSS delivery (${visualStyles.httpStatus}, ${visualStyles.durationMs}ms)`, visualStyles.status === 'PASSED' ? 'INFO' : 'WARN');

  for (const component of HOME_COMPONENT_CHECKS) {
    const result = await checkHomeComponent(component);
    routes.push(result);
    await log(`${result.status} ${result.title} homepage interaction coverage (${result.durationMs}ms)`, result.status === 'PASSED' ? 'INFO' : 'WARN');
  }

  /*
    守門測試：先編一次，再並行跑。

    原本是循序，十九項一項一項排隊，其中最久的一項就 16 秒；
    但它們彼此independent——各自跑自己的斷言，不共用狀態。
    唯一會互相踩到的是那五支寫同一個 .beast-game-build/ 的，
    所以先在這裡編好、設 BEAST_BUILD_READY=1，子行程就不會再各編各的。

    上限四個同時跑：再多不會更快（機器就那些核），
    而且同時開太多 node 反而會讓有 timeout 的項目誤判成逾時。
  */
  await runSharedBeastBuild();
  const CONCURRENCY = 4;
  const queue = [...BEHAVIOR_CHECKS];
  const behaviourResults = [];
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
      for (let check = queue.shift(); check; check = queue.shift()) {
        behaviourResults.push(await checkHealthScript(check));
      }
    }),
  );
  // 回報順序照設定檔排，不照完成先後——每次跑出來的報告要長得一樣，才比對得出差異。
  for (const check of BEHAVIOR_CHECKS) {
    const result = behaviourResults.find((r) => r.id === check.id);
    if (!result) continue;
    routes.push(result);
    await log(`${result.status}${result.flaky ? ' (FLAKY: passed on retry)' : ''} ${result.title} health verification (${result.durationMs}ms)`, result.status === 'PASSED' && !result.flaky ? 'INFO' : 'WARN');
  }

  const shenShaDisplay = await checkDualChartShenShaDisplay();
  routes.push(shenShaDisplay);
  await log(`${shenShaDisplay.status} ${shenShaDisplay.title} (${shenShaDisplay.durationMs}ms)${shenShaDisplay.issue ? `: ${shenShaDisplay.issue}` : ''}`, shenShaDisplay.status === 'PASSED' ? 'INFO' : 'WARN');

  // WARNING 只提醒、不算失敗：不影響 report.ok，也不會觸發任何復原。
  const warned = routes.filter((route) => route.status === 'WARNING');
  const failed = routes.filter((route) => route.status !== 'PASSED' && route.status !== 'WARNING');
  // 逾時後重試才通過的項目：算通過，但必須照實列出，不得悄悄變綠。
  const flaky = routes.filter((route) => route.flaky === true);
  return {
    ok: failed.length === 0,
    version: 'screen-health-monitor-v1',
    baseUrl: BASE_URL,
    port: PORT,
    startedAt,
    completedAt: nowIso(),
    mode: WATCH ? 'WATCH' : 'ONCE',
    scanProfile: MOBILE_FIRST ? 'MOBILE_FIRST' : 'STANDARD',
    autoRepair: AUTO_REPAIR,
    summary: {
      total: routes.length,
      passed: routes.length - failed.length - warned.length,
      failed: failed.length,
      warnings: warned.length,
      flaky: flaky.length,
      screenStatus: failed.length === 0 ? 'HEALTHY' : 'UNHEALTHY',
    },
    environment: { warmUp },
    flakyRoutes: flaky.map((route) => ({
      id: route.id,
      title: route.title,
      attempts: route.attempts,
      firstFailure: route.firstFailure,
    })),
    failedRoutes: failed.map((route) => ({
      id: route.id,
      title: route.title,
      path: route.path,
      issue: route.issue,
    })),
    warningRoutes: warned.map((route) => ({
      id: route.id,
      title: route.title,
      path: route.path,
      issue: route.issue,
    })),
    routes,
  };
}

async function writeReport(report) {
  await ensureReportDir();
  await writeFile(REPORT_FILE, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
}

async function getPortPids() {
  const parsePids = (output) => output
    .split(/\r?\n/)
    .filter((line) => line.includes(`:${PORT}`) && /LISTENING/i.test(line))
    .map((line) => Number(line.trim().split(/\s+/).at(-1)))
    .filter((pid) => Number.isInteger(pid) && pid > 0 && pid !== process.pid);

  if (process.platform === 'win32') {
    try {
      const { stdout } = await execFileAsync('powershell.exe', [
        '-NoProfile',
        '-Command',
        `Get-NetTCPConnection -LocalPort ${PORT} -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique`,
      ], { cwd: PROJECT_ROOT, windowsHide: true });

      const pids = stdout
        .split(/\r?\n/)
        .map((line) => Number(line.trim()))
        .filter((pid) => Number.isInteger(pid) && pid > 0 && pid !== process.pid);
      if (pids.length > 0) return [...new Set(pids)];
    } catch {
      // Fall through to netstat. Some Windows shells block Get-NetTCPConnection.
    }

    try {
      const { stdout } = await execFileAsync('netstat', ['-ano'], { cwd: PROJECT_ROOT, windowsHide: true });
      return [...new Set(parsePids(stdout))];
    } catch {
      return [];
    }
  }

  try {
    const { stdout } = await execFileAsync('sh', ['-c', `lsof -ti tcp:${PORT}`], { cwd: PROJECT_ROOT });
    return stdout
      .split(/\r?\n/)
      .map((line) => Number(line.trim()))
      .filter((pid) => Number.isInteger(pid) && pid > 0 && pid !== process.pid);
  } catch {
    return [];
  }
}
async function stopPortProcesses() {
  const pids = await getPortPids();
  if (pids.length === 0) {
    await log(`No process is listening on port ${PORT}.`);
    return;
  }

  for (const pid of pids) {
    try {
      process.kill(pid, 'SIGTERM');
      await log(`Stopped process ${pid} on port ${PORT}.`, 'REPAIR');
    } catch (error) {
      await log(`Unable to stop process ${pid}: ${error.message}`, 'WARN');
    }
  }
}

async function waitForPortToRelease() {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if ((await getPortPids()).length === 0) return true;
    await sleep(500);
  }
  return false;
}

async function clearNextCache() {
  const nextCache = path.resolve(PROJECT_ROOT, '.next');
  const projectRootWithSep = `${path.resolve(PROJECT_ROOT)}${path.sep}`;

  if (!nextCache.startsWith(projectRootWithSep)) {
    throw new Error(`refusing to clear Next.js artifacts outside project root: ${nextCache}`);
  }

  if (existsSync(nextCache)) {
    await rm(nextCache, { recursive: true, force: true });
    await log('Cleared .next build artifacts.', 'REPAIR');
  }
}

function startDevServer() {
  // Use the same installed Next CLI as npm run dev, without a detached cmd/npm
  // wrapper. Keep launch failures observable instead of discarding stderr.
  const out = openSync(NEXT_OUT_LOG, 'a');
  const err = openSync(NEXT_ERR_LOG, 'a');
  try {
    const child = spawn(process.execPath, [
      path.join(PROJECT_ROOT, 'node_modules', 'next', 'dist', 'bin', 'next'),
      'dev', '-H', '0.0.0.0', '-p', String(PORT),
    ], {
      cwd: PROJECT_ROOT,
      detached: true,
      windowsHide: true,
      stdio: ['ignore', out, err],
    });
    child.on('error', (error) => { void log(`Dev server launch failed: ${error.message}`, 'ERROR'); });
    child.unref();
    return child.pid;
  } finally {
    closeSync(out);
    closeSync(err);
  }
}
async function waitForHealthyHome() {
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const home = await checkRoute(HEALTH_ROUTES[0]);
    if (home.status === 'PASSED') return true;
    await sleep(2500);
  }
  return false;
}

async function waitForAllRoutesHealthy() {
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const report = await scanScreenHealth();
    if (report.ok) return true;
    await sleep(2500);
  }
  return false;
}

async function repairScreenHealth(reason) {
  await log(`Screen health recovery started: ${reason}`, 'REPAIR');
  await stopPortProcesses();
  if (!(await waitForPortToRelease())) {
    throw new Error(`port ${PORT} is still in use; skipped cache cleanup to protect the active service`);
  }
  if (CLEAR_CACHE_DURING_REPAIR) {
    await clearNextCache();
  }
  const pid = startDevServer();
  await log(`Started Next.js dev server on port ${PORT} (PID ${pid}).`, 'REPAIR');

  if (!(await waitForHealthyHome())) {
    throw new Error(`port ${PORT} did not become healthy after recovery`);
  }

  await log(`Port ${PORT} recovered and homepage is reachable.`, 'SUCCESS');
}

async function runOnce() {
  await log(`Screen health scan started (${MOBILE_FIRST ? 'mobile-first' : 'standard'} profile).`);
  let report = await scanScreenHealth();

  if (canRecoverService(report, AUTO_REPAIR)) {
    const reason = report.failedRoutes.map((route) => `${route.title} ${route.path}`).join(', ');
    await writeReport({ ...report, recoveryStatus: 'REPAIRING' });
    await repairScreenHealth(reason);
    report = await scanScreenHealth();
    report.recoveryStatus = report.ok ? 'RECOVERED' : 'RECHECK_FAILED';
  } else {
    report.recoveryStatus = report.ok ? 'NOT_NEEDED' : AUTO_REPAIR ? 'NOT_APPLICABLE' : 'DISABLED';
  }

  await writeReport(report);
  await log(`Screen health result: ${report.summary.screenStatus} (${report.summary.passed}/${report.summary.total}, warnings ${report.summary.warnings ?? 0}, flaky ${report.summary.flaky ?? 0})`, report.ok ? 'SUCCESS' : 'ERROR');
  return report;
}

async function main() {
  do {
    const report = await runOnce();
    if (!WATCH) {
      process.exitCode = report.ok ? 0 : 1;
      return;
    }
    await sleep(WATCH_INTERVAL_MS);
  } while (true);
}

main().catch(async (error) => {
  await log(`Screen health monitor crashed: ${error.message}`, 'ERROR');
  process.exitCode = 1;
});
