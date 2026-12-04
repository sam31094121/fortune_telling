/**
 * 易經技能檔守門（2026-12-04）
 * 1. 易經目錄只剩 易經技能檔.md，舊檔不得放回。
 * 2. 技能檔的機器可讀區塊都能解析，且生成檔 data/iching-skill-file.generated.json 與 .md 一致。
 * 3. 硬性規則：卦序用先天、方位用後天，兩套並列不混編。
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const {
  ICHING_SKILL_FILE, ICHING_SKILL_GENERATED, BLOCKS, readIchingSkillFile, buildGeneratedData, serializeGenerated,
} = require('../scripts/iching-skill-file.cjs');

let passed = 0;
const check = (name, fn) => { fn(); passed += 1; console.log(`PASS: ${name}`); };
const skill = readIchingSkillFile(root);

check('易經目錄只剩易經技能檔.md，已刪除的舊檔不得放回', () => {
  const dir = path.join(root, path.dirname(ICHING_SKILL_FILE));
  const entries = fs.readdirSync(dir);
  assert.deepEqual(entries, [path.basename(ICHING_SKILL_FILE)], `易經目錄多出：${entries.join('、')}`);
});

check('機器可讀區塊齊全且是合法 JSON', () => {
  for (const name of Object.keys(BLOCKS)) assert.ok(skill.blocks[name] && typeof skill.blocks[name] === 'object', name);
  const reg = skill.blocks['source-registry'];
  assert.ok(Array.isArray(reg.sources) && reg.sources.length > 0, '來源登記要有 sources');
  assert.ok(Array.isArray(reg.claims) && reg.claims.length > 0, '來源登記要有 claims');
  const archive = skill.blocks['opponent-archive'];
  for (const lv of ['EASY', 'NORMAL', 'HARD']) assert.ok(archive.intelligencePolicies[lv].rage, `對手智能缺 ${lv}`);
  assert.ok(skill.blocks['meihua-original-cases'].cases.length > 0, '梅花原典算例不得為空');
  assert.ok(skill.blocks['banned-formal-use'].items.length > 0, '禁止正式使用清單不得為空');
});

check('生成檔與技能檔一致（改了技能檔要執行 npm run gen:iching-skill-file）', () => {
  const cur = fs.readFileSync(path.join(root, ICHING_SKILL_GENERATED), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(cur, serializeGenerated(buildGeneratedData(root)), `${ICHING_SKILL_GENERATED} 與技能檔不同步`);
});

check('機器可讀區塊不再指向已刪除的易經舊檔', () => {
  const OLD = /(?<![\u4e00-\u9fff])易經\/(來源登記\.json|易經\.json|來源治理\.md|三核心[^"]*\.md|公信力話術\.md|新人檔案\.md|梅花年月日時原典算例\.json|禁止正式使用清單\.json|易經老師\/)/;
  const hit = JSON.stringify(skill.blocks).match(OLD);
  assert.equal(hit, null, `仍指向舊檔：${hit && hit[0]}`);
});

check('硬性規則：卦序用先天，方位用後天，兩套並列不混編', () => {
  const t = skill.text;
  assert.match(t, /- 卦序用先天：乾一、兌二、離三、震四、巽五、坎六、艮七、坤八。/);
  assert.match(t, /- 方位用後天：南離、北坎、東震、西兌、東南巽、西南坤、東北艮、西北乾。/);
  assert.match(t, /- 兩套並列，不混編。/);
  for (const h of ['一、硬性規則', '二、先天卦序（只管卦序）', '三、後天方位（只管方位）', '十、易經八卦']) {
    assert.ok(skill.headings.includes(h), `缺章節：${h}`);
  }
  // 第十節只收第二章，並標明無古籍卷篇的說法
  const ten = t.slice(t.indexOf('\n## 十、易經八卦'), t.indexOf('\n## 十一、'));
  assert.match(ten, /無古籍卷篇可核、僅為短片通俗說法/);
  assert.match(ten, /不標 VERIFIED/);
  assert.doesNotMatch(ten.replace(/不標 VERIFIED/g, ''), /VERIFIED/, '第十節不得自行標 VERIFIED');
});

console.log(`iching skill file — PASS ${passed}`);
