/**
 * 易經姓名學五格數理守門測試
 * 規則：後端算好每一句話與每一條連線；來源狀態由閘門算、不手填 VERIFIED；
 * 話術只講特質與提醒，不下吉凶定論、不用恐嚇字眼。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  buildGridLinkage, buildGridReadings, buildGridStudy, buildGridCredibility, buildStrokeConcept, buildGridCrossLink,
  elementOfNumber, gridFormulaFor, normalizeGridNumber,
} from '../lib/nameology-number-reading';
import { STATUS_WORDING } from '../lib/credibility-phrases';
import { NAMEOLOGY_ARCHIVE, listArchiveSentences, validateNameologyArchive } from '../lib/nameology-skill-archive';
import { evaluateClaim, indexSources, type SourceRegistry } from '../lib/iching-source-gate';
import { deriveNameologyTotalBeast } from '../lib/nameology-total-beast';
import { getCard, playableCards } from '../lib/beast-game/registry';

let passed = 0;
function check(name: string, fn: () => void) { fn(); passed += 1; console.log(`  ✓ ${name}`); }

const archiveRaw = JSON.parse(fs.readFileSync('docs/技能戰鬥檔案/姓名學/姓名學.json', 'utf8')) as { numbers: { items: { n: number; keyword: string; reading: string; caution: string }[]; source_ids: string[] } };
const data = { numbers: archiveRaw.numbers.items, sources: archiveRaw.numbers.source_ids };
// 來源登記已併入易經技能檔〈十四之四〉，直接讀 .md 的機器可讀區塊。
const registry = JSON.parse(/^```json iching-skill:source-registry\r?\n([\s\S]*?)\r?\n```/m.exec(fs.readFileSync('docs/技能戰鬥檔案/易經/易經技能檔.md', 'utf8'))![1]) as SourceRegistry;
const FORBIDDEN = ['必定', '註定', '大凶', '血光', '剋夫', '剋妻', '短命', '災難', '兇', '凶', '大吉', '絕症', '橫禍'];

console.log('易經姓名學五格數理守門');

check('81 筆數理齊全、順序 1–81、每筆都有關鍵詞／話術／提醒', () => {
  assert.equal(data.numbers.length, 81);
  data.numbers.forEach((item, index) => {
    assert.equal(item.n, index + 1);
    assert.ok(item.keyword.length >= 2 && item.keyword.length <= 6, `${item.n} 關鍵詞長度`);
    assert.ok(item.reading.length >= 12 && item.reading.length <= 60, `${item.n} 話術長度`);
    assert.ok(item.caution.length >= 8 && item.caution.length <= 40, `${item.n} 提醒長度`);
  });
});

check('話術只講特質與提醒：不得出現吉凶定論與恐嚇字眼', () => {
  for (const item of data.numbers) {
    for (const word of FORBIDDEN) {
      assert.ok(!item.keyword.includes(word) && !item.reading.includes(word) && !item.caution.includes(word), `${item.n} 含「${word}」`);
    }
  }
});

check('數字五行配法固定：1·2木、3·4火、5·6土、7·8金、9·0水（且與引擎 elementFromNumber 原始碼一致）', () => {
  const expected: Record<number, string> = { 1: '木', 2: '木', 3: '火', 4: '火', 5: '土', 6: '土', 7: '金', 8: '金', 9: '水', 0: '水' };
  for (let n = 1; n <= 200; n += 1) assert.equal(elementOfNumber(n), expected[n % 10], `${n}`);
  const engine = fs.readFileSync('lib/nameology-engine.ts', 'utf8');
  for (const [pair, element] of [['1', '木'], ['3', '火'], ['5', '土'], ['7', '金']] as const) {
    const first = Number(pair); const second = first + 1;
    assert.ok(engine.includes(`tail === ${first} || tail === ${second}) return '${element}'`), `引擎配法 ${first}·${second}${element} 不一致`);
  }
});

check('超過 81 取餘：81 不換算、82 看 2、161 看 1', () => {
  assert.deepEqual(normalizeGridNumber(81), { numberUsed: 81, wrapped: false });
  assert.deepEqual(normalizeGridNumber(82), { numberUsed: 2, wrapped: true });
  assert.deepEqual(normalizeGridNumber(161), { numberUsed: 1, wrapped: true });
  assert.deepEqual(normalizeGridNumber(0), { numberUsed: 1, wrapped: false });
});

/** 業主範例：姓 12 畫、名 9 畫與 16 畫 → 天13 人21 地25 外17 總37 */
const CHARS = [{ char: '黃', strokes: 12 }, { char: '美', strokes: 9 }, { char: '燕', strokes: 16 }];

