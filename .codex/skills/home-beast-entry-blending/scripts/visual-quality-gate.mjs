#!/usr/bin/env node
// 修圖技能檔案第三版｜外觀質感與主體造型正確性硬阻斷驗收腳本（visual-quality-gate）
// 用法：
//   node .codex/skills/home-beast-entry-blending/scripts/visual-quality-gate.mjs <圖片.png|webp|jpg> [--subject taiji]
//   node .codex/skills/home-beast-entry-blending/scripts/visual-quality-gate.mjs --self-test
// 任一硬阻斷項目不過 → 輸出中文 CRITICAL FAIL / BLOCKED 並以非 0 結束（禁止交件）。
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, '..', '..', '..', '..');
// 永久規定：綠燈基準優先使用專案內使用者自己的真實太極圖
const GREEN_BASELINE = path.join(PROJECT_ROOT, 'public', 'taiji.png');

function loadSharp() {
  const req = createRequire(path.join(PROJECT_ROOT, 'package.json'));
  try { return req('sharp'); } catch (e) {
    try { return createRequire(import.meta.url)('sharp'); } catch (e2) {
      console.error('無法載入 sharp（請在專案根目錄先安裝依賴）：' + e.message);
      process.exit(2);
    }
  }
}
const sharp = loadSharp();

// ---------------- 讀圖 ----------------
async function decode(input, target, opts = {}) {
  const { data, info } = await sharp(input, { density: 300 })
    .resize(target, target, { fit: 'inside', withoutEnlargement: opts.enlarge === false })
    .flatten({ background: '#000000' })
    .raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, C = info.channels;
  const g = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = 0.299 * data[i * C] + 0.587 * data[i * C + 1] + 0.114 * data[i * C + 2];
  return { g, data, C, W, H };
}
function bil(arr, W, H, x, y) {
  if (x < 0 || y < 0 || x > W - 1.001 || y > H - 1.001) return null;
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const p = (xx, yy) => arr[Math.min(H - 1, yy) * W + Math.min(W - 1, xx)];
  return p(x0, y0) * (1 - fx) * (1 - fy) + p(x0 + 1, y0) * fx * (1 - fy) + p(x0, y0 + 1) * (1 - fx) * fy + p(x0 + 1, y0 + 1) * fx * fy;
}

// ---------------- 閘門 1：解析度／清晰度 ----------------
const MIN_LONG = 640, MIN_SHORT = 360;
async function gateResolutionSharpness(input) {
  const meta = await sharp(input, { density: 300 }).metadata();
  let w = meta.width, h = meta.height;
  if (meta.orientation && meta.orientation >= 5) [w, h] = [h, w];
  const long = Math.max(w, h), short = Math.min(w, h);
  const reasons = [];
  if (long < MIN_LONG || short < MIN_SHORT) reasons.push('解析度太低（' + w + 'x' + h + '，低解析糊圖不得交付；至少長邊 ' + MIN_LONG + '、短邊 ' + MIN_SHORT + '）');
  // 清晰度：長邊正規化到 512 後計算 Laplacian 變異數與邊緣過渡寬度
  const img = await decode(input, 512);
  const { g, W, H } = img;
  let s = 0, s2 = 0, n = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const l = 4 * g[y * W + x] - g[y * W + x - 1] - g[y * W + x + 1] - g[(y - 1) * W + x] - g[(y + 1) * W + x];
    s += l; s2 += l * l; n++;
  }
  const lapVar = s2 / n - (s / n) ** 2;
  // 邊緣過渡：沿水平／垂直掃描，強邊緣從 10% 到 90% 所需像素數
  const widths = [];
  const scan = (get, len) => {
    for (let i = 2; i < len - 2; i++) {
      const d = get(i + 1) - get(i - 1);
      if (Math.abs(d) < 60) continue;
      const a = get(i - 1), b = get(i + 1);
      const lo = Math.min(a, b), hi = Math.max(a, b);
      if (hi - lo < 60) continue;
      let L = i - 1, Rr = i + 1;
      while (L > 0 && Math.abs(get(L) - get(L - 1)) > 3 && ((get(L) - lo) > 0.1 * (hi - lo)) && ((hi - get(L)) > 0.1 * (hi - lo)) === false) L--;
      // 以 10%-90% 範圍量測
      let p = i; while (p > 0 && get(p) > lo + 0.1 * (hi - lo) && get(p) < hi - 0.1 * (hi - lo)) p--;
      const start = p;
      let q = i; while (q < len - 1 && get(q) > lo + 0.1 * (hi - lo) && get(q) < hi - 0.1 * (hi - lo)) q++;
      widths.push(q - start);
      i = q + 1;
    }
  };
  for (let y = 1; y < H - 1; y += 2) scan((x) => g[y * W + x], W);
  for (let x = 1; x < W - 1; x += 2) scan((y) => g[y * W + x], H);
  widths.sort((a, b) => a - b);
  const edgeWidth = widths.length ? widths[Math.floor(widths.length / 2)] : 99;
  if (lapVar < 60) reasons.push('畫面模糊、缺乏清晰邊緣（清晰度指標 ' + lapVar.toFixed(0) + ' < 60）');
  if (widths.length >= 5 && edgeWidth > 6) reasons.push('邊緣糊化或被放大拉伸（邊緣過渡寬度中位數 ' + edgeWidth + ' px > 6）');
  return { ok: reasons.length === 0, reasons, info: '尺寸 ' + w + 'x' + h + '｜清晰度 ' + lapVar.toFixed(0) + '｜邊緣過渡 ' + edgeWidth + ' px（邊緣樣本 ' + widths.length + '）' };
}

