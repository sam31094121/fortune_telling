/**
 * 生日數字方陣 V1 強制測試：Golden Case、閏年、無效日期、跨世紀、低年份、負數、重複運算、
 * 線條與公式對照、老師解讀不改數字、以及與原本數字論好壞的隔離（回歸）。
 */
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import {
  checkBirthdayMagicSquareRange,
  formatMagicSquareFormula,
  generateBirthdayMagicSquare,
  MAGIC_SQUARE_CELL_FORMULA,
  MAGIC_SQUARE_LINES,
  readMagicSquareLine,
  assertVerifiedMagicSquare,
  recomputeMagicSquareVerified,
  BIRTHDAY_MAGIC_SQUARE_VERIFICATION_FAILED,
} from '../lib/birthdayMagicSquare';
import { buildMagicSquareTeacherReading } from '../lib/birthdayMagicSquareTeacher';

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

function allSums(r: ReturnType<typeof generateBirthdayMagicSquare>) {
  return [...r.rowSums, ...r.columnSums, ...r.diagonalSums, ...r.quadrantSums];
}

check('Golden 1987-12-22', () => {
  const r = generateBirthdayMagicSquare('1987-12-22');
  assert.deepEqual(r.matrix, [[22, 12, 18, 87], [88, 17, 9, 25], [10, 24, 89, 16], [19, 86, 23, 11]]);
  assert.equal(r.magicSum, 139);
  assert.deepEqual(r.rowSums, [139, 139, 139, 139]);
  assert.deepEqual(r.columnSums, [139, 139, 139, 139]);
  assert.deepEqual(r.diagonalSums, [139, 139]);
  assert.deepEqual(r.quadrantSums, [139, 139, 139, 139]);
  assert.equal(r.verified, true);
  assert.equal(r.birthDate, '1987-12-22');
  assert.equal(formatMagicSquareFormula(r.matrix[0], r.rowSums[0]), '22 + 12 + 18 + 87 = 139');
});

check('閏年：2000-02-29 有效，1900-02-29 與 2023-02-29 無效', () => {
  const r = generateBirthdayMagicSquare('2000-02-29');
  assert.deepEqual(r.matrix[0], [29, 2, 19, 0]);
  assert.equal(r.magicSum, 50);
  assert.equal(r.verified, true);
  assert.throws(() => generateBirthdayMagicSquare('1900-02-29'), /INVALID_BIRTH_DATE/);
  assert.throws(() => generateBirthdayMagicSquare('2023-02-29'), /INVALID_BIRTH_DATE/);
  assert.equal(generateBirthdayMagicSquare('2024-02-29').verified, true);
});

check('無效日期與格式錯誤不轉成其他日期', () => {
  assert.throws(() => generateBirthdayMagicSquare('2023-13-01'), /INVALID_BIRTH_DATE/);
  assert.throws(() => generateBirthdayMagicSquare('2023-04-31'), /INVALID_BIRTH_DATE/);
  assert.throws(() => generateBirthdayMagicSquare('2023-00-10'), /INVALID_BIRTH_DATE/);
  assert.throws(() => generateBirthdayMagicSquare('2023-01-00'), /INVALID_BIRTH_DATE/);
  for (const bad of ['1987/12/22', '1987-1-22', '19871222', '', ' 1987-12-22', '1987-12-22T00:00', 'abcd-ef-gh']) {
    assert.throws(() => generateBirthdayMagicSquare(bad), /INVALID_DATE_FORMAT/, bad);
  }
});

check('跨世紀：1999-12-31 與 2000-01-01', () => {
  const a = generateBirthdayMagicSquare('1999-12-31');
  assert.deepEqual(a.matrix[0], [31, 12, 18, 99]);
  assert.equal(a.magicSum, 160);
  assert.equal(a.verified, true);
  const b = generateBirthdayMagicSquare('2000-01-01');
  assert.deepEqual(b.matrix, [[1, 1, 19, 0], [1, 18, -2, 4], [-1, 3, 2, 17], [20, -1, 2, 0]]);
  assert.equal(b.magicSum, 21);
  assert.equal(b.verified, true);
});

check('低年份：0099 拒絕、0100 可算', () => {
  assert.throws(() => generateBirthdayMagicSquare('0099-12-31'), /INVALID_BIRTH_DATE/);
  const r = generateBirthdayMagicSquare('0100-01-01');
  assert.deepEqual(r.matrix[0], [1, 1, 0, 0]);
  assert.equal(r.magicSum, 2);
  assert.equal(r.verified, true);
});