const SAMPLE = [
  { key: 'sky', label: '天格', value: 13 }, { key: 'person', label: '人格', value: 21 }, { key: 'earth', label: '地格', value: 25 },
  { key: 'outer', label: '外格', value: 17 }, { key: 'total', label: '總格', value: 37 },
] as const;

check('業主範例 天13 人21 地25 外17 總37：五行與話術由後端算好', () => {
  const readings = buildGridReadings([...SAMPLE]);
  assert.deepEqual(readings.map((r) => r.element), ['火', '木', '土', '金', '金']);
  assert.equal(readings[0].keyword, '才智巧思');
  assert.equal(readings[1].keyword, '獨立領袖');
  for (const r of readings) {
    assert.ok(r.headline.includes(`${r.value}畫`) && r.headline.includes(r.element) && r.headline.includes(r.keyword));
    assert.ok(r.reading && r.caution);
    assert.equal(r.wrapNote, null);
  }
});

check('五行連線：三才 天火→人木 是下生上、人木→地土 是上剋下，且對應的邊標上金色', () => {
  const linkage = buildGridLinkage([...SAMPLE]);
  assert.equal(linkage.chain.length, 2);
  assert.equal(linkage.chain[0].relation, '下生上');
  assert.equal(linkage.chain[1].relation, '上剋下');
  assert.ok(linkage.chain[0].text.includes('天格') && linkage.chain[0].text.includes('人格'));
  const lit = linkage.edges.filter((e) => e.chainRole);
  assert.equal(lit.length, 2);
  assert.ok(lit.some((e) => e.from === '木' && e.to === '火' && e.kind === '生' && e.chainRole === '天→人'));
  assert.ok(lit.some((e) => e.from === '木' && e.to === '土' && e.kind === '剋' && e.chainRole === '人→地'));
  assert.equal(linkage.edges.length, 10);
  assert.equal(linkage.nodes.length, 5);
  assert.deepEqual(linkage.nodes.find((n) => n.element === '金')?.grids.map((g) => g.label), ['外格', '總格']);
  assert.equal(linkage.nodes.find((n) => n.element === '水')?.present, false);
});

check('同五行是比和，不畫生剋線；缺天或人時不硬湊連線', () => {
  const same = buildGridLinkage([{ key: 'sky', label: '天格', value: 11 }, { key: 'person', label: '人格', value: 12 }, { key: 'earth', label: '地格', value: 2 }]);
  assert.deepEqual(same.chain.map((c) => c.relation), ['比和', '比和']);
  assert.equal(same.edges.filter((e) => e.chainRole).length, 0);
  const lack = buildGridLinkage([{ key: 'person', label: '人格', value: 5 }]);
  assert.equal(lack.chain.length, 0);
  assert.ok(lack.summary.includes('不足'));
});

check('來源狀態只由閘門算：登記表狀態＝閘門結果，且目前不得是 VERIFIED（授權與原書逐條尚未查核）', () => {
  const claim = registry.claims.find((c) => c.claim_id === 'C-NAMEOLOGY-GRIDS');
  assert.ok(claim, '登記表缺 C-NAMEOLOGY-GRIDS');
  const gate = evaluateClaim(claim, indexSources(registry));
  assert.equal(claim.status, gate.status, '登記狀態必須等於閘門算出的狀態');
  const cred = buildGridCredibility();
  assert.equal(cred.status, gate.status);
  assert.notEqual(cred.status, 'VERIFIED');
  assert.ok(cred.headline.includes('僅供自我反思參考'));
  assert.ok(cred.lines.some((l) => l.includes('河圖')), '要說明與河圖數不同');
  assert.ok(cred.lines.some((l) => l.includes('不是易經經典')));
});

