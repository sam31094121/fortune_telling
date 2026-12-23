/**
 * 全站素材硬阻斷自動檢驗（scripts/check-public-media-gate.mjs）測試
 * 1. --self-test 必須 PASS（exit 0）
 * 2. --file public/taiji.png 必須 PASS（exit 0）
 * 3. 模擬不合格素材（模糊劣化圖）必須被擋下（exit 1、印出 CRITICAL FAIL / BLOCKED）
 * 4. --changed 遇到 public/ 新增的不合格素材必須 exit 1；合格的新素材 exit 0（測完刪除）
 * 暫存檔一律放系統暫存區或測試後刪除，不留在 repo。
 */
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts', 'check-public-media-gate.mjs');
const sharp = require(path.join(root, 'node_modules', 'sharp'));

function run(args) {
  const r = spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: 'utf8', windowsHide: true, maxBuffer: 64 << 20 });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'media-gate-test-'));
  const changedFile = path.join(root, 'public', '__media-gate-test-' + process.pid + '.png');
  let passed = 0;
  try {
    // 1
    let r = run(['--self-test']);
    assert.equal(r.code, 0, '--self-test 應 PASS\n' + r.out);
    assert.match(r.out, /自測總結：PASS/);
    console.log('✔ --self-test PASS'); passed++;

    // 2
    r = run(['--file', 'public/taiji.png']);
    assert.equal(r.code, 0, 'public/taiji.png 應 PASS\n' + r.out);
    console.log('✔ --file public/taiji.png PASS'); passed++;

    // 3
    const blur = path.join(tmp, 'sim-bad-blur.png');
    await sharp(path.join(root, 'public', 'taiji.png')).resize(800, 800).blur(14).png().toFile(blur);
    r = run(['--file', blur]);
    assert.equal(r.code, 1, '模糊劣化圖應被擋下（exit 1）\n' + r.out);
    assert.match(r.out, /CRITICAL FAIL \/ BLOCKED/);
    console.log('✔ 模擬不合格素材（模糊劣化圖）被擋下，exit 1'); passed++;

    // 4
    fs.copyFileSync(blur, changedFile);
    r = run(['--changed']);
    assert.equal(r.code, 1, '--changed 遇到新增不合格素材應 exit 1\n' + r.out);
    assert.match(r.out, /CRITICAL FAIL \/ BLOCKED/);
    fs.copyFileSync(path.join(root, 'public', 'taiji.png'), changedFile);
    r = run(['--changed']);
    assert.equal(r.code, 0, '--changed 遇到新增合格素材應 exit 0\n' + r.out);
    console.log('✔ --changed：新增不合格素材 exit 1、新增合格素材 exit 0'); passed++;
  } finally {
    try { fs.unlinkSync(changedFile); } catch {}
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  assert.ok(!fs.existsSync(changedFile) && !fs.existsSync(tmp), '暫存測試檔應已刪除');
  const st = spawnSync('git', ['status', '--porcelain', '--', 'public'], { cwd: root, encoding: 'utf8' });
  assert.equal((st.stdout || '').trim(), '', 'public/ 測試後應乾淨\n' + st.stdout);
  console.log('✔ 暫存測試檔已清除，public/ 乾淨');
  console.log('media-quality-gate 測試：' + passed + '/4 通過');
})().catch((e) => { console.error(e); process.exit(1); });
