# 五行高端配色・字體與框架視覺規範

- 適用範圍：命理相關頁面，特別是 **易經八卦卡** 與 **神獸對戰卡**
- 風格定位：暗底、高端、東方玄學；兼顧手機 390px 可讀性與 WCAG 2.1 對比
- 文件性質：**設計規範（提案）**。本文件與示意圖為新增檔案，**未修改任何現有程式碼、樣式檔或設定檔**；正式套用前須經用戶核准。
- 示意圖：`reports/wuxing-preview.html`（原始檔）、`reports/wuxing-preview.png`（1280px 寬、2 倍解析度）
- 產出日期：2026-12-10（台北時間）

---

## 0. 與現有專案的銜接（只讀盤點結果）

| 項目 | 現況 | 本規範的做法 |
|---|---|---|
| 全站底色 | `app/globals.css`：`--bg-main: #050612`；`app/layout.tsx`：`themeColor: #08070d` | 直接沿用 `#050612` 作為黑曜底，不另起新底色 |
| 全站文字 | `--text-main: #f5f0e1`（宣紙白）、`--text-sub: #a89ebd`、`--text-muted: #6e6587` | 主文字沿用宣紙白；次要文字改用較亮的 `#B9B1C4`，註解用 `#948CA6`（兩者在卡片底上都 ≥ 5.7:1） |
| 金色 | `--earth-gold: #bca165`、`--earth-bronze: #80622a` | 沿用為「全站品牌金」分隔線與太極點綴，和五行金（銀鋼色）區分 |
| 無襯線 | `--font-sans: "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", …` | 內文沿用 |
| 襯線 | `--font-serif: "Songti TC", "PMingLiU", "MingLiU", …`；`.ghost-reply-*` 已用 `"Noto Serif TC", "Songti TC", "PMingLiU"` | 標題沿用 Noto Serif TC 系 |
| 楷書 | `components/iching/DaishiCoin.module.css`：`'DFKai-SB', 'KaiTi', 'STKaiti', 'BiauKai'` | 關鍵牌名／卦名點綴沿用楷書 |
| 易經銅錢 | 古銅 `#a99c80`～`#d5cbb6`、墨石 `#141713`～`#242722`、銀白 `#e6e9e1` | 五行金屬的銀鋼色與之同調 |

> 系統已安裝字型（MSI）：Microsoft JhengHei、PMingLiU／MingLiU、DFKai-SB（kaiu.ttf）、STKaiti、Noto Sans TC、Noto Serif TC。

---

## 1. 底色與中性文字色（所有卡片共用的層級基礎）

| Token | Hex | 用途 | 對比（對卡片底 #11141F） |
|---|---|---|---|
| `--wx-bg-obsidian` | `#050612` | 頁面最底（沿用全站 `--bg-main`） | — |
| `--wx-surface` | `#0B0D18` | 區塊／面板底 | — |
| `--wx-card` | `#11141F` | 卡片底 | — |
| `--wx-card-raised` | `#171B2A` | 卡片內的子面板（經注框、數值列） | — |
| `--wx-text-parchment` | `#F5F0E1` | 主文字、卦辭、經注正文（沿用 `--text-main`） | 16.12:1 |
| `--wx-text-sub` | `#B9B1C4` | 次要文字、說明 | 8.87:1 |
| `--wx-text-meta` | `#948CA6` | 註解、來源標註、時間戳 | 5.74:1 |
| `--wx-brand-gold` | `#BCA165` | 全站品牌金：細分隔線、太極點（沿用 `--earth-gold`） | 7.37:1 |

原則：**卡片底永遠是深色中性**，五行只透過「框線、內描邊、3%–8% 氣氛底光、標題色」進入畫面，不整片染色，避免五張卡並排時互相搶色。

---

## 2. 五行配色三階表

