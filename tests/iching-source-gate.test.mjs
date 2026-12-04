/**
 * 《易經》來源閘門守門（2026-09-15 業主定案；2026-09-16 紫微斗數沿用同一套）
 *
 * 凡有「易經」兩個字，都要有交叉比對的來源、權威性的檔案、大數據的來源；
 * 易經洋蔥心理學一樣列入。紫微斗數、八字另開資料夾，走同一個閘門；口令「易經」以三核心融會貫通檔一次帶出。
 * 這支測試把那句話變成會紅的斷言。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  evaluateClaim, indexSources, permissionPass,
  REQUIRED_SOURCE_FIELDS, PERMISSION_VALUES, TRUST_SCORE, GATE_THRESHOLDS,
} from '../lib/iching-source-gate.ts';

// 2026-12-04：易經舊檔（來源治理、來源登記、三核心融會貫通、新人檔案、易經.json）已併入易經技能檔.md。
const { readIchingSkillFile, ICHING_SKILL_FILE, ICHING_SKILL_GENERATED } = createRequire(import.meta.url)('../scripts/iching-skill-file.cjs');
const GOVERNANCE = ICHING_SKILL_FILE;
/** 每個技能資料夾一份登記表；檔名比對規則決定哪些專案檔案必須登記。 */
const REGISTRIES = [
  {
    label: '易經',
    registry: ICHING_SKILL_FILE,
    load: () => readIchingSkillFile().blocks['source-registry'],
    // 2026-09-17：紅鸞卡檔名不含 iching，以前閘門完全看不到它的心理學話術；一併納入。
    pattern: /iching|易經|red-luan|紅鸞/i,
    minClaims: 5,
    // 治理工具本身（規格、登記表、閘門程式）不是要登記來源的內容。
    // 技能檔本身（含來源治理規格與登記區塊）與由它生成的資料檔，是治理工具，不是要登記來源的內容。
    governance: new Set([ICHING_SKILL_FILE, ICHING_SKILL_GENERATED, 'lib/iching-source-gate.ts']),
  },
  {
    label: '紫微斗數',
    registry: 'docs/技能戰鬥檔案/紫微斗數/來源登記.json',
    pattern: /ziwei|紫微/i,
    minClaims: 2,
    governance: new Set(['docs/技能戰鬥檔案/紫微斗數/來源登記.json']),
  },
  {
    label: '八字',
    registry: 'docs/技能戰鬥檔案/八字/來源登記.json',
    pattern: /bazi|八字/i,
    minClaims: 2,
    governance: new Set(['docs/技能戰鬥檔案/八字/來源登記.json', 'lib/bazi-traditional-gate.ts', 'lib/bazi-reviewed-output.ts']),
  },
];
let passed = 0;
const check = (name, fn) => { fn(); passed += 1; console.log(`PASS: ${name}`); };

