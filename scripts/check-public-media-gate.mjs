#!/usr/bin/env node
// 全站素材自動檢驗腳本（check-public-media-gate）
// 把修圖技能檔案第三版「外觀質感與主體造型正確性硬阻斷」＋「進出品質提升原則」接進命理網站 public/ 素材把關。
// 規則來源只有一個：.codex/skills/home-beast-entry-blending/scripts/visual-quality-gate.mjs（本腳本只負責找檔、補中繼資料／影片簽名檢查與中文摘要）。
//
// 用法：
//   node scripts/check-public-media-gate.mjs                 等同 --changed（預設）
//   node scripts/check-public-media-gate.mjs --changed       檢查 git 中 public/ 底下新增或修改的圖片／影片，任一不合格 → exit 1
//   node scripts/check-public-media-gate.mjs --all           盤點全站 public/ 既有素材，輸出分級健檢摘要（不擋 exit code）
//   node scripts/check-public-media-gate.mjs --file <路徑> [--input <原圖>] [--require-elevation]   單一新檔把關
//   node scripts/check-public-media-gate.mjs --self-test     紅燈／綠燈自測（暫存檔結束前全部刪除）
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import zlib from 'node:zlib';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '..');
const GATE = path.join(ROOT, '.codex', 'skills', 'home-beast-entry-blending', 'scripts', 'visual-quality-gate.mjs');
const GREEN_BASELINE = path.join(ROOT, 'public', 'taiji.png');
const sharp = createRequire(path.join(ROOT, 'package.json'))('sharp');

const IMAGE_RE = /\.(png|jpe?g|webp)$/i;
const VIDEO_RE = /\.(mp4|webm|mov)$/i;
const isMedia = (f) => IMAGE_RE.test(f) || VIDEO_RE.test(f);
const rel = (f) => path.relative(ROOT, path.resolve(ROOT, f)).split(path.sep).join('/');

// ---------------- 檔名規則 ----------------
function autoFlags(file) {
  const r = rel(file).toLowerCase();
  const name = path.basename(r);
  const thumbnail = name.includes('.thumb.') || r.startsWith('public/pwa/') || /(^|\/)thumb\//.test(r) || /\.sm\.[a-z]+$/.test(name);
  // 太極造型檢查只套用在「主體是太極圖本身」的檔名；例如 taiji-leopard-…（太極神獸豹子場景）不是太極圖，不套用
  // 依檔名含 taiji / taichi / yinyang 自動套用；唯一例外：taiji-leopard-… 是「太極神獸豹子」場景圖，主體不是太極圖
  const subjectTaiji = /taiji|taichi|yinyang/.test(name) && !/^taiji-leopard/.test(name);
  return { thumbnail, subject: subjectTaiji ? 'taiji' : null };
}

// ---------------- 中繼資料（只看容器裡的中繼資料區，不掃圖片像素資料，避免誤判） ----------------
const TOOL_WORDS = [
  ['Photoshop', /photoshop/i], ['Midjourney', /midjourney/i], ['Stable Diffusion', /stable[\s_-]?diffusion/i],
  ['DALL-E', /dall[\s·._-]?e/i], ['OpenAI', /openai/i], ['Firefly', /firefly/i], ['Lavc', /lavc/i], ['Lavf', /lavf/i],
  ['x264', /x264/i], ['MockAI', /mockai/i], ['AI-Generated', /ai[\s_-]?generated/i], ['Paint.NET', /paint\.net/i],
  ['GIMP', /\bgimp\b/i], ['Canva', /\bcanva\b/i], ['ComfyUI', /comfyui/i], ['Automatic1111', /automatic1111/i],
  ['C2PA 內容來源憑證', /c2pa/i], ['AI 生成來源標記', /trainedAlgorithmicMedia/i],
];
function inflateMaybe(buf) { try { return zlib.inflateSync(buf); } catch { return buf; } }

