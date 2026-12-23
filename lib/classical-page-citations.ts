/**
 * 首頁十個命理／互動頁的古籍出處表。
 * 只列已核對過的書名、朝代／作者、卷／篇名、版本與公開文獻定位。
 * 不填頁碼、不手寫通過標記、不把現代技法寫成古代原典。
 */

export const CLASSICAL_PAGE_IDS = [
  'insight',
  'twenty-five-grid',
  'match',
  'red-luan-heartbeat',
  'nameology',
  'nameology-bazi',
  'number-fortune',
  'zodiac',
  'tarot',
  'music',
  'ziwei-bazi-shensha',
  'nine-grid',
  'bazi',
  'dual-chart',
] as const;

export type ClassicalPageId = (typeof CLASSICAL_PAGE_IDS)[number];

export type ClassicalCitationEntry = {
  id: string;
  title: string;
  eraAuthor: string;
  chapter: string;
  edition: string;
  locatorName: string;
  url: string;
  note?: string;
};

export type ClassicalPageCitation = {
  pageId: ClassicalPageId;
  route: string;
  heading: string;
  honesty?: string;
  entries: ClassicalCitationEntry[];
};

const ZHOUYI_XICI_SHANG: ClassicalCitationEntry = {
  id: 'zhouyi-xici-shang',
  title: '周易注疏',
  eraAuthor: '魏・王弼、晉・韓康伯注；唐・孔穎達疏',
  chapter: '卷十一〈繫辭上〉',
  edition: '景印文淵閣四庫全書本',
  locatorName: '維基文庫《周易注疏（四庫全書本）》卷十一',
  url: 'https://zh.wikisource.org/wiki/周易注疏_(四庫全書本)/卷11',
};

const ZHOUYI_XICI_XIA: ClassicalCitationEntry = {
  id: 'zhouyi-xici-xia',
  title: '周易注疏',
  eraAuthor: '魏・王弼、晉・韓康伯注；唐・孔穎達疏',
  chapter: '卷十二〈繫辭下〉',
  edition: '景印文淵閣四庫全書本',
  locatorName: '維基文庫《周易注疏（四庫全書本）》卷十二',
  url: 'https://zh.wikisource.org/wiki/周易注疏_(四庫全書本)/卷12',
};

const ZHOUYI_SHUOGUA: ClassicalCitationEntry = {
  id: 'zhouyi-shuogua',
  title: '周易注疏',
  eraAuthor: '魏・王弼、晉・韓康伯注；唐・孔穎達疏',
  chapter: '卷十三〈說卦〉',
  edition: '景印文淵閣四庫全書本',
  locatorName: '維基文庫《周易注疏（四庫全書本）》卷十三',
  url: 'https://zh.wikisource.org/wiki/周易注疏_(四庫全書本)/卷13',
};

const SANMING_TONGHUI: ClassicalCitationEntry = {
  id: 'sanming-tonghui',
  title: '三命通會',
  eraAuthor: '明・萬民英',
  chapter: '全書十二卷（四庫提要著錄）',
  edition: '景印文淵閣四庫全書本',
  locatorName: '維基文庫《三命通會（四庫全書本）》',
  url: 'https://zh.wikisource.org/wiki/三命通會_(四庫全書本)',
  note: '四庫提要已指出坊刻攙入明季內容，引用時以四庫全書本卷次為準。',
};

const XINGXUE_DACHENG: ClassicalCitationEntry = {
  id: 'xingxue-dacheng',
  title: '星學大成',
  eraAuthor: '明・萬民英',
  chapter: '全書（四庫著錄）',
  edition: '景印文淵閣四庫全書本',
  locatorName: '維基文庫《星學大成（四庫全書本）》',
  url: 'https://zh.wikisource.org/wiki/星學大成_(四庫全書本)',
};

const XINGXUE_HONGLUAN: ClassicalCitationEntry = {
  id: 'xingxue-hongluan',
  title: '星學大成',
  eraAuthor: '明・萬民英',
  chapter: '卷一〈論紅鸞天喜〉',
  edition: '景印文淵閣四庫全書本',
  locatorName: '維基文庫《星學大成（四庫全書本）》卷一',
  url: 'https://zh.wikisource.org/wiki/星學大成_(四庫全書本)/卷01',
};

const ZIWEI_QUANSHU: ClassicalCitationEntry = {
  id: 'ziwei-quanshu',
  title: '紫微斗數全書',
  eraAuthor: '題明・羅洪先（通行本題名；傳本系統不一）',
  chapter: '卷一至卷三',
  edition: '維基文庫公開錄文（通行本）',
  locatorName: '維基文庫《紫微斗數全書》',
  url: 'https://zh.wikisource.org/wiki/紫微斗數全書',
};

