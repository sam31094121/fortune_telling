// 修圖技能檔案第三版｜主動精修提質腳本（enhance-quality）
// 用法：node enhance-quality.mjs <輸入圖> <輸出圖> [--preset boutique|art-illustration|clean-symbol] [--target-long 2048] [--thumb]
// 只用專案既有 sharp，零額外套件；輸出自動清除中繼資料；不會把長邊放大超過 2048（2K 上限），也不會縮小。
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, '..', '..', '..', '..');
function loadSharp() {
  try { return createRequire(path.join(PROJECT_ROOT, 'package.json'))('sharp'); }
  catch (e) { return createRequire(import.meta.url)('sharp'); }
}
const sharp = loadSharp();

export const PRESETS = {
  // 一般精品圖：均衡提質
  'boutique': { denoise: 0.6, shadow: 0.10, highlight: 0.06, sat: 1.04, clarity: 0.22, sharp: 0.55, haloMax: 10 },
  // 神獸／插畫材質還原：保留微紋理，微對比稍強，飽和更克制
  'art-illustration': { denoise: 0.4, shadow: 0.12, highlight: 0.05, sat: 1.03, clarity: 0.30, sharp: 0.50, haloMax: 10 },
  // 標準符號（如太極）：邊緣銳利保型，不做色彩改動，避免造型變形
  'clean-symbol': { denoise: 0.3, shadow: 0.0, highlight: 0.0, sat: 1.0, clarity: 0.10, sharp: 0.70, haloMax: 8 },
};
const MAX_LONG = 2048; // 2K 上限，不得放大超過

function gaussBlur(src, W, H, sigma) {
  // 可分離高斯
  const rad = Math.max(1, Math.ceil(sigma * 3));
  const k = []; let sum = 0;
  for (let i = -rad; i <= rad; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); k.push(v); sum += v; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const tmp = new Float32Array(W * H), out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0; for (let i = -rad; i <= rad; i++) { const xx = Math.min(W - 1, Math.max(0, x + i)); s += src[y * W + xx] * k[i + rad]; }
    tmp[y * W + x] = s;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0; for (let i = -rad; i <= rad; i++) { const yy = Math.min(H - 1, Math.max(0, y + i)); s += tmp[yy * W + x] * k[i + rad]; }
    out[y * W + x] = s;
  }
  return out;
}