// ---------------- 閘門 2：壓縮糊塊／畫質劣化 ----------------
async function gateCompression(input) {
  // 以 8x8 區塊邊界不連續程度偵測 JPEG 塊狀糊化
  const img = await decode(input, 1024);
  const { g, W, H } = img;
  let bDiff = 0, bN = 0, iDiff = 0, iN = 0;
  for (let y = 0; y < H; y++) for (let x = 1; x < W; x++) {
    const d = Math.abs(g[y * W + x] - g[y * W + x - 1]);
    if (x % 8 === 0) { bDiff += d; bN++; } else { iDiff += d; iN++; }
  }
  for (let x = 0; x < W; x++) for (let y = 1; y < H; y++) {
    const d = Math.abs(g[y * W + x] - g[(y - 1) * W + x]);
    if (y % 8 === 0) { bDiff += d; bN++; } else { iDiff += d; iN++; }
  }
  const ratio = (bDiff / Math.max(1, bN)) / Math.max(0.01, iDiff / Math.max(1, iN));
  const reasons = [];
  if (ratio > 1.6) reasons.push('壓縮糊塊嚴重（8x8 區塊邊界不連續比 ' + ratio.toFixed(2) + ' > 1.6）');
  return { ok: reasons.length === 0, reasons, info: '區塊邊界比 ' + ratio.toFixed(2) };
}

// ---------------- 閘門 3：太極 S 形陰陽雙魚幾何 ----------------
const SP = [];
for (let y = -0.96; y <= 0.961; y += 0.048) for (let x = -0.96; x <= 0.961; x += 0.048) if (x * x + y * y <= 0.93) SP.push([x, y]);
function tmplS(u, v) {
  const headA = v * v + (u + 0.5) * (u + 0.5) < 0.25;
  const headB = v * v + (u - 0.5) * (u - 0.5) < 0.25;
  return ((v < 0 && !headB) || headA) ? 1 : 0;
}
const SM = [], LM = [];
for (let deg = 0; deg < 360; deg += 1) {
  const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  for (const m of [1, -1]) {
    const arr = new Uint8Array(SP.length);
    for (let i = 0; i < SP.length; i++) { const [x, y] = SP[i]; const u = x * c + y * s; const v = m * (-x * s + y * c); arr[i] = tmplS(u, v); }
    SM.push({ deg, arr });
  }
}
for (let deg = 0; deg < 180; deg += 1) {
  const t = deg * Math.PI / 180; const arr = new Uint8Array(SP.length);
  for (let i = 0; i < SP.length; i++) { const [x, y] = SP[i]; arr[i] = (-x * Math.sin(t) + y * Math.cos(t)) < 0 ? 1 : 0; }
  LM.push({ deg, arr });
}
function otsu(vals) {
  const h = new Array(256).fill(0); for (const v of vals) h[Math.max(0, Math.min(255, Math.round(v)))]++; const n = vals.length;
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * h[i];
  let sB = 0, wB = 0, best = 0, thr = 128;
  for (let t = 0; t < 256; t++) { wB += h[t]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += t * h[t]; const mB = sB / wB, mF = (sum - sB) / wF; const v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; thr = t; } }
  return thr;
}
function agree(obs, m) { let ag = 0; for (let i = 0; i < obs.length; i++) if (m[i] === obs[i]) ag++; return Math.max(ag, obs.length - ag) / obs.length; }