check('來源登記真實可查：NDL 書目紀錄的書名、作者、館藏與網址', () => {
  const ndl = registry.sources.find((s) => s.source_id === 'S-KUMAZAKI-NDL-1939');
  assert.ok(ndl);
  assert.ok(ndl.locator.includes('最新姓名学：開運の礎') && ndl.locator.includes('ndlsearch.ndl.go.jp/books/R100000002-I000000651672'));
  assert.ok(ndl.author.includes('熊崎健翁'));
  assert.equal(ndl.trust, 'A');
  assert.equal(ndl.kind, '研究圖書館書目');
  const cred = buildGridCredibility();
  assert.ok(cred.sources.some((s) => s.id === 'S-KUMAZAKI-NDL-1939' && s.trust === 'A'));
  for (const id of data.sources) assert.ok(registry.sources.some((s) => s.source_id === id), `登記表缺 ${id}`);
});

check('技能檔案驗收：每一句都有出處層級與來源編號、來源在登記表找得到、引自來源必須有頁碼、無吉凶定論與恐嚇字', () => {
  const problems = validateNameologyArchive(registry.sources.map((s) => s.source_id));
  assert.deepEqual(problems, []);
  const sentences = listArchiveSentences();
  assert.ok(sentences.length > 250, '技能檔案句數異常');
  assert.ok(sentences.every((s) => s.provenance !== '引自來源'), '目前沒有任何一句取得原書原文，不得標引自來源（要升級先補 page_ref 與來源）');
  const bad = JSON.parse(JSON.stringify(NAMEOLOGY_ARCHIVE));
  bad.gridRoles.sky.source_ids = [];
  bad.evidence[0].provenance = '引自來源';
  const issues = validateNameologyArchive(registry.sources.map((s) => s.source_id), bad);
  assert.ok(issues.some((x) => x.includes('沒有來源編號')) && issues.some((x) => x.includes('沒有頁碼')), '驗收要能抓出沒有來源與冒充原文的句子');
});

check('話術只來自技能檔案：後端輸出的角色、數理、筆畫概念、依據、公信力說明都等於技能檔案，程式碼裡不得再寫一份', () => {
  const study = buildGridStudy([...SAMPLE], CHARS);
  const roles = NAMEOLOGY_ARCHIVE.gridRoles;
  for (const r of study.readings) {
    assert.equal(r.role.text, roles[r.key].text);
    assert.equal(r.role.title, roles[r.key].title);
    const item = NAMEOLOGY_ARCHIVE.numbers.items[r.numberUsed - 1];
    assert.equal(r.keyword, item.keyword); assert.equal(r.reading, item.reading); assert.equal(r.caution, item.caution);
    assert.deepEqual(r.evidence.map((e) => e.basis), NAMEOLOGY_ARCHIVE.evidence.map((e) => e.text));
    assert.ok(r.role.provenanceLabel.includes('・') && r.meaningProvenanceLabel.startsWith('流派意象改寫・'));
  }
  assert.deepEqual(study.credibility.lines.slice(0, NAMEOLOGY_ARCHIVE.credibilityLines.length), NAMEOLOGY_ARCHIVE.credibilityLines.map((e) => e.text));
  assert.equal(study.strokeConcept.title, NAMEOLOGY_ARCHIVE.strokeConcept.title);
  const lib = fs.readFileSync('lib/nameology-number-reading.ts', 'utf8');
  const interpretive = listArchiveSentences().map((s) => s.text).filter((text) => text.length >= 10);
  const leaked = interpretive.filter((text) => lib.includes(text));
  assert.deepEqual(leaked, [], '這些解說句子出現在程式碼裡，必須只留在技能檔案：' + leaked.slice(0, 3).join(' | '));
  assert.ok(fs.existsSync('docs/技能戰鬥檔案/姓名學/姓名學.json') && !fs.existsSync('data/nameology-81-numbers.json'), '81 數理只有一份：在技能檔案裡');
});

