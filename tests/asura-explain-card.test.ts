/**
 * 鬼魅阿修羅解說卡測試
 * 執行：npx tsx tests/asura-explain-card.test.ts
 * 不改既有公式；失敗就回報原因。
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { GHOST_ASURA_CITATIONS } from '../components/classical-citations';
import { CLASSICAL_PAGE_CITATIONS } from '../lib/classical-page-citations';
import { getClassicalPassageSource } from '../lib/iching-wikisource-source-gate';
import { buildAsuraExplainCard } from '../lib/asura-explain/build-card';
import {
  ASURA_EXPLAIN_NO_CLASSIC,
  ASURA_EXPLAIN_OPENING,
  ASURA_EXPLAIN_SOURCE_HEADING,
  ASURA_EXPLAIN_UNAVAILABLE,
  ASURA_EXPLAIN_WESTERN_LABEL,
  type AsuraExplainCardInput,
} from '../lib/asura-explain/types';
import {
  AsuraExplainWordingError,
  assertAsuraExplainWording,
  lookupRegisteredExplainSource,
  validateAsuraExplainCard,
} from '../lib/asura-explain/validate';

const root = process.cwd();
let checks = 0;
const ok = (condition: unknown, message: string) => {
  assert(condition, message);
  checks += 1;
};
const eq = (actual: unknown, expected: unknown, message: string) => {
  assert.deepEqual(actual, expected, message);
  checks += 1;
};

const ghost = GHOST_ASURA_CITATIONS[0];
const ghostQuote = ghost.quote;
const iching = getClassicalPassageSource('1-0');
ok(iching, '易經閘門必須找得到 1-0');
const ichingQuote = iching!.經;

function validInput(overrides: Partial<AsuraExplainCardInput> = {}): AsuraExplainCardInput {
  return {
    opening: ASURA_EXPLAIN_OPENING,
    conclusion: ghostQuote,
    sources: [{ id: 'ghost-asura-1', quote: ghostQuote }],
    ...overrides,
  };
}

// 1. 合法卡片通過
{
  const view = buildAsuraExplainCard(validInput());
  eq(view.status, 'ready', '合法卡片必須成立');
  if (view.status === 'ready') {
    ok(view.firstLine.startsWith('我直接講'), '第一行必須以我直接講開頭');
    ok(view.firstLine.includes(ghostQuote), '第一行必須接結論');
    eq(view.sourceHeading, ASURA_EXPLAIN_SOURCE_HEADING, '來源標題固定為權威古籍來源');
    eq(view.sources[0].quote, ghostQuote, '原文必須與登記逐字相同');
    eq(view.sources[0].url, ghost.href, '連結必須來自登記');
  }
  const checked = validateAsuraExplainCard(validInput());
  eq(checked.ok, true, '合法輸入必須通過驗證');
}

{
  const view = buildAsuraExplainCard(validInput({
    conclusion: ichingQuote,
    sources: [{ id: '1-0', quote: ichingQuote }],
  }));
  eq(view.status, 'ready', '易經 450 段合法卡片必須成立');
}

// 2. 缺原文失敗
{
  const view = buildAsuraExplainCard(validInput({
    sources: [{ id: 'ghost-asura-1', quote: '' }],
  }));
  eq(view.status, 'blocked', '缺原文不得成立');
  if (view.status === 'blocked') {
    eq(view.message, ASURA_EXPLAIN_NO_CLASSIC, '缺原文只顯示誠實句');
  }
}

{
  const view = buildAsuraExplainCard(validInput({
    sources: [{ id: 'zhouyi-xici-shang', quote: '天行健' }],
  }));
  eq(view.status, 'blocked', '頁尾登記沒有原文時不得成立');
  if (view.status === 'blocked') {
    eq(view.message, ASURA_EXPLAIN_NO_CLASSIC, '無原文登記只顯示誠實句');
  }
}

// 3. 正文含「可能」失敗，且不得把原文送出
{
  let threw = false;
  try {
    assertAsuraExplainWording('此事可能成立');
  } catch (error) {
    threw = error instanceof AsuraExplainWordingError;
  }
  ok(threw, '可能必須丟錯');

  const view = buildAsuraExplainCard(validInput({
    conclusion: '此事可能成立',
  }));
  eq(view.status, 'blocked', '含可能的卡片不得成立');
  if (view.status === 'blocked') {
    ok(!JSON.stringify(view).includes('此事可能成立'), '禁詞原文不得出現在輸出');
    ok(
      view.message === ASURA_EXPLAIN_UNAVAILABLE || view.message === ASURA_EXPLAIN_NO_CLASSIC,
      '禁詞失敗只顯示狀態句',
    );
  }
}

// 4. 開頭不是我直接講
{
  const view = buildAsuraExplainCard({
    ...validInput(),
    opening: '我直接講' as typeof ASURA_EXPLAIN_OPENING,
  });
  eq(view.status, 'ready', '正確開頭仍通過');

  const bad = validateAsuraExplainCard({
    ...validInput(),
    opening: '先說結論' as typeof ASURA_EXPLAIN_OPENING,
  });
  eq(bad.ok, false, '開頭不是我直接講必須失敗');
  if (!bad.ok) eq(bad.reason, 'opening', '開頭失敗原因');
}

// 5. 來源 id 未登記
{
  const view = buildAsuraExplainCard(validInput({
    sources: [{ id: 'not-registered-source', quote: ghostQuote }],
  }));
  eq(view.status, 'blocked', '未登記來源不得成立');
  if (view.status === 'blocked') {
    eq(view.message, ASURA_EXPLAIN_NO_CLASSIC, '未登記來源只顯示誠實句');
  }
}

// 6. 原文不符
{
  const view = buildAsuraExplainCard(validInput({
    sources: [{ id: 'ghost-asura-1', quote: `${ghostQuote}改一字` }],
  }));
  eq(view.status, 'blocked', '原文不符不得成立');
  if (view.status === 'blocked') {
    eq(view.message, ASURA_EXPLAIN_NO_CLASSIC, '原文不符只顯示誠實句');
  }
}

// 7. 不可能、可能性不誤擋
{
  assertAsuraExplainWording('此事不可能含糊');
  assertAsuraExplainWording('此處只談可能性邊界');
  const view = buildAsuraExplainCard(validInput({
    conclusion: '此事不可能含糊，也不把可能性寫成定論。',
  }));
  eq(view.status, 'ready', '不可能與可能性不得誤擋');
}

// 8. 西方來源標西方經典
{
  const western = lookupRegisteredExplainSource('ptolemy-tetrabiblos');
  ok(western, '西方來源 id 必須登記');
  eq(western?.tradition, 'western-classic', '托勒密必須標西方經典傳統');
  const component = fs.readFileSync(path.join(root, 'components/asura-explain/AsuraExplainCard.tsx'), 'utf8');
  ok(component.includes('ASURA_EXPLAIN_WESTERN_LABEL'), '元件必須使用西方經典標籤常數');
  eq(ASURA_EXPLAIN_WESTERN_LABEL, '西方經典', '西方標籤文字固定');
  const blockedWestern = buildAsuraExplainCard(validInput({
    sources: [{ id: 'ptolemy-tetrabiblos', quote: 'placeholder', tradition: 'western-classic' }],
  }));
  eq(blockedWestern.status, 'blocked', '西方登記目前沒有原文，不得假裝可講');
}

// 9. 沒有來源時顯示誠實句
{
  const view = buildAsuraExplainCard({
    opening: ASURA_EXPLAIN_OPENING,
    conclusion: ghostQuote,
    sources: [] as unknown as AsuraExplainCardInput['sources'],
  });
  eq(view.status, 'blocked', '沒有來源不得成立');
  if (view.status === 'blocked') {
    eq(view.message, ASURA_EXPLAIN_NO_CLASSIC, '沒有來源顯示誠實句');
  }
  const none = buildAsuraExplainCard(null);
  eq(none.status, 'blocked', '空輸入不得成立');
  if (none.status === 'blocked') {
    eq(none.message, ASURA_EXPLAIN_NO_CLASSIC, '空輸入顯示誠實句');
  }
}

// 現代技法只能用既有 honesty
{
  const honesty = CLASSICAL_PAGE_CITATIONS.nameology.honesty;
  ok(honesty, '姓名學 honesty 必須存在');
  const view = buildAsuraExplainCard({
    opening: ASURA_EXPLAIN_OPENING,
    conclusion: honesty!,
    honesty: honesty!,
    method: 'name-scoring',
    sources: [{ id: 'ghost-asura-1', quote: ghostQuote }],
  });
  eq(view.status, 'ready', '現代技法帶既有 honesty 且來源有原文時可成立');
  if (view.status === 'ready') {
    eq(view.honesty, honesty, '現代技法只顯示既有 honesty');
    eq(view.conclusion, honesty, '現代技法結論不得另寫古籍斷語');
  }
}

console.log(`asura-explain-card tests passed: ${checks}`);
