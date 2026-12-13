/**
 * 二十五宮格畫面色階（修圖技能 56：多階白、多階墨，每階相差 2–4 階，主色相不變；最暗不低於 #0b0e1a；不用純白）。
 * 只影響外觀；五行的位置、數字與公式完全不受影響。固定五色名稱與 V1 基準色見 engine.ts 的 ELEMENT_COLORS。
 */
import type { Element } from './engine';

/** 墨：墨 → 墨靛 → 煙墨（每階 +3） */
export const INK_RAMP = ['#0e1222', '#111525', '#141828', '#171b2b'] as const;
/** 白：月白瓷 → 珍珠 → 象牙（每階 −3；L* 約 90，低於 95） */
export const PORCELAIN_RAMP = ['#e9e6de', '#e6e3db', '#e3e0d8', '#e0dbcf'] as const;

/** 五行色階：deep（暗面）→ base（主色，仍是綠／紅／土黃／銀灰／藍）→ lift（受光面）；text 為格內數字色（多階白的一階） */
export const ELEMENT_TONES: Record<Element, { deep: string; base: string; lift: string; text: string }> = {
  木: { deep: '#1f5a3a', base: '#2c8053', lift: '#3a9363', text: '#dfece2' },
  火: { deep: '#7f2a20', base: '#ad3e2e', lift: '#c0503d', text: '#ede0da' },
  土: { deep: '#76561d', base: '#a77c2d', lift: '#bb8f3d', text: '#ece4d0' },
  金: { deep: '#5c6370', base: '#848c9a', lift: '#98a0ad', text: '#e6e7e9' },
  水: { deep: '#1f4675', base: '#2d629f', lift: '#3c74b1', text: '#dde5ef' },
};

/** 固定種子抖動紋理（feTurbulence seed=7），透明度 1.2%，用來消除長漸層色帶；內嵌 SVG，非外部素材 */
export const DITHER_URL = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.92 0 0 0 0 0.9 0 0 0 0 0.86 0 0 0 1 0'/></filter><rect width='160' height='160' filter='url(%23n)'/></svg>\")";