check('筆畫概念：每個格都說明怎麼算（用這個名字實際的字與筆畫）、代表什麼、白話意思', () => {
  const readings = buildGridReadings([...SAMPLE], CHARS);
  const byKey = Object.fromEntries(readings.map((r) => [r.key, r]));
  assert.equal(byKey.sky.formula, '姓「黃」12畫 ＋ 1 ＝ 13畫');
  assert.equal(byKey.person.formula, '姓「黃」12畫 ＋ 名首字「美」9畫 ＝ 21畫');
  assert.equal(byKey.earth.formula, '名 「美」9畫 ＋ 「燕」16畫 ＝ 25畫');
  assert.equal(byKey.outer.formula, '總格37畫 − 人格21畫 ＋ 1 ＝ 17畫');
  assert.equal(byKey.total.formula, '全名 「黃」12畫 ＋ 「美」9畫 ＋ 「燕」16畫 ＝ 37畫');
  for (const r of readings) {
    assert.ok(r.role.title && r.role.text.length >= 20, `${r.label} 缺角色說明`);
    assert.ok(r.plainTalk.startsWith(`${r.label}${r.value}畫的意思：「${r.keyword}」`), `${r.label} 白話說明格式`);
    for (const word of FORBIDDEN) assert.ok(!r.role.text.includes(word) && !r.plainTalk.includes(word), `${r.label} 含「${word}」`);
  }
  assert.equal(byKey.sky.plainTalk.includes('才智巧思'), true, '天格13的白話說明要講到意象');
});

check('筆畫公式自我核對：公式算出的數字和引擎給的不一致時不硬說（回傳空字串）；單名補1、外格最少取2照實寫', () => {
  assert.equal(gridFormulaFor('sky', 99, CHARS), '');
  assert.equal(gridFormulaFor('sky', 13, [CHARS[0]]), '');
  const single = [{ char: '王', strokes: 4 }, { char: '安', strokes: 6 }];
  assert.equal(gridFormulaFor('earth', 7, single), '名「安」6畫 ＋ 1（單名補 1）＝ 7畫');
  assert.equal(gridFormulaFor('outer', 2, single), '總格10畫 − 人格10畫 ＋ 1 ＝ 1畫，外格最少取 2 畫，所以是 2畫');
});

check('筆畫概念說明與來源：說清楚用哪一套筆畫、與康熙字典可能差一到三畫，且每格四項依據都對得上登記表', () => {
  const concept = buildStrokeConcept(CHARS);
  assert.equal(concept.total, 37);
  assert.ok(concept.paragraphs.some((p) => p.text.includes('黃12畫、美9畫、燕16畫') && p.text.includes('37') && p.provenanceLabel === '由字典筆畫算出'));
  assert.ok(concept.strokeNote.text.includes('CNS11643') && concept.strokeNote.text.includes('康熙字典') && concept.strokeNote.text.includes('沒有做康熙筆畫換算'));
  assert.ok(concept.strokeNote.provenanceLabel.startsWith('本站自撰・'), '筆畫採用說明要標出處層級');
  assert.deepEqual(concept.characters.map((c) => c.part), ['姓', '名', '名']);
  const study = buildGridStudy([...SAMPLE], CHARS);
  assert.equal(study.strokeConcept.total, 37);
  for (const r of study.readings) {
    assert.equal(r.evidence.length, 4);
    for (const e of r.evidence) {
      assert.ok(e.sourceIds.length >= 1 && e.sourceLabels.length === e.sourceIds.length);
      for (const id of e.sourceIds) assert.ok(registry.sources.some((s) => s.source_id === id), `登記表缺 ${id}`);
      assert.equal(e.statusLine, STATUS_WORDING[study.credibility.status], '依據的狀態必須等於閘門狀態的標準說法');
    }
  }
  const cns = registry.sources.find((s) => s.source_id === 'S-CNS11643-OPENDATA');
  assert.ok(cns && cns.trust === 'A' && cns.note?.includes('沒有做康熙筆畫換算'));
});

