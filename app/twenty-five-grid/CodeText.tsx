'use client';

/** 顯示一個工程代碼的白話；原代碼放在 title（與 data-code），畫面不顯示代碼本身。 */
import { baziCodeLabel } from './codeLabels';

export default function CodeText({ code }: { code: string | null | undefined }) {
  const l = baziCodeLabel(code);
  return <span title={l.code} data-code={l.code} data-known={l.known ? '1' : '0'}>{l.text}</span>;
}