function locateCircles(img) {
  const { g, W, H } = img;
  const border = [];
  for (let x = 0; x < W; x++) { border.push(g[x]); border.push(g[(H - 1) * W + x]); }
  for (let y = 0; y < H; y++) { border.push(g[y * W]); border.push(g[y * W + W - 1]); }
  border.sort((a, b) => a - b);
  const bg = border[Math.floor(border.length / 2)];
  const gm = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) gm[y * W + x] = Math.hypot(g[y * W + x + 1] - g[y * W + x - 1], g[(y + 1) * W + x] - g[(y - 1) * W + x]);
  let sx = 0, sy = 0, sw = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const w = gm[y * W + x] + (Math.abs(g[y * W + x] - bg) > 40 ? 20 : 0); sx += x * w; sy += y * w; sw += w; }
  const seeds = [[(W - 1) / 2, (H - 1) / 2]];
  if (sw > 0) seeds.push([sx / sw, sy / sw]);
  const cands = []; const minD = Math.min(W, H);
  for (const [sx0, sy0] of seeds) for (let dy = -6; dy <= 6; dy += 3) for (let dx = -6; dx <= 6; dx += 3) {
    const cx = sx0 + dx, cy = sy0 + dy;
    const rmax = Math.min(cx, cy, W - 1 - cx, H - 1 - cy) - 2;
    const prof = [];
    for (let r = minD * 0.08; r <= rmax; r += 1) {
      const vals = [];
      for (let a = 0; a < 360; a += 6) {
        const t = a * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
        const v1 = bil(gm, W, H, cx + (r - 1) * c, cy + (r - 1) * s), v2 = bil(gm, W, H, cx + r * c, cy + r * s), v3 = bil(gm, W, H, cx + (r + 1) * c, cy + (r + 1) * s);
        if (v1 == null || v2 == null || v3 == null) continue;
        vals.push(Math.max(v1, v2, v3));
      }
      if (vals.length < 40) continue;
      vals.sort((a, b) => a - b);
      prof.push({ r, v: 0.5 * vals.reduce((a, b) => a + b, 0) / vals.length + 0.5 * vals[Math.floor(vals.length * 0.25)] });
    }
    for (let i = 1; i < prof.length - 1; i++) if (prof[i].v >= prof[i - 1].v && prof[i].v >= prof[i + 1].v && prof[i].v > 8)
      cands.push({ cx, cy, r: prof[i].r, score: prof[i].v * Math.pow(prof[i].r / minD, 0.3) });
  }
  cands.sort((a, b) => b.score - a.score);
  const keep = [];
  for (const c of cands) { if (keep.some(k => Math.hypot(k.cx - c.cx, k.cy - c.cy) < 5 && Math.abs(k.r - c.r) < 4)) continue; keep.push(c); if (keep.length >= 10) break; }
  return keep;
}
function analyseCircle(img, cx, cy, R) {
  const { g, W, H } = img;
  const vals = [];
  for (const [x, y] of SP) { const v = bil(g, W, H, cx + x * R, cy + y * R); if (v == null) return null; vals.push(v); }
  const thr = otsu(vals);
  const obs = vals.map(v => v > thr ? 1 : 0);
  const frac = obs.reduce((a, b) => a + b, 0) / obs.length;
  let bs = { a: 0, deg: 0 }, bl = { a: 0, deg: 0 };
  for (const m of SM) if (m.deg % 15 === 0) { const a = agree(obs, m.arr); if (a > bs.a) bs = { a, deg: m.deg }; }
  for (const m of LM) if (m.deg % 15 === 0) { const a = agree(obs, m.arr); if (a > bl.a) bl = { a, deg: m.deg }; }
  for (const m of SM) { let dd = Math.abs(m.deg - bs.deg); dd = Math.min(dd, 360 - dd); if (dd <= 15) { const a = agree(obs, m.arr); if (a > bs.a) bs = { a, deg: m.deg }; } }
  for (const m of LM) { let dd = Math.abs(m.deg - bl.deg); dd = Math.min(dd, 180 - dd); if (dd <= 15) { const a = agree(obs, m.arr); if (a > bl.a) bl = { a, deg: m.deg }; } }
  // 主軸上下半區 R/2 魚頭位置的陰陽反轉檢查：在最佳 S 方向上，魚頭中心 ±R/2 處取樣
  return { sBest: bs.a, sDeg: bs.deg, lBest: bl.a, lDeg: bl.deg, frac };
}
async function gateTaiji(input) {
  const img = await decode(input, 128);
  const keep = locateCircles(img);
  const res = [];
  for (const c of keep) for (const rf of [1.0, 0.94, 0.88]) for (const [dx, dy] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) {
    const a = analyseCircle(img, c.cx + dx, c.cy + dy, c.r * rf);
    if (a) res.push({ cx: c.cx + dx, cy: c.cy + dy, R: c.r * rf, ...a });
  }
  const ok = res.filter(r => r.frac > 0.2 && r.frac < 0.8);
  if (!ok.length) return { ok: false, reasons: ['找不到可辨識的太極圓盤主體，無法確認標準 S 形陰陽雙魚'], info: '無候選圓盤' };
  ok.sort((a, b) => (Math.max(b.sBest, b.lBest) + 0.002 * b.R) - (Math.max(a.sBest, a.lBest) + 0.002 * a.R));
  const b = ok[0];
  const margin = b.sBest - b.lBest;
  const reasons = [];
  if (b.lBest >= b.sBest) reasons.push('太極圖主體造型錯誤：中央呈現直線切半（直線對切吻合度 ' + b.lBest.toFixed(3) + ' ≥ 標準 S 形吻合度 ' + b.sBest.toFixed(3) + '），缺少兩個半徑 R/2 的魚頭半圓');
  else if (margin < 0.012) reasons.push('太極圖主體造型可疑：S 形陰陽雙魚特徵不足（S 形吻合度 ' + b.sBest.toFixed(3) + ' 僅比直線吻合度 ' + b.lBest.toFixed(3) + ' 高 ' + margin.toFixed(3) + '，門檻 0.012），可能少魚頭、直線切半或比例失真');
  if (b.sBest < 0.90) reasons.push('太極圖與標準 S 形陰陽雙魚吻合度不足（' + b.sBest.toFixed(4) + ' < 0.90），主體幾何不正確或變形');
  return { ok: reasons.length === 0, reasons, info: '圓盤 R≈' + b.R.toFixed(1) + '（128 基準）｜S 形吻合度 ' + b.sBest.toFixed(3) + '｜直線對切吻合度 ' + b.lBest.toFixed(3) + '｜差距 ' + margin.toFixed(3) };
}