check('負數照實保留，verified 依實算', () => {
  const r = generateBirthdayMagicSquare('2001-01-01');
  assert.deepEqual(r.matrix, [[1, 1, 19, 1], [2, 18, -2, 4], [-1, 3, 3, 17], [20, 0, 2, 0]]);
  assert.ok(r.matrix.flat().some(v => v < 0));
  assert.equal(r.magicSum, 22);
  assert.ok(allSums(r).every(v => v === 22));
  assert.equal(r.verified, true);
  assert.equal(formatMagicSquareFormula([2, 18, -2, 4], 22), '2 + 18 + (-2) + 4 = 22');
});

check('重複運算結果一致、回傳新物件', () => {
  const first = generateBirthdayMagicSquare('1987-12-22');
  for (let i = 0; i < 50; i += 1) assert.deepEqual(generateBirthdayMagicSquare('1987-12-22'), first);
  const again = generateBirthdayMagicSquare('1987-12-22');
  again.matrix[0][0] = 999;
  assert.equal(generateBirthdayMagicSquare('1987-12-22').matrix[0][0], 22);
});

check('全範圍抽查：1900 到 2100 每一天都 verified', () => {
  let count = 0;
  for (let t = Date.UTC(1900, 0, 1); t <= Date.UTC(2100, 11, 31); t += 86400000) {
    const iso = new Date(t).toISOString().slice(0, 10);
    const r = generateBirthdayMagicSquare(iso);
    assert.equal(r.verified, true, iso);
    count += 1;
  }
  assert.ok(count > 73000);
});

check('畫面範圍提示', () => {
  assert.equal(checkBirthdayMagicSquareRange('1899-12-31'), 'BEFORE_MIN');
  assert.equal(checkBirthdayMagicSquareRange('1900-01-01'), 'OK');
  assert.equal(checkBirthdayMagicSquareRange('2100-12-31'), 'OK');
  assert.equal(checkBirthdayMagicSquareRange('2101-01-01'), 'AFTER_MAX');
});

check('14 組可點選線條與核心加總一一對應，每組各用 a、b、c、d 一次且加減相抵為 0', () => {
  assert.equal(MAGIC_SQUARE_LINES.length, 14);
  const r = generateBirthdayMagicSquare('1987-12-22');
  const expected = allSums(r);
  const base = { a: 22, b: 12, c: 18, d: 87 };
  MAGIC_SQUARE_LINES.forEach((line, index) => {
    const reading = readMagicSquareLine(r.matrix, line);
    assert.equal(reading.total, expected[index], line.id);
    assert.equal(reading.offsets.reduce((s, v) => s + v, 0), 0, line.id);
    const bases = line.cells.map(([row, col]) => MAGIC_SQUARE_CELL_FORMULA[row][col].base).sort().join('');
    assert.equal(bases, 'abcd', line.id);
  });
  r.matrix.forEach((row, ri) => row.forEach((value, ci) => {
    const f = MAGIC_SQUARE_CELL_FORMULA[ri][ci];
    assert.equal(value, base[f.base] + f.offset, `${ri}-${ci}`);
  }));
});

check('老師解讀：固定三層、不改數字、不做命運預測', () => {
  const r = generateBirthdayMagicSquare('2001-01-01');
  const snapshot = JSON.stringify(r);
  const layers = buildMagicSquareTeacherReading(r);
  assert.equal(JSON.stringify(r), snapshot);
  assert.deepEqual(layers.map(l => l.id), ['math', 'imagery', 'reflection']);
  assert.deepEqual(layers[0].chips?.map(chip => chip.number), r.matrix[0]);
  const numbers = layers.flatMap(l => l.paragraphs.flat()).flatMap(s => ('number' in s ? [s.number] : []));
  assert.ok(numbers.includes(22));
  for (const value of numbers) assert.ok(r.matrix.flat().includes(value) || value === r.magicSum, String(value));
  const text = layers.flatMap(l => l.paragraphs.flat()).flatMap(s => ('text' in s ? [s.text] : [])).join('');
  assert.match(text, /不同方法也可能走向共同目標/);
  assert.doesNotMatch(text, /吉|凶|注定|保證|必定|科學證明/);
});

check('回歸隔離：/numerology 仍掛原本卡片，方陣不碰原有評分', () => {
  const page = fs.readFileSync('app/numerology/page.tsx', 'utf8');
  assert.match(page, /export \{ default \} from '@\/components\/iching\/DaishiCard'/);
  for (const file of ['lib/birthdayMagicSquare.ts', 'lib/birthdayMagicSquareTeacher.ts', 'components/numerology/BirthdayMagicSquare.tsx', 'components/numerology/BirthdayMagicSquareShell.tsx']) {
    const src = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(src, /Math\.random|number-cross|numerology-display-tiers|iching-daishi|finalScore|crossVerdict|fetch\(/, file);
  }
  for (const file of ['lib/number-cross-verdict.ts', 'lib/iching-daishi.ts', 'components/iching/DaishiCard.tsx']) {
    if (fs.existsSync(file)) assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /birthdayMagicSquare|magicSum/, file);
  }
});


