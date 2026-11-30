// 八字 Golden 50（業主規格第八章）：不拿引擎自己的輸出當答案。
// 年柱、月柱的節氣界用「太陽視黃經」獨立天文公式（Meeus 低精度，約 ±15 分）求交節時刻；
// 日柱用儒略日、月干五虎遁、時干五鼠遁、真太陽時的均時差改用另一條公式（赤經法）交叉。
// 邊界案例一律放在交節前後 12 小時，避開天文公式的誤差帶，驗證的是「換柱方向對不對」。
// 注意：這是獨立算法核對案例，不是人工逐盤核對；人工核對的只有業主提供的兩張紙本（見 annual-shensha-paper 測試）。
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const jiti = require('jiti')(path.join(root, 'package.json'), { interopDefault: true });
const { createBaziCore } = jiti(path.join(root, 'lib/bazi/engine.ts'));
const { Solar } = require('lunar-typescript');

const S = '甲乙丙丁戊己庚辛壬癸', B = '子丑寅卯辰巳午未申酉戌亥';
const rad = (d) => (d * Math.PI) / 180, norm = (d) => ((d % 360) + 360) % 360;
const jdn = (y, m, d) => { const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045; };
const dayIndex = (y, m, d) => (((jdn(y, m, d) - jdn(2000, 1, 7)) % 60) + 60) % 60; // 2000-01-07 甲子
const gz = (i) => S[i % 10] + B[i % 12];
const jdOfUtc = (ms) => ms / 86400000 + 2440587.5;