// ---------------- 進出品質對比（永久最高核心原則：進出品質提升原則） ----------------
async function grayAt(input, w, h) {
  let p = sharp(input, { density: 300 }).rotate();
  if (w) p = p.resize(w, h, { kernel: 'lanczos3', fit: 'fill' });
  const { data, info } = await p.flatten({ background: '#000' }).greyscale().raw().toBuffer({ resolveWithObject: true });
  return { g: Float32Array.from(data), W: info.width, H: info.height };
}
function lapVarOf(g, W, H) {
  let s = 0, s2 = 0, n = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const l = 4 * g[y * W + x] - g[y * W + x - 1] - g[y * W + x + 1] - g[(y - 1) * W + x] - g[(y + 1) * W + x];
    s += l; s2 += l * l; n++;
  }
  return n ? s2 / n - (s / n) ** 2 : 0;
}
function localContrastOf(g, W, H, r = 4) {
  const a = W + 1;
  const I = new Float64Array(a * (H + 1)), I2 = new Float64Array(a * (H + 1));
  for (let y = 0; y < H; y++) { let rs = 0, rs2 = 0; for (let x = 0; x < W; x++) { const v = g[y * W + x]; rs += v; rs2 += v * v; I[(y + 1) * a + x + 1] = I[y * a + x + 1] + rs; I2[(y + 1) * a + x + 1] = I2[y * a + x + 1] + rs2; } }
  let sum = 0, n = 0;
  for (let y = r; y < H - r; y += 2) for (let x = r; x < W - r; x += 2) {
    const x0 = x - r, y0 = y - r, x1 = x + r + 1, y1 = y + r + 1;
    const sm = I[y1 * a + x1] - I[y0 * a + x1] - I[y1 * a + x0] + I[y0 * a + x0];
    const s2 = I2[y1 * a + x1] - I2[y0 * a + x1] - I2[y1 * a + x0] + I2[y0 * a + x0];
    const cnt = (x1 - x0) * (y1 - y0); const m = sm / cnt;
    sum += Math.sqrt(Math.max(0, s2 / cnt - m * m)); n++;
  }
  return n ? sum / n : 0;
}
function blockRatioOf(g, W, H) {
  let bD = 0, bN = 0, iD = 0, iN = 0;
  for (let y = 0; y < H; y++) for (let x = 1; x < W; x++) { const d = Math.abs(g[y * W + x] - g[y * W + x - 1]); if (x % 8 === 0) { bD += d; bN++; } else { iD += d; iN++; } }
  for (let x = 0; x < W; x++) for (let y = 1; y < H; y++) { const d = Math.abs(g[y * W + x] - g[(y - 1) * W + x]); if (y % 8 === 0) { bD += d; bN++; } else { iD += d; iN++; } }
  return (bD / Math.max(1, bN)) / Math.max(0.01, iD / Math.max(1, iN));
}
function tonalOf(g) {
  const h = new Array(256).fill(0); for (const v of g) h[Math.max(0, Math.min(255, Math.round(v)))]++;
  const n = g.length; let c = 0, lo = 0, hi = 255;
  for (let i = 0; i < 256; i++) { c += h[i]; if (c >= n * 0.01) { lo = i; break; } }
  c = 0; for (let i = 255; i >= 0; i--) { c += h[i]; if (c >= n * 0.01) { hi = i; break; } }
  let ent = 0; for (const k of h) if (k) { const p = k / n; ent -= p * Math.log2(p); }
  return { range: hi - lo, entropy: ent };
}
async function dimsOf(input) {
  const m = await sharp(input, { density: 300 }).metadata();
  let w = m.width, h = m.height;
  if (m.orientation && m.orientation >= 5) [w, h] = [h, w];
  return { w, h, meta: m };
}
const pct = (a, b) => (b > 0 ? (a / b - 1) * 100 : 0);
const fp = (v) => (v >= 0 ? '+' : '') + v.toFixed(1) + '%';