const ZIWEI_HONGLUAN: ClassicalCitationEntry = {
  id: 'ziwei-hongluan',
  title: '紫微斗數全書',
  eraAuthor: '題明・羅洪先（通行本題名；傳本系統不一）',
  chapter: '卷二〈安身命例〉安紅鸞天喜訣',
  edition: '維基文庫公開錄文（通行本）',
  locatorName: '維基文庫《紫微斗數全書》卷二',
  url: 'https://zh.wikisource.org/wiki/紫微斗數全書/卷二',
};

const SANMING_XIANCHI: ClassicalCitationEntry = {
  id: 'sanming-xianchi',
  title: '三命通會',
  eraAuthor: '明・萬民英',
  chapter: '卷二〈論咸池〉',
  edition: '景印文淵閣四庫全書本',
  locatorName: '維基文庫《三命通會（四庫全書本）》卷二',
  url: 'https://zh.wikisource.org/wiki/三命通會_(四庫全書本)/卷02',
};

const SANMING_NU: ClassicalCitationEntry = {
  id: 'sanming-nu',
  title: '三命通會',
  eraAuthor: '明・萬民英',
  chapter: '卷七〈論女命〉',
  edition: '景印文淵閣四庫全書本',
  locatorName: '維基文庫《三命通會（四庫全書本）》卷七',
  url: 'https://zh.wikisource.org/wiki/三命通會_(四庫全書本)/卷07',
  note: '此篇論女命夫星、子星與婚姻相關條目，屬合婚文獻可查段落，不是現代配對分數公式。',
};

const CHUNQIU_FANLU: ClassicalCitationEntry = {
  id: 'chunqiu-fanlu-wuxing',
  title: '春秋繁露',
  eraAuthor: '漢・董仲舒',
  chapter: '卷十三〈五行相生第五十九〉',
  edition: '景印文淵閣四庫全書本',
  locatorName: '維基文庫《春秋繁露（四庫全書本）》卷十三',
  url: 'https://zh.wikisource.org/wiki/春秋繁露_(四庫全書本)/卷13',
  note: '此篇只支持木生火、火生土、土生金、金生水、水生木的次序，不支持二十五宮格數字配五行。',
};

const MEIHUA_YISHU: ClassicalCitationEntry = {
  id: 'meihua-yishu',
  title: '梅花易數',
  eraAuthor: '舊題宋・邵雍（傳本；四庫列入術數類存目，未收入文淵閣全書正文）',
  chapter: '卷一〈年月日時起例〉〈卦以八除〉〈爻以六除〉',
  edition: '維基文庫公開錄文（通行傳本）',
  locatorName: '維基文庫《梅花易數》卷一',
  url: 'https://zh.wikisource.org/wiki/梅花易數/卷一',
  note: '《欽定四庫全書總目》術數類存目可見「梅花數」書名；公開可查全文以維基文庫通行傳本為準。',
};

const YUANHAI_ZIPING: ClassicalCitationEntry = {
  id: 'yuanhai-ziping',
  title: '淵海子平',
  eraAuthor: '傳統題宋・徐子平／徐大升傳本；維基文庫錄本題明・楊淙',
  chapter: '基礎、看命入式等通行篇章',
  edition: '維基文庫公開錄文（通行本）',
  locatorName: '維基文庫《淵海子平》',
  url: 'https://zh.wikisource.org/wiki/淵海子平',
  note: '作者與版本系統不一，此處只標可查證公開錄文，不偽稱單一宋刻原本。',
};

const DITIAN_SUI: ClassicalCitationEntry = {
  id: 'ditian-sui',
  title: '滴天髓',
  eraAuthor: '通行本題劉基；清・任鐵樵《滴天髓闡微》為後世註本',
  chapter: '通天論等通行篇章',
  edition: '維基文庫《滴天髓》公開錄文；任鐵樵註本另為闡微系統',
  locatorName: '維基文庫《滴天髓》',
  url: 'https://zh.wikisource.org/wiki/滴天髓',
  note: '公開頁題劉基。任鐵樵註本是清代闡微系統，與維基文庫此頁不是同一部書，不混稱為同一版本。',
};

const LIJI_YUEJI: ClassicalCitationEntry = {
  id: 'liji-yueji',
  title: '禮記',
  eraAuthor: '漢儒所傳《禮記》',
  chapter: '〈樂記〉（宮為君、商為臣、角為民、徵為事、羽為物）',
  edition: '維基文庫公開錄文',
  locatorName: '維基文庫《禮記／樂記》',
  url: 'https://zh.wikisource.org/wiki/禮記/樂記',
};

