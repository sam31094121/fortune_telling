/**
 * 阿修羅十二核心・四重境界（AsuraTwelveCoreFourRealms Draft 1.0）驗收測試
 * 執行：npm run test:asura-twelve-core
 * 測試失敗＝回報原因；不得改任何既定公式來讓它過。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  ASURA_CAUSAL_FLOW, ASURA_READING_CATEGORIES, ASURA_TWELVE_CORE_MODULE, ASURA_TWELVE_CORE_ORIGIN, ASURA_TWELVE_CORE_REALMS,
  ASURA_TWELVE_CORES, ASURA_TWELVE_CORE_VERSION, ASURA_TWELVE_CORE_PERSONA,
} from '../lib/asura/twelve-core-four-realms';
import { buildAsuraTwelveCoreReading, asuraTwelveCoreForbiddenHits } from '../lib/asura/twelve-core-reading';
import { buildTwentyFiveGridTwelveCore } from '../lib/twenty-five-grid/asura-twelve-core';
import { generateTwentyFiveGrid } from '../lib/twenty-five-grid/engine';
import { buildTwentyFiveGridAsura } from '../lib/twenty-five-grid/asura';
import { buildAsuraContext } from '../lib/twenty-five-grid/asura-context';
import { calculateLifeCode } from '../lib/western-life-code/engine';

const root = process.cwd();
const req = createRequire(path.join(root, 'package.json'));
const { load } = req('./tests/fixtures/ghost-asura-nature/load.cjs');
let checks = 0;
const ok = (c: unknown, m: string) => { assert(c, m); checks++; };
const eq = (a: unknown, b: unknown, m: string) => { assert.deepEqual(a, b, m); checks++; };
const sha = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');

// 1. 十二核心順序完整正確（逐字）
eq(ASURA_TWELVE_CORE_MODULE, 'AsuraTwelveCoreFourRealms', '模組名');
eq(ASURA_TWELVE_CORE_VERSION, 'Draft 1.0', '版本');
eq(ASURA_TWELVE_CORE_REALMS.map((r) => [r.title, r.name, r.theme, r.motto]), [
  ['第一境', '聽、看、行', '識人、觀察、驗證。', '聽其言，觀其行，以事驗人。'],
  ['第二境', '快、狠、準', '判斷、決斷、執行。', '快而不躁，狠而不惡，準而不偏。'],
  ['第三境', '空間、距離、時間', '環境、關係、因果推演。', '觀其境，辨其緣，知其時。'],
  ['第四境', '破、無、空', '破執、放下、融入萬物。', '破其執，無其我，空納萬物。'],
], '四重境界逐字');
eq(ASURA_TWELVE_CORES.map((c) => c.name), ['聽', '看', '行', '快', '狠', '準', '空間', '距離', '時間', '破', '無', '空'], '十二核心順序');
eq(ASURA_TWELVE_CORES.map((c) => c.order), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], '十二核心序號');
eq(ASURA_TWELVE_CORES.map((c) => c.text), [
  '聽其言，辨其意，理解思想與動機。', '觀其行，察其變，辨識言語與行為是否一致。', '透過實際選擇、行動及結果，驗證其處事模式。',
  '掌握時機，行動果斷，不拖延。', '破除自身猶豫與執著，不代表傷害他人。', '掌握問題核心，依據事實作出精確判斷。',
  '理解環境、局勢及外在條件。', '理解人際關係、彼此界線及相互影響。', '分析過去行為、現在條件與未來可能發展。',
  '透過生命淬鍊與自我覺察，突破成見、執著與限制。', '不再執著個人的功勞、得失、恩怨與苦難，不以自我為中心。',
  '理解萬物、容納萬物、融入萬物。順應因緣，知足而不貪，經歷苦樂而不被苦樂束縛。',
], '十二核心逐字');
eq(ASURA_CAUSAL_FLOW.map((s) => s.label), ['聽、看、行', '快、狠、準', '空間、距離、時間', '行為與因緣分析', '可能結果推演', '破、無、空的生命反思'], '因果流程順序');
eq([...ASURA_READING_CATEGORIES], ['已知事實', '行為觀察', '合理推論', '宗教或哲學觀點', '尚未確定的未來可能性'], '五類標籤');
eq(ASURA_TWELVE_CORE_PERSONA.traits, ['敢言', '明辨', '理性', '直接'], '人格特質');

// 2. 第四境暫定、絕不封存；其他三境也未封存（Draft）
const r4 = ASURA_TWELVE_CORE_REALMS[3];
ok(r4.provisional === true && r4.status === 'PROVISIONAL' && r4.statusLabel.includes('暫定'), '第四境標暫定');
ok(ASURA_TWELVE_CORE_REALMS.every((r) => r.sealed === false), '沒有任何一境標永久封存');
ok(!/永久封存(?!）)/.test(JSON.stringify(ASURA_TWELVE_CORE_REALMS).replace('非永久封存', '')), '定義內無「永久封存」狀態');

// 3. 定義不可被修改（深度凍結；嘗試修改無效）
const walk = (v: unknown, p: string) => { if (v && typeof v === 'object') { ok(Object.isFrozen(v), '凍結：' + p); for (const k of Object.keys(v)) walk((v as any)[k], p + '.' + k); } };
walk(ASURA_TWELVE_CORE_REALMS, 'realms'); walk(ASURA_TWELVE_CORES, 'cores'); walk(ASURA_CAUSAL_FLOW, 'flow'); walk(ASURA_TWELVE_CORE_ORIGIN, 'origin'); walk(ASURA_TWELVE_CORE_PERSONA, 'persona');
const before = JSON.stringify(ASURA_TWELVE_CORE_REALMS);
for (const attempt of [
  () => { (ASURA_TWELVE_CORE_REALMS[0].cores[0] as any).text = '竄改'; },
  () => { (ASURA_TWELVE_CORE_REALMS as any).push({}); },
  () => { (ASURA_TWELVE_CORE_REALMS[3] as any).provisional = false; },
  () => { (ASURA_TWELVE_CORE_REALMS[3] as any).sealed = true; },
  () => { (ASURA_TWELVE_CORES as any).reverse(); },
]) { try { attempt(); } catch { /* 嚴格模式下丟 TypeError＝擋下 */ } }
eq(JSON.stringify(ASURA_TWELVE_CORE_REALMS), before, '嘗試修改後內容不變');