// 比較輸入與輸出。opts.thumbnail：明確縮圖用途時允許尺寸變小；opts.requireElevation：要求客觀指標顯著提升。
async function compareQuality(inputPath, output, opts = {}) {
  const din = await dimsOf(inputPath);
  const dout = await dimsOf(output);
  // 共同尺寸＝輸入尺寸：把輸出縮回輸入尺寸再比，放大不會被當成變清晰
  const A = await grayAt(inputPath);
  const B = await grayAt(output, din.w, din.h);
  const inM = { sharp: lapVarOf(A.g, A.W, A.H), contrast: localContrastOf(A.g, A.W, A.H), block: blockRatioOf(A.g, A.W, A.H), tonal: tonalOf(A.g) };
  const outM = { sharp: lapVarOf(B.g, B.W, B.H), contrast: localContrastOf(B.g, B.W, B.H), block: blockRatioOf(B.g, B.W, B.H), tonal: tonalOf(B.g) };
  const reasons = [];
  const shortIn = Math.min(din.w, din.h), shortOut = Math.min(dout.w, dout.h);
  const pxIn = din.w * din.h, pxOut = dout.w * dout.h;
  if (!opts.thumbnail) {
    if (shortOut < shortIn || pxOut < pxIn * 0.999) reasons.push('解析度縮水：輸出 ' + dout.w + 'x' + dout.h + ' 小於輸入 ' + din.w + 'x' + din.h + '（非明確縮圖用途）');
  }
  if (outM.sharp < inM.sharp * 0.97) reasons.push('清晰度低於輸入基準：輸出 ' + outM.sharp.toFixed(1) + ' < 輸入 ' + inM.sharp.toFixed(1) + ' 的 97%（變模糊或失去細節）');
  if (outM.contrast < inM.contrast * 0.97) reasons.push('局部微對比／層次低於輸入基準：輸出 ' + outM.contrast.toFixed(2) + ' < 輸入 ' + inM.contrast.toFixed(2) + ' 的 97%（變平面）');
  if (outM.block > Math.max(inM.block + 0.30, 1.6)) reasons.push('壓縮糊塊／劣化高於輸入：輸出區塊比 ' + outM.block.toFixed(3) + '，輸入 ' + inM.block.toFixed(3));
  const notWorse = reasons.length === 0;
  const sharpGain = pct(outM.sharp, inM.sharp), contrastGain = pct(outM.contrast, inM.contrast);
  const elevReasons = [];
  if (opts.requireElevation) {
    if (sharpGain < 10) elevReasons.push('清晰度提升不足：' + fp(sharpGain) + '（要求至少 +10%）');
    if (contrastGain < 5) elevReasons.push('局部微對比／色彩層次提升不足：' + fp(contrastGain) + '（要求至少 +5%）');
  }
  const m = dout.meta;
  const metaLeft = [m.exif && 'EXIF', m.xmp && 'XMP', m.icc && 'ICC', m.iptc && 'IPTC'].filter(Boolean);
  if (opts.requireElevation && metaLeft.length) elevReasons.push('輸出仍含中繼資料：' + metaLeft.join('／'));
  const lines = [];
  lines.push('── 進出品質對比（進出品質提升原則）：輸入 ' + (opts.inputLabel || inputPath) + ' → 輸出 ' + (opts.outputLabel || (typeof output === 'string' ? output : '<輸出>')) + (opts.requireElevation ? '（要求品質提升）' : ''));
  lines.push('  項目             | 輸入        | 輸出        | 變化');
  lines.push('  解析度           | ' + (din.w + 'x' + din.h).padEnd(11) + ' | ' + (dout.w + 'x' + dout.h).padEnd(11) + ' | 總像素 ' + fp(pct(pxOut, pxIn)) + (opts.thumbnail ? '（縮圖用途）' : ''));
  lines.push('  清晰度指標       | ' + inM.sharp.toFixed(1).padEnd(11) + ' | ' + outM.sharp.toFixed(1).padEnd(11) + ' | ' + fp(sharpGain));
  lines.push('  局部微對比／層次 | ' + inM.contrast.toFixed(2).padEnd(11) + ' | ' + outM.contrast.toFixed(2).padEnd(11) + ' | ' + fp(contrastGain));
  lines.push('  壓縮糊塊區塊比   | ' + inM.block.toFixed(3).padEnd(11) + ' | ' + outM.block.toFixed(3).padEnd(11) + ' | ' + (outM.block - inM.block >= 0 ? '+' : '') + (outM.block - inM.block).toFixed(3));
  lines.push('  色階範圍／熵     | ' + (inM.tonal.range + '/' + inM.tonal.entropy.toFixed(2)).padEnd(11) + ' | ' + (outM.tonal.range + '/' + outM.tonal.entropy.toFixed(2)).padEnd(11) + ' |');
  lines.push('  輸出中繼資料     | -           | ' + (metaLeft.length ? metaLeft.join('／') : '零殘留').padEnd(11) + ' |');
  const pass = notWorse && elevReasons.length === 0;
  if (!notWorse) lines.push('  原因：' + reasons.join('；'), '結果：CRITICAL FAIL / BLOCKED（違反進出品質提升原則：輸出低於輸入基準）── 嚴重不合格，硬阻斷，禁止交件。');
  else if (elevReasons.length) lines.push('  原因：' + elevReasons.join('；'), '結果：CRITICAL FAIL / BLOCKED（未達主動精修提質要求：輸出沒有明顯優於輸入）── 禁止交件。');
  else if (opts.requireElevation) lines.push('結果：PASS（輸出在客觀指標上明顯優於輸入，且零劣化、零中繼資料；仍須親自目視審查確認更精緻、更有層次、更有質感）');
  else lines.push('結果：PASS（輸出品質未低於輸入基準；仍須親自目視審查）');
  return { pass, text: lines.join('\n'), sharpGain, contrastGain };
}

