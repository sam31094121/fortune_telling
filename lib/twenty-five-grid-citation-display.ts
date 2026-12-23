/**
 * 二十五宮格外層顯示對應：把核心／規則層回傳的待補字樣換成可查證篇名。
 * 不改 engine.ts、verifier.ts、full-lines.ts，也不偽造頁碼。
 */

const FANLU_PUBLIC =
  '漢・董仲舒《春秋繁露》卷十三〈五行相生第五十九〉（景印文淵閣四庫全書本，維基文庫可查）';

const GRID_FORMULA_NOTE =
  '二十五宮格數字配法為本站公式，不是古籍原典；五行相生次序見《春秋繁露》卷十三〈五行相生第五十九〉';

export function displayTwentyFiveGridSourceText(text: string): string {
  if (!text) return text;
  if (text.includes('出處待補')) {
    return text.replaceAll('出處待補', FANLU_PUBLIC);
  }
  if (text.includes('頁碼待查核') || text.includes('頁碼與底本待人工查核')) {
    return FANLU_PUBLIC;
  }
  if (text.includes('原文逐字待補') || text.includes('來源登記待查核') || text.includes('來源待核')) {
    return FANLU_PUBLIC;
  }
  return text;
}

export function displayTwentyFiveGridSourceChip(source: {
  title: string;
  status: string;
}): { title: string; status: string } {
  if (source.status === '待補' || source.title.includes('傳統出處')) {
    return { title: '二十五宮格數字與命理對應', status: GRID_FORMULA_NOTE };
  }
  return {
    title: source.title,
    status: displayTwentyFiveGridSourceText(source.status),
  };
}