// 4. 不捏造古籍：原創標記正確、無經典引文
eq(ASURA_TWELVE_CORE_ORIGIN.kind, 'USER_ORIGINAL', '使用者原創標記'); eq(ASURA_TWELVE_CORE_ORIGIN.citations.length, 0, '無經典引文');
for (const f of ['lib/asura/twelve-core-four-realms.ts', 'lib/asura/twelve-core-reading.ts', 'lib/twenty-five-grid/asura-twelve-core.ts']) {
  const src = fs.readFileSync(path.join(root, f), 'utf8');
  ok(!/《[^》]+》/.test(src), f + ' 無書名號引文');
  ok(!/(經云|經曰|佛說|子曰|古云|古籍記載|CBETA|T\d{2}n\d{4})/.test(src), f + ' 無經典引語');
}

// 5. 依新流程產生連貫解讀（樣本：二十五宮格 1974/06/28，共同和 137）
const grid = generateTwentyFiveGrid('1974-06-28');
eq(grid.commonSum, 137, '樣本共同和 137');
const lifeCode = calculateLifeCode({ birthDate: '1974-06-28', targetDate: '2026-12-12' });
const persona = load('lib/server/ghost-asura-persona.ts');
const gates = persona.runNatureGates({ birthDate: '1974-06-28', birthTime: '18:00', gender: 'male' }).gates;
const reading = buildAsuraTwelveCoreReading({ grid, lifeCode, gates });
assert.equal(reading.status, 'OK', 'reading OK：' + JSON.stringify(reading)); checks++;
if (reading.status !== 'OK') throw new Error('unreachable');
const order = ASURA_CAUSAL_FLOW.map((s) => s.id);
const idx = reading.segments.map((s) => order.indexOf(s.stage));
ok(idx.every((v, i) => v >= 0 && (i === 0 || v >= idx[i - 1])), '解讀依固定流程順序');
eq([...new Set(reading.segments.map((s) => s.stage))], order, '六段流程全部出現');
ok(reading.segments.every((s) => (ASURA_READING_CATEGORIES as readonly string[]).includes(s.category)), '每句掛五類標籤');
eq([...new Set(reading.segments.map((s) => s.category))].sort(), [...ASURA_READING_CATEGORIES].sort(), '五類標籤都用到');
eq([...new Set(reading.segments.flatMap((s) => s.cores))].sort(), ASURA_TWELVE_CORES.map((c) => c.id).sort(), '十二核心全部被運用');
ok(reading.segments.length < 12 && reading.segments.filter((s) => s.cores.length >= 2).length === reading.segments.length, '交叉運用（不是十二段各一核心）');
const text = reading.segments.map((s) => s.text).join('\n');
ok(text.includes('137') && text.includes('19、74、06、28'), '數字由當次輸入即時讀出');
const lp = lifeCode.cards.find((c: any) => c.id === 'lifePath')!.final_value as number;
ok(text.includes('主數是 ' + lp), '生命密碼主數唯讀引用');
ok(!/(必然|一定會|注定|必定|保證)/.test(text), '不把推演說成必然預言');
ok(reading.segments.find((s) => s.stage === 'outcome')!.text.includes('不斷言'), '未來段明說不斷言');
ok(reading.segments.find((s) => s.stage === 'reflection')!.text.includes('使用者原創') && reading.realm4Label.includes('暫定'), '第四境顯示暫定、標原創');
ok(!/(你真棒|太厲害|別擔心|放心|大難|災禍|血光)/.test(text), '不奉承、不恐嚇');