// ---------------- 主流程 ----------------
async function evaluate(input, opts = {}) {
  const subject = opts.subject || null;
  const label = opts.label || (typeof input === 'string' ? input : '<內建樣本>');
  const gates = [];
  gates.push(['解析度／清晰度', await gateResolutionSharpness(input)]);
  gates.push(['壓縮糊塊', await gateCompression(input)]);
  if (subject === 'taiji') gates.push(['太極 S 形陰陽雙魚造型', await gateTaiji(input)]);
  const failed = gates.filter(([, r]) => !r.ok);
  const lines = [];
  lines.push('── 外觀質感與主體造型硬阻斷驗收：' + label + (subject ? '（主體：' + subject + '）' : ''));
  for (const [name, r] of gates) lines.push('  [' + (r.ok ? 'PASS' : 'FAIL') + '] ' + name + '：' + r.info + (r.reasons.length ? '\n        原因：' + r.reasons.join('；') : ''));
  if (failed.length) {
    lines.push('結果：CRITICAL FAIL / BLOCKED ── 嚴重不合格，硬阻斷，禁止交件、禁止上線。');
  } else {
    lines.push('結果：PASS（自動關卡通過；仍須親自開啟成品關鍵畫面逐格目視審查，兩關同時通過才准交件）');
  }
  return { pass: failed.length === 0, text: lines.join('\n') };
}