| 五行 | 意象 | 主色 Primary | 輔色 Secondary | 文字色 Text |
|---|---|---|---|---|
| **金** Metal | 髮絲銀 brushed silver／槍灰 gunmetal | `#C3CCD6` 髮絲銀 | `#6E7C8A` 槍灰 | `#E6EBF0` 霜白 |
| **木** Wood | 翠玉 jade green／深青 deep teal | `#3FA47C` 翠玉 | `#1E5A4C` 深青 | `#B9E5D1` 嫩玉 |
| **水** Water | 琉璃藍／墨藍 | `#5B8FD6` 琉璃藍 | `#2A4677` 墨藍 | `#C9DCF6` 月藍 |
| **火** Fire | 朱砂／琥珀紅 | `#DC5A42` 朱砂 | `#8A3226` 深朱 | `#F7CCBB` 暖霞 |
| **土** Earth | 琥珀／陶土 | `#CC9A4E` 琥珀 | `#8A6636` 陶土 | `#F2DDB0` 麥金 |

### 2.1 三階用途

| 階 | 用途 |
|---|---|
| 主色 Primary | 外框線（1px）、標題分隔線、元素徽章邊框、hover 光暈、重點數字 |
| 輔色 Secondary | 漸層框線的暗端、內描邊、按壓（active）態、徽章內底、深層陰影 |
| 文字色 Text | 該元素卡片的標題、卦名／獸名、屬性文字；內文仍以宣紙白為主 |

### 2.2 WCAG 對比（實算值）

| 五行 | 主色／頁底 #050612 | 主色／卡片 #11141F | 文字色／卡片 #11141F | 文字色／輔色底 | 主色底上放深墨字 #050612 |
|---|---|---|---|---|---|
| 金 | 12.42:1 | 11.30:1 | 15.31:1 | 3.56:1（霜白／槍灰） | 12.42:1 |
| 木 | 6.54:1 | 5.96:1 | 13.28:1 | 5.79:1（嫩玉／深青） | 6.54:1 |
| 水 | 6.09:1 | 5.55:1 | 13.16:1 | 6.72:1（月藍／墨藍） | 6.09:1 |
| 火 | 5.36:1 | 4.88:1 | 12.51:1 | 5.58:1（暖霞／深朱） | 5.36:1 |
| 土 | 7.97:1 | 7.26:1 | 13.77:1 | 3.90:1（麥金／陶土） | 7.97:1 |

判讀：
- 五個**主色**在頁底與卡片底都 ≥ 4.5:1 → 可作小字、圖示、框線。
- 五個**文字色**在卡片底都 ≥ 12:1 → 標題清晰。
- 木、水、火的**輔色**對卡片底只有約 2:1，屬「深層結構色」：**只能當內陰影、漸層暗端、徽章底**，不可單獨當細框線或文字色。
- 金、土的輔色底上放同系文字色只有 3.56:1／3.90:1 → **徽章若以輔色為底，文字改用宣紙白 `#F5F0E1` 或深墨 `#050612`**；或徽章底改用主色、字用深墨（全部 ≥ 5.3:1）。
- 宣紙白 `#F5F0E1` 放在品牌金 `#BCA165` 上只有 2.19:1 → 金色按鈕一律用深墨字。

---

## 3. 字體搭配建議

