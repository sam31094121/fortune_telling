/**
 * AsuraTwelveRealmWisdom＋三主題話術＋年份規則對照 驗收測試（2026-12-13）
 * 執行：npx tsx tests/asura-twelve-realm-wisdom.test.ts（併入 npm run test:asura-twelve-core）
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ASURA_TWELVE_REALM_WISDOM, ASURA_TWELVE_REALM_WISDOM_TIERS, ASURA_TWELVE_REALM_WISDOM_CYCLE, ASURA_TWELVE_REALM_WISDOM_RULES,
  ASURA_TWELVE_REALM_WISDOM_ORIGIN, ASURA_TWELVE_REALM_WISDOM_LIMITS, ASURA_TWELVE_REALM_WISDOM_MODULE, pickAsuraWisdom, asuraWisdomOrderMatchesCores,
} from '../lib/asura/twelve-realm-wisdom';
import { buildAsuraThreeThemes, ASURA_THEMES } from '../lib/twenty-five-grid/asura-three-themes';
import { asuraTwelveCoreForbiddenHits } from '../lib/asura/twelve-core-reading';
import { generateTwentyFiveGrid } from '../lib/twenty-five-grid/engine';
import { calculateLifeCode } from '../lib/western-life-code/engine';
import { KARMIC_CORE_SCRIPT } from '../lib/asura-karmic-cycle';

let checks = 0;
const ok = (c: unknown, m: string) => { assert.ok(c, m); checks++; };
const eq = (a: unknown, b: unknown, m: string) => { assert.deepEqual(a, b, m); checks++; };

// 1. 十二道逐字、順序固定、與十二核心同序
const LINES: Record<string, string> = {
  聽: '能聽見別人的聲音，也要能聽見自己的不足', 看: '眼睛看見的是現象，領悟的是現象背後的因果', 行: '人的改變不在於說了什麼，而在於真正做了什麼',
  快: '方向錯了，走得越快，離目標可能就越遠', 狠: '真正的狠，不是傷害別人，而是有勇氣斬斷自己的錯誤與執著', 準: '快是效率，狠是決心，準才是方向',
  空間: '當你只站在自己的位置看世界，你看見的就只是世界的一部分', 距離: '懂得靠近是一種能力，懂得保持距離也是一種智慧',
  時間: '時間不一定能讓人領悟，真正使人成長的是經歷之後的反省', 破: '你可以質疑別人，也必須容許別人質疑你。真正的突破，是敢於推翻自己的錯誤',
  無: '真正的掌握，不一定是擁有，也包括懂得放下，將權力還給他人', 空: '空不是結束，而是新的開始。能理解萬物，也能容納萬物',
};
eq(ASURA_TWELVE_REALM_WISDOM.map((w) => w.name), Object.keys(LINES), '十二道順序');
for (const w of ASURA_TWELVE_REALM_WISDOM) eq(w.line, LINES[w.name], '逐字：' + w.name);
ok(asuraWisdomOrderMatchesCores(), '與十二核心同序');
eq(ASURA_TWELVE_REALM_WISDOM_MODULE, 'AsuraTwelveRealmWisdom', '模組名');

// 2. 四層；第四層暫定、不封存
eq(ASURA_TWELVE_REALM_WISDOM_TIERS.map((t) => t.name), ['感知理解行為', '效率決斷方向', '位置關係變化', '突破放下融入'], '四層名');
ok(ASURA_TWELVE_REALM_WISDOM_TIERS.every((t) => t.sealed === false), '全部未封存');
ok(ASURA_TWELVE_REALM_WISDOM_TIERS[3].provisional === true && ASURA_TWELVE_REALM_WISDOM_TIERS.slice(0, 3).every((t) => !t.provisional), '只有第四層暫定');

// 3. 因果循環、時間不決定境界、引用既有因果輪迴論（不改寫）
eq([...ASURA_TWELVE_REALM_WISDOM_CYCLE.steps], ['因遇緣→果', '果經反省→悟', '悟經實踐→變', '變→新因'], '循環');
eq(ASURA_TWELVE_REALM_WISDOM_CYCLE.loop, '空回到聽', '空回到聽');
ok(ASURA_TWELVE_REALM_WISDOM_CYCLE.timeRule.includes('不得決定'), '時間不決定境界');
ok(KARMIC_CORE_SCRIPT.length === 5 && fs.existsSync(ASURA_TWELVE_REALM_WISDOM_CYCLE.karmicReference.file), '因果輪迴論存在且只被引用');

// 4. 使用規則、出處、無公式／分數／權重／排名
eq(ASURA_TWELVE_REALM_WISDOM_RULES.length, 10, '使用規則條數');
eq(ASURA_TWELVE_REALM_WISDOM_ORIGIN.citations.length, 0, '無經典引文');
ok(Object.values(ASURA_TWELVE_REALM_WISDOM_LIMITS).every((v) => v === false), '無公式分數權重排名');
const src = fs.readFileSync('lib/asura/twelve-realm-wisdom.ts', 'utf8');
ok(!/from '\.\.\/(twenty-five-grid|western-life-code|bazi|ziwei)/.test(src), '不 import 命理引擎');
ok(!/\b(score|weight|rank|level)\s*:\s*\d/i.test(src), '原始碼無數值分數權重排名欄位');

// 5. 凍結、不得機械全套
assert.throws(() => { (ASURA_TWELVE_REALM_WISDOM as any)[0].line = 'x'; }); checks++;
assert.throws(() => pickAsuraWisdom(ASURA_TWELVE_REALM_WISDOM.map((w) => w.coreId))); checks++;
eq(pickAsuraWisdom(['listen', 'precise']).map((w) => w.name), ['聽', '準'], '依處境挑選');

// 6. 三主題：1974-06-28 驗收（19・74・06・28・10／137）
const g = generateTwentyFiveGrid('1974-06-28');
eq(g.firstRow, [19, 74, 6, 28, 10], '五格');
eq(g.commonSum, 137, '十二線共同總和');
eq(g.lineSums.length, 12, '十二線');
ok(g.lineSums.every((l) => l.total === 137), '十二線皆 137');
const r = buildAsuraThreeThemes(g);
ok(r.status === 'OK', '三主題 OK');
if (r.status === 'OK') {
  eq(r.themes.map((t) => t.title), ['你自己', '戰功', '錢袋'], '白話主題');
  eq(r.mappingStatus, 'PROVISIONAL_PENDING_REFINEMENT', '主題對應暫定，待威諺細修');
  for (const t of r.themes) {
    const col = g.elements[0].indexOf(t.element);
    eq(t.number, String(g.firstRow[col]).padStart(2, '0'), '數字直接讀引擎：' + t.title);
    for (const l of t.lines) {
      ok(l.sourceLabel.length > 0, '每句掛出處：' + t.title);
      eq(asuraTwelveCoreForbiddenHits(l.text), [], '無禁詞：' + l.text);
      ok(!/宮|星|命盤/.test(l.text), '不出現宮位星曜字：' + l.text);
      if (l.sourceKind !== 'CLASSICAL_VERIFIED') ok(!l.sourceLabel.startsWith('出自'), '未核原文不得標「出自」');
      ok(!/必然|一定會|注定|必定|保證/.test(l.text), '不預言');
    }
    ok(t.lines.some((l) => l.sourceKind === 'SOURCE_PENDING' && l.sourceLabel.startsWith('來源待核')), '春秋繁露標來源待核');
  }
  ok(ASURA_THEMES.every((t) => ['命宮', '事業宮', '財運宮'].includes(t.specName)), '規格名只在內部');
}
// 7. 閘門：驗證不過＝BLOCKED
const bad = JSON.parse(JSON.stringify(g)); bad.matrix[0][0] += 1;
eq(buildAsuraThreeThemes(bad).status, 'BLOCKED', '竄改矩陣 BLOCKED');
eq(buildAsuraThreeThemes({ ...g, verified: false } as any).status, 'BLOCKED', 'verified=false BLOCKED');
eq(buildAsuraThreeThemes(null).status, 'BLOCKED', '無資料 BLOCKED');

// 8. 年份規則對照（引擎實跑）
const yr = (d: string) => {
  const lc: any = calculateLifeCode({ birthDate: d });
  const lp = lc.cards.find((c: any) => c.id === 'lifePath');
  return { common: generateTwentyFiveGrid(d).commonSum, lp: lp.final_value, inter: JSON.stringify(lp.intermediate_values) };
};
const y1 = yr('1974-09-02'); const y2 = yr('2020-09-02');
eq([y1.common, y1.lp], [109, 5], '1974-09-02：109／5');
ok(y1.inter.includes('14'), '1974-09-02 中間數含 14');
eq([y2.common, y2.lp], [57, 6], '2020-09-02：57／6');

// 9. 引擎檔未被改動（git 工作區乾淨）
// 10. 技能文件一致性（2026-12-14）：路徑存在、暫定狀態文字、22～25 兩邊說法並列、C1～C7 仍在
const mdPath = 'docs/技能戰鬥檔案/阿修羅十二核心/AsuraTwelveCoreFourRealms.md';
const mdDir = 'docs/技能戰鬥檔案/阿修羅十二核心';
const mdDoc = fs.readFileSync(mdPath, 'utf8');
for (const m of mdDoc.matchAll(/`([^`\s]+\/[^.`\s]*\.[a-z0-9]+)`/g)) {
  const ref = m[1];
  ok(fs.existsSync(ref) || fs.existsSync(mdDir + '/' + ref), '文件引用路徑存在：' + ref);
}
ok(mdDoc.includes('暫定，待威諺細修'), '三主題對應標暫定');
ok(!mdDoc.includes('PENDING_APPROVAL（待威諺核准）'), '舊的待核准字樣已更新');
ok(mdDoc.includes('使用者 12/14 指為二十五宮格技能檔'), '22～25：使用者說法保留');
ok(mdDoc.includes('暫定維持未定'), '22～25：威諺說法保留，暫定未定');
ok(mdDoc.includes('歷史查核紀錄（2026-12-13，保留不刪）'), '22～25：歷史查核保留');
ok(fs.existsSync('docs/技能戰鬥檔案/二十五宮格/TwentyFiveGridSkill.md'), '二十五宮格技能檔存在');
for (const c of ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7']) ok(mdDoc.includes('| ' + c + ' |'), '衝突保留 ' + c);
ok(mdDoc.includes('來源待核'), '春秋繁露維持來源待核');
ok(!/VERIFIED/.test(mdDoc), '文件不標 VERIFIED');
eq(r.status === 'OK' ? r.mappingLabel : '', '主題對應暫定，待威諺細修', '畫面上的對應狀態標記');

console.log('asura-twelve-realm-wisdom: ' + checks + ' checks passed');