// ---------------- 內建紅燈基準：粗糙直線太極（負向反面教材，記憶體內產生，不留暫存檔） ----------------
async function buildRedBaseline() {
  const W = 1280, H = 720;
  const buf = Buffer.alloc(W * H * 3);
  const cx = W / 2, cy = H / 2, R = 170;
  // 斜向直線分界（與事故畫面相同：圓盤被一條直線對切，沒有魚頭半圓）
  const ang = 62 * Math.PI / 180, nx = Math.cos(ang), ny = Math.sin(ang);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3;
    // 背景：斜向條紋漸層
    const t = ((x * 0.8 + y * 0.5) % 320) / 320;
    let r = 18 + 40 * t, g = 16 + 20 * t, b = 60 + 70 * t;
    const d = Math.hypot(x - cx, y - cy);
    if (d < R) {
      const side = (x - cx) * nx + (y - cy) * ny;
      if (side < 0) { r = 12; g = 16; b = 18; } else { r = 246; g = 240; b = 214; }
      // 兩個圓點（冒充魚眼）
      const d1 = Math.hypot(x - (cx - 62 * ny - 10), y - (cy + 62 * nx)), d2 = Math.hypot(x - (cx + 70 * ny + 20), y - (cy - 70 * nx));
      if (side < 0 && Math.hypot(x - (cx - 55), y - (cy - 40)) < 17) { r = 246; g = 240; b = 214; }
      if (side >= 0 && Math.hypot(x - (cx + 50), y - (cy + 45)) < 17) { r = 12; g = 16; b = 18; }
    } else if (d < R + 6) { r = 214; g = 170; b = 70; }
    else if ((d > R + 40 && d < R + 43) || (d > R + 62 && d < R + 65)) { r = 200; g = 160; b = 70; }
    buf[i] = r; buf[i + 1] = g; buf[i + 2] = b;
  }
  return sharp(buf, { raw: { width: W, height: H, channels: 3 } }).png().toBuffer();
}