| 層級 | 字型堆疊 | 字重 | 字距 | 行高 | 手機 390px 字級 | 適用場景 |
|---|---|---|---|---|---|---|
| **標題 Title** | `"Noto Serif TC", "Songti TC", "PMingLiU", "MingLiU", serif` | 700（卡片標題）／900（頁面主標） | 0.12em～0.18em | 1.25～1.35 | 20～26px | 卡片標題、卦名標題、區塊標題 |
| **關鍵牌名點綴** | `"DFKai-SB", "STKaiti", "KaiTi", "BiauKai", serif` | 400（楷書本身厚重） | 0.06em～0.10em | 1.2 | 28～40px | 卦名（天水訟）、獸名（白虎）、元素大字（金木水火土） |
| **內文 Body** | `"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif` | 400 | 0.02em | 1.75～1.85 | 15～16px（不小於 14px） | 卦辭、經注、技能說明等手機長文 |
| **經注原文（可選）** | 同標題襯線：`"Noto Serif TC", "Songti TC", "PMingLiU", serif` | 500 | 0.04em | 1.9 | 16～17px | 古籍原文段落，營造刻本感；僅在段落不長時使用 |
| **註解／數據標籤 Caption / Meta** | 數據：`ui-monospace, "Cascadia Mono", Consolas, "Noto Sans TC", monospace`；標籤：內文無襯線 | 500 | 0.08em～0.14em（全大寫英文可到 0.2em） | 1.4 | 11～12px（不小於 11px） | 來源標註、版本、屬性標籤、冷卻、數值 |

細節：
1. 標題字距加大是東方高端感的關鍵，但 390px 上四字標題字距不要超過 0.2em，避免換行。
2. 楷書只用於「名詞」（卦名、獸名、元素字），不用於長句，避免筆畫細處在手機上糊掉。
3. 內文不使用純白 `#FFFFFF`，用宣紙白 `#F5F0E1`，降低暗底眩光。
4. 註解色 `#948CA6` 在卡片底 5.74:1，達 AA 小字標準；不要再降低透明度。
5. 尊重客戶自選字體大小（`lib/text-size.ts` 的 `data-text-size`）：字級用 `rem`，不用 `px` 寫死。

---

## 4. 框架（Border / Card / Panel）五行運用

### 4.1 五層結構（所有框共用）

由外而內：

1. **外框線**：1px，以主色→輔色→主色的 135° 漸層做「金屬邊」效果（金框最明顯，呈髮絲銀拉絲）。
2. **內描邊（inset highlight）**：距外框 4px 的 1px 線，顏色為主色 35% 透明；頂邊另加一條 1px 白色 8% 的高光，做出玻璃／金屬內緣。
3. **氣氛底光**：卡片頂部中央一個橢圓徑向漸層，主色 3%～8% 透明度，向下淡出；不得超過 8%，以免影響文字對比。
4. **標題分隔線**：標題下方 1px 漸層線，中央主色、兩端透明；中央可放一顆 4px 菱形點（主色）。
5. **互動態**：
   - hover：外框主色亮度 +8%，外發光 `0 0 0 1px 主色 60%`、`0 12px 32px 主色 18%`。
   - active／選取：外框改為主色實線 1.5px，內描邊改輔色 60%，卡片輕微下沉 `translateY(1px)`。
   - focus-visible：2px 主色外框、offset 3px（鍵盤可及）。
   - `prefers-reduced-motion`：取消過渡動畫。

圓角：卡片 18px、子面板 12px、徽章 999px（膠囊）。手機 390px 卡片外距 12px、內距 16px。

### 4.2 五框差異

| 框 | 外框漸層 | 內描邊 | 氣氛底光 | 特色 |
|---|---|---|---|---|
| 金框 | `#F2F5F8 → #C3CCD6 → #6E7C8A → #C3CCD6` | 霜白 30% | 髮絲銀 5% | 細密斜向拉絲紋（repeating-linear-gradient，2% 透明） |
| 木框 | `#6FC7A2 → #3FA47C → #1E5A4C → #3FA47C` | 嫩玉 30% | 翠玉 6% | 內描邊四角加小葉形角飾（可選） |
| 水框 | `#8FB6EA → #5B8FD6 → #2A4677 → #5B8FD6` | 月藍 30% | 琉璃藍 7% | 底部一道水平波紋高光（可選） |
| 火框 | `#F08A6E → #DC5A42 → #8A3226 → #DC5A42` | 暖霞 30% | 朱砂 7% | 頂部微暖光，hover 時外發光偏琥珀 |
| 土框 | `#E3BE7C → #CC9A4E → #8A6636 → #CC9A4E` | 麥金 30% | 琥珀 6% | 與全站品牌金 `#BCA165` 同調，最穩重 |