check('星宿神獸：與該格同五行、圖檔存在、五格不重複，且總格與「姓名總格神獸」卡是同一隻', () => {
  const strokes = CHARS.map((item) => item.strokes);
  const readings = buildGridReadings([...SAMPLE], CHARS);
  for (const r of readings) {
    assert.ok(r.beast.name.includes(r.element), `${r.label} 神獸 ${r.beast.name} 五行應為${r.element}`);
    const card = getCard(`beast_a${String(r.beast.id).padStart(2, '0')}`);
    assert.equal(card?.mansionId, r.beast.id, '圖片必須屬於同一星宿');
    assert.equal(r.beast.imageUrl, card?.art.front, '沿用現行核定卡圖，不造另一套素材');
    assert.ok(fs.existsSync(`public${r.beast.imageUrl.split('?')[0]}`), `${r.beast.imageUrl} 圖檔不存在`);
    assert.ok(r.beast.direction && r.beast.meaning);
  }
  assert.equal(new Set(readings.map((r) => r.beast.id)).size, 5, '五格神獸不得重複');
  const adults = playableCards().filter(card => card.form === 'ADULT');
  assert.equal(adults.length, 28);
  for (const card of adults) assert.ok(fs.existsSync(`public${card.art.front.split('?')[0]}`), `全部可能回傳的同宿圖都存在：${card.id}`);
  const total = readings.find((r) => r.key === 'total');
  const same = deriveNameologyTotalBeast({ value: 37, element: '金' }, strokes);
  assert.equal(total?.beast.id, same.beast.id, '總格神獸必須與總格神獸卡一致');
  assert.deepEqual(buildGridReadings([...SAMPLE], CHARS).map((r) => r.beast.id), readings.map((r) => r.beast.id), '同輸入必須同結果（不使用亂數）');
});

check('前端只照印：元件裡不得出現含「，。；」的中文句子（句子一律由後端組好）', () => {
  const raw = fs.readFileSync('components/nameology/NameologyGridCards.tsx', 'utf8');
  const code = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const offenders = code.split('\n').filter((line) => /[一-鿿]/.test(line) && /[，。；]/.test(line));
  assert.deepEqual(offenders, [], '前端不得自己組句：' + offenders.join(' | '));
  assert.ok(!/Math\.random/.test(code), '不得使用亂數');
});