async function selfTest() {
  console.log('===== visual-quality-gate 紅綠燈基準自測（--self-test）=====');
  const red = await buildRedBaseline();
  const r = await evaluate(red, { subject: 'taiji', label: '紅燈基準：內建粗糙直線太極（反面教材）' });
  console.log(r.text);
  const redBlocked = !r.pass;
  console.log('紅燈基準判定：' + (redBlocked ? '已正確攔截（CRITICAL FAIL / BLOCKED）✔' : '未攔截 ✘ 攔截門失效！'));
  let greenPass = false;
  if (!fs.existsSync(GREEN_BASELINE)) {
    console.log('綠燈基準：找不到 ' + GREEN_BASELINE + ' ✘');
  } else {
    const g = await evaluate(GREEN_BASELINE, { subject: 'taiji', label: '綠燈基準：專案內使用者真實太極圖 public/taiji.png' });
    console.log(g.text);
    greenPass = g.pass;
    console.log('綠燈基準判定：' + (greenPass ? '通過（PASS）✔' : '未通過 ✘'));
  }
  // ---- 進出品質對比自測（記憶體內產生樣本，不留暫存檔）----
  let cmpRed = false, cmpGreen = false, elevOk = false;
  if (greenPass || fs.existsSync(GREEN_BASELINE)) {
    console.log('\n----- 進出品質對比自測 -----');
    const src = fs.readFileSync(GREEN_BASELINE);
    const degraded = [
      ['模糊劣化版', await sharp(src).blur(2).png().toBuffer()],
      ['降解析版（512x512）', await sharp(src).resize(512, 512).png().toBuffer()],
      ['低品質壓縮版（JPEG 品質 15）', await sharp(src).jpeg({ quality: 15 }).toBuffer()],
    ];
    cmpRed = true;
    for (const [name, buf] of degraded) {
      const c = await compareQuality(GREEN_BASELINE, buf, { inputLabel: 'public/taiji.png', outputLabel: name });
      console.log(c.text);
      const blocked = !c.pass;
      console.log('紅燈對比判定（' + name + '）：' + (blocked ? '已正確攔截 ✔' : '未攔截 ✘'));
      if (!blocked) cmpRed = false;
    }
    const same = await compareQuality(GREEN_BASELINE, src, { inputLabel: 'public/taiji.png', outputLabel: '與輸入相同品質' });
    console.log(same.text);
    cmpGreen = same.pass;
    console.log('綠燈對比判定（品質不低於輸入）：' + (cmpGreen ? '通過 ✔' : '未通過 ✘'));

    // ---- 實圖提質自測：真實素材 → enhance-quality → --require-elevation ----
    console.log('\n----- 實圖主動提質自測（處理前 vs 處理後）-----');
    const real = path.join(PROJECT_ROOT, 'public', 'images', 'line-share-taichi.jpg');
    if (!fs.existsSync(real)) { console.log('找不到實圖素材 ' + real + ' ✘'); }
    else {
      const { enhance } = await import('./enhance-quality.mjs');
      elevOk = true;
      for (const preset of ['boutique', 'art-illustration']) {
        const e = await enhance(real, { preset });
        const c = await compareQuality(real, e.buf, { requireElevation: true, inputLabel: 'public/images/line-share-taichi.jpg', outputLabel: 'enhance-quality 提質後（' + preset + '）' });
        console.log(c.text);
        console.log('提質自測判定（' + preset + '）：' + (c.pass ? '通過 ✔' : '未通過 ✘'));
        if (!c.pass) elevOk = false;
      }
      const e2 = await enhance(GREEN_BASELINE, { preset: 'clean-symbol' });
      const c2 = await compareQuality(GREEN_BASELINE, e2.buf, { requireElevation: true, inputLabel: 'public/taiji.png', outputLabel: 'enhance-quality 提質後（clean-symbol）' });
      console.log(c2.text);
      console.log('提質自測判定（clean-symbol）：' + (c2.pass ? '通過 ✔' : '未通過 ✘'));
      if (!c2.pass) elevOk = false;
    }
  }
  const ok = redBlocked && greenPass && cmpRed && cmpGreen && elevOk;
  console.log('\n===== 自測總結：' + (ok ? 'PASS（直線太極紅燈必擋、public/taiji.png 綠燈必過、劣化輸出對比必擋、同等品質對比放行、實圖提質明顯優於輸入）' : 'FAIL（攔截門或提質能力異常，禁止交付任何成品）') + ' =====');
  process.exit(ok ? 0 : 1);
}

function usage() {
  console.log('用法：node visual-quality-gate.mjs <輸出圖> [--subject taiji] [--input <輸入圖>] [--require-elevation] [--thumbnail]\n      node visual-quality-gate.mjs --self-test');
}

(async () => {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) return selfTest();
  const ii = args.indexOf('--input');
  const inputPath = ii >= 0 ? args[ii + 1] : null;
  const si = args.indexOf('--subject');
  const subject = si >= 0 ? args[si + 1] : null;
  const valueIdx = new Set([ii, si].filter(i => i >= 0).map(i => i + 1));
  const file = args.find((a, i) => !a.startsWith('--') && !valueIdx.has(i));
  if (!file) { usage(); process.exit(2); }
  if (!fs.existsSync(file)) { console.error('找不到檔案：' + file); process.exit(2); }
  if (/\.(mp4|webm|mov|mkv)$/i.test(file)) { console.error('影片請先逐段擷取關鍵影格（PNG）再逐格檢查。'); process.exit(2); }
  try {
    const r = await evaluate(file, { subject });
    console.log(r.text);
    let pass = r.pass;
    if (inputPath) {
      if (!fs.existsSync(inputPath)) { console.error('找不到輸入檔：' + inputPath); process.exit(2); }
      const c = await compareQuality(inputPath, file, { thumbnail: args.includes('--thumbnail'), requireElevation: args.includes('--require-elevation') });
      console.log(c.text);
      pass = pass && c.pass;
      if (!pass) console.log('綜合結果：CRITICAL FAIL / BLOCKED ── 禁止交件。');
    }
    process.exit(pass ? 0 : 1);
  } catch (e) {
    console.error('讀取或檢查失敗：' + e.message + '\n結果：CRITICAL FAIL / BLOCKED');
    process.exit(1);
  }
})();