check('八字輸出治理包裝對應已核定技能入口，不能冒充原典來源', () => {
  const policy = JSON.parse(fs.readFileSync('docs/技能戰鬥檔案/八字/八字.json', 'utf8')).reviewedOutputPolicy;
  assert.equal(policy.entry, 'lib/bazi-reviewed-output.ts');
  assert.equal(policy.approvedAt, '2026-11-03');
  assert.match(policy.sourceState, /保留來源登記原狀/);
  const source = fs.readFileSync(policy.entry, 'utf8');
  assert.match(source, /assertThreeInOnePassed\(result\)/);
  assert.match(source, /getBaziTraditionalOutputGate\(true\)/);
  assert.doesNotMatch(source, /createBaziCore\(|castHexagram\(|calculateMeihuaTimeNumbers\(/);
});

for (const { label, registry: REGISTRY, load, pattern, minClaims, governance } of REGISTRIES) {
  const registry = load ? load() : JSON.parse(fs.readFileSync(REGISTRY, 'utf8'));
  const sources = indexSources(registry);

  check(`［${label}］每一筆來源都有 SOURCE_PERMISSION_GATE 全部欄位，值合法、id 不重複`, () => {
    assert.equal(new Set(registry.sources.map((s) => s.source_id)).size, registry.sources.length, 'source_id 重複');
    for (const s of registry.sources) {
      for (const field of REQUIRED_SOURCE_FIELDS) assert.ok(String(s[field] ?? '').trim(), `${s.source_id} 缺 ${field}`);
      for (const field of ['can_cite', 'can_reproduce', 'bulk_extraction', 'automated_crawl', 'training_use']) {
        assert.ok(PERMISSION_VALUES.includes(s[field]), `${s.source_id}.${field} 只能是 PASS／FAIL／待查核`);
      }
      assert.ok(Object.keys(TRUST_SCORE).includes(s.trust), `${s.source_id} 信任等級只能 A～D`);
      if (s.license_terms.includes('待查核')) assert.equal(permissionPass(s), false, `${s.source_id} 條款待查核卻算通過`);
    }
  });

  check(`［${label}］每個登記項目都列出權威性的檔案、大數據的來源、交叉比對的來源`, () => {
    assert.ok(registry.claims.length >= minClaims);
    for (const c of registry.claims) {
      for (const key of ['authority_files', 'big_data_sources', 'cross_references', 'conflicts', 'files']) assert.ok(Array.isArray(c[key]), `${c.claim_id} 缺 ${key}`);
      for (const id of [...c.authority_files, ...c.big_data_sources, ...c.cross_references, ...c.conflicts.flatMap((x) => x.sources)]) {
        assert.ok(sources[id], `${c.claim_id} 引用不存在的來源 ${id}`);
      }
      for (const conflict of c.conflicts) {
        for (const key of ['topic', 'difference', 'adopted', 'reason']) assert.ok(String(conflict[key] ?? '').trim(), `${c.claim_id} 衝突紀錄缺 ${key}`);
      }
      if (c.status === 'VERIFIED') {
        assert.ok(c.authority_files.length && c.big_data_sources.length && c.cross_references.length >= GATE_THRESHOLDS.minCrossSources, `${c.claim_id} 標已驗證卻缺三要素`);
      }
    }
  });

  check(`［${label}］登記的狀態必須等於閘門算出的狀態（不得手填 VERIFIED）`, () => {
    const rows = registry.claims.map((c) => ({ claim: c.claim_id, 登記: c.status, ...evaluateClaim(c, sources) }));
    for (const row of rows) console.log(`   ${row.claim}：${row.status}${row.reasons.length ? `｜${row.reasons.join('；')}` : ''}`);
    for (const row of rows) assert.equal(row.登記, row.status, `${row.claim} 登記 ${row.登記}，閘門算出 ${row.status}`);
  });

  check(`［${label}］登記引用的專案檔案都真的存在（只在本機的大數據須標 local_only）`, () => {
    for (const s of registry.sources) {
      if (!s.tracked_path) continue;
      if (s.local_only) continue;
      assert.ok(fs.existsSync(s.tracked_path), `${s.source_id} 指向不存在的檔案 ${s.tracked_path}`);
    }
    for (const c of registry.claims) for (const f of c.files) assert.ok(fs.existsSync(f), `${c.claim_id} 涵蓋不存在的檔案 ${f}`);
  });

  check(`［${label}］名稱符合的檔案一個都不能漏登記`, () => {
    const covered = new Set(registry.claims.flatMap((c) => c.files));
    const found = [];
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (pattern.test(full)) found.push(full.split(path.sep).join('/'));
      }
    };
    for (const root of ['lib', 'data', 'docs']) if (fs.existsSync(root)) walk(root);
    const missing = found.filter((f) => !covered.has(f) && !governance.has(f));
    assert.deepEqual(missing, [], `以下「${label}」檔案沒有登記來源：${missing.join('、')}`);
  });
}

check('閘門本身：三要素齊全才 VERIFIED；有衝突就 CONFLICT；待查核就留在待驗證資料池', () => {
  const src = (id, kind, trust, extra = {}) => ({
    source_id: id, author: 'x', locator: 'x', data_type: 'x', kind, trust,
    can_cite: 'PASS', can_reproduce: 'PASS', bulk_extraction: 'PASS', automated_crawl: 'PASS', training_use: 'PASS',
    license_terms: '公有領域', accessed_at: '2026-09-15', edition: '底本甲', ...extra,
  });
  const pool = { O: src('O', '原典', 'A'), N: src('N', '古籍版本注疏', 'A'), L: src('L', '研究圖書館書目', 'A'), U: src('U', '原典', 'A', { license_terms: '待查核', can_cite: '待查核' }) };
  const claim = (extra) => ({ claim_id: 'T', title: 't', domain: '易經知識', files: [], authority_files: ['O'], big_data_sources: ['L'], cross_references: ['O', 'N', 'L'], conflicts: [], status: 'VERIFIED', ...extra });
  assert.equal(evaluateClaim(claim({}), pool).status, 'VERIFIED');
  assert.equal(evaluateClaim(claim({ cross_references: ['O', 'N'] }), pool).status, 'PENDING_POOL', '交叉不足 3');
  assert.equal(evaluateClaim(claim({ cross_references: ['N', 'L', 'U'] }), pool).status, 'PENDING_POOL', '待查核授權不得通過');
  assert.equal(evaluateClaim(claim({ big_data_sources: [] }), pool).status, 'PENDING_POOL', '缺大數據來源');
  assert.equal(evaluateClaim(claim({ conflicts: [{ topic: 't', sources: ['O', 'N'], difference: 'd', adopted: 'a', reason: 'r' }] }), pool).status, 'CONFLICT');
  // 紫微斗數知識走古籍標準：缺原典不得通過；紫微斗數排盤走工程標準。
  assert.equal(evaluateClaim(claim({ domain: '紫微斗數知識', cross_references: ['N', 'L', 'L'] }), pool).status, 'PENDING_POOL', '紫微知識缺原典');
  const eng = { E1: src('E1', '工程證據', 'C', { tracked_path: 'x' }), E2: src('E2', '工程證據', 'C'), E3: src('E3', '正式檔', 'C') };
  assert.equal(evaluateClaim({ ...claim({}), domain: '紫微斗數排盤', authority_files: ['E3'], big_data_sources: ['E1'], cross_references: ['E1', 'E2', 'E3'] }, eng).status, 'VERIFIED', '紫微排盤工程證據齊全');
});

check('口令與文件接好：CLAUDE.md、易經技能檔、正式檔都指到來源治理與登記表', () => {
  const claude = fs.readFileSync('CLAUDE.md', 'utf8');
  assert.match(claude, /口令：「易經」/);
  assert.match(claude, /口令：「紫微斗數」/);
  assert.match(claude, /來源登記\.json/);
  assert.match(claude, /交叉比對的來源、權威性的檔案、大數據的來源/);
  const skill = readIchingSkillFile();
  assert.ok(skill.headings.some((h) => h.startsWith('十一、來源治理')), '易經技能檔要有來源治理一節');
  assert.ok(skill.headings.some((h) => h.startsWith('十三之一、對手智能新人導讀')), '易經技能檔要有對手智能新人導讀');
  const archive = skill.blocks['opponent-archive'];
  assert.equal(archive.sourceRegistry, ICHING_SKILL_FILE);
  assert.match(fs.readFileSync(GOVERNANCE, 'utf8'), /待驗證資料池/);
  assert.match(fs.readFileSync('docs/技能戰鬥檔案/紫微斗數/新人檔案.md', 'utf8'), /易經技能檔\.md〈十一、來源治理〉/);
  const ziwei = JSON.parse(fs.readFileSync('docs/技能戰鬥檔案/紫微斗數/紫微斗數.json', 'utf8'));
  assert.equal(ziwei.sourceRegistry, 'docs/技能戰鬥檔案/紫微斗數/來源登記.json');
  const bazi = JSON.parse(fs.readFileSync('docs/技能戰鬥檔案/八字/八字.json', 'utf8'));
  assert.equal(bazi.sourceRegistry, 'docs/技能戰鬥檔案/八字/來源登記.json');
  // 三核心融會貫通：口令「易經」一次帶出八字、紫微、易經。
  const integration = skill.text.slice(skill.text.indexOf('\n## 十二、三核心融會貫通'), skill.text.indexOf('\n## 十三、'));
  assert.ok(integration.length > 1000, '易經技能檔要有三核心融會貫通一節');
  for (const part of ['八字/', '紫微斗數/', '易經/']) assert.ok(integration.includes(part), `融會貫通檔要連到 ${part}`);
  assert.match(claude, /易經技能檔\.md〈十二、三核心融會貫通〉/);
  // 業主批准的先後順序：① 填寫資料→八字命盤 ② 紫微斗數命盤 ③ 易經心理學、洋蔥心理學、權威心理學大數據。
  const order = ['填寫資料', '紫微斗數命盤', '易經心理學、洋蔥心理學、權威心理學大數據'].map((s) => integration.indexOf(s));
  assert.ok(order.every((i) => i >= 0) && order[0] < order[1] && order[1] < order[2], '融會貫通檔要依序寫明 八字→紫微→易經心理學');
  assert.match(claude, /① 填寫資料 → 八字命盤 → ② 紫微斗數命盤 → ③ 易經心理學、洋蔥心理學、權威心理學大數據/);
});

console.log(`iching source gate — PASS ${passed}`);