// 太陽視黃經（Meeus ch.25 低精度）與黃赤交角、平黃經
function sunApparent(jd) {
  const T = (jd - 2451545) / 36525;
  const L0 = norm(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
  const M = rad(norm(357.52911 + 35999.05029 * T - 0.0001537 * T * T));
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  const omega = rad(125.04 - 1934.136 * T);
  const lambda = norm(L0 + C - 0.00569 - 0.00478 * Math.sin(omega));
  const eps = 23.439291 - 0.0130042 * T + 0.00256 * Math.cos(omega);
  return { lambda, L0, eps, omega };
}
// 交節時刻（UTC 毫秒）：該年內太陽黃經第一次到達 target 度
function termUtc(year, target) {
  const lon = (ms) => { const d = ((sunApparent(jdOfUtc(ms)).lambda - target + 540) % 360) - 180; return d; };
  let t = Date.UTC(year, 0, 1);
  for (; t < Date.UTC(year + 1, 0, 1); t += 86400000) { if (lon(t) < 0 && lon(t + 86400000) >= 0) break; }
  let lo = t, hi = t + 86400000;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (lon(mid) < 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
const JIE = [[285, '小寒'], [315, '立春'], [345, '驚蟄'], [15, '清明'], [45, '立夏'], [75, '芒種'], [105, '小暑'], [135, '立秋'], [165, '白露'], [195, '寒露'], [225, '立冬'], [255, '大雪']];
const BJ = 8 * 3600000; // 鐘錶時間 = UTC+8
const fmt = (ms) => { const d = new Date(ms + BJ); const p = (n) => String(n).padStart(2, '0'); return { date: `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`, time: `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}` }; };

// 獨立四柱（clock 為 UTC+8 的鐘錶時間；hour 未知則 null）
function independent(date, time) {
  const [y, m, d] = date.split('-').map(Number);
  const known = time != null; const [h, mi] = known ? time.split(':').map(Number) : [12, 0];
  const utc = Date.UTC(y, m - 1, d, h, mi) - BJ;
  const lam = sunApparent(jdOfUtc(utc)).lambda;
  const yearNo = m >= 3 || lam >= 315 ? y : y - 1; // 一、二月：黃經 <315 尚未立春
  const ys = (yearNo - 4 + 100000) % 10, yb = (yearNo - 4 + 120000) % 12;
  const mb = (2 + Math.floor(norm(lam - 315) / 30)) % 12; // 寅=2
  const tiger = [2, 4, 6, 8, 0][ys % 5];
  const monthStem = (tiger + ((mb - 2 + 12) % 12)) % 10;
  const di = dayIndex(y, m, d);
  const out = { year: S[ys] + B[yb], month: S[monthStem] + B[mb], day: gz(di), hour: null };
  if (known) { const hb = Math.floor((h + 1) / 2) % 12; const dStem = (h === 23 ? di + 1 : di) % 10; out.hour = S[([0, 2, 4, 6, 8][dStem % 5] + hb) % 10] + B[hb]; }
  return out;
}

let cases = 0; const fails = [];
const pillars = (c) => ({ year: c.pillars.year.ganZhi, month: c.pillars.month.ganZhi, day: c.pillars.day.ganZhi, hour: c.pillars.hour === 'UNKNOWN' ? null : c.pillars.hour.ganZhi });
function check(label, input, expected, extra) {
  cases += 1;
  try {
    const c = createBaziCore({ birthTimeKnown: input.birthTime != null, gender: 'male', referenceDate: '2026-11-30', ...input });
    const got = pillars(c);
    for (const k of ['year', 'month', 'day', 'hour']) if (got[k] !== expected[k]) fails.push(`[${label}] ${input.birthDate} ${input.birthTime ?? '未知'} ${input.gender ?? 'male'} ${k}：引擎 ${got[k]} 獨立 ${expected[k]}`);
    if (extra) extra(c);
  } catch (e) { fails.push(`[${label}] ${input.birthDate} 例外 ${e.message}`); }
}

// A 立春前後各 12 小時（5 年 ×2 = 10）
for (const y of [1984, 2000, 2008, 2019, 2024]) {
  const t = termUtc(y, 315);
  for (const [dir, off] of [['立春前', -12], ['立春後', 12]]) { const ff = fmt(t + off * 3600000); check(`A ${dir}`, { birthDate: ff.date, birthTime: ff.time, gender: off < 0 ? 'male' : 'female' }, independent(ff.date, ff.time)); }
}
// B 十二節交界（2021 年，前後 12 小時輪流）
JIE.forEach(([deg, name], i) => { const t = termUtc(2021, deg); const off = i % 2 === 0 ? -12 : 12; const f = fmt(t + off * 3600000); check(`B ${name}${off < 0 ? '前' : '後'}`, { birthDate: f.date, birthTime: f.time, gender: i % 2 ? 'male' : 'female' }, independent(f.date, f.time)); });
// C 子時換日（2 日期 × 4 時間 = 8）
for (const date of ['1995-08-17', '2004-02-29']) for (const time of ['23:00', '23:59', '00:00', '00:30']) check('C 子時', { birthDate: date, birthTime: time }, independent(date, time));
// D 農曆閏月（6）：國曆日期落在閏月內；另以農曆輸入（isLeapMonth）反推須得同一張盤
for (const date of ['2023-04-05', '2020-06-01', '2017-08-01', '2014-11-10', '2012-05-30', '1995-10-10']) {
  check('D 閏月', { birthDate: date, birthTime: '10:00' }, independent(date, '10:00'), (c) => {
    assert.ok(/閏/.test(c.calendar.lunarDate), `${date} 應為閏月：${c.calendar.lunarDate}`);
    const [y, m, d] = date.split('-').map(Number); const l = Solar.fromYmdHms(y, m, d, 10, 0, 0).getLunar();
    const back = createBaziCore({ birthTimeKnown: true, gender: 'male', birthDate: `${l.getYear()}-${Math.abs(l.getMonth())}-${l.getDay()}`, birthTime: '10:00', calendarType: 'LUNAR', isLeapMonth: l.getMonth() < 0, referenceDate: '2026-11-30' });
    assert.equal(back.calendar.solarDate, date, `${date} 農曆輸入（閏）反推國曆日期不符`);
  });
}
// E 時區／夏令／真太陽時（6）：預期的校正分鐘數用另一條公式（赤經法均時差）與已知夏令表交叉
function eotAlt(y, m, d) { const jd = jdOfUtc(Date.UTC(y, m - 1, d, 4)); const { lambda, L0, eps, omega } = sunApparent(jd); const ra = norm((Math.atan2(Math.cos(rad(eps)) * Math.sin(rad(lambda)), Math.cos(rad(lambda))) * 180) / Math.PI); let diff = L0 - 0.0057183 - ra + (-0.00478 * Math.sin(omega)) * Math.cos(rad(eps)); diff = ((diff + 180) % 360) - 180; return diff * 4; }
const TZ = [
  ['Asia/Taipei', 121.5, 480, '1990-05-05', 0], ['Asia/Taipei', 121.5, 480, '1974-07-02', 60], ['Asia/Taipei', 121.5, 480, '1979-07-15', 60],
  ['Asia/Shanghai', 87.6, 480, '1990-05-05', 60], ['America/Los_Angeles', -118.2, -480, '2020-07-01', 60], ['Asia/Tokyo', 139.7, 540, '2015-03-10', 0],
];
for (const [tz, lon, stdMin, date, dstExp] of TZ) {
  const [y, m, d] = date.split('-').map(Number);
  const appliedExp = lon * 4 - stdMin - dstExp + eotAlt(y, m, d);
  const clockUtc = Date.UTC(y, m - 1, d, 12, 0); const corr = new Date(clockUtc + Math.round(appliedExp) * 60000);
  const cd = `${corr.getUTCFullYear()}-${String(corr.getUTCMonth() + 1).padStart(2, '0')}-${String(corr.getUTCDate()).padStart(2, '0')}`; const ct = `${String(corr.getUTCHours()).padStart(2, '0')}:${String(corr.getUTCMinutes()).padStart(2, '0')}`;
  // 校正後的時間再轉成 UTC+8 鐘錶才能餵獨立四柱函式：校正後時間本身就是「地方真太陽時」，月柱節氣界以當地真實時刻為準，這裡只取日柱／時柱，年月柱沿用同日期（案例避開節氣日）
  const exp = independent(cd, ct); const expFromClock = independent(date, '12:00');
  check(`E 真太陽時 ${tz}`, { birthDate: date, birthTime: '12:00', timeCorrection: 'TRUE_SOLAR_TIME', longitude: lon, timezone: tz }, { year: expFromClock.year, month: expFromClock.month, day: exp.day, hour: exp.hour }, (c) => {
    const t = c.calendar.timeCorrection;
    assert.equal(t.status, 'APPLIED'); assert.equal(t.dstMinutes, dstExp, `${tz} ${date} 夏令分鐘`);
    assert.ok(Math.abs(t.appliedMinutes - appliedExp) <= 1.01, `${tz} ${date} 校正 ${t.appliedMinutes} 分，獨立 ${appliedExp.toFixed(2)} 分`);
  });
}
// F 性別與大運順逆、起運年齡（4 日期 × 男女 = 8）。日期避開「剛好整 N×3 天」的交界（天文公式有分鐘級誤差）：陽男陰女順、起運歲＝到前／後一個「節」的天數 ÷ 3
for (const date of ['1976-03-09', '1988-09-20', '1999-12-27', '2010-06-18']) for (const gender of ['male', 'female']) {
  const time = '09:00'; const [y, m, d] = date.split('-').map(Number); const birthUtc = Date.UTC(y, m - 1, d, 9, 0) - BJ;
  const exp = independent(date, time);
  check('F 大運', { birthDate: date, birthTime: time, gender }, exp, (c) => {
    const yang = S.indexOf(exp.year[0]) % 2 === 0; const forward = yang === (gender === 'male');
    assert.equal(c.daYunMeta.direction, forward ? 'FORWARD' : 'BACKWARD', `${date} ${gender} 大運方向`);
    const terms = []; for (const yy of [y - 1, y, y + 1]) for (const [deg] of JIE) terms.push(termUtc(yy, deg)); terms.sort((a, b) => a - b);
    const target = forward ? terms.find((t) => t > birthUtc) : [...terms].reverse().find((t) => t < birthUtc);
    const years = Math.floor(Math.abs(target - birthUtc) / 86400000 / 3);
    assert.equal(c.daYunMeta.startAgeYears, years, `${date} ${gender} 起運年 引擎 ${c.daYunMeta.startAgeYears} 獨立 ${years}`);
  });
}
// G 未知時辰（4）：只排三柱，PARTIAL_BAZI，不補午時
for (const date of ['1982-02-04', '1990-05-05', '2001-11-30', '2024-02-04']) check('G 未知時辰', { birthDate: date }, { ...independent(date, null), hour: null }, (c) => {
  assert.equal(c.chartMode, 'PARTIAL_BAZI'); assert.equal(c.pillars.hour, 'UNKNOWN'); assert.equal(c.daYun, 'NOT_CALCULATED'); assert.equal(c.record.inputPrecision, 'UNKNOWN_TIME');
});

// 重算 100 次一致（排除 verifiedAt 時間戳）
const strip = (c) => JSON.stringify({ ...c, record: { ...c.record, verifiedAt: null } });
const inputs = [{ birthDate: '1974-07-02', birthTime: '03:30', gender: 'female' }, { birthDate: '1990-05-05', birthTime: '12:00', gender: 'male', timeCorrection: 'TRUE_SOLAR_TIME', longitude: 121.5, timezone: 'Asia/Taipei' }, { birthDate: '2024-02-04', birthTime: '16:28', gender: 'male' }];
for (const base of inputs) { const first = strip(createBaziCore({ birthTimeKnown: true, referenceDate: '2026-11-30', ...base })); for (let i = 0; i < 100; i++) if (strip(createBaziCore({ birthTimeKnown: true, referenceDate: '2026-11-30', ...base })) !== first) { fails.push(`[100 次] ${base.birthDate} 第 ${i + 1} 次結果不同`); break; } cases += 1; }
// verifiedAt：核心恆為 null；蓋章只發生在通過驗證的結果
const { stampVerifiedAt } = jiti(path.join(root, 'lib/bazi/engine.ts'));
{ cases += 1; const c0 = createBaziCore({ birthTimeKnown: true, gender: 'male', birthDate: '1990-05-05', birthTime: '12:00', referenceDate: '2026-11-30' }); if (c0.record.verifiedAt !== null) fails.push('[紀錄] 核心不得自帶時間戳'); const st = stampVerifiedAt(c0, new Date('2026-11-30T00:00:00Z')); if (st.record.verifiedAt !== '2026-11-30T00:00:00.000Z' || c0.record.verifiedAt !== null) fails.push('[紀錄] stampVerifiedAt 行為不符'); }
// 流年以立春為界
for (const [ref, start] of [['2026-02-03', 2025], ['2026-02-04', 2026], ['2027-01-15', 2026]]) { cases += 1; const c = createBaziCore({ birthTimeKnown: true, gender: 'male', birthDate: '1990-05-05', birthTime: '12:00', referenceDate: ref }); if (c.annualLuck[0].year !== start) fails.push(`[流年立春界] 參考日 ${ref} 起算年 引擎 ${c.annualLuck[0].year} 預期 ${start}`); }

console.log(`bazi-golden-50: ${cases} 案例（獨立算法）`);
if (fails.length) { fails.forEach((f) => console.error(f)); console.error(`FAIL ${fails.length}`); process.exit(1); }
assert.ok(cases >= 50, '案例數不足 50');
console.log('PASS');
