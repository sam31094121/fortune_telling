// 鬼魅阿修羅｜舊資料回歸＋API 禁用詞（需 dev server 在 8888）：node tests/ghost-asura-nature-api-regression.test.cjs
// 以改動前快照（tests/fixtures/ghost-asura-nature/baseline-*.json，2026-10-09 於 HEAD a850ae6 擷取）比對：
//   舊欄位全在且可讀；三卡 key／項目／順序不變；三卡文字差異只能來自翻譯桶 ASURA_TERM_BUCKET（逐條列出）；
//   其餘舊欄位內容完全相同；新欄位 nature 只含 version,title,essence,risk（或 null）；
//   三卡只准多 story 欄（故事線）；nature 與三卡零術語；整份 JSON 的紫微名稱命中數不得多於改動前（舊欄位既有命中照列）。
// 時間相依：三卡依「今日所在立春年」取素材；快照年份與今天不同時，三卡內容比對改為只比結構並註明。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./fixtures/ghost-asura-nature/load.cjs');
const tl = load('lib/server/ghost-asura-translation-layer.ts');
const { validateGoldWording, validateAnnualReading } = require('./helpers/asura-gold-contract.cjs');
const { ownerGoldClosingViewFor } = load('lib/ghost-asura-gold-wording.ts');
const { asuraDeepScrub } = load('lib/asura-display-alias.ts');

const base = process.env.ASURA_BASE ?? 'http://localhost:8888';
const CASES = {
  u0030: { birthDate: '1968-09-02', birthTime: '00:30', gender: 'female' },
  u2330: { birthDate: '1968-09-01', birthTime: '23:30', gender: 'female' },
  m1974: { birthDate: '1974-07-02', birthTime: '03:30', gender: 'male' },
};
const count = (s, terms) => terms.map((t) => [t, s.split(t).length - 1]).filter(([, n]) => n > 0);
const changes = [];

function compareText(where, before, after) {
  if (typeof before !== 'string') { assert.deepEqual(after, before, where); return; }
  assert.equal(after, tl.asuraTranslateLine(before), `${where}: only the translation bucket may change wording`);
  if (after !== before) changes.push({ where, before, after });
}

