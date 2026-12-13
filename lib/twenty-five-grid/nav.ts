/**
 * 「同一份出生資料・繼續看」導覽條。
 * 帶入方式只用各頁「原本就支援」的機制，不改其他頁面邏輯；網址一律不帶生日。
 * - canonical：該頁原本就會讀 tdh_canonical_birth_profile_v1（UnifiedBirthForm、SelfStarBeastEntry 等），選「我自己」時帶入；
 *   若該頁的本人檔（tdh_self_birth_profile_v1）已有資料，依該頁原規則以本人檔為準。
 * - link：該頁沒有可用的帶入機制，只放連結。
 */
export type NavPrefill = 'canonical' | 'link';
export interface GridNavLink { href: string; label: string; prefill: NavPrefill; how: string }

export const GRID_NAV_LINKS: ReadonlyArray<GridNavLink> = [
  { href: '/bazi', label: '八字命盤', prefill: 'canonical', how: 'UnifiedBirthForm：本人檔優先，沒有再讀唯一出生資料檔' },
  { href: '/insight', label: '易經紫微斗數', prefill: 'canonical', how: '紫微頁：本人檔優先，沒有再讀唯一出生資料檔' },
  { href: '/dual-chart', label: '易經神煞（八字＋紫微）', prefill: 'canonical', how: 'UnifiedBirthForm' },
  { href: '/ghost-asura', label: '鬼魅阿修羅', prefill: 'canonical', how: 'UnifiedBirthForm' },
  { href: '/star-beasts', label: '星宿神獸', prefill: 'canonical', how: 'SelfStarBeastEntry' },
  { href: '/zodiac', label: '易經西洋星座', prefill: 'canonical', how: '星座頁：本人檔優先，沒有再讀唯一出生資料檔' },
  { href: '/nameology?mode=bazi', label: '八字姓名學', prefill: 'canonical', how: '姓名學頁讀唯一出生資料檔（網址參數 mode=bazi 為該頁原有，不含生日）' },
  { href: '/numerology', label: '易經論數字', prefill: 'link', how: '該頁沒有讀出生資料的機制，只放連結' },
  { href: '/nine-grid', label: '九宮格靈動數字', prefill: 'link', how: '該頁沒有讀出生資料的機制，只放連結' },
];