check('貫通：五格五行接上既有的八字對照與易經卦（結構對照，不判喜用神、不說已交叉驗證）', () => {
  const study = buildGridStudy([...SAMPLE], CHARS);
  const cross = {
    chartMode: 'PARTIAL_BAZI', dayMaster: { stem: '乙', element: '木' }, limitation: '這是姓名字義五行與命盤五行的結構對照，不以缺少某元素直接判定喜用神或改名吉凶。',
    comparison: [
      { element: '木', nameCharacters: ['美'], baziCount: 3 }, { element: '火', nameCharacters: [], baziCount: 0 },
      { element: '土', nameCharacters: ['黃'], baziCount: 1 }, { element: '金', nameCharacters: [], baziCount: 2 }, { element: '水', nameCharacters: [], baziCount: 0 },
    ],
  };
  const link = buildGridCrossLink(study, cross, { hexagramName: '山火賁', method: 'name-date-symbolic' });
  assert.ok(link);
  assert.equal(link.nodes.length, 5);
  const byEl = Object.fromEntries(link.nodes.map((n) => [n.element, n]));
  assert.equal(byEl['火'].baziLabel, '八字 0');
  assert.equal(byEl['金'].baziCount, 2);
  assert.ok(link.badgeLegend.includes('八字裡這個五行的個數'));
  assert.deepEqual(byEl['火'].gridLabels, ['天格13']);
  assert.ok(byEl['火'].relation.includes('八字裡沒有出現火，名字裡有'));
  assert.ok(byEl['木'].relation.includes('八字與名字都有木'));
  assert.equal(byEl['水'].relation, '八字與名字都沒有出現水。');
  assert.equal(link.steps.length, 3);
  assert.ok(link.steps[0].text.includes('天格火→人格木→地格土'), '三才走向要接在五格步驟');
  assert.ok(link.steps[1].text.includes('年月日三柱，時柱不推定') && link.steps[1].text.includes('木3、火0、土1、金2、水0'));
  assert.ok(link.steps[2].text.includes('山火賁') && link.steps[2].text.includes('不是生辰卦'));
  assert.ok(link.limitation.includes('不是互相證明') && link.limitation.includes('不宣稱已交叉驗證'));
  const texts = [...link.nodes.map((n) => n.relation), ...link.steps.map((s) => s.text)];
  for (const text of texts) {
    assert.ok(!text.includes('喜用神'), '不得判喜用神');
    for (const word of FORBIDDEN) assert.ok(!text.includes(word), `含「${word}」`);
  }
  assert.equal(link.tier.id, 'NAME_GENDER_BIRTH');
  assert.ok(link.steps.every((s) => s.locked === false));
  const noIching = buildGridCrossLink(study, cross, null);
  assert.ok(noIching?.steps[2].text.includes('尚未產生'));
});

check('分層入口：輸入姓名＋性別就能運算，沒有生日就沒有八字與易經卦，照實告知「補上就解鎖」，不編造生日節奏、不預設', () => {
  const study = buildGridStudy([...SAMPLE], CHARS);
  const only = buildGridCrossLink(study, null, null, [{ char: '黃', element: '土' }, { char: '美', element: '水' }]);
  assert.equal(only.tier.id, 'NAME_GENDER');
  assert.equal(only.tier.note, NAMEOLOGY_ARCHIVE.inputTiers.NAME_GENDER.note.text);
  assert.ok(only.tier.provenanceLabel.startsWith('本站自撰・'));
  assert.equal(only.steps[0].locked, false);
  assert.deepEqual(only.steps.slice(1).map((s) => s.locked), [true, true]);
  assert.equal(only.steps[1].text, NAMEOLOGY_ARCHIVE.inputTiers.locked.bazi.text);
  assert.equal(only.steps[2].text, NAMEOLOGY_ARCHIVE.inputTiers.locked.iching.text);
  assert.ok(only.nodes.every((n) => n.baziCount === null && n.baziLabel === '未提供生日'));
  assert.equal(only.badgeLegend, '');
  assert.ok(only.nodes.find((n) => n.element === '土')?.nameChars.includes('黃'), '字義五行照實列出');
  const texts = [...only.nodes.map((n) => n.relation), ...only.steps.map((s) => s.text), only.limitation, only.tier.note];
  for (const text of texts) {
    assert.ok(!text.includes('喜用神') || text.includes('不判喜用神'), '不得判喜用神');
    assert.ok(!/月份|節奏|八字 d|日主/.test(text), '沒有生日就不得出現生日節奏或八字數字：' + text);
    for (const word of FORBIDDEN) assert.ok(!text.includes(word), '含「' + word + '」');
  }
  assert.ok(only.limitation.includes('不涉及八字與易經卦'));
  const full = buildGridCrossLink(study, { chartMode: 'FULL_BAZI', dayMaster: { stem: '乙', element: '木' }, limitation: 'x', comparison: [{ element: '木', nameCharacters: [], baziCount: 1 }] }, { hexagramName: '山火賁', method: 'birth-date-hour' });
  assert.equal(full.tier.id, 'FULL');
  // 入口規則落在程式裡：API 生日選填、頁面不再要求生日、引擎沒有生日不編造生日節奏
  const route = fs.readFileSync('app/api/nameology-analyze/route.ts', 'utf8');
  assert.ok(route.includes('if (birth && !isValidBirthday(birth))') && route.includes('if (!normalized.birthDate)'), 'API 要接受沒有生日');
  assert.ok(route.includes("tier: 'NAME_GENDER'"));
  assert.ok(route.includes("typeof req.gender !== 'string'"), '性別仍是必填');
  const page = fs.readFileSync('app/nameology/page.tsx', 'utf8');
  assert.ok(!page.includes('請先完成生日萬年曆推算'), '頁面不得再擋住沒有生日的送出');
  assert.ok(page.includes('確認性別') && page.includes('2. 出生日期'), '八字那張卡要有出生日期');
  assert.ok(page.includes("get('mode') === 'bazi'") && page.includes('{baziMode && <div>'), '生日與時辰只在「姓名學 × 八字」那張卡出現；預設只填姓名與性別');
  assert.ok(page.includes('buildValidationMessage(form, selectionConfirm, baziMode)'), '八字那張卡生日必填、預設那張不要求');
  const engine = fs.readFileSync('lib/nameology-engine.ts', 'utf8');
  assert.ok(engine.includes("alignmentLabel: '只用姓名與性別'") && engine.includes('不得把空的月份當成某個五行來編一句話'), '引擎沒有生日不得編造生日節奏');
  assert.ok(engine.includes("'只用姓名與性別' ? 0 : -3"), '只用姓名與性別不得被扣分');
  assert.ok(engine.includes('/^\\d{4}-\\d{2}-\\d{2}/.test(context.birthDate)'), '生日格式判斷式必須是正確的正規表示式（有生日時才做生日節奏校正）');
});

