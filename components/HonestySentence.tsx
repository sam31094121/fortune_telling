'use client';

/** 誠實句換行與不溢出。繁中維持原句；簡中只換字形；英日韓在沒有原典時顯示同一句的對應語言。 */
import { useInterfaceLanguage } from '@/components/InterfaceLanguage';

const HONESTY = {
  'zh-Hant': null,
  'zh-Hans': null,
  en: "There is no classical source for this passage, so I won't make one up.",
  ja: 'この段には古籍の原典の記載がないので、私は作りません。',
  ko: '이 대목에는 고전의 원전 기록이 없어서, 제가 지어내지 않습니다.',
} as const;

export default function HonestySentence() {
  const { language } = useInterfaceLanguage();
  const translated = HONESTY[language];
  if (translated) {
    return (
      <span data-honesty-sentence="true" className="inline max-w-full" lang={language === 'en' ? 'en' : language}>
        {translated}
      </span>
    );
  }
  if (language === 'zh-Hans') {
    return (
      <span data-honesty-sentence="true" className="inline max-w-full [word-break:keep-all]" lang="zh-Hans">
        <span className="inline-block max-w-full [word-break:keep-all]">
          这段没有古籍原典
          <span className="whitespace-nowrap" data-honesty-phrase="记载">记载，</span>
        </span>
        <wbr />
        <span className="inline-block max-w-full whitespace-nowrap" data-honesty-phrase="乱编">我不乱编。</span>
      </span>
    );
  }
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