// 6. 禁詞：既有別名層清單＋576 戰痕禁詞（長生／博士／歲前／將前、48 名目、宮名、星名、干支）
eq(reading.segments.flatMap((s) => asuraTwelveCoreForbiddenHits(s.text)), [], '別名層禁詞 0');
const tl = load('lib/server/ghost-asura-translation-layer.ts');
for (const s of reading.segments) eq(tl.palaceVerseForbiddenHits(s.text), [], '576 禁詞 0：' + s.stage);
eq(tl.palaceVerseForbiddenHits(reading.note + reading.realm4Label + reading.originLabel), [], '附註禁詞 0');

// 7. 校驗未 PASSED → BLOCKED（不出解讀）
const b1 = buildAsuraTwelveCoreReading({ grid, gates: { bazi: 'FAIL' } });
ok(b1.status === 'BLOCKED' && b1.reasons.includes('GATE_NOT_PASSED:bazi') && !('segments' in b1), '八字未 PASS＝BLOCKED');
const b2 = buildAsuraTwelveCoreReading({ grid, gates: { bazi: 'PASSED', pointer: 'PENDING' } });
ok(b2.status === 'BLOCKED' && b2.reasons.includes('GATE_NOT_PASSED:pointer'), '指位未 PASS＝BLOCKED');
const tampered = JSON.parse(JSON.stringify(grid)); tampered.matrix[0][0] += 1;
ok(buildAsuraTwelveCoreReading({ grid: tampered }).status === 'BLOCKED', '宮格被竄改＝BLOCKED');
ok(buildAsuraTwelveCoreReading({ grid: { ...grid, verified: false } as any }).status === 'BLOCKED', '驗證旗標 false＝BLOCKED');
ok(buildAsuraTwelveCoreReading({}).status === 'BLOCKED', '無資料＝BLOCKED');

// 8. 既有計算與阿修羅輸出不變（基準＝origin/main 48eced7 同輸入的雜湊）；新模組不改輸入
const gridSnap = JSON.stringify(grid);
const baseline = {
  grid: ['1974-06-28', '1974-09-02', '2000-02-29', '1999-12-31'].map((d) => generateTwentyFiveGrid(d)),
  asura: buildTwentyFiveGridAsura(grid),
  ctx: [{ kind: 'overview' }, { kind: 'cell', index: 13 }, { kind: 'line', id: 'r1' }, { kind: 'element', element: '木' }].map((c: any) => { try { return buildAsuraContext(grid, c); } catch (e) { return String(e); } }),
  lifePath: lp,
  gates,
};
const BASELINE_SHA = '3f529f0a7c69ead6b9fe0b2366edf5697517d6659ee885647d611ae3b499139f';
if (process.env.PRINT_BASELINE) console.log('BASELINE_SHA', sha(baseline));
else eq(sha(baseline), BASELINE_SHA, '既有宮格／阿修羅／生命密碼／校驗輸出與基準一致');
buildTwentyFiveGridTwelveCore(grid);
eq(JSON.stringify(grid), gridSnap, '新模組不改動輸入結果');

// 9. 既有技能與新模組共同運作：同一份結果，既有阿修羅與十二核心並存
const both = { old: buildAsuraContext(grid, { kind: 'overview' }), next: buildTwentyFiveGridTwelveCore(grid, { lifeCode, gates }) };
ok(both.old.lines.length === 4 && both.next.status === 'OK', '既有阿修羅與十二核心並存');
eq(both.next, reading, '接點輸出＝解讀層輸出');

// 10. 多日期：每個合法生日都能產出、0 禁詞
let n = 0;
for (let y = 1930; y <= 2025; y += 7) for (const md of ['01-01', '02-28', '06-15', '09-02', '12-31']) {
  const r = buildAsuraTwelveCoreReading({ grid: generateTwentyFiveGrid(y + '-' + md) });
  ok(r.status === 'OK', '多日期 OK ' + y + md);
  if (r.status === 'OK') for (const s of r.segments) assert.deepEqual(tl.palaceVerseForbiddenHits(s.text), []);
  n++;
}
console.log('asura-twelve-core: ' + checks + ' checks passed（多日期 ' + n + ' 筆）');
