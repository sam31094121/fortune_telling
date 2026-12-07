const assert = require('node:assert/strict');
const { load } = require('../fixtures/ghost-asura-nature/load.cjs');
const { goldWordingViewFor } = load('lib/ghost-asura-gold-wording.ts');
const { asuraDeepScrub } = load('lib/asura-display-alias.ts');

/** Oct 24's additive public contract. Validate the exact backend-derived value,
 * not a blanket exception for any text placed under this field. */
function validateGoldWording(actual, birth) {
  assert(actual && typeof actual === 'object', 'goldWording must be present');
  assert.deepEqual(Object.keys(actual), ['label', 'text', 'basis'], 'goldWording public fields');
  // 2026-12-07 業主：阿修羅不顯示八字、紫微字眼 → 後端送出前套阿修羅語彙
  const expected = asuraDeepScrub(goldWordingViewFor({ ...birth, timezone: 'Asia/Taipei' }, birth.timeUnknown === true));
  assert.deepEqual(actual, expected, 'goldWording must match the frozen backend contract for this customer');
  return expected;
}

function scanGoldWording(actual, birth, scan) {
  validateGoldWording(actual, birth);
  // The Oct 24 contract explicitly requires the approved credibility basis.
  // It is checked above for exact content, rather than treated as dramatic prose.
  // The existing HOUR_KNOWN / HOUR_UNKNOWN library uses 時辰 for input status.
  // Only this exact backend-verified field follows that Oct 24 vocabulary;
  // other fields, new jargon and any injected suffix still fail.
  const text = actual.text.replaceAll('時辰', '');
  return [...scan('goldWording.label', actual.label), ...scan('goldWording.text', text)];
}
function validateAnnualReading(annual, todayTaipei) {
  const current = Number(todayTaipei.slice(0, 4));
  assert.equal(annual.selectedYear, current, '年度窗口固定當年');
  assert.deepEqual(annual.years.map(y => y.year), [-2,-1,0,1,2].map(n => current+n));
  assert.deepEqual(annual.years.map(y => y.isCurrent), [false,false,true,false,false]);
  for (const y of annual.years) {
    assert.match(y.ageLabel, /^\d+實歲$/);
    assert(['PARTIAL','UNAVAILABLE'].includes(y.status));
    assert.equal(typeof y.message, 'string');
  }
}
// 與目前 AsuraAnnualReading 實際渲染欄位逐項對應；原始命盤與稽核不能當顯示文字掃描。
function annualShown(annual) {
  return { title: annual.title, years: annual.years.map(y => ({
    year:y.year, ageLabel:y.ageLabel, heading:y.heading, starLabel:y.starLabel, message:y.message,
    theme:y.theme, focus:y.focus, paragraphs:y.paragraphs, threeWaves:y.threeWaves,
  })) };
}
module.exports = { validateGoldWording, scanGoldWording, validateAnnualReading, annualShown };
