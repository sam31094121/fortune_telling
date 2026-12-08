export function printLunarBirth(lunarDate: string, hourBranch: string) {
  const digits = '〇一二三四五六七八九';
  const match = /^([〇零一二三四五六七八九]{4})年(.+)$/u.exec(lunarDate);
  if (!match) return `${lunarDate} 時辰：${hourBranch}時`;
  const lunarYear = Number(Array.from(match[1].replace(/零/g, '〇'), c => digits.indexOf(c)).join(''));
  const rocYear = lunarYear - 1911;
  const year = rocYear > 0 ? rocYear : 1 - rocYear;
  const units = ['', '十', '百', '千'];
  const parts = String(year);
  let label = '';
  let pendingZero = false;
  for (const [i, digit] of Array.from(parts, Number).entries()) {
    const place = parts.length - i - 1;
    if (!digit) {
      pendingZero = true;
      continue;
    }
    if (pendingZero) label += '零';
    if (i !== 0 || digit !== 1 || place !== 1) label += digits[digit];
    label += units[place];
    pendingZero = false;
  }
  return `民國${rocYear <= 0 ? '前' : ''}${rocYear === 1 ? '元' : label}年${match[2]} 時辰：${hourBranch}時`;
}
