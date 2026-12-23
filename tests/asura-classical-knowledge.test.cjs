const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const load = require('./helpers/load-iching-shensha-ui.cjs');

const root = path.resolve(__dirname, '..');
const mod = load('lib/asura-classical-knowledge.ts');
const personaMod = load('lib/ghost-teacher-persona.ts');

const cards = mod.listAllAsuraCardKnowledge();
assert.equal(cards.length, 17, 'Must cover all 17 homepage cards');
assert.equal(mod.ASURA_ALL_17_CARD_IDS.length, 17, 'ASURA_ALL_17_CARD_IDS must have 17 entries');

const FORBIDDEN_PLACEHOLDERS = ['頁碼待查核', '出處待補', 'TODO', 'VERIFIED'];

for (const card of cards) {
  assert(card.sources.length >= 1, `Card ${card.cardId} must have at least 1 verifiable source`);
  assert(card.directStance.trim().length > 10, `Card ${card.cardId} must have a directStance`);
  assert(card.honestyBoundary.trim().length > 10, `Card ${card.cardId} must have an honestyBoundary`);
  assert.equal(card.noSourceFallback, '這段沒有古籍原典記載，我不亂編。');

  // Anti-ambiguity checks on speech & boundary text
  const stanceCheck = mod.assertNoAmbiguousWording(card.directStance);
  assert.equal(stanceCheck.ok, true, `Card ${card.cardId} directStance has ambiguous words: ${stanceCheck.hits.join(',')}`);
  const boundaryCheck = mod.assertNoAmbiguousWording(card.honestyBoundary);
  assert.equal(boundaryCheck.ok, true, `Card ${card.cardId} honestyBoundary has ambiguous words: ${boundaryCheck.hits.join(',')}`);
  const fallbackCheck = mod.assertNoAmbiguousWording(card.noSourceFallback);
  assert.equal(fallbackCheck.ok, true, `Card ${card.cardId} noSourceFallback has ambiguous words`);

  // Verify dedicated skill file exists and is in sync with single source of truth
  const skillFullPath = path.join(root, card.skillFilePath);
  assert(fs.existsSync(skillFullPath), `Missing dedicated skill file for ${card.cardId}: ${card.skillFilePath}`);
  const skillText = fs.readFileSync(skillFullPath, 'utf8');
  assert(skillText.includes(card.title), `Skill file ${card.skillFilePath} must include title ${card.title}`);
  assert(skillText.includes(card.route), `Skill file ${card.skillFilePath} must include route ${card.route}`);
  assert(skillText.includes(card.directStance), `Skill file ${card.skillFilePath} must include directStance`);
  assert(skillText.includes(card.honestyBoundary), `Skill file ${card.skillFilePath} must include honestyBoundary`);

  for (const bad of FORBIDDEN_PLACEHOLDERS) {
    assert(!skillText.includes(bad), `Skill file ${card.skillFilePath} must not contain placeholder ${bad}`);
  }

  for (const src of card.sources) {
    assert(src.title.trim().length > 0, `Empty title in ${card.cardId}`);
    assert(src.eraAuthor.trim().length > 0, `Empty eraAuthor in ${card.cardId}`);
    assert(src.chapter.trim().length > 0, `Empty chapter in ${card.cardId}`);
    assert(/^https:\/\//.test(src.url), `Invalid URL in ${card.cardId}: ${src.url}`);
    assert(skillText.includes(src.title), `Skill file ${card.skillFilePath} missing source title ${src.title}`);
    assert(skillText.includes(src.url), `Skill file ${card.skillFilePath} missing source url ${src.url}`);
  }
}

// Verify index README and .codex skill pointer
const indexPath = path.join(root, 'docs/技能戰鬥檔案/鬼魅阿修羅/全站十七卡話術技能/README.md');
assert(fs.existsSync(indexPath), 'Missing 17-card index README.md');
const indexText = fs.readFileSync(indexPath, 'utf8');
for (const card of cards) {
  assert(indexText.includes(path.basename(card.skillFilePath)), `Index README missing ${card.skillFilePath}`);
}
const codexSkillPath = path.join(root, '.codex/skills/asura-17-cards-classical-speech/SKILL.md');
assert(fs.existsSync(codexSkillPath), 'Missing .codex/skills/asura-17-cards-classical-speech/SKILL.md');

// Verify master system prompt contains all required Chinese & Western primary sources + honest boundaries
const masterPrompt = mod.buildAsuraMasterSystemPrompt();
const REQUIRED_TOKENS = [
  '周易注疏', '三命通會', '星學大成', '紫微斗數全書', '淵海子平', '滴天髓',
  '梅花易數', '春秋繁露', '禮記', '黃帝內經・素問', '漢書', '史記',
  '三輔黃圖', '淮南子', '道德經', '太極圖說',
  '妙法蓮華經', '正法念處經', '畜生品第五', '阿毘達磨俱舍論', '起世經',
  'Tetrabiblos', 'The Pictorial Key to the Tarot', '塔羅牌圖解之鑰',
  'Le Tarot de Marseille', 'Nicolas Conver', '1949',
  '熊崎健翁', '二十五宮格數字拆法是本站公式', '數字評分是本站規則',
  '塔羅是歐洲紙牌', '不是中國古籍',
];
for (const token of REQUIRED_TOKENS) {
  assert(masterPrompt.includes(token), `Master system prompt missing required verified token: ${token}`);
}

// Verify Tarot BnF CCFr link specifically
const tarotCard = mod.getAsuraCardKnowledge('tarot');
assert(tarotCard.sources.some((s) => s.url.includes('archive.org/details/pictorialkeytota00arth')), 'Tarot must include Waite 1910 Internet Archive link');
assert(tarotCard.sources.some((s) => s.url.includes('ccfr.bnf.fr/portailccfr/ark:/16871/00110484827')), 'Tarot must include BnF CCFr Marteau 1949 link');

// Verify anti-ambiguity linter behavior
assert.equal(mod.assertNoAmbiguousWording('這也許看個人，僅供參考').ok, false);
assert.deepEqual(Array.from(mod.assertNoAmbiguousWording('這也許看個人，僅供參考').hits), ['也許', '僅供參考', '看個人']);
assert.equal(mod.assertNoAmbiguousWording('依《周易注疏》〈繫辭上〉直指吉凶。').ok, true);

// Verify GHOST_TEACHER_PERSONA wiring
assert.equal(personaMod.GHOST_TEACHER_PERSONA.classicalKnowledgeScope.length, 17);
assert.equal(personaMod.GHOST_TEACHER_PERSONA.speechPrinciples.length, 3);
assert(personaMod.GHOST_TEACHER_PERSONA.buildMasterDirective('tarot').includes('The Pictorial Key to the Tarot'));

console.log('PASS: 全站 17 張卡片阿修羅話術技能檔、正統中西方原典出處、誠實邊界與反含糊鐵律全部驗證通過');