const NEIJING_JINKUI: ClassicalCitationEntry = {
  id: 'neijing-jinkui',
  title: '黃帝內經・素問',
  eraAuthor: '舊題黃帝、岐伯問答',
  chapter: '素問第一卷〈金匱真言論篇第四〉（五方配五音：角、徵、宮、商、羽）',
  edition: '維基文庫公開錄文；另可對讀四部叢刊本《重廣補注黃帝內經素問》卷第一',
  locatorName: '維基文庫《黃帝內經／素問第一卷》',
  url: 'https://zh.wikisource.org/wiki/黃帝內經/素問第一卷',
};

const NEIJING_YINYANG: ClassicalCitationEntry = {
  id: 'neijing-yinyang',
  title: '黃帝內經・素問',
  eraAuthor: '舊題黃帝、岐伯問答',
  chapter: '素問第二卷〈陰陽應象大論篇第五〉（在音為角、徵、宮、商、羽）',
  edition: '維基文庫公開錄文；另可對讀四部叢刊本《重廣補注黃帝內經素問》卷第二',
  locatorName: '維基文庫《黃帝內經／素問第二卷》',
  url: 'https://zh.wikisource.org/wiki/黃帝內經/素問第二卷',
};

const HANSHU_LULI: ClassicalCitationEntry = {
  id: 'hanshu-luli',
  title: '漢書',
  eraAuthor: '漢・班固',
  chapter: '卷二十一〈律曆志第一〉（五聲：宮、商、角、徵、羽）',
  edition: '維基文庫公開錄文',
  locatorName: '維基文庫《漢書／卷二十一》',
  url: 'https://zh.wikisource.org/wiki/漢書/卷021',
};

const TETRABIBLOS: ClassicalCitationEntry = {
  id: 'ptolemy-tetrabiblos',
  title: 'Tetrabiblos（《四書》）',
  eraAuthor: 'Claudius Ptolemy（托勒密），2nd century CE',
  chapter: 'Book I（行星、宮位與相位等古典占星綱領）',
  edition: 'Loeb Classical Library, F. E. Robbins English translation, Harvard University Press, 1940',
  locatorName: 'LacusCurtius 公開英譯（Robbins／Loeb 1940）',
  url: 'https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Ptolemy/Tetrabiblos/',
  note: '此為西方古典占星原典，不是中國古籍。',
};

const WAITE_PKT: ClassicalCitationEntry = {
  id: 'waite-pictorial-key',
  title: 'The Pictorial Key to the Tarot（《塔羅牌圖解之鑰》）',
  eraAuthor: 'Arthur Edward Waite（亞瑟・愛德華・偉特）',
  chapter: '全書（含 Greater and Lesser Arcana 解說）',
  edition: 'William Rider & Son, London, 1910–1911',
  locatorName: 'Internet Archive 公開掃描；Sacred Texts 公開錄文',
  url: 'https://archive.org/details/pictorialkeytota00arth',
  note: '此為二十世紀初偉特系塔羅文獻，不是古代中國原典。',
};

const MARTEAU_MARSEILLE: ClassicalCitationEntry = {
  id: 'marteau-marseille',
  title: 'Le Tarot de Marseille',
  eraAuthor: 'Paul Marteau；十八世紀法國傳統以 Nicolas Conver 馬賽傳本為代表',
  chapter: '1949 年專書；牌圖沿馬賽傳統木刻系統',
  edition: 'Arts et Métiers Graphiques, Paris, 1949；Grimaud 1930 年起印行之 Ancien Tarot de Marseille',
  locatorName: '法國國家圖書館／CCFr 書目：Le tarot de Marseille, Paul Marteau, 1949',
  url: 'https://ccfr.bnf.fr/portailccfr/ark:/16871/00110484827',
  note: '馬賽塔羅是近代歐洲紙牌傳統，不是中國古籍。',
};