// 2e27ebd (Oct 28) added this public adult gate. Verify it explicitly;
// do not weaken the Oct 9 legacy snapshot or silently discard new fields.
function validateAdultGate(gate, birthDate, requestDay) {
  const responseDay = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
  assert(gate && [requestDay, responseDay].includes(gate.todayTaipei), 'ageGate Taipei request/response day');
  const passed = gate.todayTaipei.slice(5) >= birthDate.slice(5);
  const age = Number(gate.todayTaipei.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (passed ? 0 : 1);
  assert(age >= 18, 'regression fixtures are adults');
  assert.deepEqual(gate, {
    status: 'AVAILABLE', minimumAge: 18, label: '18 歲禁忌｜未滿 18 歲禁止進入',
    todayTaipei: gate.todayTaipei, targetDate: gate.todayTaipei,
    todayAge: age, targetAge: age, birthdayPassedToday: passed,
    birthdayPassedOnTarget: passed, message: null,
  }, 'ageGate exact adult contract');
}

(async () => {
  let i = 0;
  const summary = {};
  for (const [name, input] of Object.entries(CASES)) {
    i++;
    const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, `fixtures/ghost-asura-nature/baseline-${name}.json`), 'utf8')).data;
    const requestDay = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
    const res = await fetch(`${base}/api/ghost-asura/reading`, {
      method: 'POST',
      headers: { ...(process.env.ASURA_COOKIE ? { Cookie: process.env.ASURA_COOKIE } : {}), 'Content-Type': 'application/json', Origin: base, 'x-forwarded-for': `10.18.${Date.now() % 250}.${i}` },
      body: JSON.stringify({ ...input, calendarType: 'solar', timezone: 'Asia/Taipei' }),
    });
    assert.equal(res.status, 200, `${name} status`);
    const now = (await res.json()).data;
    // Oct 24 added goldWording after nature; retain every Oct 9 legacy assertion.
    // The additive field is checked separately, not silently ignored.
    validateAdultGate(now.ageGate, input.birthDate, requestDay);
    assert.deepEqual(now.goldClosing, asuraDeepScrub(ownerGoldClosingViewFor({ ...input, timezone: 'Asia/Taipei' }, false)), `${name} exact closing contract`);
    validateAnnualReading(now.annualReading, now.ageGate.todayTaipei);
    assert.deepEqual(Object.keys(now).filter((k) => !['nature','goldWording','goldClosing','annualReading','ageGate','timelineDecree','ageTimeline','decreeAnchors','viewer','pinnedSummary'].includes(k)), Object.keys(fixture), `${name} legacy keys`);
    validateGoldWording(now.goldWording, input);
    assert(now.timelineDecree && now.timelineDecree.title === '千人千面戰神令' && now.timelineDecree.lines.length === 4, `${name} timelineDecree present`);
    assert.deepEqual(count(JSON.stringify(now.timelineDecree), tl.ASURA_CARD_FORBIDDEN_TERMS), [], `${name} timelineDecree terms`);
    assert.deepEqual(count(JSON.stringify(now.timelineDecree), tl.ZIWEI_TERMS), [], `${name} timelineDecree ziwei`);
    // 2026-11-06 十二陣・四十八道戰痕 ageTimeline（新增欄位）：12 段×4 句、isCurrent 至多一段、零禁詞（含四組名稱／48 神名／宮名／干支組合）、不外送 sourceLevel
    assert(now.ageTimeline && now.ageTimeline.segments.length >= 1 && now.ageTimeline.segments.length <= 12 && now.ageTimeline.segments.every((g) => g.lines.length === 4), `${name} ageTimeline 48 lines`);
    assert.deepEqual(tl.palaceVerseForbiddenHits(JSON.stringify(now.ageTimeline)), [], `${name} ageTimeline terms`);
    assert(now.ageTimeline.segments.filter((g) => g.isCurrent).length <= 1, `${name} ageTimeline isCurrent`);
    assert(now.ageTimeline.segments.every((g) => g.opening && Array.from(g.opening.headline).length <= 26 && g.depth.length === 4), `${name} ageTimeline opening/depth`);
    assert(!JSON.stringify(now).includes('decreeDepth'), `${name} no decreeDepth`);
    // bridge／guide／decreeAnchors（新增欄位）
    assert(now.ageTimeline.guide && now.ageTimeline.guide.hereLabel === '你現在在這段，往下看' && now.ageTimeline.guide.toPast === '點這裡看上一段' && now.ageTimeline.guide.toFuture === '點這裡看下一段' && now.ageTimeline.guide.endLine === '往後的路你都看完了。點最上面的亮點，回到你現在這段。', `${name} guide`);
    // 客人本人（新增欄位）：viewer.age＝後端實歲；viewerLine 帶年齡
    assert(now.viewer && Number.isInteger(now.viewer.age) && (now.viewer.name === null || typeof now.viewer.name === 'string'), `${name} viewer`);
    assert(typeof now.ageTimeline.viewerLine === 'string' && now.ageTimeline.viewerLine.includes('虛歲') && now.ageTimeline.viewerLine.includes(`實歲 ${now.viewer.age}`), `${name} viewerLine`);
    assert(typeof now.pinnedSummary === 'string' && now.pinnedSummary.includes('虛歲') && now.pinnedSummary.includes(`實歲 ${now.viewer.age}`), `${name} pinnedSummary`);
    assert(!/\\d+–\\d+/.test(now.pinnedSummary), `${name} pinnedSummary has no A-B range`);
    assert(!/\\d+–\\d+/.test(now.ageTimeline.viewerLine), `${name} viewerLine has no A-B range`);
    if (now.decreeAnchors) {
      const nowCard = now.decreeAnchors.find((a) => a.mark === '現在');
      const actCard = now.decreeAnchors.find((a) => a.mark === '現在就做');
      if (nowCard && actCard) assert.notEqual(nowCard.headline, actCard.headline, `${name} 現在/現在就做 headlines differ`);
    }
    assert(now.ageTimeline.segments.slice(0, -1).every((g) => typeof g.bridge === 'string' && g.bridge) && now.ageTimeline.segments[now.ageTimeline.segments.length - 1].bridge === null, `${name} bridges`);
    assert(now.ageTimeline.segments.every((g) => g.depth.every((d) => typeof d.close === 'string' && d.close.length > 0)), `${name} depth close`);
    assert(Array.isArray(now.ageTimeline.premiumTitles), `${name} premiumTitles`);
    if (now.ageTimeline.segments.some((g) => g.isCurrent)) {
      assert(Array.isArray(now.decreeAnchors) && now.decreeAnchors.length === 4, `${name} decreeAnchors`);
      assert.deepEqual(now.decreeAnchors.map((a) => a.focus), ['segment', 'segment', 'action', 'segment'], `${name} anchor focus`);
      for (const a of now.decreeAnchors) { assert.deepEqual(Object.keys(a), ['segmentIndex', 'ageLabel', 'tense', 'focus', 'label', 'ageRange', 'mark', 'headline']); assert(a.label.startsWith('你'), `${name} anchor label`); }
    } else assert.equal(now.decreeAnchors, null, `${name} decreeAnchors null`);
    assert.deepEqual(tl.palaceVerseForbiddenHits(JSON.stringify(now.decreeAnchors)), [], `${name} decreeAnchors terms`);
    assert(!JSON.stringify(now.ageTimeline).includes('sourceLevel'), `${name} ageTimeline leaks sourceLevel`);
    const sameYear = now.audit?.timeAxis?.flowYear === fixture.audit?.timeAxis?.flowYear && now.audit?.timeAxis?.todayTaipei === fixture.audit?.timeAxis?.todayTaipei;
    for (const key of Object.keys(fixture)) {
      if (key === 'sections') continue;
      if (key === 'audit' && !sameYear) continue;
      // 業主 2026-12-07 核准四欄補齊：只允許「多出」補齊印記，原有印記一字不改；統計隨清單另由補齊測試守。
      if (key === 'stats') continue;
      const actual = key !== 'columns' ? now[key] : now.columns.map((column, i) => {
        const ids = new Set(fixture.columns[i].seals.map((seal) => seal.id));
        const seals = column.seals.filter((seal) => ids.has(seal.id));
        const { lead, countText } = fixture.columns[i];
        return { ...column, seals, lead, countText };
      });
      assert.deepEqual(actual, fixture[key], `${name}.${key} unchanged`);
    }
    // 三卡：結構不變；文字只准翻譯桶差異
    assert.deepEqual(now.sections.map((s) => s.key), fixture.sections.map((s) => s.key));
    now.sections.forEach((s, si) => {
      const b = fixture.sections[si];
      assert.deepEqual(Object.keys(s).filter((k) => k !== 'story' && k !== 'guidance'), Object.keys(b), `${name}.${s.key} fields (only story / guidance may be added)`);
      if (s.story !== undefined) assert.deepEqual(count(s.story, tl.ASURA_CARD_FORBIDDEN_TERMS), [], `${name}.${s.key}.story terms`);
      if (!sameYear) return;
      for (const f of ['heading', 'label', 'lead', 'narrative', 'coda']) compareText(`${name}.${s.key}.${f}`, b[f], s[f]);
      assert.equal(s.items.length, b.items.length);
      s.items.forEach((it, ii) => { for (const f of Object.keys(b.items[ii])) compareText(`${name}.${s.key}.items[${ii}].${f}`, b.items[ii][f], it[f]); });
      assert.equal((s.blocks || []).length, (b.blocks || []).length);
      (s.blocks || []).forEach((bl, bi) => {
        compareText(`${name}.${s.key}.blocks[${bi}].text`, b.blocks[bi].text, bl.text);
        assert.equal(bl.plain.length, b.blocks[bi].plain.length);
        bl.plain.forEach((p, pi) => { compareText(`${name}.${s.key}.blocks[${bi}].plain[${pi}].label`, b.blocks[bi].plain[pi].label, p.label); compareText(`${name}.${s.key}.blocks[${bi}].plain[${pi}].plain`, b.blocks[bi].plain[pi].plain, p.plain); });
      });
    });
    // nature：只有公開欄位；零術語
    if (now.nature !== null) { const k = Object.keys(now.nature); assert.deepEqual(k.slice(0, 4), ['version', 'title', 'essence', 'risk'], `${name} nature public fields`); assert(k.slice(4).every((x) => ['strength', 'weakness'].includes(x)), `${name} nature optional fields`); }
    const all = tl.ASURA_CARD_FORBIDDEN_TERMS;
    assert.deepEqual(count(JSON.stringify(now.nature), all), [], `${name} nature has terms`);
    assert.deepEqual(count(JSON.stringify(now.sections), tl.ZIWEI_TERMS), [], `${name} sections have ziwei terms`);
    ['natureKey', 'riskKeys', 'evidence', 'refs', 'sourceRefs'].forEach((k) => assert(!JSON.stringify(now).includes(`"${k}"`), `${name} leaks ${k}`));
    // Legacy payload + nature: no new Ziwei terms. Oct 24 goldWording is an
    // independently verified additive contract above; its approved basis was
    // not part of the Oct 9 fixture and cannot be compared as a legacy field.
    const before = Object.fromEntries(count(JSON.stringify(fixture), tl.ZIWEI_TERMS));
    const { goldWording: verifiedGoldWording, goldClosing: verifiedClosing, annualReading: verifiedAnnual, ...legacyWithNature } = now;
    const after = Object.fromEntries(count(JSON.stringify(legacyWithNature), tl.ZIWEI_TERMS));
    for (const [t, n] of Object.entries(after)) assert(n <= (before[t] ?? 0), `${name} new ziwei term ${t}`);
    summary[name] = { sameYear, nature: now.nature, story: Object.fromEntries(now.sections.map((s) => [s.key, s.story ?? null])), ziweiHitsBefore: before, ziweiHitsAfter: after, natureHits: count(JSON.stringify(now.nature), all).length, sectionsHits: count(JSON.stringify(now.sections), tl.ZIWEI_TERMS).length };
  }
  for (const k of Object.keys(CASES)) assert.notEqual(summary[k].nature, null, `${k} nature card present`);
  console.log(JSON.stringify({ summary, wordingChanges: changes }, null, 1));
  console.log(`ghost-asura-nature-api-regression: PASS (${changes.length} wording changes, all from the translation bucket)`);
})().catch((e) => { console.error(e); process.exit(1); });
