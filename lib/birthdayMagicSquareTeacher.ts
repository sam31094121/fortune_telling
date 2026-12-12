/**
 * 生日數字方陣：老師解讀數字意境（固定三層，離線可用）。
 * 數字一律由 generateBirthdayMagicSquare 的實際結果傳入；這裡只讀不改。
 * 文字是象徵性故事，不是命運預測；不產生任何吉凶分數。
 * 句子與數字分段回傳（text 段為固定中文，可被顯示層字典翻譯；number 段原樣顯示）。
 */
import { assertVerifiedMagicSquare, type MagicSquareResult } from './birthdayMagicSquare';

export type TeacherSegment = { text: string } | { number: number };
export type TeacherParagraph = TeacherSegment[];
export type TeacherChip = { label: string; number: number };
export type TeacherLayer = { id: 'math' | 'imagery' | 'reflection'; title: string; chips?: TeacherChip[]; paragraphs: TeacherParagraph[] };

const t = (text: string): TeacherSegment => ({ text });
const n = (number: number): TeacherSegment => ({ number });

export function buildMagicSquareTeacherReading(result: MagicSquareResult): TeacherLayer[] {
  // 驗證閘門：未通過驗證就拋出 BIRTHDAY_MAGIC_SQUARE_VERIFICATION_FAILED，不產生任何解讀。
  assertVerifiedMagicSquare(result);
  const [a, b, c, d] = result.matrix[0];
  const flat = result.matrix.flat();
  const max = Math.max(...flat);
  const min = Math.min(...flat);
  const hasNegative = flat.some(value => value < 0);
  const hasZero = flat.some(value => value === 0);
  const repeated = new Set(flat.filter((value, index) => flat.indexOf(value) !== index)).size > 0;

  const math: TeacherParagraph[] = [
    [t('每一條橫列、直行、對角線和每個 2×2 區塊，都剛好各用到這四個基礎數一次，只是各自加減了一點；加上的和減掉的正好抵消。')],
    [t('所以每一組加起來都等於'), n(result.magicSum)],
    result.verified
      ? [t('這次逐組實算，14 組加總全部相同。')]
      : [t('這次實算有加總不一致，請不要採用這張方陣。')],
  ];

  const imagery: TeacherParagraph[] = [
    [t('最大的數是'), n(max), t('最小的數是'), n(min)],
    [t('大小差很多的數字，被排列在同一張格子裡，橫著、直著、斜著看，最後都回到同一個總和——這是平衡。')],
    [t('每一格都對應著你生日裡的一個基礎數，像四位老朋友換了位置，仍彼此照應——這是對應與規律。')],
  ];
  if (hasNegative || hasZero) {
    imagery.push([t('方陣裡出現了零或負數，照實保留；有退一步的格子，也有往前一步的格子，組合起來仍然一致。')]);
  }
  if (repeated) {
    imagery.push([t('有些數字重複出現，代表同樣的力量在不同位置被用了不只一次。')]);
  }

  const reflection: TeacherParagraph[] = [
    [t('同樣的數字，透過不同排列，仍能形成一致的結果。')],
    [t('這可以作為一種提醒：人生的選擇不只有一條路，不同方法也可能走向共同目標。')],
    [t('以上是幫助理解數字的象徵故事，不是預測命運。')],
  ];

  return [
    {
      id: 'math',
      title: '第一層・數學事實',
      chips: [{ label: '日', number: a }, { label: '月', number: b }, { label: '年份前兩碼減一', number: c }, { label: '年份後兩碼', number: d }],
      paragraphs: math,
    },
    { id: 'imagery', title: '第二層・數字意境', paragraphs: imagery },
    { id: 'reflection', title: '第三層・個人反思', paragraphs: reflection },
  ];
}