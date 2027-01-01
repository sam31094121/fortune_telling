/**
 * 只拿掉畫面上的分數片段，不改計算結果。
 */

export function stripNumberFortuneChainScore(verdictLine: string): string {
  return String(verdictLine ?? '').replace(/、能量鏈\s*\d+\s*\/\s*100/g, '');
}

export function stripZodiacNeedScore(reason: string): string {
  return String(reason ?? '')
    .replace(/依本盤既有權重，補強需求為\d+。?/g, '')
    .replace(/補強需求為\s*\d+/g, '')
    .trim();
}
