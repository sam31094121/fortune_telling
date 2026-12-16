'use client';

/**
 * 三格動線：① 四格相加 → ② 小計的位數相加得第五格 → ③ 小計加第五格得共同總和。
 * 數字全部直接讀引擎已算好的 result.parts／result.partsSum／result.fifth／result.commonSum，不重算；
 * ② 只是把 result.partsSum 的每一位數字攤開來給人看，等號右邊仍是 result.fifth。靜態呈現。
 */
import { pad2, type TwentyFiveGridResult } from '@/lib/twenty-five-grid/engine';
import s from './grid25.module.css';

export default function CalcFlow({ result }: { result: TwentyFiveGridResult }) {
  const four = [result.parts.a, result.parts.b, result.parts.c, result.parts.d].map(pad2);
  const digits = String(result.partsSum).split('');
  return (
    <ol className={s.flow} data-testid="grid25-flow" aria-label="計算三步驟">
      <li className={s.flowStep} data-testid="grid25-flow-1">
        <i aria-hidden="true">①</i>
        <div><b>四格相加</b><small>西元前兩碼＋後兩碼＋月＋日</small>
          <p className={s.flowEq}>{four.join(' + ')} <em>＝</em> <strong>{result.partsSum}</strong></p></div>
      </li>
      <li className={s.flowStep} data-testid="grid25-flow-2">
        <i aria-hidden="true">②</i>
        <div><b>位數和得第五格</b><small>把 {result.partsSum} 的每一位數字加一次</small>
          <p className={s.flowEq}>{digits.join(' + ')} <em>＝</em> <strong>{pad2(result.fifth)}</strong></p></div>
      </li>
      <li className={s.flowStep + ' ' + s.flowLast} data-testid="grid25-flow-3">
        <i aria-hidden="true">③</i>
        <div><b>五格相加得共同總和</b><small>四格小計＋第五格</small>
          <p className={s.flowEq}>{result.partsSum} + {pad2(result.fifth)} <em>＝</em> <strong>{result.commonSum}</strong></p></div>
      </li>
    </ol>
  );
}