### 4.3 易經八卦卡套用規範

| 面板 | 建議框 | 理由 |
|---|---|---|
| 本卦 | **金框** | 本卦為主體，銀鋼金屬邊呼應銅錢的古銅與銀白，最穩重 |
| 變卦 | **水框** | 變卦由動而變，水象徵流動變化；和本卦金框形成冷暖對比但不搶主體 |
| 動爻標示 | 爻線用 **火・朱砂 `#DC5A42`** | 動爻是「變」的起點，只用在爻線本身，不改框 |
| 經注面板 | **土框**（子面板，內嵌於結果區） | 陶土琥珀近似古籍紙色，襯線經注有刻本感 |
| 六次擲幣紀錄／來源連結 | 中性框（無五行色），註解色 `#948CA6` | 來源資訊要「安靜、可信」，不加氣氛色 |

限制：本規範只涉及顏色與字體，**不涉及卦象內容、取辭規則、經注文字**；任何易經內容仍依既有來源規範。

### 4.4 神獸對戰卡套用規範

| 框 | 神獸 | 主色 | 輔色 | 文字色 |
|---|---|---|---|---|
| 金框 | 金・白虎 | `#C3CCD6` | `#6E7C8A` | `#E6EBF0` |
| 木框 | 木・青龍 | `#3FA47C` | `#1E5A4C` | `#B9E5D1` |
| 水框 | 水・玄武 | `#5B8FD6` | `#2A4677` | `#C9DCF6` |
| 火框 | 火・朱雀 | `#DC5A42` | `#8A3226` | `#F7CCBB` |
| 土框 | 土・中宮／麒麟 | `#CC9A4E` | `#8A6636` | `#F2DDB0` |

限制：本規範**只定義卡框、字色與標籤色**，不改神獸卡圖、卡面數值、玩法、傷害、冷卻；`BeastCardTile.tsx` 屬鎖定範圍，不在本提案內修改。實際套用須另行報准。

---

## 5. CSS Variables 範例（僅供參考，未寫入任何現有樣式檔）

