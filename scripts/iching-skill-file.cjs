#!/usr/bin/env node
/**
 * 易經技能檔讀取器（2026-12-04）
 *
 * 唯一正式來源：docs/技能戰鬥檔案/易經/易經技能檔.md
 * 舊的 來源登記.json、易經.json、梅花年月日時原典算例.json、禁止正式使用清單.json
 * 已併入技能檔〈十四、機器可讀資料〉的 ```json iching-skill:<名稱> 區塊。
 *
 * - Node 測試與腳本：直接 readIchingSkillFile() 讀 .md。
 * - 網頁與 TypeScript 後端：打包器讀不了 .md，改匯入由本檔生成的
 *   data/iching-skill-file.generated.json（npm run gen:iching-skill-file）。
 *   npm run test:iching-skill-file 會比對生成檔與 .md 是否一字不差，不同步就紅。
 *
 * 本檔只搬運資料，不判定來源狀態；狀態一律由 lib/iching-source-gate.ts 計算。
 */
const fs = require('node:fs');
const path = require('node:path');

const ICHING_SKILL_FILE = 'docs/技能戰鬥檔案/易經/易經技能檔.md';
const ICHING_SKILL_GENERATED = 'data/iching-skill-file.generated.json';
/** 區塊名稱 → 生成檔欄位名稱 */
const BLOCKS = {
  'classical-collation': 'classicalCollation',
  'classical-selection': 'classicalSelection',
  'daishi-casting': 'daishiCasting',
  'source-registry': 'sourceRegistry',
  'opponent-archive': 'opponentArchive',
  'meihua-original-cases': 'meihuaOriginalCases',
  'banned-formal-use': 'bannedFormalUse',
  'number-digit-map': 'numberDigitMap',
  'hexagram-knowledge': 'hexagramKnowledge',
};

function parseIchingSkillMarkdown(text) {
  const blocks = {};
  const re = /^```json iching-skill:([a-z-]+)\r?\n([\s\S]*?)\r?\n```[ \t]*$/gm;
  let m;
  while ((m = re.exec(text))) {
    const name = m[1];
    if (!(name in BLOCKS)) throw new Error(`易經技能檔有未知的機器可讀區塊：${name}`);
    if (blocks[name]) throw new Error(`易經技能檔的機器可讀區塊重複：${name}`);
    try {
      blocks[name] = JSON.parse(m[2]);
    } catch (e) {
      throw new Error(`易經技能檔區塊 ${name} 不是合法 JSON：${e.message}`);
    }
  }
  for (const name of Object.keys(BLOCKS)) {
    if (!blocks[name]) throw new Error(`易經技能檔缺機器可讀區塊：${name}`);
  }
  const headings = [...text.matchAll(/^(#{2,3}) (.+)$/gm)].map((h) => h[2].trim());
  return { blocks, headings };
}

function readIchingSkillFile(root = process.cwd()) {
  const text = fs.readFileSync(path.join(root, ICHING_SKILL_FILE), 'utf8');
  return { path: ICHING_SKILL_FILE, text, ...parseIchingSkillMarkdown(text) };
}

function buildGeneratedData(root = process.cwd()) {
  const { blocks, text } = readIchingSkillFile(root);
  const out = {
    $comment: `由 ${ICHING_SKILL_FILE}〈十四、機器可讀資料〉生成，勿手改；改技能檔後執行 npm run gen:iching-skill-file。`,
    skillFile: ICHING_SKILL_FILE,
  };
  for (const [name, key] of Object.entries(BLOCKS)) out[key] = blocks[name];
  out.classicalCorpus = require('./iching-classical-corpus.cjs').buildClassicalCorpus(text, out.classicalCollation.corrections);
  const { manifest, status } = out.classicalCollation.parallelEdition;
  const edition = JSON.parse(fs.readFileSync(path.join(root, manifest), 'utf8'));
  out.parallelEditionReferences = edition.passages.map(({ id, source, folios }) => {
    const lines = new URL(source).hash.match(/^#L(\d+)-L(\d+)$/);
    if (!lines || !folios.length) throw new Error(`缺少文淵閣本來源定位：${id}`);
    const leaves = [...new Set(folios.map(folio => folio.split('-').pop()))].join('–');
    const title = `${edition.edition}，第 ${leaves} 葉，第 ${lines[1]}–${lines[2]} 行`;
    return { id, title, url: source, status };
  });
  return out;
}

function serializeGenerated(data) {
  return `${JSON.stringify(data, null, 2)}\n`;
}

module.exports = {
  ICHING_SKILL_FILE,
  ICHING_SKILL_GENERATED,
  BLOCKS,
  parseIchingSkillMarkdown,
  readIchingSkillFile,
  buildGeneratedData,
  serializeGenerated,
};

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const target = path.join(root, ICHING_SKILL_GENERATED);
  const next = serializeGenerated(buildGeneratedData(root));
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(target) ? fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n') : '';
    if (cur !== next) {
      console.error(`${ICHING_SKILL_GENERATED} 與 ${ICHING_SKILL_FILE} 不同步，請執行 npm run gen:iching-skill-file`);
      process.exit(1);
    }
    console.log(`${ICHING_SKILL_GENERATED} 與技能檔同步`);
  } else {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, next);
    console.log(`已由 ${ICHING_SKILL_FILE} 生成 ${ICHING_SKILL_GENERATED}`);
  }
}