function imageMetadataRegions(buf) {
  const regions = [];
  if (buf.length > 8 && buf[0] === 0x89 && buf.toString('latin1', 1, 4) === 'PNG') {
    let p = 8;
    while (p + 12 <= buf.length) {
      const len = buf.readUInt32BE(p); const type = buf.toString('latin1', p + 4, p + 8);
      const data = buf.subarray(p + 8, p + 8 + len);
      if (type === 'tEXt') regions.push(['PNG tEXt', data]);
      else if (type === 'zTXt') { const z = data.indexOf(0); regions.push(['PNG zTXt', Buffer.concat([data.subarray(0, z + 1), inflateMaybe(data.subarray(z + 2))])]); }
      else if (type === 'iTXt') {
        const z = data.indexOf(0); const compressed = data[z + 1] === 1;
        let q = z + 3; q = data.indexOf(0, q) + 1; q = data.indexOf(0, q) + 1;
        const body = data.subarray(q);
        regions.push(['PNG iTXt', Buffer.concat([data.subarray(0, z), Buffer.from('\0'), compressed ? inflateMaybe(body) : body])]);
      } else if (type === 'eXIf') regions.push(['PNG eXIf', data]);
      else if (type === 'caBX') regions.push(['PNG caBX（C2PA）', data]);
      p += 12 + len;
      if (type === 'IEND') break;
    }
  } else if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let p = 2;
    while (p + 4 <= buf.length) {
      if (buf[p] !== 0xff) { p++; continue; }
      const m = buf[p + 1];
      if (m === 0xda || m === 0xd9) break;
      if (m === 0xff || (m >= 0xd0 && m <= 0xd7) || m === 0x01) { p += 2; continue; }
      const len = buf.readUInt16BE(p + 2);
      const data = buf.subarray(p + 4, p + 2 + len);
      if (m === 0xfe) regions.push(['JPEG COM 註解', data]);
      else if (m >= 0xe1 && m <= 0xef) {
        const head = data.toString('latin1', 0, 30);
        if (m === 0xe1 && /^Exif/.test(head)) regions.push(['JPEG EXIF', data]);
        else if (m === 0xe1 && /xmp/i.test(head)) regions.push(['JPEG XMP', data]);
        else if (m === 0xed) regions.push(['JPEG APP13（Photoshop/IPTC）', data]);
        else if (m !== 0xe0 && m !== 0xee) regions.push(['JPEG APP' + (m - 0xe0), data]);
      }
      p += 2 + len;
    }
  } else if (buf.length > 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') {
    let p = 12;
    while (p + 8 <= buf.length) {
      const type = buf.toString('latin1', p, p + 4); const len = buf.readUInt32LE(p + 4);
      const data = buf.subarray(p + 8, p + 8 + len);
      if (type === 'EXIF') regions.push(['WebP EXIF', data]);
      else if (type === 'XMP ') regions.push(['WebP XMP', data]);
      else if (/c2pa/i.test(type)) regions.push(['WebP C2PA', data]);
      p += 8 + len + (len & 1);
    }
  }
  return regions;
}

