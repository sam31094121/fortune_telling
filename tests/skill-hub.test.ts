/**
 * 技能貫通層（Skill Hub）驗收測試
 * 執行：npm run test:skill-hub（npx tsx tests/skill-hub.test.ts）
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { generateTwentyFiveGrid, type TwentyFiveGridResult } from '../lib/twenty-five-grid/engine';
import { buildTwentyFiveGridAsura } from '../lib/twenty-five-grid/asura';
import { buildLifeCodes } from '../lib/twenty-five-grid/life-codes';
import { buildTwentyFiveGridTwelveCore } from '../lib/twenty-five-grid/asura-twelve-core';
import { buildAsuraThreeThemes } from '../lib/twenty-five-grid/asura-three-themes';
import { pickAsuraWisdom, ASURA_TWELVE_REALM_WISDOM } from '../lib/asura/twelve-realm-wisdom';
import { ASURA_TWELVE_CORES, type AsuraCoreId } from '../lib/asura/twelve-core-four-realms';
import { asuraTwelveCoreForbiddenHits } from '../lib/asura/twelve-core-reading';
import {
  SKILL_HUB_ENTRIES, SKILL_HUB_SCENES, SKILL_HUB_PENDING_DECISIONS, getSkillHubEntry, resolveSkillScene, resolveSkillBundle,
  type SkillHubScene,
} from '../lib/skill-hub';

let checks = 0;
const ok = (c: unknown, m: string) => { assert.ok(c, m); checks++; };
const eq = (a: unknown, b: unknown, m: string) => { assert.deepEqual(a, b, m); checks++; };

// 1. 登記表：一個場景只有一個負責模組；每個負責模組檔案與匯出都真的存在
const seen = new Map<string, string>();
for (const e of SKILL_HUB_ENTRIES) for (const sc of e.scenes) { ok(!seen.has(sc), '場景重複被認領：' + sc + '（' + seen.get(sc) + ' 與 ' + e.id + '）'); seen.set(sc, e.id); }
eq([...SKILL_HUB_SCENES].sort(), [...seen.keys()].sort(), 'SKILL_HUB_SCENES 與登記項一致');
eq(new Set(SKILL_HUB_ENTRIES.map((e) => e.id)).size, SKILL_HUB_ENTRIES.length, 'id 不重複');
eq([...SKILL_HUB_SCENES].sort(), ['grid-overview', 'life-codes', 'realm-wisdom', 'three-themes', 'twelve-core'], '五個場景');
for (const e of SKILL_HUB_ENTRIES) {
  ok(fs.existsSync(e.ownerModule), '負責模組不存在：' + e.ownerModule);
  const src = fs.readFileSync(e.ownerModule, 'utf8');
  ok(new RegExp('export (async )?(function|const) ' + e.ownerExport + '\\b').test(src), e.ownerModule + ' 沒有匯出 ' + e.ownerExport);
  for (const d of e.docs) ok(fs.existsSync(d), '文件不存在：' + d);
  ok(e.statusLabel.length > 0 && e.title.length > 0, '登記項要有標題與狀態說明');
  ok(!/VERIFIED/.test(e.status + e.statusLabel), '貫通層不得標 VERIFIED：' + e.id);
  ok(Object.isFrozen(e), '登記項已凍結：' + e.id);
}
for (const sc of SKILL_HUB_SCENES) eq(getSkillHubEntry(sc)?.scenes.includes(sc), true, '場景能查到唯一負責項：' + sc);
eq(getSkillHubEntry('no-such-scene'), undefined, '未知場景查不到');

// 2. 三件暫定決定都標在登記表，標籤逐字
const dec = Object.fromEntries(SKILL_HUB_PENDING_DECISIONS.map((d) => [d.id, d]));
eq(Object.keys(dec).sort(), ['chunqiu-source', 'skill-files-22-25', 'theme-mapping'], '三件暫定決定');
eq(dec['theme-mapping'].label, '暫定，待威諺細修', '三主題對應標籤');
eq(dec['chunqiu-source'].label, '來源待核', '春秋繁露標籤');
eq(dec['skill-files-22-25'].label, '暫定維持未定（使用者指為二十五宮格技能檔），待威諺細修', '22–25 號技能檔標籤');
ok(SKILL_HUB_PENDING_DECISIONS.every((d) => d.owner === '威諺'), '待決事項負責人');
ok(getSkillHubEntry('three-themes')!.statusLabel.includes('暫定，待威諺細修'), '三主題登記項標暫定');
ok(getSkillHubEntry('three-themes')!.hasSourcePendingLines === true, '三主題登記項標有來源待核句');

// 3. 多日期：每個場景都能出話術；與負責模組直接輸出逐字一致（委派不改寫）；沒有禁詞；沒有寫死客戶答案
const dates = ['1974-06-28', '1900-01-01', '2099-12-31', '2000-02-29', '1988-10-05', '1990-11-30', '1965-07-07', '2024-02-29', '1999-09-09', '1983-03-13', '2010-12-31', '1950-05-05'];
const wisdomIds: AsuraCoreId[] = ['listen', 'act', 'precise'];
const lineSets = new Map<string, string>();
for (const d of dates) {
  const g = generateTwentyFiveGrid(d);
  for (const sc of SKILL_HUB_SCENES) {
    const r = resolveSkillScene(g, sc, { coreIds: wisdomIds });
    ok(r.status === 'OK', d + ' ' + sc + ' 應為 OK：' + JSON.stringify((r as { reasons?: string[] }).reasons));
    if (r.status !== 'OK') continue;
    ok(r.lines.length > 0, d + ' ' + sc + ' 有話術');
    ok(r.lines.every((l) => l.text && l.sourceLabel), d + ' ' + sc + ' 每句都有出處標籤');
    eq(r.lines.flatMap((l) => asuraTwelveCoreForbiddenHits(l.text + (l.tag ?? ''))), [], d + ' ' + sc + ' 無禁詞');
    ok(r.lines.every((l) => !/^出自/.test(l.sourceLabel)), d + ' ' + sc + ' 沒有未核對的「出自」');
    ok(!/VERIFIED/.test(JSON.stringify(r)), d + ' ' + sc + ' 結果不含 VERIFIED');
    if (sc === 'three-themes') {
      ok(r.provisional && r.statusLabel.includes('暫定，待威諺細修'), '三主題帶暫定標籤');
      ok(r.lines.filter((l) => l.sourceLabel.includes('春秋繁露')).every((l) => l.sourceKind === 'SOURCE_PENDING' && l.sourceLabel.startsWith('來源待核')), '春秋繁露句標來源待核');
      ok(r.lines.some((l) => l.sourceKind === 'SOURCE_PENDING'), '三主題含來源待核句');
    }
    lineSets.set(d + '|' + sc, r.lines.map((l) => l.text).join('\n'));
  }
  // 委派一致
  eq(resolveSkillScene(g, 'grid-overview'), resolveSkillScene(g, 'grid-overview'), '同輸入同輸出');
  const direct = {
    'grid-overview': buildTwentyFiveGridAsura(g).lines.map((l) => l.text),
    'twelve-core': (() => { const t = buildTwentyFiveGridTwelveCore(g); return t.status === 'OK' ? t.segments.map((s) => s.text) : []; })(),
    'three-themes': (() => { const t = buildAsuraThreeThemes(g); return t.status === 'OK' ? t.themes.flatMap((x) => x.lines.map((l) => l.text)) : []; })(),
    'realm-wisdom': pickAsuraWisdom(wisdomIds).map((w) => w.name + '：' + w.line + '。'),
  } as Record<string, string[]>;
  for (const [sc, texts] of Object.entries(direct)) {
    const r = resolveSkillScene(g, sc, { coreIds: wisdomIds });
    eq(r.status === 'OK' ? r.lines.map((l) => l.text) : null, texts, d + ' ' + sc + ' 與負責模組輸出逐字一致');
  }
}
// 不同生日要有不同結果（沒有寫死答案）
for (const sc of ['grid-overview', 'twelve-core', 'three-themes', 'life-codes'] as SkillHubScene[]) {
  const vals = dates.map((d) => lineSets.get(d + '|' + sc));
  ok(new Set(vals).size > 1, sc + ' 依生日不同而不同');
}

// 4. 驗收案例 1974/06/28：生命三密碼 19・74・06・28・10、總和 137、幸運 10（水）
{
  const g = generateTwentyFiveGrid('1974-06-28');
  const r = resolveSkillScene(g, 'life-codes');
  ok(r.status === 'OK', '1974-06-28 life-codes OK');
  if (r.status === 'OK') {
    eq(r.lines.map((l) => l.tag), ['投胎出生密碼', '影響生命密碼', '終身幸運密碼'], '三密碼小標');
    ok(r.lines[0].text.startsWith('19木・74火・06土・28金・10水'), '投胎出生密碼 19・74・06・28・10：' + r.lines[0].text);
    ok(r.lines[1].text.startsWith('137'), '影響生命密碼 137');
    eq(r.lines[2].text, '10水', '終身幸運密碼 10（水）');
    const direct = buildLifeCodes(g)!;
    eq(direct.lifeCode.display, '137', '直接讀引擎也是 137');
    ok(r.lines.every((l) => l.sourceKind === 'ENGINE'), '三密碼出處為引擎唯讀');
  }
}

// 5. 閘門：驗證沒過一律 BLOCKED，不丟例外、不出話術
{
  const good = generateTwentyFiveGrid('1974-06-28');
  const tampered: TwentyFiveGridResult = JSON.parse(JSON.stringify(good)); tampered.matrix[0][0] += 1;
  const unverified: TwentyFiveGridResult = JSON.parse(JSON.stringify(good)); (unverified as { verified: boolean }).verified = false;
  const badSum: TwentyFiveGridResult = JSON.parse(JSON.stringify(good)); badSum.commonSum += 1;
  const badRow: TwentyFiveGridResult = JSON.parse(JSON.stringify(good)); badRow.firstRow[4] = 99;
  for (const [name, bad] of [['null', null], ['undefined', undefined], ['矩陣被改', tampered], ['verified=false', unverified], ['總和被改', badSum], ['第一排被改', badRow], ['空物件', {} as TwentyFiveGridResult]] as const) {
    for (const sc of SKILL_HUB_SCENES) {
      let r;
      assert.doesNotThrow(() => { r = resolveSkillScene(bad, sc, { coreIds: wisdomIds }); }, name + ' ' + sc + ' 不丟例外');
      ok(r && (r as { status: string }).status === 'BLOCKED', name + ' ' + sc + ' 必須 BLOCKED');
      ok(!('lines' in ((r ?? {}) as Record<string, unknown>)), name + ' ' + sc + ' BLOCKED 時不帶話術');
    }
  }
  // 未知場景
  const u = resolveSkillScene(good, 'nope');
  ok(u.status === 'BLOCKED' && u.reasons.includes('SCENE_UNKNOWN'), '未知場景 BLOCKED');
  // 十二道：要依處境挑，不得全套
  const noSel = resolveSkillScene(good, 'realm-wisdom');
  ok(noSel.status === 'BLOCKED' && noSel.reasons.includes('WISDOM_CORE_SELECTION_REQUIRED'), '沒指定核心 BLOCKED');
  const all12 = resolveSkillScene(good, 'realm-wisdom', { coreIds: ASURA_TWELVE_CORES.map((c) => c.id) });
  ok(all12.status === 'BLOCKED' && all12.reasons.includes('WISDOM_NO_MECHANICAL_FULL_SET'), '十二道全選 BLOCKED');
  const eleven = resolveSkillScene(good, 'realm-wisdom', { coreIds: ASURA_TWELVE_CORES.slice(0, 11).map((c) => c.id) });
  ok(eleven.status === 'OK' && eleven.lines.length === 11 && ASURA_TWELVE_REALM_WISDOM.length === 12, '選十一道可以（只擋十二全套）');
  const unknownIds = resolveSkillScene(good, 'realm-wisdom', { coreIds: ['zzz' as AsuraCoreId] });
  ok(unknownIds.status === 'BLOCKED', '不存在的核心 BLOCKED');
}

// 6. 同時叫多場景：重複句子只留一份、先到先得；不改任何句子
{
  const g = generateTwentyFiveGrid('1988-10-05');
  const b = resolveSkillBundle(g, ['three-themes', 'realm-wisdom', 'twelve-core', 'life-codes', 'grid-overview'], { coreIds: wisdomIds });
  ok(b.scenes.every((s) => s.status === 'OK'), '多場景全 OK');
  const texts = b.scenes.flatMap((s) => (s.status === 'OK' ? s.lines.map((l) => l.text) : []));
  eq(new Set(texts).size, texts.length, '整包沒有重複句子');
  ok(b.duplicatesDropped.length >= 3, '三主題已用過的十二道句，在 realm-wisdom 被去重：' + b.duplicatesDropped.length);
  ok(b.duplicatesDropped.every((d) => d.keptIn === 'three-themes'), '重複句保留在先叫的場景');
  const bad = resolveSkillBundle(null, ['life-codes', 'twelve-core']);
  ok(bad.scenes.every((s) => s.status === 'BLOCKED'), '多場景閘門未過全部 BLOCKED');
}

// 7. 原始碼守門：貫通層不含公式、不改引擎、不標 VERIFIED
for (const f of ['lib/skill-hub/registry.ts', 'lib/skill-hub/resolver.ts', 'lib/skill-hub/index.ts']) {
  const src = fs.readFileSync(f, 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  ok(!/Math\./.test(code), f + ' 不含數學運算');
  ok(!/\b(score|weight|rank|ranking)\b/i.test(code), f + ' 不含分數／權重／排名');
  ok(!/status:\s*'VERIFIED'|'VERIFIED'/.test(code), f + ' 不標 VERIFIED');
  ok(!/writeFileSync|localStorage|sessionStorage|fetch\(/.test(code), f + ' 不寫入、不連網');
}
const rs = fs.readFileSync('lib/skill-hub/resolver.ts', 'utf8');
ok(!/from '\.\.\/twenty-five-grid\/(verifier)'/.test(rs), '貫通層不直接碰 verifier');
ok(/assertVerifiedTwentyFiveGrid/.test(rs) && /recomputeTwentyFiveGridVerified/.test(rs), '閘門使用既有驗證函式');

console.log('skill-hub: ' + checks + ' checks passed（多日期 ' + dates.length + ' 筆）');