```css
:root {
  /* 底色與中性文字（沿用全站） */
  --wx-bg-obsidian: #050612;
  --wx-surface: #0B0D18;
  --wx-card: #11141F;
  --wx-card-raised: #171B2A;
  --wx-text-parchment: #F5F0E1;
  --wx-text-sub: #B9B1C4;
  --wx-text-meta: #948CA6;
  --wx-brand-gold: #BCA165;

  /* 金 */
  --wx-metal-primary: #C3CCD6;
  --wx-metal-secondary: #6E7C8A;
  --wx-metal-text: #E6EBF0;
  /* 木 */
  --wx-wood-primary: #3FA47C;
  --wx-wood-secondary: #1E5A4C;
  --wx-wood-text: #B9E5D1;
  /* 水 */
  --wx-water-primary: #5B8FD6;
  --wx-water-secondary: #2A4677;
  --wx-water-text: #C9DCF6;
  /* 火 */
  --wx-fire-primary: #DC5A42;
  --wx-fire-secondary: #8A3226;
  --wx-fire-text: #F7CCBB;
  /* 土 */
  --wx-earth-primary: #CC9A4E;
  --wx-earth-secondary: #8A6636;
  --wx-earth-text: #F2DDB0;

  /* 字型 */
  --wx-font-title: "Noto Serif TC", "Songti TC", "PMingLiU", "MingLiU", serif;
  --wx-font-brush: "DFKai-SB", "STKaiti", "KaiTi", "BiauKai", serif;
  --wx-font-body: "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif;
  --wx-font-meta: ui-monospace, "Cascadia Mono", Consolas, "Noto Sans TC", monospace;
}

/* 元素切換：在卡片上加 data-element="metal|wood|water|fire|earth" */
[data-element="metal"] { --wx-primary: var(--wx-metal-primary); --wx-secondary: var(--wx-metal-secondary); --wx-text: var(--wx-metal-text); }
[data-element="wood"]  { --wx-primary: var(--wx-wood-primary);  --wx-secondary: var(--wx-wood-secondary);  --wx-text: var(--wx-wood-text); }
[data-element="water"] { --wx-primary: var(--wx-water-primary); --wx-secondary: var(--wx-water-secondary); --wx-text: var(--wx-water-text); }
[data-element="fire"]  { --wx-primary: var(--wx-fire-primary);  --wx-secondary: var(--wx-fire-secondary);  --wx-text: var(--wx-fire-text); }
[data-element="earth"] { --wx-primary: var(--wx-earth-primary); --wx-secondary: var(--wx-earth-secondary); --wx-text: var(--wx-earth-text); }

/* 五行框 */
.wx-frame {
  position: relative;
  border-radius: 18px;
  padding: 16px;
  color: var(--wx-text-parchment);
  background:
    radial-gradient(120% 70% at 50% -10%, color-mix(in srgb, var(--wx-primary) 7%, transparent), transparent 62%),
    var(--wx-card);
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45);
}
/* 外框線：1px 漸層金屬邊 */
.wx-frame::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1px;
  background: linear-gradient(135deg,
    color-mix(in srgb, var(--wx-primary) 70%, white) 0%,
    var(--wx-primary) 28%,
    var(--wx-secondary) 62%,
    var(--wx-primary) 100%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
          mask-composite: exclude;
  pointer-events: none;
}
/* 內描邊 */
.wx-frame::after {
  content: "";
  position: absolute;
  inset: 4px;
  border-radius: 14px;
  border: 1px solid color-mix(in srgb, var(--wx-primary) 35%, transparent);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
  pointer-events: none;
}
/* 標題分隔線 */
.wx-divider {
  height: 1px;
  border: 0;
  background: linear-gradient(90deg, transparent, var(--wx-primary), transparent);
  opacity: 0.8;
}
/* 互動 */
.wx-frame { transition: box-shadow 180ms ease, transform 180ms ease; }
.wx-frame:hover {
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--wx-primary) 60%, transparent),
    0 12px 32px color-mix(in srgb, var(--wx-primary) 18%, transparent),
    0 18px 40px rgba(0, 0, 0, 0.45);
}
.wx-frame:active { transform: translateY(1px); }
.wx-frame:focus-visible { outline: 2px solid var(--wx-primary); outline-offset: 3px; }
@media (prefers-reduced-motion: reduce) { .wx-frame { transition: none; } }

/* 字體層級 */
.wx-title   { font-family: var(--wx-font-title); font-weight: 700; letter-spacing: 0.14em; line-height: 1.3; color: var(--wx-text); }
.wx-name    { font-family: var(--wx-font-brush); font-weight: 400; letter-spacing: 0.08em; line-height: 1.2; color: var(--wx-text); }
.wx-body    { font-family: var(--wx-font-body);  font-weight: 400; letter-spacing: 0.02em; line-height: 1.8; color: var(--wx-text-parchment); }
.wx-caption { font-family: var(--wx-font-meta);  font-weight: 500; letter-spacing: 0.1em;  line-height: 1.4; color: var(--wx-text-meta); font-size: 0.75rem; }
```

---

## 6. 使用守則（摘要）

1. 一張卡只用一個五行主色；同畫面最多兩個五行色並置（例如易經本卦金框＋變卦水框）。
2. 內文一律宣紙白；五行文字色只給標題、名稱、屬性標籤。
3. 輔色不當文字色、不當單獨細框線。
4. 氣氛底光 ≤ 8%。
5. 金色底上用深墨字，不用白字。
6. 本規範為設計提案；套用到任何現有元件前須經用戶核准，鎖定範圍（紫微、阿修羅、BeastCardTile、卡片數值玩法等）不在此提案內。