function checkImageMetadata(file) {
  const buf = fs.readFileSync(file);
  const hits = [];
  for (const [where, data] of imageMetadataRegions(buf)) {
    const text = data.toString('latin1') + '\n' + data.toString('utf8');
    const found = new Set();
    // 軟體／工具名稱欄位本身就是工具簽名
    if (/^Software\0|^software\0/i.test(text) || /Software["\s]*[:=]/i.test(text) || /<tiff:Software/i.test(text)) found.add('Software 工具欄位');
    if (/creatortool/i.test(text)) found.add('XMP CreatorTool');
    if (/photoshop:/i.test(text) || /Photoshop 3\.0/.test(text)) found.add('Photoshop');
    for (const [label, re] of TOOL_WORDS) if (re.test(text)) found.add(label);
    if (/C2PA/.test(where) && !found.size) found.add('C2PA 內容來源憑證');
    if (found.size) {
      const snippet = text.replace(/[^\x20-\x7e]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
      hits.push(where + '：' + [...found].join('、') + (snippet ? '（內容：' + snippet + '）' : ''));
    }
  }
  return hits;
}

// ---------------- 影片 ----------------
const VIDEO_WORDS = [['x264', /x264/i], ['Lavc', /lavc/i], ['Lavf', /lavf/i], ['MockAI', /mockai/i], ['AI-Generated', /ai[\s_-]?generated/i],
  ['HandBrake', /handbrake/i], ['Midjourney', /midjourney/i], ['OpenAI', /openai/i], ['C2PA 內容來源憑證', /c2pa/i]];
let ffprobeState = null;
function hasFfprobe() {
  if (ffprobeState === null) {
    const r = spawnSync('ffprobe', ['-version'], { encoding: 'utf8', windowsHide: true });
    ffprobeState = !r.error && r.status === 0;
  }
  return ffprobeState;
}
function checkVideo(file) {
  const reasons = []; const notes = [];
  const buf = fs.readFileSync(file);
  const text = buf.toString('latin1');
  const found = [];
  for (const [label, re] of VIDEO_WORDS) {
    const m = re.exec(text);
    if (m) found.push(label + '（位移 ' + m.index + '）');
  }
  if (found.length) reasons.push('影片內殘留工具簽名／編碼器中繼資料：' + found.join('、'));
  if (hasFfprobe()) {
    const r = spawnSync('ffprobe', ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', file], { encoding: 'utf8', windowsHide: true, maxBuffer: 16 << 20 });
    if (r.status !== 0) reasons.push('ffprobe 無法讀取影片（檔案可能損壞）');
    else {
      const tags = [];
      try {
        const j = JSON.parse(r.stdout);
        for (const [k, v] of Object.entries((j.format && j.format.tags) || {})) tags.push(k + '=' + v);
        for (const s of j.streams || []) for (const [k, v] of Object.entries(s.tags || {})) tags.push(k + '=' + v);
        const joined = tags.join(' ');
        const bad = VIDEO_WORDS.filter(([, re]) => re.test(joined)).map(([l]) => l);
        if (/encoder=/i.test(joined) && !bad.length) bad.push('encoder 標籤');
        if (bad.length && !found.length) reasons.push('ffprobe 偵測到工具簽名／編碼器中繼資料：' + bad.join('、'));
        const vs = (j.streams || []).find((s) => s.codec_type === 'video');
        if (vs) notes.push('影片 ' + vs.width + 'x' + vs.height + '｜編碼 ' + vs.codec_name);
      } catch { notes.push('ffprobe 輸出無法解析'); }
    }
  } else notes.push('系統沒有 ffprobe，已改用逐位元組掃描');
  notes.push('影片畫面的清晰度與造型，仍須依修圖技能規範擷取關鍵影格逐格檢查並親自目視');
  return { reasons, notes };
}

// ---------------- 單一檔案檢查 ----------------
function runGate(file, flags, extra = []) {
  const args = [GATE, file];
  if (flags.subject) args.push('--subject', flags.subject);
  if (flags.thumbnail) args.push('--thumbnail');
  args.push(...extra);
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', windowsHide: true, maxBuffer: 16 << 20 });
  return { code: r.status === null ? 1 : r.status, out: ((r.stdout || '') + (r.stderr || '')).trimEnd() };
}

async function checkOne(file, opts = {}) {
  const r = rel(file);
  const flags = autoFlags(file);
  const lines = [];
  const reasons = [];
  const reminders = [];
  if (!fs.existsSync(file)) return { file: r, kind: '?', pass: false, blocked: true, lines: ['找不到檔案：' + r], reasons: ['找不到檔案'] };
  if (IMAGE_RE.test(file)) {
    const extra = [];
    if (opts.input) extra.push('--input', opts.input);
    if (opts.requireElevation) extra.push('--require-elevation');
    const g = runGate(file, flags, extra);
    lines.push(...g.out.split('\n').map((l) => '    ' + l));
    let gateFail = g.code !== 0;
    if (gateFail && flags.thumbnail) {
      // 原因文字內本身含「；」，所以逐行判斷：所有 [FAIL] 行都必須是「解析度／清晰度」，且原因只有解析度太低
      const failLines = g.out.split('\n').filter((l) => /\[FAIL\]/.test(l));
      const rs = [...g.out.matchAll(/原因：([^\n]+)/g)].map((m) => m[1]).join('；');
      const compareFail = /進出品質|劣化|退步|低於輸入/.test(g.out);
      const onlyLowRes = failLines.length > 0 && failLines.every((l) => /解析度／清晰度/.test(l)) && /解析度太低/.test(rs) && !/模糊|邊緣糊化/.test(rs) && !compareFail;
      if (onlyLowRes) { gateFail = false; reminders.push('縮圖／圖示用途，尺寸本來就小（' + (rs.match(/解析度太低（([^，]+)/) || [])[1] + '），不視為不合格'); }
    }
    if (gateFail) {
      const rs = [...g.out.matchAll(/原因：([^\n]+)/g)].map((m) => m[1]);
      reasons.push(...(rs.length ? rs : ['外觀質感硬阻斷未通過']));
      if (/進出品質|劣化|低於輸入/.test(g.out) && /FAIL/.test(g.out) && opts.input) reasons.push('輸出品質低於輸入（違反進出品質提升原則）');
    }
    let meta = [];
    try { meta = checkImageMetadata(file); } catch (e) { meta = ['中繼資料讀取失敗：' + e.message]; }
    if (meta.length) { reasons.push('殘留 AI／修圖軟體中繼資料標籤 → ' + meta.join('；')); lines.push('    [FAIL] 中繼資料：' + meta.join('；')); }
    else lines.push('    [PASS] 中繼資料：無 AI／修圖軟體工具簽名殘留');
    return { file: r, kind: '圖片', flags, pass: reasons.length === 0, reasons, reminders, lines };
  }
  if (VIDEO_RE.test(file)) {
    const v = checkVideo(file);
    for (const n of v.notes) lines.push('    [說明] ' + n);
    if (v.reasons.length) lines.push('    [FAIL] 影片簽名：' + v.reasons.join('；'));
    else lines.push('    [PASS] 影片簽名：無工具簽名／編碼器中繼資料殘留');
    return { file: r, kind: '影片', flags, pass: v.reasons.length === 0, reasons: v.reasons, reminders, lines };
  }
  return { file: r, kind: '其他', pass: true, skipped: true, reasons: [], reminders: [], lines: ['    不是圖片或影片，略過'] };
}

function printResult(res, { verbose = true } = {}) {
  const tag = res.pass ? (res.reminders.length ? 'PASS（提醒）' : 'PASS') : 'CRITICAL FAIL / BLOCKED';
  console.log('■ ' + res.file + '｜' + res.kind + (res.flags && res.flags.subject ? '｜主體：taiji' : '') + (res.flags && res.flags.thumbnail ? '｜縮圖用途' : '') + ' → ' + tag);
  if (verbose || !res.pass) for (const l of res.lines) console.log(l);
  for (const m of res.reminders) console.log('    [提醒] ' + m);
  if (!res.pass) console.log('    不合格原因：' + res.reasons.join('；') + '\n    結果：CRITICAL FAIL / BLOCKED ── 嚴重不合格，硬阻斷，禁止放入 public/、禁止上線。');
}

// ---------------- git 找異動檔 ----------------
function gitZ(args) {
  const r = spawnSync('git', [args[0], '-z', ...args.slice(1)], { cwd: ROOT, encoding: 'utf8', windowsHide: true, maxBuffer: 64 << 20 });
  if (r.status !== 0) throw new Error('git ' + args.join(' ') + ' 失敗：' + (r.stderr || ''));
  return r.stdout.split('\0').filter(Boolean);
}
function changedMedia() {
  const set = new Set();
  for (const f of gitZ(['diff', '--name-only', '--diff-filter=ACMR', 'HEAD', '--', 'public'])) set.add(f);
  for (const f of gitZ(['diff', '--cached', '--name-only', '--diff-filter=ACMR', '--', 'public'])) set.add(f);
  for (const f of gitZ(['ls-files', '--others', '--exclude-standard', '--', 'public'])) set.add(f);
  return [...set].filter(isMedia).filter((f) => fs.existsSync(path.join(ROOT, f))).sort();
}
function allMedia() {
  const set = new Set(gitZ(['ls-files', '-co', '--exclude-standard', '--', 'public']));
  return [...set].filter(isMedia).filter((f) => fs.existsSync(path.join(ROOT, f))).sort();
}

// ---------------- 模式 ----------------
async function modeChanged() {
  const files = changedMedia();
  console.log('===== 全站素材硬阻斷自動檢驗（--changed：public/ 新增或修改的圖片與影片）=====');
  if (!files.length) { console.log('public/ 目前沒有新增或修改的圖片／影片。\n結果：PASS（乾淨）'); return 0; }
  let bad = 0;
  for (const f of files) { const res = await checkOne(path.join(ROOT, f)); printResult(res); if (!res.pass) bad++; }
  console.log('\n檢查 ' + files.length + ' 個異動素材｜通過 ' + (files.length - bad) + '｜不合格 ' + bad);
  console.log(bad ? '總結果：CRITICAL FAIL / BLOCKED ── 有 ' + bad + ' 個素材不合格，禁止交付。' : '總結果：PASS（自動關卡通過；仍須親自目視審查）');
  return bad ? 1 : 0;
}

async function modeFile(file, opts) {
  console.log('===== 全站素材硬阻斷自動檢驗（--file：' + rel(file) + (opts.input ? '｜原圖：' + rel(opts.input) : '') + '）=====');
  const res = await checkOne(path.resolve(ROOT, file), opts);
  printResult(res);
  console.log(res.pass ? '總結果：PASS' : '總結果：CRITICAL FAIL / BLOCKED');
  return res.pass ? 0 : 1;
}

function categorize(res) {
  const rs = res.reasons.join('；');
  const c = [];
  if (res.kind === '圖片' && /中繼資料/.test(rs)) c.push('殘留工具／AI 中繼資料');
  if (/影片內殘留|ffprobe/.test(rs)) c.push('影片殘留工具簽名');
  if (/太極/.test(rs)) c.push('太極造型');
  if (/模糊|邊緣糊化/.test(rs)) c.push('模糊／清晰度不足');
  if (/壓縮糊塊/.test(rs)) c.push('壓縮糊塊');
  if (/解析度太低/.test(rs)) c.push('解析度低於標準');
  if (!c.length && !res.pass) c.push('其他');
  return c;
}

async function modeAll() {
  const files = allMedia();
  console.log('===== 全站 public/ 素材健檢摘要（--all）=====');
  const results = [];
  for (const f of files) results.push(await checkOne(path.join(ROOT, f)));
  const imgs = results.filter((r) => r.kind === '圖片'), vids = results.filter((r) => r.kind === '影片');
  const pass = results.filter((r) => r.pass && !r.reminders.length);
  const thumbRemind = results.filter((r) => r.pass && r.reminders.length);
  const bad = results.filter((r) => !r.pass);
  const groups = {};
  for (const r of bad) for (const c of categorize(r)) (groups[c] ||= []).push(r);
  console.log('素材總數：' + results.length + '（圖片 ' + imgs.length + '、影片 ' + vids.length + '）');
  console.log('通過：' + pass.length);
  console.log('縮圖／PWA 圖示提醒（合法小尺寸，不算不合格）：' + thumbRemind.length);
  console.log('既有提醒項目（既有素材未達新標準，僅提醒、不自動修改）：' + bad.length);
  for (const [k, list] of Object.entries(groups).sort((a, b) => b[1].length - a[1].length)) {
    console.log('\n── ' + k + '：' + list.length + ' 個');
    const show = list.length > 12 ? list.slice(0, 12) : list;
    for (const r of show) console.log('   • ' + r.file + '：' + r.reasons.join('；').slice(0, 220));
    if (list.length > show.length) console.log('   …其餘 ' + (list.length - show.length) + ' 個同類項目省略');
  }
  if (thumbRemind.length) {
    console.log('\n── 縮圖／PWA 圖示提醒：' + thumbRemind.length + ' 個');
    for (const r of thumbRemind.slice(0, 8)) console.log('   • ' + r.file + '：' + r.reminders.join('；'));
    if (thumbRemind.length > 8) console.log('   …其餘 ' + (thumbRemind.length - 8) + ' 個省略');
  }
  console.log('\n總結果：健檢完成（--all 只盤點回報，不擋 exit code；新增／修改素材請用 --changed 把關）');
  return { code: 0, total: results.length, images: imgs.length, videos: vids.length, pass: pass.length, thumbRemind: thumbRemind.length, bad: bad.length, groups: Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.length])) };
}

// ---------------- 自測 ----------------
function crc32(buf) { let c, crc = 0xffffffff; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function injectPngText(png, key, value) {
  // 在 IHDR 之後插入 tEXt 區塊
  const ihdrLen = png.readUInt32BE(8);
  const at = 8 + 12 + ihdrLen;
  const data = Buffer.from(key + '\0' + value, 'latin1');
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0); chunk.write('tEXt', 4, 'latin1'); data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 8 + data.length)), 8 + data.length);
  return Buffer.concat([png.subarray(0, at), chunk, png.subarray(at)]);
}
async function buildStraightTaiji(out) {
  const W = 1024, H = 1024, cx = 512, cy = 512, R = 380;
  const buf = Buffer.alloc(W * H * 3);
  const ang = 62 * Math.PI / 180, nx = Math.cos(ang), ny = Math.sin(ang);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3; const d = Math.hypot(x - cx, y - cy);
    let r = 30, g = 28, b = 70;
    if (d <= R) { const white = (x - cx) * nx + (y - cy) * ny > 0; r = g = b = white ? 240 : 20; }
    else if (d <= R + 6) { r = 200; g = 170; b = 80; }
    buf[i] = r; buf[i + 1] = g; buf[i + 2] = b;
  }
  await sharp(buf, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
}
function runSelf(args) {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...args], { cwd: ROOT, encoding: 'utf8', windowsHide: true, maxBuffer: 64 << 20 });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}
async function modeSelfTest() {
  console.log('===== 全站素材硬阻斷自動檢驗｜紅綠燈自測 =====');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'media-gate-selftest-'));
  const checks = [];
  try {
    const blur = path.join(dir, 'blur-degraded.png');
    await sharp(GREEN_BASELINE).resize(800, 800).blur(14).png().toFile(blur);
    const straight = path.join(dir, 'straight-rough-taiji.png');
    await buildStraightTaiji(straight);
    const tagged = path.join(dir, 'fake-software-tag.png');
    fs.writeFileSync(tagged, injectPngText(fs.readFileSync(GREEN_BASELINE), 'Software', 'Midjourney v6 (fake test tag)'));
    const cases = [
      ['紅燈 1｜模糊劣化圖', blur, 1],
      ['紅燈 2｜直線粗糙太極', straight, 1],
      ['紅燈 3｜含假工具標籤（PNG Software=Midjourney）的真太極圖', tagged, 1],
      ['綠燈｜public/taiji.png 真太極', GREEN_BASELINE, 0],
    ];
    for (const [label, f, want] of cases) {
      const r = runSelf(['--file', f]);
      const ok = r.code === want && (want === 0 || /CRITICAL FAIL \/ BLOCKED/.test(r.out));
      const why = (r.out.match(/不合格原因：[^\n]+/) || [''])[0];
      console.log((ok ? '✔ ' : '✘ ') + label + ' → exit ' + r.code + '（預期 ' + want + '）' + (why ? '\n    ' + why : ''));
      checks.push(ok);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const cleaned = !fs.existsSync(dir);
  console.log((cleaned ? '✔ ' : '✘ ') + '暫存測試檔已全部刪除：' + dir);
  checks.push(cleaned);
  const ok = checks.every(Boolean);
  console.log('\n===== 自測總結：' + (ok ? 'PASS（三個紅燈全部擋下、public/taiji.png 綠燈放行、暫存檔已清除）' : 'FAIL（攔截門異常，禁止使用）') + ' =====');
  return ok ? 0 : 1;
}

function usage() {
  console.log('用法：node scripts/check-public-media-gate.mjs [--changed | --all | --file <路徑> [--input <原圖>] [--require-elevation] | --self-test]');
}

(async () => {
  const args = process.argv.slice(2);
  try {
    if (!fs.existsSync(GATE)) { console.error('找不到規則來源：' + rel(GATE)); process.exit(2); }
    if (args.includes('--self-test')) process.exit(await modeSelfTest());
    const fi = args.indexOf('--file');
    if (fi >= 0) {
      const f = args[fi + 1];
      if (!f) { usage(); process.exit(2); }
      const ii = args.indexOf('--input');
      const input = ii >= 0 ? args[ii + 1] : null;
      if (ii >= 0 && (!input || !fs.existsSync(path.resolve(ROOT, input)))) { console.error('找不到原圖：' + input); process.exit(2); }
      if (!fs.existsSync(path.resolve(ROOT, f))) { console.error('找不到檔案：' + f); process.exit(2); }
      process.exit(await modeFile(f, { input: input ? path.resolve(ROOT, input) : null, requireElevation: args.includes('--require-elevation') }));
    }
    if (args.includes('--all')) process.exit((await modeAll()).code);
    if (args.length === 0 || args.includes('--changed')) process.exit(await modeChanged());
    usage(); process.exit(2);
  } catch (e) {
    console.error('檢查流程發生錯誤：' + (e && e.stack || e));
    process.exit(2);
  }
})();
