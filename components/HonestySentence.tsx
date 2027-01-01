/** 只負責誠實句換行與不溢出，不改句子本身。 */
export default function HonestySentence() {
  return (
    <span data-honesty-sentence="true" className="inline max-w-full [word-break:keep-all]">
      <span className="inline-block max-w-full [word-break:keep-all]">
        這段沒有古籍原典
        <span className="whitespace-nowrap" data-honesty-phrase="記載">記載，</span>
      </span>
      <wbr />
      <span className="inline-block max-w-full whitespace-nowrap" data-honesty-phrase="亂編">我不亂編。</span>
    </span>
  );
}