export async function enhance(input, opts = {}) {
  const presetName = opts.preset || 'boutique';
  const P = PRESETS[presetName];
  if (!P) throw new Error('未知 preset：' + presetName + '（可用：' + Object.keys(PRESETS).join('、') + '）');
  const meta = await sharp(input).metadata();
  const srcLong = Math.max(meta.width, meta.height);
  const targetLong = Math.min(opts.targetLong || MAX_LONG, MAX_LONG);
  let scale = 1;
  if (opts.upscale && !opts.thumb && srcLong < targetLong) scale = targetLong / srcLong;
  // 不超過 2K
  if (srcLong * scale > MAX_LONG) scale = MAX_LONG / srcLong;
  if (opts.thumb) scale = Math.min(1, (opts.thumbLong || 480) / srcLong);

  // 1) 去壓縮塊紋不傷紋理：輕度中值濾波只處理雜點，不用模糊
  let pipe = sharp(input, { density: 300 }).rotate();
  if (opts.denoise && P.denoise > 0) pipe = pipe.median(3);
  // 2) 高階 Lanczos3 升頻＋超採樣抗鋸齒
  const base = await pipe.toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true }).catch(async () => null);
  let rawIn = sharp(input, { density: 300 }).rotate();
  if (opts.denoise && P.denoise > 0) rawIn = rawIn.median(3);
  if (scale !== 1) rawIn = rawIn.resize({ width: Math.round(meta.width * scale), height: Math.round(meta.height * scale), kernel: 'lanczos3', fit: 'fill' });
  const { data, info } = await rawIn.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, C = info.channels;
  const N = W * H;
  const R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N);
  for (let i = 0; i < N; i++) { R[i] = data[i * C]; G[i] = data[i * C + 1]; B[i] = data[i * C + 2]; }
  const Y = new Float32Array(N);
  for (let i = 0; i < N; i++) Y[i] = 0.299 * R[i] + 0.587 * G[i] + 0.114 * B[i];

  // 3) 色彩層次與動態範圍：暗部拉開不死黑、亮部保留不死白（亮度曲線，保持色相）
  const lut = new Float32Array(256);
  for (let v = 0; v < 256; v++) {
    const x = v / 255;
    let y = x;
    // 暗部：抬升暗部層次但保留純黑
    y += P.shadow * Math.sin(Math.PI * Math.min(1, x / 0.5)) * (x < 0.5 ? 1 : 0) * 0.5;
    // 亮部：輕微拉開高光層次，避免死白：對高光做輕微 S 曲線
    if (x > 0.5) y += P.highlight * Math.sin(Math.PI * (x - 0.5) / 0.5) * 0.5 * (x < 0.85 ? 1 : (1 - x) / 0.15);
    lut[v] = Math.max(0, Math.min(255, y * 255));
  }
  const tone = (v) => { const i = Math.max(0, Math.min(255, v)); const i0 = Math.floor(i), f = i - i0; return lut[i0] * (1 - f) + lut[Math.min(255, i0 + 1)] * f; };
  const Yt = new Float32Array(N);
  for (let i = 0; i < N; i++) Yt[i] = tone(Y[i]);

  // 4) 細節銳化與微對比：分層 Unsharp（小半徑細節＋大半徑 clarity），以局部範圍限制防光暈
  const small = gaussBlur(Yt, W, H, 1.0);
  const large = gaussBlur(Yt, W, H, Math.max(4, Math.min(W, H) / 80));
  const out = Buffer.alloc(N * 3);
  const halo = P.haloMax;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const detail = Yt[i] - small[i];
    const local = Yt[i] - large[i];
    // 雜訊門檻：極小差異視為雜訊不放大
    const d = Math.abs(detail) < 1.2 ? 0 : detail;
    let add = P.sharp * d + P.clarity * local;
    // 防光暈：限制增量，並不得超出鄰域 3x3 的明暗範圍太多
    let mn = 255, mx = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = Math.min(W - 1, Math.max(0, x + dx)), yy = Math.min(H - 1, Math.max(0, y + dy));
      const v = Yt[yy * W + xx]; if (v < mn) mn = v; if (v > mx) mx = v;
    }
    let ny = Yt[i] + add;
    ny = Math.min(ny, mx + halo);
    ny = Math.max(ny, mn - halo);
    ny = Math.max(0, Math.min(255, ny));
    // 以亮度比例套回 RGB，保持色相；再做溫潤飽和
    const ratio = Yt[i] > 1 ? ny / Yt[i] : 1;
    const toneRatio = Y[i] > 1 ? Yt[i] / Y[i] : 1;
    let r = R[i] * toneRatio * ratio, g = G[i] * toneRatio * ratio, b = B[i] * toneRatio * ratio;
    if (Y[i] <= 1) { r = R[i]; g = G[i]; b = B[i]; }
    const yy = 0.299 * r + 0.587 * g + 0.114 * b;
    r = yy + (r - yy) * P.sat; g = yy + (g - yy) * P.sat; b = yy + (b - yy) * P.sat;
    out[i * 3] = Math.max(0, Math.min(255, Math.round(r)));
    out[i * 3 + 1] = Math.max(0, Math.min(255, Math.round(g)));
    out[i * 3 + 2] = Math.max(0, Math.min(255, Math.round(b)));
  }
  const ext = (opts.format || path.extname(opts.output || '.webp').slice(1) || 'webp').toLowerCase();
  let enc = sharp(out, { raw: { width: W, height: H, channels: 3 } });
  // 不呼叫 withMetadata → 輸出不含 EXIF／XMP／ICC 等中繼資料
  if (ext === 'webp') enc = enc.webp({ quality: opts.thumb ? 90 : 95, effort: 5 });
  else if (ext === 'jpg' || ext === 'jpeg') enc = enc.jpeg({ quality: 95, mozjpeg: true });
  else enc = enc.png({ compressionLevel: 9 });
  const buf = await enc.toBuffer();
  return { buf, width: W, height: H, scale, preset: presetName, srcWidth: meta.width, srcHeight: meta.height };
}

async function main() {
  const args = process.argv.slice(2);
  const val = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : null; };
  const positional = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && ['--preset', '--target-long', '--format'].includes(args[i - 1])));
  const [input, output] = positional;
  if (!input || !output) {
    console.log('用法：node enhance-quality.mjs <輸入圖> <輸出圖> [--preset boutique|art-illustration|clean-symbol] [--target-long 2048] [--thumb]');
    process.exit(2);
  }
  if (path.resolve(input) === path.resolve(output)) { console.error('輸出路徑不可與輸入相同（保護原檔）。'); process.exit(2); }
  if (/\.(mp4|webm|mov)$/i.test(input)) { console.error('本腳本處理靜態圖片；影片請逐格擷取後處理。'); process.exit(2); }
  try {
    const r = await enhance(input, { preset: val('--preset') || 'boutique', targetLong: val('--target-long') ? Number(val('--target-long')) : undefined, thumb: args.includes('--thumb'), output, upscale: args.includes('--upscale'), denoise: args.includes('--denoise') });
    fs.writeFileSync(output, r.buf);
    const m = await sharp(output).metadata();
    const clean = !m.exif && !m.xmp && !m.icc && !m.iptc;
    console.log('主動精修提質完成：' + input + ' → ' + output);
    console.log('  preset：' + r.preset + '｜輸入 ' + r.srcWidth + 'x' + r.srcHeight + ' → 輸出 ' + r.width + 'x' + r.height + '（倍率 ' + r.scale.toFixed(3) + '）｜大小 ' + (r.buf.length / 1024).toFixed(1) + ' KB');
    console.log('  中繼資料：' + (clean ? '已清零（無 EXIF／XMP／ICC／IPTC）' : '仍有殘留，請檢查'));
    console.log('  下一步：node visual-quality-gate.mjs ' + output + ' --input ' + input + ' --require-elevation' + '（並親自目視審查）');
  } catch (e) { console.error('提質失敗：' + e.message); process.exit(1); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
