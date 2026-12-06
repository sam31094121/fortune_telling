/** Versioned transport contract, NOT a second calculation engine.
 * The independent list detects omissions even when a response silently shrinks.
 * Extend only together with a reviewed backend rule/version; no fixed UI count.
 */
export const ASURA_SOURCE_CONTRACT = {
  version: 'DUAL_SHENSHA_REFERENCE_CHART_V6',
  /** 後端只供查表、沒有核定話術的項目：不進阿修羅解讀，也不借其他話術頂替。 */
  lookupOnlyIds: ['xueren', 'fude', 'tianxi', 'fuyin', 'fuxing', 'taijiGuiren', 'tianguan', 'jiedu', 'qiuyu', 'tiantu', 'yinyangSha', 'muku'] as readonly string[],
  ruleIds: [
    'tiandehe', 'tiande', 'yuede', 'longde', 'tiangou', 'jinkui', 'wugui', 'zaisha', 'liue', 'muyu', 'yuepo', 'ripo',
    'jiangxing', 'yima', 'gejiao', 'yuanchen', 'yangren', 'taohua', 'waiTaohua', 'tianyi', 'wenchang', 'huagai',
    'kuigang', 'kongwang', 'jinyu', 'xuetang', 'hongyan', 'lushen', 'tianyiDoctor', 'jiesha', 'guchen', 'guasu',
    'guoyin', 'tianchu', 'tianshe', 'sanqi', 'wangshen', 'yinyangChacuo', 'guluan', 'shieDabai', 'liuxia', 'sifei',
    'yuedehe', 'feiren', 'jinshen', 'bazhuan', 'jiuchou', 'liuxiu', 'sangmen', 'baihu', 'bingfu', 'pima',
    'suipo', 'yuekong', 'jielu', 'tianzhuan', 'dizhuan', 'shiling', 'ride', 'rigui', 'panan', 'anlu',
    'jinshenDay', 'tuishen', 'gonglu',
  ],
} as const;