export const CLASSICAL_PAGE_CITATIONS: Record<ClassicalPageId, ClassicalPageCitation> = {
  insight: {
    pageId: 'insight',
    route: '/insight',
    heading: '易經紫微斗數',
    entries: [ZIWEI_QUANSHU, ZHOUYI_XICI_SHANG, ZHOUYI_SHUOGUA],
  },
  'twenty-five-grid': {
    pageId: 'twenty-five-grid',
    route: '/twenty-five-grid',
    heading: '天地人二十五宮格',
    honesty: '二十五宮格數字拆法是本站公式，不是古籍原典。下列只列出畫面上會用到的五行相生次序與易經象數可查文獻。',
    entries: [CHUNQIU_FANLU, ZHOUYI_XICI_SHANG, ZHOUYI_SHUOGUA],
  },
  match: {
    pageId: 'match',
    route: '/match',
    heading: '易經靈魂配對',
    entries: [SANMING_TONGHUI, XINGXUE_DACHENG, ZIWEI_QUANSHU, ZHOUYI_XICI_SHANG, ZHOUYI_SHUOGUA],
  },
  'red-luan-heartbeat': {
    pageId: 'red-luan-heartbeat',
    route: '/red-luan-heartbeat',
    heading: '桃花紅鸞心動',
    entries: [XINGXUE_HONGLUAN, SANMING_XIANCHI, SANMING_NU, ZIWEI_HONGLUAN],
  },
  nameology: {
    pageId: 'nameology',
    route: '/nameology',
    heading: '易經姓名學',
    honesty: '五格剖象法為二十世紀初熊崎健翁所創現代體系，不是古代原典。下列只列易經繫辭、說卦象數可查文獻。',
    entries: [ZHOUYI_XICI_SHANG, ZHOUYI_XICI_XIA, ZHOUYI_SHUOGUA],
  },
  'nameology-bazi': {
    pageId: 'nameology-bazi',
    route: '/nameology?mode=bazi',
    heading: '八字姓名學',
    honesty: '姓名筆畫與五格仍屬現代姓名學操作；八字五行喜忌對讀下列子平文獻。',
    entries: [YUANHAI_ZIPING, SANMING_TONGHUI, DITIAN_SUI],
  },
  'number-fortune': {
    pageId: 'number-fortune',
    route: '/number-fortune',
    heading: '數字論好壞',
    honesty: '本頁數字評分是本站規則，不是把電話或車牌直接寫成古籍斷語。下列只列以數起卦與易經象數可查文獻。',
    entries: [MEIHUA_YISHU, ZHOUYI_XICI_SHANG],
  },
  zodiac: {
    pageId: 'zodiac',
    route: '/zodiac',
    heading: '易經西洋星座',
    entries: [TETRABIBLOS, ZHOUYI_XICI_SHANG, ZHOUYI_SHUOGUA],
  },
  tarot: {
    pageId: 'tarot',
    route: '/tarot',
    heading: '古老塔羅牌',
    honesty: '塔羅是歐洲紙牌與近代解說系統，不是中國古代原典。',
    entries: [WAITE_PKT, MARTEAU_MARSEILLE],
  },
  music: {
    pageId: 'music',
    route: '/music',
    heading: '易經聲音歌曲',
    entries: [LIJI_YUEJI, NEIJING_JINKUI, NEIJING_YINYANG, HANSHU_LULI],
  },
  // 2026-12-23：紫微八字神煞獨立頁與三張舊頁，只重用上方已核對的條目，不新增未核對來源。
  'ziwei-bazi-shensha': {
    pageId: 'ziwei-bazi-shensha',
    route: '/ziwei-bazi-shensha',
    heading: '紫微八字神煞',
    entries: [SANMING_TONGHUI, ZIWEI_QUANSHU, YUANHAI_ZIPING, XINGXUE_DACHENG, DITIAN_SUI],
  },
  'nine-grid': {
    pageId: 'nine-grid',
    route: '/nine-grid',
    heading: '九宮格靈動數字',
    honesty: '西元生日填入 3×3 九宮格與靈動連線為現代操作，不是古代原典；下列只列已核對之《周易注疏》〈繫辭上〉〈說卦〉象數框架。',
    entries: [ZHOUYI_XICI_SHANG, ZHOUYI_SHUOGUA],
  },
  bazi: {
    pageId: 'bazi',
    route: '/bazi',
    heading: '易經八字',
    entries: [SANMING_TONGHUI, YUANHAI_ZIPING, DITIAN_SUI],
  },
  'dual-chart': {
    pageId: 'dual-chart',
    route: '/dual-chart',
    heading: '八字紫微神煞',
    entries: [SANMING_TONGHUI, XINGXUE_DACHENG, ZIWEI_QUANSHU, ZHOUYI_XICI_SHANG],
  },
};

export function classicalCitationFor(pageId: ClassicalPageId): ClassicalPageCitation {
  return CLASSICAL_PAGE_CITATIONS[pageId];
}

export function resolveNameologyCitationId(mode: string | null | undefined): ClassicalPageId {
  return mode === 'bazi' ? 'nameology-bazi' : 'nameology';
}