/* ---------- 驗證閘門（只有 verified === true 才允許進入老師解讀數字意境） ---------- */

function tampered(mutate: (r: ReturnType<typeof generateBirthdayMagicSquare>) => void) {
  const r = generateBirthdayMagicSquare('1987-12-22');
  mutate(r);
  return r;
}

check('閘門：正常生日 verified === true，assertVerifiedMagicSquare 通過，老師解讀照常三層', () => {
  for (const iso of ['1987-12-22', '2000-02-29', '2000-01-01', '2001-01-01', '1990-06-15']) {
    const r = generateBirthdayMagicSquare(iso);
    assert.equal(r.verified, true, iso);
    assert.equal(recomputeMagicSquareVerified(r), true, iso);
    assert.doesNotThrow(() => assertVerifiedMagicSquare(r), iso);
    assert.deepEqual(buildMagicSquareTeacherReading(r).map(l => l.id), ['math', 'imagery', 'reflection'], iso);
  }
  assert.equal(BIRTHDAY_MAGIC_SQUARE_VERIFICATION_FAILED, 'BIRTHDAY_MAGIC_SQUARE_VERIFICATION_FAILED');
});

check('閘門：竄改方陣數字（旗標仍為 true）重算後不通過，拋出 BIRTHDAY_MAGIC_SQUARE_VERIFICATION_FAILED', () => {
  const cases = [
    tampered(r => { r.matrix[2][1] += 1; }),
    tampered(r => { r.matrix[0][3] = 0; }),
    tampered(r => { r.magicSum = 140; }),
    tampered(r => { (r.matrix as number[][])[1] = [1, 2, 3]; }),
    tampered(r => { r.matrix[3][3] = Number.NaN; }),
  ];
  for (const r of cases) {
    assert.equal(r.verified, true);
    assert.equal(recomputeMagicSquareVerified(r), false);
    assert.throws(() => assertVerifiedMagicSquare(r), (e: unknown) => e instanceof Error && e.message === 'BIRTHDAY_MAGIC_SQUARE_VERIFICATION_FAILED');
  }
});

check('閘門：verified 旗標為 false 時，即使方陣數字正確也拋出', () => {
  const r = tampered(x => { x.verified = false; });
  assert.equal(recomputeMagicSquareVerified(r), true);
  assert.throws(() => assertVerifiedMagicSquare(r), /BIRTHDAY_MAGIC_SQUARE_VERIFICATION_FAILED/);
});

check('閘門：未通過驗證時不會產生老師解讀', () => {
  const bad = [
    tampered(r => { r.matrix[2][1] += 1; }),
    tampered(r => { r.verified = false; }),
  ];
  for (const r of bad) {
    let produced: unknown = 'NOT_CALLED';
    assert.throws(() => { produced = buildMagicSquareTeacherReading(r); }, /BIRTHDAY_MAGIC_SQUARE_VERIFICATION_FAILED/);
    assert.equal(produced, 'NOT_CALLED');
  }
  const ui = fs.readFileSync('components/numerology/BirthdayMagicSquare.tsx', 'utf8');
  assert.match(ui, /try \{\s*return buildMagicSquareTeacherReading\(result\);\s*\} catch/);
  assert.match(ui, /teacherAvailable && \(<button/);
});

check('閘門：加入閘門後既有方陣輸出不變（Golden 與抽樣逐欄比對）', () => {
  const g = generateBirthdayMagicSquare('1987-12-22');
  assert.deepEqual(g, {
    birthDate: '1987-12-22',
    matrix: [[22, 12, 18, 87], [88, 17, 9, 25], [10, 24, 89, 16], [19, 86, 23, 11]],
    magicSum: 139,
    rowSums: [139, 139, 139, 139],
    columnSums: [139, 139, 139, 139],
    diagonalSums: [139, 139],
    quadrantSums: [139, 139, 139, 139],
    verified: true,
  });
  assert.deepEqual(Object.keys(g), ['birthDate', 'matrix', 'magicSum', 'rowSums', 'columnSums', 'diagonalSums', 'quadrantSums', 'verified']);
  const b = generateBirthdayMagicSquare('2000-01-01');
  assert.deepEqual(b.matrix, [[1, 1, 19, 0], [1, 18, -2, 4], [-1, 3, 2, 17], [20, -1, 2, 0]]);
  assert.equal(b.magicSum, 21);
  const good = buildMagicSquareTeacherReading(g);
  assert.equal(good.length, 3);
});

console.log(`birthday-magic-square: ${passed} passed`);