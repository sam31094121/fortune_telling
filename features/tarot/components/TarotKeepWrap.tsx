const LOCKED = /(《[^》]+》|（段號 [0-9]+-[0-9]+）|[0-9]+(?:-[0-9]+)*)/g;
const LOCKED_EXACT = /^(《[^》]+》|（段號 [0-9]+-[0-9]+）|[0-9]+(?:-[0-9]+)*)$/;
const BOUND_PUNCT = /([^\s，。、；：）》][，。、；：）》]+)/g;

function renderNatural(text: string) {
  const parts = text.split(BOUND_PUNCT);
  return parts.map((part, index) =>
    /[，。、；：）》]$/.test(part) ? (
      <span key={`${part}-${index}`} className="tarot-nowrap">
        {part}
      </span>
    ) : (
      <span key={`${part}-${index}`}>{part}</span>
    ),
  );
}

/** 只鎖數字、號碼與書名號書名；標點跟前一個字同一行，其餘自然換行。 */
export function TarotKeepWrap({ text }: { text: string }) {
  const parts = text.split(LOCKED);
  return (
    <>
      {parts.map((part, index) =>
        LOCKED_EXACT.test(part) ? (
          <span key={`${part}-${index}`} className="tarot-nowrap">
            {part}
          </span>
        ) : (
          <span key={`${part}-${index}`}>{renderNatural(part)}</span>
        ),
      )}
    </>
  );
}