check('融入既有卡片：五格內容放在「姓名總格神獸」卡裡面（embedded），頁面上不得另外多一張獨立卡片；包裝用固定標籤，不在渲染裡定義元件', () => {
  const page = fs.readFileSync('app/nameology/page.tsx', 'utf8');
  const mounts = page.match(/<NameologyGridCards[^>]*>/g) ?? [];
  assert.equal(mounts.length, 1, '五格內容只能掛一處');
  assert.ok(mounts[0].includes('embedded'), '必須是 embedded（放進既有卡片）');
  const beastCard = page.slice(page.indexOf('function NameologyTotalBeastCard'), page.indexOf('function NameologyTarotBridgeCard'));
  assert.ok(beastCard.includes('<NameologyGridCards'), '必須在姓名總格神獸卡裡面');
  const comp = fs.readFileSync('components/nameology/NameologyGridCards.tsx', 'utf8');
  assert.ok(comp.includes("const Tag: 'div' | 'section'"), '包裝要用固定標籤');
  assert.ok(!/const Wrapper\s*=/.test(comp), '不得在渲染裡定義元件（每次點選會整塊重建）');
});

check('舊版結果相容：元件對版本不符或欄位缺漏的舊結果直接不顯示，不得讓整頁當掉（瀏覽器會保留舊結果）', () => {
  const raw = fs.readFileSync('components/nameology/NameologyGridCards.tsx', 'utf8');
  assert.ok(raw.includes("study?.ruleVersion === 'nameology-grid-study-v3'"), '缺版本檢查');
  assert.ok(raw.includes('if (!current || !compatible) return null'), '缺相容保護');
  assert.ok(raw.includes('study?.readings ?? []'), '讀取 readings 要容許舊格式');
  const lib = fs.readFileSync('lib/nameology-number-reading.ts', 'utf8');
  assert.ok(lib.includes("ruleVersion: 'nameology-grid-study-v3'"), '資料版本要與元件檢查一致');
});

check('整合輸出 buildGridStudy：五格＋連線＋公信力三件齊全且版本固定', () => {
  const study = buildGridStudy([...SAMPLE]);
  assert.equal(study.ruleVersion, 'nameology-grid-study-v3');
  assert.equal(study.readings.length, 5);
  assert.equal(study.linkage.chain.length, 2);
  assert.ok(study.credibility.sources.length >= 3);
});

console.log(`\n五格數理守門 ${passed} 項全過`);
